// Export helpers for study sets — Anki-compatible CSV + PDF (jsPDF).
import { jsPDF } from "jspdf";

export type Flashcard = { front: string; back: string };
export type MCQ = { question: string; options: string[]; correctIndex: number; explanation: string };
export type Open = { question: string; answer: string };
export type MindMap = {
  root: string;
  branches?: { label: string; children?: { label: string; children?: { label: string }[] }[] }[];
};

const triggerDownload = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const slugify = (s: string) =>
  s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "study-set";

// Anki-compatible CSV escaping (RFC 4180-ish, used by Anki's text importer)
const csvEscape = (v: string) => {
  const needs = /[",\n\r\t]/.test(v);
  const escaped = v.replace(/"/g, '""');
  return needs ? `"${escaped}"` : escaped;
};

/**
 * Anki "with tags + deck" CSV. Includes Anki header lines so it imports as
 * basic notes into a deck named after the note title and gets tagged.
 *
 * Format reference: https://docs.ankiweb.net/importing/text-files.html
 */
export const exportFlashcardsCSV = (cards: Flashcard[], noteTitle: string) => {
  const deckName = `StudentOS::${noteTitle}`;
  const tag = `studentos_${slugify(noteTitle).replace(/-/g, "_")}`;

  const headerLines = [
    "#separator:Comma",
    "#html:false",
    `#deck:${deckName}`,
    "#notetype:Basic",
    "#columns:Front,Back,Tags",
  ];
  const rows = cards.map((c) =>
    [csvEscape(c.front), csvEscape(c.back), csvEscape(tag)].join(","),
  );
  const csv = [...headerLines, ...rows].join("\n") + "\n";
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  triggerDownload(blob, `${slugify(noteTitle)}-flashcards.csv`);
};

/* ---------------- PDF ---------------- */

type PdfCtx = {
  doc: jsPDF;
  y: number;
  page: number;
  marginX: number;
  marginTop: number;
  marginBottom: number;
  pageWidth: number;
  pageHeight: number;
  contentWidth: number;
};

const newPdf = (title: string): PdfCtx => {
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  doc.setProperties({ title, creator: "StudentOS" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 54;
  const marginTop = 64;
  const marginBottom = 54;
  return {
    doc,
    y: marginTop,
    page: 1,
    marginX,
    marginTop,
    marginBottom,
    pageWidth,
    pageHeight,
    contentWidth: pageWidth - marginX * 2,
  };
};

const drawFooter = (ctx: PdfCtx) => {
  const { doc, pageWidth, pageHeight, marginX, page } = ctx;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(150);
  doc.text(`Page ${page}`, pageWidth - marginX, pageHeight - 28, { align: "right" });
  doc.text("StudentOS", marginX, pageHeight - 28);
  doc.setTextColor(0);
};

const ensureSpace = (ctx: PdfCtx, needed: number) => {
  if (ctx.y + needed > ctx.pageHeight - ctx.marginBottom) {
    drawFooter(ctx);
    ctx.doc.addPage();
    ctx.page += 1;
    ctx.y = ctx.marginTop;
  }
};

const drawHeader = (ctx: PdfCtx, title: string, subtitle: string) => {
  const { doc, marginX, contentWidth } = ctx;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  const titleLines = doc.splitTextToSize(title, contentWidth);
  doc.text(titleLines, marginX, ctx.y);
  ctx.y += titleLines.length * 24 + 4;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(110);
  doc.text(subtitle, marginX, ctx.y);
  doc.setTextColor(0);
  ctx.y += 18;

  // Divider
  doc.setDrawColor(220);
  doc.line(marginX, ctx.y, marginX + contentWidth, ctx.y);
  ctx.y += 16;
};

const drawWrapped = (
  ctx: PdfCtx,
  text: string,
  opts: { size?: number; bold?: boolean; indent?: number; color?: number; gap?: number } = {},
) => {
  const { doc, marginX, contentWidth } = ctx;
  const size = opts.size ?? 11;
  const indent = opts.indent ?? 0;
  doc.setFont("helvetica", opts.bold ? "bold" : "normal");
  doc.setFontSize(size);
  doc.setTextColor(opts.color ?? 0);
  const lines = doc.splitTextToSize(text, contentWidth - indent);
  const lineHeight = size * 1.35;
  ensureSpace(ctx, lines.length * lineHeight);
  doc.text(lines, marginX + indent, ctx.y);
  ctx.y += lines.length * lineHeight + (opts.gap ?? 4);
  doc.setTextColor(0);
};

export const exportFlashcardsPDF = (cards: Flashcard[], noteTitle: string) => {
  const ctx = newPdf(`${noteTitle} — Flashcards`);
  drawHeader(ctx, noteTitle, `Flashcards · ${cards.length} card${cards.length === 1 ? "" : "s"}`);

  cards.forEach((c, i) => {
    ensureSpace(ctx, 80);
    drawWrapped(ctx, `${i + 1}. ${c.front}`, { size: 12, bold: true, gap: 6 });
    drawWrapped(ctx, c.back, { size: 11, indent: 14, color: 60, gap: 14 });
  });

  drawFooter(ctx);
  ctx.doc.save(`${slugify(noteTitle)}-flashcards.pdf`);
};

export const exportMCQPDF = (questions: MCQ[], noteTitle: string) => {
  const ctx = newPdf(`${noteTitle} — Multiple Choice`);
  drawHeader(ctx, noteTitle, `Multiple choice · ${questions.length} question${questions.length === 1 ? "" : "s"}`);

  questions.forEach((q, i) => {
    ensureSpace(ctx, 100);
    drawWrapped(ctx, `${i + 1}. ${q.question}`, { size: 12, bold: true, gap: 6 });
    q.options.forEach((opt, idx) => {
      const letter = String.fromCharCode(65 + idx);
      drawWrapped(ctx, `${letter}. ${opt}`, { size: 11, indent: 14, gap: 2 });
    });
    ctx.y += 4;
    const correctLetter = String.fromCharCode(65 + q.correctIndex);
    drawWrapped(ctx, `Answer: ${correctLetter}`, { size: 10, bold: true, indent: 14, color: 40, gap: 2 });
    if (q.explanation) {
      drawWrapped(ctx, q.explanation, { size: 10, indent: 14, color: 110, gap: 14 });
    } else {
      ctx.y += 10;
    }
  });

  drawFooter(ctx);
  ctx.doc.save(`${slugify(noteTitle)}-mcq.pdf`);
};

export const exportMCQScorecardPDF = (
  questions: MCQ[],
  noteTitle: string,
  answers: Record<number, number>,
) => {
  const score = questions.reduce((acc, q, i) => acc + (answers[i] === q.correctIndex ? 1 : 0), 0);
  const pct = questions.length ? Math.round((score / questions.length) * 100) : 0;
  const ctx = newPdf(`${noteTitle} — MCQ Scorecard`);
  drawHeader(ctx, noteTitle, `MCQ scorecard · ${score}/${questions.length} · ${pct}%`);

  questions.forEach((q, i) => {
    const picked = answers[i];
    const selected = Number.isInteger(picked) ? String.fromCharCode(65 + picked) : "—";
    const correct = String.fromCharCode(65 + q.correctIndex);
    const status = picked === q.correctIndex ? "Correct" : Number.isInteger(picked) ? "Review" : "Unanswered";
    ensureSpace(ctx, 128);
    drawWrapped(ctx, `${i + 1}. ${q.question}`, { size: 12, bold: true, gap: 6 });
    drawWrapped(ctx, `${status} · Selected: ${selected} · Correct: ${correct}`, { size: 10, bold: true, indent: 14, color: 55, gap: 6 });
    if (Number.isInteger(picked)) drawWrapped(ctx, `Selected answer: ${q.options[picked]}`, { size: 10, indent: 14, color: 75, gap: 2 });
    drawWrapped(ctx, `Correct answer: ${q.options[q.correctIndex]}`, { size: 10, indent: 14, color: 40, gap: 4 });
    if (q.explanation) drawWrapped(ctx, `Explanation: ${q.explanation}`, { size: 10, indent: 14, color: 100, gap: 14 });
  });

  drawFooter(ctx);
  ctx.doc.save(`${slugify(noteTitle)}-mcq-scorecard.pdf`);
};

export const exportOpenPDF = (questions: Open[], noteTitle: string) => {
  const ctx = newPdf(`${noteTitle} — Open Questions`);
  drawHeader(ctx, noteTitle, `Open-ended · ${questions.length} question${questions.length === 1 ? "" : "s"}`);

  questions.forEach((q, i) => {
    ensureSpace(ctx, 80);
    drawWrapped(ctx, `${i + 1}. ${q.question}`, { size: 12, bold: true, gap: 6 });
    drawWrapped(ctx, `Answer: ${q.answer}`, { size: 11, indent: 14, color: 60, gap: 14 });
  });

  drawFooter(ctx);
  ctx.doc.save(`${slugify(noteTitle)}-open.pdf`);
};

export const exportMindMapPDF = (mindMap: MindMap, noteTitle: string) => {
  const branches = mindMap.branches ?? [];
  const ctx = newPdf(`${noteTitle} — Mind Map`);
  drawHeader(ctx, mindMap.root || noteTitle, `Mind map · ${branches.length} branch${branches.length === 1 ? "" : "es"}`);

  branches.forEach((branch, i) => {
    ensureSpace(ctx, 90);
    drawWrapped(ctx, `${i + 1}. ${branch.label}`, { size: 13, bold: true, gap: 6 });
    (branch.children ?? []).forEach((child) => {
      drawWrapped(ctx, `• ${child.label}`, { size: 11, indent: 16, color: 45, gap: 3 });
      (child.children ?? []).forEach((grandchild) => {
        drawWrapped(ctx, `– ${grandchild.label}`, { size: 10, indent: 32, color: 105, gap: 2 });
      });
    });
    ctx.y += 8;
  });

  drawFooter(ctx);
  ctx.doc.save(`${slugify(noteTitle)}-mind-map.pdf`);
};
