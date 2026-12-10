"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { sanitizeMarkdownHref } from "@/lib/ai-tutor/quiznurse-knowledge";

interface SafeMarkdownProps {
  content: string;
  className?: string;
}

function renderInlineMarkdown(text: string, keyPrefix: string): React.ReactNode[] {
  // Tokenize inline code, markdown links, bare https/http URLs, bold, and italic
  const tokenRegex =
    /(`[^`]+`|\[[^\]]+\]\([^)]+\)|https?:\/\/[^\s<>()]+|\*\*[^*]+\*\*|__[^_]+__|\*[^*\n]+\*|_[^_\n]+_)/g;

  const parts = text.split(tokenRegex);
  const nodes: React.ReactNode[] = [];

  parts.forEach((part, idx) => {
    if (!part) return;
    const key = `${keyPrefix}-${idx}`;

    // Inline code
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      nodes.push(
        <code
          key={key}
          className="rounded bg-black/5 dark:bg-white/10 px-1.5 py-0.5 font-mono text-[0.85em] break-all"
        >
          {part.slice(1, -1)}
        </code>
      );
      return;
    }

    // Markdown link [label](url)
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const label = linkMatch[1];
      const safeHref = sanitizeMarkdownHref(linkMatch[2]);
      if (safeHref) {
        nodes.push(
          <a
            key={key}
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-brand-teal underline decoration-brand-teal/50 underline-offset-2 hover:text-brand-tealDark dark:text-teal-300 dark:hover:text-teal-200 break-words"
          >
            {label}
          </a>
        );
      } else {
        nodes.push(<span key={key}>{label}</span>);
      }
      return;
    }

    // Bare URL (https://... or http://...)
    if (/^https?:\/\//i.test(part)) {
      const trailingPunctMatch = part.match(/[.,;:!?)]+$/);
      const cleanUrl = trailingPunctMatch ? part.slice(0, -trailingPunctMatch[0].length) : part;
      const trailing = trailingPunctMatch ? trailingPunctMatch[0] : "";
      const safeHref = sanitizeMarkdownHref(cleanUrl);
      if (safeHref) {
        nodes.push(
          <React.Fragment key={key}>
            <a
              href={safeHref}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-brand-teal underline decoration-brand-teal/50 underline-offset-2 hover:text-brand-tealDark dark:text-teal-300 dark:hover:text-teal-200 break-all"
            >
              {cleanUrl}
            </a>
            {trailing}
          </React.Fragment>
        );
        return;
      }
    }

    // Bold (**text** or __text__)
    if (
      (part.startsWith("**") && part.endsWith("**") && part.length > 4) ||
      (part.startsWith("__") && part.endsWith("__") && part.length > 4)
    ) {
      nodes.push(
        <strong key={key} className="font-bold">
          {renderInlineMarkdown(part.slice(2, -2), `${key}-b`)}
        </strong>
      );
      return;
    }

    // Italic (*text* or _text_)
    if (
      (part.startsWith("*") && part.endsWith("*") && part.length > 2) ||
      (part.startsWith("_") && part.endsWith("_") && part.length > 2)
    ) {
      nodes.push(
        <em key={key} className="italic">
          {renderInlineMarkdown(part.slice(1, -1), `${key}-i`)}
        </em>
      );
      return;
    }

    nodes.push(<React.Fragment key={key}>{part}</React.Fragment>);
  });

  return nodes;
}

function isTableDivider(line: string): boolean {
  const trimmed = line.trim();
  return /^\|?[\s:-]+\|[\s|:-]*$/.test(trimmed);
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

/**
 * Secure, lightweight Markdown renderer for QuizNurse AI Tutor responses.
 * Renders pure React elements without `dangerouslySetInnerHTML` or raw HTML execution.
 */
export function SafeMarkdown({ content, className }: SafeMarkdownProps) {
  const lines = React.useMemo(() => (content || "").replace(/\r\n/g, "\n").split("\n"), [content]);

  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block ```
    if (trimmed.startsWith("```")) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push(
        <pre
          key={`code-${i}`}
          className="my-2 overflow-x-auto rounded-lg border border-border bg-slate-900 px-3 py-2.5 text-[11px] sm:text-xs font-mono text-slate-100"
        >
          <code>{codeLines.join("\n")}</code>
        </pre>
      );
      continue;
    }

    // Headings (# to ####)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const headingClass =
        level === 1
          ? "text-base font-extrabold mt-2 mb-1"
          : level === 2
            ? "text-sm sm:text-[15px] font-bold mt-2 mb-1"
            : "text-xs sm:text-sm font-bold mt-1.5 mb-0.5";
      blocks.push(
        <div key={`h-${i}`} role="heading" aria-level={level} className={headingClass}>
          {renderInlineMarkdown(text, `h-${i}`)}
        </div>
      );
      i += 1;
      continue;
    }

    // Markdown table
    if (trimmed.includes("|") && i + 1 < lines.length && isTableDivider(lines[i + 1])) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes("|") && lines[i].trim() !== "") {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push(
        <div key={`tbl-${i}`} className="my-2 w-full overflow-x-auto rounded-lg border border-border">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-surface-muted font-semibold">
                {headers.map((h, hIdx) => (
                  <th key={hIdx} className="px-2.5 py-1.5">
                    {renderInlineMarkdown(h, `th-${i}-${hIdx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="px-2.5 py-1.5 align-top">
                      {renderInlineMarkdown(row[cIdx] ?? "", `td-${i}-${rIdx}-${cIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Unordered list (- or *)
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-1.5 list-disc pl-5 space-y-1">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineMarkdown(item, `ul-${i}-${idx}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list (1. 2. ...)
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="my-1.5 list-decimal pl-5 space-y-1">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineMarkdown(item, `ol-${i}-${idx}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (collect consecutive non-empty plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].trim().startsWith("```") &&
      !/^#{1,4}\s+/.test(lines[i].trim()) &&
      !/^\s*[-*•]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push(
      <p key={`p-${i}`} className="leading-relaxed break-words">
        {paraLines.map((pl, pIdx) => (
          <React.Fragment key={pIdx}>
            {pIdx > 0 && <br />}
            {renderInlineMarkdown(pl, `p-${i}-${pIdx}`)}
          </React.Fragment>
        ))}
      </p>
    );
  }

  return <div className={cn("space-y-1.5 min-w-0 break-words", className)}>{blocks}</div>;
}
