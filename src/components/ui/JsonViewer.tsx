"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Check, Copy, AlertCircle } from "lucide-react";

export interface JsonViewerProps {
  data: unknown;
  title?: string;
  maxHeightClass?: string;
  className?: string;
}

interface HighlightedToken {
  text: string;
  className: string;
}

const JSON_TOKEN_REGEX =
  /("(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"(?:\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;

function tokenizeJsonLine(line: string): HighlightedToken[] {
  const tokens: HighlightedToken[] = [];
  let lastIndex = 0;

  for (const match of line.matchAll(JSON_TOKEN_REGEX)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      tokens.push({
        text: line.slice(lastIndex, index),
        className: "text-slate-400",
      });
    }

    const value = match[0];
    let tokenClass = "text-slate-200";
    if (value.startsWith('"')) {
      if (value.endsWith(":")) {
        tokenClass = "text-sky-300";
      } else {
        tokenClass = "text-emerald-300";
      }
    } else if (value === "true" || value === "false") {
      tokenClass = "text-amber-300";
    } else if (value === "null") {
      tokenClass = "text-rose-300";
    } else {
      tokenClass = "text-indigo-300";
    }

    tokens.push({ text: value, className: tokenClass });
    lastIndex = index + value.length;
  }

  if (lastIndex < line.length) {
    tokens.push({
      text: line.slice(lastIndex),
      className: "text-slate-400",
    });
  }

  return tokens;
}

export function JsonViewer({
  data,
  title = "JSON",
  maxHeightClass = "max-h-96",
  className = "",
}: JsonViewerProps) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  const formatted = useMemo(() => {
    try {
      if (typeof data === "string") {
        const parsed: unknown = JSON.parse(data);
        return { text: JSON.stringify(parsed, null, 2), error: null };
      }
      return { text: JSON.stringify(data, null, 2), error: null };
    } catch (err) {
      return {
        text: "",
        error:
          err instanceof Error
            ? err.message
            : "Unable to serialize JSON payload.",
      };
    }
  }, [data]);

  const handleCopy = async () => {
    if (!formatted.text) return;
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(formatted.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopyError("Clipboard access denied.");
    }
  };

  if (formatted.error) {
    return (
      <div
        role="alert"
        className={`flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200 ${className}`}
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-medium">Invalid JSON</p>
          <p className="mt-0.5 text-rose-300/90">{formatted.error}</p>
        </div>
      </div>
    );
  }

  const lines = formatted.text.split("\n");

  return (
    <div
      className={`overflow-hidden rounded-lg border border-slate-800 bg-slate-950 ${className}`}
    >
      <div className="flex items-center justify-between border-b border-slate-800/90 bg-slate-900/70 px-3 py-2">
        <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-slate-400">
          {title}
        </span>
        <div className="flex items-center gap-2">
          {copyError && (
            <span className="text-[11px] text-rose-300">{copyError}</span>
          )}
          <button
            type="button"
            onClick={handleCopy}
            aria-label={`Copy ${title} to clipboard`}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700/80 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:border-slate-600 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                <span className="text-emerald-300">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div
        className={`overflow-auto p-3 font-mono text-xs leading-relaxed ${maxHeightClass}`}
      >
        <pre className="m-0">
          <code>
            {lines.map((line, lineIdx) => {
              const tokens = tokenizeJsonLine(line);
              const rendered: ReactNode[] = tokens.map((token, tokIdx) => (
                <span key={tokIdx} className={token.className}>
                  {token.text}
                </span>
              ));
              return (
                <div key={lineIdx} className="whitespace-pre">
                  {rendered}
                </div>
              );
            })}
          </code>
        </pre>
      </div>
    </div>
  );
}
