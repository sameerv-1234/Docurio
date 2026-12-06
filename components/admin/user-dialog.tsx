"use client";

import {
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  UserPlus,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { ROLE_META } from "@/lib/constants";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface SectionOption {
  id: string;
  name: string;
  code: string;
}

interface UserDialogProps {
  open: boolean;
  onClose: () => void;
  sections?: SectionOption[];
  fixedSectionId?: string | null;
  roleOptions: Role[];
  defaultRole?: Role;
  title?: string;
  description?: string;
}

function makePassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const values = new Uint32Array(12);
  crypto.getRandomValues(values);
  return Array.from(values, (value) => alphabet[value % alphabet.length]).join("");
}

export function UserDialog({
  open,
  onClose,
  sections,
  fixedSectionId,
  roleOptions,
  defaultRole,
  title = "Create an account",
  description = "Set an initial password and share it privately. The user can change it later.",
}: UserDialogProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [role, setRole] = useState<Role>(defaultRole ?? roleOptions[0] ?? "student");
  const [sectionId, setSectionId] = useState(fixedSectionId ?? sections?.[0]?.id ?? "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState<{ name: string; username: string; password: string; role: Role } | null>(
    null,
  );

  useEffect(() => {
    if (!open) return;
    setName("");
    setUsername("");
    setRole(defaultRole ?? roleOptions[0] ?? "student");
    setSectionId(fixedSectionId ?? sections?.[0]?.id ?? "");
    setPassword(makePassword());
    setError(null);
    setCreated(null);
    setLoading(false);
  }, [open, defaultRole, fixedSectionId, roleOptions, sections]);

  const selectedSection = sections?.find((section) => section.id === sectionId);
  const useSectionSelect = Boolean(sections?.length) && !fixedSectionId;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError("Enter the person's full name.");
      return;
    }
    if (!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(username.trim().toLowerCase())) {
      setError("Username must be 3–32 lowercase characters (letters, numbers, dots, dashes, underscores).");
      return;
    }
    if (password.length < 6) {
      setError("The initial password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          username,
          role,
          password,
          sectionId: fixedSectionId ?? sectionId,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not create the account.");
        setLoading(false);
        return;
      }

      setCreated({ name: name.trim(), username: username.trim().toLowerCase(), password, role });
      toast({ title: "Account created", description: `${name.trim()} can now sign in.`, tone: "success" });
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function copyCredentials() {
    if (!created) return;
    const sectionLabel = selectedSection?.code ?? sections?.find((s) => s.id === fixedSectionId)?.code;
    const text = [
      `DOCURIO account — ${ROLE_META[created.role].label}`,
      `Name: ${created.name}`,
      `Username: ${created.username}`,
      `Password: ${created.password}`,
      sectionLabel ? `Section: ${sectionLabel}` : null,
      "Sign in and change your password from Account settings.",
    ]
      .filter(Boolean)
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: "Credentials copied", tone: "success" });
    } catch {
      toast({ title: "Could not copy", description: "Copy the values manually.", tone: "error" });
    }
  }

  function resetForAnother() {
    setCreated(null);
    setName("");
    setUsername("");
    setPassword(makePassword());
    setError(null);
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={created ? "Account ready" : title}
      description={created ? "Share these credentials privately with the new user." : description}
      size="md"
      footer={
        created ? (
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={resetForAnother}>
              <UserPlus className="h-3.5 w-3.5" />
              Create another
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
              Done
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" form="user-form" className="btn btn-accent btn-sm" disabled={loading}>
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />}
              Create account
            </button>
          </>
        )
      }
    >
      {created ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-emerald-200/80 bg-emerald-50/70 p-3.5 dark:border-emerald-500/20 dark:bg-emerald-500/10">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div>
              <p className="text-[13px] font-semibold text-emerald-800 dark:text-emerald-300">
                {created.name} can now sign in
              </p>
              <p className="mt-0.5 text-[11.5px] leading-relaxed text-emerald-700/80 dark:text-emerald-300/70">
                No email is sent. Share the password privately — they can change it from Account settings.
              </p>
            </div>
          </div>

          <dl className="overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
            {[
              ["Role", ROLE_META[created.role].label],
              ["Username", created.username],
              ["Initial password", created.password],
              ["Section", selectedSection?.code ?? sections?.find((s) => s.id === fixedSectionId)?.code ?? "—"],
            ].map(([label, value], index) => (
              <div
                key={label}
                className={cn(
                  "flex items-center justify-between gap-4 px-3.5 py-2.5",
                  index !== 0 && "border-t border-zinc-100 dark:border-zinc-800/70",
                )}
              >
                <dt className="text-[11.5px] text-zinc-500 dark:text-zinc-400">{label}</dt>
                <dd className="font-mono text-[12px] font-medium text-zinc-900 dark:text-zinc-100">{value}</dd>
              </div>
            ))}
          </dl>

          <button type="button" onClick={copyCredentials} className="btn btn-secondary btn-sm w-full">
            <Copy className="h-3.5 w-3.5" />
            Copy credentials
          </button>
        </div>
      ) : (
        <form id="user-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="user-name" className="label">
                Full name
              </label>
              <input
                id="user-name"
                className="input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Dr. Neha Kulkarni"
                maxLength={80}
                autoFocus
                required
              />
            </div>

            <div>
              <label htmlFor="user-username" className="label">
                Username
              </label>
              <input
                id="user-username"
                className="input font-mono text-[13px]"
                value={username}
                onChange={(event) => setUsername(event.target.value.toLowerCase().replace(/\s+/g, "."))}
                placeholder="neha.kulkarni"
                maxLength={32}
                autoCapitalize="none"
                spellCheck={false}
                required
              />
            </div>

            <div>
              <label htmlFor="user-role" className="label">
                Role
              </label>
              <select
                id="user-role"
                className="input"
                value={role}
                onChange={(event) => setRole(event.target.value as Role)}
                disabled={roleOptions.length === 1}
              >
                {roleOptions.map((option) => (
                  <option key={option} value={option}>
                    {ROLE_META[option].label}
                  </option>
                ))}
              </select>
            </div>

            {useSectionSelect ? (
              <div className="sm:col-span-2">
                <label htmlFor="user-section" className="label">
                  Section
                </label>
                <select
                  id="user-section"
                  className="input"
                  value={sectionId}
                  onChange={(event) => setSectionId(event.target.value)}
                  required
                >
                  <option value="" disabled>
                    Choose a section
                  </option>
                  {sections?.map((section) => (
                    <option key={section.id} value={section.id}>
                      {section.code} — {section.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="sm:col-span-2">
              <label htmlFor="user-password" className="label">
                Initial password
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                <input
                  id="user-password"
                  className="input px-10 font-mono text-[13px]"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-9 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setPassword(makePassword())}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                  title="Generate a new password"
                  aria-label="Generate a new password"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1.5 text-[10.5px] text-zinc-400 dark:text-zinc-500">
                Minimum 6 characters. Share it privately — there is no email invitation.
              </p>
            </div>
          </div>

          {error ? (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-[12px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </p>
          ) : null}
        </form>
      )}
    </Modal>
  );
}
