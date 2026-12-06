"use client";

import { CalendarPlus, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

interface SubjectOption {
  id: string;
  name: string;
  code: string;
  sectionId: string;
}

interface SectionOption {
  id: string;
  name: string;
  code: string;
}

interface DeadlineDialogProps {
  open: boolean;
  onClose: () => void;
  subjects: SubjectOption[];
  defaultDate?: string;
  defaultSectionId?: string | null;
  sections?: SectionOption[];
  onCreated?: () => void;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function localDateTime(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function DeadlineDialog({
  open,
  onClose,
  subjects,
  defaultDate,
  defaultSectionId,
  sections,
  onCreated,
}: DeadlineDialogProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueLocal, setDueLocal] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [sectionId, setSectionId] = useState(defaultSectionId ?? sections?.[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const base = defaultDate ? new Date(`${defaultDate}T23:59`) : new Date(Date.now() + 3 * 86_400_000);
    if (Number.isNaN(base.getTime())) base.setTime(Date.now() + 3 * 86_400_000);
    setTitle("");
    setDescription("");
    setSubjectId("");
    setDueLocal(localDateTime(base));
    setSectionId(defaultSectionId ?? sections?.[0]?.id ?? "");
    setError(null);
  }, [open, defaultDate, defaultSectionId, sections]);

  const visibleSubjects = useMemo(
    () => (sections?.length ? subjects.filter((subject) => subject.sectionId === sectionId) : subjects),
    [subjects, sectionId, sections?.length],
  );

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (title.trim().length < 3) {
      setError("Give the deadline a clear title.");
      return;
    }
    const dueDate = new Date(dueLocal);
    if (Number.isNaN(dueDate.getTime())) {
      setError("Choose a valid due date and time.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/deadlines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          dueAt: dueDate.toISOString(),
          subjectId: subjectId || undefined,
          sectionId: sections?.length ? sectionId : undefined,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not publish the deadline.");
        setLoading(false);
        return;
      }

      toast({ title: "Deadline published", description: "Every student in the section will see it.", tone: "success" });
      onClose();
      onCreated?.();
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Publish a class deadline"
      description="Deadlines are mandatory for students and cannot be removed by them."
      footer={
        <>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button type="submit" form="deadline-form" className="btn btn-accent btn-sm" disabled={loading}>
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CalendarPlus className="h-3.5 w-3.5" />}
            Publish deadline
          </button>
        </>
      }
    >
      <form id="deadline-form" onSubmit={handleSubmit} className="space-y-4">
        {sections?.length ? (
          <div>
            <label htmlFor="deadline-section" className="label">
              Section
            </label>
            <select
              id="deadline-section"
              className="input"
              value={sectionId}
              onChange={(event) => {
                setSectionId(event.target.value);
                setSubjectId("");
              }}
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
          <label htmlFor="deadline-title" className="label">
            Deadline title
          </label>
          <input
            id="deadline-title"
            className="input"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Assignment 4 submission"
            maxLength={140}
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="deadline-subject" className="label">
              Subject <span className="font-normal text-zinc-400">(optional)</span>
            </label>
            <select
              id="deadline-subject"
              className="input"
              value={subjectId}
              onChange={(event) => setSubjectId(event.target.value)}
            >
              <option value="">General / no subject</option>
              {visibleSubjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.code} — {subject.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="deadline-due" className="label">
              Due date & time
            </label>
            <input
              id="deadline-due"
              type="datetime-local"
              className="input"
              value={dueLocal}
              onChange={(event) => setDueLocal(event.target.value)}
              required
            />
          </div>
        </div>

        <div>
          <label htmlFor="deadline-description" className="label">
            Instructions <span className="font-normal text-zinc-400">(optional)</span>
          </label>
          <textarea
            id="deadline-description"
            className="textarea min-h-[80px]"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What exactly should students submit?"
            maxLength={500}
          />
        </div>

        {error ? (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-[12.5px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
