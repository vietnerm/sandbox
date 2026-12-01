"use client";

import { useCallback, useState } from "react";
import {
  Calendar, Clock, Plus, Trash2, Activity, Zap, Play, AlertTriangle, Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { del, get, patch, post } from "@/console/api";
import { usePlatform } from "@/lib/platform-store";
import { Mono, PageHeader, Panel, SectionTitle, Segmented, VI } from "../primitives";

/* Schedules page — built-in cron scheduler (issue #269 v2).
   Daemon stores schedules in <state-dir>/schedules.json; a goroutine ticks
   every minute and fires matching ones. This view speaks the daemon API:
     GET    /v1/schedules            list
     POST   /v1/schedules            create
     GET    /v1/schedules/health     {status, schedules}
     PATCH  /v1/schedules/{id}       toggle enabled / edit
     POST   /v1/schedules/{id}/run   trigger now (run-now)
     DELETE /v1/schedules/{id}       remove
   No external M9M process — one server. */

type Action = "run" | "stop" | "remove" | "stack_up";

interface Schedule {
  id: string;
  name: string;
  cron: string;
  enabled: boolean;
  action: Action;
  image?: string;
  cmd?: string[];
  sandbox_name?: string;
  stack_file?: string;
  backend?: string;
  network?: string;
  last_run?: string;
  next_run?: string;
  last_error?: string;
  run_count?: number;
  created?: string;
}

interface ScheduleList {
  schedules: Schedule[];
}

const ACTIONS: Array<{ value: Action; label: string }> = [
  { value: "run", label: "Run" },
  { value: "stop", label: "Stop" },
  { value: "remove", label: "Remove" },
  { value: "stack_up", label: "Stack" },
];

const ACTION_STYLE: Record<Action, string> = {
  run:      "text-neon border-neon/30 bg-neon/10",
  stop:     "text-warn border-warn/30 bg-warn/10",
  remove:   "text-danger border-danger/30 bg-danger/10",
  stack_up: "text-info border-info/30 bg-info/10",
};

const CRON_PRESETS: Array<{ label: string; cron: string }> = [
  { label: "Every 5 min",  cron: "*/5 * * * *" },
  { label: "Hourly",       cron: "0 * * * *" },
  { label: "Daily 00:00",  cron: "0 0 * * *" },
  { label: "Weekly Mon",   cron: "0 0 * * 1" },
];

// cronHuman turns a 5-field cron into a short Vietnamese/English hint.
function cronHuman(cron: string): string {
  const f = cron.trim().split(/\s+/);
  if (f.length !== 5) return "";
  const [min, hour, dom, mon, dow] = f;
  if (min === "*/5" && hour === "*" && dom === "*" && mon === "*" && dow === "*") return "mỗi 5 phút";
  if (min === "0" && hour === "*" && dom === "*" && mon === "*" && dow === "*") return "mỗi giờ lúc :00";
  if (min === "0" && hour === "0" && dom === "*" && mon === "*" && dow === "*") return "hàng ngày lúc 00:00";
  if (min === "0" && hour === "0" && dom === "*" && mon === "*" && dow === "1") return "mỗi thứ Hai 00:00";
  if (min.startsWith("*/")) return `mỗi ${min.slice(2)} phút`;
  if (hour.startsWith("*/")) return `mỗi ${hour.slice(2)} giờ`;
  return "";
}

function fmtTime(s?: string): string {
  if (!s) return "—";
  // RFC3339 → local-ish short. Keep it simple: show as-is trimmed.
  try {
    const d = new Date(s);
    if (isNaN(d.getTime())) return s;
    return d.toLocaleString(undefined, { month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  } catch {
    return s;
  }
}

export function SchedulesView({ id }: { id: string }) {
  const me = usePlatform((s) => s.me);
  const canWrite = me?.role === "admin" || me?.role === "operator";

  const [schedules, setSchedules] = useState<Schedule[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [health, setHealth] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null); // schedule id with an in-flight toggle/run

  // create-form state
  const [showCreate, setShowCreate] = useState(false);
  const [fName, setFName] = useState("");
  const [fCron, setFCron] = useState("0 * * * *");
  const [fAction, setFAction] = useState<Action>("run");
  const [fImage, setFImage] = useState("");
  const [fSandbox, setFSandbox] = useState("");
  const [fCmd, setFCmd] = useState("");
  const [fStack, setFStack] = useState("");
  const [fBackend, setFBackend] = useState("");
  const [fNetwork, setFNetwork] = useState("");
  const [creating, setCreating] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await get<ScheduleList>("/v1/schedules");
      setSchedules(data.schedules || []);
      setHealth(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Fetch failed");
      setSchedules([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const checkHealth = useCallback(async () => {
    try {
      const data = await get<{ status: string; schedules?: number }>("/v1/schedules/health");
      const n = data.schedules ?? 0;
      setHealth(data.status === "running" ? `Built-in scheduler: running (${n} schedule${n === 1 ? "" : "s"})` : `Scheduler: ${data.status}`);
      toast.success(`Scheduler ${data.status}`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Health check failed";
      setHealth(msg);
      toast.error(msg);
    }
  }, []);

  const resetForm = () => {
    setFName(""); setFCron("0 * * * *"); setFAction("run");
    setFImage(""); setFSandbox(""); setFCmd(""); setFStack("");
    setFBackend(""); setFNetwork("");
  };

  const createSchedule = async () => {
    if (!fName.trim()) return;
    if (!fCron.trim()) { toast.error("Cron expression is required"); return; }
    if (fAction === "run" && (!fImage.trim() || !fSandbox.trim())) {
      toast.error("Action 'run' needs both image and sandbox name"); return;
    }
    if ((fAction === "stop" || fAction === "remove") && !fSandbox.trim()) {
      toast.error(`Action '${fAction}' needs a sandbox name`); return;
    }
    if (fAction === "stack_up" && !fStack.trim()) {
      toast.error("Action 'stack_up' needs a stack file path"); return;
    }
    setCreating(true);
    try {
      const body: Record<string, unknown> = {
        name: fName.trim(),
        cron: fCron.trim(),
        action: fAction,
        enabled: true,
      };
      if (fAction === "run") {
        body.image = fImage.trim();
        body.sandbox_name = fSandbox.trim();
        if (fCmd.trim()) body.cmd = fCmd.trim().split(/\s+/);
        if (fBackend.trim()) body.backend = fBackend.trim();
        if (fNetwork.trim()) body.network = fNetwork.trim();
      } else if (fAction === "stop" || fAction === "remove") {
        body.sandbox_name = fSandbox.trim();
      } else if (fAction === "stack_up") {
        body.stack_file = fStack.trim();
      }
      await post("/v1/schedules", body);
      toast.success(`Schedule "${fName}" created`);
      resetForm();
      setShowCreate(false);
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Create failed");
    } finally {
      setCreating(false);
    }
  };

  const toggleSchedule = async (s: Schedule) => {
    setBusyId(s.id);
    try {
      await patch(`/v1/schedules/${s.id}`, { enabled: !s.enabled });
      toast.success(`${s.name} ${s.enabled ? "disabled" : "enabled"}`);
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Toggle failed");
    } finally {
      setBusyId(null);
    }
  };

  const runNow = async (s: Schedule) => {
    setBusyId(s.id);
    try {
      await post(`/v1/schedules/${s.id}/run`);
      toast.success(`"${s.name}" fired`);
      refresh();
    } catch (e) {
      // 500 = action ran but failed (LastError recorded); still surface it.
      const msg = e instanceof Error ? e.message : "Run failed";
      toast.error(`"${s.name}" failed: ${msg}`);
      refresh(); // so the card shows LastError + bumped RunCount
    } finally {
      setBusyId(null);
    }
  };

  const deleteSchedule = async (s: Schedule) => {
    if (!confirm(`Delete schedule "${s.name}"?`)) return;
    try {
      await del(`/v1/schedules/${s.id}`);
      toast.success(`Deleted "${s.name}"`);
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Delete failed");
    }
  };

  const needImage = fAction === "run";
  const needSandbox = fAction === "run" || fAction === "stop" || fAction === "remove";
  const needStack = fAction === "stack_up";

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <PageHeader
        title="Schedules"
        vi="Lịch trình tự động"
        subtitle="Built-in cron scheduler — no external process"
      />

      <Panel className="mt-6 p-6">
        <div className="flex items-center justify-between">
          <SectionTitle title="Scheduler" vi="Bộ lập lịch cron" />
          <div className="flex items-center gap-2">
            <button
              onClick={checkHealth}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-gray-400 hover:border-neon/40 hover:text-neon"
            >
              <Activity className="size-3.5" /> Health
            </button>
            <button
              onClick={refresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neon/40 bg-neon/10 px-3 py-1.5 text-xs font-medium text-neon transition-colors hover:bg-neon/20 disabled:opacity-40"
            >
              {loading ? <Loader2 className="size-3.5 animate-spin" /> : <Clock className="size-3.5" />}
              {loading ? "Loading…" : "Refresh"}
            </button>
            {canWrite && (
              <button
                onClick={() => setShowCreate(!showCreate)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-neon/40 bg-neon/10 px-3 py-1.5 text-xs font-medium text-neon transition-colors hover:bg-neon/20"
              >
                <Plus className="size-3.5" /> New
              </button>
            )}
          </div>
        </div>

        {health && (
          <div className="mt-3 rounded-lg border border-line bg-navy/30 p-3 text-sm text-gray-400">
            {health}
          </div>
        )}

        {showCreate && canWrite && (
          <div className="mt-4 rounded-lg border border-neon/30 bg-neon/5 p-4 space-y-4">
            <div className="text-sm font-medium text-gray-200">Create Schedule</div>

            {/* name + cron */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="text-[11px] text-gray-500">name</span>
                <input
                  value={fName}
                  onChange={(e) => setFName(e.target.value)}
                  placeholder="hourly-backup"
                  className="h-10 w-full rounded-lg border border-line bg-navy/60 px-3 font-mono text-sm text-gray-100 placeholder:text-gray-600 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-gray-500">cron (min hour day month weekday)</span>
                <input
                  value={fCron}
                  onChange={(e) => setFCron(e.target.value)}
                  placeholder="0 * * * *"
                  className="h-10 w-full rounded-lg border border-line bg-navy/60 px-3 font-mono text-sm text-gray-100 placeholder:text-gray-600 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </label>
            </div>

            {/* cron presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-gray-500 mr-1">presets:</span>
              {CRON_PRESETS.map((p) => (
                <button
                  key={p.cron}
                  onClick={() => setFCron(p.cron)}
                  className={`rounded-md border px-2 py-0.5 text-[11px] transition-colors ${
                    fCron === p.cron
                      ? "border-neon/40 bg-neon/10 text-neon"
                      : "border-line bg-surface text-gray-400 hover:border-neon/30 hover:text-neon"
                  }`}
                >
                  {p.label}
                </button>
              ))}
              {cronHuman(fCron) && (
                <span className="ml-1 text-[11px] text-gray-500">— {cronHuman(fCron)}</span>
              )}
            </div>

            {/* action selector */}
            <div className="space-y-1">
              <span className="text-[11px] text-gray-500">action</span>
              <Segmented<Action>
                options={ACTIONS}
                value={fAction}
                onChange={setFAction}
              />
            </div>

            {/* conditional fields */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {needImage && (
                <>
                  <label className="space-y-1">
                    <span className="text-[11px] text-gray-500">image *</span>
                    <input
                      value={fImage}
                      onChange={(e) => setFImage(e.target.value)}
                      placeholder="base"
                      className="h-10 w-full rounded-lg border border-line bg-navy/60 px-3 font-mono text-sm text-gray-100 placeholder:text-gray-600 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-gray-500">sandbox name *</span>
                    <input
                      value={fSandbox}
                      onChange={(e) => setFSandbox(e.target.value)}
                      placeholder="hourly-task"
                      className="h-10 w-full rounded-lg border border-line bg-navy/60 px-3 font-mono text-sm text-gray-100 placeholder:text-gray-600 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                  </label>
                  <label className="space-y-1 sm:col-span-2">
                    <span className="text-[11px] text-gray-500">cmd (optional, space-separated)</span>
                    <input
                      value={fCmd}
                      onChange={(e) => setFCmd(e.target.value)}
                      placeholder="/bin/sh -c echo done"
                      className="h-10 w-full rounded-lg border border-line bg-navy/60 px-3 font-mono text-sm text-gray-100 placeholder:text-gray-600 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-gray-500">backend (optional)</span>
                    <Segmented<string>
                      size="sm"
                      options={[
                        { value: "", label: "minict" },
                        { value: "firecracker", label: "microVM" },
                      ]}
                      value={fBackend}
                      onChange={setFBackend}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-gray-500">network (optional)</span>
                    <Segmented<string>
                      size="sm"
                      options={[
                        { value: "", label: "default" },
                        { value: "none", label: "none" },
                        { value: "egress", label: "egress" },
                      ]}
                      value={fNetwork}
                      onChange={setFNetwork}
                    />
                  </label>
                </>
              )}
              {needSandbox && !needImage && (
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-[11px] text-gray-500">sandbox name *</span>
                  <input
                    value={fSandbox}
                    onChange={(e) => setFSandbox(e.target.value)}
                    placeholder="nightly-worker"
                    className="h-10 w-full rounded-lg border border-line bg-navy/60 px-3 font-mono text-sm text-gray-100 placeholder:text-gray-600 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </label>
              )}
              {needStack && (
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-[11px] text-gray-500">stack file path *</span>
                  <input
                    value={fStack}
                    onChange={(e) => setFStack(e.target.value)}
                    placeholder="/path/to/stack.json"
                    className="h-10 w-full rounded-lg border border-line bg-navy/60 px-3 font-mono text-sm text-gray-100 placeholder:text-gray-600 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </label>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={createSchedule}
                disabled={creating || !fName.trim() || !fCron.trim()}
                className="inline-flex items-center gap-2 rounded-lg border border-neon/40 bg-neon/10 px-4 py-2 text-sm font-medium text-neon transition-colors hover:bg-neon/20 disabled:opacity-40"
              >
                {creating ? <Loader2 className="size-4 animate-spin" /> : <Zap className="size-4" />}
                {creating ? "Creating…" : "Create"}
              </button>
              <button
                onClick={() => { setShowCreate(false); resetForm(); }}
                className="text-xs text-gray-500 underline hover:text-gray-300"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </Panel>

      {error && (
        <Panel className="mt-4 border-danger/30 bg-danger/5 p-4 text-sm text-danger">
          {error}
        </Panel>
      )}

      {schedules && schedules.length > 0 && (
        <Panel className="mt-4 p-6">
          <SectionTitle title={`Schedules (${schedules.length})`} vi="Danh sách lịch" />
          <div className="mt-4 max-h-[28rem] space-y-2 overflow-y-auto pr-1">
            {schedules.map((s) => {
              const target =
                s.action === "run" ? `${s.image ?? "—"} → ${s.sandbox_name ?? "—"}`
                : s.action === "stack_up" ? s.stack_file ?? "—"
                : s.sandbox_name ?? "—";
              return (
                <div
                  key={s.id}
                  className="flex flex-col gap-3 rounded-lg border border-line bg-navy/30 p-3 sm:flex-row sm:items-center"
                >
                  <Calendar className={`size-5 shrink-0 ${s.enabled ? "text-neon" : "text-gray-600"}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-medium text-gray-100">{s.name}</span>
                      <span className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] uppercase ${ACTION_STYLE[s.action]}`}>
                        {s.action}
                      </span>
                      <Mono className="text-xs text-gray-500">{s.cron}</Mono>
                      {cronHuman(s.cron) && <span className="text-[11px] text-gray-600">— {cronHuman(s.cron)}</span>}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-gray-500">
                      <span className="truncate">target: <span className="text-gray-400">{target}</span></span>
                      {s.backend && <span>backend: <span className="text-gray-400">{s.backend}</span></span>}
                      {s.network && <span>net: <span className="text-gray-400">{s.network}</span></span>}
                      <span>next: <span className="text-gray-400">{fmtTime(s.next_run)}</span></span>
                      <span>last: <span className="text-gray-400">{fmtTime(s.last_run)}</span></span>
                      {(s.run_count ?? 0) > 0 && <span>runs: <span className="text-gray-400">{s.run_count}</span></span>}
                    </div>
                    {s.last_error && (
                      <div className="mt-1 flex items-start gap-1.5 text-[11px] text-danger">
                        <AlertTriangle className="mt-0.5 size-3 shrink-0" />
                        <span className="break-all">{s.last_error}</span>
                      </div>
                    )}
                  </div>
                  {canWrite && (
                    <div className="flex shrink-0 items-center gap-1.5">
                      {/* enable/disable toggle */}
                      <button
                        onClick={() => toggleSchedule(s)}
                        disabled={busyId === s.id}
                        title={s.enabled ? "Disable" : "Enable"}
                        className={`rounded-lg border px-2.5 py-1.5 text-[11px] transition-colors disabled:opacity-40 ${
                          s.enabled
                            ? "border-neon/40 bg-neon/10 text-neon hover:bg-neon/20"
                            : "border-line bg-surface text-gray-500 hover:border-gray-400 hover:text-gray-300"
                        }`}
                      >
                        {s.enabled ? "on" : "off"}
                      </button>
                      {/* run now */}
                      <button
                        onClick={() => runNow(s)}
                        disabled={busyId === s.id}
                        title="Run now"
                        className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] text-gray-400 hover:border-neon/40 hover:text-neon disabled:opacity-40"
                      >
                        {busyId === s.id ? <Loader2 className="size-3 animate-spin" /> : <Play className="size-3" />}
                        Run
                      </button>
                      {/* delete */}
                      <button
                        onClick={() => deleteSchedule(s)}
                        disabled={busyId === s.id}
                        title="Delete schedule"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-gray-400 hover:border-danger/40 hover:text-danger disabled:opacity-40"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Panel>
      )}

      {schedules && schedules.length === 0 && (
        <Panel className="mt-4 p-6 text-center text-sm text-gray-500">
          No schedules yet. Click <span className="text-neon">New</span> to create one, or <span className="text-neon">Health</span> to verify the built-in scheduler.
        </Panel>
      )}

      <p className="mt-4 text-center text-[11px] text-gray-600">
        Schedules are stored on the daemon (<Mono>state-dir/schedules.json</Mono>) and fire via the built-in cron ticker — one process, no external scheduler. <VI>Bộ lập lịch nằm sẵn trong daemon.</VI>
      </p>
    </div>
  );
}
