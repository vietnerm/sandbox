/* ────────────────────────────────────────────────────────────────────
   minictd adapter (GĐ3 mục 1–3).

   The console views were written against the sandboxd /v1 API (users,
   approvals, nodes, egress policy…). minictd is a single-user control
   plane (manifest §4: no RBAC, no cluster) with a smaller API
   (minictd/docs/API.md). This module answers the sandboxd-shaped calls
   the views make by translating them onto minictd endpoints; anything
   minictd does not have yields ApiError 501 so the view shows an honest
   "not supported" state instead of fake data.

   Auth: minictd takes `Authorization: Bearer <token>` only. The token
   lives in sessionStorage (cleared when the tab closes) and is sent as a
   header, never as a cookie — so there is no ambient credential for a
   cross-site request to ride on (CSRF), and the console is served from
   the same 127.0.0.1 origin as the API (connect-src 'self').
   ──────────────────────────────────────────────────────────────────── */

import type { Sandbox, SnapshotInfo, VolumeInfo } from "./api";
import {
  FS_DELETE_SCRIPT_B64,
  FS_LIST_SCRIPT_B64,
  FS_MAX_FILE,
  FS_MKDIR_SCRIPT_B64,
  FS_MOVE_SCRIPT_B64,
  FS_READ_SCRIPT_B64,
  FS_STAT_ONE_SCRIPT_B64,
  FS_TOUCH_SCRIPT_B64,
  FS_WRITE_SCRIPT_B64,
  assertSafeName,
  assertSafePathB64,
  b64ToBytes,
  b64ToText,
  bytesToB64,
  crumbsFromB64,
  decodeBest,
  decodeFsName,
  encodePathB64,
  joinPathB64,
  parseStatEntries,
  utf8Bytes,
} from "@/lib/files-parse";

export class MinictdError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const TOKEN_KEY = "minictd-token";

export function getToken(): string {
  try {
    return sessionStorage.getItem(TOKEN_KEY) ?? "";
  } catch {
    return "";
  }
}

function setToken(t: string) {
  try {
    if (t) sessionStorage.setItem(TOKEN_KEY, t);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage blocked: token lives for this page only */
  }
  memToken = t;
}

let memToken = "";
const token = () => getToken() || memToken;

/** raw call to a minictd endpoint */
async function raw(method: string, path: string, body?: unknown): Promise<Response> {
  const h: Record<string, string> = {};
  const t = token();
  if (t) h.Authorization = `Bearer ${t}`;
  if (body !== undefined) h["Content-Type"] = "application/json";
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: h,
      credentials: "omit",
      cache: "no-store",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new MinictdError(0, "unreachable", "Không kết nối được minictd · minictd unreachable");
  }
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const j = await res.json();
      if (typeof j?.error === "string") msg = j.error;
    } catch {
      /* not JSON */
    }
    if (res.status === 401) msg = "Token không hợp lệ · invalid token";
    throw new MinictdError(res.status, res.status === 409 ? "conflict" : "error", msg);
  }
  return res;
}

async function json<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await raw(method, path, body);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/* rawText sends a text/plain body (for PTY terminal input — keystrokes are
   raw bytes, not JSON). GĐ3 mục 2 (issue #189). */
async function rawText(method: string, path: string, body: string): Promise<void> {
  const h: Record<string, string> = {};
  const t = token();
  if (t) h.Authorization = `Bearer ${t}`;
  h["Content-Type"] = "text/plain; charset=utf-8";
  let res: Response;
  try {
    // Make the wire encoding explicit; this is important for IME text and
    // prevents browser string/body coercion from replacing UTF-8 characters.
    res = await fetch(path, { method, headers: h, body: new TextEncoder().encode(body), credentials: "omit", cache: "no-store" });
  } catch {
    throw new MinictdError(0, "unreachable", "minictd unreachable");
  }
  if (!res.ok) {
    throw new MinictdError(res.status, res.status === 404 ? "not_found" : "error", res.statusText);
  }
}

/* ── minictd wire shapes (minictd/contract) ───────────────────────── */

interface ContainerJSON {
  Id: string;
  State: { Status: string; Running: boolean; Pid: number };
  Config: { Image: string; Labels: Record<string, string> | null; User: string; Cmd: string[] | null };
  Mounts: { Type: string; Source: string; Destination: string; RW: boolean }[] | null;
  // GĐ3 mục 1 (issue #179): resource limits from spec.json (docker inspect parity).
  HostConfig?: { NanoCpus?: number; Memory?: number; PidsLimit?: number; NetworkMode?: string };
  // #221/D88: declared pasta forwards in docker inspect shape — HostIp is
  // "127.0.0.1" (#220 fail-closed default) or "0.0.0.0" (public/ opt-in).
  NetworkSettings?: { Ports?: Record<string, { HostIp: string; HostPort: string }[]> | null };
}

