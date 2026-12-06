"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className, withLabel = false }: { className?: string; withLabel?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={cn(
        withLabel
          ? "btn btn-secondary h-9 w-full justify-start px-3 text-[13px]"
          : "icon-btn relative overflow-hidden",
        className,
      )}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to day mode" : "Switch to night mode"}
    >
      <span className="relative flex h-4 w-4 items-center justify-center">
        <Sun
          className={cn(
            "absolute h-[17px] w-[17px] transition-all duration-300",
            isDark ? "rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100",
          )}
        />
        <Moon
          className={cn(
            "absolute h-[16px] w-[16px] transition-all duration-300",
            isDark ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-0 opacity-0",
          )}
        />
      </span>
      {withLabel ? (
        <span className="ml-2.5 flex flex-1 items-center justify-between">
          <span>{isDark ? "Night mode" : "Day mode"}</span>
          <span className="text-[10px] uppercase tracking-wider text-zinc-400">{isDark ? "On" : "Off"}</span>
        </span>
      ) : null}
    </button>
  );
}
