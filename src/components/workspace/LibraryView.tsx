import { useState, type MouseEvent } from "react";
import {
  AlertTriangle, ArrowUpRight, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleDashed, CloudOff, Eye, FileText,
  Loader2, MessageSquareText, RefreshCw, RotateCcw, Search, Trash2, UploadCloud, XCircle,
} from "lucide-react";

import ExtractionReview from "@/components/ExtractionReview";
import { useReviewerSession } from "@/components/SessionContext";
import { Stack } from "@/components/table/Stack";
import { EmptyState, IndeterminateBar, Segmented, StatusBadge } from "@/components/ui/primitives";
import { graphDiagnosticMessages } from "@/lib/graphDiagnostics";
import {
  chunkCoverageLabel, extractionWarningLabel, formatRelativeTime, friendlyUploadError, graphCoverageLabel, graphLimitLabel,
  graphStatusLabel, ocrSummaryLabel, retryAction, stageLabel,
} from "@/lib/uploadLabels";
import { left, megabytes, plural } from "@/lib/usage";
import { cn } from "@/lib/utils";
import type { CourseSummary, UploadStatusResponse } from "@/services/api";

export type UploadJob = UploadStatusResponse & { status_poll_error?: string | null };
export type QueueFilter = "all" | "active" | "ready" | "failed";

interface LibraryViewProps {
  jobs: UploadJob[];
  totalOnPage: number;
  metrics: { active: number; ready: number; failed: number };
  filter: QueueFilter;
  onFilter: (filter: QueueFilter) => void;
  isRefreshing: boolean;
  onRefresh: () => void;
  page: number;
  hasNext: boolean;
  onPage: (direction: -1 | 1) => void;
  ingestionAvailable: boolean | null;
  graphAvailable: boolean | null;
  onUpload: () => void;
  courses: CourseSummary[];
  onAccount?: () => void;
  onPreview: (job: UploadJob) => void;
  onRetry: (job: UploadJob) => void;
  retryingUploadId: string | null;
  onDelete: (job: UploadJob, trigger: HTMLButtonElement) => void;
  onAsk: (courseId: string) => void;
  isCourseReady: (courseId: string) => boolean;
  onRefreshAfterReview: () => void;
}

export function processingBadge(job: UploadJob): JSX.Element {
  if (job.status === "active") return <StatusBadge tone="info" icon={Loader2}>{stageLabel(job.stage)}</StatusBadge>;
  if (job.status === "ready") return <StatusBadge tone="success" icon={CheckCircle2}>Searchable</StatusBadge>;
  if (job.status === "failed") return <StatusBadge tone="danger" icon={XCircle}>Failed</StatusBadge>;
  return <StatusBadge tone="neutral" icon={CircleDashed}>Cancelled</StatusBadge>;
}

export function graphBadge(job: UploadJob): JSX.Element {
  if (job.status !== "ready") return <span className="text-meta text-ink-muted">{job.status === "active" ? "After indexing" : "—"}</span>;
  if (job.graph_status === "GRAPH_READY") return <StatusBadge tone="accent" icon={CheckCircle2}>{graphStatusLabel(job.graph_status)}</StatusBadge>;
  if (job.graph_status === "GRAPH_PARTIAL") return <StatusBadge tone="warning" icon={AlertTriangle}>{graphStatusLabel(job.graph_status)}</StatusBadge>;
  if (job.graph_status === "READY_WITHOUT_GRAPH") return <StatusBadge tone="neutral" icon={CircleDashed}>{graphStatusLabel(job.graph_status)}</StatusBadge>;
  return <span className="text-meta text-ink-muted">Pending</span>;
}