interface InstanceState {
  name: string;
  state: string;
  ports?: number[];
  created_at: string;
  started_at?: string;
  notes?: string[];
  exec_mode?: string;
  rootfs_src?: string;
}

export interface MinictdStats {
  cpu_percent: number;
  mem_usage_bytes: number;
  mem_limit_bytes: number;
  mem_percent: number;
  net_rx_bytes: number;
  net_tx_bytes: number;
  block_read_bytes: number;
  block_write_bytes: number;
  pids: number;
}

interface Artifact {
  name: string;
  image: string;
  size_bytes: number;
  created_at: string;
}

const enc = encodeURIComponent;

/* ── per-instance view ─────────────────────────────────────────────── */

interface Snapshot {
  sbx: Sandbox;
  stats?: MinictdStats;
}

async function loadOne(name: string): Promise<Snapshot> {
  const [cj, st] = await Promise.all([
    json<ContainerJSON>("GET", `/v1/sandboxes/${enc(name)}`),
    json<InstanceState>("GET", `/v1/sandboxes/${enc(name)}/state`).catch(() => null),
  ]);
  const running = cj.State.Running;
  let stats: MinictdStats | undefined;
  if (running) stats = await json<MinictdStats>("GET", `/v1/sandboxes/${enc(name)}/stats`).catch(() => undefined);
  const labels = cj.Config.Labels ?? {};
  const ports = st?.ports ?? [];
  // #221/D88: network mode + declared pasta binds for the detail page.
  // HostIp "127.0.0.1" = #220 fail-closed default bind; "0.0.0.0" = public
  // opt-in. Bindings come from spec.json (display-only), never probed.
  const networkMode = cj.HostConfig?.NetworkMode === "egress" || cj.HostConfig?.NetworkMode === "none" ? cj.HostConfig?.NetworkMode : "default";
  const pastaBindings: string[] = [];
  for (const [key, list] of Object.entries(cj.NetworkSettings?.Ports ?? {})) {
    for (const b of list ?? []) pastaBindings.push(`${b.HostIp}:${b.HostPort}->${key}`);
  }
  const sbx: Sandbox = {
    id: name,
    status: running ? "running" : "stopped",
    image: cj.Config.Image || "base",
    command: cj.Config.Cmd ?? undefined,
    // GĐ3 mục 1 (issue #179): map HostConfig limits from inspect (spec.json).
    // NanoCpus = cpus * 1e9; Memory in bytes → MB; PidsLimit → pids_limit.
    resources: {
      cpus: cj.HostConfig?.NanoCpus ? cj.HostConfig.NanoCpus / 1e9 : 0,
      memory_mb: cj.HostConfig?.Memory ? Math.round(cj.HostConfig.Memory / (1024 * 1024)) : 0,
    },
    pids_limit: cj.HostConfig?.PidsLimit || undefined,
    state_notes: st?.notes ?? undefined,
    lifecycle: { idle_timeout_secs: 0, keep_alive: false },
    egress: [],
    egress_mode: "none",
    network_mode: networkMode,
    pasta_bindings: pastaBindings.length ? pastaBindings : undefined,
    ports,
    preview: ports.length ? { url: `http://127.0.0.1:${ports[0]}/`, port: ports[0], status: running ? "ready" : "stopped" } : undefined,
    visibility: "private",
    idle_policy: "none",
    node: "local",
    external: labels["minictd.project"] ? { project_id: labels["minictd.project"] } : undefined,
    last_active_at: st?.started_at,
    created_at: (running && st?.started_at) || st?.created_at || new Date(0).toISOString(),
  };
  return { sbx, stats };
}

async function loadAll(): Promise<Snapshot[]> {
  const { names } = await json<{ names: string[] | null }>("GET", "/v1/sandboxes");
  const out = await Promise.all((names ?? []).map((n) => loadOne(n).catch(() => null)));
  return out.filter((x): x is Snapshot => x !== null);
}

/* fleet history for the Monitoring/Overview charts: kept in the browser
   only (roadmap GĐ3 mục 3 — no second collector in the daemon) */
const history: { t: string; cpu: number; mem_mb: number }[] = [];
const HISTORY_MAX = 240;

function fleetOf(all: Snapshot[]) {
  const run = all.filter((x) => x.stats);
  const cpu = run.reduce((a, x) => a + (x.stats?.cpu_percent ?? 0), 0);
  const used = run.reduce((a, x) => a + (x.stats?.mem_usage_bytes ?? 0), 0);
  const limit = run.reduce((a, x) => a + (x.stats?.mem_limit_bytes ?? 0), 0);
  return {
    total: all.length,
    running: all.filter((x) => x.sbx.status === "running").length,
    avg_cpu: run.length ? cpu / run.length : 0,
    mem_used_mb: Math.round(used / 1048576),
    mem_limit_mb: Math.round(limit / 1048576),
  };
}

