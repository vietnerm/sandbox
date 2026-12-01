// Package server — scheduler.go (built-in cron scheduler, issue #269 v2).
//
// Replaces the M9M proxy with a built-in scheduler: no external process,
// no --m9m-url flag. Schedules are stored in <state-dir>/schedules.json
// and a single goroutine ticks every minute to fire matching schedules.
//
// Each schedule specifies an action: "run" (create sandbox), "stop",
// "remove", or "stack_up" (deploy stack.json). The scheduler calls the
// Store methods directly — no HTTP roundtrip.
//
// CRUD: Create / Update (PATCH, partial) / Delete / Trigger (run-now).
// Every fire — cron-driven or manual Trigger — records LastRun, NextRun,
// LastError ("" on success) and bumps RunCount via recordRun.
//
// Cron format: 5 fields (minute hour day month weekday), each can be
// "*", a number, "*/N", or comma-separated values. Go stdlib only.

package server

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/vietnerm/sandbox/minictd/contract"
	"github.com/vietnerm/sandbox/minictd/internal/stack"
)

// ScheduleAction is what the scheduler does when a schedule fires.
type ScheduleAction string

const (
	ActionRun     ScheduleAction = "run"      // POST /v1/run equivalent
	ActionStop    ScheduleAction = "stop"     // stop a sandbox
	ActionRemove  ScheduleAction = "remove"   // remove a sandbox
	ActionStackUp ScheduleAction = "stack_up" // deploy stack.json
)

// Schedule is one cron-triggered action.
type Schedule struct {
	ID      string         `json:"id"`
	Name    string         `json:"name"`
	Cron    string         `json:"cron"` // 5-field: "min hour day month weekday"
	Enabled bool           `json:"enabled"`
	Action  ScheduleAction `json:"action"`
	// For action=run: the RunSpec fields (simplified)
	Image string   `json:"image,omitempty"`
	Cmd   []string `json:"cmd,omitempty"`
	Name_ string   `json:"sandbox_name,omitempty"` // target sandbox name
	// For action=stack_up: path to stack.json
	StackFile string `json:"stack_file,omitempty"`
	// Optional RunSpec carry-overs for action=run:
	//   Backend — "" | "minict" (default container) | "firecracker" (GĐ4 microVM).
	//   Network — "" | "none" | "egress" (#221/D88).
	Backend string `json:"backend,omitempty"`
	Network string `json:"network,omitempty"`

	LastRun   string `json:"last_run,omitempty"`
	NextRun   string `json:"next_run,omitempty"`
	LastError string `json:"last_error,omitempty"` // "" = last run OK; error text otherwise
	RunCount  int    `json:"run_count,omitempty"`
	Created   string `json:"created,omitempty"`
}

// ScheduleFile is the on-disk format.
type ScheduleFile struct {
	Schedules []Schedule `json:"schedules"`
}

// Scheduler manages cron schedules and fires actions.
type Scheduler struct {
	mu        sync.Mutex
	schedules []Schedule
	filePath  string
	server    *Server
	stop      chan struct{}
}

// NewScheduler creates a scheduler that stores schedules in stateDir/schedules.json.
func NewScheduler(stateDir string, srv *Server) *Scheduler {
	return &Scheduler{
		filePath: filepath.Join(stateDir, "schedules.json"),
		server:   srv,
		stop:     make(chan struct{}),
	}
}

// Load reads schedules from disk.
func (sc *Scheduler) Load() error {
	sc.mu.Lock()
	defer sc.mu.Unlock()
	data, err := os.ReadFile(sc.filePath)
	if err != nil {
		if os.IsNotExist(err) {
			sc.schedules = []Schedule{}
			return nil
		}
		return err
	}
	var sf ScheduleFile
	if err := json.Unmarshal(data, &sf); err != nil {
		return err
	}
	sc.schedules = sf.Schedules
	if sc.schedules == nil {
		sc.schedules = []Schedule{}
	}
	return nil
}

