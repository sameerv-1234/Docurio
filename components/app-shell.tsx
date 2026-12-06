"use client";

import {
  Bell,
  CalendarDays,
  CalendarClock,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  UserCog,
  UsersRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { LogoMark, Wordmark } from "@/components/brand";
import { Avatar } from "@/components/ui/avatar";
import { RoleBadge } from "@/components/ui/badges";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { CalendarPanel } from "@/components/calendar/calendar-panel";
import { BreadcrumbProvider, useBreadcrumbs, type Crumb } from "@/components/nav/breadcrumbs";
import { ROLE_META } from "@/lib/constants";
import type { DeadlineView, NotificationItem } from "@/lib/data";
import type { Section, Task, User } from "@/lib/types";
import { cn } from "@/lib/utils";

type Viewer = Pick<User, "id" | "name" | "username" | "email" | "role" | "sectionId" | "title">;

interface SubjectBasic {
  id: string;
  name: string;
  code: string;
  sectionId: string;
}

interface AppShellProps {
  user: Viewer;
  section: Section | null;
  sections: Array<{ id: string; name: string; code: string }>;
  subjects: SubjectBasic[];
  deadlines: DeadlineView[];
  tasks: Task[];
  notifications: NotificationItem[];
  children: React.ReactNode;
}

export function AppShell({
  user,
  section,
  sections,
  subjects,
  deadlines,
  tasks,
  notifications,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const focusMode = pathname.startsWith("/viewer/");

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  return (
    <BreadcrumbProvider>
      <div className="min-h-screen bg-slate-50 dark:bg-zinc-950">
        {!focusMode ? (
          <Sidebar
            user={user}
            section={section}
            subjectsCount={subjects.length}
            open={mobileOpen}
            onClose={() => setMobileOpen(false)}
          />
        ) : null}

        <div className={cn(!focusMode && "lg:pl-[248px]")}>
          <Topbar
            user={user}
            section={section}
            subjects={subjects}
            notifications={notifications}
            focusMode={focusMode}
            onMenu={() => setMobileOpen(true)}
          />

          {focusMode ? (
            <main className="min-h-[calc(100vh-64px)]">{children}</main>
          ) : (
            <div className="mx-auto flex w-full max-w-[1480px] gap-8 px-4 pb-20 pt-7 sm:px-6 lg:px-8">
              <main className="min-w-0 flex-1">{children}</main>
              <aside className="hidden w-[298px] shrink-0 xl:block">
                <div className="sticky top-[88px] space-y-4">
                  <CalendarPanel
                    deadlines={deadlines}
                    tasks={tasks}
                    subjects={subjects}
                    sections={user.role === "admin" ? sections : undefined}
                    viewer={user}
                    canPublish={user.role !== "student"}
                  />
                </div>
              </aside>
            </div>
          )}
        </div>
      </div>
    </BreadcrumbProvider>
  );
}

/* ------------------------------------------------------------------ */
/* Sidebar                                                             */
/* ------------------------------------------------------------------ */

function Sidebar({
  user,
  section,
  subjectsCount,
  open,
  onClose,
}: {
  user: Viewer;
  section: Section | null;
  subjectsCount: number;
  open: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const workspaceLinks = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, badge: null },
    { href: "/subjects", label: "Subjects", icon: Library, badge: subjectsCount || null },
    { href: "/quizzes", label: "Quizzes", icon: ClipboardCheck, badge: null },
    { href: "/calendar", label: "Calendar", icon: CalendarDays, badge: null },
  ];

  const panel =
    user.role === "admin"
      ? { href: "/admin", label: "Admin console", icon: ShieldCheck }
      : user.role === "teacher"
        ? { href: "/teacher", label: "Faculty console", icon: UsersRound }
        : user.role === "cr"
          ? { href: "/cr", label: "Class rep console", icon: UserCog }
          : null;

  async function signOut() {
    setSigningOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <>
      {open ? (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-zinc-950/40 lg:hidden"
        />
      ) : null}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col border-r border-slate-200 bg-white transition-transform duration-200 dark:border-zinc-800 dark:bg-zinc-950 lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between px-5">
          <Link href="/dashboard" className="flex items-center gap-2.5" onClick={onClose}>
            <LogoMark className="h-8 w-8" />
            <Wordmark />
          </Link>
          <button type="button" className="icon-btn h-8 w-8 lg:hidden" onClick={onClose} aria-label="Close menu">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-3.5 pb-3">
          <div className="border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/50">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded bg-white text-slate-500 ring-1 ring-slate-200 dark:bg-zinc-800 dark:text-zinc-400 dark:ring-zinc-700">
                <GraduationCap className="h-3 w-3" />
              </span>
              <p className="truncate text-[12px] font-semibold text-slate-900 dark:text-zinc-100">
                {section ? section.code : "All sections"}
              </p>
              <span className="ml-auto rounded bg-white px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wider text-slate-400 ring-1 ring-slate-200 dark:bg-zinc-800 dark:text-zinc-500 dark:ring-zinc-700">
                {ROLE_META[user.role].short}
              </span>
            </div>
            <p className="mt-1 truncate text-[10.5px] leading-relaxed text-slate-500 dark:text-zinc-500">
              {section ? section.name : "Institution-wide workspace"}
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          <p className="mb-1 px-3 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-slate-400 dark:text-zinc-600">
            Workspace
          </p>
          <div className="space-y-0.5">
            {workspaceLinks.map((link) => {
              const active =
                pathname === link.href || (link.href !== "/dashboard" && pathname.startsWith(`${link.href}/`));
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={onClose}
                  className={cn("nav-item group", active && "nav-item-active")}
                >
                  <link.icon
                    className={cn(
                      "h-[17px] w-[17px] shrink-0 transition-colors",
                      active
                        ? "text-slate-900 dark:text-white"
                        : "text-slate-400 group-hover:text-slate-600 dark:text-zinc-500 dark:group-hover:text-zinc-300",
                    )}
                    strokeWidth={active ? 2.1 : 1.9}
                  />
                  <span className="flex-1">{link.label}</span>
                  {link.badge ? (
                    <span className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-zinc-800 dark:text-zinc-400">
                      {link.badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>

          {panel ? (
            <>
              <p className="mb-1 mt-5 px-3 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-slate-400 dark:text-zinc-600">
                Manage
              </p>
              <Link
                href={panel.href}
                onClick={onClose}
                className={cn("nav-item group", pathname.startsWith(panel.href) && "nav-item-active")}
              >
                <panel.icon
                  className={cn(
                    "h-[17px] w-[17px] shrink-0",
                    pathname.startsWith(panel.href)
                      ? "text-slate-900 dark:text-white"
                      : "text-slate-400 group-hover:text-slate-600 dark:text-zinc-500 dark:group-hover:text-zinc-300",
                  )}
                />
                <span className="flex-1">{panel.label}</span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-300 dark:text-zinc-600" />
              </Link>
            </>
          ) : null}

          <div className="mt-5 border-t border-slate-200 pt-4 dark:border-zinc-800">
            <p className="px-3 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-slate-400 dark:text-zinc-600">
              Institution
            </p>
            <p className="mt-2 px-3 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-500">
              Resources belong to the section, not to an individual teacher.
            </p>
          </div>
        </nav>

        <div className="shrink-0 border-t border-slate-200 p-3 dark:border-zinc-800">
          <ThemeToggle withLabel />
          <Link
            href="/account"
            onClick={onClose}
            className={cn(
              "mt-2 flex items-center gap-2.5 rounded-md p-2 transition-colors hover:bg-slate-100 dark:hover:bg-zinc-900",
              pathname === "/account" && "bg-slate-100 dark:bg-zinc-900",
            )}
          >
            <Avatar name={user.name} size="sm" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12px] font-medium text-slate-900 dark:text-zinc-100">
                {user.name}
              </span>
              <span className="block truncate text-[10.5px] text-slate-400 dark:text-zinc-500">
                {user.title ?? ROLE_META[user.role].label}
              </span>
            </span>
            <Settings className="h-3.5 w-3.5 text-slate-400 dark:text-zinc-500" />
          </Link>
          <button
            type="button"
            onClick={signOut}
            disabled={signingOut}
            className="mt-1 flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-[12px] font-medium text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:text-zinc-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
          >
            <LogOut className="h-3.5 w-3.5" />
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </aside>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Topbar                                                              */
/* ------------------------------------------------------------------ */

function Topbar({
  user,
  section,
  subjects,
  notifications,
  focusMode,
  onMenu,
}: {
  user: Viewer;
  section: Section | null;
  subjects: SubjectBasic[];
  notifications: NotificationItem[];
  focusMode: boolean;
  onMenu: () => void;
}) {
  const pathname = usePathname();
  const { crumbs } = useBreadcrumbs();
  const [userOpen, setUserOpen] = useState(false);
  const userRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (userRef.current && !userRef.current.contains(event.target as Node)) setUserOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setUserOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    setUserOpen(false);
  }, [pathname]);

  const derived = useMemo<Crumb[]>(() => {
    const parts = pathname.split("/").filter(Boolean);
    if (parts[0] === "subjects" && parts[1]) {
      const subject = subjects.find((item) => item.id === parts[1]);
      return [
        { label: "Workspace", href: "/dashboard" },
        { label: "Subjects", href: "/subjects" },
        { label: subject?.name ?? "Subject" },
      ];
    }
    if (parts[0] === "viewer") {
      return [{ label: "Workspace", href: "/dashboard" }, { label: "Viewer" }];
    }
    const map: Record<string, Crumb[]> = {
      dashboard: [{ label: "Workspace", href: "/dashboard" }, { label: "Dashboard" }],
      subjects: [{ label: "Workspace", href: "/dashboard" }, { label: "Subjects" }],
      quizzes: [{ label: "Workspace", href: "/dashboard" }, { label: "Quizzes" }],
      calendar: [{ label: "Workspace", href: "/dashboard" }, { label: "Calendar" }],
      admin: [{ label: "Workspace", href: "/dashboard" }, { label: "Admin console" }],
      teacher: [{ label: "Workspace", href: "/dashboard" }, { label: "Faculty console" }],
      cr: [{ label: "Workspace", href: "/dashboard" }, { label: "Class rep console" }],
      account: [{ label: "Workspace", href: "/dashboard" }, { label: "Account" }],
    };
    return map[parts[0]] ?? [{ label: "Workspace", href: "/dashboard" }];
  }, [pathname, subjects]);

  const trail = crumbs?.length ? crumbs : derived;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-950/90">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        {focusMode ? (
          <Link href="/dashboard" className="mr-1 flex items-center gap-2.5">
            <LogoMark className="h-7 w-7" />
            <Wordmark className="hidden sm:inline" />
          </Link>
        ) : (
          <button
            type="button"
            onClick={onMenu}
            className="icon-btn -ml-1.5 lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
        )}

        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5">
          <div className="hidden items-center gap-1.5 md:flex">
            {trail.map((crumb, index) => {
              const last = index === trail.length - 1;
              return (
                <span key={`${crumb.label}-${index}`} className="flex min-w-0 items-center gap-1.5">
                  {index > 0 ? <ChevronRight className="h-3 w-3 shrink-0 text-slate-300 dark:text-zinc-600" /> : null}
                  {crumb.href && !last ? (
                    <Link
                      href={crumb.href}
                      className="truncate rounded text-[12px] text-slate-500 transition hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span
                      className={cn(
                        "truncate text-[12px]",
                        last
                          ? "font-medium text-slate-900 dark:text-zinc-100"
                          : "text-slate-500 dark:text-zinc-400",
                        last && "max-w-[180px] sm:max-w-[260px]",
                      )}
                    >
                      {crumb.label}
                    </span>
                  )}
                </span>
              );
            })}
          </div>
          <span className="truncate text-[12px] font-medium text-slate-900 dark:text-zinc-100 md:hidden">
            {trail[trail.length - 1]?.label}
          </span>
        </nav>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          {section ? (
            <span className="hidden rounded border border-slate-200 px-2 py-1 text-[10.5px] font-medium uppercase tracking-[0.08em] text-slate-500 dark:border-zinc-800 dark:text-zinc-400 lg:inline-flex">
              {section.code}
            </span>
          ) : null}

          <NotificationBell items={notifications} />

          <ThemeToggle />

          <div ref={userRef} className="relative ml-0.5">
            <button
              type="button"
              onClick={() => setUserOpen((value) => !value)}
              className="flex items-center gap-1.5 rounded-full p-0.5 pr-1 transition hover:bg-slate-100 dark:hover:bg-zinc-800/70"
              aria-label="Open account menu"
              aria-expanded={userOpen}
            >
              <Avatar name={user.name} size="sm" />
              <ChevronDown
                className={cn(
                  "h-3 w-3 text-slate-400 transition-transform dark:text-zinc-500",
                  userOpen && "rotate-180",
                )}
              />
            </button>

            {userOpen ? (
              <div className="absolute right-0 top-full z-50 mt-2 w-[264px] overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lift animate-scale-in dark:border-zinc-800 dark:bg-zinc-900">
                <div className="border-b border-slate-200 p-3.5 dark:border-zinc-800">
                  <div className="flex items-start gap-2.5">
                    <Avatar name={user.name} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-slate-900 dark:text-zinc-100">
                        {user.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-zinc-400">@{user.username}</p>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between">
                    <RoleBadge role={user.role} />
                    <span className="text-[10.5px] text-slate-400 dark:text-zinc-500">
                      {section?.code ?? "All sections"}
                    </span>
                  </div>
                </div>
                <div className="p-1.5">
                  <Link
                    href="/account"
                    className="flex items-center gap-2.5 rounded px-2.5 py-2 text-[12.5px] text-slate-600 transition hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <Settings className="h-3.5 w-3.5" />
                    Account settings
                  </Link>
                  <Link
                    href="/subjects"
                    className="flex items-center gap-2.5 rounded px-2.5 py-2 text-[12.5px] text-slate-600 transition hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <Library className="h-3.5 w-3.5" />
                    Browse subjects
                  </Link>
                </div>
                <div className="border-t border-slate-200 p-1.5 dark:border-zinc-800">
                  <SignOutButton />
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}

function SignOutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function signOut() {
    setLoading(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={loading}
      className="flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-[12.5px] text-slate-600 transition hover:bg-rose-50 hover:text-rose-600 dark:text-zinc-300 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
    >
      <LogOut className="h-3.5 w-3.5" />
      {loading ? "Signing out…" : "Sign out"}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

function NotificationBell({ items }: { items: NotificationItem[] }) {
  const [open, setOpen] = useState(false);
  const [seenAt, setSeenAt] = useState<number>(0);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stored = window.localStorage.getItem("docurio-notifications-seen");
    if (stored) setSeenAt(Number(stored) || 0);
  }, []);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const unread = items.filter((item) => new Date(item.at).getTime() > seenAt).length;

  function markRead() {
    const now = Date.now();
    setSeenAt(now);
    window.localStorage.setItem("docurio-notifications-seen", String(now));
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "icon-btn relative border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900",
          open && "bg-slate-100 text-slate-900 dark:bg-zinc-800 dark:text-white",
        )}
        aria-label="Open notifications"
        aria-expanded={open}
      >
        <Bell className="h-[17px] w-[17px]" strokeWidth={1.8} />
        {unread > 0 ? (
          <span className="absolute right-1.5 top-1.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-rose-600 px-1 text-[8.5px] font-semibold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="fixed inset-x-3 top-[68px] z-50 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lift animate-scale-in dark:border-zinc-800 dark:bg-zinc-900 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[360px]">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-zinc-800">
            <div>
              <p className="text-[12.5px] font-semibold text-slate-900 dark:text-zinc-100">Notifications</p>
              <p className="text-[10.5px] text-slate-400 dark:text-zinc-500">
                New uploads and deadlines in the next 72 hours
              </p>
            </div>
            <button
              type="button"
              onClick={markRead}
              className="inline-flex items-center gap-1 text-[10.5px] font-medium text-slate-500 transition hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
            >
              <CheckCheck className="h-3 w-3" />
              Mark read
            </button>
          </div>

          <div className="max-h-[380px] overflow-y-auto">
            {items.length ? (
              items.map((item) => {
                const Icon = item.kind === "document" ? FileText : CalendarClock;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="flex gap-3 border-b border-slate-100 px-4 py-3 transition last:border-0 hover:bg-slate-50 dark:border-zinc-800/70 dark:hover:bg-zinc-800/40"
                  >
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded border border-slate-200 text-slate-500 dark:border-zinc-700 dark:text-zinc-400">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className="truncate text-[12px] font-medium text-slate-800 dark:text-zinc-200">
                          {item.title}
                        </span>
                        <span className="shrink-0 text-[9.5px] uppercase tracking-[0.06em] text-slate-400 dark:text-zinc-500">
                          {item.kind === "document" ? "Upload" : "Deadline"}
                        </span>
                      </span>
                      <span className="mt-0.5 block truncate text-[10.5px] text-slate-400 dark:text-zinc-500">
                        {item.body}
                      </span>
                    </span>
                  </Link>
                );
              })
            ) : (
              <div className="px-4 py-10 text-center">
                <Bell className="mx-auto h-5 w-5 text-slate-300 dark:text-zinc-600" />
                <p className="mt-2 text-[12px] font-medium text-slate-600 dark:text-zinc-300">Nothing new</p>
                <p className="mt-0.5 text-[10.5px] text-slate-400 dark:text-zinc-500">
                  New uploads and approaching deadlines will appear here.
                </p>
              </div>
            )}
          </div>

          <div className="border-t border-slate-200 px-4 py-2 dark:border-zinc-800">
            <Link
              href="/calendar"
              onClick={() => setOpen(false)}
              className="flex items-center justify-between text-[11px] font-medium text-slate-500 transition hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
            >
              Open the academic calendar
              <ChevronRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