/* ── create: sandboxd body → minictd RunSpec ───────────────────────── */

const NAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}$/;

function newName(project?: string): string {
  const slug = (project ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, "-")
    .replace(/^[^a-z0-9]+/, "")
    .slice(0, 48);
  const rnd = Array.from(crypto.getRandomValues(new Uint8Array(3)), (b) => b.toString(16).padStart(2, "0")).join("");
  return slug ? `${slug}-${rnd}` : `s-${rnd}`;
}

interface CreateBody {
  name?: string;
  image?: string;
  command?: string[];
  env?: Record<string, string>;
  resources?: { cpus?: number; memory_mb?: number };
  network?: { ports?: { container: number; host?: number }[] };
  // #221/D88: "Cho phép Internet" switch on the Create page (minictd) —
  // true → spec.network="egress" (pasta, Internet + DNS, #220 defaults);
  // false → spec.network="none" (loopback-only, explicit).
  egress?: boolean;
  external?: { project_id?: string };
  from_snapshot?: string;
  pids_limit?: number;
  backend?: string; // GĐ4 1b.g: "minict" (default) | "firecracker"
}

export function toRunSpec(b: CreateBody) {
  const name = b.name && NAME_RE.test(b.name) ? b.name : newName(b.external?.project_id);
  const ports = b.network?.ports ?? [];
  const spec: Record<string, unknown> = {
    name,
    hostname: name.slice(0, 63),
    // from_snapshot carries a minictd image ref: template:<n> | backup:<n>
    image: b.from_snapshot || b.image || "base",
    cmd: b.command?.length ? b.command : ["/bin/sh", "-c", "while true; do sleep 3600; done"],
    env: Object.entries(b.env ?? {}).map(([k, v]) => `${k}=${v}`),
    labels: b.external?.project_id ? [`minictd.project=${b.external.project_id}`] : [],
  };
  if (b.resources?.cpus) spec.cpus = String(b.resources.cpus);
  if (b.resources?.memory_mb) spec.memory = `${Math.round(b.resources.memory_mb)}m`;
  if (b.pids_limit) spec.pids_limit = b.pids_limit;
  if (b.backend) spec.backend = b.backend; // GĐ4 1b.g
  if (ports.length) spec.pasta_ports = ports.map((p) => `${p.host ?? p.container}:${p.container}`);
  spec.network = b.egress ? "egress" : "none"; // #221/D88: explicit switch, default off
  return spec;
}

/* ── templates + backups → the template library rows ──────────────── */

async function listArtifacts(): Promise<SnapshotInfo[]> {
  const [t, b] = await Promise.all([
    json<{ templates: Artifact[] }>("GET", "/v1/templates"),
    json<{ backups: Artifact[] }>("GET", "/v1/backups"),
  ]);
  const row = (a: Artifact, kind: "template" | "backup"): SnapshotInfo => ({
    id: a.image,
    name: a.name,
    status: "ready",
    base_image: kind,
    visibility: "private",
    size_bytes: a.size_bytes,
    created_at: a.created_at,
  });
  return [...(t.templates ?? []).map((a) => row(a, "template")), ...(b.backups ?? []).map((a) => row(a, "backup"))];
}

/* ── exec (web terminal + one-shot exec) ───────────────────────────── */

export interface ExecResult {
  exit_code: number;
  stdout: string;
  stderr: string;
  timed_out: boolean;
}

export async function execv2(name: string, cmd: string[], timeoutS = 60, stdin?: string): Promise<ExecResult> {
  const payload: Record<string, unknown> = { cmd, timeout_s: timeoutS, max_output_bytes: 1_000_000 };
  if (stdin !== undefined) payload.stdin = stdin; // Go json: base64 string → []byte (#208)
  const r = await json<{ exit_code: number; stdout?: string; stderr?: string; timed_out?: boolean }>(
    "POST",
    `/v1/sandboxes/${enc(name)}/execv2`,
    payload,
  );
  return { exit_code: r.exit_code, stdout: r.stdout ?? "", stderr: r.stderr ?? "", timed_out: !!r.timed_out };
}

/* ── #219 (D83) display helpers — name/path are DERIVATES of the raw bytes ── */

/** Last byte segment of a base64 path (byte level — never via a JS string). */
function basenameB64(pathB64: string): string {
  const b = b64ToBytes(pathB64);
  for (let i = b.length - 1; i > 0; i--) {
    if (b[i] === 0x2f /* / */) return bytesToB64(b.subarray(i + 1));
  }
  return pathB64;
}

