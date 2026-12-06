import { getCurrentUser } from "@/lib/auth";
import { mutateDb } from "@/lib/db";
import { recordAudit } from "@/lib/audit";
import { hashPassword, passwordIssues, verifyPassword } from "@/lib/password";
import { badRequest, cleanText, ok, unauthorized } from "@/lib/api";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Invalid request body.");
  }

  const { currentPassword, newPassword } = (body ?? {}) as {
    currentPassword?: unknown;
    newPassword?: unknown;
  };

  if (typeof currentPassword !== "string" || !verifyPassword(currentPassword, user.passwordHash)) {
    return badRequest("Your current password is incorrect.");
  }

  const next = typeof newPassword === "string" ? newPassword : "";
  const issue = passwordIssues(next);
  if (issue) return badRequest(issue);
  if (next === currentPassword) return badRequest("Choose a password you have not used before.");

  mutateDb((db) => {
    const record = db.users.find((item) => item.id === user.id);
    if (record) record.passwordHash = hashPassword(next);
    recordAudit(db, user, {
      action: "credentials.self_changed",
      targetType: "credentials",
      targetId: user.id,
      targetLabel: user.name,
      summary: "Changed their own sign-in password.",
    });
  });

  return ok({ ok: true, message: "Password updated." });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Invalid request body.");
  }

  const { name, email } = (body ?? {}) as { name?: unknown; email?: unknown };
  const nextName = cleanText(name, 80);
  const nextEmail = cleanText(email, 120);

  if (nextName.length < 2) return badRequest("Please enter your full name.");
  if (nextEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
    return badRequest("Enter a valid email address.");
  }

  mutateDb((db) => {
    const record = db.users.find((item) => item.id === user.id);
    if (record) {
      record.name = nextName;
      record.email = nextEmail;
    }
    recordAudit(db, user, {
      action: "user.updated",
      targetType: "user",
      targetId: user.id,
      targetLabel: nextName,
      summary: "Updated their own profile details.",
    });
  });

  return ok({ ok: true, message: "Profile updated." });
}
