import { FormEvent, lazy, Suspense, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  AlertTriangle, ArrowUp, Bookmark, ChevronsLeft, ChevronsRight, FileText, GitCompareArrows, Library, Loader2, LogOut, Menu, MessageCircleQuestion, MessageSquareText,
  Network, Settings2, Trash2, UploadCloud, X,
} from "lucide-react";

import { AccountView } from "../components/account/AccountView";
import { Avatar, UsageMeter } from "../components/account/UsageMeter";
import { CitationThread } from "../components/table/CitationThread";
import { SourceList, type EvidenceSource } from "../components/evidence";
import PdfPreviewModal from "../components/PdfPreviewModal";
import RevisionComparison from "../components/RevisionComparison";
import { useReviewerSession } from "../components/SessionContext";
import UploadModal from "../components/UploadModal";
import { Dialog, EmptyState, Kbd, Segmented, Spinner, Tabs } from "../components/ui/primitives";
import { CompareModes } from "../components/workspace/CompareModes";
import { LibraryView, type QueueFilter, type UploadJob } from "../components/workspace/LibraryView";
import { MODE_LABEL, ResultView } from "../components/workspace/ResultView";
import { FeedbackView } from "../components/workspace/FeedbackView";
import { SavedView } from "../components/workspace/SavedView";
import { SystemView } from "../components/workspace/SystemView";
import { buildGraphElements } from "../lib/graphElements";
import { useMediaQuery } from "../lib/hooks";
import { graphEmptyState } from "../lib/retrievalStatus";
import { cleanError, graphStatusLabel } from "../lib/uploadLabels";
import { left, plural, refreshUsage, resetTime } from "../lib/usage";
import { cn } from "../lib/utils";
import {
  API_BASE_URL,
  CourseSummary,
  IngestResponse,
  QueryResponse,
  ProviderStatusResponse,
  ReadinessStatus,
  RetrievalMode,
  getUploadStatus,
  getProviderStatus,
  getReadiness,
  getStarters,
  listCourses,
  listUploadPage,
  retryUpload,
  removeUpload,
  sendQuery,
} from "../services/api";
import { listAnswers, readAnswer, type SavedList } from "../services/savedAnswers";

const ConceptGraphCanvas = lazy(() => import("../components/ConceptGraphCanvas"));

type View = "ask" | "saved" | "library" | "revisions" | "system" | "account" | "feedback";
const VIEWS: View[] = ["ask", "saved", "library", "revisions", "system", "account", "feedback"];

function initialView(): View {
  const value = new URLSearchParams(window.location.search).get("view");
  return VIEWS.includes(value as View) ? (value as View) : "ask";
}

