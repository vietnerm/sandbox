"use client";

import { useCallback, useState } from "react";
import { Boxes, Download, ExternalLink, Search, Server } from "lucide-react";
import { toast } from "sonner";
import { get, type Sandbox as ApiSandbox } from "@/console/api";
import { navigate as go } from "@/console/ui";
import { isDemo } from "@/console/api";
import { usePlatform } from "@/lib/platform-store";
import { cn } from "@/lib/utils";
import { Mono, PageHeader, Panel, SectionTitle, StatusPill } from "../primitives";

/* Registry browser page: enter a registry URL, fetch index.json via the
   daemon proxy (GET /v1/registry/index?url=...), display available
   templates, show CLI pull command per template. Issue #250. */

interface RegistryEntry {
  name: string;
  version: string;
  sha256: string;
  size_bytes: number;
  created: string;
}
interface RegistryIndex {
  version: number;
  templates: RegistryEntry[];
}

function fmtSize(n: number): string {
  if (!n) return "—";
  const u = ["B", "KiB", "MiB", "GiB"];
  const i = Math.min(u.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  return `${(n / 1024 ** i).toFixed(i ? 1 : 0)} ${u[i]}`;
}

export function RegistryView({ id }: { id: string }) {
  const me = usePlatform((s) => s.me);
  const canWrite = me?.role === "admin" || me?.role === "operator";

  const [url, setUrl] = useState("");
  const [insecure, setInsecure] = useState(false);
  const [loading, setLoading] = useState(false);
  const [index, setIndex] = useState<RegistryIndex | null>(null);
  const [error, setError] = useState("");

  const browse = useCallback(async () => {
    if (!url.trim()) return;
    setLoading(true);
    setError("");
    setIndex(null);
    try {
      const q = new URLSearchParams({ url: url.trim() });
      if (insecure) q.set("insecure", "1");
      const data = await get<RegistryIndex>(`/v1/registry/index?${q}`);
      setIndex(data);
      toast.success(`Registry: ${data.templates.length} templates`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Fetch failed";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [url, insecure]);

  const pullCmd = (e: RegistryEntry) => {
    const base = url.trim().replace(/\/index\.json$/, "");
    const flag = insecure ? " --insecure" : "";
    return `sandbox template pull ${base}/${e.name}:${e.version}${flag}`;
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <PageHeader title="Registry" vi="Kho template từ xa" />

      <Panel className="mt-6 p-6">
        <SectionTitle title="Registry URL" vi="Địa chỉ kho" />
        <div className="mt-3 flex items-center gap-3">
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && browse()}
            placeholder="https://my-registry.example.com/index.json"
            className="h-10 flex-1 rounded-lg border border-line bg-navy/60 px-3 font-mono text-sm text-gray-100 placeholder:text-gray-600 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <label className="flex items-center gap-1.5 text-xs text-gray-500">
            <input type="checkbox" checked={insecure} onChange={(e) => setInsecure(e.target.checked)} className="size-3.5" />
            insecure
          </label>
          <button
            onClick={browse}
            disabled={loading || !url.trim()}
            className="inline-flex items-center gap-2 rounded-lg border border-neon/40 bg-neon/10 px-4 py-2 text-sm font-medium text-neon transition-colors hover:bg-neon/20 disabled:opacity-40"
          >
            <Search className="size-4" /> Browse
          </button>
        </div>
        {insecure && (
          <p className="mt-2 text-[11px] text-amber">Insecure mode: HTTP allowed for localhost only (HTTPS required otherwise).</p>
        )}
      </Panel>

      {error && (
        <Panel className="mt-4 border-danger/30 bg-danger/5 p-4 text-sm text-danger">
          {error}
        </Panel>
      )}

      {loading && (
        <Panel className="mt-4 p-6 text-center text-sm text-gray-500">Fetching registry index…</Panel>
      )}

      {index && index.templates.length > 0 && (
        <Panel className="mt-4 p-6">
          <SectionTitle title={`Templates (${index.templates.length})`} vi="Danh sách template" right={<Mono className="text-[10px] text-gray-500">v{index.version}</Mono>} />
          <div className="mt-4 space-y-2">
            {index.templates.map((e, i) => (
              <div key={`${e.name}-${e.version}-${i}`} className="flex items-center gap-4 rounded-lg border border-line bg-navy/30 p-3">
                <Boxes className="size-5 text-gray-500" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="font-medium text-gray-100">{e.name}</span>
                    <span className="text-xs text-gray-500">v{e.version}</span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-3 text-[11px] text-gray-500">
                    <span>{fmtSize(e.size_bytes)}</span>
                    <span className="font-mono truncate">{e.sha256.slice(0, 16)}…</span>
                    <span>{e.created}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="hidden lg:block">
                    <code className="rounded bg-navy/60 px-2 py-1 text-[10px] text-gray-400">{pullCmd(e)}</code>
                  </div>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(pullCmd(e));
                      toast.success("Pull command copied");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-gray-400 hover:border-neon/40 hover:text-neon"
                    title="Copy pull command"
                  >
                    <Download className="size-3.5" /> Pull
                  </button>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[11px] text-gray-500">
            Pull via CLI: <code className="font-mono">sandbox template pull &lt;url&gt;/&lt;name&gt;:&lt;ver&gt;</code> — sha256 verified, secureUnpack.
          </p>
        </Panel>
      )}

      {index && index.templates.length === 0 && (
        <Panel className="mt-4 p-6 text-center text-sm text-gray-500">Registry is empty (0 templates in index.json)</Panel>
      )}
    </div>
  );
}
