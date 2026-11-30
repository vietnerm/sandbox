# GitHub Action: deploy stack.json (Track M5)

## Setup

1. Copy `deploy.yml` vào `.github/workflows/deploy.yml` trong repo của bạn.
2. Set secrets trong GitHub repo settings:
   - `VPS_HOST` — IP/hostname VPS
   - `VPS_USER` — SSH user
   - `VPS_SSH_KEY` — private key (raw content, không base64)
   - `MINICTD_TOKEN` — daemon token (same as Ansible playbook)
3. Push `stack.json` to main → Action tự chạy.

## Flow

1. Build sandbox CLI (Go).
2. SSH tunnel: local `127.0.0.1:7601` → VPS `127.0.0.1:7601`.
3. `sandbox stack up --file stack.json` → deploy all services.
4. `sandbox stack ps` → verify.
5. Cleanup SSH tunnel.

## Tuỳ chọn: chỉ deploy khi stack.json thay đổi

Action mặc định trigger khi `stack.json` thay đổi (push to main).
Dùng `workflow_dispatch` để trigger thủ công.
