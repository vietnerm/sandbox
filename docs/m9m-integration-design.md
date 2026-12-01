# Design: M9M Workflow Scheduler Integration

> **CẬP NHẬT 2026-12-01 (Phiên 52):** hướng **built-in scheduler** đã được chọn
> thay thế cho M9M-riêng. Commit `9788a6b` (issue #269 v2) đặt scheduler vào
> chính daemon (`minictd/internal/server/scheduler.go`) — Go stdlib, cron
> 5-field, không process ngoài, không `--m9m-url`. Console UI
> (`console/src/components/platform/views/schedules.tsx`) đã được sync với
> backend (Phiên 52): action run/stop/remove/stack_up, toggle enable
> (PATCH), run-now (POST /run), `last_error`/`run_count`. Phần design M9M-riêng
> dưới đây được giữ làm **lịch sử thiết kế** — không còn là hướng triển khai.
> Nếu sau cần scheduler workflow phức tạp (multi-step, dependency graph) mà
> built-in 5-field không đủ, quay lại design này.

> **Ngày:** 2026-12-01
> **Loại:** Thiết kế (lịch sử — built-in scheduler đã thay thế, xem banner trên)
> **Tham chiếu:** [M9M README](https://github.com/neul-labs/m9m) · [Scheduling](https://docs.neullabs.com/m9m/scheduling/) · [Schedules API](https://docs.neullabs.com/m9m/api/schedules/)

## Mô tả

M9M là workflow scheduler (cron + API quản lý schedule). Tích hợp M9M như **dịch vụ riêng cạnh `minictd`** — không đặt scheduler bên trong sandbox mà nó cần điều khiển daemon. M9M workflow gọi HTTP API `minictd` để tạo/chạy sandbox hoặc stack theo lịch.

## Kiến trúc

```
┌─────────────────────────────────────────────────┐
│  VPS (user thường, systemd --user)              │
│                                                 │
│  ┌──────────┐    HTTP+token    ┌──────────────┐ │
│  │ minictd  │ ←────────────── │   M9M        │ │
│  │ :7601    │    127.0.0.1    │  :8080       │ │
│  │ (core)   │                 │  (scheduler) │ │
│  └──────────┘                 └──────┬───────┘ │
│       ↑                              │          │
│    sandboxes                    cron triggers   │
│    (containers/microVMs)        + API schedules │
└─────────────────────────────────────────────────┘
```

- **minictd**: core daemon, bind 127.0.0.1:7601 + token (không đổi).
- **M9M**: dịch vụ riêng, systemd --user, bind 127.0.0.1:8080 (API + UI).
- **Token minictd**: lưu trong M9M credential/secret (không hardcode trong workflow).
- **M9M API/UI**: mạng riêng (127.0.0.1 hoặc private network), không public.

## Fit với manifest

| Nguyên tắc | Đánh giá |
|---|---|
| §3 Core nhỏ | ✅ M9M là dịch vụ riêng, 0 code vào minict/minictd. Daemon RSS/binary không đổi. |
| §3 Bỏ đi core còn hữu dụng? | ✅ minictd hoạt động độc lập. M9M chỉ là tiện ích scheduling. |
| §3 Không phát minh lại | ✅ Dùng M9M có sẵn thay vì viết scheduler riêng. |
| §9 Lớp ngoài core | ✅ Giống Ansible (M5), GitHub Action (M5), `sandbox` CLI — công cụ ngoài gọi API. |
| §10 Hướng sản phẩm | ✅ Agent platform cần scheduling (cron triggers → tạo sandbox → chạy task → trả kết quả). |

## Workflow ví dụ

### 1. Scheduled sandbox (cron)
```
M9M schedule (cron "0 * * * *"):
  → HTTP POST minictd:7601/v1/run
    {"name":"hourly-task","image":"base","cmd":["/bin/sh","-c","echo done"]}
  → HTTP POST minictd:7601/v1/sandboxes/hourly-task/stop
  → HTTP POST minictd:7601/v1/sandboxes/hourly-task/remove
```

### 2. Stack deploy on schedule
```
M9M schedule (cron "0 6 * * 1" = every Monday 6AM):
  → sandbox stack up --file stack.json (qua SSH tunnel hoặc local)
  → sandbox stack ps
  → notify (Slack/email) on failure
```

### 3. Agent task scheduling (§10)
```
M9M schedule (API trigger from agent):
  → POST /v1/run backend=firecracker (microVM cho code không tin cậy)
  → POST /v1/sandboxes/{name}/terminal (PTY)
  → poll /v1/sandboxes/{name}/logs
  → POST /v1/sandboxes/{name}/remove (cleanup)
```

## Bảo mật

1. **Token minictd**: M9M credential store (không plaintext trong workflow JSON).
2. **Mạng riêng**: M9M bind 127.0.0.1 (hoặc WireGuard/SSH tunnel nếu remote).
3. **M9M UI**: không public (giống minictd console — 127.0.0.1 + auth).
4. **Workflow code**: M9M workflow JSON không chạy trong sandbox — nó điều khiển sandbox. Code chạy TRONG sandbox vẫn tuân thủ §3 (workload tin cậy tới khi GĐ4 hoàn thiện cho code lạ).

## Cài đặt

Mở rộng `examples/05-vps-deploy/ansible/playbook.yml` (M5):
```yaml
- name: Install M9M
  # M9M cài theo hướng dẫn chính thức (Docker hoặc binary)
  # systemd --user unit cho M9M
  # M9M credential: MINICTD_TOKEN từ vault/secret
```

Hoặc `examples/06-m9m-scheduler/` riêng:
- Ansible playbook cài M9M + systemd unit
- Ví dụ workflow JSON (cron → minictd API)
- README hướng dẫn

## Phạm vi (khi owner duyệt)

1. `examples/06-m9m-scheduler/`: Ansible playbook + workflow ví dụ + README.
2. **Không code vào minictd** — M9M gọi API hiện có (POST /v1/run, /stop, /remove, stack up/down/ps).
3. Tuỳ chọn sau: node tích hợp M9M đặc biệt cho minictd (thay vì raw HTTP), hoặc tab schedule trong console.

## Hai phép thử manifest §3

1. **"Thêm M9M, minict/minictd còn nhẹ không?"** → Có. M9M là process riêng, 0 code vào core. Daemon RSS/binary không đổi.
2. **"Bỏ M9M đi, core còn hữu dụng không?"** → Có. minictd + console + CLI hoạt động độc lập. M9M chỉ là tiện ích scheduling bên ngoài.
