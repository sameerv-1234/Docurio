"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Globe2,
  Highlighter,
  Info,
  Loader2,
  Lock,
  Maximize2,
  MessageSquarePlus,
  Minus,
  MousePointer2,
  PanelRight,
  Plus,
  Quote,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Annotation, HighlightRect } from "@/lib/types";
import type { DocumentView } from "@/lib/data";
import { HIGHLIGHT_COLORS, NOTE_COLORS } from "@/lib/constants";
import { CategoryIcon } from "@/components/ui/category";
import { RoleBadge, VisibilityBadge } from "@/components/ui/badges";
import { Avatar } from "@/components/ui/avatar";
import { Modal } from "@/components/ui/modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { cn, formatBytes, formatDateTime, relativeTime } from "@/lib/utils";

type PdfJs = typeof import("pdfjs-dist");

interface PdfBundle {
  pdfjs: PdfJs;
  pdf: PDFDocumentProxy;
}

/*
 * Cache the in-flight document load per id. React StrictMode mounts effects
 * twice in development; sharing the promise keeps the only network request
 * alive instead of aborting and re-fetching the file.
 */
const pdfLoadCache = new Map<string, Promise<PdfBundle>>();

async function loadPdfBundle(documentId: string): Promise<PdfBundle> {
  const cached = pdfLoadCache.get(documentId);
  if (cached) return cached;

  const promise = (async () => {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    const task = pdfjs.getDocument({
      url: `/api/documents/${documentId}/file`,
      withCredentials: true,
      isEvalSupported: false,
    });
    const pdf = await task.promise;
    return { pdfjs, pdf };
  })();

  pdfLoadCache.set(documentId, promise);
  promise.catch(() => pdfLoadCache.delete(documentId));
  return promise;
}

interface PdfStudioProps {
  document: DocumentView;
  initialAnnotations: Annotation[];
  viewer: { id: string; name: string; role: "admin" | "teacher" | "cr" | "student"; sectionId: string | null };
  canPublish: boolean;
  backHref: string;
}

interface SelectionDraft {
  page: number;
  rects: HighlightRect[];
  quote: string;
  position: { top: number; left: number };
}

interface NoteDraft {
  page: number;
  x: number;
  y: number;
}

interface TextSelectionResult {
  page: number;
  rects: HighlightRect[];
  quote: string;
  anchor: { top: number; left: number; bottom: number; right: number };
}

