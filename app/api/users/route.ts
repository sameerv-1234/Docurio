import { getCurrentUser, toPublicUser } from "@/lib/auth";
import { getDb, mutateDb, newId } from "@/lib/db";
import { hashPassword, passwordIssues } from "@/lib/password";
import { recordAudit } from "@/lib/audit";
import type { PublicUser } from "@/lib/auth";
import type { Role, User } from "@/lib/types";
import { badRequest, cleanText, created, forbidden, notFound, ok, unauthorized } from "@/lib/api";

export const runtime = "nodejs";

const CREATABLE: Role[] = ["teacher", "cr", "student"];
const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,31}$/;

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const db = getDb();
  const users =
    user.role === "admin"
      ? db.users
      : db.users.filter((person) => person.sectionId === user.sectionId);

  const roleOrder: Record<Role, number> = { admin: 0, teacher: 1, cr: 2, student: 3 };
  const roster: PublicUser[] = [...users]
    .sort((a, b) => roleOrder[a.role] - roleOrder[b.role] || a.name.localeCompare(b.name))
    .map(toPublicUser);

  return ok({ users: roster });
}

export async function POST(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return unauthorized();
  if (actor.role !== "admin") {
    return forbidden("Only administrators can create accounts and issue credentials.");
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return badRequest("Invalid request body.");
  }

  const name = cleanText(body.name, 80);
  const username = cleanText(body.username, 32).toLowerCase();
  const role = cleanText(body.role, 20) as Role;
  const password = typeof body.password === "string" ? body.password : "";
  const email = cleanText(body.email, 120);
  const sectionId = cleanText(body.sectionId, 80) || null;
  const title = cleanText(body.title, 80);

  if (name.length < 2) return badRequest("Enter the person's full name.");
  if (!USERNAME_RE.test(username)) {
    return badRequest("Username must be 3–32 characters: lowercase letters, numbers, dots, dashes or underscores.");
  }
  if (!CREATABLE.includes(role)) return badRequest("Choose a valid role.");
  const issue = passwordIssues(password);
  if (issue) return badRequest(issue);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return badRequest("Enter a valid email address.");

  const db = getDb();
  if (db.users.some((person) => person.username.toLowerCase() === username)) {
    return badRequest("That username is already taken.");
  }
  if (!sectionId) return badRequest("Assign the account to a section.");
  if (!db.sections.some((section) => section.id === sectionId)) return badRequest("That section does not exist.");

  const newUser: User = {
    id: newId("usr"),
    name,
    username,
    email: email || `${username}@docurio.edu`,
    role,
    sectionId,
    title: title || undefined,
    passwordHash: hashPassword(password),
    createdAt: new Date().toISOString(),
  };

  mutateDb((record) => {
    record.users.push(newUser);
    const section = record.sections.find((item) => item.id === sectionId);
    recordAudit(record, actor, {
      action: "user.created",
      targetType: "user",
      targetId: newUser.id,
      targetLabel: newUser.name,
      summary: `Created a ${role} account for ${section?.code ?? "a section"}.`,
      metadata: { role, section: section?.code ?? sectionId },
    });
  });

  return created({ user: toPublicUser(newUser), temporaryPassword: password });
}

