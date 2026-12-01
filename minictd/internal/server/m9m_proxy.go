// Package server — m9m_proxy.go (M9M integration, issue #269).
//
// Legacy M9M proxy — kept for backward compatibility with --m9m-url flag.
// The built-in scheduler (scheduler.go) is the default; this proxy is only
// used when --m9m-url is explicitly set.

package server

import (
	"fmt"
	"io"
	"net/http"
	"strings"
)

// m9mProxy forwards a request to the M9M API (legacy --m9m-url mode).
func (s *Server) m9mProxy(w http.ResponseWriter, r *http.Request, path string) {
	if s.m9mURL == "" {
		writeErr(w, http.StatusServiceUnavailable, "M9M not configured (set --m9m-url)")
		return
	}
	target := strings.TrimRight(s.m9mURL, "/") + path
	if r.URL.RawQuery != "" {
		target += "?" + r.URL.RawQuery
	}
	req, err := http.NewRequestWithContext(r.Context(), r.Method, target, r.Body)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	req.Header.Set("Content-Type", r.Header.Get("Content-Type"))
	if auth := r.Header.Get("Authorization"); auth != "" {
		req.Header.Set("Authorization", auth)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		writeErr(w, http.StatusBadGateway, fmt.Sprintf("M9M unreachable: %v", err))
		return
	}
	defer resp.Body.Close()
	for k, vs := range resp.Header {
		for _, v := range vs {
			w.Header().Add(k, v)
		}
	}
	w.WriteHeader(resp.StatusCode)
	_, _ = io.Copy(w, io.LimitReader(resp.Body, 4<<20))
}

// ── Built-in scheduler handlers (issue #269 v2) ──────────────────────────

// handleSchedulesList returns all schedules.
func (s *Server) handleSchedulesList(w http.ResponseWriter, r *http.Request) {
	if s.scheduler == nil {
		writeJSON(w, http.StatusOK, map[string]any{"schedules": []any{}})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"schedules": s.scheduler.List()})
}

// handleSchedulesCreate creates a new schedule.
func (s *Server) handleSchedulesCreate(w http.ResponseWriter, r *http.Request) {
	if s.scheduler == nil {
		writeErr(w, http.StatusServiceUnavailable, "scheduler not enabled")
		return
	}
	var sched Schedule
	if !decodeBody(w, r, &sched) {
		return
	}
	created, err := s.scheduler.Create(sched)
	if err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, created)
}

// handleSchedulesHealth returns scheduler status.
func (s *Server) handleSchedulesHealth(w http.ResponseWriter, r *http.Request) {
	if s.scheduler == nil {
		writeJSON(w, http.StatusOK, map[string]string{"status": "disabled"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"status":    "running",
		"schedules": len(s.scheduler.List()),
	})
}

// handleSchedulesGet returns a single schedule by ID.
func (s *Server) handleSchedulesGet(w http.ResponseWriter, r *http.Request) {
	if s.scheduler == nil {
		writeErr(w, http.StatusNotFound, "scheduler not enabled")
		return
	}
	id := r.PathValue("id")
	for _, sc := range s.scheduler.List() {
		if sc.ID == id {
			writeJSON(w, http.StatusOK, sc)
			return
		}
	}
	writeErr(w, http.StatusNotFound, "schedule not found")
}

// handleSchedulesDelete deletes a schedule by ID.
func (s *Server) handleSchedulesDelete(w http.ResponseWriter, r *http.Request) {
	if s.scheduler == nil {
		writeErr(w, http.StatusNotFound, "scheduler not enabled")
		return
	}
	id := r.PathValue("id")
	if s.scheduler.Delete(id) {
		w.WriteHeader(http.StatusNoContent)
	} else {
		writeErr(w, http.StatusNotFound, "schedule not found")
	}
}

// handleSchedulesUpdate applies a partial PATCH to a schedule (toggle
// enabled, edit cron/action/target). The body is a Schedule; non-zero
// fields overwrite, Enabled is always taken from the body (see Update).
func (s *Server) handleSchedulesUpdate(w http.ResponseWriter, r *http.Request) {
	if s.scheduler == nil {
		writeErr(w, http.StatusNotFound, "scheduler not enabled")
		return
	}
	id := r.PathValue("id")
	var patch Schedule
	if !decodeBody(w, r, &patch) {
		return
	}
	updated, err := s.scheduler.Update(id, patch)
	if err != nil {
		// Distinguish not-found from validation errors.
		if strings.Contains(err.Error(), "not found") {
			writeErr(w, http.StatusNotFound, err.Error())
		} else {
			writeErr(w, http.StatusBadRequest, err.Error())
		}
		return
	}
	writeJSON(w, http.StatusOK, updated)
}

// handleSchedulesTrigger fires a schedule immediately (run-now), ignoring
// cron and Enabled. Returns 200 with the updated schedule on success, or
// 500 with the action error (the schedule's LastError is also recorded).
func (s *Server) handleSchedulesTrigger(w http.ResponseWriter, r *http.Request) {
	if s.scheduler == nil {
		writeErr(w, http.StatusNotFound, "scheduler not enabled")
		return
	}
	id := r.PathValue("id")
	err := s.scheduler.Trigger(id)
	if err != nil {
		if strings.Contains(err.Error(), "not found") {
			writeErr(w, http.StatusNotFound, err.Error())
			return
		}
		// Action ran but failed — report it, but the schedule metadata
		// (LastError/RunCount) is already recorded by Trigger.
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	// Return the updated schedule so the UI sees fresh LastRun/RunCount.
	for _, sc := range s.scheduler.List() {
		if sc.ID == id {
			writeJSON(w, http.StatusOK, sc)
			return
		}
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "fired"})
}
