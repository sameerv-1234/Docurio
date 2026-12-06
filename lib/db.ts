import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { Database } from "./types";
import { createSeedDatabase } from "./seed";

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "db.json");
export const UPLOADS_DIR = path.join(DATA_DIR, "uploads");

const globalStore = globalThis as unknown as { __docurioDb?: Database };

function ensureDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

/**
 * Forward-only schema migration for the file-backed store. Existing installs
 * keep their accounts, sections and uploads; only missing collections are added.
 */
function migrate(record: Database): { db: Database; changed: boolean } {
  let changed = false;
  const ensureArray = <K extends keyof Database>(key: K) => {
    if (!Array.isArray(record[key])) {
      (record as unknown as Record<string, unknown>)[key as string] = [];
      changed = true;
    }
  };

  ensureArray("sections");
  ensureArray("users");
  ensureArray("subjects");
  ensureArray("documents");
  ensureArray("annotations");
  ensureArray("deadlines");
  ensureArray("tasks");
  ensureArray("quizzes");
  ensureArray("quizAttempts");
  ensureArray("submissions");
  ensureArray("auditLog");

  for (const quiz of record.quizzes) {
    if (!Array.isArray(quiz.questions)) {
      quiz.questions = [];
      changed = true;
    }
    if (typeof quiz.published !== "boolean") {
      quiz.published = true;
      changed = true;
    }
  }

  if (record.version < 2) {
    record.version = 2;
    changed = true;
  }

  return { db: record, changed };
}

function load(): Database {
  ensureDirs();

  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, "utf8");
      const { db, changed } = migrate(JSON.parse(raw) as Database);
      if (changed) write(db);
      return db;
    } catch (error) {
      console.error("[docurio] Failed to read database, re-seeding.", error);
    }
  }

  const seeded = createSeedDatabase(UPLOADS_DIR);
  write(seeded);
  return seeded;
}

function write(db: Database) {
  ensureDirs();
  const tmp = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmp, DB_FILE);
}

export function getDb(): Database {
  if (!globalStore.__docurioDb) {
    globalStore.__docurioDb = load();
  }
  return globalStore.__docurioDb;
}

export function saveDb(db: Database): void {
  write(db);
  globalStore.__docurioDb = db;
}

/**
 * Read-modify-write helper. All work is synchronous, so a mutation cannot be
 * interleaved with another request in the same Node process.
 */
export function mutateDb<T>(fn: (db: Database) => T): T {
  const db = getDb();
  const result = fn(db);
  saveDb(db);
  return result;
}

export function resetDb(): Database {
  ensureDirs();
  const seeded = createSeedDatabase(UPLOADS_DIR);
  saveDb(seeded);
  return seeded;
}

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString("hex")}`;
}

export function generatePassword(length = 10): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  return Array.from({ length }, () => alphabet[crypto.randomInt(alphabet.length)]).join("");
}