export async function PATCH(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return unauthorized();

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return badRequest("Invalid request body.");
  }

  const id = cleanText(body.id, 80);
  if (!id) return badRequest("A user id is required.");
  const target = getDb().users.find((person) => person.id === id);
  if (!target) return notFound("That account no longer exists.");

  /* Teachers may only promote a student in their section to CR, or return a
     CR to student. Credentials, names and section moves stay with admins. */
  if (actor.role === "teacher") {
    if (actor.sectionId !== target.sectionId) return forbidden("That account is outside your section.");
    const keys = Object.keys(body).filter((key) => key !== "id");
    if (keys.some((key) => key !== "role")) {
      return forbidden("Faculty can only assign or remove class representatives.");
    }
    const nextRole = cleanText(body.role, 20) as Role;
    if (nextRole !== "cr" && nextRole !== "student") {
      return forbidden("Faculty can only toggle the class representative role.");
    }
    if (target.role !== "student" && target.role !== "cr") {
      return forbidden("Only student accounts can be made class representatives.");
    }

    const updated = mutateDb((record) => {
      const person = record.users.find((item) => item.id === id);
      if (!person) return null;
      person.role = nextRole;
      recordAudit(record, actor, {
        action: "user.role_changed",
        targetType: "user",
        targetId: person.id,
        targetLabel: person.name,
        summary: nextRole === "cr" ? "Assigned a class representative." : "Removed the class representative role.",
        metadata: { from: target.role, to: nextRole },
      });
      return toPublicUser(person);
    });

    return ok({ user: updated, message: nextRole === "cr" ? "Class representative assigned." : "Class representative removed." });
  }

  if (actor.role !== "admin") return forbidden("Only administrators can manage accounts.");

  const password = typeof body.password === "string" ? body.password : null;
  if (password !== null) {
    const issue = passwordIssues(password);
    if (issue) return badRequest(issue);
  }

  const name = cleanText(body.name, 80);
  const email = cleanText(body.email, 120);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return badRequest("Enter a valid email address.");

  const result = mutateDb((record) => {
    const user = record.users.find((person) => person.id === id);
    if (!user) return null;

    const changes: string[] = [];
    if (password) {
      user.passwordHash = hashPassword(password);
      recordAudit(record, actor, {
        action: "credentials.password_reset",
        targetType: "credentials",
        targetId: user.id,
        targetLabel: user.name,
        summary: "Issued a new sign-in password.",
        metadata: { role: user.role, section: user.sectionId ?? "none" },
      });
    }
    if (name.length >= 2 && name !== user.name) {
      user.name = name;
      changes.push("name");
    }
    if (email && email !== user.email) {
      user.email = email;
      changes.push("email");
    }
    if (body.role !== undefined) {
      const nextRole = cleanText(body.role, 20) as Role;
      if (CREATABLE.includes(nextRole) && nextRole !== user.role) {
        changes.push("role");
        user.role = nextRole;
      }
    }
    if (body.sectionId !== undefined) {
      const nextSection = cleanText(body.sectionId, 80) || null;
      if (nextSection !== user.sectionId) {
        if (nextSection && !record.sections.some((section) => section.id === nextSection)) {
          return { error: "That section does not exist." } as const;
        }
        changes.push("section");
        user.sectionId = nextSection;
      }
    }

    if (changes.length) {
      const section = record.sections.find((item) => item.id === user.sectionId);
      recordAudit(record, actor, {
        action: changes.includes("section") ? "user.section_changed" : "user.updated",
        targetType: "user",
        targetId: user.id,
        targetLabel: user.name,
        summary: `Updated ${changes.join(", ")} for this account.`,
        metadata: { fields: changes.join(","), section: section?.code ?? "none" },
      });
    }

    return { user: toPublicUser(user) } as const;
  });

  if (result && "error" in result && result.error) return badRequest(result.error);
  return ok({
    user: result && "user" in result ? result.user : null,
    message: password ? "Password reset." : "Account updated.",
  });
}

export async function DELETE(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return unauthorized();
  if (actor.role !== "admin") {
    return forbidden("Only administrators can remove accounts.");
  }

  const id = new URL(request.url).searchParams.get("id");
  if (!id) return badRequest("An account id is required.");
  if (id === actor.id) return badRequest("You cannot remove your own account.");

  const target = getDb().users.find((person) => person.id === id);
  if (!target) return notFound("That account no longer exists.");

  mutateDb((db) => {
    db.users = db.users.filter((person) => person.id !== id);
    db.tasks = db.tasks.filter((task) => task.userId !== id);
    recordAudit(db, actor, {
      action: "user.removed",
      targetType: "user",
      targetId: target.id,
      targetLabel: target.name,
      summary: `Removed a ${target.role} account.`,
      metadata: { role: target.role, section: target.sectionId ?? "none" },
    });
  });

  return ok({ ok: true, id });
}
