"use client";

import { Check, Loader2, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

export interface SectionDraft {
  id: string;
  name: string;
  code: string;
  program: string;
  semester: number;
}

export function SectionDialog({
  open,
  onClose,
  section,
}: {
  open: boolean;
  onClose: () => void;
  section?: SectionDraft | null;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const editing = Boolean(section);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [program, setProgram] = useState("");
  const [semester, setSemester] = useState("3");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(section?.name ?? "");
    setCode(section?.code ?? "");
    setProgram(section?.program ?? "");
    setSemester(String(section?.semester ?? 3));
    setError(null);
    setLoading(false);
  }, [open, section]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/sections", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editing
            ? { id: section?.id, name, code, program, semester: Number(semester) }
            : { name, code, program, semester: Number(semester) },
        ),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? `Could not ${editing ? "update" : "create"} the section.`);
        return;
      }
      toast({
        title: editing ? "Section updated" : "Section created",
        description: editing
          ? `${code.toUpperCase()} now reflects the new semester structure.`
          : `${code.toUpperCase()} is ready for subjects and accounts.`,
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
      title={editing ? "Edit section structure" : "Create a section"}
      description={
        editing
          ? "Update the programme, semester or code for this section. The change is written to the audit history."
          : "Sections group students, faculty and subjects together."
      }
      size="md"
      footer={
        <>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button type="submit" form="section-form" className="btn btn-primary btn-sm" disabled={loading}>
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Icon className="h-3.5 w-3.5" />}
            {editing ? "Save changes" : "Create section"}
          </button>
        </>
      }
    >
      <form id="section-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
          <div>
            <label htmlFor="section-name" className="label">
              Section name
            </label>
            <input
              id="section-name"
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Computer Science — Semester 3"
              maxLength={100}
              required
            />
          </div>
          <div>
            <label htmlFor="section-code" className="label">
              Short code
            </label>
            <input
              id="section-code"
              className="input font-mono uppercase"
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder="CSE-3B"
              maxLength={20}
              required
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
          <div>
            <label htmlFor="section-program" className="label">
              Programme
            </label>
            <input
              id="section-program"
              className="input"
              value={program}
              onChange={(event) => setProgram(event.target.value)}
              placeholder="B.Tech Computer Science & Engineering"
              maxLength={120}
            />
          </div>
          <div>
            <label htmlFor="section-semester" className="label">
              Semester
            </label>
            <select
              id="section-semester"
              className="input"
              value={semester}
              onChange={(event) => setSemester(event.target.value)}
            >
              {Array.from({ length: 12 }, (_, index) => index + 1).map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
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
