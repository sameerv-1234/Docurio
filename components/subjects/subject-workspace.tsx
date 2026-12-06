"use client";

import {
  ArrowLeft,
  ChevronDown,
  Download,
  Eye,
  FileText,
  FolderOpen,
  Lock,
  Search,
  SearchX,
  Trash2,
  UploadCloud,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { DocumentView } from "@/lib/data";
import type { DocCategory, Section, Subject, User } from "@/lib/types";
import { CATEGORIES } from "@/lib/constants";
import { CATEGORY_META } from "@/components/ui/category";
import { RoleBadge } from "@/components/ui/badges";
import { Avatar } from "@/components/ui/avatar";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { UploadDialog } from "@/components/subjects/upload-dialog";
import { cn, formatBytes, formatNumber, relativeTime } from "@/lib/utils";

type Viewer = Pick<User, "id" | "name" | "role" | "sectionId">;

interface SubjectWorkspaceProps {
  subject: Subject;
  section: Section | null;
  documents: DocumentView[];
  teachers: string[];
  viewer: Viewer;
  canUpload: boolean;
}

const GRID = "sm:grid-cols-[minmax(0,1fr)_136px_78px_58px_auto]";

export function SubjectWorkspace({
  subject,
  section,
  documents,
  teachers,
  viewer,
  canUpload,
}: SubjectWorkspaceProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [docs, setDocs] = useState(documents);
  const [openCategories, setOpenCategories] = useState<Set<DocCategory>>(
    () => new Set(CATEGORIES.map((category) => category.id)),
  );
  const [query, setQuery] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadCategory, setUploadCategory] = useState<DocCategory>("notes");
  const [deleteTarget, setDeleteTarget] = useState<DocumentView | null>(null);

  useEffect(() => setDocs(documents), [documents]);

  const totalCounts = useMemo(() => {
    const counts: Record<DocCategory, number> = { assignments: 0, notes: 0, "question-banks": 0 };
    for (const doc of docs) counts[doc.category] += 1;
    return counts;
  }, [docs]);

  const needle = query.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!needle) return docs;
    return docs.filter(
      (doc) =>
        doc.title.toLowerCase().includes(needle) ||
        (doc.description ?? "").toLowerCase().includes(needle) ||
        doc.uploaderName.toLowerCase().includes(needle),
    );
  }, [docs, needle]);

  function toggle(category: DocCategory) {
    setOpenCategories((current) => {
      const next = new Set(current);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  }

  function openUpload(category: DocCategory) {
    setUploadCategory(category);
    setUploadOpen(true);
  }

  function canDelete(doc: DocumentView) {
    if (viewer.role === "admin") return true;
    if (viewer.role === "teacher" && viewer.sectionId === doc.sectionId) return true;
    return doc.uploaderId === viewer.id;
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    const response = await fetch(`/api/documents/${deleteTarget.id}`, { method: "DELETE" });
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      toast({ title: "Could not remove file", description: data.error, tone: "error" });
      return;
    }
    setDocs((current) => current.filter((doc) => doc.id !== deleteTarget.id));
    toast({ title: "Document removed", description: deleteTarget.title, tone: "success" });
    setDeleteTarget(null);
    router.refresh();
  }

  function handleDownload(doc: DocumentView) {
    setDocs((current) =>
      current.map((item) => (item.id === doc.id ? { ...item, downloads: item.downloads + 1 } : item)),
    );
    toast({ title: "Download started", description: doc.filename, tone: "success" });
  }

  return (
    <div className="animate-fade-up">
      <Link
        href="/subjects"
        className="mb-3 inline-flex items-center gap-1.5 text-[11.5px] font-medium text-zinc-400 transition hover:text-zinc-700 dark:text-zinc-500 dark:hover:text-zinc-200"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        All subjects
      </Link>

      {/* Hero ------------------------------------------------------- */}
      <div className="card">
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="chip bg-slate-100 text-slate-600 ring-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700">
                {subject.code}
              </span>
              {section ? (
                <span className="chip bg-white text-slate-600 ring-slate-200 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-700">
                  {section.code}
                </span>
              ) : null}
              <span className="chip bg-white text-slate-500 ring-slate-200 dark:bg-zinc-900 dark:text-zinc-400 dark:ring-zinc-700">
                {docs.length} files
              </span>
            </div>
            <h1 className="mt-2 text-[22px] font-semibold tracking-[-0.03em] text-slate-900 dark:text-white sm:text-[26px]">
              {subject.name}
            </h1>
            <p className="mt-1 text-[12px] text-slate-500 dark:text-zinc-400">
              {section ? `${section.name} · ` : ""}
              {teachers.length ? `Taught by ${teachers.join(" · ")}` : "Faculty-managed subject"}
              <span className="mx-1.5 text-slate-300 dark:text-zinc-600">/</span>
              {totalCounts.assignments + totalCounts.notes + totalCounts["question-banks"]} documents · every file
              downloadable
            </p>
          </div>

          {canUpload ? (
            <div className="flex shrink-0 items-center gap-2">
              <button type="button" className="btn btn-primary btn-sm h-9" onClick={() => openUpload("notes")}>
                <UploadCloud className="h-3.5 w-3.5" />
                Upload PDF
              </button>
            </div>
          ) : null}
        </div>

        <div className="grid grid-cols-3 border-t border-slate-200 dark:border-zinc-800">
          {CATEGORIES.map((category) => (
            <div
              key={category.id}
              className="border-r border-slate-200 px-4 py-2.5 last:border-r-0 dark:border-zinc-800"
            >
              <p className="truncate text-[10px] font-medium text-slate-400 dark:text-zinc-500">
                {category.id === "question-banks" ? "Q-Banks" : category.label}
              </p>
              <p className="text-[13px] font-semibold leading-none text-slate-800 tabular-nums dark:text-zinc-200">
                {totalCounts[category.id]}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Toolbar ---------------------------------------------------- */}
      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-[300px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search files, uploaders…"
            className="input h-9 pl-9 text-[12.5px]"
            aria-label="Search documents"
          />
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 dark:text-zinc-500 sm:ml-auto">
          <FileText className="h-3.5 w-3.5" />
          <span className="tabular-nums">
            {filtered.length} of {docs.length}
          </span>
          <span>documents</span>
        </div>
      </div>

      {/* Folders ---------------------------------------------------- */}
      <div className="mt-3.5 space-y-3">
        {CATEGORIES.map((category) => {
          const meta = CATEGORY_META[category.id];
          const categoryDocs = filtered.filter((doc) => doc.category === category.id);
          const total = totalCounts[category.id];
          const isOpen = needle.length > 0 || openCategories.has(category.id);

          return (
            <section key={category.id} className="card overflow-hidden">
              <div className="flex items-center gap-2 px-3.5 py-2.5 sm:px-4">
                <button
                  type="button"
                  onClick={() => toggle(category.id)}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-1 text-left"
                  aria-expanded={isOpen}
                >
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 shrink-0 text-zinc-300 transition-transform duration-200 dark:text-zinc-600",
                      !isOpen && "-rotate-90",
                    )}
                  />
                  <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", meta.tint)}>
                    <meta.icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[12.5px] font-semibold text-zinc-800 dark:text-zinc-200">
                        {category.label}
                      </span>
                      <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500 tabular-nums dark:bg-zinc-800 dark:text-zinc-400">
                        {needle ? `${categoryDocs.length}/${total}` : total}
                      </span>
                    </span>
                    <span className="mt-0.5 hidden truncate text-[10.5px] text-zinc-400 dark:text-zinc-500 sm:block">
                      {category.description}
                    </span>
                  </span>
                </button>

                {canUpload ? (
                  <button
                    type="button"
                    onClick={() => openUpload(category.id)}
                    className="btn btn-ghost btn-sm h-7 shrink-0 px-2 text-[11px] text-zinc-500 dark:text-zinc-400"
                  >
                    <UploadCloud className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Add</span>
                  </button>
                ) : null}
              </div>

              {isOpen ? (
                <div className="animate-fade-in">
                  {categoryDocs.length ? (
                    <>
                      <div
                        className={cn(
                          "hidden items-center gap-3 border-t border-zinc-200/70 bg-zinc-50/50 px-4 py-1.5 text-[9.5px] font-semibold uppercase tracking-[0.09em] text-zinc-400 dark:border-zinc-800/70 dark:bg-zinc-900/30 dark:text-zinc-500 sm:grid",
                          GRID,
                        )}
                      >
                        <span>Document</span>
                        <span>Shared by</span>
                        <span>Size</span>
                        <span>Views</span>
                        <span className="text-right">Action</span>
                      </div>

                      <div className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                        {categoryDocs.map((doc) => (
                          <div
                            key={doc.id}
                            className={cn(
                              "group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40 sm:px-4",
                              GRID,
                            )}
                          >
                            <div className="flex min-w-0 items-start gap-2.5">
                              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200/80 bg-zinc-50 text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-500">
                                <FileText className="h-3.5 w-3.5" />
                              </span>
                              <div className="min-w-0">
                                <Link
                                  href={`/viewer/${doc.id}`}
                                  className="block truncate text-[12.5px] font-medium text-zinc-800 transition hover:text-slate-900 dark:text-zinc-200 dark:hover:text-white"
                                  title={doc.title}
                                >
                                  {doc.title}
                                </Link>
                                <p className="mt-0.5 truncate text-[10.5px] text-zinc-400 dark:text-zinc-500">
                                  {formatBytes(doc.size)} · {doc.pages} pages · {relativeTime(doc.createdAt)}
                                  <span className="sm:hidden">
                                    {" "}
                                    · {formatNumber(doc.views)} views
                                  </span>
                                </p>
                                <div className="mt-1 flex items-center gap-1.5 sm:hidden">
                                  <RoleBadge role={doc.uploaderRole} />
                                  <span className="truncate text-[10px] text-zinc-400 dark:text-zinc-500">
                                    {doc.uploaderName}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="hidden min-w-0 items-center gap-2 sm:flex">
                              <Avatar name={doc.uploaderName} size="xs" />
                              <div className="min-w-0">
                                <p className="truncate text-[10.5px] font-medium text-zinc-600 dark:text-zinc-300">
                                  {doc.uploaderName}
                                </p>
                                <RoleBadge role={doc.uploaderRole} className="mt-0.5" />
                              </div>
                            </div>

                            <div className="hidden text-[10.5px] text-zinc-500 tabular-nums dark:text-zinc-400 sm:block">
                              <p>{formatBytes(doc.size)}</p>
                              <p className="text-[9.5px] text-zinc-400 dark:text-zinc-500">{doc.pages} pages</p>
                            </div>

                            <div className="hidden items-center gap-1 text-[10.5px] text-zinc-500 tabular-nums dark:text-zinc-400 sm:flex">
                              <Eye className="h-3 w-3 text-zinc-400 dark:text-zinc-500" />
                              {formatNumber(doc.views)}
                            </div>

                            <div className="flex shrink-0 items-center justify-end gap-1.5">
                              <a
                                href={`/api/documents/${doc.id}/file?mode=download`}
                                className="btn btn-primary btn-sm h-8 gap-1.5 px-2.5"
                                download
                                onClick={() => handleDownload(doc)}
                              >
                                <Download className="h-3.5 w-3.5" />
                                <span className="hidden lg:inline">Download</span>
                              </a>
                              <Link
                                href={`/viewer/${doc.id}`}
                                className="icon-btn h-8 w-8 border border-zinc-200 dark:border-zinc-800"
                                aria-label={`Open ${doc.title}`}
                                title="Open in viewer"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </Link>
                              {canDelete(doc) ? (
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(doc)}
                                  className="icon-btn h-8 w-8 text-zinc-300 hover:bg-rose-50 hover:text-rose-500 dark:text-zinc-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100"
                                  aria-label={`Remove ${doc.title}`}
                                  title="Remove document"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              ) : null}
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="border-t border-zinc-100 px-4 py-8 text-center dark:border-zinc-800/70">
                      {needle ? (
                        <div className="flex flex-col items-center">
                          <SearchX className="h-5 w-5 text-zinc-300 dark:text-zinc-600" />
                          <p className="mt-2 text-[12px] text-zinc-400 dark:text-zinc-500">
                            No files match “{query.trim()}” in this folder.
                          </p>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center">
                          <FolderOpen className="h-5 w-5 text-zinc-300 dark:text-zinc-600" />
                          <p className="mt-2 text-[12px] text-zinc-400 dark:text-zinc-500">
                            This folder is empty.
                          </p>
                          {canUpload ? (
                            <button
                              type="button"
                              onClick={() => openUpload(category.id)}
                              className="btn btn-secondary btn-sm mt-3 h-7"
                            >
                              <UploadCloud className="h-3 w-3" />
                              Upload the first PDF
                            </button>
                          ) : null}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : null}
            </section>
          );
        })}
      </div>

      <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-zinc-200/70 bg-white/50 px-3.5 py-2.5 text-[11px] leading-relaxed text-zinc-500 dark:border-zinc-800/70 dark:bg-zinc-900/30 dark:text-zinc-400">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-zinc-400" />
        <span>
          {viewer.role === "teacher" || viewer.role === "admin" ? (
            <>
              Highlights and sticky notes you add can be published to students or kept{" "}
              <span className="font-medium text-zinc-700 dark:text-zinc-300">private</span> as personal teaching
              notes.
            </>
          ) : viewer.role === "cr" ? (
            <>
              As a class representative your annotations are always{" "}
              <span className="font-medium text-zinc-700 dark:text-zinc-300">private</span>. Only faculty can publish
              public notes.
            </>
          ) : (
            <>
              Your highlights and sticky notes are{" "}
              <span className="font-medium text-zinc-700 dark:text-zinc-300">private to you</span>. Public annotations
              from faculty appear automatically.
            </>
          )}
        </span>
      </div>

      <UploadDialog
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        subjectId={subject.id}
        subjectName={subject.name}
        defaultCategory={uploadCategory}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Remove this document?"
        description={`“${deleteTarget?.title ?? ""}” and its annotations will be permanently deleted for everyone in the section.`}
        confirmLabel="Remove document"
      />
    </div>
  );
}
