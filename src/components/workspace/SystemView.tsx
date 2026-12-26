import { Activity, CheckCircle2, CircleDashed, CloudOff, Cpu, Database, Network, RefreshCw, Workflow } from "lucide-react";

import { EmptyState, StatusBadge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import type { ProviderStatusResponse, ReadinessStatus } from "@/services/api";

export function SystemView({ readiness, readinessError, providers, onRefresh }: {
  readiness: ReadinessStatus | null;
  readinessError: boolean;
  providers: ProviderStatusResponse | null;
  onRefresh: () => void;
}): JSX.Element {
  const known = Boolean(readiness) && !readinessError;
  const primary = providers?.providers.find((provider) => provider.name === providers.primary);
  const backup = providers?.providers.find((provider) => provider.name === providers.fallback_order[0]);
  const queued = readiness?.processing_queue_depth ?? 0;
  type State = "ok" | "backup" | "down" | "unknown";
  const steps: Array<{ name: string; state: State; detail: string }> = [
    { name: "Read PDFs", state: !known ? "unknown" : readiness?.ingestion_available === false ? "down" : "ok",
      detail: !known ? "No answer yet" : readiness?.ingestion_available === false ? "Paused. Uploads wait in line" : queued ? `${queued} in line` : "Nothing waiting" },
    { name: "Search pages", state: known ? "ok" : "unknown", detail: known ? "Ready" : "No answer yet" },
    { name: "Follow concepts", state: !known ? "unknown" : readiness?.graph_available ? "ok" : "down",
      detail: !known ? "No answer yet" : readiness?.graph_available ? "Ready" : "Down. Answers use search only" },
    { name: "Write answers", state: !primary ? "unknown" : primary.configured && primary.available ? "ok" : backup?.configured && backup.available ? "backup" : "down",
      detail: !primary ? "Not reported" : primary.configured && primary.available ? `With ${title(primary.name)}` : backup?.configured && backup.available ? `With ${title(backup.name)}, the backup` : "Quotes from your pages instead" },
  ];
  const down = steps.filter((step) => step.state === "down");
  const headline = readinessError ? "We can't reach the server." : !readiness ? "Checking each part."
    : down.length ? `${down[0].name === "Follow concepts" ? "The concept map is down." : down[0].name === "Read PDFs" ? "New PDFs are waiting." : "Answer writing is resting."}`
      : "Everything is running.";

  return (
    <div>
      <div className="lapis-band">
        <div className="mx-auto w-full max-w-5xl px-5 py-10 sm:px-8 lg:py-14">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <h1 className="max-w-[14ch] font-serif text-[clamp(38px,5vw,64px)] font-medium leading-[1.03] tracking-[-0.025em]" aria-live="polite">{headline}</h1>
            <button type="button" className="table-tool" onClick={onRefresh}><RefreshCw className="h-4 w-4" aria-hidden="true" /> Check again</button>
          </div>
          <ol className="line" aria-label="How a question is answered, and whether each part is working">
            {steps.map((step) => (
              <li key={step.name} className={`line-stop line-${step.state}`}>
                <i aria-hidden="true" />
                <span className="block text-[17px] font-semibold">{step.name}</span>
                <span className="mt-1 block text-[14px] leading-6 opacity-85"><span className="sr-only">{{ ok: "Working", backup: "Working on a backup", down: "Not working", unknown: "Unknown" }[step.state]}. </span>{step.detail}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className="mx-auto w-full max-w-5xl px-5 pb-12 sm:px-8">
      <section aria-labelledby="providers-heading" className="mt-8">
        <h2 id="providers-heading" className="text-[15px] font-semibold">AI providers</h2>
        {!providers ? (
          <div className="panel mt-3"><EmptyState icon={Cpu} title="Provider status unavailable" detail="The API didn't return provider routing. Answers may still work." /></div>
        ) : (
          <>
            <p className="mt-1 text-sm text-ink-secondary">
              <span className="font-medium text-ink">{providers.primary}</span> primary
              {providers.fallback_order.length ? <> → {providers.fallback_order.join(" → ")} fallback</> : " · no fallback configured"}
            </p>
            <ul className="mt-3 grid gap-3 md:grid-cols-3">
              {providers.providers.map((provider) => (
                <li key={provider.name} className="panel p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium capitalize">{provider.name}</span>
                    {!provider.configured ? <StatusBadge tone="neutral">Not configured</StatusBadge>
                      : provider.available ? <StatusBadge tone="success" icon={CheckCircle2}>{provider.last_outcome === "success" ? "Last call passed" : "Configured"}</StatusBadge>
                        : <StatusBadge tone="warning">Cooling down{provider.cooldown_seconds ? ` ${provider.cooldown_seconds}s` : ""}</StatusBadge>}
                  </div>
                  {provider.last_failure_category ? <p className="mt-2 text-meta text-ink-muted">Last failure: {provider.last_failure_category.replace(/_/g, " ")}</p> : null}
                </li>
              ))}
            </ul>

            {providers.metrics ? <div className="panel mt-4 overflow-hidden">
              <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
                <Activity className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                <h3 className="text-[13px] font-semibold">This API process</h3>
                <span className="ml-auto text-meta text-ink-muted">since {new Date(providers.metrics.started_at).toLocaleString()}</span>
              </div>
              <dl className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3 lg:grid-cols-6">
                {[
                  ["Calls", providers.metrics.totals.provider_attempts],
                  ["Failovers", providers.metrics.totals.failover_attempts],
                  ["Quota errors", providers.metrics.totals.rate_limit_errors],
                  ["Avg latency", `${providers.metrics.totals.average_latency_ms} ms`],
                  ["p95 latency", `${providers.metrics.totals.p95_latency_ms} ms`],
                  ["Est. tokens", (providers.metrics.totals.estimated_input_tokens + providers.metrics.totals.estimated_output_tokens).toLocaleString()],
                ].map(([label, value]) => (
                  <div key={label} className="bg-surface px-4 py-3">
                    <dt className="text-meta text-ink-muted">{label}</dt>
                    <dd className="tabular mt-0.5 font-mono text-[15px] text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
              {providers.metrics.by_provider.length ? (
                <table className="w-full border-t border-line text-left text-[13px]">
                  <caption className="sr-only">Calls by provider</caption>
                  <thead className="text-meta text-ink-muted"><tr><th className="px-4 py-2 font-medium">Provider</th><th className="px-4 py-2 font-medium">Successful</th><th className="px-4 py-2 font-medium">Failed</th><th className="px-4 py-2 font-medium">Avg latency</th></tr></thead>
                  <tbody>
                    {providers.metrics.by_provider.map((row) => (
                      <tr key={row.name} className="border-t border-line">
                        <td className="px-4 py-2 capitalize">{row.name}</td>
                        <td className="tabular px-4 py-2">{row.successful_attempts}/{row.attempts}</td>
                        <td className={cn("tabular px-4 py-2", row.failed_attempts ? "text-warning" : "")}>{row.failed_attempts}</td>
                        <td className="tabular px-4 py-2">{row.average_latency_ms} ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
              <p className="border-t border-line px-4 py-2.5 text-meta text-ink-muted">{providers.metrics.accuracy_note || "In-memory measurements for the current API process; token values are estimates."}</p>
            </div> : null}

            {providers.shared_budget?.enabled ? (
              <div className="panel mt-4 p-4 text-sm">
                <h3 className="text-[13px] font-semibold">Shared request budget</h3>
                <p className="mt-1 text-ink-secondary">
                  {providers.shared_budget.requests_per_minute}/minute · {providers.shared_budget.requests_per_day}/UTC day per provider.
                </p>
                <ul className="mt-2 space-y-1 text-meta text-ink-muted">
                  {providers.shared_budget.usage.map((usage) => (
                    <li key={usage.provider}><span className="capitalize">{usage.provider}</span>: {usage.minute_requests} reserved this minute · {usage.day_requests} today</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        )}
      </section>
      </div>
    </div>
  );
}

const title = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1);
