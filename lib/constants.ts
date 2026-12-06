import type { Role } from "./types";

export const CATEGORIES = [
  {
    id: "assignments" as const,
    label: "Assignments",
    short: "Assignments",
    description: "Submitted work, briefs and grading rubrics.",
  },
  {
    id: "notes" as const,
    label: "Notes",
    short: "Notes",
    description: "PDFs shared by faculty and class representatives.",
  },
  {
    id: "question-banks" as const,
    label: "Question Banks & PYQs",
    short: "Q-Banks",
    description: "Previous year papers and curated question banks.",
  },
];

export const ROLE_META: Record<
  Role,
  { label: string; short: string; chip: string; dot: string; order: number }
> = {
  admin: {
    label: "Administrator",
    short: "Admin",
    chip: "bg-violet-50 text-violet-700 ring-violet-200/70 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-500/20",
    dot: "bg-violet-500",
    order: 0,
  },
  teacher: {
    label: "Faculty",
    short: "Teacher",
    chip: "bg-indigo-50 text-indigo-700 ring-indigo-200/70 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/20",
    dot: "bg-indigo-500",
    order: 1,
  },
  cr: {
    label: "Class Representative",
    short: "CR",
    chip: "bg-amber-50 text-amber-700 ring-amber-200/70 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/20",
    dot: "bg-amber-500",
    order: 2,
  },
  student: {
    label: "Student",
    short: "Student",
    chip: "bg-emerald-50 text-emerald-700 ring-emerald-200/70 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/20",
    dot: "bg-emerald-500",
    order: 3,
  },
};

export const SUBJECT_COLORS = [
  { id: "slate", from: "#64748b", to: "#475569", soft: "bg-slate-500" },
  { id: "indigo", from: "#6366f1", to: "#8b5cf6", soft: "bg-indigo-500" },
  { id: "emerald", from: "#10b981", to: "#14b8a6", soft: "bg-emerald-500" },
  { id: "amber", from: "#f59e0b", to: "#f97316", soft: "bg-amber-500" },
  { id: "sky", from: "#0ea5e9", to: "#6366f1", soft: "bg-sky-500" },
  { id: "rose", from: "#f43f5e", to: "#ec4899", soft: "bg-rose-500" },
  { id: "violet", from: "#8b5cf6", to: "#d946ef", soft: "bg-violet-500" },
];

export function getSubjectPalette(id: string) {
  return SUBJECT_COLORS.find((color) => color.id === id) ?? SUBJECT_COLORS[0];
}

export const HIGHLIGHT_COLORS = [
  { id: "amber", value: "#fbbf24", label: "Amber" },
  { id: "lime", value: "#a3e635", label: "Lime" },
  { id: "sky", value: "#38bdf8", label: "Sky" },
  { id: "pink", value: "#f472b6", label: "Pink" },
  { id: "violet", value: "#a78bfa", label: "Violet" },
];

export const NOTE_COLORS = [
  { id: "amber", value: "#fbbf24", label: "Amber" },
  { id: "lime", value: "#a3e635", label: "Lime" },
  { id: "sky", value: "#38bdf8", label: "Sky" },
  { id: "pink", value: "#f472b6", label: "Pink" },
  { id: "violet", value: "#a78bfa", label: "Violet" },
];

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
