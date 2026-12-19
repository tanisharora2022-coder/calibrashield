"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  Globe,
  Webhook,
} from "lucide-react";
import type { ManagedPolicy } from "@/lib/client/policyStore";

type IntegrationTab = "widget" | "iframe" | "webhook";

export interface EmbedSnippetCardProps {
  policy: ManagedPolicy | null;
}

const DEFAULT_BASE_URL = "https://calibrashield.onrender.com";

export function EmbedSnippetCard({ policy }: EmbedSnippetCardProps) {
  const [tab, setTab] = useState<IntegrationTab>("widget");
  const [origin, setOrigin] = useState(DEFAULT_BASE_URL);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.origin) {
      setOrigin(window.location.origin);
    }
  }, []);

  const policyId = policy?.id ?? "NSR-POL-REFUND-14D";
  const topicLabel = policy?.topicLabel ?? "Refund";
  const safePolicyContent = (policy?.content ?? "Standard 14-day refund policy.")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, " ")
    .slice(0, 180);

  const widgetSnippet = `<!-- CalibraShield Drop-In B2B Policy Verifier (${topicLabel}) -->
<script src="${origin}/embed.js"
  data-policy="${policyId}"
  data-label="Verify ${topicLabel} Claim"
  data-accent="#d4ff00" defer></script>`;

  const iframeSnippet = `<iframe
  src="${origin}/embed?topic=${encodeURIComponent(policyId)}"
  title="CalibraShield ${topicLabel} Policy Verifier"
  style="width:100%;height:760px;border:0;border-radius:20px;overflow:hidden;"
  loading="lazy"></iframe>`;

  const webhookSnippet = `curl -X POST "${origin}/api/evaluate" \\
  -H "Content-Type: application/json" \\
  -d '{
    "case_id": "SHOP-ORDER-9042",
    "policy_packet": {
      "id": "${policyId}",
      "content": "${safePolicyContent}...",
      "availability": "available"
    },
    "transaction_records": [],
    "customer_message": "Attached my bill for ${topicLabel.toLowerCase()} review.",
    "proof_attachment": {
      "id": "PROOF-IMG-01",
      "filename": "invoice.png",
      "mime_type": "image/png",
      "base64_data": "<BASE64_RECEIPT_OR_PDF>"
    }
  }'`;

  const activeCode =
    tab === "widget"
      ? widgetSnippet
      : tab === "iframe"
        ? iframeSnippet
        : webhookSnippet;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      aria-label="Drop-In B2B Embed and Webhook Integration"
      className="cosmic-glass rounded-3xl border border-white/12 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/8 pb-4">
        <div>
          <span className="font-mono text-[10px] font-bold tracking-[0.18em] text-[#d4ff00] uppercase">
            2-Minute B2B Deployment · Shopify · Zendesk · Custom App
          </span>
          <h2 className="font-display mt-1 text-xl font-extrabold tracking-wide text-white uppercase">
            Drop-In Embed &amp; Webhook Snippet
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Pre-configured for active policy{" "}
            <code className="rounded bg-white/8 px-1.5 py-0.5 font-mono text-[11px] text-purple-300">
              {policyId}
            </code>{" "}
            ({topicLabel}). Paste into any website or backend workflow—zero
            stack migration needed.
          </p>
        </div>

        <Link
          href={`/embed?topic=${encodeURIComponent(policyId)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#8b5cf6]/60 bg-[#7c3aed]/20 px-3.5 py-1.5 text-xs font-bold tracking-wider text-purple-100 uppercase transition-colors hover:border-[#d4ff00] hover:text-[#d4ff00]"
        >
          <span>Preview Live Widget</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Mode Switcher Tabs + Copy Button */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Integration snippet format"
          className="inline-flex flex-wrap items-center gap-1 rounded-full border border-white/10 bg-[#0d0d14] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "widget"}
            onClick={() => {
              setTab("widget");
              setCopied(false);
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
              tab === "widget"
                ? "bg-[#d4ff00] text-[#0c0c10]"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            <span>3-Line Widget</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === "iframe"}
            onClick={() => {
              setTab("iframe");
              setCopied(false);
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
              tab === "iframe"
                ? "bg-[#d4ff00] text-[#0c0c10]"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Inline iFrame</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === "webhook"}
            onClick={() => {
              setTab("webhook");
              setCopied(false);
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
              tab === "webhook"
                ? "bg-[#d4ff00] text-[#0c0c10]"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <Webhook className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Webhook / REST API</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#d4ff00] px-4 py-1.5 text-xs font-extrabold tracking-wider text-[#0c0c10] uppercase transition-colors hover:bg-[#e1ff4d]"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copied!</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy Snippet</span>
            </>
          )}
        </button>
      </div>

      {/* Code Display */}
      <pre className="mt-3.5 overflow-x-auto rounded-2xl border border-white/10 bg-[#0b0b10] p-4 font-mono text-xs leading-relaxed text-zinc-200">
        <code>{activeCode}</code>
      </pre>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
        <span>
          {tab === "widget"
            ? "Mounts a floating launcher button on any site that opens the proof-first verifier modal."
            : tab === "iframe"
              ? "Drop directly inside your Returns Portal, Help Center, or HR Self-Service page."
              : "Returns strict JSON with decision, reason_code, evidence_ids, proof forensics, and simulated_action.executed = false."}
        </span>
        <span className="font-mono text-[10px] text-purple-300">
          Endpoint: POST /api/evaluate
        </span>
      </div>
    </section>
  );
}
