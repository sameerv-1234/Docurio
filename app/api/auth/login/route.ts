import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  createSessionToken,
  findUserByUsername,
  sessionCookieOptions,
  toPublicUser,
} from "@/lib/auth";
import { getDb } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { badRequest, cleanText } from "@/lib/api";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Invalid request body.");
  }

  const { username, password } = (body ?? {}) as { username?: unknown; password?: unknown };
  const handle = cleanText(username, 80);
  const secret = typeof password === "string" ? password : "";

  if (!handle || !secret) return badRequest("Enter your username and password.");

  const user = findUserByUsername(handle);
  if (!user || !verifyPassword(secret, user.passwordHash)) {
    return NextResponse.json({ error: "Those credentials do not match our records." }, { status: 401 });
  }

  const section = user.sectionId ? getDb().sections.find((item) => item.id === user.sectionId) : null;

  const response = NextResponse.json({
    user: toPublicUser(user),
    section: section ? { id: section.id, name: section.name, code: section.code } : null,
  });

  response.cookies.set(SESSION_COOKIE, createSessionToken(user.id), sessionCookieOptions);
  return response;
}
