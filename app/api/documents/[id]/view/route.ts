import { getCurrentUser } from "@/lib/auth";
import { mutateDb } from "@/lib/db";
import { getDocumentForUser } from "@/lib/data";
import { notFound, ok, unauthorized } from "@/lib/api";

export const runtime = "nodejs";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const doc = getDocumentForUser(id, user);
  if (!doc) return notFound("Document not found.");

  const views = mutateDb((db) => {
    const record = db.documents.find((item) => item.id === id);
    if (record) record.views += 1;
    return record?.views ?? doc.views + 1;
  });

  return ok({ views });
}