export function PdfStudio({ document: doc, initialAnnotations, viewer, canPublish, backHref }: PdfStudioProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [pdfjs, setPdfjs] = useState<PdfJs | null>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [pageCount, setPageCount] = useState(doc.pages || 1);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [containerWidth, setContainerWidth] = useState(0);
  const [tool, setTool] = useState<"select" | "note">("select");
  const [color, setColor] = useState(HIGHLIGHT_COLORS[0].value);
  const [defaultPublic, setDefaultPublic] = useState(false);
  const [annotations, setAnnotations] = useState<Annotation[]>(initialAnnotations);
  const [selectionDraft, setSelectionDraft] = useState<SelectionDraft | null>(null);
  const [noteDraft, setNoteDraft] = useState<NoteDraft | null>(null);
  const [noteText, setNoteText] = useState("");
  const [noteColor, setNoteColor] = useState(NOTE_COLORS[0].value);
  const [savingNote, setSavingNote] = useState(false);
  const [selected, setSelected] = useState<Annotation | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Annotation | null>(null);
  const [panelFilter, setPanelFilter] = useState<"all" | "highlight" | "note">("all");
  const [panelOpen, setPanelOpen] = useState(true);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const viewedRef = useRef(false);
  const disposeTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  /* Load the PDF.js module + document (client only). */
  useEffect(() => {
    let cancelled = false;
    let bundle: PdfBundle | null = null;
    const timers = disposeTimers.current;

    /* A remount of the same document (StrictMode) reuses the cached load. */
    const pendingDispose = timers.get(doc.id);
    if (pendingDispose) {
      clearTimeout(pendingDispose);
      timers.delete(doc.id);
    }

    setLoading(true);
    setError(null);

    (async () => {
      try {
        bundle = await loadPdfBundle(doc.id);
        if (cancelled) return;
        setPdfjs(bundle.pdfjs);
        setPdf(bundle.pdf);
        setPageCount(bundle.pdf.numPages);
        setLoading(false);
      } catch (loadError) {
        if (cancelled) return;
        console.error(loadError);
        setError("We could not render this PDF. You can still download the original file.");
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      /*
       * Defer disposal so StrictMode's immediate remount can reuse the cache.
       * A genuine unmount or document change disposes the document afterwards.
       */
      const timer = setTimeout(() => {
        timers.delete(doc.id);
        pdfLoadCache.delete(doc.id);
        void bundle?.pdf.destroy().catch(() => undefined);
      }, 250);
      timers.set(doc.id, timer);
    };
  }, [doc.id]);

  /* Count a view once per opened document. */
  useEffect(() => {
    if (viewedRef.current) return;
    viewedRef.current = true;
    void fetch(`/api/documents/${doc.id}/view`, { method: "POST" }).catch(() => undefined);
  }, [doc.id]);

  /* Track the scroll container width for fit-to-width rendering. */
  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? node.clientWidth;
      setContainerWidth(width);
    });
    observer.observe(node);
    setContainerWidth(node.clientWidth);
    return () => observer.disconnect();
  }, []);

  const availableWidth = Math.max(280, containerWidth - 48);
  const pageWidth = Math.round(availableWidth * zoom);

  const goToPage = useCallback((page: number) => {
    const target = document.getElementById(`pdf-page-${page}`);
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    setCurrentPage(page);
  }, []);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    const onScroll = () => {
      const pages = Array.from(container.querySelectorAll<HTMLElement>("[data-page]"));
      if (!pages.length) return;
      const threshold = container.getBoundingClientRect().top + 100;
      let active = 1;
      for (const page of pages) {
        if (page.getBoundingClientRect().top <= threshold) {
          active = Number(page.dataset.page);
        }
      }
      setCurrentPage(active);
    };

    container.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => container.removeEventListener("scroll", onScroll);
  }, [pdf]);

  useEffect(() => {
    if (!selectionDraft) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-selection-popover]")) return;
      setSelectionDraft(null);
    };
    window.document.addEventListener("mousedown", onPointerDown);
    return () => window.document.removeEventListener("mousedown", onPointerDown);
  }, [selectionDraft]);

  const handleTextSelected = useCallback((result: TextSelectionResult) => {
    const viewportWidth = window.innerWidth;
    const left = Math.min(Math.max(12, result.anchor.left), Math.max(12, viewportWidth - 312));
    const top = Math.max(12, result.anchor.top - 54);
    setSelectionDraft({
      page: result.page,
      rects: result.rects,
      quote: result.quote,
      position: { top, left },
    });
  }, []);

  async function createHighlight(value: string) {
    if (!selectionDraft) return;
    const draft = selectionDraft;
    setSelectionDraft(null);
    window.getSelection()?.removeAllRanges();

    try {
      const response = await fetch("/api/annotations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: doc.id,
          type: "highlight",
          page: draft.page,
          rects: draft.rects,
          quote: draft.quote.slice(0, 1000),
          color: value,
          isPublic: defaultPublic,
        }),
      });
      const data = (await response.json()) as { annotation?: Annotation; error?: string };
      if (!response.ok || !data.annotation) {
        toast({ title: "Could not save highlight", description: data.error, tone: "error" });
        return;
      }
      setAnnotations((current) => [...current, data.annotation as Annotation]);
      setColor(value);
      toast({ title: "Highlight saved", description: defaultPublic ? "Visible to the whole class." : "Private to you.", tone: "success" });
    } catch {
      toast({ title: "Network error", description: "The highlight was not saved.", tone: "error" });
    }
  }

  async function saveNote(event: React.FormEvent) {
    event.preventDefault();
    if (!noteDraft || noteText.trim().length < 1) return;
    setSavingNote(true);

    try {
      const response = await fetch("/api/annotations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: doc.id,
          type: "note",
          page: noteDraft.page,
          x: noteDraft.x,
          y: noteDraft.y,
          note: noteText,
          color: noteColor,
          isPublic: defaultPublic,
        }),
      });
      const data = (await response.json()) as { annotation?: Annotation; error?: string };
      if (!response.ok || !data.annotation) {
        toast({ title: "Could not save note", description: data.error, tone: "error" });
        return;
      }
      setAnnotations((current) => [...current, data.annotation as Annotation]);
      setNoteDraft(null);
      setNoteText("");
      setTool("select");
      toast({ title: "Sticky note added", tone: "success" });
    } catch {
      toast({ title: "Network error", description: "The note was not saved.", tone: "error" });
    } finally {
      setSavingNote(false);
    }
  }

  async function toggleVisibility(annotation: Annotation) {
    const response = await fetch("/api/annotations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: annotation.id, isPublic: !annotation.isPublic }),
    });
    const data = (await response.json()) as { annotation?: Annotation; error?: string };
    if (!response.ok || !data.annotation) {
      toast({ title: "Could not update visibility", description: data.error, tone: "error" });
      return;
    }
    setAnnotations((current) =>
      current.map((item) => (item.id === annotation.id ? (data.annotation as Annotation) : item)),
    );
    setSelected(data.annotation);
    toast({
      title: data.annotation.isPublic ? "Annotation is now public" : "Annotation is now private",
      tone: "success",
    });
  }

  async function deleteAnnotation() {
    if (!deleteTarget) return;
    const response = await fetch(`/api/annotations?id=${encodeURIComponent(deleteTarget.id)}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      toast({ title: "Could not remove annotation", description: data.error, tone: "error" });
      return;
    }
    setAnnotations((current) => current.filter((item) => item.id !== deleteTarget.id));
    setSelected(null);
    setDeleteTarget(null);
    toast({ title: "Annotation removed", tone: "success" });
  }

  const filteredAnnotations = useMemo(
    () => annotations.filter((item) => (panelFilter === "all" ? true : item.type === panelFilter)),
    [annotations, panelFilter],
  );

  const counts = useMemo(
    () => ({
      all: annotations.length,
      highlight: annotations.filter((item) => item.type === "highlight").length,
      note: annotations.filter((item) => item.type === "note").length,
    }),
    [annotations],
  );

  const noteMode = tool === "note";

  return (
    <div className="flex h-[calc(100dvh-64px)] flex-col overflow-hidden bg-[#f4f4f5] dark:bg-[#0a0a0c]">
      {/* Document header */}
      <div className="flex shrink-0 items-center gap-2.5 border-b border-zinc-200/80 bg-white/95 px-3 py-2.5 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-950/90 sm:px-4">
        <Link href={backHref} className="icon-btn h-8 w-8" aria-label="Back to subject">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <CategoryIcon category={doc.category} size="sm" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">{doc.title}</h1>
          <p className="truncate text-[10.5px] text-zinc-400 dark:text-zinc-500">
            {doc.subjectCode} · {doc.categoryLabel} · {formatBytes(doc.size)} · {annotations.length} annotation
            {annotations.length === 1 ? "" : "s"}
          </p>
        </div>

        <div className="hidden items-center gap-2 sm:flex">
          <span className="flex items-center gap-1 text-[10.5px] text-zinc-400 dark:text-zinc-500">
            <Eye className="h-3 w-3" />
            {doc.views + 1}
          </span>
          <a
            href={`/api/documents/${doc.id}/file?mode=download`}
            className="btn btn-secondary btn-sm h-8"
            download
            onClick={() => toast({ title: "Download started", description: doc.filename, tone: "success" })}
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Download</span>
          </a>
        </div>

        <a
          href={`/api/documents/${doc.id}/file?mode=download`}
          className="icon-btn h-8 w-8 sm:hidden"
          aria-label="Download PDF"
          download
        >
          <Download className="h-4 w-4" />
        </a>

        <button
          type="button"
          onClick={() => {
            setPanelOpen((value) => !value);
            setMobilePanelOpen(true);
          }}
          className={cn("icon-btn h-8 w-8 relative", panelOpen && "bg-slate-100 text-slate-900 dark:bg-zinc-800 dark:text-white")}
          aria-label="Toggle annotations panel"
        >
          <PanelRight className="h-4 w-4" />
          {annotations.length ? (
            <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-slate-900 px-1 text-[8.5px] font-bold text-white dark:bg-white dark:text-zinc-900">
              {annotations.length}
            </span>
          ) : null}
        </button>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Canvas area */}
        <div ref={scrollRef} className="relative flex-1 overflow-auto">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-4 py-24">
              <div className="relative h-[420px] w-[min(560px,80vw)] overflow-hidden rounded-lg bg-white shadow-lift dark:bg-zinc-800/40">
                <div className="absolute inset-0 animate-pulse bg-zinc-100/70 dark:bg-zinc-800/30" />
                <div className="space-y-3 p-10">
                  <div className="h-5 w-2/3 rounded bg-zinc-200/80 dark:bg-zinc-700/40" />
                  <div className="h-3 w-full rounded bg-zinc-100 dark:bg-zinc-800" />
                  <div className="h-3 w-11/12 rounded bg-zinc-100 dark:bg-zinc-800" />
                  <div className="h-3 w-4/5 rounded bg-zinc-100 dark:bg-zinc-800" />
                </div>
              </div>
              <p className="flex items-center gap-2 text-[12px] text-zinc-500 dark:text-zinc-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Rendering pages…
              </p>
            </div>
          ) : error ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-rose-50 text-rose-500 dark:bg-rose-500/10">
                <Info className="h-5 w-5" />
              </div>
              <p className="mt-4 text-[14px] font-semibold text-zinc-900 dark:text-zinc-100">Preview unavailable</p>
              <p className="mt-1 max-w-sm text-[12.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">{error}</p>
              <a href={`/api/documents/${doc.id}/file?mode=download`} className="btn btn-primary btn-sm mt-5" download>
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </a>
            </div>
          ) : pdf && pdfjs ? (
            <div className="flex w-max min-w-full flex-col items-center gap-5 px-4 py-6">
              {Array.from({ length: pageCount }, (_, index) => (
                <PdfPage
                  key={index + 1}
                  pdfjs={pdfjs}
                  pdf={pdf}
                  pageNumber={index + 1}
                  width={pageWidth}
                  annotations={annotations.filter((annotation) => annotation.page === index + 1)}
                  noteMode={noteMode}
                  onTextSelected={handleTextSelected}
                  onPlaceNote={(x, y, page) => {
                    setNoteDraft({ page, x, y });
                    setNoteText("");
                    setNoteColor(color);
                  }}
                  onAnnotationClick={setSelected}
                />
              ))}
              <div className="pb-20 pt-1 text-center text-[10px] text-zinc-400 dark:text-zinc-600">
                End of document · {pageCount} page{pageCount === 1 ? "" : "s"}
              </div>
            </div>
          ) : null}

          {noteMode && !loading ? (
            <div className="pointer-events-none fixed inset-x-0 top-[120px] z-20 flex justify-center">
              <span className="rounded border border-slate-300 bg-white/95 px-3 py-1 text-[11px] font-medium text-slate-700 dark:border-zinc-700 dark:bg-zinc-900/95 dark:text-zinc-200">
                Tap anywhere on a page to place a sticky note
              </span>
            </div>
          ) : null}
        </div>

        {/* Desktop annotations panel */}
        {panelOpen ? (
          <aside className="hidden w-[320px] shrink-0 flex-col border-l border-zinc-200/80 bg-white dark:border-zinc-800/80 dark:bg-zinc-950 lg:flex">
            <AnnotationPanel
              annotations={filteredAnnotations}
              counts={counts}
              filter={panelFilter}
              onFilter={setPanelFilter}
              onClose={() => setPanelOpen(false)}
              onJump={(page) => goToPage(page)}
              viewerId={viewer.id}
              canPublish={canPublish}
            />
          </aside>
        ) : null}
      </div>

      {/* Mobile annotations drawer */}
      {mobilePanelOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-zinc-950/40 backdrop-blur-[2px]"
            onClick={() => setMobilePanelOpen(false)}
            aria-label="Close annotations panel"
          />
          <div className="absolute inset-y-0 right-0 flex w-[min(360px,88vw)] flex-col bg-white shadow-2xl animate-slide-in-right dark:bg-zinc-950">
            <AnnotationPanel
              annotations={filteredAnnotations}
              counts={counts}
              filter={panelFilter}
              onFilter={setPanelFilter}
              onClose={() => setMobilePanelOpen(false)}
              onJump={(page) => {
                goToPage(page);
                setMobilePanelOpen(false);
              }}
              viewerId={viewer.id}
              canPublish={canPublish}
            />
          </div>
        </div>
      ) : null}

      {/* Floating action island */}
      {!loading && !error ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex justify-center px-3">
          <div className="pointer-events-auto flex items-center gap-1 rounded-lg border border-zinc-200/90 bg-white/90 p-1.5 shadow-island backdrop-blur-xl dark:border-zinc-700/60 dark:bg-zinc-900/90">
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => {
                  setTool("select");
                  setNoteDraft(null);
                }}
                className={cn(
                  "icon-btn h-8 w-8",
                  tool === "select" && "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-white",
                )}
                title="Select & highlight text"
                aria-label="Select and highlight text"
                aria-pressed={tool === "select"}
              >
                <MousePointer2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setTool(noteMode ? "select" : "note")}
                className={cn(
                  "icon-btn h-8 w-8",
                  noteMode && "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
                )}
                title="Place a sticky note"
                aria-label="Place a sticky note"
                aria-pressed={noteMode}
              >
                <StickyNote className="h-4 w-4" />
              </button>
            </div>

            <span className="mx-0.5 h-5 w-px bg-zinc-200 dark:bg-zinc-700" />

            <div className="flex items-center gap-1 px-0.5">
              {HIGHLIGHT_COLORS.map((swatch) => (
                <button
                  key={swatch.id}
                  type="button"
                  onClick={() => setColor(swatch.value)}
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-full transition",
                    color === swatch.value
                      ? "ring-2 ring-zinc-900 ring-offset-2 ring-offset-white dark:ring-white dark:ring-offset-zinc-900"
                      : "hover:scale-110",
                  )}
                  style={{ backgroundColor: swatch.value }}
                  aria-label={`${swatch.label} highlight colour`}
                  title={swatch.label}
                />
              ))}
            </div>

            {canPublish ? (
              <>
                <span className="mx-0.5 h-5 w-px bg-zinc-200 dark:bg-zinc-700" />
                <button
                  type="button"
                  onClick={() => setDefaultPublic((value) => !value)}
                  className={cn(
                    "btn btn-sm h-8 gap-1.5 rounded-lg px-2 text-[10.5px]",
                    defaultPublic
                      ? "bg-sky-50 text-sky-700 hover:bg-sky-100 dark:bg-sky-500/15 dark:text-sky-300 dark:hover:bg-sky-500/20"
                      : "text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800",
                  )}
                  title={defaultPublic ? "New annotations are public" : "New annotations are private"}
                >
                  {defaultPublic ? <Globe2 className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                  <span className="hidden md:inline">{defaultPublic ? "Public" : "Private"}</span>
                </button>
              </>
            ) : (
              <span
                className="hidden items-center gap-1 px-1.5 text-[10px] text-zinc-400 dark:text-zinc-500 md:flex"
                title="Your annotations are private to you"
              >
                <Lock className="h-3 w-3" />
                Private
              </span>
            )}

            <span className="mx-0.5 h-5 w-px bg-zinc-200 dark:bg-zinc-700" />

            <div className="hidden items-center gap-0.5 sm:flex">
              <button
                type="button"
                onClick={() => goToPage(Math.max(1, currentPage - 1))}
                className="icon-btn h-8 w-8"
                aria-label="Previous page"
                disabled={currentPage <= 1}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => goToPage(Math.min(pageCount, currentPage + 1))}
                className="flex h-8 items-center gap-1 rounded-md px-1.5 text-[10.5px] font-medium tabular-nums text-zinc-500 transition hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                title="Next page"
              >
                {currentPage}
                <span className="text-zinc-300 dark:text-zinc-600">/</span>
                {pageCount}
                <ChevronRight className="h-3 w-3" />
              </button>
            </div>

            <span className="mx-0.5 hidden h-5 w-px bg-zinc-200 dark:bg-zinc-700 sm:block" />

            <div className="hidden items-center gap-0.5 sm:flex">
              <button
                type="button"
                onClick={() => setZoom((value) => Math.max(0.6, Math.round((value - 0.15) * 100) / 100))}
                className="icon-btn h-8 w-8"
                aria-label="Zoom out"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="flex h-8 min-w-[42px] items-center justify-center gap-1 rounded-md px-1 text-[10px] font-medium tabular-nums text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                title="Fit to width"
              >
                {Math.round(zoom * 100)}%
                <Maximize2 className="h-2.5 w-2.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((value) => Math.min(2.5, Math.round((value + 0.15) * 100) / 100))}
                className="icon-btn h-8 w-8"
                aria-label="Zoom in"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setPanelOpen((value) => !value);
                setMobilePanelOpen(true);
              }}
              className="icon-btn relative h-8 w-8 lg:hidden"
              aria-label="Open annotations"
            >
              <MessageSquarePlus className="h-4 w-4" />
              {annotations.length ? (
                <span className="absolute right-0 top-0 h-1.5 w-1.5 rounded-full bg-slate-900 dark:bg-white" />
              ) : null}
            </button>
          </div>
        </div>
      ) : null}

      {/* Selection popover */}
      {selectionDraft ? (
        <div
          data-selection-popover
          className="fixed z-[60] flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white/95 p-1.5 pl-3 shadow-island backdrop-blur-md animate-scale-in dark:border-zinc-700 dark:bg-zinc-900/95"
          style={{ top: selectionDraft.position.top, left: selectionDraft.position.left }}
          onMouseDown={(event) => event.preventDefault()}
        >
          <span className="flex items-center gap-1 text-[10.5px] font-medium text-zinc-500 dark:text-zinc-400">
            <Highlighter className="h-3.5 w-3.5" />
            Highlight
          </span>
          <span className="h-4 w-px bg-zinc-200 dark:bg-zinc-700" />
          {HIGHLIGHT_COLORS.map((swatch) => (
            <button
              key={swatch.id}
              type="button"
              onClick={() => createHighlight(swatch.value)}
              className="h-6 w-6 rounded-full border-2 border-white shadow-sm transition hover:scale-110 dark:border-zinc-800"
              style={{ backgroundColor: swatch.value }}
              aria-label={`Highlight in ${swatch.label}`}
              title={swatch.label}
            />
          ))}
          <button
            type="button"
            onClick={() => {
              setSelectionDraft(null);
              window.getSelection()?.removeAllRanges();
            }}
            className="icon-btn h-7 w-7"
            aria-label="Cancel highlight"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ) : null}

      {/* Sticky note composer */}
      <Modal
        open={Boolean(noteDraft)}
        onClose={() => {
          setNoteDraft(null);
          setNoteText("");
        }}
        title="Add a sticky note"
        description={
          noteDraft
            ? `Page ${noteDraft.page} · ${defaultPublic ? "will be visible to the class" : "private to you"}`
            : undefined
        }
        size="sm"
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setNoteDraft(null);
                setNoteText("");
              }}
            >
              Cancel
            </button>
            <button type="submit" form="note-form" className="btn btn-accent btn-sm" disabled={savingNote || !noteText.trim()}>
              {savingNote ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <StickyNote className="h-3.5 w-3.5" />}
              Pin note
            </button>
          </>
        }
      >
        <form id="note-form" onSubmit={saveNote} className="space-y-4">
          <textarea
            className="textarea min-h-[110px]"
            placeholder="What do you want to remember here?"
            value={noteText}
            onChange={(event) => setNoteText(event.target.value)}
            maxLength={2000}
            autoFocus
            required
          />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              {NOTE_COLORS.map((swatch) => (
                <button
                  key={swatch.id}
                  type="button"
                  onClick={() => setNoteColor(swatch.value)}
                  className={cn(
                    "h-6 w-6 rounded-full border-2 border-white shadow-sm transition hover:scale-110 dark:border-zinc-800",
                    noteColor === swatch.value && "ring-2 ring-zinc-900 ring-offset-2 ring-offset-white dark:ring-white dark:ring-offset-zinc-900",
                  )}
                  style={{ backgroundColor: swatch.value }}
                  aria-label={`${swatch.label} note colour`}
                />
              ))}
            </div>
            {canPublish ? (
              <button
                type="button"
                onClick={() => setDefaultPublic((value) => !value)}
                className={cn(
                  "chip cursor-pointer transition",
                  defaultPublic
                    ? "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/20"
                    : "bg-zinc-100 text-zinc-500 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:ring-zinc-700",
                )}
              >
                {defaultPublic ? <Globe2 className="h-2.5 w-2.5" /> : <Lock className="h-2.5 w-2.5" />}
                {defaultPublic ? "Public to students" : "Private note"}
              </button>
            ) : null}
          </div>
        </form>
      </Modal>

      {/* Annotation detail */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.type === "highlight" ? "Highlight" : "Sticky note"}
        description={selected ? `Page ${selected.page} · ${formatDateTime(selected.createdAt)}` : undefined}
        size="sm"
        footer={
          selected ? (
            <>
              {selected.userId === viewer.id && (viewer.role === "teacher" || viewer.role === "admin") ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => toggleVisibility(selected)}
                >
                  {selected.isPublic ? <Lock className="h-3.5 w-3.5" /> : <Globe2 className="h-3.5 w-3.5" />}
                  {selected.isPublic ? "Make private" : "Make public"}
                </button>
              ) : null}
              {selected.userId === viewer.id || viewer.role === "admin" ? (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => setDeleteTarget(selected)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              ) : null}
            </>
          ) : null
        }
      >
        {selected ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Avatar name={selected.userName} size="sm" />
                <div>
                  <p className="text-[12px] font-medium text-zinc-800 dark:text-zinc-200">{selected.userName}</p>
                  <RoleBadge role={selected.userRole} className="mt-0.5" />
                </div>
              </div>
              <VisibilityBadge isPublic={selected.isPublic} />
            </div>

            {selected.quote ? (
              <blockquote
                className="rounded-r-lg border-l-[3px] bg-zinc-50 px-3.5 py-3 text-[12.5px] italic leading-relaxed text-zinc-600 dark:bg-zinc-800/50 dark:text-zinc-300"
                style={{ borderColor: selected.color }}
              >
                <Quote className="mb-1 h-3 w-3 text-zinc-300 dark:text-zinc-600" />
                “{selected.quote}”
              </blockquote>
            ) : null}

            {selected.note ? (
              <p className="whitespace-pre-wrap text-[12.5px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                {selected.note}
              </p>
            ) : null}

            <p className="text-[10.5px] text-zinc-400 dark:text-zinc-500">
              {selected.isPublic ? "Visible to everyone in the section" : "Only visible to you"} · added{" "}
              {relativeTime(selected.createdAt)}
            </p>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={deleteAnnotation}
        title="Delete this annotation?"
        description="The highlight or note will be removed from this PDF immediately."
        confirmLabel="Delete annotation"
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Rendered PDF page with annotation overlay                           */
/* ------------------------------------------------------------------ */

function PdfPage({
  pdfjs,
  pdf,
  pageNumber,
  width,
  annotations,
  noteMode,
  onTextSelected,
  onPlaceNote,
  onAnnotationClick,
}: {
  pdfjs: PdfJs;
  pdf: PDFDocumentProxy;
  pageNumber: number;
  width: number;
  annotations: Annotation[];
  noteMode: boolean;
  onTextSelected: (result: TextSelectionResult) => void;
  onPlaceNote: (x: number, y: number, page: number) => void;
  onAnnotationClick: (annotation: Annotation) => void;
}) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(Math.round(width * 1.414));
  const [visible, setVisible] = useState(false);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    const node = wrapperRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "800px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    let renderTask: ReturnType<Awaited<ReturnType<PDFDocumentProxy["getPage"]>>["render"]> | null = null;
    let textLayer: { render: () => Promise<void>; cancel: () => void } | null = null;

    (async () => {
      const page = await pdf.getPage(pageNumber);
      if (cancelled) return;

      const baseViewport = page.getViewport({ scale: 1 });
      const scale = width / baseViewport.width;
      const viewport = page.getViewport({ scale });
      setHeight(Math.round(viewport.height));

      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;

      const context = canvas.getContext("2d");
      if (!context) return;

      renderTask = page.render({
        canvasContext: context,
        viewport,
        transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
      });
      await renderTask.promise;
      if (cancelled) return;
      setRendered(true);

      const textContent = await page.getTextContent();
      if (cancelled || !textRef.current) return;
      const textContainer = textRef.current;
      textContainer.innerHTML = "";
      textContainer.style.width = `${viewport.width}px`;
      textContainer.style.height = `${viewport.height}px`;
      textContainer.style.setProperty("--scale-factor", String(scale));

      const layer = new pdfjs.TextLayer({
        textContentSource: textContent,
        container: textContainer,
        viewport,
      });
      textLayer = layer as unknown as { render: () => Promise<void>; cancel: () => void };
      await layer.render();
    })().catch((renderError: unknown) => {
      if ((renderError as { name?: string })?.name !== "RenderingCancelledException") {
        console.error(renderError);
      }
    });

    return () => {
      cancelled = true;
      renderTask?.cancel();
      try {
        textLayer?.cancel();
      } catch {
        /* ignore */
      }
    };
  }, [visible, pdf, pdfjs, pageNumber, width]);

  function handleMouseUp() {
    if (noteMode) return;
    const pageNode = wrapperRef.current;
    if (!pageNode) return;

    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return;
    const quote = selection.toString().replace(/\s+/g, " ").trim();
    if (quote.length < 2) return;

    const range = selection.getRangeAt(0);
    if (!pageNode.contains(range.commonAncestorContainer)) return;

    const pageRect = pageNode.getBoundingClientRect();
    const rawRects = Array.from(range.getClientRects());
    const rects: HighlightRect[] = [];

    for (const rect of rawRects) {
      const x = (rect.left - pageRect.left) / pageRect.width;
      const y = (rect.top - pageRect.top) / pageRect.height;
      const w = rect.width / pageRect.width;
      const h = rect.height / pageRect.height;
      if (w <= 0.001 || h <= 0.001) continue;
      if (x < -0.02 || x > 1.02 || y < -0.02 || y > 1.02) continue;
      rects.push({
        x: Math.max(0, Math.min(1, x)),
        y: Math.max(0, Math.min(1, y)),
        w: Math.min(1, w),
        h: Math.min(1, h),
      });
    }

    if (!rects.length) return;
    const bounds = rawRects[rawRects.length - 1];
    onTextSelected({
      page: pageNumber,
      rects: rects.slice(0, 30),
      quote,
      anchor: {
        top: bounds.top,
        left: bounds.left,
        bottom: bounds.bottom,
        right: bounds.right,
      },
    });
  }

  function handleNotePlacement(event: React.MouseEvent) {
    if (!noteMode) return;
    const pageNode = wrapperRef.current;
    if (!pageNode) return;
    const rect = pageNode.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    onPlaceNote(x, y, pageNumber);
  }

  return (
    <div
      ref={wrapperRef}
      id={`pdf-page-${pageNumber}`}
      data-page={pageNumber}
      className="relative shrink-0 scroll-mt-4 bg-white pdf-page-shadow"
      style={{ width: `${width}px`, height: `${height}px` }}
    >
      <canvas ref={canvasRef} className={cn("block transition-opacity duration-300", rendered ? "opacity-100" : "opacity-0")} />

      {!rendered ? (
        <div className="absolute inset-0 flex items-center justify-center bg-white">
          <Loader2 className="h-4 w-4 animate-spin text-zinc-300" />
        </div>
      ) : null}

      <div
        ref={textRef}
        className={cn("textLayer", noteMode && "pointer-events-none")}
        onMouseUp={handleMouseUp}
      />

      {/* Annotation overlay */}
      <div className="pointer-events-none absolute inset-0 z-10">
        {annotations.map((annotation) =>
          annotation.type === "highlight" && annotation.rects?.length ? (
            annotation.rects.map((rect, index) => (
              <button
                key={`${annotation.id}-${index}`}
                type="button"
                onClick={() => onAnnotationClick(annotation)}
                className="pointer-events-auto absolute rounded-[2px] transition-opacity hover:opacity-100"
                style={{
                  left: `${rect.x * 100}%`,
                  top: `${rect.y * 100}%`,
                  width: `${rect.w * 100}%`,
                  height: `${rect.h * 100}%`,
                  backgroundColor: annotation.color,
                  opacity: 0.42,
                }}
                aria-label={`Open highlight by ${annotation.userName}`}
                title={annotation.quote ? `“${annotation.quote.slice(0, 80)}…”` : "Highlight"}
              />
            ))
          ) : null,
        )}

        {noteMode ? (
          <div
            className="pointer-events-auto absolute inset-0 cursor-copy"
            onClick={handleNotePlacement}
            role="presentation"
          />
        ) : null}

        {annotations
          .filter((annotation) => annotation.type === "note")
          .map((annotation) => (
            <button
              key={annotation.id}
              type="button"
              onClick={() => onAnnotationClick(annotation)}
              className="pointer-events-auto absolute z-20 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-zinc-800 shadow-[0_4px_12px_rgba(9,9,11,0.3)] transition hover:scale-110 dark:border-zinc-800"
              style={{
                left: `${(annotation.x ?? 0.5) * 100}%`,
                top: `${(annotation.y ?? 0.5) * 100}%`,
                backgroundColor: annotation.color,
              }}
              aria-label={`Open sticky note by ${annotation.userName}`}
              title={annotation.note?.slice(0, 90)}
            >
              <StickyNote className="h-3.5 w-3.5" />
            </button>
          ))}
      </div>

      <div className="pointer-events-none absolute bottom-2 right-3 z-20 rounded bg-white/80 px-1.5 py-0.5 font-mono text-[9px] text-zinc-400 backdrop-blur">
        {pageNumber}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Annotations list panel                                              */
/* ------------------------------------------------------------------ */

function AnnotationPanel({
  annotations,
  counts,
  filter,
  onFilter,
  onClose,
  onJump,
  viewerId,
  canPublish,
}: {
  annotations: Annotation[];
  counts: { all: number; highlight: number; note: number };
  filter: "all" | "highlight" | "note";
  onFilter: (filter: "all" | "highlight" | "note") => void;
  onClose: () => void;
  onJump: (page: number) => void;
  viewerId: string;
  canPublish: boolean;
}) {
  const tabs = [
    { id: "all" as const, label: "All", count: counts.all },
    { id: "highlight" as const, label: "Highlights", count: counts.highlight },
    { id: "note" as const, label: "Notes", count: counts.note },
  ];

  return (
    <>
      <div className="flex items-center justify-between border-b border-zinc-200/80 px-4 py-3 dark:border-zinc-800/80">
        <div>
          <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-zinc-900 dark:text-zinc-100">
            Annotations
            <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500 tabular-nums dark:bg-zinc-800 dark:text-zinc-400">
              {counts.all}
            </span>
          </p>
          <p className="mt-0.5 text-[10px] text-zinc-400 dark:text-zinc-500">
            {canPublish ? "Your notes + public class notes" : "Your private notes + public class notes"}
          </p>
        </div>
        <button type="button" className="icon-btn h-7 w-7" onClick={onClose} aria-label="Close panel">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex gap-1 border-b border-zinc-200/80 px-3 py-2 dark:border-zinc-800/80">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onFilter(tab.id)}
            className={cn(
              "flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-medium transition",
              filter === tab.id
                ? "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-white"
                : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-200",
            )}
          >
            {tab.label}
            <span className="tabular-nums opacity-60">{tab.count}</span>
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2.5">
        {annotations.length ? (
          <div className="space-y-1.5">
            {annotations
              .slice()
              .sort((a, b) => a.page - b.page)
              .map((annotation) => (
                <button
                  key={annotation.id}
                  type="button"
                  onClick={() => onJump(annotation.page)}
                  className="group flex w-full items-start gap-2.5 rounded-lg border border-transparent p-2.5 text-left transition hover:border-zinc-200 hover:bg-zinc-50 dark:hover:border-zinc-800 dark:hover:bg-zinc-900/60"
                >
                  <span
                    className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-black/[0.04] text-zinc-800 dark:text-zinc-800"
                    style={{ backgroundColor: annotation.color }}
                  >
                    {annotation.type === "highlight" ? (
                      <Highlighter className="h-3.5 w-3.5" />
                    ) : (
                      <StickyNote className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="text-[9.5px] font-semibold uppercase tracking-[0.08em] text-zinc-400 dark:text-zinc-500">
                        {annotation.type === "highlight" ? "Highlight" : "Note"} · p.{annotation.page}
                      </span>
                      <span className="ml-auto text-zinc-300 dark:text-zinc-600">
                        {annotation.isPublic ? <Globe2 className="h-3 w-3" /> : <Lock className="h-2.5 w-2.5" />}
                      </span>
                    </span>
                    <span className="mt-1 block line-clamp-2 text-[11.5px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                      {annotation.quote || annotation.note}
                    </span>
                    <span className="mt-1 flex items-center gap-1.5 text-[9.5px] text-zinc-400 dark:text-zinc-500">
                      <Avatar name={annotation.userName} size="xs" className="h-4 w-4 text-[7px]" />
                      <span className="truncate">
                        {annotation.userId === viewerId ? "You" : annotation.userName}
                      </span>
                      <span>·</span>
                      <span className="capitalize">{annotation.userRole}</span>
                    </span>
                  </span>
                </button>
              ))}
          </div>
        ) : (
          <div className="flex flex-col items-center px-4 py-10 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-50 text-zinc-300 dark:bg-zinc-900 dark:text-zinc-600">
              <Highlighter className="h-4 w-4" />
            </div>
            <p className="mt-3 text-[12px] font-medium text-zinc-600 dark:text-zinc-300">No annotations yet</p>
            <p className="mt-1 text-[10.5px] leading-relaxed text-zinc-400 dark:text-zinc-500">
              Select text on the page and pick a colour to highlight it, or use the sticky note tool.
            </p>
          </div>
        )}
      </div>

      <div className="border-t border-zinc-200/80 px-4 py-2.5 dark:border-zinc-800/80">
        <p className="flex items-start gap-1.5 text-[9.5px] leading-relaxed text-zinc-400 dark:text-zinc-500">
          <Info className="mt-0.5 h-3 w-3 shrink-0" />
          {canPublish
            ? "Faculty notes can be public or private. You can change visibility from the annotation."
            : "Private annotations are only visible to you. Public faculty notes appear automatically."}
        </p>
      </div>
    </>
  );
}
