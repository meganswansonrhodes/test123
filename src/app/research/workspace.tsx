"use client";

import { useEffect, useMemo, useState } from "react";
import type { Competitor, Post, PostFormat, Workspace } from "./types";
import { EMPTY_WORKSPACE } from "./types";
import {
  analyzeFormats,
  analyzeGaps,
  analyzeHooks,
  analyzeThemes,
  exportMarkdown,
  summarizeCompetitor,
  topPostsAcrossAll,
} from "./analysis";

const STORAGE_KEY = "msr-competitor-research-v1";

function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

function splitTags(s: string): string[] {
  return s.split(",").map((t) => t.trim()).filter(Boolean);
}

function emptyPost(): Post {
  return {
    id: uid(),
    format: "reel",
    hook: "",
    caption: "",
    themes: [],
  };
}

function emptyCompetitor(): Competitor {
  return {
    id: uid(),
    handle: "",
    positioning: "",
    tags: [],
    posts: [],
  };
}

export default function Workspace() {
  const [ws, setWs] = useState<Workspace>(EMPTY_WORKSPACE);
  const [hydrated, setHydrated] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [view, setView] = useState<"data" | "analysis">("data");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setWs(JSON.parse(raw) as Workspace);
    } catch {
      // ignore parse errors
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ws));
  }, [ws, hydrated]);

  const active = useMemo(
    () => ws.competitors.find((c) => c.id === activeId) ?? null,
    [ws.competitors, activeId],
  );

  function commit(next: Workspace) {
    setWs({ ...next, updatedAt: Date.now() });
  }

  function addCompetitor() {
    const c = emptyCompetitor();
    commit({ ...ws, competitors: [...ws.competitors, c] });
    setActiveId(c.id);
  }

  function updateCompetitor(id: string, patch: Partial<Competitor>) {
    commit({
      ...ws,
      competitors: ws.competitors.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });
  }

  function removeCompetitor(id: string) {
    commit({ ...ws, competitors: ws.competitors.filter((c) => c.id !== id) });
    if (activeId === id) setActiveId(null);
  }

  function addPost(competitorId: string) {
    updateCompetitor(competitorId, {
      posts: [
        ...(ws.competitors.find((c) => c.id === competitorId)?.posts ?? []),
        emptyPost(),
      ],
    });
  }

  function updatePost(competitorId: string, postId: string, patch: Partial<Post>) {
    const c = ws.competitors.find((x) => x.id === competitorId);
    if (!c) return;
    updateCompetitor(competitorId, {
      posts: c.posts.map((p) => (p.id === postId ? { ...p, ...patch } : p)),
    });
  }

  function removePost(competitorId: string, postId: string) {
    const c = ws.competitors.find((x) => x.id === competitorId);
    if (!c) return;
    updateCompetitor(competitorId, { posts: c.posts.filter((p) => p.id !== postId) });
  }

  function downloadJson() {
    const blob = new Blob([JSON.stringify(ws, null, 2)], { type: "application/json" });
    triggerDownload(blob, "msr-competitor-research.json");
  }

  function downloadMarkdown() {
    const blob = new Blob([exportMarkdown(ws)], { type: "text/markdown" });
    triggerDownload(blob, "msr-competitor-research.md");
  }

  function importJson(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Workspace;
        if (parsed && Array.isArray(parsed.competitors)) commit(parsed);
      } catch {
        alert("Could not parse JSON.");
      }
    };
    reader.readAsText(file);
  }

  if (!hydrated) {
    return <div className="p-8 text-sm opacity-60">Loading workspace…</div>;
  }

  const totalPosts = ws.competitors.reduce((s, c) => s + c.posts.length, 0);

  return (
    <div className="flex flex-col min-h-screen">
      <header className="border-b border-black/10 dark:border-white/10 px-6 py-4 flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-lg font-semibold">MSR Competitor Content Research</h1>
          <p className="text-xs opacity-70">
            {ws.competitors.length} competitor(s) · {totalPosts} post(s) · target: 10 × 10
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <button
            onClick={() => setView("data")}
            className={`px-3 py-1.5 rounded border ${view === "data" ? "bg-foreground text-background" : "border-black/15 dark:border-white/15"}`}
          >
            Data
          </button>
          <button
            onClick={() => setView("analysis")}
            className={`px-3 py-1.5 rounded border ${view === "analysis" ? "bg-foreground text-background" : "border-black/15 dark:border-white/15"}`}
          >
            Analysis
          </button>
          <button onClick={downloadMarkdown} className="px-3 py-1.5 rounded border border-black/15 dark:border-white/15">
            Export .md
          </button>
          <button onClick={downloadJson} className="px-3 py-1.5 rounded border border-black/15 dark:border-white/15">
            Export JSON
          </button>
          <label className="px-3 py-1.5 rounded border border-black/15 dark:border-white/15 cursor-pointer">
            Import JSON
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) importJson(f);
                e.target.value = "";
              }}
            />
          </label>
        </div>
      </header>

      {view === "data" ? (
        <div className="flex flex-1 min-h-0">
          <aside className="w-64 border-r border-black/10 dark:border-white/10 p-3 flex flex-col gap-2 overflow-y-auto">
            <button
              onClick={addCompetitor}
              className="text-sm px-3 py-2 rounded bg-foreground text-background"
            >
              + Add competitor
            </button>
            <ul className="flex flex-col gap-1 mt-2">
              {ws.competitors.map((c) => (
                <li key={c.id}>
                  <button
                    onClick={() => setActiveId(c.id)}
                    className={`w-full text-left px-3 py-2 rounded text-sm ${activeId === c.id ? "bg-black/10 dark:bg-white/10" : "hover:bg-black/5 dark:hover:bg-white/5"}`}
                  >
                    <div className="font-medium truncate">@{c.handle || "(no handle)"}</div>
                    <div className="text-xs opacity-60">{c.posts.length}/10 posts</div>
                  </button>
                </li>
              ))}
              {!ws.competitors.length && (
                <li className="text-xs opacity-60 px-2 py-4">
                  Add your first competitor to start.
                </li>
              )}
            </ul>
          </aside>

          <main className="flex-1 overflow-y-auto p-6">
            {active ? (
              <CompetitorEditor
                competitor={active}
                onChange={(patch) => updateCompetitor(active.id, patch)}
                onRemove={() => removeCompetitor(active.id)}
                onAddPost={() => addPost(active.id)}
                onUpdatePost={(pid, patch) => updatePost(active.id, pid, patch)}
                onRemovePost={(pid) => removePost(active.id, pid)}
              />
            ) : (
              <EmptyState onAdd={addCompetitor} />
            )}
          </main>
        </div>
      ) : (
        <AnalysisView workspace={ws} />
      )}
    </div>
  );
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="max-w-xl mx-auto mt-12 text-sm leading-relaxed">
      <h2 className="text-xl font-semibold mb-3">How to use this</h2>
      <ol className="list-decimal list-inside space-y-2 opacity-90">
        <li>Open Instagram yourself and pick 10 competitors.</li>
        <li>For each one, scroll their grid and pick their top 10 posts (highest likes / most saved / viral reels).</li>
        <li>Click <strong>+ Add competitor</strong> and paste handle, positioning, and for each post: the hook (first line of caption or on-screen text), caption, format, themes (comma-separated), and engagement numbers if visible.</li>
        <li>Switch to <strong>Analysis</strong> to see hook patterns, theme frequency, format mix, gap analysis vs. your pillars, and the top 10 posts across everyone.</li>
        <li>Export as Markdown or JSON to keep a record.</li>
      </ol>
      <p className="mt-6 opacity-70">
        Data is stored locally in your browser (localStorage). Nothing is sent to a server.
      </p>
      <button onClick={onAdd} className="mt-6 px-4 py-2 rounded bg-foreground text-background">
        + Add your first competitor
      </button>
    </div>
  );
}

