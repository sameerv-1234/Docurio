import fs from "node:fs/promises";
import path from "node:path";
import { getCurrentUser } from "@/lib/auth";
import { UPLOADS_DIR, mutateDb } from "@/lib/db";
import { getDocumentForUser } from "@/lib/data";
import { notFound, unauthorized } from "@/lib/api";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const doc = getDocumentForUser(id, user);
  if (!doc) return notFound("Document not found.");

  const url = new URL(request.url);
  const download = url.searchParams.get("mode") === "download";

  let buffer: Buffer;
  try {
    buffer = await fs.readFile(path.join(UPLOADS_DIR, doc.storedName));
  } catch {
    return notFound("The stored file is missing. Ask faculty to re-upload it.");
  }

  if (download) {
    mutateDb((db) => {
      const record = db.documents.find((item) => item.id === id);
      if (record) record.downloads += 1;
    });
  }

  const encoded = encodeURIComponent(doc.filename);
  const asciiFallback = doc.filename.replace(/[^\x20-\x7E]/g, "_").replace(/"/g, "");

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(buffer.byteLength),
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
