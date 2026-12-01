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

	LastRun string `json:"last_run,omitempty"`
	NextRun string `json:"next_run,omitempty"`
	Created string `json:"created,omitempty"`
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
			s.LastRun = now.UTC().Format(time.RFC3339)
			s.NextRun = nextCronTime(s.Cron, now.Add(time.Minute)).UTC().Format(time.RFC3339)
		}
	}
	if len(fired) > 0 {
		sc.save()
	}
	sc.mu.Unlock()

	// Fire actions outside the lock to avoid blocking.
	for _, s := range fired {
		sc.fireAction(s)
	}
}

// fireAction executes the schedule's action by calling Store methods.
func (sc *Scheduler) fireAction(s Schedule) {
	ctx, cancel := context.WithTimeout(context.Background(), 120*time.Second)
	defer cancel()
	switch s.Action {
	case ActionRun:
		if s.Image == "" || s.Name_ == "" {
			return
		}
		// Stop + remove if exists, then run fresh.
		sc.server.store.Stop(ctx, s.Name_, 5)
		sc.server.store.Remove(ctx, s.Name_)
		spec := contract.RunSpec{
			Name:  s.Name_,
			Image: s.Image,
			Cmd:   s.Cmd,
		}
		_, err := sc.server.store.Run(ctx, spec)
		if err != nil {
			fmt.Fprintf(os.Stderr, "scheduler: run %s failed: %v\n", s.Name, err)
		}
	case ActionStop:
		sc.server.store.Stop(ctx, s.Name_, 10)
	case ActionRemove:
		sc.server.store.Remove(ctx, s.Name_)
	case ActionStackUp:
		fmt.Fprintf(os.Stderr, "scheduler: stack_up %s (not yet implemented in daemon)\n", s.StackFile)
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
