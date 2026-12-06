// Copies the PDF.js worker into /public so it can be served as a static asset.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const candidates = [
  "node_modules/pdfjs-dist/build/pdf.worker.min.mjs",
  "node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs",
];

const source = candidates.map((p) => path.join(root, p)).find((p) => fs.existsSync(p));

if (!source) {
  console.warn("[docpad] PDF.js worker not found — skipping copy.");
  process.exit(0);
}

const target = path.join(root, "public", "pdf.worker.min.mjs");
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.copyFileSync(source, target);
console.log("[docpad] PDF.js worker ready → public/pdf.worker.min.mjs");