// save writes schedules to disk (call with mu held).
func (sc *Scheduler) save() error {
	data, err := json.MarshalIndent(ScheduleFile{Schedules: sc.schedules}, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(sc.filePath, data, 0o644)
}

// List returns all schedules.
func (sc *Scheduler) List() []Schedule {
	sc.mu.Lock()
	defer sc.mu.Unlock()
	out := make([]Schedule, len(sc.schedules))
	copy(out, sc.schedules)
	return out
}

// Create adds a new schedule.
func (sc *Scheduler) Create(s Schedule) (Schedule, error) {
	sc.mu.Lock()
	defer sc.mu.Unlock()
	if s.ID == "" {
		s.ID = fmt.Sprintf("sched-%d", time.Now().UnixNano())
	}
	if s.Created == "" {
		s.Created = time.Now().UTC().Format(time.RFC3339)
	}
	// Validate cron.
	if !cronValid(s.Cron) {
		return s, fmt.Errorf("invalid cron expression: %q", s.Cron)
	}
	s.NextRun = nextCronTime(s.Cron, time.Now()).UTC().Format(time.RFC3339)
	sc.schedules = append(sc.schedules, s)
	sc.save()
	return s, nil
}

// Delete removes a schedule by ID.
func (sc *Scheduler) Delete(id string) bool {
	sc.mu.Lock()
	defer sc.mu.Unlock()
	for i, s := range sc.schedules {
		if s.ID == id {
			sc.schedules = append(sc.schedules[:i], sc.schedules[i+1:]...)
			sc.save()
			return true
		}
	}
	return false
}

// Update applies a partial patch to a schedule.
//
// Non-zero string fields in the patch overwrite the stored value; Enabled
// is ALWAYS taken from the patch (so toggling false works — a plain bool
// zero value would otherwise be ambiguous). Clearing a field to "" is not
// supported via PATCH in v1 (delete + recreate instead). Cron is
// re-validated and NextRun recomputed when changed.
func (sc *Scheduler) Update(id string, patch Schedule) (Schedule, error) {
	sc.mu.Lock()
	defer sc.mu.Unlock()
	for i := range sc.schedules {
		s := &sc.schedules[i]
		if s.ID != id {
			continue
		}
		if patch.Name != "" {
			s.Name = patch.Name
		}
		if patch.Cron != "" {
			if !cronValid(patch.Cron) {
				return *s, fmt.Errorf("invalid cron expression: %q", patch.Cron)
			}
			s.Cron = patch.Cron
		}
		if patch.Action != "" {
			s.Action = patch.Action
		}
		if patch.Image != "" {
			s.Image = patch.Image
		}
		if patch.Cmd != nil {
			s.Cmd = patch.Cmd
		}
		if patch.Name_ != "" {
			s.Name_ = patch.Name_
		}
		if patch.StackFile != "" {
			s.StackFile = patch.StackFile
		}
		if patch.Backend != "" {
			s.Backend = patch.Backend
		}
		if patch.Network != "" {
			s.Network = patch.Network
		}
		s.Enabled = patch.Enabled
		s.NextRun = nextCronTime(s.Cron, time.Now()).UTC().Format(time.RFC3339)
		sc.save()
		return *s, nil
	}
	return Schedule{}, fmt.Errorf("schedule %q not found", id)
}

// Trigger fires a schedule's action immediately, regardless of cron or
// Enabled state (manual run-now). Records the outcome via recordRun.
// Returns the action error (nil on success); a not-found schedule is an
// error before any action is attempted.
func (sc *Scheduler) Trigger(id string) error {
	sc.mu.Lock()
	var target *Schedule
	for i := range sc.schedules {
		if sc.schedules[i].ID == id {
			target = &sc.schedules[i]
			break
		}
	}
	if target == nil {
		sc.mu.Unlock()
		return fmt.Errorf("schedule %q not found", id)
	}
	snap := *target
	sc.mu.Unlock()

	err := sc.fireAction(snap)
	sc.recordRun(id, time.Now(), err)
	return err
}

// Start launches the ticker goroutine. Call once at daemon boot.
func (sc *Scheduler) Start() {
	go func() {
		ticker := time.NewTicker(60 * time.Second)
		defer ticker.Stop()
		for {
			select {
			case <-sc.stop:
				return
			case t := <-ticker.C:
				sc.tick(t)
			}
		}
	}()
}

// Stop halts the scheduler.
func (sc *Scheduler) Stop() {
	close(sc.stop)
}

// tick checks all schedules and fires matching ones.
//
// Metadata (LastRun/NextRun/LastError/RunCount) is recorded AFTER the
// action completes via recordRun, so a failed fire still bumps RunCount
// and surfaces LastError to the UI/API. The in-lock pass only collects
// candidates; firing + recording happen unlocked.
func (sc *Scheduler) tick(now time.Time) {
	sc.mu.Lock()
	fired := []Schedule{}
	for i := range sc.schedules {
		s := &sc.schedules[i]
		if !s.Enabled {
			continue
		}
		if cronMatch(s.Cron, now) {
			fired = append(fired, *s)
		}
	}
	sc.mu.Unlock()

	// Fire actions outside the lock; record outcome + NextRun.
	for _, s := range fired {
		err := sc.fireAction(s)
		sc.recordRun(s.ID, now, err)
	}
}

// recordRun updates LastRun/NextRun/LastError/RunCount for one schedule
// and persists. Called by tick (cron fire) and Trigger (manual run-now).
func (sc *Scheduler) recordRun(id string, now time.Time, runErr error) {
	sc.mu.Lock()
	for i := range sc.schedules {
		s := &sc.schedules[i]
		if s.ID != id {
			continue
		}
		s.LastRun = now.UTC().Format(time.RFC3339)
		s.NextRun = nextCronTime(s.Cron, now.Add(time.Minute)).UTC().Format(time.RFC3339)
		s.RunCount++
		if runErr != nil {
			s.LastError = runErr.Error()
			fmt.Fprintf(os.Stderr, "scheduler: %s failed: %v\n", s.Name, runErr)
		} else {
			s.LastError = ""
		}
		break
	}
	sc.mu.Unlock()
	sc.save()
}

// fireAction executes the schedule's action by calling Store methods.
// It returns the action error (nil on success) so the caller (tick or
// Trigger) can record LastError / bump RunCount via recordRun. It does
// NOT touch schedule metadata or persist — that is recordRun's job.
func (sc *Scheduler) fireAction(s Schedule) error {
	ctx, cancel := context.WithTimeout(context.Background(), 120*time.Second)
	defer cancel()
	switch s.Action {
	case ActionRun:
		if s.Image == "" || s.Name_ == "" {
			return fmt.Errorf("run schedule %q: image and sandbox_name required", s.Name)
		}
		// Stop + remove if exists, then run fresh. These best-effort
		// cleanups are not fatal: a missing sandbox is the common case.
		_ = sc.server.store.Stop(ctx, s.Name_, 5)
		_ = sc.server.store.Remove(ctx, s.Name_)
		spec := contract.RunSpec{
			Name:    s.Name_,
			Image:   s.Image,
			Cmd:     s.Cmd,
			Backend: s.Backend,
			Network: s.Network,
		}
		if _, err := sc.server.store.Run(ctx, spec); err != nil {
			return fmt.Errorf("run %s: %w", s.Name, err)
		}
		return nil
	case ActionStop:
		if err := sc.server.store.Stop(ctx, s.Name_, 10); err != nil {
			return fmt.Errorf("stop %s: %w", s.Name_, err)
		}
		return nil
	case ActionRemove:
		if err := sc.server.store.Remove(ctx, s.Name_); err != nil {
			return fmt.Errorf("remove %s: %w", s.Name_, err)
		}
		return nil
	case ActionStackUp:
		if s.StackFile == "" {
			return fmt.Errorf("stack_up schedule %q: stack_file required", s.Name)
		}
		sf, err := stack.Parse(s.StackFile)
		if err != nil {
			return fmt.Errorf("stack_up %s: parse: %w", s.StackFile, err)
		}
		if err := stack.Up(ctx, sc.server.store, sf); err != nil {
			return fmt.Errorf("stack_up %s: %w", s.StackFile, err)
		}
		return nil
	default:
		return fmt.Errorf("unknown action %q", s.Action)
	}
}

// ── cron parsing (5-field, stdlib only) ──────────────────────────────────

// cronValid checks if a 5-field cron expression is syntactically valid.
func cronValid(expr string) bool {
	fields := strings.Fields(expr)
	if len(fields) != 5 {
		return false
	}
	for _, f := range fields {
		if !cronFieldValid(f) {
			return false
		}
	}
	return true
}

// cronFieldValid validates one cron field (*, number, */N, or comma list).
func cronFieldValid(f string) bool {
	if f == "*" {
		return true
	}
	for _, part := range strings.Split(f, ",") {
		if part == "*" {
			continue
		}
		if strings.HasPrefix(part, "*/") {
			n, err := strconv.Atoi(part[2:])
			if err != nil || n <= 0 {
				return false
			}
			continue
		}
		n, err := strconv.Atoi(part)
		if err != nil || n < 0 {
			return false
		}
	}
	return true
}

// cronMatch checks if the given time matches the cron expression.
func cronMatch(expr string, t time.Time) bool {
	fields := strings.Fields(expr)
	if len(fields) != 5 {
		return false
	}
	return cronFieldMatch(fields[0], t.Minute()) &&
		cronFieldMatch(fields[1], t.Hour()) &&
		cronFieldMatch(fields[2], t.Day()) &&
		cronFieldMatch(fields[3], int(t.Month())) &&
		cronFieldMatch(fields[4], int(t.Weekday()))
}

// cronFieldMatch checks if a value matches a cron field.
func cronFieldMatch(field string, val int) bool {
	if field == "*" {
		return true
	}
	for _, part := range strings.Split(field, ",") {
		if part == "*" {
			return true
		}
		if strings.HasPrefix(part, "*/") {
			n, err := strconv.Atoi(part[2:])
			if err == nil && n > 0 && val%n == 0 {
				return true
			}
			continue
		}
		n, err := strconv.Atoi(part)
		if err == nil && n == val {
			return true
		}
	}
	return false
}

// nextCronTime returns the next time the cron expression will fire after t.
// Simple implementation: scan minute by minute (max 24h = 1440 iterations).
func nextCronTime(expr string, t time.Time) time.Time {
	// Round up to next minute.
	t = t.Add(time.Minute).Truncate(time.Minute)
	for i := 0; i < 1440; i++ {
		if cronMatch(expr, t) {
			return t
		}
		t = t.Add(time.Minute)
	}
	// No match in 24h — shouldn't happen for valid cron, but return t+24h.
	return t
}
