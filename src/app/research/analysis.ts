import type { Competitor, Post, Workspace } from "./types";

export type HookPattern = {
  pattern: string;
  examples: { handle: string; hook: string }[];
  count: number;
};

export type ThemeFrequency = {
  theme: string;
  count: number;
  competitors: string[];
};

export type FormatBreakdown = {
  format: string;
  count: number;
  avgEngagement: number;
};

export type CompetitorSummary = {
  handle: string;
  postCount: number;
  avgEngagement: number;
  topPost: Post | null;
  dominantFormat: string;
  dominantThemes: string[];
};

const HOOK_PATTERNS: { label: string; test: (hook: string) => boolean }[] = [
  { label: "Question hook", test: (h) => /\?/.test(h) },
  { label: "Number / listicle", test: (h) => /^\s*\d+\b/.test(h) || /\b\d+\s+(ways|things|signs|reasons|lessons|steps|habits|truths|mistakes)/i.test(h) },
  { label: "\"You\" callout", test: (h) => /\byou(?:'re|r| are| were| need| have| should| keep| feel)\b/i.test(h) },
  { label: "Contrarian / myth-bust", test: (h) => /\b(stop|don't|never|unpopular|nobody|no one|actually|myth|lie|truth is)\b/i.test(h) },
  { label: "Confession / story open", test: (h) => /^(i |my |last |the day|when i|i used to|i almost|i quit)/i.test(h) },
  { label: "Command / imperative", test: (h) => /^(read this|watch this|save this|listen|here's|here is|if you)\b/i.test(h) },
  { label: "Transformation / before-after", test: (h) => /\b(from|to|went from|became|changed|rewired|healed|freed)\b/i.test(h) },
  { label: "Faith / scripture cue", test: (h) => /\b(god|jesus|christ|holy spirit|scripture|bible|prayer|faith|grace|gospel)\b/i.test(h) },
];

function engagement(p: Post): number {
  return (p.likes ?? 0) + (p.comments ?? 0) * 3 + (p.saves ?? 0) * 5 + (p.shares ?? 0) * 5;
}

function normalizeTheme(t: string): string {
  return t.trim().toLowerCase();
}

export function summarizeCompetitor(c: Competitor): CompetitorSummary {
  const scored = c.posts.map((p) => ({ p, e: engagement(p) }));
  const sorted = [...scored].sort((a, b) => b.e - a.e);
  const avg = scored.length ? scored.reduce((s, x) => s + x.e, 0) / scored.length : 0;

  const formatCounts = new Map<string, number>();
  for (const p of c.posts) formatCounts.set(p.format, (formatCounts.get(p.format) ?? 0) + 1);
  const dominantFormat =
    [...formatCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";

  const themeCounts = new Map<string, number>();
  for (const p of c.posts) for (const t of p.themes) {
    const k = normalizeTheme(t);
    if (!k) continue;
    themeCounts.set(k, (themeCounts.get(k) ?? 0) + 1);
  }
  const dominantThemes = [...themeCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([t]) => t);

  return {
    handle: c.handle,
    postCount: c.posts.length,
    avgEngagement: Math.round(avg),
    topPost: sorted[0]?.p ?? null,
    dominantFormat,
    dominantThemes,
  };
}

export function analyzeHooks(workspace: Workspace): HookPattern[] {
  const buckets = new Map<string, HookPattern>();
  for (const c of workspace.competitors) {
    for (const p of c.posts) {
      const hook = p.hook.trim();
      if (!hook) continue;
      for (const def of HOOK_PATTERNS) {
        if (!def.test(hook)) continue;
        const existing = buckets.get(def.label) ?? {
          pattern: def.label,
          examples: [],
          count: 0,
        };
        existing.count += 1;
        if (existing.examples.length < 5) {
          existing.examples.push({ handle: c.handle, hook });
        }
        buckets.set(def.label, existing);
      }
    }
  }
  return [...buckets.values()].sort((a, b) => b.count - a.count);
}

export function analyzeThemes(workspace: Workspace): ThemeFrequency[] {
  const counts = new Map<string, { count: number; competitors: Set<string> }>();
  for (const c of workspace.competitors) {
    for (const p of c.posts) {
      for (const raw of p.themes) {
        const t = normalizeTheme(raw);
        if (!t) continue;
        const entry = counts.get(t) ?? { count: 0, competitors: new Set<string>() };
        entry.count += 1;
        entry.competitors.add(c.handle);
        counts.set(t, entry);
      }
    }
  }
  return [...counts.entries()]
    .map(([theme, v]) => ({ theme, count: v.count, competitors: [...v.competitors] }))
    .sort((a, b) => b.count - a.count);
}

export function analyzeFormats(workspace: Workspace): FormatBreakdown[] {
  const agg = new Map<string, { count: number; total: number }>();
  for (const c of workspace.competitors) {
    for (const p of c.posts) {
      const e = engagement(p);
      const cur = agg.get(p.format) ?? { count: 0, total: 0 };
      cur.count += 1;
      cur.total += e;
      agg.set(p.format, cur);
    }
  }
  return [...agg.entries()]
    .map(([format, v]) => ({
      format,
      count: v.count,
      avgEngagement: v.count ? Math.round(v.total / v.count) : 0,
    }))
    .sort((a, b) => b.count - a.count);
}

const MY_PILLARS = [
  { pillar: "Identity-level transformation", keywords: ["identity", "rewire", "transformation", "worth", "self-concept"] },
  { pillar: "Christ-centered performance", keywords: ["christ", "jesus", "god", "faith", "gospel", "scripture", "holy spirit", "prayer"] },
  { pillar: "Burnout & nervous system", keywords: ["burnout", "drowning", "overwhelm", "nervous system", "regulation", "rest", "sabbath"] },
  { pillar: "Second-guessing / external validation", keywords: ["validation", "second guess", "approval", "people pleasing", "perfection", "comparison"] },
  { pillar: "High-performing women", keywords: ["high achiever", "ambition", "career", "business", "ceo", "founder", "leader"] },
  { pillar: "Fear → faith", keywords: ["fear", "anxiety", "trust", "surrender", "control", "worry"] },
];

export type GapAnalysis = {
  pillar: string;
  covered: boolean;
  competitorCoverage: { handle: string; hits: number }[];
  opportunity: string;
};

export function analyzeGaps(workspace: Workspace): GapAnalysis[] {
  return MY_PILLARS.map(({ pillar, keywords }) => {
    const coverage: { handle: string; hits: number }[] = [];
    for (const c of workspace.competitors) {
      let hits = 0;
      for (const p of c.posts) {
        const blob = `${p.hook} ${p.caption} ${p.themes.join(" ")}`.toLowerCase();
        for (const k of keywords) if (blob.includes(k)) hits += 1;
      }
      if (hits > 0) coverage.push({ handle: c.handle, hits });
    }
    coverage.sort((a, b) => b.hits - a.hits);
    const covered = coverage.length > 0;
    const opportunity = covered
      ? `${coverage.length} competitor(s) touch this — differentiate with your Christ-centered angle and identity-level framing.`
      : `No competitor is covering this clearly. Strong whitespace for your voice.`;
    return { pillar, covered, competitorCoverage: coverage, opportunity };
  });
}

export function topPostsAcrossAll(workspace: Workspace, limit = 10): { handle: string; post: Post; score: number }[] {
  const all: { handle: string; post: Post; score: number }[] = [];
  for (const c of workspace.competitors) {
    for (const p of c.posts) all.push({ handle: c.handle, post: p, score: engagement(p) });
  }
  return all.sort((a, b) => b.score - a.score).slice(0, limit);
}

export function exportMarkdown(workspace: Workspace): string {
  const lines: string[] = [];
  lines.push(`# Competitor Research — generated ${new Date(workspace.updatedAt || Date.now()).toISOString()}`);
  lines.push("");
  lines.push(`Competitors: ${workspace.competitors.length}`);
  lines.push("");
  for (const c of workspace.competitors) {
    const s = summarizeCompetitor(c);
    lines.push(`## @${c.handle}`);
    lines.push(`- Positioning: ${c.positioning || "—"}`);
    lines.push(`- Tags: ${c.tags.join(", ") || "—"}`);
    lines.push(`- Posts: ${s.postCount} | Avg engagement: ${s.avgEngagement} | Dominant format: ${s.dominantFormat}`);
    lines.push(`- Dominant themes: ${s.dominantThemes.join(", ") || "—"}`);
    if (c.notes) lines.push(`- Notes: ${c.notes}`);
    lines.push("");
    for (const p of c.posts) {
      lines.push(`### [${p.format}] ${p.hook || "(no hook)"}`);
      if (p.url) lines.push(`- URL: ${p.url}`);
      lines.push(`- Themes: ${p.themes.join(", ") || "—"}`);
      lines.push(`- Likes: ${p.likes ?? "—"} | Comments: ${p.comments ?? "—"} | Saves: ${p.saves ?? "—"} | Shares: ${p.shares ?? "—"} | Views: ${p.views ?? "—"}`);
      if (p.caption) lines.push(`- Caption: ${p.caption.replace(/\n/g, " ")}`);
      if (p.notes) lines.push(`- Notes: ${p.notes}`);
      lines.push("");
    }
  }
  lines.push("## Hook patterns");
  for (const h of analyzeHooks(workspace)) {
    lines.push(`- ${h.pattern} (${h.count})`);
    for (const ex of h.examples) lines.push(`  - @${ex.handle}: ${ex.hook}`);
  }
  lines.push("");
  lines.push("## Theme frequency");
  for (const t of analyzeThemes(workspace).slice(0, 20)) {
    lines.push(`- ${t.theme} — ${t.count} posts across ${t.competitors.length} competitor(s)`);
  }
  lines.push("");
  lines.push("## Gap analysis vs. your pillars");
  for (const g of analyzeGaps(workspace)) {
    lines.push(`- **${g.pillar}** — ${g.opportunity}`);
  }
  return lines.join("\n");
}
