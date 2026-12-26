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
  const services = [
    { name: "Search and answers", icon: Database, state: readinessError ? "unknown" : readiness ? "ok" : "loading", detail: "PostgreSQL, vector index and storage" },
    { name: "Concept graph", icon: Network, state: readinessError || !readiness ? "unknown" : readiness.graph_available ? "ok" : "down", detail: readiness?.graph_available === false ? "Graph views and builds unavailable; vector search continues" : "Neo4j" },
    {
      name: "Document processing",
      icon: Workflow,
      state: readinessError || !readiness ? "unknown" : readiness.ingestion_available === false ? "down" : "ok",
      detail: readiness ? `${readiness.processing_queue_depth} queued${typeof readiness.active_workers === "number" ? ` · ${readiness.active_workers} worker${readiness.active_workers === 1 ? "" : "s"}` : ""}` : "Worker and queue",
    },
  ] as const;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.02em]">System details</h1>
          <p className="mt-1 text-sm text-ink-secondary">Whether search, the concept graph and document processing are available right now.</p>
        </div>
        <button type="button" className="btn-secondary btn-sm" onClick={onRefresh}><RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh</button>
      </header>

      <section aria-labelledby="services-heading" className="mt-6">
        <h2 id="services-heading" className="text-[15px] font-semibold">Services</h2>
        <ul className="mt-3 grid gap-3 md:grid-cols-3">
          {services.map(({ name, icon: Icon, state, detail }) => (
            <li key={name} className="panel p-4">
              <div className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                <span className="font-medium">{name}</span>
              </div>
              <div className="mt-2.5">
                {state === "ok" ? <StatusBadge tone="success" icon={CheckCircle2}>Available</StatusBadge>
                  : state === "down" ? <StatusBadge tone="warning" icon={CloudOff}>Unavailable</StatusBadge>
                    : state === "loading" ? <StatusBadge tone="neutral" icon={CircleDashed}>Checking</StatusBadge>
                      : <StatusBadge tone="neutral" icon={CircleDashed}>Unknown</StatusBadge>}
              </div>
              <p className="mt-2 text-meta text-ink-muted">{detail}</p>
            </li>
          ))}
        </ul>
      </section>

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
  );
}
