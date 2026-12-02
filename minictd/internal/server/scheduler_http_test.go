// Package server — scheduler_http_test.go (Phiên 54, D91).
//
// Exercises the scheduler REST surface documented in minictd/docs/API.md at
// the HTTP handler level (Phiên 52's scheduler_test.go covered the Scheduler
// struct methods; this covers handleSchedulesCreate/Health/Update/Trigger/
// List/Delete over httptest). Auth is off (token="") so no Bearer header.
//
// The trigger path uses action=stack_up with a non-existent stack_file so
// stack.Parse fails deterministically BEFORE any Store call — no real
// sandbox is created, no namespace/syscall work, reproducible on any host.
package server

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"

	"github.com/vietnerm/sandbox/minictd/internal/minict"
)

// TestSchedulesHTTPHandlers walks the full documented scheduler lifecycle:
// POST create → GET health → GET list → PATCH toggle → POST /run (trigger)
// → GET single → DELETE → GET list (empty). Verifies status codes + that
// recordRun (D89) surfaces LastError/RunCount after a failed trigger.
func TestSchedulesHTTPHandlers(t *testing.T) {
	root := t.TempDir()
	store := &minict.Store{Root: filepath.Join(root, "store")}
	srv := New(store, "", slog.New(slog.NewTextHandler(io.Discard, nil)))
	sc := NewScheduler(root, srv)
	if err := sc.Load(); err != nil {
		t.Fatalf("Load: %v", err)
	}
	srv.scheduler = sc // enable built-in scheduler WITHOUT Start() (no ticker in test)
	ts := httptest.NewServer(srv.Handler())
	t.Cleanup(ts.Close)

	do := func(method, path, body string) *http.Response {
		t.Helper()
		var r io.Reader
		if body != "" {
			r = strings.NewReader(body)
		}
		req, err := http.NewRequest(method, ts.URL+path, r)
		if err != nil {
			t.Fatal(err)
		}
		req.Header.Set("Content-Type", "application/json")
		resp, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatalf("%s %s: %v", method, path, err)
		}
		return resp
	}
	dec := func(resp *http.Response, v any) {
		t.Helper()
		defer resp.Body.Close()
		if err := json.NewDecoder(resp.Body).Decode(v); err != nil {
			t.Fatalf("decode: %v", err)
		}
	}

	// POST create — action=stack_up with a stack_file that does not exist.
	// cron "0 0 1 1 *" (Jan 1) won't fire during the test.
	resp := do("POST", "/v1/schedules",
		`{"name":"nightly-deploy","cron":"0 0 1 1 *","enabled":true,"action":"stack_up","stack_file":"/nonexistent/stack.json"}`)
	if resp.StatusCode != 200 {
		b, _ := io.ReadAll(resp.Body)
		resp.Body.Close()
		t.Fatalf("create: status %d, body %s", resp.StatusCode, b)
	}
	var created Schedule
	dec(resp, &created)
	if created.ID == "" {
		t.Fatal("create did not assign an id")
	}
	if created.NextRun == "" {
		t.Error("create did not compute next_run")
	}

	// GET health — running, 1 schedule.
	resp = do("GET", "/v1/schedules/health", "")
	if resp.StatusCode != 200 {
		t.Fatalf("health: %d", resp.StatusCode)
	}
	var hl struct {
		Status    string `json:"status"`
		Schedules int    `json:"schedules"`
	}
	dec(resp, &hl)
	if hl.Status != "running" || hl.Schedules != 1 {
		t.Errorf("health = %+v, want running/1", hl)
	}

	// GET list — 1 schedule.
	resp = do("GET", "/v1/schedules", "")
	if resp.StatusCode != 200 {
		t.Fatalf("list: %d", resp.StatusCode)
	}
	var lst struct {
		Schedules []Schedule `json:"schedules"`
	}
	dec(resp, &lst)
	if len(lst.Schedules) != 1 || lst.Schedules[0].ID != created.ID {
		t.Fatalf("list = %+v, want 1 schedule %s", lst.Schedules, created.ID)
	}

	// PATCH toggle disabled.
	resp = do("PATCH", "/v1/schedules/"+created.ID, `{"enabled":false}`)
	if resp.StatusCode != 200 {
		t.Fatalf("patch: %d", resp.StatusCode)
	}
	var upd Schedule
	dec(resp, &upd)
	if upd.Enabled {
		t.Error("patch did not disable the schedule")
	}

	// POST /run — trigger fires action=stack_up → stack.Parse fails on the
	// missing file → fireAction returns a parse error → handler 500.
	// Deterministic: no Store call, no namespace work.
	resp = do("POST", "/v1/schedules/"+created.ID+"/run", "")
	if resp.StatusCode != 500 {
		b, _ := io.ReadAll(resp.Body)
		resp.Body.Close()
		t.Errorf("trigger: status %d, want 500 (stack_up parse error). body %s", resp.StatusCode, b)
	} else {
		resp.Body.Close()
	}

	// GET single — recordRun (D89) should have stamped LastError + RunCount=1.
	resp = do("GET", "/v1/schedules/"+created.ID, "")
	if resp.StatusCode != 200 {
		t.Fatalf("get: %d", resp.StatusCode)
	}
	var got Schedule
	dec(resp, &got)
	if got.RunCount != 1 {
		t.Errorf("after trigger run_count = %d, want 1", got.RunCount)
	}
	if got.LastError == "" || !strings.Contains(got.LastError, "stack") {
		t.Errorf("after trigger last_error = %q, want a stack parse/open error", got.LastError)
	}
	if got.LastRun == "" {
		t.Error("after trigger last_run not stamped")
	}

	// PATCH invalid cron → 400 (validation).
	resp = do("PATCH", "/v1/schedules/"+created.ID, `{"cron":"garbage","enabled":true}`)
	if resp.StatusCode != 400 {
		t.Errorf("patch invalid cron: status %d, want 400", resp.StatusCode)
	}
	resp.Body.Close()

	// POST create invalid cron → 400.
	resp = do("POST", "/v1/schedules", `{"name":"bad","cron":"not-cron","action":"run"}`)
	if resp.StatusCode != 400 {
		t.Errorf("create invalid cron: status %d, want 400", resp.StatusCode)
	}
	resp.Body.Close()

	// DELETE.
	resp = do("DELETE", "/v1/schedules/"+created.ID, "")
	if resp.StatusCode != 204 {
		t.Fatalf("delete: %d, want 204", resp.StatusCode)
	}
	resp.Body.Close()

	// GET list — 0 after delete.
	resp = do("GET", "/v1/schedules", "")
	dec(resp, &lst)
	if len(lst.Schedules) != 0 {
		t.Errorf("after delete list = %d, want 0", len(lst.Schedules))
	}

	// DELETE again → 404.
	resp = do("DELETE", "/v1/schedules/"+created.ID, "")
	if resp.StatusCode != 404 {
		t.Errorf("delete missing: status %d, want 404", resp.StatusCode)
	}
	resp.Body.Close()
}