/** Display form of a base64 path: "/" + decoded labels joined by "/".
 *  Invalid-UTF-8 segments collapse to the placeholder (decodeFsName). */
function displayPathB64(pathB64: string): string {
  const crumbs = crumbsFromB64(pathB64);
  if (crumbs.length === 0) return "/";
  return "/" + crumbs.map((c) => c.label).join("/");
}

/** #219 (D83): stat một path_b64 → FsEntry (name/path chỉ để hiển thị,
 *  name_b64/path_b64 là nguồn thật; dùng sau create/upload). */
async function statEntry(id: string, pathB64: string): Promise<{
  name: string; path: string; name_b64: string; path_b64: string;
  type: "dir" | "file"; size: number; mode: string; mtime: number; owner: string;
}> {
  const st = await execv2(id, ["/bin/sh", "-c", FS_STAT_ONE_SCRIPT_B64, "sh", pathB64], 30);
  if (st.exit_code !== 0) throw new MinictdError(500, "stat_failed", `stat thất bại: ${st.stderr.slice(0, 200)}`);
  const rcols = st.stdout.trim().split("\t"); // [type, size, mtime, mode]
  if (rcols.length < 4) throw new MinictdError(500, "stat_failed", `stat trả kết quả lạ: ${st.stdout.slice(0, 80)}`);
  const [typeCol, sizeS, mtimeS, modeS] = rcols;
  const nameD = decodeFsName(basenameB64(pathB64));
  return {
    name: nameD.display,
    path: displayPathB64(pathB64),
    name_b64: basenameB64(pathB64),
    path_b64: pathB64,
    type: typeCol === "directory" ? "dir" : "file",
    size: Number(sizeS) || 0,
    mode: modeS ?? "",
    mtime: Number(mtimeS) || 0,
    owner: "",
  };
}

/* ── router ────────────────────────────────────────────────────────── */

const unsupported = (method: string, path: string): never => {
  throw new MinictdError(501, "unsupported", `minictd chưa hỗ trợ ${method} ${path.split("?")[0]}`);
};

