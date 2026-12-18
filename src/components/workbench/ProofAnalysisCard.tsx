"use client";

import {
  AlertTriangle,
  FileSearch,
  HelpCircle,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { SectionCard } from "@/components/ui/SectionCard";
import type { ProofAnalysisResult, ProofAuthenticityStatus } from "@/lib/schemas";

export interface ProofAnalysisCardProps {
  analysis: ProofAnalysisResult;
}

const AUTH_STYLES: Record<
  ProofAuthenticityStatus,
  {
    label: string;
    badgeClass: string;
    icon: typeof ShieldCheck;
  }
> = {
  authentic_likely: {
    label: "Likely Authentic",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
    icon: ShieldCheck,
  },
  suspected_ai_generated: {
    label: "Suspected AI-Generated",
    badgeClass: "border-rose-300 bg-rose-50 text-rose-800",
    icon: ShieldAlert,
  },
  suspected_tampered_or_patched: {
    label: "Suspected Patched / Edited",
    badgeClass: "border-rose-300 bg-rose-50 text-rose-800",
    icon: AlertTriangle,
  },
  inconclusive: {
    label: "Authenticity Inconclusive",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-900",
    icon: HelpCircle,
  },
};

export function ProofAnalysisCard({ analysis }: ProofAnalysisCardProps) {
  const style = AUTH_STYLES[analysis.authenticity_status];
  const Icon = style.icon;
  const fields = analysis.extracted_fields;

  const fieldEntries: Array<[string, string]> = [];
  if (fields.merchant) fieldEntries.push(["Merchant", fields.merchant]);
  if (fields.order_id) fieldEntries.push(["Order ID", fields.order_id]);
  if (fields.date_text) fieldEntries.push(["Date", fields.date_text]);
  if (typeof fields.purchase_age_days === "number") {
    fieldEntries.push(["Purchase Age", `${fields.purchase_age_days} days`]);
  }
  if (fields.total_amount) fieldEntries.push(["Total", fields.total_amount]);
  if (typeof fields.shows_damage === "boolean") {
    fieldEntries.push(["Damage Visible", fields.shows_damage ? "Yes" : "No"]);
  }

  return (
    <SectionCard
      title="Receipt & Proof Forensics"
      subtitle={`${analysis.filename} · ${analysis.document_type.replace("_", " ")} · confidence: ${analysis.authenticity_confidence}`}
      action={
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${style.badgeClass}`}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{style.label}</span>
        </span>
      }
    >
      <div className="space-y-3.5">
        <div className="flex items-start gap-2.5 text-xs leading-relaxed text-zinc-700">
          <FileSearch
            className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500"
            aria-hidden="true"
          />
          <p>{analysis.extracted_summary}</p>
        </div>

        {fieldEntries.length > 0 && (
          <dl className="grid grid-cols-2 gap-2 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3 sm:grid-cols-3">
            {fieldEntries.map(([label, value]) => (
              <div key={label}>
                <dt className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                  {label}
                </dt>
                <dd className="mt-0.5 truncate font-mono text-xs font-semibold text-zinc-900">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        )}

        {analysis.forensic_signals.length > 0 && (
          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Forensic Signals
            </p>
            <ul className="space-y-1 text-xs text-zinc-700">
              {analysis.forensic_signals.map((signal, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-400" />
                  <span>{signal}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="border-t border-zinc-100 pt-2.5 text-[11px] text-zinc-500">
          {analysis.forensic_caveat}
        </p>
      </div>
    </SectionCard>
  );
}
