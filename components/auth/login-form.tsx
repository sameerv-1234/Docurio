"use client";

import {
  AlertCircle,
  ArrowRight,
  BookOpenCheck,
  CalendarClock,
  Eye,
  EyeOff,
  FileText,
  FolderTree,
  GraduationCap,
  Highlighter,
  Loader2,
  Lock,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useId, useState } from "react";
import { LogoMark, Wordmark } from "@/components/brand";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { ROLE_META } from "@/lib/constants";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";

const DEMO_ACCOUNTS: Array<{
  role: Role;
  name: string;
  username: string;
  password: string;
}> = [
  { role: "admin", name: "Ananya Sharma", username: "admin", password: "admin123" },
  { role: "teacher", name: "Dr. Meera Rao", username: "meera.rao", password: "teacher123" },
  { role: "cr", name: "Rohan Verma", username: "rohan.verma", password: "cr123" },
  { role: "student", name: "Aarav Mehta", username: "aarav.mehta", password: "student123" },
];

const FEATURES = [
  {
    icon: FolderTree,
    title: "Section-scoped academic record",
    body: "Every subject, PDF and quiz is bound to one section and one role.",
  },
  {
    icon: Highlighter,
    title: "Annotate the page, not a printout",
    body: "Faculty annotations can be public or private; student notes stay private.",
  },
  {
    icon: CalendarClock,
    title: "Quizzes, deadlines and analytics",
    body: "Weekly checks, submission tracking and a calendar that keeps the term visible.",
  },
];

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fieldId = useId();
  const usernameId = `${fieldId}-username`;
  const passwordId = `${fieldId}-password`;
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeDemo, setActiveDemo] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = (await response.json()) as { error?: string };

      if (!response.ok) {
        setError(data.error ?? "Unable to sign in. Try again.");
        setLoading(false);
        return;
      }

      const next = searchParams.get("next");
      const destination = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
      router.replace(destination);
      router.refresh();
    } catch {
      setError("Network error. Check your connection and try again.");
      setLoading(false);
    }
  }

  function fillDemo(account: (typeof DEMO_ACCOUNTS)[number]) {
    setUsername(account.username);
    setPassword(account.password);
    setActiveDemo(account.username);
    setError(null);
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[1.04fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-zinc-950 lg:flex lg:flex-col lg:justify-between lg:p-10 xl:p-12">
        <div className="pointer-events-none absolute inset-0 bg-grid opacity-[0.1]" />

        <div className="relative flex items-center gap-3">
          <LogoMark className="h-9 w-9 bg-white text-zinc-900 dark:bg-white dark:text-zinc-900" />
          <Wordmark className="text-[16px] text-white" />
          <span className="ml-1 border-l border-white/15 pl-3 text-[10px] font-medium uppercase tracking-[0.16em] text-white/40">
            Academic portal
          </span>
        </div>

        <div className="relative max-w-[540px] py-14">
          <p className="mb-4 text-[10.5px] font-semibold uppercase tracking-[0.22em] text-white/40">
            Institutional record · Verified access
          </p>
          <h1 className="text-balance text-[42px] font-semibold leading-[1.06] tracking-[-0.04em] text-white xl:text-[52px]">
            The academic record, kept in order.
          </h1>
          <p className="mt-5 max-w-lg text-[14px] leading-relaxed text-white/50">
            DOCURIO brings section resources, faculty review, graded quizzes and class deadlines into a single
            institution-issued account.
          </p>

          <ul className="mt-9 space-y-4">
            {FEATURES.map((feature) => (
              <li key={feature.title} className="flex gap-3.5">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center border border-white/10 bg-white/[0.04] text-white/60">
                  <feature.icon className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[13px] font-medium text-white/90">{feature.title}</p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-white/40">{feature.body}</p>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-10 overflow-hidden border border-white/10 bg-white/[0.03]">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center border border-white/10 text-white/60">
                  <FolderTree className="h-3.5 w-3.5" />
                </span>
                <div>
                  <p className="text-[11.5px] font-medium leading-tight text-white/85">Data Structures & Algorithms</p>
                  <p className="text-[9.5px] uppercase tracking-[0.14em] text-white/35">CS301 · CSE-3A · Sem 3</p>
                </div>
              </div>
              <span className="border border-white/15 px-2 py-0.5 text-[9.5px] font-medium text-white/60">
                14 files
              </span>
            </div>
            <div className="divide-y divide-white/[0.06]">
              {[
                { icon: BookOpenCheck, title: "Unit 4 — Graph Traversal & Shortest Paths", meta: "Notes · Dr. Meera Rao" },
                { icon: FileText, title: "Assignment 3 — Balanced BSTs", meta: "Assignments · 186 downloads" },
                { icon: GraduationCap, title: "Mid-Semester PYQ Bundle", meta: "Q-Banks · Rohan Verma" },
              ].map((row) => (
                <div key={row.title} className="flex items-center gap-3 px-4 py-2.5">
                  <row.icon className="h-3.5 w-3.5 shrink-0 text-white/35" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11.5px] text-white/75">{row.title}</p>
                    <p className="truncate text-[9.5px] text-white/30">{row.meta}</p>
                  </div>
                  <ArrowRight className="h-3 w-3 shrink-0 text-white/20" />
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2 border-t border-white/10 px-4 py-2.5 text-[9.5px] text-white/30">
              <ShieldCheck className="h-3 w-3 text-white/40" />
              <span>Section-scoped · Audited changes</span>
              <span className="ml-auto uppercase tracking-[0.12em]">Admin issued</span>
            </div>
          </div>
        </div>

        <div className="relative flex items-center justify-between text-[10.5px] text-white/30">
          <span>© {new Date().getFullYear()} DOCURIO</span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" />
            Role-based access control
          </span>
        </div>
      </aside>

      {/* Form panel */}
      <main className="relative flex min-h-screen flex-col bg-slate-50 px-5 pb-10 pt-6 dark:bg-zinc-950 sm:px-8 lg:px-12">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 lg:hidden">
            <LogoMark className="h-8 w-8" />
            <Wordmark />
          </div>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-[390px] flex-1 flex-col justify-center py-12">
          <div className="mb-7">
            <div className="mb-5 hidden h-11 w-11 items-center justify-center border border-slate-300 bg-white dark:border-zinc-800 dark:bg-zinc-900 lg:flex">
              <GraduationCap className="h-5 w-5 text-zinc-700 dark:text-zinc-300" />
            </div>
            <h2 className="text-[26px] font-semibold tracking-[-0.035em] text-zinc-900 dark:text-white">
              Sign in to DOCURIO
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
              Use the username and password issued by your institution.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor={usernameId} className="label">
                Username
              </label>
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                <input
                  id={usernameId}
                  name="username"
                  type="text"
                  autoComplete="username"
                  spellCheck={false}
                  autoCapitalize="none"
                  value={username}
                  onChange={(event) => {
                    setUsername(event.target.value);
                    setActiveDemo(null);
                  }}
                  placeholder="e.g. aarav.mehta"
                  className="input h-11 pl-10"
                  required
                />
              </div>
            </div>

            <div>
              <div className="flex items-baseline justify-between">
                <label htmlFor={passwordId} className="label">
                  Password
                </label>
                <span className="mb-1.5 text-[11px] text-zinc-400 dark:text-zinc-500">Issued by admin</span>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                <input
                  id={passwordId}
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setActiveDemo(null);
                  }}
                  placeholder="Enter your password"
                  className="input h-11 px-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 border border-rose-200 bg-rose-50 px-3.5 py-3 text-[12.5px] leading-relaxed text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}

            <button type="submit" className="btn btn-primary h-11 w-full text-[13.5px]" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in…
                </>
              ) : (
                <>
                  Enter portal
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="my-7 flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-200 dark:bg-zinc-800" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400 dark:text-zinc-500">
              Institution demo
            </span>
            <span className="h-px flex-1 bg-slate-200 dark:bg-zinc-800" />
          </div>

          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <p className="text-[12px] text-zinc-500 dark:text-zinc-400">Tap a role to fill its credentials</p>
              <span className="text-[10.5px] text-zinc-400 dark:text-zinc-500">4 roles</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((account) => {
                const meta = ROLE_META[account.role];
                const active = activeDemo === account.username;
                return (
                  <button
                    key={account.role}
                    type="button"
                    onClick={() => fillDemo(account)}
                    className={cn(
                      "group border p-2.5 text-left transition-colors",
                      active
                        ? "border-zinc-400 bg-white ring-1 ring-zinc-900/10 dark:border-zinc-600 dark:bg-zinc-900 dark:ring-white/10"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900/50 dark:hover:border-zinc-700 dark:hover:bg-zinc-900",
                    )}
                  >
                    <span className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-zinc-500 dark:text-zinc-400">
                      <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
                      {meta.short}
                    </span>
                    <span className="mt-1 block truncate text-[12px] font-medium text-zinc-900 dark:text-zinc-200">
                      {account.name}
                    </span>
                    <span className="mt-0.5 block truncate font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                      @{account.username}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="mt-6 text-center text-[11px] leading-relaxed text-zinc-400 dark:text-zinc-500">
            Passwords are provisioned and reset by the academic office. You can change your own password from{" "}
            <span className="font-medium text-zinc-500 dark:text-zinc-400">Account settings</span>.
          </p>
        </div>

        <div className="mx-auto flex w-full max-w-[390px] items-center gap-2 border-t border-slate-200 pt-5 text-[10.5px] text-zinc-400 dark:border-zinc-800 dark:text-zinc-500">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Lost access? Contact the academic office, not your teacher.</span>
        </div>
      </main>
    </div>
  );
}

export function LoginForm() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-zinc-950">
          <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
        </div>
      }
    >
      <LoginFormInner />
    </Suspense>
  );
}
