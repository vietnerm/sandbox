// Package server — m9m_proxy.go (M9M integration, issue #269).
//
// Proxy endpoints for M9M workflow scheduler API. The daemon proxies
// requests to M9M (running on 127.0.0.1:8080 by default) so the console
// can manage schedules without exposing M9M directly. M9M URL is configured
// via --m9m-url flag (default http://127.0.0.1:8080). If not set, endpoints
// return 503 (M9M not configured).

package server

import (
	"fmt"
	"io"
	"net/http"
	"strings"
)

// m9mProxy forwards a request to the M9M API. The M9M URL is taken from
// s.m9mURL (set by --m9m-url flag). If empty, returns 503.
func (s *Server) m9mProxy(w http.ResponseWriter, r *http.Request, path string) {
	if s.m9mURL == "" {
		writeErr(w, http.StatusServiceUnavailable, "M9M not configured (set --m9m-url)")
		return
	}
	// Forward to M9M: method + path + query + body.
	target := strings.TrimRight(s.m9mURL, "/") + path
	if r.URL.RawQuery != "" {
		target += "?" + r.URL.RawQuery
	}
	req, err := http.NewRequestWithContext(r.Context(), r.Method, target, r.Body)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	// Copy relevant headers.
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
	// Copy response.
	for k, vs := range resp.Header {
		for _, v := range vs {
			w.Header().Add(k, v)
		}
	}
	w.WriteHeader(resp.StatusCode)
	_, _ = io.Copy(w, io.LimitReader(resp.Body, 4<<20)) // 4 MiB max
}

// handleM9MSchedules proxies GET/POST /v1/schedules to M9M /api/schedules.
func (s *Server) handleM9MSchedules(w http.ResponseWriter, r *http.Request) {
	s.m9mProxy(w, r, "/api/schedules")
}

// handleM9MScheduleItem proxies GET/DELETE /v1/schedules/{id} to M9M /api/schedules/{id}.
func (s *Server) handleM9MScheduleItem(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	s.m9mProxy(w, r, "/api/schedules/"+id)
}

// handleM9MHealth proxies GET /v1/schedules/health to M9M /api/health.
func (s *Server) handleM9MHealth(w http.ResponseWriter, r *http.Request) {
	s.m9mProxy(w, r, "/api/health")
}
