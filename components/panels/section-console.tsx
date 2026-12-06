"use client";

import {
  ArrowUpRight,
  CalendarDays,
  CalendarPlus,
  Download,
  Eye,
  FileText,
  FolderOpen,
  GraduationCap,
  Lock,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserCog,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { PublicUser } from "@/lib/auth";
import type { DeadlineView, DocumentView, SubjectCard } from "@/lib/data";
import type { Role, Section } from "@/lib/types";
import { ROLE_META, getSubjectPalette } from "@/lib/constants";
import { CATEGORY_META } from "@/components/ui/category";
import { Avatar } from "@/components/ui/avatar";
import { RoleBadge } from "@/components/ui/badges";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import type { SectionOption } from "@/components/admin/user-dialog";
import { SectionDialog } from "@/components/admin/section-dialog";
import { SubjectDialog, type SubjectDraft } from "@/components/admin/subject-dialog";
import { DeadlineDialog } from "@/components/deadlines/deadline-dialog";
import { UploadDialog } from "@/components/subjects/upload-dialog";
import { cn, deadlineCountdown, formatBytes, formatDate, formatNumber, relativeTime } from "@/lib/utils";

type Tab = "library" | "uploads" | "people" | "deadlines";

interface UploadStats {
  total: number;
  byRole: { teacher: number; cr: number };
}

export interface SectionConsoleProps {
  mode: "teacher" | "cr";
  viewer: PublicUser;
  section: Section | null;
  subjects: SubjectCard[];
  roster: PublicUser[];
  deadlines: DeadlineView[];
  recent: DocumentView[];
  uploadStats: UploadStats;
  sections: SectionOption[];
}

const ROLE_ORDER: Record<Role, number> = { admin: 0, teacher: 1, cr: 2, student: 3 };

export function SectionConsole({
  mode,
  viewer,
  section,
  subjects,
  roster,
  deadlines,
  recent,
  uploadStats,
  sections,
}: SectionConsoleProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [tab, setTab] = useState<Tab>("library");
  const [docs, setDocs] = useState(recent);
  const [docQuery, setDocQuery] = useState("");
  const [peopleQuery, setPeopleQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | Role>("all");
  const [roleBusy, setRoleBusy] = useState<string | null>(null);
  const [deleteDoc, setDeleteDoc] = useState<DocumentView | null>(null);
  const [deleteSubject, setDeleteSubject] = useState<SubjectCard | null>(null);
  const [uploadSubject, setUploadSubject] = useState<SubjectCard | null>(null);
  const [deadlineOpen, setDeadlineOpen] = useState(false);
  const [sectionEditOpen, setSectionEditOpen] = useState(false);
  const [subjectCreateOpen, setSubjectCreateOpen] = useState(false);
  const [subjectEdit, setSubjectEdit] = useState<SubjectDraft | null>(null);

  useEffect(() => setDocs(recent), [recent]);

  const isTeacher = mode === "teacher";
  const myUploads = useMemo(() => docs.filter((doc) => doc.uploaderId === viewer.id), [docs, viewer.id]);

  const students = useMemo(
    () => roster.filter((person) => person.role === "student").sort((a, b) => a.name.localeCompare(b.name)),
    [roster],
  );
  const classReps = useMemo(
    () => roster.filter((person) => person.role === "cr").sort((a, b) => a.name.localeCompare(b.name)),
    [roster],
  );
  const faculty = useMemo(
    () => roster.filter((person) => person.role === "teacher").sort((a, b) => a.name.localeCompare(b.name)),
    [roster],
  );

  const filteredPeople = useMemo(() => {
    const needle = peopleQuery.trim().toLowerCase();
    return [...roster]
      .filter((person) => person.role !== "admin")
      .filter((person) => {
        const matchesRole = roleFilter === "all" || person.role === roleFilter;
        const matchesQuery =
          !needle ||
          person.name.toLowerCase().includes(needle) ||
          person.username.toLowerCase().includes(needle) ||
          person.email.toLowerCase().includes(needle);
        return matchesRole && matchesQuery;
      })
      .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.name.localeCompare(b.name));
  }, [roster, peopleQuery, roleFilter]);

  const filteredDocs = useMemo(() => {
    const needle = docQuery.trim().toLowerCase();
    if (!needle) return docs;
    return docs.filter(
      (doc) =>
        doc.title.toLowerCase().includes(needle) ||
        doc.subjectName.toLowerCase().includes(needle) ||
        doc.uploaderName.toLowerCase().includes(needle),
    );
  }, [docs, docQuery]);

  const upcoming = useMemo(
    () =>
      [...deadlines]
        .filter((deadline) => new Date(deadline.dueAt).getTime() >= Date.now())
        .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime()),
    [deadlines],
  );
  const past = useMemo(
    () =>
      [...deadlines]
        .filter((deadline) => new Date(deadline.dueAt).getTime() < Date.now())
        .sort((a, b) => new Date(b.dueAt).getTime() - new Date(a.dueAt).getTime())
        .slice(0, 6),
    [deadlines],
  );

  const canDeleteDoc = (doc: DocumentView) => isTeacher || doc.uploaderId === viewer.id;

  const canDeleteDeadline = (deadline: DeadlineView) =>
    isTeacher || deadline.createdBy === viewer.id;

  async function changeRole(person: PublicUser, nextRole: "cr" | "student") {
    setRoleBusy(person.id);
    try {
      const response = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: person.id, role: nextRole }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!response.ok) {
        toast({ title: "Could not update the role", description: data.error, tone: "error" });
        return;
      }
      toast({
        title: nextRole === "cr" ? "Class representative assigned" : "Class representative removed",
        description: person.name,
        tone: "success",
      });
      router.refresh();
    } catch {
      toast({ title: "Network error", description: "Please try again.", tone: "error" });
    } finally {
      setRoleBusy(null);
    }
  }

  async function removeDocument() {
    if (!deleteDoc) return;
    const response = await fetch(`/api/documents/${deleteDoc.id}`, { method: "DELETE" });
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      toast({ title: "Could not remove file", description: data.error, tone: "error" });
      return;
    }
    setDocs((current) => current.filter((doc) => doc.id !== deleteDoc.id));
    toast({ title: "Document removed", description: deleteDoc.title, tone: "success" });
    setDeleteDoc(null);
    router.refresh();
  }

  async function removeSubject() {
    if (!deleteSubject) return;
    const response = await fetch(`/api/subjects?id=${encodeURIComponent(deleteSubject.id)}`, { method: "DELETE" });
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      toast({ title: "Could not remove subject", description: data.error, tone: "error" });
      return;
    }
    toast({ title: "Subject removed", description: deleteSubject.name, tone: "success" });
    setDeleteSubject(null);
    router.refresh();
  }

  async function removeDeadline(deadline: DeadlineView) {
    const response = await fetch(`/api/deadlines?id=${encodeURIComponent(deadline.id)}`, { method: "DELETE" });
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      toast({ title: "Could not remove deadline", description: data.error, tone: "error" });
      return;
    }
    toast({ title: "Deadline removed", description: deadline.title, tone: "success" });
    router.refresh();
  }

  const tabs: Array<{ id: Tab; label: string; icon: typeof FolderOpen; count: number }> = [
    { id: "library", label: "Library", icon: FolderOpen, count: subjects.length },
    ...(isTeacher
      ? []
      : [{ id: "uploads" as const, label: "My uploads", icon: FileText, count: myUploads.length }]),
    { id: "people", label: "People", icon: Users, count: roster.filter((person) => person.role !== "admin").length },
    { id: "deadlines", label: "Deadlines", icon: CalendarDays, count: upcoming.length },
  ];

  const heroCopy = isTeacher
    ? "Assign class representatives, maintain the subject structure and publish material to every folder."
    : "Share notes and question banks with your class, keep deadlines visible and annotate privately.";

  return (
    <div className="space-y-5">
      {/* Hero --------------------------------------------------------- */}
      <div className="card">
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-slate-200 text-slate-500 dark:border-zinc-700 dark:text-zinc-400">
            {isTeacher ? <ShieldCheck className="h-4 w-4" /> : <UserCog className="h-4 w-4" />}
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="chip bg-slate-100 text-slate-600 ring-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700">
                {section?.code ?? "No section"}
              </span>
              <span className="chip bg-white text-slate-600 ring-slate-200 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-700">
                {isTeacher ? "Faculty console" : "Class representative"}
              </span>
              {section ? (
                <span className="chip bg-white text-slate-500 ring-slate-200 dark:bg-zinc-900 dark:text-zinc-400 dark:ring-zinc-700">
                  Semester {section.semester}
                </span>
              ) : null}
            </div>
            <h2 className="mt-2 text-[20px] font-semibold tracking-[-0.03em] text-slate-900 dark:text-white">
              {section?.name ?? "Section workspace"}
            </h2>
            <p className="mt-1 max-w-xl text-[12px] leading-relaxed text-slate-500 dark:text-zinc-400">
              {heroCopy}
            </p>
            {section ? (
              <p className="mt-1 text-[11px] text-slate-400 dark:text-zinc-500">
                {section.program} · {students.length} students · {classReps.length} CR
                {classReps.length === 1 ? "" : "s"} · {faculty.length} faculty
              </p>
            ) : null}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {isTeacher && section ? (
              <button type="button" className="btn btn-secondary btn-sm h-9" onClick={() => setSectionEditOpen(true)}>
                <Pencil className="h-3.5 w-3.5" />
                Edit section
              </button>
            ) : null}
            <button type="button" className="btn btn-primary btn-sm h-9" onClick={() => setDeadlineOpen(true)}>
              <CalendarPlus className="h-3.5 w-3.5" />
              Publish deadline
            </button>
          </div>
        </div>
      </div>

      {/* Stats -------------------------------------------------------- */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {[
          { label: "Students", value: students.length, icon: GraduationCap },
          { label: isTeacher ? "Class reps" : "My uploads", value: isTeacher ? classReps.length : myUploads.length, icon: isTeacher ? Users : FileText },
          { label: "Subjects", value: subjects.length, icon: FolderOpen },
          { label: "PDFs in class", value: uploadStats.total, icon: FileText },
        ].map((item) => (
          <div key={item.label} className="card flex items-center gap-3 px-4 py-3">
            <span className="flex h-8 w-8 items-center justify-center rounded border border-slate-200 text-slate-500 dark:border-zinc-700 dark:text-zinc-400">
              <item.icon className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[17px] font-semibold leading-none tabular-nums text-slate-900 dark:text-white">
                {item.value}
              </p>
              <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.08em] text-slate-400 dark:text-zinc-500">
                {item.label}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs --------------------------------------------------------- */}
      <div className="no-scrollbar flex w-full gap-1 overflow-x-auto rounded-lg border border-slate-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900/40 sm:w-fit">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={cn(
              "flex shrink-0 items-center justify-center gap-2 rounded px-3.5 py-2 text-[12px] font-medium transition",
              tab === item.id
                ? "bg-slate-100 text-slate-900 dark:bg-zinc-800 dark:text-white"
                : "text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200",
            )}
          >
            <item.icon className="h-3.5 w-3.5" />
            {item.label}
            <span className="rounded bg-white px-1 text-[10px] tabular-nums text-slate-400 ring-1 ring-slate-200 dark:bg-zinc-900 dark:text-zinc-500 dark:ring-zinc-700">
              {item.count}
            </span>
          </button>
        ))}
      </div>

      {/* Library ------------------------------------------------------ */}
      {tab === "library" ? (
        <div className="animate-fade-in space-y-4">
          {isTeacher ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn btn-secondary btn-sm h-8"
                onClick={() => setSubjectCreateOpen(true)}
              >
                <Plus className="h-3.5 w-3.5" />
                Add subject
              </button>
              <span className="text-[10.5px] text-slate-400 dark:text-zinc-500">
                Subject folders belong to the section, not an individual teacher.
              </span>
            </div>
          ) : null}

          <div className="grid gap-2.5 sm:grid-cols-2">
            {subjects.map((subject) => {
              const palette = getSubjectPalette(subject.color);
              return (
                <div key={subject.id} className="card card-hover">
                  <div className="p-4">
                    <div className="flex items-start gap-3">
                      <span
                        className="mt-1 h-8 w-1 shrink-0 rounded-full"
                        style={{ background: palette.from }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                          {subject.code}
                        </p>
                        <h3 className="truncate text-[13px] font-semibold text-slate-900 dark:text-zinc-100">
                          {subject.name}
                        </h3>
                      </div>
                      <span className="chip bg-slate-100 text-slate-500 ring-slate-200 dark:bg-zinc-800 dark:text-zinc-400 dark:ring-zinc-700">
                        {subject.documentCount} files
                      </span>
                      {isTeacher ? (
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            className="icon-btn h-6 w-6"
                            onClick={() =>
                              setSubjectEdit({
                                id: subject.id,
                                name: subject.name,
                                code: subject.code,
                                color: subject.color,
                                sectionId: subject.sectionId,
                              })
                            }
                            aria-label={`Edit ${subject.name}`}
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            className="icon-btn h-6 w-6 text-slate-300 hover:bg-rose-50 hover:text-rose-500 dark:text-zinc-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                            onClick={() => setDeleteSubject(subject)}
                            aria-label={`Remove ${subject.name}`}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ) : null}
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-1.5">
                      {(["assignments", "notes", "question-banks"] as const).map((category) => (
                        <div
                          key={category}
                          className="rounded border border-slate-100 bg-slate-50/70 px-2 py-1.5 dark:border-zinc-800 dark:bg-zinc-900/40"
                        >
                          <p className="truncate text-[9px] font-medium uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                            {category === "question-banks" ? "Q-Banks" : CATEGORY_META[category].label}
                          </p>
                          <p className="text-[12px] font-semibold tabular-nums text-slate-800 dark:text-zinc-200">
                            {subject.counts[category]}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <Link href={`/subjects/${subject.id}`} className="btn btn-secondary btn-sm h-8 flex-1">
                        Open folder
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm h-8 flex-1"
                        onClick={() => setUploadSubject(subject)}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Upload
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {subjects.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={FolderOpen}
                title="No subjects in this section yet"
                description={
                  isTeacher
                    ? "Add the first subject to open its three document folders."
                    : "Ask faculty to create subjects, then upload the first PDF."
                }
                action={
                  isTeacher ? (
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => setSubjectCreateOpen(true)}>
                      <Plus className="h-3.5 w-3.5" />
                      Add subject
                    </button>
                  ) : undefined
                }
              />
            </div>
          ) : null}

          <DocumentList
            title="Recent uploads"
            description={`Everything shared with ${section?.code ?? "this section"} in the last few weeks.`}
            documents={filteredDocs.slice(0, 12)}
            query={docQuery}
            onQuery={setDocQuery}
            onDelete={setDeleteDoc}
            canDelete={canDeleteDoc}
            emptyHint={docQuery ? "No files match that search." : "Nothing has been uploaded yet."}
            onUpload={() => setUploadSubject(subjects[0] ?? null)}
          />
        </div>
      ) : null}

      {/* My uploads --------------------------------------------------- */}
      {tab === "uploads" ? (
        <div className="animate-fade-in space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div>
              <h3 className="text-[13px] font-semibold text-slate-900 dark:text-zinc-100">Your uploads</h3>
              <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                Class representatives can remove the files they shared.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm ml-auto h-9"
              onClick={() => setUploadSubject(subjects[0] ?? null)}
              disabled={!subjects.length}
            >
              <Plus className="h-3.5 w-3.5" />
              Upload PDF
            </button>
          </div>

          <DocumentList
            title=""
            documents={myUploads}
            query=""
            onDelete={setDeleteDoc}
            canDelete={canDeleteDoc}
            emptyHint="You have not uploaded anything yet. Pick a subject and share the first file."
            showHeader={false}
          />
        </div>
      ) : null}

      {/* People ------------------------------------------------------- */}
      {tab === "people" ? (
        <div className="animate-fade-in space-y-3">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
            <div className="relative flex-1 lg:max-w-[280px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
              <input
                className="input h-9 pl-9 text-[12.5px]"
                placeholder="Search people…"
                value={peopleQuery}
                onChange={(event) => setPeopleQuery(event.target.value)}
                aria-label="Search people"
              />
            </div>
            <select
              className="input h-9 text-[12.5px] lg:w-[150px]"
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value as "all" | Role)}
              aria-label="Filter by role"
            >
              <option value="all">All roles</option>
              {(["teacher", "cr", "student"] as Role[]).map((role) => (
                <option key={role} value={role}>
                  {ROLE_META[role].label}
                </option>
              ))}
            </select>

            {isTeacher ? (
              <p className="text-[10.5px] text-slate-400 dark:text-zinc-500 lg:ml-auto">
                Assign or remove class representatives. Accounts and credentials are managed by the academic office.
              </p>
            ) : (
              <span className="text-[11px] text-slate-400 dark:text-zinc-500 lg:ml-auto">
                Read-only roster · ask faculty to make changes
              </span>
            )}
          </div>

          <div className="card overflow-hidden">
            {filteredPeople.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-[9.5px] uppercase tracking-[0.09em] text-slate-400 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-500">
                      <th className="px-4 py-2 font-semibold">Person</th>
                      <th className="px-4 py-2 font-semibold">Role</th>
                      <th className="px-4 py-2 font-semibold">Username</th>
                      <th className="px-4 py-2 font-semibold">Joined</th>
                      <th className="px-4 py-2 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
                    {filteredPeople.map((person) => {
                      const isSelf = person.id === viewer.id;
                      const manageable =
                        isTeacher && !isSelf && (person.role === "student" || person.role === "cr");
                      return (
                        <tr key={person.id} className="transition hover:bg-slate-50/70 dark:hover:bg-zinc-900/30">
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2.5">
                              <Avatar name={person.name} size="sm" />
                              <div className="min-w-0">
                                <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-slate-800 dark:text-zinc-200">
                                  {person.name}
                                  {isSelf ? (
                                    <span className="rounded bg-slate-100 px-1 py-0.5 text-[8.5px] font-semibold uppercase tracking-wider text-slate-500 dark:bg-zinc-800 dark:text-zinc-400">
                                      You
                                    </span>
                                  ) : null}
                                </p>
                                <p className="truncate text-[10px] text-slate-400 dark:text-zinc-500">
                                  {person.title ?? person.email}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-2.5">
                            <RoleBadge role={person.role} full />
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[10.5px] text-slate-400 dark:text-zinc-500">
                            @{person.username}
                          </td>
                          <td className="px-4 py-2.5 text-[11px] text-slate-400 dark:text-zinc-500">
                            {formatDate(person.createdAt, { year: "numeric" })}
                          </td>
                          <td className="px-4 py-2.5">
                            {manageable ? (
                              person.role === "student" ? (
                                <div className="flex justify-end">
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-sm h-7"
                                    onClick={() => void changeRole(person, "cr")}
                                    disabled={roleBusy === person.id}
                                  >
                                    <UserCheck className="h-3 w-3" />
                                    {roleBusy === person.id ? "Saving…" : "Make CR"}
                                  </button>
                                </div>
                              ) : (
                                <div className="flex justify-end">
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-sm h-7"
                                    onClick={() => void changeRole(person, "student")}
                                    disabled={roleBusy === person.id}
                                  >
                                    <UserMinus className="h-3 w-3" />
                                    {roleBusy === person.id ? "Saving…" : "Remove CR"}
                                  </button>
                                </div>
                              )
                            ) : (
                              <p className="text-right text-[10.5px] text-slate-300 dark:text-zinc-600">
                                {isSelf ? "This is you" : "—"}
                              </p>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                icon={Users}
                title="No people match those filters"
                description="Try a different search or role."
                action={
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setPeopleQuery("");
                      setRoleFilter("all");
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                    Clear filters
                  </button>
                }
              />
            )}
          </div>

          <p className="flex items-center gap-1.5 text-[10.5px] text-slate-400 dark:text-zinc-500">
            <Lock className="h-3 w-3" />
            {isTeacher
              ? "Passwords and accounts are provisioned by administrators. Faculty can only assign CRs."
              : "Only faculty can assign class representatives. Credentials are handled by the academic office."}
          </p>
        </div>
      ) : null}

      {/* Deadlines ---------------------------------------------------- */}
      {tab === "deadlines" ? (
        <div className="animate-fade-in space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div>
              <h3 className="text-[13px] font-semibold text-slate-900 dark:text-zinc-100">Class deadlines</h3>
              <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                Mandatory for every student in {section?.code ?? "the section"} — they cannot remove them.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm ml-auto h-9"
              onClick={() => setDeadlineOpen(true)}
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              Publish deadline
            </button>
          </div>

          <div className="card overflow-hidden">
            <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-2.5 dark:border-zinc-800">
              <ClockIcon />
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500 dark:text-zinc-400">
                Upcoming
              </p>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-slate-500 dark:bg-zinc-800 dark:text-zinc-400">
                {upcoming.length}
              </span>
            </div>

            {upcoming.length ? (
              <div className="divide-y divide-slate-100 dark:divide-zinc-800/70">
                {upcoming.map((deadline) => {
                  const countdown = deadlineCountdown(deadline.dueAt);
                  const due = new Date(deadline.dueAt);
                  return (
                    <div key={deadline.id} className="group flex items-start gap-3 px-4 py-3">
                      <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded border border-slate-200 bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900">
                        <span className="text-[8px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                          {due.toLocaleDateString("en-US", { month: "short" })}
                        </span>
                        <span className="text-[13px] font-semibold leading-none tabular-nums text-slate-800 dark:text-zinc-200">
                          {due.getDate()}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-medium text-slate-800 dark:text-zinc-200">
                          {deadline.title}
                        </p>
                        <p className="mt-0.5 truncate text-[10.5px] text-slate-400 dark:text-zinc-500">
                          {deadline.subjectCode ? `${deadline.subjectCode} · ` : "General · "}
                          {due.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} · by{" "}
                          {deadline.creatorName}
                        </p>
                        {deadline.description ? (
                          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-400 dark:text-zinc-500">
                            {deadline.description}
                          </p>
                        ) : null}
                      </div>
                      <span
                        className={cn(
                          "chip shrink-0",
                          countdown.urgent
                            ? "bg-rose-50 text-rose-600 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/20"
                            : "bg-slate-50 text-slate-500 ring-slate-200 dark:bg-zinc-800/50 dark:text-zinc-400 dark:ring-zinc-700",
                        )}
                      >
                        {countdown.label}
                      </span>
                      {canDeleteDeadline(deadline) ? (
                        <button
                          type="button"
                          onClick={() => void removeDeadline(deadline)}
                          className="icon-btn h-7 w-7 text-slate-300 hover:bg-rose-50 hover:text-rose-500 dark:text-zinc-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100"
                          aria-label={`Remove ${deadline.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon={CalendarDays}
                title="No upcoming deadlines"
                description="Publish one so students see it in their calendar and notifications."
                className="py-10"
              />
            )}
          </div>

          {past.length ? (
            <div className="card overflow-hidden">
              <div className="border-b border-slate-200 px-4 py-2.5 dark:border-zinc-800">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-400 dark:text-zinc-500">
                  Recently past
                </p>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-zinc-800/70">
                {past.map((deadline) => (
                  <div key={deadline.id} className="flex items-center gap-3 px-4 py-2.5">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300 dark:bg-zinc-600" />
                    <p className="min-w-0 flex-1 truncate text-[12px] text-slate-500 dark:text-zinc-400">
                      {deadline.title}
                    </p>
                    <span className="shrink-0 text-[10.5px] text-slate-400 dark:text-zinc-500">
                      {formatDate(deadline.dueAt, { year: "numeric" })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white px-4 py-3 text-[11px] leading-relaxed text-slate-500 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-400">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-zinc-500" />
            <span>
              Student calendars also hold private personal tasks. Deadlines published here appear for everyone in the
              section and cannot be deleted by students.
            </span>
          </div>
        </div>
      ) : null}

      {/* Dialogs ------------------------------------------------------ */}
      {isTeacher && section ? (
        <SectionDialog
          open={sectionEditOpen}
          onClose={() => setSectionEditOpen(false)}
          section={{
            id: section.id,
            name: section.name,
            code: section.code,
            program: section.program,
            semester: section.semester,
          }}
        />
      ) : null}
      {isTeacher ? (
        <>
          <SubjectDialog
            open={subjectCreateOpen}
            onClose={() => setSubjectCreateOpen(false)}
            sections={sections}
            fixedSectionId={section?.id ?? null}
          />
          <SubjectDialog
            open={Boolean(subjectEdit)}
            onClose={() => setSubjectEdit(null)}
            sections={sections}
            subject={subjectEdit}
          />
        </>
      ) : null}
      <DeadlineDialog
        open={deadlineOpen}
        onClose={() => setDeadlineOpen(false)}
        subjects={subjects.map(({ id, name, code, sectionId }) => ({ id, name, code, sectionId }))}
        defaultSectionId={viewer.sectionId}
      />
      {uploadSubject ? (
        <UploadDialog
          open={Boolean(uploadSubject)}
          onClose={() => setUploadSubject(null)}
          subjectId={uploadSubject.id}
          subjectName={uploadSubject.name}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteDoc)}
        onClose={() => setDeleteDoc(null)}
        onConfirm={removeDocument}
        title="Remove this document?"
        description={`“${deleteDoc?.title ?? ""}” and its annotations will be permanently deleted for everyone in the section.`}
        confirmLabel="Remove document"
      />
      <ConfirmDialog
        open={Boolean(deleteSubject)}
        onClose={() => setDeleteSubject(null)}
        onConfirm={removeSubject}
        title="Remove this subject?"
        description={`${deleteSubject?.name ?? "This subject"} and its folders will be removed. Subjects with documents cannot be deleted.`}
        confirmLabel="Remove subject"
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Document list                                                       */
/* ------------------------------------------------------------------ */

function DocumentList({
  title,
  description,
  documents,
  query,
  onQuery,
  onDelete,
  canDelete,
  emptyHint,
  onUpload,
  showHeader = true,
}: {
  title: string;
  description?: string;
  documents: DocumentView[];
  query: string;
  onQuery?: (value: string) => void;
  onDelete: (doc: DocumentView) => void;
  canDelete: (doc: DocumentView) => boolean;
  emptyHint: string;
  onUpload?: () => void;
  showHeader?: boolean;
}) {
  return (
    <div className="card overflow-hidden">
      {showHeader ? (
        <div className="flex flex-col gap-2 border-b border-slate-200 px-4 py-3 dark:border-zinc-800 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <h3 className="text-[12.5px] font-semibold text-slate-900 dark:text-zinc-100">{title}</h3>
            {description ? (
              <p className="truncate text-[10.5px] text-slate-400 dark:text-zinc-500">{description}</p>
            ) : null}
          </div>
          <div className="flex items-center gap-2 sm:ml-auto">
            {onQuery ? (
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                <input
                  className="input h-8 w-[190px] pl-8 text-[11.5px]"
                  placeholder="Search files…"
                  value={query}
                  onChange={(event) => onQuery(event.target.value)}
                  aria-label="Search files"
                />
              </div>
            ) : null}
            {onUpload ? (
              <button type="button" className="btn btn-secondary btn-sm h-8" onClick={onUpload}>
                <Plus className="h-3 w-3" />
                Upload
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {documents.length ? (
        <div className="divide-y divide-slate-100 dark:divide-zinc-800/70">
          {documents.map((doc) => {
            const meta = CATEGORY_META[doc.category];
            return (
              <div
                key={doc.id}
                className="group flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-slate-50/70 dark:hover:bg-zinc-900/30"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-slate-200 text-slate-500 dark:border-zinc-700 dark:text-zinc-400">
                  <meta.icon className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/viewer/${doc.id}`}
                    className="block truncate text-[12.5px] font-medium text-slate-800 transition hover:text-slate-950 dark:text-zinc-200 dark:hover:text-white"
                    title={doc.title}
                  >
                    {doc.title}
                  </Link>
                  <p className="mt-0.5 truncate text-[10px] text-slate-400 dark:text-zinc-500">
                    {doc.subjectCode} · {meta.label} · {formatBytes(doc.size)} · {relativeTime(doc.createdAt)}
                  </p>
                </div>
                <div className="hidden items-center gap-2 sm:flex">
                  <Avatar name={doc.uploaderName} size="xs" />
                  <div className="min-w-0">
                    <p className="max-w-[120px] truncate text-[10.5px] font-medium text-slate-600 dark:text-zinc-300">
                      {doc.uploaderName}
                    </p>
                    <RoleBadge role={doc.uploaderRole} />
                  </div>
                </div>
                <span className="hidden items-center gap-1 text-[10.5px] tabular-nums text-slate-400 dark:text-zinc-500 lg:flex">
                  <Eye className="h-3 w-3" />
                  {formatNumber(doc.views)}
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  <a
                    href={`/api/documents/${doc.id}/file?mode=download`}
                    className="icon-btn h-7 w-7"
                    aria-label={`Download ${doc.title}`}
                    title="Download"
                    download
                  >
                    <Download className="h-3.5 w-3.5" />
                  </a>
                  <Link
                    href={`/viewer/${doc.id}`}
                    className="icon-btn h-7 w-7"
                    aria-label={`Open ${doc.title}`}
                    title="Open in viewer"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                  {canDelete(doc) ? (
                    <button
                      type="button"
                      onClick={() => onDelete(doc)}
                      className="icon-btn h-7 w-7 text-slate-300 hover:bg-rose-50 hover:text-rose-500 dark:text-zinc-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100"
                      aria-label={`Remove ${doc.title}`}
                      title="Remove document"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={FileText}
          title={emptyHint}
          description="Upload a PDF to get started — students can view, download and annotate it."
          className="py-10"
          action={
            onUpload ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={onUpload}>
                <Plus className="h-3.5 w-3.5" />
                Upload a PDF
              </button>
            ) : undefined
          }
        />
      )}
    </div>
  );
}

function ClockIcon() {
  return (
    <span className="flex h-6 w-6 items-center justify-center rounded border border-slate-200 text-slate-500 dark:border-zinc-700 dark:text-zinc-400">
      <CalendarDays className="h-3 w-3" />
    </span>
  );
}
