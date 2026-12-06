"use client";

import { CheckCircle2, Copy, Eye, EyeOff, KeyRound, Loader2, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

function makePassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const values = new Uint32Array(12);
  crypto.getRandomValues(values);
  return Array.from(values, (value) => alphabet[value % alphabet.length]).join("");
}

export function PasswordDialog({
  open,
  onClose,
  user,
}: {
  open: boolean;
  onClose: () => void;
  user: { id: string; name: string; username: string } | null;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPassword(makePassword());
    setError(null);
    setDone(false);
    setLoading(false);
    setShowPassword(true);
  }, [open]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!user) return;
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: user.id, password }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not reset the password.");
        return;
      }
      setDone(true);
      toast({ title: "Password reset", description: `Share the new password with ${user.name}.`, tone: "success" });
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function copyPassword() {
    if (!user) return;
    try {
      await navigator.clipboard.writeText(`DOCURIO — ${user.name} (@${user.username})\nNew password: ${password}`);
      toast({ title: "Password copied", tone: "success" });
    } catch {
      toast({ title: "Could not copy", tone: "error" });
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={done ? "Password updated" : "Reset password"}
      description={user ? `${user.name} · @${user.username}` : undefined}
      size="sm"
      footer={
        done ? (
          <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
            Done
          </button>
        ) : (
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" form="reset-form" className="btn btn-accent btn-sm" disabled={loading}>
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
              Set password
            </button>
          </>
        )
      }
    >
      {done ? (
        <div className="space-y-3">
          <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200/80 bg-emerald-50/70 p-3.5 dark:border-emerald-500/20 dark:bg-emerald-500/10">
            <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <p className="text-[12px] leading-relaxed text-emerald-800 dark:text-emerald-300">
              The new password is active immediately. Existing sessions stay signed in.
            </p>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-3 dark:border-zinc-800 dark:bg-zinc-900/60">
            <span className="font-mono text-[13px] font-medium text-zinc-900 dark:text-zinc-100">{password}</span>
            <button type="button" onClick={copyPassword} className="icon-btn h-7 w-7" aria-label="Copy password">
              <Copy className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <form id="reset-form" onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="reset-password" className="label">
              New password
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
              <input
                id="reset-password"
                type={showPassword ? "text" : "password"}
                className="input px-10 font-mono text-[13px]"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                minLength={6}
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
                aria-label="Generate password"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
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
