// Package server — scheduler_test.go (built-in cron scheduler, issue #269 v2).
//
// Covers the pure cron parser, CRUD (Create/List/Delete/Update) and the
// manual Trigger path. Trigger exercises fireAction → recordRun end-to-end
// via deterministic actions (stack_up = "not yet implemented"; run with
// empty image = "image and sandbox_name required") that return BEFORE
// touching the Store, so no real sandbox is created.
//
// Negative controls (mutants): invalid cron is rejected by BOTH Create and
// Update — if the cronValid guard is removed, TestSchedulerCreateInvalidCron
// and TestSchedulerUpdateInvalidCron go red.
package server

import (
	"io"
	"log/slog"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/vietnerm/sandbox/minictd/internal/minict"
)

// newTestScheduler builds a Scheduler backed by a throwaway state dir + a
// minimal Store (never actually driven for the deterministic trigger paths).
func newTestScheduler(t *testing.T) *Scheduler {
	t.Helper()
	root := t.TempDir()
	store := &minict.Store{Root: filepath.Join(root, "store")}
	srv := New(store, "", slog.New(slog.NewTextHandler(io.Discard, nil)))
	sc := NewScheduler(root, srv)
	if err := sc.Load(); err != nil {
		t.Fatalf("Load: %v", err)
	}
	return sc
}

// ── cron parser ───────────────────────────────────────────────────────────

func TestCronValid(t *testing.T) {
	cases := map[string]bool{
		"0 * * * *":          true,  // hourly
		"*/15 * * * *":       true,  // every 15 min
		"0 0 * * 0":          true,  // weekly Sunday midnight
		"30 6 1 1 *":         true,  // Jan 1, 6:30
		"0,15,30,45 * * * *": true,  // comma list
		"0 * * *":            false, // 4 fields
		"0 * * * * *":        false, // 6 fields
		"abc * * * *":        false, // non-numeric
		"*/0 * * * *":        false, // step 0
		"-1 * * * *":         false, // negative
		"":                   false, // empty
	}
	for expr, want := range cases {
		got := cronValid(expr)
		if got != want {
			t.Errorf("cronValid(%q) = %v, want %v", expr, got, want)
		}
	}
}

func TestCronMatch(t *testing.T) {
	// "0 * * * *" fires at minute 0 of every hour.
	hrly := "0 * * * *"
	if !cronMatch(hrly, onMinute(0)) {
		t.Error("hourly cron should match minute 0")
	}
	if cronMatch(hrly, onMinute(30)) {
		t.Error("hourly cron should NOT match minute 30")
	}
	// "*/15 * * * *" fires at 0,15,30,45.
	step := "*/15 * * * *"
	for _, m := range []int{0, 15, 30, 45} {
		if !cronMatch(step, onMinute(m)) {
			t.Errorf("*/15 should match minute %d", m)
		}
	}
	if cronMatch(step, onMinute(7)) {
		t.Error("*/15 should NOT match minute 7")
	}
}

func TestNextCronTime(t *testing.T) {
	// From 12:30, "0 * * * *" next fires at 13:00.
	after := nextCronTime("0 * * * *", time.Date(2026, 12, 1, 12, 30, 0, 0, time.UTC))
	want := time.Date(2026, 12, 1, 13, 0, 0, 0, time.UTC)
	if !after.Equal(want) {
		t.Errorf("nextCronTime = %v, want %v", after, want)
	}
}

// ── CRUD ──────────────────────────────────────────────────────────────────

func TestSchedulerCreateListDelete(t *testing.T) {
	sc := newTestScheduler(t)

	s, err := sc.Create(Schedule{
		Name: "hourly-task", Cron: "0 * * * *", Enabled: true,
		Action: ActionRun, Image: "base", Name_: "htask",
	})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	if s.ID == "" {
		t.Fatal("Create did not assign an ID")
	}
	if s.Created == "" {
		t.Fatal("Create did not stamp Created")
	}
	if s.NextRun == "" {
		t.Fatal("Create did not compute NextRun")
	}

	list := sc.List()
	if len(list) != 1 || list[0].ID != s.ID {
		t.Fatalf("List = %+v, want 1 schedule %s", list, s.ID)
	}

	if !sc.Delete(s.ID) {
		t.Fatal("Delete returned false for existing id")
	}
	if sc.Delete(s.ID) {
		t.Fatal("Delete returned true for already-deleted id")
	}
	if len(sc.List()) != 0 {
		t.Fatal("List not empty after Delete")
	}
}

// Negative control: invalid cron must be rejected by Create. Removing the
// cronValid guard in Create makes this test fail.
func TestSchedulerCreateInvalidCron(t *testing.T) {
	sc := newTestScheduler(t)
	_, err := sc.Create(Schedule{Name: "bad", Cron: "not-a-cron", Action: ActionRun})
	if err == nil {
		t.Fatal("Create accepted invalid cron — cronValid guard missing?")
	}
	if !strings.Contains(err.Error(), "invalid cron") {
		t.Errorf("error = %q, want 'invalid cron'", err.Error())
	}
	if len(sc.List()) != 0 {
		t.Fatal("invalid schedule was persisted")
	}
}

