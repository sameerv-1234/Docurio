"use client";

import {
  CalendarDays,
  Check,
  FileText,
  Highlighter,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
  UserRound,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useTheme } from "@/components/theme-provider";
import { Avatar } from "@/components/ui/avatar";
import { RoleBadge } from "@/components/ui/badges";
import { useToast } from "@/components/ui/toast";
import type { PublicUser } from "@/lib/auth";
import { ROLE_META } from "@/lib/constants";
import { cn, formatDate, formatNumber } from "@/lib/utils";

interface AccountSettingsProps {
  viewer: PublicUser;
  sectionLabel: string | null;
  joined: string;
  facts: {
    uploads: number;
    annotations: number;
    tasks: number;
    documents: number;
  };
}

export function AccountSettings({ viewer, sectionLabel, joined, facts }: AccountSettingsProps) {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4">
        <ProfileCard viewer={viewer} />
        <PasswordCard />
        <AppearanceCard />
      </div>

      <aside className="space-y-4">
        <IdentityCard viewer={viewer} sectionLabel={sectionLabel} joined={joined} facts={facts} />
        <SessionCard />
      </aside>
    </div>
  );
}

function CardHeader({
  icon: Icon,
  title,
  description,
  tint,
}: {
  icon: typeof UserRound;
  title: string;
  description: string;
  tint: string;
}) {
  return (
    <div className="flex items-start gap-3 border-b border-zinc-200/70 px-5 py-4 dark:border-zinc-800/70">
      <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", tint)}>
        <Icon className="h-4 w-4" />
      </span>
      <div>
        <h2 className="text-[13.5px] font-semibold text-zinc-900 dark:text-zinc-100">{title}</h2>
        <p className="mt-0.5 text-[11.5px] leading-relaxed text-zinc-400 dark:text-zinc-500">{description}</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Profile                                                             */
/* ------------------------------------------------------------------ */

function ProfileCard({ viewer }: { viewer: PublicUser }) {
  const router = useRouter();
  const { toast } = useToast();
  const [name, setName] = useState(viewer.name);
  const [email, setEmail] = useState(viewer.email);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setName(viewer.name);
    setEmail(viewer.email);
  }, [viewer.name, viewer.email]);

  const dirty = name.trim() !== viewer.name || email.trim() !== viewer.email;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/auth/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not update your profile.");
        return;
      }
      toast({ title: "Profile updated", description: "Your name and email are now up to date.", tone: "success" });
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="card overflow-hidden">
      <CardHeader
        icon={UserRound}
        title="Profile"
        description="Your name appears on uploads, annotations and deadlines."
        tint="bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300"
      />
      <form onSubmit={save} className="space-y-4 px-5 py-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="profile-name" className="label">
              Full name
            </label>
            <input
              id="profile-name"
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={80}
              required
            />
          </div>
          <div>
            <label htmlFor="profile-email" className="label">
              Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
              <input
                id="profile-email"
                type="email"
                className="input pl-10"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                maxLength={120}
              />
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="profile-username" className="label">
            Username
          </label>
          <input
            id="profile-username"
            className="input font-mono text-[13px]"
            value={viewer.username}
            disabled
            readOnly
          />
          <p className="mt-1.5 text-[10.5px] text-zinc-400 dark:text-zinc-500">
            Usernames are assigned by the institution and cannot be changed here.
          </p>
        </div>

        {error ? (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-[12px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </p>
        ) : null}

        <div className="flex items-center justify-end gap-2">
          <span className="mr-auto text-[10.5px] text-zinc-400 dark:text-zinc-500">
            {dirty ? "Unsaved changes" : "Everything is saved"}
          </span>
          <button type="submit" className="btn btn-accent btn-sm" disabled={saving || !dirty}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            Save changes
          </button>
        </div>
      </form>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Password                                                            */
/* ------------------------------------------------------------------ */

function PasswordCard() {
  const { toast } = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (newPassword.length < 6) {
      setError("Choose a new password with at least 6 characters.");
      return;
    }
    if (newPassword !== confirm) {
      setError("The new passwords do not match.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not update your password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirm("");
      toast({ title: "Password changed", description: "Use the new password next time you sign in.", tone: "success" });
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="card overflow-hidden">
      <CardHeader
        icon={KeyRound}
        title="Password"
        description="Initial passwords are assigned manually. Choose something only you know."
        tint="bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400"
      />
      <form onSubmit={save} className="space-y-4 px-5 py-5">
        <div>
          <label htmlFor="current-password" className="label">
            Current password
          </label>
          <input
            id="current-password"
            type="password"
            className="input"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            autoComplete="current-password"
            required
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="new-password" className="label">
              New password
            </label>
            <input
              id="new-password"
              type="password"
              className="input"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              autoComplete="new-password"
              minLength={6}
              required
            />
          </div>
          <div>
            <label htmlFor="confirm-password" className="label">
              Confirm new password
            </label>
            <input
              id="confirm-password"
              type="password"
              className="input"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              autoComplete="new-password"
              minLength={6}
              required
            />
          </div>
        </div>

        {error ? (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-[12px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </p>
        ) : null}

        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[10.5px] text-zinc-400 dark:text-zinc-500">
            <ShieldCheck className="h-3 w-3 text-emerald-500" />
            Stored as a salted scrypt hash on this device.
          </p>
          <button
            type="submit"
            className="btn btn-secondary btn-sm"
            disabled={saving || !currentPassword || !newPassword || !confirm}
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
            Update password
          </button>
        </div>
      </form>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Appearance                                                          */
/* ------------------------------------------------------------------ */

function AppearanceCard() {
  const { theme, setTheme } = useTheme();

  const options = [
    {
      id: "light" as const,
      label: "Day mode",
      description: "Bright surfaces, crisp borders.",
      icon: Sun,
      preview: "bg-[#fafafa] border-zinc-200",
      swatches: ["bg-white", "bg-zinc-100", "bg-zinc-400"],
    },
    {
      id: "dark" as const,
      label: "Night mode",
      description: "Low-light zinc surfaces, softer contrast.",
      icon: Moon,
      preview: "bg-zinc-950 border-zinc-800",
      swatches: ["bg-zinc-900", "bg-zinc-800", "bg-zinc-500"],
    },
  ];

  return (
    <section className="card overflow-hidden">
      <CardHeader
        icon={Sun}
        title="Appearance"
        description="Your choice is saved in this browser and applied on every page."
        tint="bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300"
      />
      <div className="grid gap-3 px-5 py-5 sm:grid-cols-2">
        {options.map((option) => {
          const active = theme === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => setTheme(option.id)}
              className={cn(
                "rounded-lg border p-3 text-left transition",
                active
                  ? "border-slate-400 bg-slate-50 ring-1 ring-slate-900/10 dark:border-zinc-500 dark:bg-zinc-800/60 dark:ring-white/10"
                  : "border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50/60 dark:border-zinc-800 dark:hover:border-zinc-700 dark:hover:bg-zinc-900/50",
              )}
              aria-pressed={active}
            >
              <div className={cn("h-16 overflow-hidden rounded-lg border p-2", option.preview)}>
                <div className="flex gap-1">
                  <span className="h-2 w-8 rounded-full bg-zinc-300/70 dark:bg-zinc-700" />
                  <span className="h-2 w-4 rounded-full bg-zinc-300/50 dark:bg-zinc-700/60" />
                </div>
                <div className="mt-2 flex gap-1.5">
                  {option.swatches.map((swatch, index) => (
                    <span key={index} className={cn("h-6 flex-1 rounded", swatch)} />
                  ))}
                </div>
              </div>
              <div className="mt-2.5 flex items-center gap-2">
                <option.icon className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
                <p className="text-[12px] font-medium text-zinc-800 dark:text-zinc-200">{option.label}</p>
                {active ? (
                  <span className="ml-auto flex h-4 w-4 items-center justify-center rounded-full bg-slate-900 text-white dark:bg-white dark:text-zinc-900">
                    <Check className="h-2.5 w-2.5" strokeWidth={3} />
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 text-[10.5px] text-zinc-400 dark:text-zinc-500">{option.description}</p>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Identity                                                            */
/* ------------------------------------------------------------------ */

function IdentityCard({
  viewer,
  sectionLabel,
  joined,
  facts,
}: {
  viewer: PublicUser;
  sectionLabel: string | null;
  joined: string;
  facts: AccountSettingsProps["facts"];
}) {
  return (
    <section className="card overflow-hidden">
      <div className="relative overflow-hidden border-b border-zinc-200/70 px-5 py-5 dark:border-zinc-800/70">
        <div className="relative flex items-center gap-3">
          <Avatar name={viewer.name} size="xl" />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold text-zinc-900 dark:text-white">{viewer.name}</p>
            <p className="truncate text-[11.5px] text-zinc-400 dark:text-zinc-500">@{viewer.username}</p>
            <div className="mt-1.5">
              <RoleBadge role={viewer.role} />
            </div>
          </div>
        </div>
      </div>

      <dl className="divide-y divide-zinc-100 text-[11.5px] dark:divide-zinc-800/70">
        {[
          ["Role", ROLE_META[viewer.role].label],
          ["Section", sectionLabel ?? "All sections"],
          ["Title", viewer.title ?? "—"],
          ["Joined", formatDate(joined, { year: "numeric" })],
        ].map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-3 px-5 py-2.5">
            <dt className="text-zinc-400 dark:text-zinc-500">{label}</dt>
            <dd className="truncate text-right font-medium text-zinc-700 dark:text-zinc-300">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid grid-cols-2 gap-px border-t border-zinc-200/70 bg-zinc-100 dark:border-zinc-800/70 dark:bg-zinc-800/70">
        {[
          { label: "Uploads", value: facts.uploads, icon: FileText },
          { label: "Annotations", value: facts.annotations, icon: Highlighter },
          { label: "Personal tasks", value: facts.tasks, icon: CalendarDays },
          { label: "Class PDFs", value: facts.documents, icon: ShieldCheck },
        ].map((item) => (
          <div key={item.label} className="bg-white px-4 py-2.5 dark:bg-zinc-900/60">
            <p className="flex items-center gap-1 text-[9.5px] font-medium uppercase tracking-[0.08em] text-zinc-400 dark:text-zinc-500">
              <item.icon className="h-2.5 w-2.5" />
              {item.label}
            </p>
            <p className="mt-0.5 text-[14px] font-semibold tabular-nums text-zinc-800 dark:text-zinc-200">
              {formatNumber(item.value)}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Session                                                             */
/* ------------------------------------------------------------------ */

function SessionCard() {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <section className="card overflow-hidden">
      <CardHeader
        icon={LogOut}
        title="Session"
        description="Signed in on this device with a secure, HTTP-only cookie."
        tint="bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400"
      />
      <div className="px-5 py-4">
        <p className="text-[11.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
          Signing out clears the session cookie. Uploaded files and annotations are kept.
        </p>
        <button
          type="button"
          onClick={signOut}
          disabled={signingOut}
          className="btn btn-secondary btn-sm mt-3 w-full justify-start text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-500/10"
        >
          <LogOut className="h-3.5 w-3.5" />
          {signingOut ? "Signing out…" : "Sign out of DOCURIO"}
        </button>
      </div>
    </section>
  );
}
