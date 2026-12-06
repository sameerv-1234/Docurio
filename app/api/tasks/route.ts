import { getCurrentUser } from "@/lib/auth";
import { getDb, mutateDb, newId } from "@/lib/db";
import type { Task } from "@/lib/types";
import { badRequest, cleanText, created, isDateKey, notFound, ok, unauthorized } from "@/lib/api";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const month = new URL(request.url).searchParams.get("month");
  const tasks = getDb()
    .tasks.filter((task) => task.userId === user.id)
    .filter((task) => (month ? task.date.startsWith(month) : true))
    .sort((a, b) => a.date.localeCompare(b.date));

  return ok({ tasks });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return badRequest("Invalid request body.");
  }

  const title = cleanText(body.title, 160);
  const notes = cleanText(body.notes, 500);
  const date = body.date;
  const time = cleanText(body.time, 5);

  if (title.length < 2) return badRequest("Give your task a short title.");
  if (!isDateKey(date)) return badRequest("Choose a valid date.");
  if (time && !/^\d{2}:\d{2}$/.test(time)) return badRequest("Choose a valid time.");

  const task: Task = {
    id: newId("task"),
    userId: user.id,
    title,
    notes: notes || undefined,
    date,
    time: time || undefined,
    done: false,
    createdAt: new Date().toISOString(),
  };

  mutateDb((db) => {
    db.tasks.push(task);
  });

  return created({ task });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return badRequest("Invalid request body.");
  }

  const id = cleanText(body.id, 80);
  const task = getDb().tasks.find((item) => item.id === id);
  if (!task || task.userId !== user.id) return notFound("Task not found.");

  const updated = mutateDb((db) => {
    const record = db.tasks.find((item) => item.id === id);
    if (!record) return null;
    if (body.done !== undefined) record.done = body.done === true;
    if (body.title !== undefined) record.title = cleanText(body.title, 160) || record.title;
    if (body.notes !== undefined) record.notes = cleanText(body.notes, 500) || undefined;
    if (body.time !== undefined) record.time = cleanText(body.time, 5) || undefined;
    if (isDateKey(body.date)) record.date = body.date;
    return record;
  });

  return ok({ task: updated });
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const id = new URL(request.url).searchParams.get("id");
  if (!id) return badRequest("A task id is required.");

  const task = getDb().tasks.find((item) => item.id === id);
  if (!task || task.userId !== user.id) return notFound("Task not found.");

  mutateDb((db) => {
    db.tasks = db.tasks.filter((item) => item.id !== id);
  });

  return ok({ ok: true, id });
}
