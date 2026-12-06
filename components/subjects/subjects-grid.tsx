"use client";

import { LayoutGrid, Search, SearchX, SlidersHorizontal } from "lucide-react";
import { useMemo, useState } from "react";
import type { SubjectCard as SubjectCardData } from "@/lib/data";
import { SubjectCard } from "@/components/subjects/subject-card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

interface SubjectsGridProps {
  subjects: SubjectCardData[];
  sectionCodes: Record<string, string>;
  showSection?: boolean;
  emptyAction?: React.ReactNode;
}

export function SubjectsGrid({ subjects, sectionCodes, showSection, emptyAction }: SubjectsGridProps) {
  const [query, setQuery] = useState("");
  const [sectionFilter, setSectionFilter] = useState("all");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return subjects.filter((subject) => {
      const matchesQuery =
        !needle ||
        subject.name.toLowerCase().includes(needle) ||
        subject.code.toLowerCase().includes(needle) ||
        (sectionCodes[subject.sectionId] ?? "").toLowerCase().includes(needle);
      const matchesSection = sectionFilter === "all" || subject.sectionId === sectionFilter;
      return matchesQuery && matchesSection;
    });
  }, [subjects, query, sectionFilter, sectionCodes]);

  const sectionOptions = useMemo(() => {
    const unique = new Map<string, string>();
    for (const subject of subjects) {
      const code = sectionCodes[subject.sectionId];
      if (code) unique.set(subject.sectionId, code);
    }
    return Array.from(unique.entries());
  }, [subjects, sectionCodes]);

  return (
    <div>
      <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-[300px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search subjects or codes…"
            className="input h-9 pl-9 text-[12.5px]"
            aria-label="Search subjects"
          />
        </div>

        {showSection && sectionOptions.length > 1 ? (
          <div className="relative">
            <SlidersHorizontal className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
            <select
              value={sectionFilter}
              onChange={(event) => setSectionFilter(event.target.value)}
              className="input h-9 pl-9 pr-8 text-[12.5px] sm:w-[160px]"
              aria-label="Filter by section"
            >
              <option value="all">All sections</option>
              {sectionOptions.map(([id, code]) => (
                <option key={id} value={id}>
                  {code}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 dark:text-zinc-500 sm:ml-auto">
          <LayoutGrid className="h-3.5 w-3.5" />
          <span className="tabular-nums">
            {filtered.length} of {subjects.length}
          </span>
          <span className="hidden sm:inline">folders</span>
        </div>
      </div>

      {filtered.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-2 2xl:grid-cols-3">
          {filtered.map((subject) => (
            <SubjectCard
              key={subject.id}
              subject={subject}
              sectionCode={showSection ? sectionCodes[subject.sectionId] : undefined}
            />
          ))}
        </div>
      ) : (
        <div className="card">
          <EmptyState
            icon={query ? SearchX : LayoutGrid}
            title={query ? "No folders match that search" : "No subjects yet"}
            description={
              query
                ? "Try a subject name, a course code like CS301, or a section code."
                : "Your faculty or administrator will publish subjects for this section soon."
            }
            action={
              query ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setSectionFilter("all");
                  }}
                  className={cn("btn btn-secondary btn-sm")}
                >
                  Clear search
                </button>
              ) : (
                emptyAction
              )
            }
          />
        </div>
      )}
    </div>
  );
}
