import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { canUploadTo, requireUser } from "@/lib/auth";
import { getDocumentsForSubject, getSection, getSubjectForUser, getSectionTeachers } from "@/lib/data";
import { SubjectWorkspace } from "@/components/subjects/subject-workspace";
import { SetBreadcrumbs } from "@/components/nav/breadcrumbs";

export const metadata: Metadata = { title: "Subject" };

export default async function SubjectPage({ params }: { params: Promise<{ subjectId: string }> }) {
  const user = await requireUser();
  const { subjectId } = await params;
  const subject = getSubjectForUser(subjectId, user);
  if (!subject) notFound();

  const section = getSection(subject.sectionId);
  const documents = getDocumentsForSubject(subject.id);
  const teachers = getSectionTeachers(subject.sectionId).map((teacher) => teacher.name);
  const canUpload = canUploadTo(user, subject.sectionId);

  return (
    <>
      <SetBreadcrumbs
        items={[
          { label: "Workspace", href: "/dashboard" },
          { label: "Subjects", href: "/subjects" },
          { label: subject.name },
        ]}
      />
      <SubjectWorkspace
        subject={subject}
        section={section}
        documents={documents}
        teachers={teachers}
        viewer={{ id: user.id, name: user.name, role: user.role, sectionId: user.sectionId }}
        canUpload={canUpload}
      />
    </>
  );
}
