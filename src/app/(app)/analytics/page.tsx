"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuthorization } from "@/hooks/useAuthorization";
import {
  fetchOrganizationTokenUsage,
  type OrganizationAnalyticsRange,
  type OrganizationTokenUsageAnalytics,
} from "@/lib/api";

const ranges: Array<{ value: OrganizationAnalyticsRange; label: string }> = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "all", label: "All time" },
];
const numberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
const formatNumber = (value: number) => numberFormat.format(value || 0);

function dateLabel(value: string, monthly = false) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, monthly
    ? { month: "short", year: "numeric", timeZone: "UTC" }
    : { month: "short", day: "numeric", timeZone: "UTC" }).format(date);
}

function Metric({ title, value, detail }: { title: string; value: number; detail?: string }) {
  return <div className="rounded-2xl p-4" style={{ background: "var(--surface-card)", border: "1px solid var(--border)" }}>
    <p className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>{title}</p>
    <p className="mt-2 text-2xl font-semibold tracking-tight" style={{ color: "var(--text-primary)" }}>{formatNumber(value)}</p>
    {detail && <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>{detail}</p>}
  </div>;
}

function UsageChart({ data, monthly }: { data: OrganizationTokenUsageAnalytics["time_series"]; monthly: boolean }) {
  if (!data.length || !data.some((point) => point.total_tokens > 0)) {
    const calls = data.reduce((sum, point) => sum + point.model_calls, 0);
    return <div className="flex min-h-56 flex-col items-center justify-center rounded-2xl px-5 py-8 text-center" style={{ background: "var(--surface-hover)", border: "1px dashed var(--border)" }}>
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl" style={{ color: "var(--accent)", background: "rgba(99,102,241,0.1)" }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-5 w-5" aria-hidden="true"><path d="M4 19V5M4 19h17M8 15v-3M13 15V8M18 15V5" /></svg>
      </div>
      <p className="mt-3 text-sm font-medium" style={{ color: "var(--text-primary)" }}>{calls ? "Token details are unavailable" : "No token usage in this period"}</p>
      <p className="mt-1 max-w-md text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>{calls ? `${formatNumber(calls)} model calls were recorded, but provider token counts were unavailable.` : "Provider-reported input and output totals will appear here after your organisation uses Nexesis AI."}</p>
    </div>;
  }

  const width = 720;
  const height = 190;
  const padding = { left: 8, right: 8, top: 14, bottom: 18 };
  const max = Math.max(1, ...data.map((point) => point.total_tokens));
  const points = (key: "input_tokens" | "output_tokens" | "total_tokens") => data.map((point, index) => {
    const x = padding.left + (data.length === 1 ? (width - padding.left - padding.right) / 2 : (index / (data.length - 1)) * (width - padding.left - padding.right));
    const y = height - padding.bottom - (point[key] / max) * (height - padding.top - padding.bottom);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  const labels = [data[0], data[Math.floor((data.length - 1) / 2)], data[data.length - 1]];
  return <div>
    <div className="mb-4 flex flex-wrap gap-x-5 gap-y-2 text-xs" style={{ color: "var(--text-secondary)" }}>
      <span className="flex items-center gap-2"><i className="h-0.5 w-4 rounded" style={{ background: "var(--accent)" }} />Total tokens</span>
      <span className="flex items-center gap-2"><i className="h-0.5 w-4 rounded" style={{ background: "#38bdf8" }} />Input</span>
      <span className="flex items-center gap-2"><i className="h-0.5 w-4 rounded" style={{ background: "#34d399" }} />Output</span>
    </div>
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Provider-reported input, output, and total token usage over time" className="h-48 w-full overflow-visible">
      {[0, 1, 2].map((line) => <line key={line} x1={padding.left} x2={width - padding.right} y1={padding.top + line * 52} y2={padding.top + line * 52} stroke="var(--border)" strokeDasharray="3 5" />)}
      <polyline points={points("total_tokens")} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
      <polyline points={points("input_tokens")} fill="none" stroke="#38bdf8" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <polyline points={points("output_tokens")} fill="none" stroke="#34d399" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
    <div className="mt-1 flex justify-between text-[11px]" style={{ color: "var(--text-muted)" }}>
      {labels.map((point, index) => <span key={`${point.date}-${index}`}>{dateLabel(point.date, monthly)}</span>)}
    </div>
  </div>;
}

function CompletenessNotice({ data }: { data: OrganizationTokenUsageAnalytics }) {
  const usage = data.selected_period;
  if (usage.usage_data_completeness === "no_data") return <div className="rounded-2xl p-4" style={{ background: "var(--surface-card)", border: "1px solid var(--border)" }}>
    <p className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>Usage history starts with persistent tracking</p>
    <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>{data.tracking_started_at ? `Reliable records begin ${dateLabel(data.tracking_started_at)}.` : "No persistent token records are available yet. Older usage cannot be reconstructed from chat content."}</p>
  </div>;
  if (usage.usage_data_completeness === "incomplete") return <div className="rounded-2xl p-4" style={{ background: "rgba(245,158,11,0.06)", border: "1px solid rgba(245,158,11,0.3)" }}>
    <p className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>Some provider usage details are missing</p>
    <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>{formatNumber(usage.usage_unavailable_calls)} calls had no usage metadata and {formatNumber(usage.usage_partial_calls)} had partial metadata. Missing token amounts are not estimated.</p>
  </div>;
  return <div className="rounded-2xl p-4 text-xs" style={{ background: "var(--surface-card)", border: "1px solid var(--border)", color: "var(--text-muted)" }}>Usage totals use provider-reported metadata. Cached tokens are already included in input tokens.</div>;
}

export default function AnalyticsPage() {
  const [range, setRange] = useState<OrganizationAnalyticsRange>("30d");
  const { can, isLoading: authorizationLoading } = useAuthorization();
  const authorized = can("analytics.view", "organization");
  const query = useQuery({
    queryKey: ["organization", "token-usage", range],
    queryFn: () => fetchOrganizationTokenUsage(range),
    enabled: authorized,
    staleTime: 30_000,
    retry: 1,
  });

  if (authorizationLoading) return <main className="mx-auto min-h-0 w-full max-w-6xl flex-1 overflow-y-auto p-5 sm:p-8"><div className="h-8 w-48 animate-pulse rounded" style={{ background: "var(--surface-hover)" }} /><div className="mt-5 h-44 animate-pulse rounded-2xl" style={{ background: "var(--surface-card)" }} /></main>;
  if (!authorized) return <main className="mx-auto min-h-0 w-full max-w-4xl flex-1 overflow-y-auto p-5 sm:p-8"><div className="rounded-2xl p-6" style={{ background: "var(--surface-card)", border: "1px solid var(--border)" }}><h1 className="text-xl font-semibold" style={{ color: "var(--text-primary)" }}>Analytics access required</h1><p className="mt-2 text-sm" style={{ color: "var(--text-muted)" }}>Ask an organisation administrator to grant organisation analytics access.</p></div></main>;

  return <main className="mx-auto min-h-0 w-full min-w-0 max-w-6xl flex-1 space-y-5 overflow-y-auto p-5 pb-10 sm:p-8">
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: "var(--accent)" }}>Organisation insights</p><h1 className="mt-1 text-2xl font-bold" style={{ color: "var(--text-primary)" }}>Token analytics</h1><p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>Provider-reported model usage across your organisation.</p></div>
      <div className="flex flex-wrap gap-2" aria-label="Reporting period">
        {ranges.map((item) => <button key={item.value} type="button" aria-pressed={range === item.value} onClick={() => setRange(item.value)} className="rounded-xl px-3 py-2 text-sm font-medium" style={{ background: range === item.value ? "var(--accent)" : "var(--surface-card)", color: range === item.value ? "white" : "var(--text-secondary)", border: `1px solid ${range === item.value ? "var(--accent)" : "var(--border)"}` }}>{item.label}</button>)}
      </div>
    </header>
    {query.isPending && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" aria-label="Loading analytics">{Array.from({ length: 5 }, (_, index) => <div key={index} className="h-24 animate-pulse rounded-2xl" style={{ background: "var(--surface-card)" }} />)}</div>}
    {query.isError && <div className="rounded-2xl p-5" role="alert" style={{ background: "var(--surface-card)", border: "1px solid rgba(239,68,68,0.3)" }}><h2 className="font-semibold" style={{ color: "var(--text-primary)" }}>Analytics could not be loaded</h2><p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>Check your connection and access, then try again.</p><button type="button" onClick={() => void query.refetch()} className="mt-4 rounded-xl px-4 py-2 text-sm font-medium text-white" style={{ background: "var(--accent)" }}>Try again</button></div>}
    {query.data && <AnalyticsContent data={query.data} range={range} refreshing={query.isFetching} onRefresh={() => void query.refetch()} />}
  </main>;
}

function AnalyticsContent({ data, range, refreshing, onRefresh }: { data: OrganizationTokenUsageAnalytics; range: OrganizationAnalyticsRange; refreshing: boolean; onRefresh: () => void }) {
  const current = data.selected_period;
  const rangeName = ranges.find((item) => item.value === range)?.label.toLowerCase() ?? "selected period";
  const sections = [
    { id: "overview", label: "Overview", detail: "Totals and trends" },
    { id: "members", label: "Members", detail: "Usage by colleague" },
    { id: "models", label: "Models", detail: "Provider breakdown" },
  ] as const;

  return <div className="space-y-5">
    <nav className="grid gap-2 sm:grid-cols-3" aria-label="Analytics sections">
      {sections.map((item) => <a key={item.id} href={`#analytics-${item.id}`} className="flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-left" style={{ background: "var(--surface-card)", border: "1px solid var(--border)", color: "var(--text-secondary)" }}><span className="text-sm font-medium">{item.label}</span><span className="text-xs opacity-75">{item.detail}</span></a>)}
    </nav>

    <div id="analytics-overview" className="space-y-5 scroll-mt-5">
      <section className="rounded-2xl p-5 sm:p-6" style={{ background: "var(--surface-card)", border: "1px solid var(--border)" }}>
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>All-time token consumption</h2><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>For {data.organisation.name}; includes retained usage from current and former members.</p></div><button type="button" onClick={onRefresh} disabled={refreshing} className="rounded-lg px-3 py-2 text-xs disabled:opacity-50" style={{ border: "1px solid var(--border)", color: "var(--text-secondary)" }}>{refreshing ? "Refreshing…" : "Refresh"}</button></div>
        <p className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl" style={{ color: "var(--text-primary)" }}>{formatNumber(data.all_time.total_tokens)} <span className="text-base font-medium" style={{ color: "var(--text-muted)" }}>tokens</span></p>
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs" style={{ color: "var(--text-muted)" }}><span>Input {formatNumber(data.all_time.input_tokens)}</span><span>Output {formatNumber(data.all_time.output_tokens)}</span><span>Calls {formatNumber(data.all_time.model_calls)}</span><span>Members {formatNumber(data.all_time.members_with_usage)}</span></div>
      </section>
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" aria-label={`Token usage for ${rangeName}`}>
        <Metric title={`${rangeName[0].toUpperCase()}${rangeName.slice(1)} tokens`} value={current.total_tokens} detail="Input + output" />
        <Metric title="Input tokens" value={current.input_tokens} detail={`${formatNumber(current.cached_tokens)} cached · included above`} />
        <Metric title="Output tokens" value={current.output_tokens} />
        <Metric title="Model calls" value={current.model_calls} detail={`${formatNumber(current.chat_turns)} chat turns`} />
        <Metric title="Members with usage" value={current.members_with_usage} />
      </section>
      <CompletenessNotice data={data} />
      <section className="rounded-2xl p-5 sm:p-6" style={{ background: "var(--surface-card)", border: "1px solid var(--border)" }}><div className="mb-5"><h2 className="font-semibold" style={{ color: "var(--text-primary)" }}>Token consumption over time</h2><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>Input, output and combined provider-reported tokens · {rangeName}</p></div><UsageChart data={data.time_series} monthly={range === "all"} /></section>
    </div>

    <section id="analytics-members" className="min-w-0 scroll-mt-5 rounded-2xl p-5 sm:p-6" style={{ background: "var(--surface-card)", border: "1px solid var(--border)" }}>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-semibold" style={{ color: "var(--text-primary)" }}>Member usage</h2><p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>Token consumption by colleague · {rangeName}</p></div><p className="text-sm" style={{ color: "var(--text-muted)" }}>{formatNumber(current.members_with_usage)} members with usage</p></div>
      {data.members.length ? <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm"><caption className="sr-only">Token consumption by organisation member</caption><thead><tr className="text-xs" style={{ color: "var(--text-muted)" }}>{["Member", "Input", "Output", "Total", "Calls"].map((label) => <th key={label} className="border-b px-3 py-3 font-medium" style={{ borderColor: "var(--border)" }}>{label}</th>)}</tr></thead><tbody>{data.members.map((member) => <tr key={member.user_id} style={{ color: "var(--text-secondary)" }}><td className="border-b px-3 py-3 font-medium" style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}>{member.member_name}</td><td className="border-b px-3 py-3" style={{ borderColor: "var(--border)" }}>{formatNumber(member.input_tokens)}</td><td className="border-b px-3 py-3" style={{ borderColor: "var(--border)" }}>{formatNumber(member.output_tokens)}</td><td className="border-b px-3 py-3 font-semibold" style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}>{formatNumber(member.total_tokens)}</td><td className="border-b px-3 py-3" style={{ borderColor: "var(--border)" }}>{formatNumber(member.model_calls)}</td></tr>)}</tbody></table></div> : <p className="rounded-xl p-5 text-sm" style={{ background: "var(--surface-hover)", color: "var(--text-muted)" }}>No member usage has been recorded in this period.</p>}
    </section>

    <section id="analytics-models" className="min-w-0 scroll-mt-5 rounded-2xl p-5 sm:p-6" style={{ background: "var(--surface-card)", border: "1px solid var(--border)" }}>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-semibold" style={{ color: "var(--text-primary)" }}>Model usage</h2><p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>Provider and model totals · {rangeName}</p></div><p className="text-sm" style={{ color: "var(--text-muted)" }}>{formatNumber(current.model_calls)} model calls</p></div>
      {data.models.length ? <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm"><caption className="sr-only">Token consumption by language model</caption><thead><tr className="text-xs" style={{ color: "var(--text-muted)" }}>{["Provider and model", "Input", "Output", "Total", "Calls"].map((label) => <th key={label} className="border-b px-3 py-3 font-medium" style={{ borderColor: "var(--border)" }}>{label}</th>)}</tr></thead><tbody>{data.models.map((model) => <tr key={`${model.provider}-${model.model}`} style={{ color: "var(--text-secondary)" }}><td className="border-b px-3 py-3" style={{ borderColor: "var(--border)" }}><span className="block font-medium" style={{ color: "var(--text-primary)" }}>{model.model}</span><span className="text-xs" style={{ color: "var(--text-muted)" }}>{model.provider}</span></td><td className="border-b px-3 py-3" style={{ borderColor: "var(--border)" }}>{formatNumber(model.input_tokens)}</td><td className="border-b px-3 py-3" style={{ borderColor: "var(--border)" }}>{formatNumber(model.output_tokens)}</td><td className="border-b px-3 py-3 font-semibold" style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}>{formatNumber(model.total_tokens)}</td><td className="border-b px-3 py-3" style={{ borderColor: "var(--border)" }}>{formatNumber(model.model_calls)}</td></tr>)}</tbody></table></div> : <p className="rounded-xl p-5 text-sm" style={{ background: "var(--surface-hover)", color: "var(--text-muted)" }}>No model usage has been recorded in this period.</p>}
    </section>
  </div>;
}
