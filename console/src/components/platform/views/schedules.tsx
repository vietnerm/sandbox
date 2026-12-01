"use client";

import { useCallback, useState } from "react";
import { Calendar, Clock, Plus, Trash2, Activity, Zap } from "lucide-react";
import { toast } from "sonner";
import { del, get, post } from "@/console/api";
import { usePlatform } from "@/lib/platform-store";
import { Mono, PageHeader, Panel, SectionTitle } from "../primitives";

/* Schedules page: manage M9M workflow schedules via daemon proxy.
   Issue #269: M9M integration. Proxy endpoints /v1/schedules. */

interface Schedule {
  id: string;
  name: string;
  cron?: string;
  interval?: string;
  enabled: boolean;
  last_run?: string;
  next_run?: string;
  workflow?: string;
}

interface ScheduleList {
  schedules: Schedule[];
}

export function SchedulesView({ id }: { id: string }) {
  const me = usePlatform((s) => s.me);
  const canWrite = me?.role === "admin" || me?.role === "operator";

  const [schedules, setSchedules] = useState<Schedule[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [health, setHealth] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCron, setNewCron] = useState("0 * * * *");
  const [newWorkflow, setNewWorkflow] = useState("");
  const [creating, setCreating] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await get<ScheduleList>("/v1/schedules");
      setSchedules(data.schedules || []);
      setHealth(null);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Fetch failed";
      if (msg.includes("503") || msg.includes("not configured")) {
        setHealth("M9M not configured (set --m9m-url on daemon)");
        setSchedules([]);
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const checkHealth = useCallback(async () => {
    try {
      const data = await get<{ status: string }>("/v1/schedules/health");
      setHealth(`M9M: ${data.status}`);
      toast.success(`M9M health: ${data.status}`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Health check failed";
      setHealth(msg);
      toast.error(msg);
    }
  }, []);

  const createSchedule = async () => {
    if (!newName.trim()) return;
    setCreating(true);
    try {
      await post("/v1/schedules", {
        name: newName.trim(),
        cron: newCron.trim(),
        workflow: newWorkflow.trim() || undefined,
        enabled: true,
      });
      toast.success(`Schedule "${newName}" created`);
      setNewName("");
      setNewCron("0 * * * *");
      setNewWorkflow("");
      setShowCreate(false);
      refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Create failed";
      toast.error(msg);
    } finally {
      setCreating(false);
    }
  };

  const deleteSchedule = async (s: Schedule) => {
    if (!confirm(`Delete schedule "${s.name}"?`)) return;
    try {
      await del(`/v1/schedules/${s.id}`);
      toast.success(`Deleted "${s.name}"`);
      refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Delete failed";
      toast.error(msg);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <PageHeader title="Schedules" vi="Lịch trình tự động" />

      <Panel className="mt-6 p-6">
        <div className="flex items-center justify-between">
          <SectionTitle title="M9M Scheduler" vi="Bộ lập lịch" />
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
              <Clock className="size-3.5" /> {loading ? "Loading…" : "Refresh"}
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
          <div className="mt-4 rounded-lg border border-neon/30 bg-neon/5 p-4 space-y-3">
            <div className="text-sm font-medium text-gray-200">Create Schedule</div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="name (e.g. hourly-backup)"
                className="h-10 rounded-lg border border-line bg-navy/60 px-3 font-mono text-sm text-gray-100 placeholder:text-gray-600 outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <input
                type="text"
                value={newCron}
                onChange={(e) => setNewCron(e.target.value)}
                placeholder="cron (e.g. 0 * * * *)"
                className="h-10 rounded-lg border border-line bg-navy/60 px-3 font-mono text-sm text-gray-100 placeholder:text-gray-600 outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <input
                type="text"
                value={newWorkflow}
                onChange={(e) => setNewWorkflow(e.target.value)}
                placeholder="workflow JSON (optional)"
                className="h-10 rounded-lg border border-line bg-navy/60 px-3 font-mono text-sm text-gray-100 placeholder:text-gray-600 outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={createSchedule}
                disabled={creating || !newName.trim()}
                className="inline-flex items-center gap-2 rounded-lg border border-neon/40 bg-neon/10 px-4 py-2 text-sm font-medium text-neon transition-colors hover:bg-neon/20 disabled:opacity-40"
              >
                <Zap className="size-4" /> {creating ? "Creating…" : "Create"}
              </button>
              <button
                onClick={() => setShowCreate(false)}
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
          <div className="mt-4 space-y-2">
            {schedules.map((s) => (
              <div key={s.id} className="flex items-center gap-4 rounded-lg border border-line bg-navy/30 p-3">
                <Calendar className={`size-5 ${s.enabled ? "text-neon" : "text-gray-600"}`} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="font-medium text-gray-100">{s.name}</span>
                    {s.cron && <span className="text-xs font-mono text-gray-500">{s.cron}</span>}
                    {s.interval && <span className="text-xs font-mono text-gray-500">every {s.interval}</span>}
                  </div>
                  <div className="mt-0.5 flex items-center gap-3 text-[11px] text-gray-500">
                    {s.workflow && <span className="truncate">workflow: {s.workflow}</span>}
                    {s.last_run && <span>last: {s.last_run}</span>}
                    {s.next_run && <span>next: {s.next_run}</span>}
                    <span className={s.enabled ? "text-neon" : "text-gray-600"}>
                      {s.enabled ? "enabled" : "disabled"}
                    </span>
                  </div>
                </div>
                {canWrite && (
                  <button
                    onClick={() => deleteSchedule(s)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-gray-400 hover:border-danger/40 hover:text-danger"
                    title="Delete schedule"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </Panel>
      )}

      {schedules && schedules.length === 0 && !health && (
        <Panel className="mt-4 p-6 text-center text-sm text-gray-500">
          No schedules. Click "New" to create one, or "Health" to check M9M connection.
        </Panel>
      )}

      {schedules && schedules.length === 0 && health && (
        <Panel className="mt-4 p-6 text-center text-sm text-gray-500">
          {health}
        </Panel>
      )}
    </div>
  );
}