export function LibraryView(props: LibraryViewProps): JSX.Element {
  const { jobs, metrics, filter, onFilter, isRefreshing, onRefresh, page, hasNext, onPage, ingestionAvailable, graphAvailable, onUpload, totalOnPage, courses, onAccount, onAsk } = props;
  const { usage } = useReviewerSession();
  const empty = !isRefreshing && totalOnPage === 0 && page === 0 && courses.length === 0;
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const shown = search.trim()
    ? jobs.filter((job) => `${job.original_filename} ${job.course_name}`.toLowerCase().includes(search.trim().toLowerCase()))
    : jobs;
  const toggle = (id: string) => setExpanded((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-[clamp(34px,3.6vw,48px)] font-medium leading-[1.05] tracking-[-0.022em]">Library</h1>
          <p className="mt-1 text-sm text-ink-secondary">{usage ? "Your courses and PDFs, private to this account." : "Documents in this shared workspace."}</p>
        </div>
        {empty ? null : <div className="flex items-center gap-2">
          <button type="button" className="icon-btn tooltip" data-tip="Refresh" aria-label="Refresh documents" onClick={onRefresh} disabled={isRefreshing}>
            <RefreshCw className={cn("h-4 w-4", isRefreshing && "animate-spin motion-reduce:animate-none")} aria-hidden="true" />
          </button>
          <button type="button" className="btn-primary" onClick={onUpload} disabled={graphAvailable === false} title={graphAvailable === false ? "Restore the graph database before uploading" : undefined}>
            <UploadCloud className="h-4 w-4" aria-hidden="true" /> Upload PDF
          </button>
        </div>}
      </header>

      {ingestionAvailable === false ? (
        <p role="status" className="mt-5 flex items-start gap-2 rounded-lg border border-warning/30 bg-warning-soft/60 px-3.5 py-2.5 text-sm text-ink">
          <CloudOff className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          The processing worker is offline. Accepted uploads stay queued and resume when a worker returns.
        </p>
      ) : null}

      {empty ? <FirstUpload onUpload={onUpload} disabled={graphAvailable === false} /> : <>
      {usage ? (
        <p className="tabular mt-5 flex flex-wrap items-center gap-x-5 gap-y-1 border-y border-line py-2.5 text-[13px] text-ink-secondary">
          <span><strong className="font-semibold text-ink">{usage.used.documents}</strong> of {usage.limits.documents} PDFs</span>
          <span><strong className="font-semibold text-ink">{megabytes(usage.used.source_bytes)}</strong> of {megabytes(usage.limits.source_bytes)} MB</span>
          <span><strong className={cn("font-semibold", left(usage, "uploads") ? "text-ink" : "text-warning")}>{left(usage, "uploads")}</strong> {left(usage, "uploads") === 1 ? "upload" : "uploads"} left today</span>
          {onAccount ? <button type="button" className="ml-auto rounded text-accent underline-offset-2 hover:underline" onClick={onAccount}>All limits</button> : null}
        </p>
      ) : null}
      {courses.length ? (
        <ul className="mt-8 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-3" aria-label="Courses">
          {courses.map((course) => <CourseCard key={course.course_id} course={course} onAsk={() => onAsk(course.course_id)} />)}
        </ul>
      ) : null}

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <Segmented
          label="Filter documents by status"
          value={filter}
          onChange={onFilter}
          options={[
            { value: "all", label: `All ${totalOnPage}` },
            { value: "active", label: `Processing ${metrics.active}` },
            { value: "ready", label: `Ready ${metrics.ready}` },
            { value: "failed", label: `Failed ${metrics.failed}` },
          ]}
        />
        <label className="relative ml-auto w-full sm:w-64">
          <span className="sr-only">Filter by file or course name</span>
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filter this page" className="field h-9 pl-8 text-toolbar" />
        </label>
      </div>

      <div className="mt-4 overflow-hidden rounded-lg border border-line bg-surface">
        {isRefreshing && jobs.length === 0 ? (
          <div className="space-y-px" aria-busy="true" aria-label="Loading documents">
            {[0, 1, 2].map((row) => <div key={row} className="flex items-center gap-4 px-4 py-4"><div className="skeleton h-4 w-1/3" /><div className="skeleton h-4 w-20" /><div className="skeleton ml-auto h-4 w-24" /></div>)}
          </div>
        ) : shown.length === 0 ? (
          <EmptyState
            icon={FileText}
            title={jobs.length === 0 && filter === "all" && !search ? "No documents yet" : "Nothing matches"}
            detail={jobs.length === 0 && filter === "all" && !search ? "Upload a course PDF. You can follow each processing stage here." : "Try another filter or page."}
            action={jobs.length === 0 && filter === "all" && !search ? <button type="button" className="btn-primary" onClick={onUpload}><UploadCloud className="h-4 w-4" aria-hidden="true" /> Upload PDF</button> : undefined}
          />
        ) : (
          <table className="w-full table-fixed border-collapse text-left text-sm">
            <caption className="sr-only">Uploaded documents, page {page + 1}</caption>
            <thead className="hidden border-b border-line bg-surface-muted/50 text-meta text-ink-muted md:table-header-group">
              <tr>
                <th scope="col" className="w-10 py-2 pl-3 font-medium"><span className="sr-only">Details</span></th>
                <th scope="col" className="py-2 pr-3 font-medium">Document</th>
                <th scope="col" className="w-40 py-2 pr-3 font-medium">Search</th>
                <th scope="col" className="w-36 py-2 pr-3 font-medium">Graph</th>
                <th scope="col" className="w-24 py-2 pr-3 font-medium">Updated</th>
                <th scope="col" className="w-[15.5rem] py-2 pr-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            {shown.map((job) => (
              <DocumentRow key={job.task_id} job={job} open={expanded.has(job.task_id)} onToggle={() => toggle(job.task_id)} {...props} />
            ))}
          </table>
        )}
      </div>

      {page > 0 || hasNext ? <nav aria-label="Library pages" className="mt-4 flex items-center justify-between gap-2">
        <button type="button" className="btn-secondary btn-sm" disabled={isRefreshing || page === 0} onClick={() => onPage(-1)}>
          <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Previous
        </button>
        <span role="status" className="text-meta text-ink-muted">{isRefreshing ? "Loading…" : `Page ${page + 1}`}</span>
        <button type="button" className="btn-secondary btn-sm" disabled={isRefreshing || !hasNext} onClick={() => onPage(1)}>
          Next <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </nav> : null}
      </>}
    </div>
  );
}

