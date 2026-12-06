/**
 * A tiny, dependency-free PDF generator used to seed realistic demo documents.
 * It produces valid PDF 1.4 files with Helvetica text and multiple pages.
 */

export interface SamplePage {
  heading?: string;
  lines: string[];
}

interface CreateSamplePdfInput {
  title: string;
  subtitle?: string;
  pages: SamplePage[];
}

const PAGE_WIDTH = 595.28; // A4
const PAGE_HEIGHT = 841.89;
const MARGIN = 64;
const BODY_WIDTH_CHARS = 86;

function toAscii(input: string): string {
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2022/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u2192/g, "->")
    .replace(/\u2190/g, "<-")
    .replace(/[^\x20-\x7E]/g, "");
}

function escapePdf(input: string): string {
  return input.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function wrap(text: string, max = BODY_WIDTH_CHARS): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if (!current.length) current = word;
    else if ((current + " " + word).length <= max) current += " " + word;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current.length) lines.push(current);
  return lines;
}

function pageContent(title: string, subtitle: string, page: SamplePage, pageNumber: number, total: number): string {
  const chunks: string[] = [];
  const push = (text: string, x: number, y: number, font: "F1" | "F2", size: number) => {
    chunks.push(
      `BT /${font} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${escapePdf(toAscii(text))}) Tj ET`,
    );
  };

  // Top rule + running header
  chunks.push(`0.52 0.52 0.56 RG 0.75 w ${MARGIN} ${PAGE_HEIGHT - 52} m ${PAGE_WIDTH - MARGIN} ${PAGE_HEIGHT - 52} l S`);
  push("DOCURIO  /  ACADEMIC LIBRARY", MARGIN, PAGE_HEIGHT - 40, "F2", 7.5);
  push(title.length > 70 ? title.slice(0, 68) + "..." : title, MARGIN, PAGE_HEIGHT - 66, "F1", 17);
  if (subtitle) push(subtitle, MARGIN, PAGE_HEIGHT - 84, "F2", 9);

  let y = PAGE_HEIGHT - 120;
  if (page.heading) {
    push(page.heading, MARGIN, y, "F1", 12.5);
    y -= 22;
  }

  for (const line of page.lines) {
    if (!line.trim()) {
      y -= 10;
      continue;
    }
    const isBullet = line.startsWith("- ");
    const raw = isBullet ? line.slice(2) : line;
    const wrapped = wrap(raw, isBullet ? BODY_WIDTH_CHARS - 3 : BODY_WIDTH_CHARS);
    wrapped.forEach((part, index) => {
      if (isBullet && index === 0) {
        chunks.push(`BT /F2 10.5 Tf 1 0 0 1 ${MARGIN} ${y.toFixed(2)} Tm (-) Tj ET`);
      }
      const x = isBullet ? MARGIN + 14 : MARGIN;
      push(part, x, y, "F2", 10.5);
      y -= 15.5;
    });
    y -= 4;
    if (y < 90) break;
  }

  // Footer
  chunks.push(`0.75 0.75 0.78 RG 0.5 w ${MARGIN} 70 m ${PAGE_WIDTH - MARGIN} 70 l S`);
  push("Shared via DOCURIO - for classroom use only.", MARGIN, 55, "F2", 7.5);
  push(`Page ${pageNumber} of ${total}`, PAGE_WIDTH - MARGIN - 48, 55, "F2", 7.5);

  return chunks.join("\n");
}

export function createSamplePdf({ title, subtitle = "", pages }: CreateSamplePdfInput): Buffer {
  const total = Math.max(pages.length, 1);
  const pageCount = total;
  const pageObjStart = 3;
  const contentObjStart = pageObjStart + pageCount;
  const fontRegular = contentObjStart + pageCount;
  const fontBold = fontRegular + 1;

  const objects: string[] = [];

  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  const kids = Array.from({ length: pageCount }, (_, i) => `${pageObjStart + i} 0 R`).join(" ");
  objects[2] = `<< /Type /Pages /Kids [${kids}] /Count ${pageCount} >>`;

  pages.forEach((page, index) => {
    const pageId = pageObjStart + index;
    const contentId = contentObjStart + index;
    objects[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
      `/Resources << /Font << /F1 ${fontBold} 0 R /F2 ${fontRegular} 0 R >> >> /Contents ${contentId} 0 R >>`;

    const stream = pageContent(title, subtitle, page, index + 1, pageCount);
    objects[contentId] = `<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}\nendstream`;
  });

  objects[fontRegular] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  objects[fontBold] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];

  for (let i = 1; i < objects.length; i += 1) {
    offsets[i] = Buffer.byteLength(pdf, "latin1");
    pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`;
  }

  const xrefOffset = Buffer.byteLength(pdf, "latin1");
  const size = objects.length;
  pdf += `xref\n0 ${size}\n0000000000 65535 f \n`;
  for (let i = 1; i < size; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, "latin1");
}
