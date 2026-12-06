"use client";

import { Check, Loader2, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { SUBJECT_COLORS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { SectionOption } from "@/components/admin/user-dialog";

export interface SubjectDraft {
  id: string;
  name: string;
  code: string;
  color: string;
  sectionId: string;
}

export function SubjectDialog({
  open,
  onClose,
  sections,
  fixedSectionId,
  subject,
}: {
  open: boolean;
  onClose: () => void;
  sections?: SectionOption[];
  fixedSectionId?: string | null;
  subject?: SubjectDraft | null;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const editing = Boolean(subject);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [sectionId, setSectionId] = useState(fixedSectionId ?? sections?.[0]?.id ?? "");
  const [color, setColor] = useState("slate");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(subject?.name ?? "");
    setCode(subject?.code ?? "");
    setSectionId(subject?.sectionId ?? fixedSectionId ?? sections?.[0]?.id ?? "");
    setColor(subject?.color ?? "slate");
    setError(null);
    setLoading(false);
  }, [open, fixedSectionId, sections, subject]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/subjects", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editing
            ? { id: subject?.id, name, code, color }
            : { name, code, sectionId, color },
        ),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? `Could not ${editing ? "update" : "create"} the subject.`);
        return;
      }
      toast({
        title: editing ? "Subject updated" : "Subject added",
        description: editing
          ? `${name} has been saved.`
          : `${name} now has three folders ready for PDFs.`,
        tone: "success",
      });
      onClose();
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const Icon = editing ? Check : Plus;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Edit subject" : "Add a subject"}
      description="Every subject gets Assignments, Notes and Question Banks folders automatically."
      size="md"
      footer={
        <>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button type="submit" form="subject-form" className="btn btn-primary btn-sm" disabled={loading}>
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Icon className="h-3.5 w-3.5" />}
            {editing ? "Save subject" : "Add subject"}
          </button>
        </>
      }
    >
      <form id="subject-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_130px]">
          <div>
            <label htmlFor="subject-name" className="label">
              Subject name
            </label>
            <input
              id="subject-name"
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Theory of Computation"
              maxLength={120}
              required
            />
          </div>
          <div>
            <label htmlFor="subject-code" className="label">
              Course code
            </label>
            <input
              id="subject-code"
              className="input font-mono uppercase"
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder="CS305"
              maxLength={20}
              required
            />
          </div>
        </div>

        {sections?.length && !fixedSectionId && !editing ? (
          <div>
            <label htmlFor="subject-section" className="label">
              Section
            </label>
            <select
              id="subject-section"
              className="input"
              value={sectionId}
              onChange={(event) => setSectionId(event.target.value)}
              required
            >
              {sections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.code} — {section.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div>
          <span className="label">Folder tone</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {SUBJECT_COLORS.map((palette) => (
              <button
                key={palette.id}
                type="button"
                onClick={() => setColor(palette.id)}
                className={cn(
                  "h-7 w-7 rounded border-2 transition",
                  color === palette.id
                    ? "border-slate-900 dark:border-white"
                    : "border-transparent hover:border-slate-300 dark:hover:border-zinc-600",
                )}
                style={{ background: palette.from }}
                aria-label={palette.id}
                title={palette.id}
              />
            ))}
          </div>
        </div>

        {error ? (
          <p className="border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
