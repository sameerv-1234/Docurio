import { cn, initials } from "@/lib/utils";

const TONES = [
  "bg-slate-700 text-white",
  "bg-slate-600 text-white",
  "bg-slate-800 text-white",
  "bg-zinc-600 text-white",
  "bg-stone-600 text-white",
  "bg-neutral-700 text-white",
];

const SIZES = {
  xs: "h-6 w-6 text-[9px]",
  sm: "h-8 w-8 text-[11px]",
  md: "h-9 w-9 text-xs",
  lg: "h-11 w-11 text-sm",
  xl: "h-14 w-14 text-base",
};

interface AvatarProps {
  name: string;
  size?: keyof typeof SIZES;
  className?: string;
  ring?: boolean;
}

export function Avatar({ name, size = "md", className, ring }: AvatarProps) {
  const hash = Array.from(name).reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const tone = TONES[hash % TONES.length];

  return (
    <span
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold tracking-wide",
        tone,
        SIZES[size],
        ring && "ring-2 ring-white dark:ring-zinc-900",
        className,
      )}
      aria-hidden
    >
      {initials(name) || "?"}
    </span>
  );
}
