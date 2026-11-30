# Network policy + giám sát console — THIẾT KẾ, CHỜ OWNER DUYỆT (#221 Phần 2)

> Trạng thái: **tài liệu thiết kế — KHÔNG code** theo luật PROMPT.MD §8 ("mục nào
> ghi chờ owner duyệt thì chỉ làm tài liệu thiết kế"). Khi owner duyệt hướng nào,
> issue mới `type:feature` sẽ mở cho hướng đó kèm benchmark bắt buộc.

## Giới hạn rootless (không đổi)

Không iptables/nftables của HOST (cần root/CAP_NET_ADMIN của init userns). Mọi lọc
phải nằm trong phạm vi quyền rootless: userns riêng của instance (CAP_NET_ADMIN
trong netns đó) hoặc userspace (proxy).

## Hướng A — nftables TRONG netns của instance

- Cơ chế: userns owner có CAP_NET_ADMIN trong netns của chính instance ⇒ daemon nạp
  ruleset qua setns TRƯỚC khi payload chạy; payload đã capdrop ⇒ không sửa được rule.
  Lọc theo IP/CIDR/port + counter per-rule.
- Lợi thế: lọc ở tầng packet, trong suốt với mọi binary (không cần HTTP_PROXY), log
  per-rule counter rẻ (đọc định kỳ cho console).
- Cần đo trước khi duyệt (risk chính):
  1. `nf_tables` cho phép tạo table/chain trong userns-noninit trên kernel distro
     mục tiêu — Debian 12 (nftables 1.0.6, kernel 6.1) và Ubuntu 24.04 có hạn chế
     userns của AppArmor (unprivileged userns bị chặn profile mặc định?) — cần đo
     thật trên cả 2, không giả lập.
  2. Cách nạp rule: binary `nft` của host qua helper (như pasta/webproxy posture —
     setns vào ns trước khi exec) hay netlink tự viết (Go stdlib không có netlink
     genl nf_tables — phụ thuộc bên ngoài hoặc tự marshal — against no-dep bias).
  3. RSS/latency của nft loader trong daemon (ngưỡng perf-guard: không đụng cold
     path; nạp rule out-of-band như pasta attach).
- Log vào console: poll counter per-rule qua cùng socket state (không thêm endpoint
  nặng); xác thực vẫn token.

## Hướng B — proxy HTTP(S) CONNECT allowlist theo tên miền

- Cơ chế: mode `allowlist` — netns KHÔNG route ra ngoài (network=none), chỉ đi qua
  proxy khai `HTTP_PROXY`/`HTTPS_PROXY` vào env-file; proxy chạy host-side
  (posture webproxy.py — không vào seccomp payload), ghi log từng kết nối (domain,
  port, bytes, allow/deny) vào file per-instance mà console đọc.
- Lợi thế: lọc theo DOMAIN (A không làm được — nft chỉ thấy IP), log chi tiết
  request-level cho console, 0 privilege mới.
- Chi phí/rủi ro: binary clients phải tôn trọng proxy env (apk/apt/pip/npm/curl/wget
  đều có — đo được trong repo: DB7 apt đã chạy); traffic KHÔNG-HTTP (raw TCP khác)
  không đi qua ⇒ phải block-all trừ proxy port (pasta_ports? không — cần forward
  riêng vào proxy: dùng pasta forward trỏ vào proxy host-side); TLS MITM không làm
  (CONNECT chỉ tunnel — đủ cho allowlist theo SNI/domain khai báo); manifest §4
  "không tự viết network proxy khi pasta giải quyết được": pasta KHÔNG lọc domain —
  nhưng tự viết vs dùng proxy có sẵn (tinyproxy/squid?) là quyết định owner
  (bias hiện tại: stdlib-only, tự viết ~300 dòng CONNECT+allowlist như ws.go #218).
- Đối chiếu OpenAI E2B/agent-sandbox: họ dùng proxy allowlist cho egress của agent
  (pattern phổ biến trong sandbox-as-a-service) — 2 nguồn đã xem, chốt cách đo.

## Chiều vào (inbound) — mở rộng #220

- Hiện trạng: chỉ cổng khai báo `pasta_ports`, mặc định bind 127.0.0.1, public/
  opt-in. Bổ sung khả thi: allowlist IP NGUỒN per-forward nếu pasta hỗ trợ cú pháp
  (đo `pasta(1)` bản pin: fwd_rule_parse có hỗ trợ addr-prefix per-rule? — cần đo,
  chưa commit). Không thấy ⇒ để lại cho hướng A (nft rule input filter) hoặc webproxy
  allowlist (D16 bridge đã kiểm soát unix-socket, mở rộng sang source check).

## Giám sát trên console

- Tab "Network" mỗi sandbox (sandbox-detail.tsx): mode hiện tại (đã có từ Phần 1 —
  network_mode + pasta_bindings), thêm: rule allow/deny active (từ A: tên rule +
  counter packet/byte; từ B: allowlist domains), log kết nối gần nhất (B: file log
  per-instance, tail 50; A: counter snapshot), số byte rx/tx (đã có stats).
- Wire gợi ý: đọc file log/counter qua endpoint state sẵn có (handleState mở rộng
  fail-soft field) — KHÔNG thêm streaming/websocket (PTY #218 là precedent riêng).

## Khuyến nghị (để owner duyệt)

1. Nếu ưu tiên LỌC THEO DOMAIN + LOG RẺ: chọn B trước (thỏa mãn use-case chính
   "cài gói hệ thống có kiểm soát" + giám sát console), giữ A làm follow-up.
2. Nếu ưu tiên LỌC MỌI TRAFFIC (không chỉ HTTP): đo A trước (risk kernel userns).
3. Inbound source-IP allowlist: đo cú pháp pasta pin trước, nếu có thì làm riêng
   nhỏ (không gộp với A/B).
