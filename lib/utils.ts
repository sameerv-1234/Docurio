export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function formatBytes(bytes: number): string {
  if (!bytes) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatNumber(value: number): string {
  if (value >= 1000) return `${(value / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(value);
}

export function formatDate(input: string | Date, opts: Intl.DateTimeFormatOptions = {}): string {
  const date = typeof input === "string" ? new Date(input) : input;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    ...opts,
  }).format(date);
}

export function formatDateTime(input: string | Date): string {
  const date = typeof input === "string" ? new Date(input) : input;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function relativeTime(input: string | Date): string {
  const date = typeof input === "string" ? new Date(input) : input;
  const diff = date.getTime() - Date.now();
  const abs = Math.abs(diff);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;

  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (abs < hour) return rtf.format(Math.round(diff / minute), "minute");
  if (abs < day) return rtf.format(Math.round(diff / hour), "hour");
  if (abs < 7 * day) return rtf.format(Math.round(diff / day), "day");
  return formatDate(date, { year: "numeric" });
}

export function deadlineCountdown(input: string): { label: string; urgent: boolean; overdue: boolean } {
  const due = new Date(input);
  const now = Date.now();
  const diff = due.getTime() - now;
  const days = Math.ceil(diff / 86_400_000);
  if (diff < 0) return { label: "Overdue", urgent: true, overdue: true };
  if (days <= 1) {
    const hours = Math.max(1, Math.ceil(diff / 3_600_000));
    return { label: hours <= 24 ? `${hours}h left` : "Due soon", urgent: true, overdue: false };
  }
  if (days <= 7) return { label: `${days}d left`, urgent: days <= 3, overdue: false };
  return { label: formatDate(due), urgent: false, overdue: false };
}

export function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseDateKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1);
}

export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function buildMonthGrid(date: Date): Array<{ date: Date; key: string; inMonth: boolean; today: boolean }> {
  const first = startOfMonth(date);
  const offset = first.getDay();
  const start = new Date(first);
  start.setDate(first.getDate() - offset);

  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    return {
      date: day,
      key: dateKey(day),
      inMonth: day.getMonth() === date.getMonth(),
      today: dateKey(day) === dateKey(new Date()),
    };
  });
}

export function stripFileExtension(name: string): string {
  return name.replace(/\.[^/.]+$/, "");
}

export function safeFilename(name: string): string {
  return name.replace(/[^\w.\- ()]/g, "_").slice(0, 140);
}