export async function minictdApi<T>(method: string, fullPath: string, body?: unknown): Promise<T> {
  const [path, qs = ""] = fullPath.split("?");
  const q = new URLSearchParams(qs);
  const seg = path.split("/").filter(Boolean); // ["v1", ...]
  const r = <X>(x: X) => x as unknown as T;

  // ── auth (single owner, static token) ──
  if (path === "/v1/auth/status") {
    if (!token()) return r({ enabled: true, authenticated: false, setup_needed: false });
    try {
      await json("GET", "/v1/version");
      return r({ enabled: true, authenticated: true, setup_needed: false });
    } catch {
      return r({ enabled: true, authenticated: false, setup_needed: false });
    }
  }
  if (path === "/v1/auth/login" && method === "POST") {
    const t = String((body as { password?: string })?.password ?? "").trim();
    setToken(t);
    try {
      await json("GET", "/v1/version");
    } catch (e) {
      setToken("");
      throw e;
    }
    return r({ ok: true });
  }
  if (path === "/v1/auth/logout") {
    setToken("");
    return r(undefined);
  }
  if (path === "/v1/auth/me") return r({ kind: "user", user: "owner", role: "admin" });

  // ── sandboxes ──
  if (path === "/v1/sandboxes" && method === "GET") return r({ sandboxes: (await loadAll()).map((x) => x.sbx) });
  if (path === "/v1/sandboxes" && method === "POST") {
    const spec = toRunSpec((body ?? {}) as CreateBody);
    await json("POST", "/v1/run", spec);
    return r((await loadOne(spec.name as string)).sbx);
  }
  if (seg[0] === "v1" && seg[1] === "sandboxes" && seg[2]) {
    const id = decodeURIComponent(seg[2]);
    const sub = seg.slice(3).join("/");
    const base = `/v1/sandboxes/${enc(id)}`;
    if (!sub && method === "GET") return r((await loadOne(id)).sbx);
    if (!sub && method === "DELETE") return r(await json("POST", `${base}/remove`));
    if (sub === "start" && method === "POST") return r(await json("POST", `${base}/start`));
    if (sub === "stop" && method === "POST") return r(await json("POST", `${base}/stop`, { timeout_sec: 10 }));
    if (sub === "restart" && method === "POST") {
      await json("POST", `${base}/stop`, { timeout_sec: 10 });
      return r(await json("POST", `${base}/start`));
    }
    if (sub === "stats") return r(await json("GET", `${base}/stats`));
    if (sub === "state") return r(await json("GET", `${base}/state`));
    if (sub === "logs" && method === "GET") {
      const res = await raw("GET", `${base}/logs?tail=${enc(q.get("tail") ?? "200")}`);
      return r(await res.text());
    }
    if (sub === "exec" && method === "POST") {
      const cmd = (body as { cmd?: string[]; command?: string[] })?.cmd ?? (body as { command?: string[] })?.command ?? [];
      return r(await execv2(id, cmd));
    }
    // GĐ3 mục 2 (issue #189): PTY terminal — start session, input, resize.
    if (sub === "terminal" && method === "POST") {
      return r(await json<{ session_id: string }>("POST", `${base}/terminal`));
    }
    if (sub.startsWith("terminal/") && method === "POST") {
      const parts = sub.split("/");
      if (parts.length === 3 && parts[2] === "input") {
        // raw text body (keystrokes), NOT JSON
        await rawText("POST", `${base}/${sub}`, String(body ?? ""));
        return r(undefined as void);
      }
      if (parts.length === 3 && parts[2] === "resize") {
        return r(await json("POST", `${base}/${sub}`, body));
      }
    }
    if (sub === "volumes") {
      const cj = await json<ContainerJSON>("GET", base);
      const vols: VolumeInfo[] = [
        { type: "workspace", destination: "/", read_only: false },
        ...(cj.Mounts ?? []).map((m) => ({ type: m.Type, destination: m.Destination, read_only: !m.RW })),
      ];
      return r({ volumes: vols });
    }
    if (sub === "snapshot" && method === "POST") {
      const name = String((body as { name?: string })?.name ?? "");
      return r(await json("POST", `${base}/snapshot`, { backup: name }));
    }
    // ── #208 (D79) + #219 (D83): Files qua execv2 — daemon không đổi ──
    // SAFETY: path đi qua wire dạng base64 của RAW BYTES, là OPERAND argv
    // (sh -c <CONSTANT> sh <path_b64>), script decode trong sandbox và vẫn
    // dùng "$p" quoted — không ghép vào script, không round-trip qua JS
    // string (Go json.Marshal hỏng byte không phải UTF-8: đo được #219).
    if (sub === "files" && method === "GET") {
      const dirB64 = assertSafePathB64(q.get("path_b64") ?? encodePathB64("/"));
      const out = await execv2(id, ["/bin/sh", "-c", FS_LIST_SCRIPT_B64, "sh", dirB64], 60);
      if (out.exit_code !== 0) throw new MinictdError(500, "list_failed", `ls thất bại: ${out.stderr.slice(0, 200)}`);
      const entries = parseStatEntries(out.stdout).map((e) => {
        const nameD = decodeFsName(e.name_b64);
        return {
          name: nameD.display,
          path: displayPathB64(e.path_b64),
          name_b64: e.name_b64,
          path_b64: e.path_b64,
          type: e.type,
          size: e.size,
          mode: e.mode,
          mtime: e.mtime,
          owner: "",
        };
      });
      entries.sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === "dir" ? -1 : 1));
      return r({ path: displayPathB64(dirB64), path_b64: dirB64, home: "/", home_b64: encodePathB64("/"), entries });
    }
    if (sub === "files/read" && method === "GET") {
      const p = assertSafePathB64(q.get("path_b64"));
      const st = await execv2(id, ["/bin/sh", "-c", FS_STAT_ONE_SCRIPT_B64, "sh", p], 30);
      if (st.exit_code !== 0) throw new MinictdError(404, "not_found", `Không đọc được file: ${st.stderr.slice(0, 200)}`);
      const rcols = st.stdout.trim().split("\t"); // [type, size, mtime, mode]
      if (rcols.length < 4) throw new MinictdError(500, "read_failed", `stat trả kết quả lạ: ${st.stdout.slice(0, 80)}`);
      const [, sizeS, mtimeS, modeS] = rcols;
      const size = Number(sizeS);
      if (!Number.isFinite(size)) throw new MinictdError(500, "read_failed", `stat trả kết quả lạ: ${st.stdout.slice(0, 80)}`);
      if (size > FS_MAX_FILE) {
        throw new MinictdError(413, "too_large", `File (${size} bytes) vượt giới hạn đọc ${FS_MAX_FILE} bytes qua execv2 — tải bằng daemon API (phương án 2)`);
      }
      const b64 = await execv2(id, ["/bin/sh", "-c", FS_READ_SCRIPT_B64, "sh", p], 60);
      if (b64.exit_code !== 0) throw new MinictdError(500, "read_failed", `base64 thất bại: ${b64.stderr.slice(0, 200)}`);
      const { content, encoding } = decodeBest(b64ToBytes(b64.stdout));
      return r({ path: displayPathB64(p), path_b64: p, content, encoding, mode: modeS ?? "", mtime: Number(mtimeS) || 0, size });
    }
    if (sub === "files/content" && method === "PUT") {
      const b = (body ?? {}) as { path_b64?: string; content?: string };
      const p = assertSafePathB64(b.path_b64);
      const bytes = utf8Bytes(b.content ?? "");
      if (bytes.length > FS_MAX_FILE) throw new MinictdError(413, "too_large", `Nội dung ${bytes.length} bytes vượt giới hạn ghi ${FS_MAX_FILE} bytes`);
      const w = await execv2(id, ["/bin/sh", "-c", FS_WRITE_SCRIPT_B64, "sh", p], 60, bytesToB64(bytes));
      if (w.exit_code !== 0) throw new MinictdError(500, "write_failed", `ghi thất bại: ${w.stderr.slice(0, 200)}`);
      return r({ ok: true, path: displayPathB64(p), size: bytes.length });
    }
    if (sub === "files" && method === "POST") {
      const b = (body ?? {}) as { path_b64?: string; type?: string };
      const p = assertSafePathB64(b.path_b64);
      const script = b.type === "dir" ? FS_MKDIR_SCRIPT_B64 : FS_TOUCH_SCRIPT_B64;
      const c = await execv2(id, ["/bin/sh", "-c", script, "sh", p], 30);
      if (c.exit_code !== 0) throw new MinictdError(500, "create_failed", `tạo thất bại: ${c.stderr.slice(0, 200)}`);
      return r(await statEntry(id, p));
    }
    if (sub === "files/move" && method === "POST") {
      const b = (body ?? {}) as { from_b64?: string; to_b64?: string };
      const from = assertSafePathB64(b.from_b64);
      const to = assertSafePathB64(b.to_b64);
      const m = await execv2(id, ["/bin/sh", "-c", FS_MOVE_SCRIPT_B64, "sh", from, to], 60);
      if (m.exit_code !== 0) throw new MinictdError(500, "move_failed", `mv thất bại: ${m.stderr.slice(0, 200)}`);
      return r({ ok: true, path: displayPathB64(to) });
    }
    if (sub === "files/upload" && method === "POST") {
      const b = (body ?? {}) as { path_b64?: string; name?: string; content?: string; encoding?: string };
      const dir = assertSafePathB64(b.path_b64 ?? encodePathB64("/"));
      const name = assertSafeName(b.name);
      const full = joinPathB64(dir, name);
      let bytes: Uint8Array;
      if (b.encoding === "base64") bytes = b64ToBytes(String(b.content ?? ""));
      else bytes = utf8Bytes(String(b.content ?? ""));
      if (bytes.length > FS_MAX_FILE) throw new MinictdError(413, "too_large", `Upload ${bytes.length} bytes vượt giới hạn ${FS_MAX_FILE} bytes`);
      const w = await execv2(id, ["/bin/sh", "-c", FS_WRITE_SCRIPT_B64, "sh", full], 60, bytesToB64(bytes));
      if (w.exit_code !== 0) throw new MinictdError(500, "upload_failed", `upload thất bại: ${w.stderr.slice(0, 200)}`);
      return r(await statEntry(id, full));
    }
    if (sub === "files" && method === "DELETE") {
      const p = assertSafePathB64(q.get("path_b64"));
      // root guard on the DECODED bytes (never on a display string)
      if (b64ToBytes(p).length <= 1) throw new MinictdError(400, "bad_path", "Từ chối xoá / (workspace gốc)");
      const d = await execv2(id, ["/bin/sh", "-c", FS_DELETE_SCRIPT_B64, "sh", p], 120);
      if (d.exit_code !== 0) throw new MinictdError(500, "delete_failed", `xoá thất bại: ${d.stderr.slice(0, 200)}`);
      return r(undefined as void);
    }
    if (sub === "files/reset" && method === "POST") {
      throw new MinictdError(501, "unsupported", "reset workspace qua execv2 không an toàn (rm -rf toàn bộ home) — cần thiết kế daemon-side (phương án 2, chờ owner duyệt)");
    }
    return unsupported(method, path);
  }

  // ── templates (save-template) + backups (snapshot) ──
  if (path === "/v1/snapshots" && method === "GET") return r({ snapshots: await listArtifacts() });
  if (path === "/v1/snapshots" && method === "POST") {
    const b = (body ?? {}) as { source_sandbox_id?: string; name?: string; kind?: "template" | "backup" };
    const src = enc(b.source_sandbox_id ?? "");
    const name = String(b.name ?? "").trim();
    if (b.kind === "backup") await json("POST", `/v1/sandboxes/${src}/snapshot`, { backup: name });
    else await json("POST", `/v1/sandboxes/${src}/save-template`, { template: name });
    const all = await listArtifacts();
    const want = `${b.kind === "backup" ? "backup" : "template"}:${name}`;
    return r(all.find((s) => s.id === want) ?? { id: want, name, status: "ready", base_image: b.kind ?? "template", visibility: "private", created_at: new Date().toISOString() });
  }
  if (seg[0] === "v1" && seg[1] === "snapshots" && seg[2] && method === "GET") {
    const id = decodeURIComponent(seg[2]);
    const hit = (await listArtifacts()).find((s) => s.id === id || s.name === id);
    if (!hit) throw new MinictdError(404, "not_found", "Không tìm thấy template");
    return r(hit);
  }
  // GĐ3 mục 1 (issue #179): DELETE /v1/snapshots/{id} → remove template/backup.
  // id = "template:<name>" or "backup:<name>" (same as Artifact.Image).
  if (seg[0] === "v1" && seg[1] === "snapshots" && seg[2] && method === "DELETE") {
    const id = decodeURIComponent(seg[2]);
    const colon = id.indexOf(":");
    if (colon < 1) throw new MinictdError(400, "bad_id", `id không hợp lệ: ${id}`);
    const kind = id.slice(0, colon);
    const name = enc(id.slice(colon + 1));
    if (kind === "template") await json("POST", `/v1/templates/${name}/remove`);
    else if (kind === "backup") await json("POST", `/v1/backups/${name}/remove`);
    else throw new MinictdError(400, "bad_kind", `loại không hỗ trợ: ${kind}`);
    return r(undefined as void);
  }

  // ── fleet views (computed from per-instance stats) ──
  if (path === "/v1/monitoring") {
    const all = await loadAll();
    const fleet = fleetOf(all);
    history.push({ t: new Date().toISOString(), cpu: fleet.avg_cpu, mem_mb: fleet.mem_used_mb });
    if (history.length > HISTORY_MAX) history.shift();
    return r({
      fleet,
      sandboxes: all
        .filter((x) => x.stats)
        .map((x) => ({
          id: x.sbx.id,
          cpu_percent: x.stats!.cpu_percent,
          mem_usage_bytes: x.stats!.mem_usage_bytes,
          mem_limit_bytes: x.stats!.mem_limit_bytes,
          pids: x.stats!.pids,
          block_read_bytes: x.stats!.block_read_bytes,
          block_write_bytes: x.stats!.block_write_bytes,
          net_rx_bytes: x.stats!.net_rx_bytes,
          net_tx_bytes: x.stats!.net_tx_bytes,
        })),
      history: [...history],
    });
  }
  if (path === "/v1/overview") {
    const all = await loadAll();
    const count = (s: string) => all.filter((x) => x.sbx.status === s).length;
    return r({
      sandboxes: { total: all.length, running: count("running"), stopped: count("stopped"), creating: 0, error: 0 },
      users: { total: 1, admins: 1, operators: 0, viewers: 0, disabled: 0 },
      ports_exposed: all.reduce((a, x) => a + x.sbx.ports.length, 0),
      approvals_open: 0,
      net_events_24h: { total: 0, blocked: 0 },
      recent: all.slice(0, 8).map((x) => x.sbx),
      audit: [],
    });
  }
  if (path === "/v1/version" || path === "/v1/info") return r(await json("GET", path));

  // Issue #250: registry index proxy (GET /v1/registry/index?url=...)
  if (path === "/v1/registry/index" && method === "GET") {
    const regUrl = q.get("url");
    if (!regUrl) throw new MinictdError(400, "bad_request", "missing url parameter");
    const insecure = q.get("insecure") === "1";
    const fullUrl = `/v1/registry/index?url=${encodeURIComponent(regUrl)}${insecure ? "&insecure=1" : ""}`;
    return r(await json("GET", fullUrl));
  }
  // Issue #252: registry push (pack daemon template → registry blob)
  if (path === "/v1/registry/push" && method === "POST") {
    return r(await json("POST", "/v1/registry/push", body));
  }
  // Issue #252: registry pull (fetch + sha256 verify + SecureUnpack into template store)
  if (path === "/v1/registry/pull" && method === "POST") {
    return r(await json("POST", "/v1/registry/pull", body));
  }
  // Issue #269: M9M schedules proxy
  if (path === "/v1/schedules" && (method === "GET" || method === "POST")) {
    return r(await json(method, "/v1/schedules", body));
  }
  if (path === "/v1/schedules/health" && method === "GET") {
    return r(await json("GET", "/v1/schedules/health"));
  }
  if (seg[0] === "v1" && seg[1] === "schedules" && seg[2] && seg.length === 3) {
    const id = decodeURIComponent(seg[2]);
    if (method === "GET") return r(await json("GET", `/v1/schedules/${enc(id)}`));
    if (method === "DELETE") return r(await json("DELETE", `/v1/schedules/${enc(id)}`));
  }

  return unsupported(method, path);
}

