# examples/05-vps-deploy — VPS deployment with Ansible + GitHub Actions

Ví dụ triển khai minictd trên VPS và deploy `stack.yaml` qua GitHub Action.

## Cấu trúc

```
05-vps-deploy/
  ansible/
    playbook.yml      cài minictd trên VPS (build + rootfs + systemd --user)
    inventory.yml     ví dụ inventory (1 VPS)
    README.md         hướng dẫn Ansible
  github-action/
    deploy.yml        GitHub Action workflow (SSH tunnel + sandbox stack up)
    README.md         hướng dẫn GitHub Action
  stack.json          ví dụ stack (web + sleep)
  README.md           file này
```

## Yêu cầu VPS

- Ubuntu 22.04/24.04 (hoặc distro có kernel ≥ 5.13 + cgroups v2)
- User thường (uid ≥ 1000), có quyền sudo cho bootstrap
- SSH key truy cập
- `/dev/kvm` (tuỳ chọn — cho Firecracker backend)

## Ansible: cài minictd

```bash
cd examples/05-vps-deploy/ansible
ansible-playbook playbook.yml -i inventory.yml --ask-become-pass
```

Playbook:
1. Clone repo + build minict + minictd
2. Build busybox rootfs
3. Tạo token file (~/.config/minictd/token)
4. Cài systemd --user unit + enable lingering
5. Start minictd (127.0.0.1:7601 + token)

## GitHub Action: deploy stack

```bash
# Trong repo của bạn, tạo .github/workflows/deploy.yml
# Copy examples/05-vps-deploy/github-action/deploy.yml
# Set secrets: VPS_HOST, VPS_USER, VPS_SSH_KEY, MINICTD_TOKEN
# Push → Action chạy: SSH tunnel → sandbox stack up
```

Action:
1. Setup Go + checkout repo
2. Build sandbox CLI
3. SSH tunnel: 127.0.0.1:7601 → VPS:7601
4. `sandbox stack up --file stack.json`
5. `sandbox stack ps`

## Hai phép thử manifest §3

1. **Còn nhẹ không?** Ví dụ (Ansible playbook + YAML), 0 code vào daemon/runtime.
2. **Bỏ đi core còn hữu dụng không?** Có — core hoạt động độc lập, deploy thủ công cũng được.
