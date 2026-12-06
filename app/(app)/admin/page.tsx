import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { requireRole, toPublicUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getAuditLog, getSections, getSubjectsForUser } from "@/lib/data";
import type { Role } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { SetBreadcrumbs } from "@/components/nav/breadcrumbs";
import { AdminPanel } from "@/components/admin/admin-panel";

export const metadata: Metadata = { title: "Admin console" };

export const dynamic = "force-dynamic";

const ROLE_ORDER: Record<Role, number> = { admin: 0, teacher: 1, cr: 2, student: 3 };

export default async function AdminPage() {
  const user = await requireRole(["admin"]);
  const sections = getSections();
  const subjects = getSubjectsForUser(user);
  const audit = getAuditLog(300);

  const users = [...getDb().users]
    .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.name.localeCompare(b.name))
    .map(toPublicUser);

  return (
    <div className="animate-fade-up">
      <SetBreadcrumbs items={[{ label: "Workspace", href: "/dashboard" }, { label: "Admin console" }]} />

      <PageHeader
        eyebrow={
          <>
            <ShieldCheck className="h-3.5 w-3.5" />
            Institution
            <span className="h-2.5 w-px bg-slate-200 dark:bg-zinc-700" />
            <span className="text-slate-500 dark:text-zinc-400">Full access</span>
          </>
        }
        title="Admin console"
        description="Provision accounts and credentials, shape sections and subjects, and review the append-only audit history across the institution."
      />

      <div className="mt-6">
        <AdminPanel
          users={users}
          sections={sections}
          subjects={subjects}
          audit={audit}
          currentUserId={user.id}
        />
      </div>
    </div>
  );
}
