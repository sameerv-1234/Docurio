import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurrentUser, requireUser } from "@/lib/auth";
import { getAnnotationsFor, getDocumentForUser } from "@/lib/data";
import { PdfStudio } from "@/components/viewer/pdf-studio";
import { SetBreadcrumbs } from "@/components/nav/breadcrumbs";

export const metadata: Metadata = { title: "Viewer" };

export default async function ViewerPage({ params }: { params: Promise<{ documentId: string }> }) {
  const user = await requireUser();
  const { documentId } = await params;
  const doc = getDocumentForUser(documentId, user);
  if (!doc) notFound();

  const annotations = getAnnotationsFor(documentId, user);
  const canPublish = user.role === "teacher" || user.role === "admin";

  return (
    <>
      <SetBreadcrumbs
        items={[
          { label: "Workspace", href: "/dashboard" },
          { label: "Subjects", href: "/subjects" },
          { label: doc.subjectName, href: `/subjects/${doc.subjectId}` },
          { label: doc.title },
        ]}
      />
      <PdfStudio
        document={doc}
        initialAnnotations={annotations}
        viewer={{ id: user.id, name: user.name, role: user.role, sectionId: user.sectionId }}
        canPublish={canPublish}
        backHref={`/subjects/${doc.subjectId}`}
      />
    </>
  );
}
