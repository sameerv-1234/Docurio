import type { Metadata } from "next";
import { Settings2 } from "lucide-react";
import { requireUser, toPublicUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getSection } from "@/lib/data";
import { PageHeader } from "@/components/page-header";
import { SetBreadcrumbs } from "@/components/nav/breadcrumbs";
import { AccountSettings } from "@/components/account/account-settings";

export const metadata: Metadata = { title: "Account" };

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await requireUser();
  const db = getDb();
  const section = getSection(user.sectionId);

  const facts = {
    uploads: db.documents.filter((doc) => doc.uploaderId === user.id).length,
    annotations: db.annotations.filter((annotation) => annotation.userId === user.id).length,
    tasks: db.tasks.filter((task) => task.userId === user.id).length,
    documents: db.documents.filter((doc) =>
      user.role === "admin" ? true : doc.sectionId === user.sectionId,
    ).length,
  };

  return (
    <div className="animate-fade-up">
      <SetBreadcrumbs items={[{ label: "Workspace", href: "/dashboard" }, { label: "Account" }]} />

      <PageHeader
        eyebrow={
          <>
            <Settings2 className="h-3.5 w-3.5" />
            Personal settings
            {section ? (
              <>
                <span className="h-2.5 w-px bg-zinc-200 dark:bg-zinc-700" />
                <span className="text-slate-500 dark:text-zinc-400">{section.code}</span>
              </>
            ) : null}
          </>
        }
        title="Account settings"
        description="Update your profile, change the password assigned to you, and choose how DOCURIO looks on this device."
      />

      <div className="mt-6">
        <AccountSettings
          viewer={toPublicUser(user)}
          sectionLabel={section ? section.name : null}
          joined={user.createdAt}
          facts={facts}
        />
      </div>
    </div>
  );
}
