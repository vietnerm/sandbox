# Ansible: cài minictd trên VPS (Track M5)

## Yêu cầu
- Ansible 2.12+
- VPS Ubuntu 22.04+ với user thường + sudo
- SSH key truy cập VPS

## Dùng

1. Sửa `inventory.yml`: thay IP/user/key bằng VPS thật.
2. Set token: `export MINICTD_TOKEN="$(head -c 24 /dev/urandom | base64)"`
3. Chạy:
```bash
ansible-playbook playbook.yml -i inventory.yml --ask-become-pass
```

## Kết quả
- minictd chạy dưới systemd `--user` + lingering (boot persistent).
- Bind `127.0.0.1:7601` + token file `~/.config/minictd/token`.
- State dir: `~/.local/state/minictd`.
- Verify: `curl -H "Authorization: Bearer $MINICTD_TOKEN" http://127.0.0.1:7601/v1/version`

##Tuỳ chọn: Firecracker
Thêm `--backend firecracker` vào ExecStart nếu VPS có `/dev/kvm`.
Chạy `tools/fetch-firecracker.sh` + `tools/fetch-vmlinux.sh` trước.
