import { Activity, CheckCircle2, Target, TrendingUp } from "lucide-react";
import type { PerformanceSummary } from "@/lib/data";
import { cn } from "@/lib/utils";

function linePath(points: Array<{ x: number; y: number }>): string {
  return points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
}

export function PerformanceCard({
  performance,
  className,
}: {
  performance: PerformanceSummary;
  className?: string;
}) {
  const width = 320;
  const height = 108;
  const pad = 6;
  const values = performance.points;
  const denominator = Math.max(1, values.length - 1);
  const coords = values
    .map((point, index) => ({
      x: pad + (index / denominator) * (width - pad * 2),
      y:
        point.quizAverage === null
          ? null
          : height - pad - (Math.min(100, Math.max(0, point.quizAverage)) / 100) * (height - pad * 2),
    }))
    .filter((point): point is { x: number; y: number } => point.y !== null);

  const path = coords.length ? linePath(coords) : "";
  const area = coords.length
    ? `${path} L${coords[coords.length - 1].x.toFixed(1)},${height - pad} L${coords[0].x.toFixed(1)},${height - pad} Z`
    : "";
  const maxSubmissions = Math.max(1, ...values.map((point) => point.submissions));

  return (
    <section className={cn("card overflow-hidden", className)}>
      <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-zinc-800">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-500 dark:border-zinc-700 dark:text-zinc-400">
            <Activity className="h-3.5 w-3.5" />
          </span>
          <div>
            <h2 className="text-[13px] font-semibold text-slate-900 dark:text-zinc-100">Performance</h2>
            <p className="text-[10.5px] text-slate-400 dark:text-zinc-500">
              Quiz scores and assignment submissions · last 6 weeks
            </p>
          </div>
        </div>
        <span className="rounded border border-slate-200 px-1.5 py-0.5 text-[9.5px] font-medium uppercase tracking-[0.08em] text-slate-500 dark:border-zinc-700 dark:text-zinc-400">
          {performance.scope === "personal" ? "You" : "Section"}
        </span>
      </div>

      <div className="grid gap-4 p-4 sm:grid-cols-[1fr_170px]">
        <div className="min-w-0">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-slate-400 dark:text-zinc-500">
                Quiz average
              </p>
              <p className="mt-1 text-[30px] font-semibold leading-none tracking-[-0.04em] text-slate-900 tabular-nums dark:text-white">
                {performance.quizAverage}
                <span className="text-[15px] font-medium text-slate-400 dark:text-zinc-500">%</span>
              </p>
            </div>
            <span className="mb-0.5 inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">
              <TrendingUp className="h-2.5 w-2.5" />
              {performance.quizzesTaken} attempt{performance.quizzesTaken === 1 ? "" : "s"}
            </span>
          </div>

          <div className="relative mt-3">
            <svg viewBox={`0 0 ${width} ${height}`} className="h-[108px] w-full" role="img" aria-label="Quiz average over the last six weeks">
              {[0, 25, 50, 75, 100].map((tick) => {
                const y = height - pad - (tick / 100) * (height - pad * 2);
                return (
                  <line
                    key={tick}
                    x1={pad}
                    x2={width - pad}
                    y1={y}
                    y2={y}
                    className="stroke-slate-200 dark:stroke-zinc-800"
                    strokeWidth="1"
                    strokeDasharray={tick === 0 ? undefined : "2 4"}
                  />
                );
              })}
              {area ? <path d={area} className="fill-slate-900/[0.06] dark:fill-white/[0.07]" /> : null}
              {path ? (
                <path
                  d={path}
                  fill="none"
                  className="stroke-slate-900 dark:stroke-zinc-100"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : null}
              {coords.map((point, index) => (
                <circle
                  key={index}
                  cx={point.x}
                  cy={point.y}
                  r="2.4"
                  className="fill-white stroke-slate-900 dark:fill-zinc-950 dark:stroke-zinc-100"
                  strokeWidth="1.6"
                />
              ))}
            </svg>
            {!coords.length ? (
              <p className="absolute inset-0 flex items-center justify-center text-[10.5px] text-slate-400 dark:text-zinc-500">
                No scored quizzes in this window yet
              </p>
            ) : null}
          </div>

          <div className="mt-1 flex justify-between text-[9px] tabular-nums text-slate-400 dark:text-zinc-500">
            {values.map((point) => (
              <span key={point.label}>{point.label}</span>
            ))}
          </div>
        </div>

        <div className="space-y-2.5 border-t border-slate-100 pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0 dark:border-zinc-800">
          <Metric
            label="Quizzes taken"
            value={performance.quizzesTaken}
            hint={`${performance.quizzesAvailable} available`}
            icon={CheckCircle2}
          />
          <Metric
            label="Assignments"
            value={performance.assignmentsSubmitted}
            hint={`${performance.assignmentsDue} expected`}
            icon={Target}
          />
          <Metric
            label="On-time rate"
            value={`${performance.onTimeRate}%`}
            hint="submitted before deadline"
            icon={TrendingUp}
          />
        </div>
      </div>

      <div className="border-t border-slate-200 px-4 py-3 dark:border-zinc-800">
        <div className="flex items-center justify-between">
          <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-slate-400 dark:text-zinc-500">
            Submission cadence
          </p>
          <p className="text-[9.5px] text-slate-400 dark:text-zinc-500">assignments per week</p>
        </div>
        <div className="mt-2 flex h-9 items-end gap-1.5">
          {values.map((point) => (
            <div key={point.label} className="group/bar relative flex h-full flex-1 items-end">
              <div
                className="w-full bg-slate-200 transition-colors group-hover/bar:bg-slate-400 dark:bg-zinc-800 dark:group-hover/bar:bg-zinc-600"
                style={{ height: `${Math.max(4, (point.submissions / maxSubmissions) * 100)}%` }}
              />
              <span className="pointer-events-none absolute bottom-full left-1/2 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded bg-zinc-900 px-1.5 py-0.5 text-[9px] text-white group-hover/bar:block dark:bg-white dark:text-zinc-900">
                {point.submissions} · {point.quizAverage === null ? "no quiz" : `${point.quizAverage}%`}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Metric({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  hint: string;
  icon: typeof Target;
}) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[10.5px] font-medium text-slate-500 dark:text-zinc-400">
          <Icon className="h-3 w-3" />
          {label}
        </span>
        <span className="text-[13px] font-semibold tabular-nums text-slate-900 dark:text-white">{value}</span>
      </div>
      <p className="mt-0.5 text-right text-[9.5px] text-slate-400 dark:text-zinc-500">{hint}</p>
    </div>
  );
}
