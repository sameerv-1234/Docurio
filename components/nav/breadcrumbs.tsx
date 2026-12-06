"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export interface Crumb {
  label: string;
  href?: string;
}

interface BreadcrumbContextValue {
  crumbs: Crumb[] | null;
  setCrumbs: (crumbs: Crumb[] | null) => void;
}

const BreadcrumbContext = createContext<BreadcrumbContextValue | null>(null);

export function BreadcrumbProvider({ children }: { children: React.ReactNode }) {
  const [crumbs, setCrumbsState] = useState<Crumb[] | null>(null);
  const setCrumbs = useCallback((next: Crumb[] | null) => setCrumbsState(next), []);
  const value = useMemo(() => ({ crumbs, setCrumbs }), [crumbs, setCrumbs]);
  return <BreadcrumbContext.Provider value={value}>{children}</BreadcrumbContext.Provider>;
}

export function useBreadcrumbs(): BreadcrumbContextValue {
  const context = useContext(BreadcrumbContext);
  if (!context) throw new Error("useBreadcrumbs must be used within BreadcrumbProvider");
  return context;
}

export function SetBreadcrumbs({ items }: { items: Crumb[] }) {
  const { setCrumbs } = useBreadcrumbs();
  const serialized = JSON.stringify(items);

  useEffect(() => {
    setCrumbs(JSON.parse(serialized) as Crumb[]);
  }, [serialized, setCrumbs]);

  return null;
}