/* ── streams ───────────────────────────────────────────────────────── */

/** follow a text stream (logs) with the Bearer header; one callback per line */
function followText(path: string, onData: (line: string) => void, onEnd?: () => void): () => void {
  const ctl = new AbortController();
  (async () => {
    try {
      const h: Record<string, string> = {};
      if (token()) h.Authorization = `Bearer ${token()}`;
      const res = await fetch(path, { headers: h, signal: ctl.signal, credentials: "omit", cache: "no-store" });
      if (!res.ok || !res.body) throw new Error(String(res.status));
      const rd = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await rd.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i: number;
        while ((i = buf.indexOf("\n")) >= 0) {
          onData(buf.slice(0, i));
          buf = buf.slice(i + 1);
        }
      }
      if (buf) onData(buf);
    } catch {
      /* aborted or stream closed */
    } finally {
      if (!ctl.signal.aborted) onEnd?.();
    }
  })();
  return () => ctl.abort();
}

/** stats poller that speaks the sandboxd metrics/stream frame shape */
function pollStats(id: string, intervalS: number, onData: (line: string) => void): () => void {
  let stop = false;
  const tick = async () => {
    if (stop) return;
    try {
      const st = await json<MinictdStats>("GET", `/v1/sandboxes/${enc(id)}/stats`);
      if (!stop) onData(JSON.stringify({ status: "running", stats: st }));
    } catch {
      /* transient */
    }
    if (!stop) timer = setTimeout(tick, intervalS * 1000);
  };
  let timer: ReturnType<typeof setTimeout> = setTimeout(tick, 0);
  return () => {
    stop = true;
    clearTimeout(timer);
  };
}

