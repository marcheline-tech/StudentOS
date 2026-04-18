// Tiny no-dependency markdown renderer for AI summaries.
// Supports: # H1-### H3, **bold**, *italic*, - bullets, paragraphs.
import { useMemo } from "react";

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!),
  );

const inline = (s: string) =>
  escapeHtml(s)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, '<code class="px-1 py-0.5 rounded bg-secondary text-xs">$1</code>');

const renderMd = (md: string) => {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const html: string[] = [];
  let inList = false;
  const closeList = () => { if (inList) { html.push("</ul>"); inList = false; } };

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) { closeList(); continue; }
    if (/^###\s+/.test(line)) { closeList(); html.push(`<h3 class="text-base font-semibold tracking-tight mt-5 mb-1.5">${inline(line.replace(/^###\s+/, ""))}</h3>`); continue; }
    if (/^##\s+/.test(line))  { closeList(); html.push(`<h2 class="text-lg font-semibold tracking-tight mt-6 mb-2">${inline(line.replace(/^##\s+/, ""))}</h2>`); continue; }
    if (/^#\s+/.test(line))   { closeList(); html.push(`<h1 class="text-xl font-semibold tracking-tight mt-6 mb-2">${inline(line.replace(/^#\s+/, ""))}</h1>`); continue; }
    if (/^\s*[-*]\s+/.test(line)) {
      if (!inList) { html.push('<ul class="list-disc pl-5 space-y-1 my-2 text-sm">'); inList = true; }
      html.push(`<li>${inline(line.replace(/^\s*[-*]\s+/, ""))}</li>`);
      continue;
    }
    closeList();
    html.push(`<p class="text-sm leading-relaxed text-foreground/90 my-2">${inline(line)}</p>`);
  }
  closeList();
  return html.join("");
};

export const Markdown = ({ children }: { children: string }) => {
  const html = useMemo(() => renderMd(children || ""), [children]);
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
};