function CourseCard({ course, onAsk }: { course: CourseSummary; onAsk: () => void }): JSX.Element {
  const ready = course.ready_documents > 0;
  return (
    <li className="group flex flex-col pt-5">
      <Stack count={course.total_documents} title={course.course_name} className="mb-6 w-[92px] transition-transform duration-200 group-hover:-translate-y-1.5" />
      <h2 className="line-clamp-2 font-serif text-[23px] font-medium leading-[1.15] tracking-[-0.01em]">{course.course_name}</h2>
      <p className="tabular mt-1 text-[13px] text-ink-secondary">
        {plural(course.total_documents, "PDF")}{course.graph_node_count ? ` · ${plural(course.graph_node_count, "concept")}` : ""}
      </p>
      <div className="mt-auto flex items-center justify-between gap-2 pt-4">
        {course.active_documents ? <StatusBadge tone="info" icon={Loader2}>{ready ? "Adding a PDF" : "Preparing"}</StatusBadge>
          : ready ? <StatusBadge tone="success" icon={CheckCircle2}>Ready to ask</StatusBadge>
            : <StatusBadge tone="danger" icon={XCircle}>Needs attention</StatusBadge>}
        {ready ? <button type="button" className="btn-secondary btn-sm" onClick={onAsk} aria-label={`Ask about ${course.course_name}`}><MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" /> Ask</button> : null}
      </div>
    </li>
  );
}

function FirstUpload({ onUpload, disabled }: { onUpload: () => void; disabled: boolean }): JSX.Element {
  return (
    <section className="mt-6 grid overflow-hidden rounded-xl border border-line bg-surface md:grid-cols-[1.1fr_1fr]" aria-labelledby="first-upload">
      <div className="p-6 sm:p-9">
        <h2 id="first-upload" className="font-serif text-[30px] font-medium leading-[1.15] tracking-[-0.015em]">Add your first PDF</h2>
        <p className="mt-3 max-w-md text-[15px] leading-7 text-ink-secondary">Lecture notes, a textbook chapter or a syllabus all work. Scanned pages are read too.</p>
        <div className="mt-7 flex flex-wrap gap-2">
          <button type="button" className="btn-primary btn-lg" onClick={onUpload} disabled={disabled}><UploadCloud className="h-4 w-4" aria-hidden="true" /> Upload a PDF</button>
          <a href="/sample" data-route className="btn-ghost btn-lg">Look at the sample</a>
        </div>
      </div>
      <ol className="space-y-5 border-t border-line bg-surface-muted/60 p-6 sm:p-9 md:border-l md:border-t-0">
        {[
          ["Upload", "Give the course a name and choose a PDF up to 10 MB."],
          ["Wait for indexing", "The text becomes searchable first. The concept map follows."],
          ["Ask", "Answers link to the exact page they came from."],
        ].map(([title, detail], index) => (
          <li key={title} className="flex gap-3.5">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent text-[13px] font-semibold text-accent-foreground" aria-hidden="true">{index + 1}</span>
            <div><p className="text-sm font-semibold leading-7">{title}</p><p className="text-[13px] leading-5 text-ink-secondary">{detail}</p></div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function DocumentRow({ job, open, onToggle, onPreview, onRetry, retryingUploadId, onDelete, onAsk, isCourseReady, graphAvailable, onRefreshAfterReview }: LibraryViewProps & {
  job: UploadJob; open: boolean; onToggle: () => void;
}): JSX.Element {
  const action = retryAction(job);
  const diagnostics = graphDiagnosticMessages(job.result_json);
  const labels = [
    graphCoverageLabel(job.result_json),
    chunkCoverageLabel(job.result_json),
    ocrSummaryLabel(job.result_json),
  ].filter(Boolean) as string[];
  const warnings = [graphLimitLabel(job.result_json), extractionWarningLabel(job.result_json)].filter(Boolean) as string[];
  const error = job.error_message || job.status_poll_error;
  const detailsId = `doc-details-${job.task_id}`;
  const actions = (align: string) => (
    <div className={cn("flex flex-wrap items-center gap-0.5", align)}>
            {job.status === "ready" && isCourseReady(job.course_id) ? (
              <button type="button" className="icon-btn tooltip h-8 w-8" data-tip="Ask this course" aria-label={`Ask questions about ${job.course_name}`} onClick={() => onAsk(job.course_id)}>
                <MessageSquareText className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
            {job.status === "ready" ? (
              <button type="button" className="icon-btn tooltip h-8 w-8" data-tip="View PDF" aria-label={`View ${job.original_filename}`} onClick={() => onPreview(job)}>
                <Eye className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
            {action ? (
              <button
                type="button"
                className="btn-secondary btn-sm ml-1"
                disabled={retryingUploadId === job.upload_id || graphAvailable === false}
                title={graphAvailable === false ? "Restore the graph database before retrying graph processing"
                  : action === "Read again" ? "Reads your stored PDF with the improved reader. Uses a retry, not an upload." : "Uses a retry, not an upload."}
                onClick={() => onRetry(job)}
              >
                {retryingUploadId === job.upload_id ? <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
                {action}
              </button>
            ) : null}
            {job.status === "ready" || job.status === "failed" ? (
              <button
                type="button"
                className="icon-btn tooltip h-8 w-8 hover:bg-danger-soft hover:text-danger"
                data-tip="Delete"
                aria-label={`Delete ${job.original_filename}`}
                onClick={(event: MouseEvent<HTMLButtonElement>) => onDelete(job, event.currentTarget)}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
  );

  return (
    <tbody className="border-b border-line last:border-b-0">
      <tr className={cn("align-middle transition-colors duration-100", open ? "bg-surface-muted/40" : "hover:bg-surface-hover/40")}>
        <td className="hidden w-10 py-3 pl-3 md:table-cell">
          <button type="button" className="icon-btn h-7 w-7" aria-expanded={open} aria-controls={detailsId} aria-label={`${open ? "Hide" : "Show"} details for ${job.original_filename}`} onClick={onToggle}>
            <ChevronDown className={cn("h-4 w-4 transition-transform duration-150", open && "rotate-180")} aria-hidden="true" />
          </button>
        </td>
        <td className="py-3 pl-4 pr-3 md:pl-0" colSpan={1}>
          <div className="flex items-start gap-2.5">
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
            <div className="min-w-0">
              <p className="truncate font-medium text-ink" title={job.original_filename}>{job.original_filename}</p>
              <p className="truncate text-meta text-ink-muted">{job.course_name}</p>
              <div className="mt-2 flex flex-wrap gap-1.5 md:hidden">{processingBadge(job)}{graphBadge(job)}</div>
            </div>
          </div>
          {job.status === "active" ? <IndeterminateBar className="ml-6 mt-2 max-w-xs" label={`${job.original_filename} processing`} /> : null}
          {error ? <p className="ml-6 mt-1.5 text-meta text-danger">{friendlyUploadError(error)}</p> : null}
          <div className="ml-5 mt-1.5 flex flex-wrap items-center gap-1 md:hidden">
            <button type="button" className="btn-ghost btn-sm" aria-expanded={open} aria-controls={detailsId} onClick={onToggle}>
              {open ? "Hide details" : "Details"} <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} aria-hidden="true" />
            </button>
            {actions("justify-start")}
          </div>
        </td>
        <td className="hidden py-3 pr-3 md:table-cell">{processingBadge(job)}</td>
        <td className="hidden py-3 pr-3 md:table-cell">{graphBadge(job)}</td>
        <td className="hidden py-3 pr-3 text-meta text-ink-muted md:table-cell" title={new Date(job.updated_at).toLocaleString()}>{formatRelativeTime(job.updated_at)}</td>
        <td className="hidden py-3 pr-3 md:table-cell">
          {actions("justify-end md:flex-nowrap")}
        </td>
      </tr>
      {open ? (
        <tr id={detailsId}>
          <td colSpan={6} className="px-4 pb-4 md:pl-[3.25rem]">
            <div className="rise-in space-y-3 rounded-lg border border-line bg-surface p-3.5 text-[13px]">
              <dl className="grid gap-x-6 gap-y-1.5 sm:grid-cols-3">
                <div><dt className="text-meta text-ink-muted">Stage</dt><dd>{stageLabel(job.stage)}</dd></div>
                <div><dt className="text-meta text-ink-muted">Attempts</dt><dd className="tabular">{job.attempt_count}</dd></div>
                <div><dt className="text-meta text-ink-muted">Extracted</dt><dd className="tabular">{job.processed_chunk_count} passages · {job.graph_node_count} concepts · {job.graph_edge_count} relationships</dd></div>
                {job.failure_category ? <div><dt className="text-meta text-ink-muted">Failure</dt><dd>{job.failure_category.replace(/_/g, " ")}</dd></div> : null}
                {job.last_heartbeat_at ? <div><dt className="text-meta text-ink-muted">Last heartbeat</dt><dd>{formatRelativeTime(job.last_heartbeat_at)}</dd></div> : null}
              </dl>
              {labels.length ? <ul className="flex flex-wrap gap-1.5">{labels.map((label) => <li key={label} className="badge-neutral">{label}</li>)}</ul> : null}
              {warnings.length ? <ul className="space-y-1">{warnings.map((label) => <li key={label} className="flex gap-1.5 text-warning"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{label}</li>)}</ul> : null}
              {diagnostics.length ? (
                <details>
                  <summary className="cursor-pointer text-meta font-medium text-ink-secondary hover:text-ink">Graph extraction details ({diagnostics.length})</summary>
                  <ul className="mt-2 list-disc space-y-1 pl-4 leading-5 text-ink-secondary">
                    {diagnostics.slice(0, 8).map((message) => <li key={message}>{message}</li>)}
                  </ul>
                  {diagnostics.length > 8 ? <p className="mt-1 text-meta text-ink-muted">{diagnostics.length - 8} additional section outcomes.</p> : null}
                </details>
              ) : null}
              {job.status === "ready" || job.status === "failed" ? <ExtractionReview uploadId={job.upload_id} onQueued={onRefreshAfterReview} /> : null}
              {job.status === "ready" ? (
                <button type="button" className="btn-ghost btn-sm -ml-2 text-accent hover:text-accent" onClick={() => onPreview(job)}>
                  Open PDF <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </td>
        </tr>
      ) : null}
    </tbody>
  );
}