/* followSse reads SSE `data:` frames from a streaming fetch (for PTY terminal
   stdout). Each frame is `data: <json-string>\n\n`; the JSON string is parsed
   and passed to onData. GĐ3 mục 2 (issue #189). */
function followSse(path: string, onData: (data: string) => void, onEnd?: () => void): () => void {
  const ctl = new AbortController();
  const h: Record<string, string> = {};
  const t = token();
  if (t) h.Authorization = `Bearer ${t}`;
  (async () => {
    try {
      const res = await fetch(path, { headers: h, credentials: "omit", cache: "no-store", signal: ctl.signal });
      if (!res.ok || !res.body) { onEnd?.(); return; }
      const rd = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await rd.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        // SSE frames are separated by \n\n
        let i: number;
        while ((i = buf.indexOf("\n\n")) >= 0) {
          const frame = buf.slice(0, i);
          buf = buf.slice(i + 2);
          // parse "data: <json>" lines
          for (const line of frame.split("\n")) {
            if (line.startsWith("data: ")) {
              try {
                onData(JSON.parse(line.slice(6)) as string);
              } catch {
                /* partial frame */
              }
            }
          }
        }
      }
    } catch {
      /* aborted or stream closed */
    } finally {
      if (!ctl.signal.aborted) onEnd?.();
    }
  })();
  return () => ctl.abort();
}

