# minictd HTTP API

Mirror of `contract.Runtime` — one endpoint per op. JSON unless noted.
Auth: `Authorization: Bearer <token>` — **mandatory** (token from `$MINICTD_TOKEN` or `--token-file`; `--insecure-no-auth` only for local dev). Instance names in the URL must match `[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}` (else 400). Request bodies are capped at 16 MB.

| # | Op | Endpoint | In | Out / Errors |
|---|---|---|---|---|
| 1 | Run | `POST /v1/run` | `RunSpec` | `200 {"id":"s-..."}` · 400 validation · 500 runtime |
| 2 | Inspect | `GET /v1/sandboxes/{name}` | — | `200 ContainerJSON` · **404 ErrNotFound** |
| 3 | Remove | `POST /v1/sandboxes/{name}/remove` | — | `204` (idempotent: missing ⇒ 204) |
| 4 | Start | `POST /v1/sandboxes/{name}/start` | — | `204` · 404 · 500 (e.g. bind source gone) |
| 5 | Stop | `POST /v1/sandboxes/{name}/stop` | `{"timeout_sec":10}` (optional, default 10) | `204` · 404 |
| 6 | Exec | `POST /v1/sandboxes/{name}/exec` | `{"cmd":["..."]}` | `200 ExecResult` · 404 · **409 not running** |
| 7 | ExecV2 | `POST /v1/sandboxes/{name}/execv2` | `ExecV2Request` | `200 ExecV2Result` · 404 · 409 |
| 8 | ExecV2Stream | `POST /v1/sandboxes/{name}/execstream` | `ExecV2Request` | NDJSON stream (below) · 404 · 409 |
| 9 | Logs | `GET /v1/sandboxes/{name}/logs?tail=N&follow=1` | — | text/plain stream · 404 |
| 10 | ListByNamePrefix | `GET /v1/sandboxes?prefix=s-` | — | `200 {"names":[...]}` |
| 11 | Stats | `GET /v1/sandboxes/{name}/stats` | — | `200 Stats` · 404 |
| 12 | ServerVersion | `GET /v1/version` | — | `200 {"version":"..."}` |
| 13 | Info | `GET /v1/info` | — | `200 {"version":"..."}` |
| 14 | NetworkSubnets | `GET /v1/subnets?network=x` | — | `200 {"subnets":[...],"gateways":[...]}` |
| — | healthz | `GET /healthz` | — | `200 {"ok":"1"}` |
| — | RawState (extra) | `GET /v1/sandboxes/{name}/state` | — | `200 InstanceState` (notes, proxy pids, exec mode) · 404 |
| — | Wake (extra, G3 #97) | `POST /v1/sandboxes/{name}/wake` | — | `200 {"ports":{"8125":true}}` per-port TCP-ready over 127.0.0.1 · 404 · **409 not running** |
| — | ListTemplates (GĐ3) | `GET /v1/templates` | — | `200 {"templates":[{"name","image":"template:<n>","size_bytes","created_at"}]}` |
| — | ListBackups (GĐ3) | `GET /v1/backups` | — | `200 {"backups":[{"name","image":"backup:<n>","size_bytes","created_at"}]}` |
| — | ListSchedules (built-in cron) | `GET /v1/schedules` | — | `200 {"schedules":[Schedule]}` |
| — | CreateSchedule | `POST /v1/schedules` | `Schedule` | `200 Schedule` · 400 invalid cron |
| — | ScheduleHealth | `GET /v1/schedules/health` | — | `200 {"status":"running","schedules":N}` · `{"status":"disabled"}` |
| — | GetSchedule | `GET /v1/schedules/{id}` | — | `200 Schedule` · 404 |
| — | UpdateSchedule (PATCH) | `PATCH /v1/schedules/{id}` | `Schedule` (partial) | `200 Schedule` · 404 · 400 invalid cron |
| — | TriggerSchedule (run-now) | `POST /v1/schedules/{id}/run` | — | `200 Schedule` (fired) · 404 · 500 action failed |
| — | DeleteSchedule | `DELETE /v1/schedules/{id}` | — | `204` · 404 |

## Web console (`--ui-dir`, GĐ3)

`minictd --ui-dir console/out` serves the static console export on the same
listener. Routing: `/v1/*`, `/metrics`, `/healthz` → API (token required, as
before); every other path → static file (no token: build output only), GET/HEAD
only, dotfiles and symlinks out of the UI root refused, unknown extension-less
paths fall back to `index.html` (client-side routes). HTML responses carry a CSP
with the sha256 of each inline `<script>`; `X-Frame-Options: DENY`,
`nosniff`, `Referrer-Policy: no-referrer`. Without `--ui-dir`, `/` stays behind
auth exactly as before. See `console/README.md`.

Status codes: `404` = `contract.ErrNotFound`; `409` = exec on a non-running
instance; `400` = validation; `401` = bad token; `500` = the rest.

## ExecV2Request (JSON)

```json
{
  "cmd": ["/bin/sh", "-c", "make test"],
  "work_dir": "/workspace",
  "env": ["GREETING=bonjour"],
  "stdin": "aGVsbG8K",
  "timeout_s": 30,
  "max_output_bytes": 1000000
}
```

`stdin` is base64 (Go `[]byte` JSON encoding). `timeout_s` arms the
daemon watchdog: TERM to the exec process group, SIGKILL after 2s, result
`{"exit_code":124,"timed_out":true,...}`.

## ExecV2Stream wire format

`application/x-ndjson`, one object per line (see `contract/stream.go`):

```
{"t":"stdout","d":"b3V0MQo="}
{"t":"stderr","d":"ZXJyMQo="}
{"t":"exit","exit_code":0,"timed_out":false,"truncated":false,"duration_ms":12}
```

stdout/stderr frames interleave; exactly one `exit` frame terminates the
stream. The HTTP client re-materializes this into two `io.ReadCloser`s +
`wait()` — the exact `ExecV2Stream` signature of docker.Client.

## Wake (G3 preview, issue #97)

minict sandboxes have no bridge IP (`BridgeIP()` is always `""` —
MERGE-GUIDE Step 5), so the wake probe dials `127.0.0.1:<port>` on the
minictd node (the unix-socket bridge keeps the port host-reachable while
the instance runs; TCP-ready within ~2.5s of Run/Start). Response carries
one boolean per preview port:

```bash
curl -s -X POST localhost:7601/v1/sandboxes/s-demo01/wake
# {"ports":{"8125":true}}
```

When `--traefik-dir` is set the daemon also generates one Traefik
file-provider route per running instance
(`sandbox-<name>.yml`: `s-<name>.<domain>` → `http://127.0.0.1:<port>`,
multi-port D24 → `s-<name>-p<port>`), removed on Stop/Remove and rebuilt
at daemon boot / reconcile (fail-soft: errors never fail the instance op;
operator files without the `sandbox-` prefix are never touched).

## Schedules (built-in cron scheduler, Phiên 52–53)

`minictd` ships a **built-in cron scheduler** — no external process, no
`--m9m-url`. Schedules are stored in `<state-dir>/schedules.json`; a
goroutine ticks every minute and fires matching ones via the Store API
directly (no HTTP roundtrip). Each fire — cron-driven or manual
`POST /run` — records `last_run`, recomputes `next_run`, sets `last_error`
("" on success) and bumps `run_count`.

### Schedule (JSON)

```json
{
  "id": "sched-...",
  "name": "hourly-task",
  "cron": "0 * * * *",
  "enabled": true,
  "action": "run",
  "image": "base",
  "cmd": ["/bin/sh","-c","echo hi"],
  "sandbox_name": "hourly-task",
  "stack_file": "/path/stack.json",
  "backend": "",
  "network": "",
  "last_run": "2026-12-01T...",
  "next_run": "2026-12-01T...",
  "last_error": "",
  "run_count": 3,
  "created": "2026-12-01T..."
}
```

Field notes:
- `cron` — 5-field: `min hour day month weekday`.
- `action` — `run` | `stop` | `remove` | `stack_up`.
- `image`, `cmd`, `sandbox_name` — for `action=run` (image + sandbox_name
  required; cmd optional).
- `sandbox_name` — for `action=stop|remove` (required).
- `stack_file` — for `action=stack_up` (required; path to a stack.json).
- `backend` (action=run, optional) — `""` | `minict` (default container) |
  `firecracker` (GĐ4 microVM).
- `network` (action=run, optional) — `""` | `none` | `egress` (#221).
- `last_run`/`next_run`/`last_error`/`run_count` — status, set by the
  scheduler after every fire; read-only on `POST`/`PATCH`.

### Actions

- **run**: stop + remove an existing `<sandbox_name>`, then `Run(image, cmd,
  backend, network)` fresh. Recreate semantics — no concurrent runs of the
  same sandbox.
- **stop**: `Stop(sandbox_name, 10)`.
- **remove**: `Remove(sandbox_name)`.
- **stack_up**: `stack.Parse(stack_file)` + `stack.Up` — deploy a stack.json
  (services in `depends_on` order with readiness checks + rollback cleanup
  on failure, D90). Instance names are prefixed `<stack-name>-`.

### PATCH semantics

Non-zero string fields overwrite the stored value; `enabled` is ALWAYS
taken from the body (so toggling `false` works — a plain bool zero value
would otherwise be ambiguous). Clearing a field to `""` is not supported via
PATCH in v1 (delete + recreate). `cron` is re-validated and `next_run`
recomputed on change.

### cron format

5-field Vixie subset (Go stdlib only): each field is `*`, a number, `*/N`,
or a comma-separated list. No ranges (`1-5`), no named aliases (`@hourly`).

### curl

```bash
curl -s localhost:7601/v1/schedules
curl -s -X POST localhost:7601/v1/schedules -d '{
  "name":"hourly-task","cron":"0 * * * *","enabled":true,
  "action":"run","image":"base","sandbox_name":"hourly-task",
  "cmd":["/bin/sh","-c","echo done"]
}'
curl -s -X PATCH localhost:7601/v1/schedules/sched-123 -d '{"enabled":false}'
curl -s -X POST localhost:7601/v1/schedules/sched-123/run
curl -s -X DELETE localhost:7601/v1/schedules/sched-123
```

## curl examples

```bash
curl -s -X POST localhost:7601/v1/run -d '{
  "name":"s-demo01", "image":"base", "hostname":"s-demo01",
  "cmd":["/bin/sh","-c","while true; do echo tick; sleep 1; done"],
  "env":["GREETING=bonjour"],
  "volumes":["/srv/work:/workspace:ro"],
  "tmpfs":["/tmp:size=512m"], "shm_size":"1g",
  "ulimits":["nofile=65536:65536"], "pids_limit":1024,
  "labels":["minict.webport=8125","traefik.enable=true"]
}'

curl -s localhost:7601/v1/sandboxes/s-demo01
curl -s -X POST localhost:7601/v1/sandboxes/s-demo01/execv2 \
  -d '{"cmd":["/bin/sh","-c","hostname"],"work_dir":"/","timeout_s":10,"max_output_bytes":100000}'
curl -sN -X POST localhost:7601/v1/sandboxes/s-demo01/execstream \
  -d '{"cmd":["tail","-f","/var/log/app.log"],"timeout_s":60}'
curl -s "localhost:7601/v1/sandboxes/s-demo01/logs?tail=100&follow=1"
curl -s -X POST localhost:7601/v1/sandboxes/s-demo01/stop -d '{"timeout_sec":5}'
curl -s -X POST localhost:7601/v1/sandboxes/s-demo01/remove
```

## RunSpec field reference

See `docs/RUNSPEC-MAPPING.md` for the field-by-field mapping and
`docs/OPS-MAPPING.md` for op-level semantics and verification status.