export default function Dashboard(): JSX.Element {
  const session = useReviewerSession();
  const usage = session.usage;
  const questionsLeft = usage ? left(usage, "questions") : null;
  const outOfQuestions = questionsLeft === 0;
  const [requestedView, setViewState] = useState<View>(initialView);
  // The account page exists only for personal accounts.
  const savesAnswers = Boolean(usage?.saves_answers);
  const view: View = requestedView === "account" && !usage || requestedView === "saved" && !savesAnswers ? "ask" : requestedView;
  const [question, setQuestion] = useState("");
  const [retrievalMode, setRetrievalMode] = useState<RetrievalMode>("two_hop");
  const [courseId, setCourseId] = useState("");
  const [response, setResponse] = useState<QueryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const requestVersion = useRef(0);
  const [answeredQuestion, setAnsweredQuestion] = useState("");
  const [answeredMode, setAnsweredMode] = useState<RetrievalMode>("two_hop");
  const [queryStage, setQueryStage] = useState("");
  const [pendingQuestion, setPendingQuestion] = useState("");
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadJobs, setUploadJobs] = useState<UploadJob[]>([]);
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(true);
  const uploadCursorRef = useRef<string | null>(null);
  const uploadRefreshVersion = useRef(0);
  const [nextUploadCursor, setNextUploadCursor] = useState<string | null>(null);
  const [uploadCursorTrail, setUploadCursorTrail] = useState<Array<string | null>>([null]);
  const [uploadPage, setUploadPage] = useState(0);
  const [ingestionAvailable, setIngestionAvailable] = useState<boolean | null>(null);
  const [pendingCourseSelection, setPendingCourseSelection] = useState<string | null>(null);
  const [retryingUploadId, setRetryingUploadId] = useState<string | null>(null);
  const [deletingUploadId, setDeletingUploadId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UploadJob | null>(null);
  const [queueFilter, setQueueFilter] = useState<QueueFilter>("all");
  const [selectedPreview, setSelectedPreview] = useState<{ title: string; previewUrl: string; excerpt?: string } | null>(null);
  const [providerStatus, setProviderStatus] = useState<ProviderStatusResponse | null>(null);
  const [graphAvailable, setGraphAvailable] = useState<boolean | null>(null);
  const [readiness, setReadiness] = useState<ReadinessStatus | null>(null);
  const [readinessError, setReadinessError] = useState(false);
  const [activeCitation, setActiveCitation] = useState<number | null>(null);
  const [hoverCitation, setHoverCitation] = useState<number | null>(null);
  const askStage = useRef<HTMLDivElement>(null);
  const [rightTab, setRightTab] = useState<"map" | "sources">("map");
  const [narrowTab, setNarrowTab] = useState<"answer" | "map" | "sources">("answer");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const split = useMediaQuery("(min-width: 1280px)");
  const desktop = useMediaQuery("(min-width: 1024px)");
  const roomy = useMediaQuery("(min-width: 1440px)");
  const rail = desktop && (!roomy || sidebarCollapsed);

  const graphElements = useMemo(() => buildGraphElements(response?.graph_context ?? []), [response]);
  const selectedCourse = courses.find((course) => course.course_id === courseId);
  const [saved, setSaved] = useState<SavedList | null>(null);
  const [savedError, setSavedError] = useState("");
  const savedVersion = useRef(0);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  // The answer named in the address, so a refresh or the Back button brings it back.
  const firstAnswer = useRef(savesAnswers ? new URLSearchParams(window.location.search).get("answer") : null);
  const [opening, setOpening] = useState<string | null>(firstAnswer.current);

  const starterKey = selectedCourse && selectedCourse.ready_documents > 0
    ? `${selectedCourse.course_id}:${selectedCourse.ready_documents}:${selectedCourse.graph_node_count}` : "";
  // null while loading; an empty list means the course has no concept map to draw from.
  const [starters, setStarters] = useState<string[] | null>(null);
  useEffect(() => {
    setStarters(null);
    if (!starterKey) return undefined;
    let active = true;
    getStarters(courseId).then((questions) => { if (active) setStarters(questions); }).catch(() => { if (active) setStarters([]); });
    return () => { active = false; };
    // starterKey changes with the course and with its graph.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [starterKey]);
  const canSubmitQuery = !outOfQuestions && question.trim().length > 0 && Boolean(selectedCourse && selectedCourse.ready_documents > 0);
  const filteredUploads = uploadJobs
    .filter((job) => queueFilter === "all" || job.status === queueFilter)
    .sort((left, right) => {
      const rank = { active: 0, ready: 1, failed: 2, cancelled: 3 };
      return rank[left.status] - rank[right.status] || Date.parse(right.updated_at) - Date.parse(left.updated_at);
    });
  const queueMetrics = uploadJobs.reduce(
    (totals, job) => ({
      active: totals.active + Number(job.status === "active"),
      ready: totals.ready + Number(job.status === "ready"),
      failed: totals.failed + Number(job.status === "failed"),
    }),
    { active: 0, ready: 0, failed: 0 },
  );

  const openSourcePreview = (source: QueryResponse["sources"][number], index: number) => {
    const uploadId = typeof source.document_id === "string" ? source.document_id : "";
    if (!uploadId) return;
    const pageNumber = typeof source.page_number === "number" ? source.page_number : undefined;
    const pageSuffix = typeof pageNumber === "number" ? `#page=${pageNumber}` : "";
    const citationPath = source.preview_url || `/ingest/uploads/${uploadId}/preview${pageSuffix}`;
    setSelectedPreview({
      title: `Source ${index + 1} · ${source.document_name}${typeof pageNumber === "number" ? ` · page ${pageNumber}` : ""}`,
      previewUrl: `${API_BASE_URL}${citationPath}`,
      excerpt: source.supporting_passage,
    });
  };

  const evidenceSources: EvidenceSource[] = useMemo(() => (response?.sources ?? []).map((source, index) => ({
    index: index + 1,
    documentName: source.document_name,
    pageNumber: typeof source.page_number === "number" ? source.page_number : null,
    section: source.section_heading,
    passage: source.supporting_passage,
    onView: source.document_id ? () => openSourcePreview(source, index) : undefined,
  })), [response]);

  function setView(next: View): void {
    setViewState(next);
    setDrawerOpen(false);
    const url = new URL(window.location.href);
    if (next === "ask") url.searchParams.delete("view"); else url.searchParams.set("view", next);
    window.history.replaceState(window.history.state, "", url);
  }

  async function refreshSaved(): Promise<void> {
    if (!savesAnswers) return;
    const version = ++savedVersion.current;
    try {
      const next = await listAnswers();
      if (version !== savedVersion.current) return;
      setSaved(next);
      setSavedError("");
    } catch (requestError) {
      if (version === savedVersion.current) setSavedError(requestError instanceof Error ? cleanError(requestError.message) : "Your saved questions couldn't be loaded.");
    }
  }

  function changeSaved(next: SavedList): void {
    savedVersion.current += 1;
    const shown = response?.answer_id;
    if (shown && saved?.answers.some((item) => item.id === shown) && !next.answers.some((item) => item.id === shown)) setResponse(null);
    setSaved(next);
  }

  async function openSaved(id: string, show = true): Promise<void> {
    const version = ++requestVersion.current;
    setIsLoading(false);
    setOpening(id);
    setError(null);
    try {
      const answer = await readAnswer(id);
      if (version !== requestVersion.current) return;
      const mode = answer.response.graph_metadata.requested_mode;
      setCourseId(answer.course_id);
      setQueryError(null);
      setActiveCitation(null);
      setAnsweredQuestion(answer.question);
      setPendingQuestion(answer.question);
      if (mode) setAnsweredMode(mode);
      setSavedAt(answer.saved_at);
      setResponse(answer.response);
      setRightTab("sources");
      setNarrowTab("answer");
      if (show) {
        setView("ask");
        window.requestAnimationFrame(() => document.getElementById("answer-question")?.focus({ preventScroll: true }));
      }
    } catch (requestError) {
      if (version !== requestVersion.current) return;
      const message = requestError instanceof Error ? requestError.message : "That answer couldn't be opened.";
      await refreshSaved();
      if (show && view === "saved") setSavedError(cleanError(message)); else setError(message);
    } finally {
      setOpening((current) => current === id ? null : current);
    }
  }

  async function refreshUploads(cursor: string | null = uploadCursorRef.current): Promise<boolean> {
    const version = ++uploadRefreshVersion.current;
    setIsRefreshing(true);
    try {
      const [page, nextCourses] = await Promise.all([listUploadPage(cursor), listCourses()]);
      if (version !== uploadRefreshVersion.current) return false;
      uploadCursorRef.current = cursor;
      setUploadJobs(page.items);
      setNextUploadCursor(page.next_cursor);
      setCourses(nextCourses);
      return true;
    } catch (requestError) {
      if (version !== uploadRefreshVersion.current) return false;
      setError(requestError instanceof Error ? requestError.message : "Unable to load recent uploads.");
      return false;
    } finally {
      if (version === uploadRefreshVersion.current) setIsRefreshing(false);
    }
  }

  async function changeUploadPage(direction: -1 | 1): Promise<void> {
    const cursor = direction === 1 ? nextUploadCursor : uploadCursorTrail[uploadPage - 1];
    if (cursor === undefined || (direction === 1 && cursor === null)) return;
    if (await refreshUploads(cursor)) {
      const nextPage = uploadPage + direction;
      if (direction === 1) setUploadCursorTrail((trail) => [...trail.slice(0, nextPage), cursor]);
      setUploadPage(nextPage);
    }
  }

  // Switching course discards in-flight and rendered results from the previous course.
  function selectCourse(nextCourseId: string): void {
    requestVersion.current += 1;
    setIsLoading(false);
    setAnsweredQuestion("");
    setCourseId(nextCourseId);
    setResponse(null);
    setError(null);
    setQueryError(null);
    setActiveCitation(null);
  }

  function refreshReadiness(active: () => boolean = () => true): void {
    void getReadiness().then((status) => {
      if (!active()) return;
      setReadiness(status);
      setReadinessError(false);
      setGraphAvailable(status.graph_available);
      setIngestionAvailable(status.ingestion_available !== false);
    }).catch(() => {
      if (!active()) return;
      setReadinessError(true);
      setGraphAvailable(null);
      setIngestionAvailable(null);
    });
  }

  useEffect(() => {
    let active = true;
    void refreshUploads();
    void getProviderStatus().then((status) => { if (active) setProviderStatus(status); }).catch(() => { if (active) setProviderStatus(null); });
    refreshReadiness(() => active);
    const readinessInterval = window.setInterval(() => refreshReadiness(() => active), 60_000);
    return () => {
      active = false;
      window.clearInterval(readinessInterval);
      requestVersion.current += 1;
      uploadRefreshVersion.current += 1;
    };
    // Mount-only bootstrap; the helpers use refs and stable setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { if (view === "saved" || !saved) void refreshSaved(); }, [view === "saved"]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const id = response?.answer_id;
    if (opening) return;
    const url = new URL(window.location.href);
    if ((url.searchParams.get("answer") ?? "") === (id ?? "")) return;
    if (id) url.searchParams.set("answer", id); else url.searchParams.delete("answer");
    window.history.replaceState(window.history.state, "", url);
  }, [response?.answer_id, opening]);

  useEffect(() => {
    // A saved answer stays open while its course is being prepared again.
    if (savedAt && response && courses.some((course) => course.course_id === courseId)) return;
    const selectedCourseIsReady = courses.some((course) => course.course_id === courseId && course.ready_documents > 0);
    if (!selectedCourseIsReady) {
      const readyCourse = [...courses]
        .filter((course) => course.ready_documents > 0)
        .sort((left, right) => Date.parse(right.last_updated_at ?? "") - Date.parse(left.last_updated_at ?? ""))[0];
      selectCourse(readyCourse?.course_id ?? "");
    }
  }, [courseId, courses]);

  // After the effect above has picked a course, so that it can't close the answer again.
  useEffect(() => {
    const id = firstAnswer.current;
    if (!id || isRefreshing) return;
    if (courses.length) {
      firstAnswer.current = null;
      void openSaved(id, false);
    } else if (!error) {
      firstAnswer.current = null;
      setOpening(null);
    }
  }, [courses, isRefreshing]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const pending = uploadJobs.filter((job) => job.status === "active");
    if (pending.length === 0) return undefined;

    const intervalId = window.setInterval(async () => {
      const results = await Promise.allSettled(pending.map(async (job) => getUploadStatus(job.task_id)));
      const terminalUpdates = results.flatMap((result) =>
        result.status === "fulfilled" && result.value.status !== "active" ? [result.value] : []);

      setUploadJobs((current) => current.map((job) => {
        const pendingIndex = pending.findIndex((pendingJob) => pendingJob.task_id === job.task_id);
        if (pendingIndex === -1) return job;
        const result = results[pendingIndex];
        if (!result) return job;
        if (result.status === "fulfilled") return { ...result.value, status_poll_error: null };
        return {
          ...job,
          status_poll_error: result.reason instanceof Error ? result.reason.message : "Unable to refresh this upload status.",
        };
      }));

      if (terminalUpdates.length > 0) {
        refreshUsage();
        void getProviderStatus().then(setProviderStatus).catch(() => undefined);
        try {
          const nextCourses = await listCourses();
          setCourses(nextCourses);
          const preferredReadyCourse = pendingCourseSelection
            ? nextCourses.find((course) => course.course_id === pendingCourseSelection && course.ready_documents > 0)
            : undefined;
          if (preferredReadyCourse) {
            selectCourse(preferredReadyCourse.course_id);
            setPendingCourseSelection(null);
          } else if (
            pendingCourseSelection &&
            terminalUpdates.some((update) => update.course_id === pendingCourseSelection && update.status === "failed")
          ) {
            setPendingCourseSelection(null);
          }
        } catch (requestError) {
          setError(requestError instanceof Error ? requestError.message : "The document finished, but course selection could not be refreshed.");
        }
      }
    }, 2500);

    return () => window.clearInterval(intervalId);
  }, [pendingCourseSelection, uploadJobs]);

  // Mobile drawer: Escape closes it.
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (event: globalThis.KeyboardEvent) => { if (event.key === "Escape") setDrawerOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  function handleUploadCreated(upload: IngestResponse): void {
    uploadCursorRef.current = null;
    setUploadCursorTrail([null]);
    setUploadPage(0);
    const now = new Date().toISOString();
    setUploadJobs((current) => [
      {
        upload_id: upload.upload_id,
        task_id: upload.task_id,
        course_id: upload.course_id,
        course_name: upload.course_name,
        original_filename: upload.original_filename,
        status: upload.status === "READY" ? "ready" : "active",
        stage: upload.status,
        failure_category: null,
        retryable: false,
        attempt_count: 1,
        last_attempted_at: now,
        processed_chunk_count: 0,
        graph_node_count: 0,
        graph_edge_count: 0,
        graph_status: null,
        error_message: null,
        result_json: null,
        created_at: now,
        updated_at: now,
        started_at: null,
        completed_at: null,
        preview_url: upload.preview_url,
      },
      ...current.filter((job) => job.upload_id !== upload.upload_id),
    ]);
    setPendingCourseSelection(upload.course_id);
    if (upload.status === "READY") {
      selectCourse(upload.course_id);
      setPendingCourseSelection(null);
    }
    void refreshUploads();
  }

  async function handleRetry(job: UploadJob): Promise<void> {
    setRetryingUploadId(job.upload_id);
    setError(null);
    try {
      const upload = await retryUpload(job.upload_id);
      handleUploadCreated(upload);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to retry upload.");
    } finally {
      setRetryingUploadId(null);
    }
  }

  async function handleRemove(job: UploadJob): Promise<void> {
    setDeletingUploadId(job.upload_id);
    setError(null);
    try {
      await removeUpload(job.upload_id);
      setUploadJobs((current) => current.filter((item) => item.upload_id !== job.upload_id));
      if (job.course_id === courseId) setResponse(null);
      void refreshSaved();
      setSelectedPreview(null);
      setDeleteTarget(null);
      await refreshUploads();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to delete document.");
    } finally {
      setDeletingUploadId(null);
    }
  }

  async function runQuery(submittedQuestion: string, mode: RetrievalMode): Promise<void> {
    if (!submittedQuestion || !selectedCourse || selectedCourse.ready_documents === 0 || isLoading) return;
    setIsLoading(true);
    setQueryError(null);
    setResponse(null);
    setSavedAt(null);
    setActiveCitation(null);
    setQueryStage("");
    setPendingQuestion(submittedQuestion);
    setNarrowTab("answer");
    const version = ++requestVersion.current;
    try {
      const result = await sendQuery(submittedQuestion, courseId.trim(), mode, {
        stage(label) {
          if (version === requestVersion.current) setQueryStage(label);
        },
        answer(partial) {
          if (version !== requestVersion.current) return;
          setAnsweredQuestion(submittedQuestion);
          setResponse(partial);
        },
      });
      if (version !== requestVersion.current) return;
      setResponse(result);
      setAnsweredQuestion(submittedQuestion);
      setAnsweredMode(mode);
      setRightTab(result.sources.length ? "sources" : "map");
      if (result.answer_id) void refreshSaved();
      void getProviderStatus().then(setProviderStatus).catch(() => undefined);
    } catch (requestError) {
      if (version !== requestVersion.current) return;
      setResponse(null);
      setQueryError(requestError instanceof Error ? requestError.message : "Unable to resolve the query.");
    } finally {
      if (version === requestVersion.current) setIsLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!canSubmitQuery || isLoading) return;
    await runQuery(question.trim(), retrievalMode);
  }

  const onCitation = (index: number) => {
    setActiveCitation(index);
    const source = evidenceSources.find((item) => item.index === index);
    if (split) setRightTab("sources");
    if (source?.onView) source.onView();
    else if (!split) setNarrowTab("sources");
  };

  const courseReady = (id: string) => courses.some((course) => course.course_id === id && course.ready_documents > 0);
  const readyCourses = courses.filter((course) => course.ready_documents > 0);

  /* ------------------------------ Panels ------------------------------ */

  const graphPanel = (
    <div className="flex h-full min-h-0 flex-col">
      {response?.graph_metadata && graphElements.nodes.length > 0 ? (
        <p className="shrink-0 border-b border-line px-4 py-2 text-meta text-ink-muted">
          Showing <span className="tabular text-ink-secondary">{response.graph_metadata.displayed_nodes}</span> of <span className="tabular">{response.graph_metadata.total_nodes}</span> concepts
          and <span className="tabular text-ink-secondary">{response.graph_metadata.displayed_edges}</span> of <span className="tabular">{response.graph_metadata.total_edges}</span> relationships
          {response.graph_metadata.display_budget_applied ? ` · bounded to ${response.graph_metadata.display_node_limit} concepts` : ""}
          {response.graph_metadata.filter_reason === "course_graph_visualization_fallback" ? " · course overview, not matched to this question" : ""}
        </p>
      ) : null}
      <div className="relative min-h-0 flex-1">
        {isLoading ? (
          <div className="graph-field absolute inset-0 z-10 grid place-items-center text-sm text-ink-secondary"><span className="rounded-full border border-line bg-surface px-3 py-1.5 shadow-lift"><Spinner label="Retrieving concepts…" /></span></div>
        ) : null}
        {isLoading ? null : graphElements.nodes.length > 0 ? (
          <Suspense fallback={<div className="grid h-full place-items-center"><Spinner label="Loading concept map…" /></div>}>
            <ConceptGraphCanvas
              nodes={graphElements.nodes}
              edges={graphElements.edges}
              className="rounded-none border-0"
              onOpenSource={(node) => {
                if (!node.uploadId) return;
                const pageSuffix = node.pageNumber ? `#page=${node.pageNumber}` : "";
                setSelectedPreview({
                  title: node.pageNumber ? `${node.documentName || "Source PDF"} · page ${node.pageNumber}` : node.documentName || "Source PDF",
                  previewUrl: `${API_BASE_URL}/ingest/uploads/${node.uploadId}/preview${pageSuffix}`,
                });
              }}
            />
          </Suspense>
        ) : (
          <div className="graph-field grid h-full place-items-center">
            <EmptyState
              icon={graphAvailable === false ? AlertTriangle : Network}
              tone={graphAvailable === false ? "warning" : "neutral"}
              title={graphEmptyState(response?.graph_metadata, graphAvailable, selectedCourse?.graph_status).title}
              detail={graphEmptyState(response?.graph_metadata, graphAvailable, selectedCourse?.graph_status).detail}
              className="rounded-xl bg-surface/80"
            />
          </div>
        )}
      </div>
    </div>
  );

  const sourcesPanel = (
    <div className="scroll-pane h-full p-4">
      <SourceList
        sources={evidenceSources}
        activeIndex={hoverCitation ?? activeCitation}
        onFocus={(index) => setActiveCitation(index)}
        idPrefix="live"
        empty={<EmptyState icon={FileText} title={response ? "No passages passed the evidence check" : "Sources appear here"} detail={response ? "Nothing was cited. See the answer panel for the reason." : "Ask a question; each cited passage is listed with its page."} />}
      />
    </div>
  );

  const composer = (
    <form onSubmit={(event) => void handleSubmit(event)} className="shrink-0 border-t border-line bg-canvas/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:px-6">
      <div className="mx-auto w-full max-w-[46rem]">
        {outOfQuestions && usage ? (
          <p role="status" className="mb-2.5 rounded-lg bg-warning-soft px-3.5 py-2.5 text-sm leading-6">
            <span className="font-semibold text-warning">You've used today's {plural(usage.limits.questions, "question")}.</span> More at {resetTime()}. Your library stays open.
          </p>
        ) : null}
        <div className="rounded-xl border border-line-control/60 bg-surface shadow-lift transition-[border-color,box-shadow] duration-150 focus-within:border-accent focus-within:shadow-[0_0_0_3px_rgb(var(--accent)/0.14)]">
          <label htmlFor="question" className="sr-only">Question</label>
          <textarea
            id="question"
            maxLength={4000}
            rows={1}
            value={question}
            onChange={(event) => {
              setQuestion(event.target.value);
              event.target.style.height = "auto";
              event.target.style.height = `${Math.min(event.target.scrollHeight, 200)}px`;
            }}
            onKeyDown={(event: KeyboardEvent<HTMLTextAreaElement>) => {
              if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder={selectedCourse ? `Ask about ${selectedCourse.course_name}…` : "Upload a PDF to start asking questions"}
            disabled={!selectedCourse}
            className="block max-h-[200px] min-h-[52px] w-full resize-none rounded-t-xl bg-transparent px-4 pb-1 pt-3.5 text-[15px] leading-6 text-ink placeholder:text-ink-muted focus:outline-none disabled:cursor-not-allowed"
            aria-describedby="composer-help"
          />
          <div className="flex flex-wrap items-center gap-2 px-2.5 pb-2.5 pt-1">
            <label className="sr-only" htmlFor="composer-course">Course</label>
            <select
              id="composer-course"
              value={courseId}
              onChange={(event) => selectCourse(event.target.value)}
              disabled={readyCourses.length === 0 || isRefreshing && courses.length === 0}
              className="h-8 max-w-[13rem] truncate rounded-md border border-line bg-surface-muted px-2 text-[12.5px] font-medium text-ink-secondary hover:border-line-control focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
            >
              {readyCourses.length === 0 ? <option value="">{isRefreshing ? "Loading courses…" : "No searchable course"}</option> : null}
              {courses.map((course) => (
                <option key={course.course_id} value={course.course_id} disabled={course.ready_documents === 0}>
                  {course.course_name}{course.ready_documents === 0 ? " (processing)" : ""}
                </option>
              ))}
            </select>
            <Segmented
              label="Retrieval mode"
              value={retrievalMode}
              onChange={setRetrievalMode}
              disabled={isLoading}
              options={[
                { value: "vector_only", label: "Vector", hint: "Similar PDF passages only" },
                { value: "one_hop", label: "1 hop", hint: "Also include direct prerequisites from the concept graph" },
                { value: "two_hop", label: "2 hops", hint: "Also include foundational prerequisites, two steps back" },
              ]}
            />
            <button type="submit" disabled={isLoading || !canSubmitQuery} className="btn-primary ml-auto h-9 w-9 min-h-0 px-0 sm:w-auto sm:px-3.5" aria-label="Ask question">
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <ArrowUp className="h-4 w-4" aria-hidden="true" />}
              <span className="hidden sm:inline">{isLoading ? "Asking…" : "Ask"}</span>
            </button>
          </div>
        </div>
        <p id="composer-help" className="mt-1.5 text-[11.5px] text-ink-muted">
          {usage && !outOfQuestions ? <span className="tabular">{plural(questionsLeft ?? 0, "question")} left today<span className="hidden sm:inline"> · </span></span> : null}
          <span className="hidden sm:inline"><Kbd>Ctrl</Kbd>/<Kbd>⌘</Kbd> + <Kbd>Enter</Kbd> to ask · {MODE_LABEL[retrievalMode]}: {retrievalMode === "vector_only" ? "passages similar to your question" : retrievalMode === "one_hop" ? "plus direct prerequisites" : "plus prerequisites up to two steps back"}</span>
        </p>
      </div>
    </form>
  );

  const answerScroll = (
    <div className="scroll-pane flex-1">
      {graphAvailable === false ? (
        <p role="status" className="mx-auto mt-4 flex max-w-[46rem] items-start gap-2 rounded-lg border border-warning/30 bg-warning-soft/60 px-3.5 py-2.5 text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          The graph database is unavailable. Graph views and new graph builds may fail; PDF passage search still works.
        </p>
      ) : null}
      {error && view === "ask" ? (
        <p role="alert" className="mx-auto mt-4 flex max-w-[46rem] items-start gap-2 rounded-lg border border-danger/30 bg-danger-soft/50 px-3.5 py-2.5 text-sm text-ink">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
          <span className="flex-1">{cleanError(error)}</span>
          <button type="button" className="icon-btn -my-1 h-7 w-7" aria-label="Dismiss message" onClick={() => setError(null)}><X className="h-3.5 w-3.5" aria-hidden="true" /></button>
        </p>
      ) : null}
      {opening && !isLoading && !response ? <div className="grid h-full min-h-[240px] place-items-center"><Spinner label="Opening your saved answer" /></div> : <ResultView
        response={response}
        question={response ? answeredQuestion : pendingQuestion}
        courseId={courseId}
        isLoading={isLoading}
        loadingMode={retrievalMode}
        queryStage={queryStage}
        error={queryError}
        onRetry={() => void runQuery(pendingQuestion || question.trim(), retrievalMode)}
        sources={evidenceSources}
        activeCitation={activeCitation}
        onCitation={onCitation}
        course={selectedCourse}
        starters={starters}
        onUpload={() => setIsUploadModalOpen(true)}
        preparing={queueMetrics.active > 0}
        onStarter={(text) => { setQuestion(text); window.requestAnimationFrame(() => document.getElementById("question")?.focus()); }}
        savedAt={savedAt}
        onAskAgain={outOfQuestions || !courseReady(courseId) ? undefined : () => void runQuery(answeredQuestion, answeredMode)}
        recent={(saved?.answers ?? []).filter((item) => item.course_id === courseId).slice(0, 3)}
        onOpenSaved={(id) => void openSaved(id)}
        onAllSaved={() => setView("saved")}
      />}
      {response && answeredQuestion && response.generation_metadata.provider_used !== "course_overview" ? (
        <div className="mx-auto -mt-6 w-full max-w-[46rem] px-5 pb-10 sm:px-8">
          <CompareModes question={answeredQuestion} courseId={courseId} existing={{ mode: answeredMode, result: response }} />
        </div>
      ) : null}
    </div>
  );

  const askView = split ? (
    <div ref={askStage} className={cn("relative grid h-full min-h-0 grid-cols-[minmax(440px,1.15fr)_minmax(340px,0.85fr)]", rightTab === "sources" && "threads-on")}>
      <CitationThread stage={askStage} enabled={rightTab === "sources" && Boolean(response?.sources.length)} onHover={setHoverCitation} />
      <section className="flex min-h-0 flex-col" aria-label="Question and answer">
        {answerScroll}
        {composer}
      </section>
      <aside className="flex min-h-0 flex-col border-l border-line bg-surface" aria-label="Concept map and sources">
        <div className="flex shrink-0 items-center gap-2 border-b border-line px-3 pb-[7px] pt-2">
          <Tabs
            label="Inspector"
            idPrefix="inspector"
            value={rightTab}
            onChange={setRightTab}
            items={[{ value: "map", label: "Concept map", icon: Network }, { value: "sources", label: "Sources", icon: FileText, count: evidenceSources.length }]}
          />
          {selectedCourse?.graph_status ? <span className="badge-neutral ml-auto">{graphStatusLabel(selectedCourse.graph_status)}</span> : null}
        </div>
        <div id={`inspector-panel-${rightTab}`} role="tabpanel" aria-labelledby={`inspector-tab-${rightTab}`} className="min-h-0 flex-1">
          <div className={cn("h-full", rightTab !== "map" && "hidden")}>{graphPanel}</div>
          {rightTab === "sources" ? sourcesPanel : null}
        </div>
      </aside>
    </div>
  ) : (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 border-b border-line bg-canvas px-3 pb-[7px] pt-1.5 max-[350px]:px-1 max-[350px]:[&_button]:px-1.5">
        <Tabs
          label="Workspace view"
          idPrefix="narrow"
          value={narrowTab}
          onChange={setNarrowTab}
          items={[
            { value: "answer", label: "Answer", icon: MessageSquareText },
            { value: "map", label: "Concept map", icon: Network },
            { value: "sources", label: "Sources", icon: FileText, count: evidenceSources.length },
          ]}
        />
      </div>
      <div id={`narrow-panel-${narrowTab}`} role="tabpanel" aria-labelledby={`narrow-tab-${narrowTab}`} className="flex min-h-0 flex-1 flex-col">
        {narrowTab === "answer" ? <>{answerScroll}{composer}</> : null}
        <div className={cn("min-h-0 flex-1 bg-surface", narrowTab !== "map" && "hidden")}>{graphPanel}</div>
        {narrowTab === "sources" ? <div className="min-h-0 flex-1">{sourcesPanel}</div> : null}
      </div>
    </div>
  );

  /* ------------------------------ Sidebar ------------------------------ */

  const navItems: Array<{ value: View; label: string; icon: typeof Library; badge?: number }> = [
    { value: "ask", label: "Ask", icon: MessageSquareText },
    ...(savesAnswers ? [{ value: "saved" as const, label: "Saved", icon: Bookmark }] : []),
    { value: "library", label: "Library", icon: Library, badge: queueMetrics.active || undefined },
    { value: "revisions", label: "Revisions", icon: GitCompareArrows },
    { value: "system", label: "System", icon: Settings2 },
    ...(usage?.owner ? [{ value: "feedback" as const, label: "Feedback", icon: MessageCircleQuestion }] : []),
  ];
  const compact = rail && !drawerOpen;
  const sidebar = (
    <nav aria-label="Workspace" className={cn("flex h-full flex-col gap-4 py-3", compact ? "items-center px-2" : "px-3")}>
      {!compact ? (
        <div className="px-1">
          <label htmlFor="sidebar-course" className="eyebrow">Course</label>
          <select
            id="sidebar-course"
            value={courseId}
            onChange={(event) => { selectCourse(event.target.value); setView("ask"); }}
            disabled={readyCourses.length === 0}
            className="field mt-1.5 h-9 truncate text-[13px] font-medium"
          >
            {readyCourses.length === 0 ? <option value="">{isRefreshing ? "Loading…" : "No searchable course"}</option> : null}
            {courses.map((course) => (
              <option key={course.course_id} value={course.course_id} disabled={course.ready_documents === 0}>
                {course.course_name}{course.ready_documents === 0 ? " (processing)" : ""}
              </option>
            ))}
          </select>
          {selectedCourse ? (
            <p className="mt-1.5 text-[11.5px] text-ink-muted tabular">
              {selectedCourse.ready_documents} ready PDF{selectedCourse.ready_documents === 1 ? "" : "s"} · {selectedCourse.graph_node_count} concepts
              {selectedCourse.duplicate_records ? ` · ${selectedCourse.duplicate_records} duplicates excluded` : ""}
            </p>
          ) : null}
        </div>
      ) : null}

      <ul className={cn("space-y-0.5", compact && "w-full")}>
        {navItems.map(({ value, label, icon: Icon, badge }) => (
          <li key={value}>
            <button
              type="button"
              onClick={() => setView(value)}
              aria-current={view === value ? "page" : undefined}
              data-tip={compact ? label : undefined}
              aria-label={compact ? label : undefined}
              className={cn(
                "tooltip tooltip-right relative flex w-full items-center gap-2.5 rounded-md text-[13.5px] font-medium transition-colors duration-100",
                compact ? "h-10 justify-center" : "h-9 px-2.5",
                view === value ? "bg-surface-hover text-ink" : "text-ink-secondary hover:bg-surface-hover/70 hover:text-ink",
              )}
            >
              {view === value ? <span aria-hidden="true" className="absolute left-0 top-2 h-5 w-0.5 rounded-full bg-accent" /> : null}
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!compact ? <span className="flex-1 text-left">{label}</span> : null}
              {badge ? (
                <span className={cn("tabular rounded-full bg-info-soft px-1.5 text-[11px] font-semibold text-info", compact && "absolute right-1 top-1 px-1 text-[10px]")}>
                  {badge}<span className="sr-only"> processing</span>
                </span>
              ) : null}
            </button>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={() => setIsUploadModalOpen(true)}
        disabled={graphAvailable === false}
        title={graphAvailable === false ? "Restore the graph database before uploading" : undefined}
        className={cn(compact ? "icon-btn tooltip tooltip-right border border-line" : "btn-secondary w-full")}
        data-tip={compact ? "Upload PDF" : undefined}
        aria-label={compact ? "Upload PDF" : undefined}
      >
        <UploadCloud className="h-4 w-4" aria-hidden="true" />
        {!compact ? "Upload PDF" : null}
      </button>

      <div className={cn("mt-auto space-y-3", compact && "flex flex-col items-center")}>
        <ul className={cn("space-y-1.5", compact ? "flex flex-col items-center" : "px-1")} aria-label="Service status">
          {[
            { label: "Search", ok: readinessError ? null : readiness ? true : null },
            { label: "Graph", ok: graphAvailable },
            { label: "Processing", ok: ingestionAvailable },
          ].map(({ label, ok }) => (
            <li key={label} className={cn("flex items-center gap-2 text-[12px] text-ink-muted", compact && "tooltip tooltip-right")} data-tip={compact ? `${label}: ${ok === null ? "unknown" : ok ? "available" : "unavailable"}` : undefined}>
              <span aria-hidden="true" className={cn("h-2 w-2 rounded-full", ok === null ? "bg-line-control" : ok ? "bg-success" : "bg-warning")} />
              {!compact ? <><span className="flex-1">{label}</span><span>{ok === null ? "Unknown" : ok ? "Available" : "Unavailable"}</span></> : <span className="sr-only">{label}: {ok === null ? "unknown" : ok ? "available" : "unavailable"}</span>}
            </li>
          ))}
        </ul>
        {session.protectionEnabled ? (
          usage ? (
            compact ? (
              <button type="button" onClick={() => setView("account")} aria-current={view === "account" ? "page" : undefined} className="icon-btn tooltip tooltip-right" data-tip={`Account · ${questionsLeft} questions left`} aria-label="Account and usage">
                <Avatar name={session.name || session.email || "?"} />
              </button>
            ) : (
              <div className="border-t border-line pt-3">
                <UsageMeter className="px-1" label="Questions today" used={usage.used.questions} limit={usage.limits.questions} />
                <div className="mt-3 flex items-center gap-0.5">
                  <button type="button" onClick={() => setView("account")} aria-current={view === "account" ? "page" : undefined}
                    className={cn("flex min-w-0 flex-1 items-center gap-2.5 rounded-md p-1.5 text-left transition-colors duration-100", view === "account" ? "bg-surface-hover" : "hover:bg-surface-hover/70")}>
                    <Avatar name={session.name || session.email || "?"} />
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-medium">{session.name || session.email}</span>
                      <span className="block text-[11.5px] text-ink-muted">Account and usage</span>
                    </span>
                  </button>
                  <button type="button" onClick={session.endSession} className="icon-btn tooltip tooltip-end" data-tip="Sign out" aria-label="Sign out"><LogOut className="h-4 w-4" aria-hidden="true" /></button>
                </div>
              </div>
            )
          ) : compact ? (
            <button type="button" onClick={session.endSession} className="icon-btn tooltip tooltip-right" data-tip="End session" aria-label="Sign out">
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <div className="rounded-md border border-line bg-surface px-2.5 py-2">
              <p className="truncate text-[12px] font-medium text-ink-secondary">Verified reviewer session</p>
              <p className="text-[11px] text-ink-muted">Shared workspace · uploads expire</p>
              <button type="button" onClick={session.endSession} className="btn-ghost btn-sm -ml-2 mt-1"><LogOut className="h-3.5 w-3.5" aria-hidden="true" /> Sign out</button>
            </div>
          )
        ) : null}
        {desktop && roomy ? (
          <button
            type="button"
            onClick={() => setSidebarCollapsed((value) => !value)}
            className={cn("icon-btn tooltip tooltip-right", !compact && "ml-auto flex")}
            data-tip={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {sidebarCollapsed ? <ChevronsRight className="h-4 w-4" aria-hidden="true" /> : <ChevronsLeft className="h-4 w-4" aria-hidden="true" />}
          </button>
        ) : null}
      </div>
    </nav>
  );

  const viewTitle = { ask: "Ask", saved: "Saved", library: "Library", revisions: "Revisions", system: "System", account: "Account", feedback: "Feedback" }[view];

  return (
    <div className="flex h-[calc(100dvh-56px)] min-h-[560px]">
      <PdfPreviewModal
        isOpen={selectedPreview !== null}
        onClose={() => setSelectedPreview(null)}
        previewUrl={selectedPreview?.previewUrl ?? ""}
        title={selectedPreview?.title ?? "PDF preview"}
        excerpt={selectedPreview?.excerpt}
      />
      <UploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onUploaded={handleUploadCreated}
        courses={courses}
        defaultCourse={selectedCourse?.course_name ?? ""}
        onViewLibrary={() => setView("library")}
      />
      <Dialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        dismissible={deletingUploadId === null}
        size="sm"
        icon={Trash2}
        iconTone="danger"
        title="Delete this PDF?"
        description={<><span className="block break-words font-medium text-ink">{deleteTarget?.original_filename}</span>This permanently removes its processing record, indexed passages, graph concepts and relationships, and the stored PDF. It can't be undone.</>}
      >
        {error && deleteTarget ? <p role="alert" className="mb-3 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{cleanError(error)}</p> : null}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" disabled={deletingUploadId !== null} onClick={() => setDeleteTarget(null)} autoFocus>Cancel</button>
          <button type="button" className="btn-danger" disabled={deletingUploadId !== null} onClick={() => deleteTarget && void handleRemove(deleteTarget)}>
            {deletingUploadId ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
            Delete permanently
          </button>
        </div>
      </Dialog>

      {desktop ? (
        <aside className={cn("lapis-side shrink-0 transition-[width] duration-200 ease-out", rail ? "w-16" : "w-[232px]")}>{sidebar}</aside>
      ) : drawerOpen ? (
        <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Workspace navigation">
          <button type="button" aria-label="Close navigation" className="absolute inset-0 bg-[rgb(12_12_14/0.45)]" onClick={() => setDrawerOpen(false)} />
          <aside className="lapis-side rise-in absolute inset-y-0 left-0 w-[min(84vw,300px)] shadow-overlay">
            <div className="flex items-center justify-between px-4 pt-3">
              <p className="text-[13px] font-semibold">Workspace</p>
              <button type="button" className="icon-btn" aria-label="Close navigation" onClick={() => setDrawerOpen(false)} autoFocus><X className="h-4 w-4" aria-hidden="true" /></button>
            </div>
            <div className="h-[calc(100%-3rem)]">{sidebar}</div>
          </aside>
        </div>
      ) : null}

      <main className="flex min-w-0 flex-1 flex-col" aria-label={`Workspace: ${viewTitle}`}>
        {!desktop ? (
          <div className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-2">
            <button type="button" className="icon-btn" aria-label="Open workspace navigation" aria-expanded={drawerOpen} onClick={() => setDrawerOpen(true)}>
              <Menu className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
            <span className="text-[14px] font-semibold">{viewTitle}</span>
            {selectedCourse ? <span className="min-w-0 truncate text-meta text-ink-muted">· {selectedCourse.course_name}</span> : null}
            <span className="ml-auto flex shrink-0 items-center gap-1.5">
              {queueMetrics.active ? <span className="badge-info tabular">{queueMetrics.active} processing</span> : null}
              {usage ? (
                <button type="button" className="icon-btn" aria-label="Account and usage" aria-current={view === "account" ? "page" : undefined} onClick={() => setView("account")}>
                  <Avatar name={session.name || session.email || "?"} className="h-7 w-7 text-[11px]" />
                </button>
              ) : null}
            </span>
          </div>
        ) : null}
        <div className="min-h-0 flex-1">
          {view === "ask" ? <h1 className="sr-only">Ask{selectedCourse ? ` about ${selectedCourse.course_name}` : ""}</h1> : null}
          {view === "ask" ? askView : null}
          {view === "library" ? (
            <div className="scroll-pane h-full">
              {error && !deleteTarget ? (
                <p role="alert" className="mx-auto mt-5 flex max-w-6xl items-start gap-2 px-6 text-sm text-danger"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{cleanError(error)}</p>
              ) : null}
              <LibraryView
                jobs={filteredUploads}
                totalOnPage={uploadJobs.length}
                metrics={queueMetrics}
                filter={queueFilter}
                onFilter={setQueueFilter}
                isRefreshing={isRefreshing}
                onRefresh={() => void refreshUploads()}
                page={uploadPage}
                hasNext={Boolean(nextUploadCursor)}
                onPage={(direction) => void changeUploadPage(direction)}
                ingestionAvailable={ingestionAvailable}
                graphAvailable={graphAvailable}
                onUpload={() => setIsUploadModalOpen(true)}
                courses={courses}
                onAccount={usage ? () => setView("account") : undefined}
                onPreview={(job) => setSelectedPreview({ title: job.original_filename, previewUrl: `${API_BASE_URL}/ingest/uploads/${job.upload_id}/preview` })}
                onRetry={(job) => void handleRetry(job)}
                retryingUploadId={retryingUploadId}
                onDelete={(job) => { setError(null); setDeleteTarget(job); }}
                onAsk={(id) => { selectCourse(id); setView("ask"); }}
                isCourseReady={courseReady}
                onRefreshAfterReview={() => void refreshUploads()}
              />
            </div>
          ) : null}
          {view === "revisions" ? (
            <div className="scroll-pane h-full">
              <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:py-8">
                <h1 className="font-serif text-[clamp(34px,3.6vw,48px)] font-medium leading-[1.05] tracking-[-0.022em]">Revisions</h1>
                <p className="mt-1 max-w-2xl text-sm text-ink-secondary">
                  Compare two versions of a document in {selectedCourse ? <span className="font-medium text-ink">{selectedCourse.course_name}</span> : "the selected course"}. Changes come from extracted text and link to their source pages; unresolved alignments need your review.
                </p>
                {courseId ? <div className="mt-6"><RevisionComparison key={courseId} courseId={courseId} /></div> : (
                  <div className="panel mt-6"><EmptyState icon={GitCompareArrows} title="No searchable course" detail="Upload two versions of a PDF to the same course, then compare them here." /></div>
                )}
              </div>
            </div>
          ) : null}
          {view === "saved" ? (
            <div className="scroll-pane h-full [scrollbar-gutter:auto]">
              <SavedView saved={saved} error={savedError} opening={opening} onOpen={(id) => void openSaved(id)} onChange={changeSaved}
                onRetry={() => void refreshSaved()} onAsk={() => setView("ask")} />
            </div>
          ) : null}
          {view === "account" ? <div className="scroll-pane h-full"><AccountView onLibrary={() => setView("library")} /></div> : null}
          {view === "feedback" ? (
            <div className="scroll-pane h-full [scrollbar-gutter:auto]">
              {usage?.owner ? <FeedbackView /> : <div className="p-8"><EmptyState icon={MessageCircleQuestion} title="This page is for the site's developer" detail="You can rate any answer from the Ask page." /></div>}
            </div>
          ) : null}
          {view === "system" ? (
            <div className="scroll-pane h-full [scrollbar-gutter:auto]">
              <SystemView
                readiness={readiness}
                readinessError={readinessError}
                providers={providerStatus}
                onRefresh={() => {
                  refreshReadiness();
                  void getProviderStatus().then(setProviderStatus).catch(() => setProviderStatus(null));
                }}
              />
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