export function minictdSse(fullPath: string, onData: (line: string) => void, onEnd?: () => void): () => void {
  const [path, qs = ""] = fullPath.split("?");
  const q = new URLSearchParams(qs);
  // GĐ3 mục 2: PTY terminal stream — /v1/sandboxes/{id}/terminal/{sid}/stream
  const tm = path.match(/^\/v1\/sandboxes\/([^/]+)\/terminal\/([^/]+)\/stream$/);
  if (tm) {
    const id = decodeURIComponent(tm[1]);
    const sid = decodeURIComponent(tm[2]);
    return followSse(`/v1/sandboxes/${enc(id)}/terminal/${enc(sid)}/stream`, onData, onEnd);
  }
  const m = path.match(/^\/v1\/sandboxes\/([^/]+)\/(logs|metrics\/stream)$/);
  if (!m) {
    onEnd?.();
    return () => {};
  }
  const id = decodeURIComponent(m[1]);
  if (m[2] === "logs") {
    const tail = q.get("tail") ?? "100";
    const follow = q.get("follow") === "true" || q.get("follow") === "1";
    return followText(`/v1/sandboxes/${enc(id)}/logs?tail=${enc(tail)}${follow ? "&follow=1" : ""}`, onData, onEnd);
  }
  return pollStats(id, Math.max(1, Number(q.get("interval") ?? 2)), onData);
}