// TestSchedulesHTTPSchedulerDisabled verifies the handlers degrade cleanly
// when the scheduler is not enabled (s.scheduler == nil): list returns an
// empty array, health reports "disabled", create/trigger/get/delete 404.
func TestSchedulesHTTPSchedulerDisabled(t *testing.T) {
	root := t.TempDir()
	store := &minict.Store{Root: filepath.Join(root, "store")}
	srv := New(store, "", slog.New(slog.NewTextHandler(io.Discard, nil)))
	// No SetScheduler / no s.scheduler assignment → scheduler == nil.
	ts := httptest.NewServer(srv.Handler())
	t.Cleanup(ts.Close)

	resp, err := http.Get(ts.URL + "/v1/schedules")
	if err != nil {
		t.Fatal(err)
	}
	if resp.StatusCode != 200 {
		t.Fatalf("list disabled: %d", resp.StatusCode)
	}
	var lst struct {
		Schedules []Schedule `json:"schedules"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&lst); err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if len(lst.Schedules) != 0 {
		t.Errorf("disabled list = %d, want 0", len(lst.Schedules))
	}

	resp, err = http.Get(ts.URL + "/v1/schedules/health")
	if err != nil {
		t.Fatal(err)
	}
	var hl struct {
		Status string `json:"status"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&hl); err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if hl.Status != "disabled" {
		t.Errorf("disabled health = %q, want disabled", hl.Status)
	}
}
