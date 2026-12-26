import { FormEvent, useEffect, useId, useState, type DragEvent } from "react";
import { Check, CheckCircle2, FileText, FileUp, Info, Loader2, UploadCloud, X } from "lucide-react";

import { useReviewerSession } from "./SessionContext";
import { Dialog } from "@/components/ui/primitives";
import { left, megabytes, plural, refreshUsage, uploadBlock } from "@/lib/usage";
import { cleanError } from "@/lib/uploadLabels";
import { cn } from "@/lib/utils";
import { IngestResponse, uploadDocument, type CourseSummary } from "../services/api";

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUploaded?: (upload: IngestResponse) => void;
  courses?: Pick<CourseSummary, "course_id" | "course_name">[];
  /** Name of the course to add to. Names, not internal IDs, are what people see and type. */
  defaultCourse?: string;
  onViewLibrary?: () => void;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;
// Stages reported by the backend after acceptance; shown as what to expect, not as progress.
const NEXT_STEPS = [
  "Validate and check for duplicates",
  "Extract text by page (OCR for scanned pages)",
  "Index passages for search",
  "Extract and validate the concept graph",
];

function formatBytes(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function UploadModal({ isOpen, onClose, onUploaded, courses = [], defaultCourse = "", onViewLibrary }: UploadModalProps): JSX.Element | null {
  const { usage } = useReviewerSession();
  const [courseId, setCourseId] = useState(defaultCourse);
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accepted, setAccepted] = useState<IngestResponse | null>(null);
  const ids = { course: useId(), file: useId(), list: useId(), help: useId() };

  useEffect(() => {
    if (!isOpen) return;
    refreshUsage();
    setCourseId((current) => current || defaultCourse);
  }, [isOpen, defaultCourse]);

  const typed = courseId.trim().toLowerCase();
  const isNewCourse = Boolean(typed) && !courses.some((course) => [course.course_id, course.course_name].some((value) => value.toLowerCase() === typed));
  const coursesFull = Boolean(usage && isNewCourse && !left(usage, "courses"));
  const block = accepted || isUploading ? null : uploadBlock(usage);

  const reset = () => { setFile(null); setError(null); setAccepted(null); setDragging(false); };
  const close = () => { if (isUploading) return; reset(); onClose(); };

  const choose = (selected: File | undefined | null) => {
    if (!selected) return;
    if (selected.size > MAX_FILE_BYTES) { setError("PDF files must be 10 MB or smaller."); setFile(null); return; }
    if (!selected.name.toLowerCase().endsWith(".pdf") || !["", "application/pdf", "application/x-pdf", "application/octet-stream"].includes(selected.type)) { setError("Please choose a PDF file."); setFile(null); return; }
    setFile(selected);
    setError(null);
  };

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragging(false);
    choose(event.dataTransfer.files?.[0]);
  };

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (!file || !courseId.trim() || isUploading || coursesFull) return;
    setIsUploading(true);
    setError(null);
    try {
      const response = await uploadDocument(file, courseId.trim());
      onUploaded?.(response);
      setAccepted(response);
    } catch (requestError) {
      setError(requestError instanceof Error ? cleanError(requestError.message) : "Failed to upload document.");
    } finally {
      setIsUploading(false);
    }
  }

  if (!isOpen) return null;

  return (
    <Dialog
      open={isOpen}
      onClose={close}
      dismissible={!isUploading}
      icon={accepted ? CheckCircle2 : UploadCloud}
      iconTone={accepted ? "success" : "accent"}
      title={accepted ? (accepted.duplicate ? "Already in your library" : "Upload accepted") : "Upload a PDF"}
      description={accepted
        ? accepted.duplicate
          ? `“${accepted.original_filename}” matches an existing document, so the existing record is used.`
          : `“${accepted.original_filename}” was added to ${accepted.course_name}. Processing continues in the background.`
        : "Add a course document to search and map. Processing continues if you close this dialog."}
    >
      {accepted ? (
        <div>
          {!accepted.duplicate ? (
            <ol className="space-y-2 rounded-lg border border-line bg-surface-muted/50 p-4" aria-label="What happens next">
              {NEXT_STEPS.map((step, index) => (
                <li key={step} className="flex items-center gap-3 text-sm text-ink-secondary">
                  <span className={cn("grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[10px] font-semibold",
                    index === 0 ? "border-success bg-success text-white dark:text-canvas" : "border-line-control/60 text-ink-muted")}>
                    {index === 0 ? <Check className="h-3 w-3" aria-hidden="true" /> : index + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          ) : null}
          <p className="mt-3 text-meta leading-5 text-ink-muted">
            The course becomes searchable when text indexing finishes. The graph status is shown separately in the library and may finish later, partially, or not at all.
          </p>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={reset}>Upload another</button>
            <button type="button" className="btn-primary" onClick={() => { reset(); onClose(); onViewLibrary?.(); }}>Track in library</button>
          </div>
        </div>
      ) : block ? (
        <div>
          <div role="status" className="rounded-lg bg-warning-soft/70 px-4 py-3.5">
            <p className="text-[15px] font-semibold text-warning">{block.title}</p>
            <p className="mt-1 text-sm leading-6">{block.detail}</p>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={close}>Close</button>
            <button type="button" className="btn-primary" onClick={() => { close(); onViewLibrary?.(); }}>Open library</button>
          </div>
        </div>
      ) : (
        <form onSubmit={(event) => void submit(event)} className="space-y-4">
          <div>
            <label htmlFor={ids.course} className="label">Course</label>
            <input
              id={ids.course}
              type="text"
              value={courseId}
              onChange={(event) => setCourseId(event.target.value)}
              list={ids.list}
              placeholder="e.g. Machine Learning 101"
              className="field mt-1.5 h-10"
              aria-describedby={ids.help}
              autoComplete="off"
              required
              disabled={isUploading}
            />
            <datalist id={ids.list}>
              {courses.map((course) => <option key={course.course_id} value={course.course_name} />)}
            </datalist>
            <p id={ids.help} className={cn("mt-1.5 text-meta", coursesFull ? "text-warning" : "text-ink-muted")}>
              {coursesFull && usage ? `You already have ${plural(usage.limits.courses, "course")}, the most your library holds. Pick one of them.` : "Pick one of your courses or type a new name."}
            </p>
          </div>

          <div>
            <span className="label" id={`${ids.file}-label`}>Document</span>
            {file ? (
              <div className="mt-1.5 flex items-center gap-3 rounded-lg border border-accent/40 bg-accent-soft/50 px-3.5 py-3">
                <FileText className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{file.name}</p>
                  <p className="font-mono text-[11px] text-ink-muted">{formatBytes(file.size)} · PDF</p>
                </div>
                <button type="button" className="icon-btn h-8 w-8" aria-label={`Remove ${file.name}`} onClick={() => setFile(null)} disabled={isUploading}>
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <label
                htmlFor={ids.file}
                onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                className={cn(
                  "mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-8 text-center transition-colors duration-150 focus-within:border-accent focus-within:bg-accent-soft/40",
                  dragging ? "border-accent bg-accent-soft/60" : "border-line-control/50 hover:border-line-control hover:bg-surface-hover/50",
                )}
              >
                <FileUp className={cn("h-7 w-7 transition-transform duration-150", dragging ? "-translate-y-0.5 text-accent" : "text-ink-muted")} aria-hidden="true" />
                <span className="mt-3 text-sm font-medium">{dragging ? "Drop to add this PDF" : <>Drop a PDF here or <span className="text-accent underline underline-offset-2">browse</span></>}</span>
                <span className="mt-1 text-meta text-ink-muted">PDF only · up to 10 MB</span>
                <input
                  id={ids.file}
                  type="file"
                  accept=".pdf,application/pdf"
                  className="sr-only"
                  aria-labelledby={`${ids.file}-label`}
                  onChange={(event) => { choose(event.target.files?.[0]); event.target.value = ""; }}
                  disabled={isUploading}
                />
              </label>
            )}
          </div>

          {error ? <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p> : null}

          <p className="flex gap-2 rounded-md bg-info-soft px-3 py-2.5 text-meta leading-5 text-info">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {usage ? "Other people can't open this PDF. AI providers process its text to index it and answer your questions." : "This is a shared workspace. Only upload non-confidential material."}
          </p>
          {usage ? (
            <p className="tabular text-meta text-ink-muted">
              {plural(left(usage, "uploads"), "upload")} left today. Room for {plural(left(usage, "documents"), "PDF")}, {plural(left(usage, "pages"), "page")} and {megabytes(left(usage, "source_bytes"))} MB.
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={close} disabled={isUploading} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={!file || !courseId.trim() || isUploading || coursesFull} className="btn-primary min-w-[9.5rem]">
              {isUploading ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <UploadCloud className="h-4 w-4" aria-hidden="true" />}
              {isUploading ? "Uploading…" : "Upload and process"}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