function CompetitorEditor({
  competitor,
  onChange,
  onRemove,
  onAddPost,
  onUpdatePost,
  onRemovePost,
}: {
  competitor: Competitor;
  onChange: (patch: Partial<Competitor>) => void;
  onRemove: () => void;
  onAddPost: () => void;
  onUpdatePost: (postId: string, patch: Partial<Post>) => void;
  onRemovePost: (postId: string) => void;
}) {
  return (
    <div className="max-w-3xl">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="flex-1">
          <label className="block text-xs opacity-70 mb-1">Handle</label>
          <input
            value={competitor.handle}
            onChange={(e) => onChange({ handle: e.target.value.replace(/^@/, "") })}
            placeholder="competitorhandle"
            className="w-full px-3 py-2 rounded border border-black/15 dark:border-white/15 bg-transparent"
          />
        </div>
        <button
          onClick={() => {
            if (confirm(`Remove @${competitor.handle || "(no handle)"}?`)) onRemove();
          }}
          className="text-xs px-3 py-2 rounded border border-red-500/40 text-red-600 dark:text-red-400 mt-5"
        >
          Delete
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div>
          <label className="block text-xs opacity-70 mb-1">Positioning (one sentence)</label>
          <input
            value={competitor.positioning}
            onChange={(e) => onChange({ positioning: e.target.value })}
            placeholder="e.g. Faith-based mindset coach for female founders"
            className="w-full px-3 py-2 rounded border border-black/15 dark:border-white/15 bg-transparent"
          />
        </div>
        <div>
          <label className="block text-xs opacity-70 mb-1">Tags (comma-separated)</label>
          <input
            value={competitor.tags.join(", ")}
            onChange={(e) => onChange({ tags: splitTags(e.target.value) })}
            placeholder="christian, mindset, burnout"
            className="w-full px-3 py-2 rounded border border-black/15 dark:border-white/15 bg-transparent"
          />
        </div>
      </div>

      <div className="mb-6">
        <label className="block text-xs opacity-70 mb-1">Notes</label>
        <textarea
          value={competitor.notes ?? ""}
          onChange={(e) => onChange({ notes: e.target.value })}
          placeholder="What resonates? What do they do well? Where's the gap?"
          rows={3}
          className="w-full px-3 py-2 rounded border border-black/15 dark:border-white/15 bg-transparent"
        />
      </div>

      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold">Top posts ({competitor.posts.length}/10)</h3>
        <button
          onClick={onAddPost}
          disabled={competitor.posts.length >= 10}
          className="text-sm px-3 py-1.5 rounded bg-foreground text-background disabled:opacity-40"
        >
          + Add post
        </button>
      </div>

      <ul className="flex flex-col gap-4">
        {competitor.posts.map((p, i) => (
          <li key={p.id} className="border border-black/10 dark:border-white/10 rounded p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs opacity-60">Post {i + 1}</span>
              <button
                onClick={() => onRemovePost(p.id)}
                className="text-xs px-2 py-1 rounded border border-black/15 dark:border-white/15"
              >
                Remove
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-[150px_1fr] gap-3 mb-3">
              <div>
                <label className="block text-xs opacity-70 mb-1">Format</label>
                <select
                  value={p.format}
                  onChange={(e) => onUpdatePost(p.id, { format: e.target.value as PostFormat })}
                  className="w-full px-2 py-2 rounded border border-black/15 dark:border-white/15 bg-transparent"
                >
                  <option value="reel">Reel</option>
                  <option value="carousel">Carousel</option>
                  <option value="static">Static</option>
                  <option value="story">Story</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs opacity-70 mb-1">URL (optional)</label>
                <input
                  value={p.url ?? ""}
                  onChange={(e) => onUpdatePost(p.id, { url: e.target.value })}
                  placeholder="https://www.instagram.com/p/…"
                  className="w-full px-3 py-2 rounded border border-black/15 dark:border-white/15 bg-transparent"
                />
              </div>
            </div>
            <div className="mb-3">
              <label className="block text-xs opacity-70 mb-1">Hook (first line / on-screen text)</label>
              <input
                value={p.hook}
                onChange={(e) => onUpdatePost(p.id, { hook: e.target.value })}
                placeholder="e.g. Stop proving. Start being."
                className="w-full px-3 py-2 rounded border border-black/15 dark:border-white/15 bg-transparent"
              />
            </div>
            <div className="mb-3">
              <label className="block text-xs opacity-70 mb-1">Caption</label>
              <textarea
                value={p.caption}
                onChange={(e) => onUpdatePost(p.id, { caption: e.target.value })}
                rows={3}
                className="w-full px-3 py-2 rounded border border-black/15 dark:border-white/15 bg-transparent"
              />
            </div>
            <div className="mb-3">
              <label className="block text-xs opacity-70 mb-1">Themes (comma-separated)</label>
              <input
                value={p.themes.join(", ")}
                onChange={(e) => onUpdatePost(p.id, { themes: splitTags(e.target.value) })}
                placeholder="identity, burnout, rest"
                className="w-full px-3 py-2 rounded border border-black/15 dark:border-white/15 bg-transparent"
              />
            </div>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
              <NumberField label="Likes" value={p.likes} onChange={(v) => onUpdatePost(p.id, { likes: v })} />
              <NumberField label="Comments" value={p.comments} onChange={(v) => onUpdatePost(p.id, { comments: v })} />
              <NumberField label="Saves" value={p.saves} onChange={(v) => onUpdatePost(p.id, { saves: v })} />
              <NumberField label="Shares" value={p.shares} onChange={(v) => onUpdatePost(p.id, { shares: v })} />
              <NumberField label="Views" value={p.views} onChange={(v) => onUpdatePost(p.id, { views: v })} />
            </div>
            <div className="mt-3">
              <label className="block text-xs opacity-70 mb-1">Notes / inspiration to steal</label>
              <textarea
                value={p.notes ?? ""}
                onChange={(e) => onUpdatePost(p.id, { notes: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 rounded border border-black/15 dark:border-white/15 bg-transparent"
              />
            </div>
          </li>
        ))}
        {!competitor.posts.length && (
          <li className="text-xs opacity-60">No posts yet. Add up to 10 top posts.</li>
        )}
      </ul>
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | undefined;
  onChange: (v: number | undefined) => void;
}) {
  return (
    <div>
      <label className="block text-xs opacity-70 mb-1">{label}</label>
      <input
        type="number"
        min={0}
        value={value ?? ""}
        onChange={(e) => {
          const v = e.target.value;
          onChange(v === "" ? undefined : Number(v));
        }}
        className="w-full px-2 py-2 rounded border border-black/15 dark:border-white/15 bg-transparent text-sm"
      />
    </div>
  );
}

function AnalysisView({ workspace }: { workspace: Workspace }) {
  const hooks = useMemo(() => analyzeHooks(workspace), [workspace]);
  const themes = useMemo(() => analyzeThemes(workspace), [workspace]);
  const formats = useMemo(() => analyzeFormats(workspace), [workspace]);
  const gaps = useMemo(() => analyzeGaps(workspace), [workspace]);
  const top = useMemo(() => topPostsAcrossAll(workspace, 10), [workspace]);
  const summaries = useMemo(
    () => workspace.competitors.map(summarizeCompetitor),
    [workspace.competitors],
  );

  if (!workspace.competitors.length) {
    return (
      <div className="p-8 text-sm opacity-70">
        Add competitors and posts in the Data view to see analysis.
      </div>
    );
  }

  return (
    <main className="p-6 flex flex-col gap-10 overflow-y-auto">
      <Section title="Competitor summaries">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {summaries.map((s) => (
            <div key={s.handle} className="border border-black/10 dark:border-white/10 rounded p-4 text-sm">
              <div className="font-semibold">@{s.handle || "(no handle)"}</div>
              <div className="text-xs opacity-70 mt-1">
                {s.postCount} posts · avg engagement {s.avgEngagement} · mostly {s.dominantFormat}
              </div>
              <div className="mt-2 text-xs">
                <span className="opacity-70">Themes: </span>
                {s.dominantThemes.join(", ") || "—"}
              </div>
              {s.topPost && (
                <div className="mt-3 text-xs opacity-90">
                  <span className="opacity-70">Top hook: </span>
                  <span className="italic">{s.topPost.hook || "(no hook)"}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </Section>

      <Section title="Top 10 posts across all competitors">
        <ol className="flex flex-col gap-2 text-sm">
          {top.map((t, i) => (
            <li key={t.post.id} className="border border-black/10 dark:border-white/10 rounded p-3">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium">#{i + 1} · @{t.handle} · {t.post.format}</span>
                <span className="text-xs opacity-70">score {t.score}</span>
              </div>
              <div className="mt-1 italic">{t.post.hook || "(no hook)"}</div>
              {t.post.themes.length > 0 && (
                <div className="mt-1 text-xs opacity-70">{t.post.themes.join(", ")}</div>
              )}
            </li>
          ))}
        </ol>
      </Section>

      <Section title="Hook patterns">
        <div className="flex flex-col gap-3 text-sm">
          {hooks.map((h) => (
            <div key={h.pattern} className="border border-black/10 dark:border-white/10 rounded p-3">
              <div className="font-medium">{h.pattern} <span className="opacity-60 text-xs">× {h.count}</span></div>
              <ul className="mt-2 text-xs opacity-80 list-disc list-inside">
                {h.examples.map((e, i) => (
                  <li key={i}><strong>@{e.handle}:</strong> {e.hook}</li>
                ))}
              </ul>
            </div>
          ))}
          {!hooks.length && <div className="text-xs opacity-60">No hook data yet.</div>}
        </div>
      </Section>

      <Section title="Theme frequency">
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
          {themes.slice(0, 24).map((t) => (
            <li key={t.theme} className="flex justify-between border border-black/10 dark:border-white/10 rounded px-3 py-2">
              <span>{t.theme}</span>
              <span className="text-xs opacity-70">{t.count} · {t.competitors.length} comp(s)</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Format mix">
        <ul className="flex flex-col gap-2 text-sm">
          {formats.map((f) => (
            <li key={f.format} className="flex justify-between border border-black/10 dark:border-white/10 rounded px-3 py-2">
              <span>{f.format}</span>
              <span className="text-xs opacity-70">{f.count} posts · avg engagement {f.avgEngagement}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Gap analysis vs. your pillars">
        <div className="flex flex-col gap-2 text-sm">
          {gaps.map((g) => (
            <div
              key={g.pillar}
              className={`border rounded p-3 ${g.covered ? "border-black/10 dark:border-white/10" : "border-green-500/50 bg-green-500/5"}`}
            >
              <div className="font-medium">
                {g.pillar} {g.covered ? "" : "— whitespace"}
              </div>
              <div className="text-xs opacity-80 mt-1">{g.opportunity}</div>
              {g.competitorCoverage.length > 0 && (
                <div className="text-xs opacity-70 mt-1">
                  Covered by: {g.competitorCoverage.map((c) => `@${c.handle} (${c.hits})`).join(", ")}
                </div>
              )}
            </div>
          ))}
        </div>
      </Section>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-base font-semibold mb-3">{title}</h2>
      {children}
    </section>
  );
}