func TestSchedulerUpdateToggle(t *testing.T) {
	sc := newTestScheduler(t)
	s, err := sc.Create(Schedule{
		Name: "nightly", Cron: "0 2 * * *", Enabled: true,
		Action: ActionStop, Name_: "nsb",
	})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	firstNext := s.NextRun

	// Toggle enabled OFF via PATCH {enabled:false}.
	upd, err := sc.Update(s.ID, Schedule{Enabled: false})
	if err != nil {
		t.Fatalf("Update disable: %v", err)
	}
	if upd.Enabled {
		t.Error("Update did not disable the schedule")
	}

	// Change cron; NextRun must be recomputed.
	upd, err = sc.Update(s.ID, Schedule{Cron: "30 6 * * *", Enabled: true})
	if err != nil {
		t.Fatalf("Update cron: %v", err)
	}
	if upd.Cron != "30 6 * * *" {
		t.Errorf("Cron = %q", upd.Cron)
	}
	if !upd.Enabled {
		t.Error("Update did not re-enable")
	}
	if upd.NextRun == firstNext {
		t.Error("NextRun not recomputed after cron change")
	}
}

// Negative control: invalid cron in Update must be rejected.
func TestSchedulerUpdateInvalidCron(t *testing.T) {
	sc := newTestScheduler(t)
	s, _ := sc.Create(Schedule{Name: "x", Cron: "0 * * * *", Action: ActionRun})
	_, err := sc.Update(s.ID, Schedule{Cron: "garbage", Enabled: true})
	if err == nil {
		t.Fatal("Update accepted invalid cron")
	}
	// Stored cron unchanged.
	got := sc.List()[0]
	if got.Cron != "0 * * * *" {
		t.Errorf("stored cron = %q, want unchanged", got.Cron)
	}
}

func TestSchedulerUpdateNotFound(t *testing.T) {
	sc := newTestScheduler(t)
	_, err := sc.Update("nope", Schedule{Enabled: true})
	if err == nil {
		t.Fatal("Update on missing id returned nil error")
	}
}

// ── Trigger (run-now) ─────────────────────────────────────────────────────
//
// These use action paths that return a deterministic error BEFORE touching
// the Store, so recordRun captures the error and bumps RunCount without
// creating a real sandbox.

func TestSchedulerTriggerNotFound(t *testing.T) {
	sc := newTestScheduler(t)
	if err := sc.Trigger("ghost"); err == nil {
		t.Fatal("Trigger on missing id returned nil")
	}
}

func TestSchedulerTriggerStackUp(t *testing.T) {
	sc := newTestScheduler(t)
	s, _ := sc.Create(Schedule{
		Name: "weekly-deploy", Cron: "0 6 * * 1", Enabled: true,
		Action: ActionStackUp, StackFile: "stack.json",
	})
	err := sc.Trigger(s.ID)
	if err == nil {
		t.Fatal("Trigger stack_up with missing file returned nil")
	}
	// stack.Parse fails on a non-existent file before any store call.
	got := sc.List()[0]
	if got.RunCount != 1 {
		t.Errorf("RunCount = %d, want 1", got.RunCount)
	}
	if got.LastRun == "" {
		t.Error("LastRun not stamped")
	}
	if got.NextRun == "" {
		t.Error("NextRun not recomputed")
	}
	if got.LastError == "" || !strings.Contains(got.LastError, "stack") {
		t.Errorf("LastError = %q, want a stack parse/open error", got.LastError)
	}
}

// TestSchedulerTriggerStackUpNoImage wires stack_up end-to-end through the
// real Store: a valid stack.json whose service has no image makes stack.Up
// call Store.Run, which rejects an empty image fast (no namespace/syscall).
// Proves the scheduler → stack.Parse → stack.Up → Store path is wired.
func TestSchedulerTriggerStackUpNoImage(t *testing.T) {
	sc := newTestScheduler(t)
	dir := t.TempDir()
	path := filepath.Join(dir, "stack.json")
	os.WriteFile(path, []byte(`{"name":"st","services":{"web":{"image":""}}}`), 0o644)
	s, _ := sc.Create(Schedule{
		Name: "deploy", Cron: "0 0 * * *", Enabled: true,
		Action: ActionStackUp, StackFile: path,
	})
	err := sc.Trigger(s.ID)
	if err == nil {
		t.Fatal("Trigger stack_up with empty image returned nil — Store.Run should reject it")
	}
	got := sc.List()[0]
	if got.RunCount != 1 {
		t.Errorf("RunCount = %d, want 1 (failed fire still counts)", got.RunCount)
	}
	if got.LastError == "" || !strings.Contains(got.LastError, "Image") {
		t.Errorf("LastError = %q, want Store.Run's 'Image is required' rejection", got.LastError)
	}
}

func TestSchedulerTriggerRunMissingFields(t *testing.T) {
	sc := newTestScheduler(t)
	// action=run with no image/name: fireAction rejects before Store.Run.
	s, _ := sc.Create(Schedule{
		Name: "bad-run", Cron: "0 * * * *", Enabled: true,
		Action: ActionRun, // Image and Name_ empty
	})
	err := sc.Trigger(s.ID)
	if err == nil {
		t.Fatal("Trigger run-without-image returned nil")
	}
	got := sc.List()[0]
	if got.RunCount != 1 {
		t.Errorf("RunCount = %d, want 1 (failed fire still counts)", got.RunCount)
	}
	if got.LastError == "" {
		t.Error("LastError empty for a failed fire")
	}
}

// onMinute builds a UTC time on 2026-12-01 at the given minute (hour 12).
func onMinute(min int) time.Time {
	return time.Date(2026, 12, 1, 12, min, 0, 0, time.UTC)
}
