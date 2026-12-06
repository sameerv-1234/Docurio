"use client";

import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  GraduationCap,
  History,
  KeyRound,
  Layers,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { PublicUser } from "@/lib/auth";
import type { SubjectCard as SubjectCardData } from "@/lib/data";
import type { AuditEntry, Role } from "@/lib/types";
import { auditLabel } from "@/lib/audit-labels";
import { ROLE_META, getSubjectPalette } from "@/lib/constants";
import { Avatar } from "@/components/ui/avatar";
import { RoleBadge } from "@/components/ui/badges";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { UserDialog } from "@/components/admin/user-dialog";
import { PasswordDialog } from "@/components/admin/password-dialog";
import { SectionDialog, type SectionDraft } from "@/components/admin/section-dialog";
import { SubjectDialog, type SubjectDraft } from "@/components/admin/subject-dialog";
import { cn, formatDate, formatDateTime } from "@/lib/utils";

interface SectionRow {
  id: string;
  name: string;
  code: string;
  program: string;
  semester: number;
  studentCount: number;
  teacherNames: string[];
}

interface AdminPanelProps {
  users: PublicUser[];
  sections: SectionRow[];
  subjects: SubjectCardData[];
  audit: AuditEntry[];
  currentUserId: string;
}

type Tab = "people" | "library" | "audit";

