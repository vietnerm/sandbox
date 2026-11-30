"use client";

import { useCallback, useState } from "react";
import { Boxes, Download, Hammer, Rocket, Search, Server, Terminal, Upload } from "lucide-react";
import { toast } from "sonner";
import { get, post, createSnapshot } from "@/console/api";
import { navigate as go } from "@/console/ui";
import { usePlatform } from "@/lib/platform-store";
import { Mono, PageHeader, Panel, SectionTitle } from "../primitives";

/* Registry browser page: browse registry index.json, pull templates into
   the daemon store, push daemon templates to the local registry.
   Issue #250 (browse) + #252 (push/pull endpoints). */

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
  const [pulling, setPulling] = useState<string | null>(null);
  const [pushName, setPushName] = useState("");
  const [pushVer, setPushVer] = useState("1.0");
  const [pushing, setPushing] = useState(false);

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

  const pullTemplate = async (e: RegistryEntry) => {
    setPulling(`${e.name}:${e.version}`);
    try {
      const regUrl = url.trim();
      await post("/v1/registry/pull", { url: regUrl, name: e.name, version: e.version });
      toast.success(`Pulled ${e.name}:${e.version} into template store`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Pull failed";
      toast.error(msg);
    } finally {
      setPulling(null);
    }
  };

  const pushTemplate = async () => {
    if (!pushName.trim() || !pushVer.trim()) return;
    setPushing(true);
    try {
      const res = await post<{ name: string; version: string; sha256: string; size_bytes: number }>(
        "/v1/registry/push",
        { name: pushName.trim(), version: pushVer.trim() },
      );
      toast.success(`Pushed ${res.name}:${res.version} (${fmtSize(res.size_bytes)})`);
      setPushName("");
      // Auto-browse local registry if URL is the local one
      if (url.includes("/registry/index.json")) {
        browse();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Push failed";
      toast.error(msg);
    } finally {
      setPushing(false);
    }
  };

  const useLocalRegistry = () => {
    setUrl(`${window.location.origin}/registry/index.json`);
    setInsecure(true);
  };

  // --- Build Template wizard (issue #255) ---
  const [buildName, setBuildName] = useState("");
  const [buildVer, setBuildVer] = useState("1.0");
  const [buildStep, setBuildStep] = useState<"idle" | "creating" | "editing" | "packing">("idle");
  const [builderSandbox, setBuilderSandbox] = useState<string | null>(null);

  const startBuild = async () => {
    if (!buildName.trim() || !buildVer.trim()) return;
    setBuildStep("creating");
    try {
      const sbxName = `builder-${buildName.trim()}`;
      await post("/v1/sandboxes", {
        name: sbxName,
        image: "base",
        command: ["/bin/sh", "-c", "sleep 3600"],
        resources: { cpus: 1, memory_mb: 512 },
      });
      setBuilderSandbox(sbxName);
      setBuildStep("editing");
      toast.success(`Builder sandbox "${sbxName}" created — edit files then Save & Pack`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Create failed";
      toast.error(msg);
      setBuildStep("idle");
    }
  };

  const saveAndPack = async () => {
    if (!builderSandbox || !buildName.trim()) return;
    setBuildStep("packing");
    try {
      // 1. Stop the builder sandbox (save-template requires stopped).
      await post(`/v1/sandboxes/${builderSandbox}/stop`, { timeout_sec: 5 });
      // 2. Save as template.
      await createSnapshot(builderSandbox, buildName.trim(), "template");
      // 3. Push to registry.
      const res = await post<{ name: string; version: string; sha256: string; size_bytes: number }>(
        "/v1/registry/push",
        { name: buildName.trim(), version: buildVer.trim() },
      );
      toast.success(`Packed & pushed ${res.name}:${res.version} (${fmtSize(res.size_bytes)})`);
      // 4. Cleanup builder sandbox.
      await post(`/v1/sandboxes/${builderSandbox}/remove`, {});
      // 5. Reset + auto-browse.
      setBuildStep("idle");
      setBuilderSandbox(null);
      setBuildName("");
      if (url.includes("/registry/index.json")) browse();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Pack failed";
      toast.error(msg);
      setBuildStep("editing"); // back to editing on error
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <PageHeader title="Registry" vi="Kho template từ xa" />

      {/* Browse section */}
      <Panel className="mt-6 p-6">
        <SectionTitle title="Browse Registry" vi="Duyệt kho" />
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
        <div className="mt-2 flex items-center gap-3">
          <button
            onClick={useLocalRegistry}
            className="text-[11px] text-gray-500 underline hover:text-gray-300"
          >
            Use local daemon registry ({window.location.origin}/registry/)
          </button>
          {insecure && (
            <span className="text-[11px] text-amber">Insecure: HTTP localhost only</span>
          )}
        </div>
      </Panel>

      {/* Push section — push daemon template to local registry */}
      {canWrite && (
        <Panel className="mt-4 p-6">
          <SectionTitle title="Push to Local Registry" vi="Đẩy template lên kho" />
          <p className="mt-1 text-[11px] text-gray-500">
            Pack a daemon template into the local registry directory (--registry-dir). Creates tar.gz + sha256 + updates index.json.
          </p>
          <div className="mt-3 flex items-center gap-3">
            <input
              type="text"
              value={pushName}
              onChange={(e) => setPushName(e.target.value)}
              placeholder="template name (from Templates page)"
              className="h-10 flex-1 rounded-lg border border-line bg-navy/60 px-3 font-mono text-sm text-gray-100 placeholder:text-gray-600 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <input
              type="text"
              value={pushVer}
              onChange={(e) => setPushVer(e.target.value)}
              placeholder="1.0"
              className="h-10 w-24 rounded-lg border border-line bg-navy/60 px-3 font-mono text-sm text-gray-100 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <button
              onClick={pushTemplate}
              disabled={pushing || !pushName.trim() || !pushVer.trim()}
              className="inline-flex items-center gap-2 rounded-lg border border-neon/40 bg-neon/10 px-4 py-2 text-sm font-medium text-neon transition-colors hover:bg-neon/20 disabled:opacity-40"
            >
              <Upload className="size-4" /> {pushing ? "Packing…" : "Push"}
            </button>
          </div>
        </Panel>
      )}

      {/* Build Template wizard (issue #255) */}
      {canWrite && (
        <Panel className="mt-4 p-6">
          <SectionTitle title="Build Template" vi="Tạo template từ sandbox" right={<Hammer className="size-4 text-gray-500" />} />
          <p className="mt-1 text-[11px] text-gray-500">
            Create a builder sandbox → edit files/configs → Save &amp; Pack into registry. Template đóng gói + push trong 1 bước.
          </p>

          {buildStep === "idle" && (
            <div className="mt-3 flex items-center gap-3">
              <input
                type="text"
                value={buildName}
                onChange={(e) => setBuildName(e.target.value)}
                placeholder="template name (e.g. alpine-web)"
                className="h-10 flex-1 rounded-lg border border-line bg-navy/60 px-3 font-mono text-sm text-gray-100 placeholder:text-gray-600 outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <input
                type="text"
                value={buildVer}
                onChange={(e) => setBuildVer(e.target.value)}
                placeholder="1.0"
                className="h-10 w-24 rounded-lg border border-line bg-navy/60 px-3 font-mono text-sm text-gray-100 outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <button
                onClick={startBuild}
                disabled={!buildName.trim() || !buildVer.trim()}
                className="inline-flex items-center gap-2 rounded-lg border border-neon/40 bg-neon/10 px-4 py-2 text-sm font-medium text-neon transition-colors hover:bg-neon/20 disabled:opacity-40"
              >
                <Rocket className="size-4" /> Create Builder
              </button>
            </div>
          )}

          {buildStep === "creating" && (
            <div className="mt-3 text-sm text-gray-500">Creating builder sandbox…</div>
          )}

          {buildStep === "editing" && builderSandbox && (
            <div className="mt-3 space-y-3">
              <div className="rounded-lg border border-neon/30 bg-neon/5 p-4">
                <div className="flex items-center gap-3">
                  <Terminal className="size-5 text-neon" />
                  <div className="flex-1">
                    <div className="text-sm font-medium text-gray-100">Builder sandbox: {builderSandbox}</div>
                    <div className="text-[11px] text-gray-500">Edit files via Terminal or Files page, then Save &amp; Pack below.</div>
                  </div>
                  <button
                    onClick={() => go(`/sandboxes/${builderSandbox}/terminal`)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-gray-400 hover:border-neon/40 hover:text-neon"
                  >
                    <Terminal className="size-3.5" /> Open Terminal
                  </button>
                  <button
                    onClick={() => go(`/sandboxes/${builderSandbox}`)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-gray-400 hover:border-neon/40 hover:text-neon"
                  >
                    <Server className="size-3.5" /> Details
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-500">Template: <span className="font-mono text-gray-300">{buildName}:{buildVer}</span></span>
                <button
                  onClick={saveAndPack}
                  className="inline-flex items-center gap-2 rounded-lg border border-neon/40 bg-neon/10 px-4 py-2 text-sm font-medium text-neon transition-colors hover:bg-neon/20"
                >
                  <Upload className="size-4" /> Save &amp; Pack
                </button>
                <button
                  onClick={() => { setBuildStep("idle"); setBuilderSandbox(null); }}
                  className="text-xs text-gray-500 underline hover:text-gray-300"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {buildStep === "packing" && (
            <div className="mt-3 text-sm text-gray-500">
              Packing: stop → save-template → push to registry…
            </div>
          )}
        </Panel>
      )}

      {/* Error */}
      {error && (
        <Panel className="mt-4 border-danger/30 bg-danger/5 p-4 text-sm text-danger">
          {error}
        </Panel>
      )}

      {/* Loading */}
      {loading && (
        <Panel className="mt-4 p-6 text-center text-sm text-gray-500">Fetching registry index…</Panel>
      )}

      {/* Template list */}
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
                {canWrite && (
                  <button
                    onClick={() => pullTemplate(e)}
                    disabled={pulling === `${e.name}:${e.version}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-neon/40 bg-neon/10 px-3 py-1.5 text-xs font-medium text-neon transition-colors hover:bg-neon/20 disabled:opacity-40"
                    title="Pull into daemon template store (sha256 verified, secureUnpack)"
                  >
                    <Download className="size-3.5" />
                    {pulling === `${e.name}:${e.version}` ? "Pulling…" : "Pull"}
                  </button>
                )}
                <button
                  onClick={() => {
                    const base = url.trim().replace(/\/index\.json$/, "");
                    const flag = insecure ? " --insecure" : "";
                    navigator.clipboard.writeText(`sandbox template pull ${base}/${e.name}:${e.version}${flag}`);
                    toast.success("CLI command copied");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-gray-400 hover:border-neon/40 hover:text-neon"
                  title="Copy CLI pull command"
                >
                  <span className="font-mono text-[10px]">CLI</span>
                </button>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {index && index.templates.length === 0 && (
        <Panel className="mt-4 p-6 text-center text-sm text-gray-500">Registry is empty (0 templates in index.json)</Panel>
      )}
    </div>
  );
}