export function AdminPanel({ users, sections, subjects, audit, currentUserId }: AdminPanelProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [tab, setTab] = useState<Tab>("people");
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | Role>("all");
  const [sectionFilter, setSectionFilter] = useState("all");
  const [userOpen, setUserOpen] = useState(false);
  const [passwordUser, setPasswordUser] = useState<PublicUser | null>(null);
  const [deleteUser, setDeleteUser] = useState<PublicUser | null>(null);
  const [sectionCreateOpen, setSectionCreateOpen] = useState(false);
  const [sectionEdit, setSectionEdit] = useState<SectionDraft | null>(null);
  const [subjectCreate, setSubjectCreate] = useState<string | null>(null);
  const [subjectEdit, setSubjectEdit] = useState<SubjectDraft | null>(null);
  const [deleteSection, setDeleteSection] = useState<SectionRow | null>(null);
  const [deleteSubject, setDeleteSubject] = useState<SubjectCardData | null>(null);
  const [auditQuery, setAuditQuery] = useState("");
  const [auditTarget, setAuditTarget] = useState("all");

  const sectionMap = useMemo(() => new Map(sections.map((section) => [section.id, section])), [sections]);

  const roleCounts = useMemo(() => {
    const counts: Record<Role, number> = { admin: 0, teacher: 0, cr: 0, student: 0 };
    for (const person of users) counts[person.role] += 1;
    return counts;
  }, [users]);

  const filteredUsers = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return users.filter((person) => {
      const matchesQuery =
        !needle ||
        person.name.toLowerCase().includes(needle) ||
        person.username.toLowerCase().includes(needle) ||
        person.email.toLowerCase().includes(needle);
      const matchesRole = roleFilter === "all" || person.role === roleFilter;
      const matchesSection = sectionFilter === "all" || person.sectionId === sectionFilter;
      return matchesQuery && matchesRole && matchesSection;
    });
  }, [users, query, roleFilter, sectionFilter]);

  const subjectsBySection = useMemo(() => {
    const map = new Map<string, SubjectCardData[]>();
    for (const subject of subjects) {
      const list = map.get(subject.sectionId) ?? [];
      list.push(subject);
      map.set(subject.sectionId, list);
    }
    return map;
  }, [subjects]);

  const auditTargets = useMemo(() => {
    const set = new Set(audit.map((entry) => entry.targetType));
    return Array.from(set).sort();
  }, [audit]);

  const filteredAudit = useMemo(() => {
    const needle = auditQuery.trim().toLowerCase();
    return audit.filter((entry) => {
      const matchesTarget = auditTarget === "all" || entry.targetType === auditTarget;
      const matchesQuery =
        !needle ||
        entry.actorName.toLowerCase().includes(needle) ||
        entry.targetLabel.toLowerCase().includes(needle) ||
        entry.summary.toLowerCase().includes(needle) ||
        auditLabel(entry.action).toLowerCase().includes(needle);
      return matchesTarget && matchesQuery;
    });
  }, [audit, auditQuery, auditTarget]);

  async function handleDeleteUser() {
    if (!deleteUser) return;
    const response = await fetch(`/api/users?id=${encodeURIComponent(deleteUser.id)}`, { method: "DELETE" });
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      toast({ title: "Could not remove account", description: data.error, tone: "error" });
      return;
    }
    toast({ title: "Account removed", description: deleteUser.name, tone: "success" });
    setDeleteUser(null);
    router.refresh();
  }

  async function handleDeleteSection() {
    if (!deleteSection) return;
    const response = await fetch(`/api/sections?id=${encodeURIComponent(deleteSection.id)}`, { method: "DELETE" });
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      toast({ title: "Could not remove section", description: data.error, tone: "error" });
      return;
    }
    toast({ title: "Section removed", tone: "success" });
    setDeleteSection(null);
    router.refresh();
  }

  async function handleDeleteSubject() {
    if (!deleteSubject) return;
    const response = await fetch(`/api/subjects?id=${encodeURIComponent(deleteSubject.id)}`, { method: "DELETE" });
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      toast({ title: "Could not remove subject", description: data.error, tone: "error" });
      return;
    }
    toast({ title: "Subject removed", tone: "success" });
    setDeleteSubject(null);
    router.refresh();
  }

  return (
    <div className="space-y-5">
      {/* Summary */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {[
          { label: "Faculty", value: roleCounts.teacher, icon: GraduationCap },
          { label: "Class reps", value: roleCounts.cr, icon: Users },
          { label: "Students", value: roleCounts.student, icon: GraduationCap },
          { label: "Subjects", value: subjects.length, icon: BookOpen },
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

      {/* Tabs */}
      <div className="no-scrollbar flex w-full gap-1 overflow-x-auto rounded-lg border border-slate-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900/40 sm:w-fit">
        {[
          { id: "people" as const, label: "People", icon: ShieldCheck, count: users.length },
          { id: "library" as const, label: "Sections & subjects", icon: Layers, count: sections.length },
          { id: "audit" as const, label: "Audit history", icon: History, count: audit.length },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={cn(
              "flex shrink-0 items-center justify-center gap-2 rounded px-3.5 py-2 text-[12px] font-medium transition sm:flex-none",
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

      {tab === "people" ? (
        <div className="animate-fade-in space-y-3">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
            <div className="relative flex-1 lg:max-w-[280px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
              <input
                className="input h-9 pl-9 text-[12.5px]"
                placeholder="Search people…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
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
              {(Object.keys(ROLE_META) as Role[]).map((role) => (
                <option key={role} value={role}>
                  {ROLE_META[role].label}
                </option>
              ))}
            </select>
            <select
              className="input h-9 text-[12.5px] lg:w-[170px]"
              value={sectionFilter}
              onChange={(event) => setSectionFilter(event.target.value)}
              aria-label="Filter by section"
            >
              <option value="all">All sections</option>
              {sections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.code}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-2 lg:ml-auto">
              <span className="hidden text-[11px] text-slate-400 dark:text-zinc-500 sm:inline">
                {filteredUsers.length} of {users.length}
              </span>
              <button type="button" className="btn btn-primary btn-sm h-9" onClick={() => setUserOpen(true)}>
                <UserPlus className="h-3.5 w-3.5" />
                New account
              </button>
            </div>
          </div>

          <div className="card overflow-hidden">
            {filteredUsers.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-[9.5px] uppercase tracking-[0.09em] text-slate-400 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-500">
                      <th className="px-4 py-2 font-semibold">Person</th>
                      <th className="px-4 py-2 font-semibold">Role</th>
                      <th className="px-4 py-2 font-semibold">Section</th>
                      <th className="px-4 py-2 font-semibold">Joined</th>
                      <th className="px-4 py-2 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
                    {filteredUsers.map((person) => {
                      const section = person.sectionId ? sectionMap.get(person.sectionId) : null;
                      const isSelf = person.id === currentUserId;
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
                                <p className="truncate font-mono text-[10px] text-slate-400 dark:text-zinc-500">
                                  @{person.username}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-2.5">
                            <RoleBadge role={person.role} full />
                          </td>
                          <td className="px-4 py-2.5">
                            {section ? (
                              <span className="text-[11.5px] text-slate-600 dark:text-zinc-300">{section.code}</span>
                            ) : (
                              <span className="text-[11px] text-slate-400 dark:text-zinc-500">All sections</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-[11px] text-slate-400 dark:text-zinc-500">
                            {formatDate(person.createdAt, { year: "numeric" })}
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center justify-end gap-0.5">
                              <button
                                type="button"
                                className="icon-btn h-7 w-7"
                                onClick={() => setPasswordUser(person)}
                                title="Reset password"
                                aria-label={`Reset password for ${person.name}`}
                              >
                                <KeyRound className="h-3.5 w-3.5" />
                              </button>
                              {!isSelf ? (
                                <button
                                  type="button"
                                  className="icon-btn h-7 w-7 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                                  onClick={() => setDeleteUser(person)}
                                  title="Remove account"
                                  aria-label={`Remove ${person.name}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              ) : null}
                            </div>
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
                description="Try a different search, role or section."
                action={
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setQuery("");
                      setRoleFilter("all");
                      setSectionFilter("all");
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
            <CheckCircle2 className="h-3 w-3 text-emerald-500" />
            Credentials are provisioned here only. Faculty cannot view or reset student passwords.
          </p>
        </div>
      ) : null}

      {tab === "library" ? (
        <div className="animate-fade-in space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn btn-secondary btn-sm h-9"
              onClick={() => setSectionCreateOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              New section
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm h-9"
              onClick={() => setSubjectCreate(sections[0]?.id ?? null)}
              disabled={!sections.length}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Add subject
            </button>
            <span className="ml-auto text-[11px] text-slate-400 dark:text-zinc-500">
              {sections.length} sections · {subjects.length} subjects
            </span>
          </div>

          {sections.length ? (
            <div className="space-y-3">
              {sections.map((section) => {
                const sectionSubjects = subjectsBySection.get(section.id) ?? [];
                return (
                  <div key={section.id} className="card overflow-hidden">
                    <div className="flex flex-wrap items-start gap-3 border-b border-slate-200 px-4 py-3 dark:border-zinc-800">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-slate-200 text-slate-500 dark:border-zinc-700 dark:text-zinc-400">
                        <GraduationCap className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2">
                          <span className="rounded border border-slate-200 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:border-zinc-700 dark:text-zinc-400">
                            {section.code}
                          </span>
                          <span className="text-[13px] font-semibold text-slate-900 dark:text-zinc-100">
                            {section.name}
                          </span>
                        </p>
                        <p className="mt-1 text-[10.5px] text-slate-400 dark:text-zinc-500">
                          {section.program} · Semester {section.semester} · {section.studentCount} students ·{" "}
                          {section.teacherNames.length ? section.teacherNames.join(", ") : "No faculty assigned"}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSectionEdit(section)}
                          className="btn btn-secondary btn-sm h-7"
                        >
                          <Pencil className="h-3 w-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setSubjectCreate(section.id)}
                          className="btn btn-secondary btn-sm h-7"
                        >
                          <Plus className="h-3 w-3" />
                          Subject
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteSection(section)}
                          className="icon-btn h-7 w-7 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                          aria-label={`Remove ${section.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {sectionSubjects.length ? (
                      <div className="grid gap-px bg-slate-100 dark:bg-zinc-800/70 sm:grid-cols-2">
                        {sectionSubjects.map((subject) => {
                          const palette = getSubjectPalette(subject.color);
                          return (
                            <div
                              key={subject.id}
                              className="group flex items-center gap-2.5 bg-white px-4 py-2.5 dark:bg-zinc-950"
                            >
                              <span
                                className="h-5 w-1 shrink-0 rounded-full"
                                style={{ background: palette.from }}
                              />
                              <div className="min-w-0 flex-1">
                                <Link
                                  href={`/subjects/${subject.id}`}
                                  className="block truncate text-[12px] font-medium text-slate-800 hover:text-slate-950 dark:text-zinc-200 dark:hover:text-white"
                                >
                                  {subject.name}
                                </Link>
                                <p className="text-[10px] text-slate-400 dark:text-zinc-500">
                                  {subject.code} · {subject.documentCount} documents
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setSubjectEdit(subject)}
                                className="icon-btn h-6 w-6 text-slate-300 hover:text-slate-700 dark:text-zinc-600 dark:hover:text-zinc-200"
                                aria-label={`Edit ${subject.name}`}
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <Link
                                href={`/subjects/${subject.id}`}
                                className="icon-btn h-6 w-6 opacity-0 transition group-hover:opacity-100"
                                aria-label={`Open ${subject.name}`}
                              >
                                <ChevronRight className="h-3 w-3" />
                              </Link>
                              <button
                                type="button"
                                onClick={() => setDeleteSubject(subject)}
                                className="icon-btn h-6 w-6 text-slate-300 hover:bg-rose-50 hover:text-rose-500 dark:text-zinc-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                                aria-label={`Remove ${subject.name}`}
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3 px-4 py-4">
                        <p className="text-[11.5px] text-slate-400 dark:text-zinc-500">
                          No subjects in this section yet.
                        </p>
                        <button
                          type="button"
                          onClick={() => setSubjectCreate(section.id)}
                          className="text-[11px] font-medium text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
                        >
                          Add the first subject
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="card">
              <EmptyState
                icon={Layers}
                title="No sections yet"
                description="Create a section first, then add subjects and assign faculty."
                action={
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setSectionCreateOpen(true)}>
                    <Plus className="h-3.5 w-3.5" />
                    Create a section
                  </button>
                }
              />
            </div>
          )}

          <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white px-4 py-3 text-[11px] leading-relaxed text-slate-500 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-400">
            <ClipboardList className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-zinc-500" />
            <span>
              Sections can only be removed once their accounts and subjects have been reassigned or deleted. Subject
              deletion is blocked while documents remain. Every change is recorded in the audit history.
            </span>
          </div>
        </div>
      ) : null}

      {tab === "audit" ? (
        <div className="animate-fade-in space-y-3">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:max-w-[320px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
              <input
                className="input h-9 pl-9 text-[12.5px]"
                placeholder="Search actor, target or action…"
                value={auditQuery}
                onChange={(event) => setAuditQuery(event.target.value)}
                aria-label="Search audit history"
              />
            </div>
            <select
              className="input h-9 text-[12.5px] sm:w-[170px]"
              value={auditTarget}
              onChange={(event) => setAuditTarget(event.target.value)}
              aria-label="Filter by target type"
            >
              <option value="all">All targets</option>
              {auditTargets.map((target) => (
                <option key={target} value={target}>
                  {target}
                </option>
              ))}
            </select>
            <span className="text-[11px] text-slate-400 dark:text-zinc-500 sm:ml-auto">
              {filteredAudit.length} of {audit.length} entries
            </span>
          </div>

          <div className="card overflow-hidden">
            {filteredAudit.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-[9.5px] uppercase tracking-[0.09em] text-slate-400 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-500">
                      <th className="px-4 py-2 font-semibold">When</th>
                      <th className="px-4 py-2 font-semibold">Action</th>
                      <th className="px-4 py-2 font-semibold">Actor</th>
                      <th className="px-4 py-2 font-semibold">Target</th>
                      <th className="px-4 py-2 font-semibold">Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
                    {filteredAudit.map((entry) => (
                      <tr key={entry.id} className="align-top transition hover:bg-slate-50/70 dark:hover:bg-zinc-900/30">
                        <td className="whitespace-nowrap px-4 py-2.5 text-[10.5px] text-slate-400 dark:text-zinc-500">
                          {formatDateTime(entry.createdAt)}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="inline-flex items-center gap-1 rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:border-zinc-700 dark:text-zinc-300">
                            {auditLabel(entry.action)}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <Avatar name={entry.actorName} size="xs" />
                            <div className="min-w-0">
                              <p className="truncate text-[11.5px] font-medium text-slate-700 dark:text-zinc-300">
                                {entry.actorName}
                              </p>
                              <p className="text-[9.5px] uppercase tracking-[0.08em] text-slate-400 dark:text-zinc-500">
                                {ROLE_META[entry.actorRole]?.short ?? entry.actorRole}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <p className="max-w-[200px] truncate text-[11.5px] text-slate-700 dark:text-zinc-300">
                            {entry.targetLabel}
                          </p>
                          <p className="text-[9.5px] uppercase tracking-[0.08em] text-slate-400 dark:text-zinc-500">
                            {entry.targetType}
                          </p>
                        </td>
                        <td className="px-4 py-2.5 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">
                          {entry.summary}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                icon={History}
                title={audit.length ? "No entries match those filters" : "No audit history yet"}
                description={
                  audit.length
                    ? "Try a different search term or target type."
                    : "Account, section, subject, credential, document, deadline and quiz changes will appear here."
                }
                action={
                  audit.length ? (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setAuditQuery("");
                        setAuditTarget("all");
                      }}
                    >
                      <X className="h-3.5 w-3.5" />
                      Clear filters
                    </button>
                  ) : undefined
                }
              />
            )}
          </div>

          <p className="flex items-center gap-1.5 text-[10.5px] text-slate-400 dark:text-zinc-500">
            <History className="h-3 w-3" />
            Append-only record. Visible to administrators only.
          </p>
        </div>
      ) : null}

      <UserDialog
        open={userOpen}
        onClose={() => setUserOpen(false)}
        sections={sections}
        roleOptions={["teacher", "cr", "student"]}
        defaultRole="teacher"
        title="Create an account"
        description="Create faculty, class representative or student accounts and assign them to a section."
      />
      <PasswordDialog
        open={Boolean(passwordUser)}
        onClose={() => setPasswordUser(null)}
        user={passwordUser}
      />
      <SectionDialog open={sectionCreateOpen} onClose={() => setSectionCreateOpen(false)} />
      <SectionDialog open={Boolean(sectionEdit)} onClose={() => setSectionEdit(null)} section={sectionEdit} />
      <SubjectDialog
        open={subjectCreate !== null}
        onClose={() => setSubjectCreate(null)}
        sections={sections}
        fixedSectionId={subjectCreate}
      />
      <SubjectDialog
        open={Boolean(subjectEdit)}
        onClose={() => setSubjectEdit(null)}
        sections={sections}
        subject={subjectEdit}
      />

      <ConfirmDialog
        open={Boolean(deleteUser)}
        onClose={() => setDeleteUser(null)}
        onConfirm={handleDeleteUser}
        title="Remove this account?"
        description={`${deleteUser?.name ?? "This user"} will lose access immediately. Their uploaded files remain in the library.`}
        confirmLabel="Remove account"
      />
      <ConfirmDialog
        open={Boolean(deleteSection)}
        onClose={() => setDeleteSection(null)}
        onConfirm={handleDeleteSection}
        title="Remove this section?"
        description={`${deleteSection?.code ?? "The section"} can only be deleted when it has no people or subjects.`}
        confirmLabel="Remove section"
      />
      <ConfirmDialog
        open={Boolean(deleteSubject)}
        onClose={() => setDeleteSubject(null)}
        onConfirm={handleDeleteSubject}
        title="Remove this subject?"
        description={`${deleteSubject?.name ?? "This subject"} and its three folders will be removed. Subjects with documents cannot be deleted.`}
        confirmLabel="Remove subject"
      />
    </div>
  );
}
