"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  Eye,
  EyeOff,
  FileEdit,
  KeyRound,
  Lock,
  Plus,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { EmbedSnippetCard } from "@/components/settings/EmbedSnippetCard";
import {
  getDefaultManagedPolicies,
  loadFrontendPolicies,
  resetFrontendPolicies,
  saveFrontendPolicies,
  type ManagedPolicy,
} from "@/lib/client/policyStore";

interface BackendSyncMeta {
  backend_sync_enabled: boolean;
  synced_count: number;
  last_synced_at: string | null;
}

type SettingsSubTab = "editor" | "backend" | "embed";

export interface PolicySettingsStudioProps {
  stageMode?: boolean;
  onOpenOverview?: () => void;
}

export function PolicySettingsStudio({
  stageMode = false,
  onOpenOverview,
}: PolicySettingsStudioProps = {}) {
  const [subTab, setSubTab] = useState<SettingsSubTab>("editor");
  const [policies, setPolicies] = useState<ManagedPolicy[]>(() =>
    getDefaultManagedPolicies()
  );
  const [selectedId, setSelectedId] = useState<string>(
    () => getDefaultManagedPolicies()[0]?.id ?? ""
  );

  const [draftId, setDraftId] = useState("");
  const [draftName, setDraftName] = useState("");
  const [draftTopic, setDraftTopic] = useState("");
  const [draftDomain, setDraftDomain] = useState("");
  const [draftVersion, setDraftVersion] = useState("1.0");
  const [draftAvailability, setDraftAvailability] = useState<
    "available" | "offline"
  >("available");
  const [draftContent, setDraftContent] = useState("");

  // Policy packet text remains blurred by default for confidentiality
  const [isPolicyTextBlurred, setIsPolicyTextBlurred] = useState(true);

  const [saveBanner, setSaveBanner] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [ownerKey, setOwnerKey] = useState("");
  const [isPublishing, setIsPublishing] = useState(false);
  const [syncMeta, setSyncMeta] = useState<BackendSyncMeta | null>(null);
  const [publishResult, setPublishResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const hydrateDraft = (policy: ManagedPolicy | undefined) => {
    if (!policy) return;
    setDraftId(policy.id);
    setDraftName(policy.name);
    setDraftTopic(policy.topicLabel);
    setDraftDomain(policy.domain);
    setDraftVersion(policy.version);
    setDraftAvailability(policy.availability);
    setDraftContent(policy.content);
    setFormError(null);
  };

  useEffect(() => {
    const loaded = loadFrontendPolicies();
    setPolicies(loaded);
    if (loaded.length > 0) {
      setSelectedId(loaded[0].id);
      hydrateDraft(loaded[0]);
    }

    const fetchSyncStatus = async () => {
      try {
        const res = await fetch("/api/policies/sync", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as BackendSyncMeta;
        setSyncMeta(data);
      } catch {
        // Non-fatal status check
      }
    };
    void fetchSyncStatus();
  }, []);

  const selectedPolicy = policies.find((p) => p.id === selectedId) ?? null;

  const notifyPolicyChange = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("calibrashield:policies-updated"));
    }
  };

  const handleSelectPolicy = (policy: ManagedPolicy) => {
    setSelectedId(policy.id);
    hydrateDraft(policy);
    setIsPolicyTextBlurred(true);
    setSaveBanner(null);
  };

  const handleCreateCustomPolicy = () => {
    const num = policies.length + 1;
    const newId = `B2B-POL-CUSTOM-${String(num).padStart(2, "0")}`;
    const newPolicy: ManagedPolicy = {
      id: newId,
      name: "Custom B2B Policy",
      topicLabel: `Custom Policy ${num}`,
      domain: "B2B Custom Domain",
      version: "1.0",
      benchmarkedAgainst: ["B2B Custom"],
      governingRulesSummary: [
        "30-day eligibility window up to $250 with verified invoice or bill proof.",
      ],
      content:
        "Custom B2B Policy: Eligible requests submitted within 30 calendar days qualify for a credit up to $250 when backed by an authentic bill, written order, or invoice proof. Claims exceeding $250 or submitted past 30 days without written approval are rejected.",
      availability: "available",
      isCustom: true,
      modifiedLocally: true,
    };

    const next = [...policies, newPolicy];
    setPolicies(next);
    saveFrontendPolicies(next);
    notifyPolicyChange();
    setSelectedId(newPolicy.id);
    hydrateDraft(newPolicy);
    setIsPolicyTextBlurred(true);
    setSubTab("editor");
    setSaveBanner(
      `Added "${newPolicy.topicLabel}" in Frontend Preview. Edit fields below and save.`
    );
  };

  const handleSaveFrontend = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaveBanner(null);

    const cleanId = draftId.trim();
    const cleanName = draftName.trim();
    const cleanTopic = draftTopic.trim();
    const cleanDomain = draftDomain.trim() || "Enterprise Policy";
    const cleanVersion = draftVersion.trim() || "1.0";
    const cleanContent = draftContent.trim();

    if (!cleanId || !cleanName || !cleanTopic) {
      setFormError("Policy ID, Name, and Assistant Topic Label are required.");
      return;
    }
    if (draftAvailability === "available" && !cleanContent) {
      setFormError(
        "Policy content cannot be empty while availability is set to available."
      );
      return;
    }

    const duplicate = policies.some(
      (p) => p.id === cleanId && p.id !== selectedId
    );
    if (duplicate) {
      setFormError(`Policy ID "${cleanId}" already exists. Use a unique ID.`);
      return;
    }

    const summaryLines = cleanContent
      .split(/\n+|(?<=\.)\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 12)
      .slice(0, 3);

    const next = policies.map((p) =>
      p.id === selectedId
        ? {
            ...p,
            id: cleanId,
            name: cleanName,
            topicLabel: cleanTopic,
            domain: cleanDomain,
            version: cleanVersion,
            availability: draftAvailability,
            content: cleanContent,
            governingRulesSummary:
              summaryLines.length > 0 ? summaryLines : p.governingRulesSummary,
            modifiedLocally: true,
          }
        : p
    );

    setPolicies(next);
    setSelectedId(cleanId);
    saveFrontendPolicies(next);
    notifyPolicyChange();
    setSaveBanner(
      `Saved "${cleanName}" in Frontend Preview only. Live now in Our Policies & AI Assistant.`
    );
  };

  const handleDeleteCustomPolicy = (policyId: string) => {
    const target = policies.find((p) => p.id === policyId);
    if (!target || !target.isCustom) return;

    const next = policies.filter((p) => p.id !== policyId);
    setPolicies(next);
    saveFrontendPolicies(next);
    notifyPolicyChange();

    if (next.length > 0) {
      setSelectedId(next[0].id);
      hydrateDraft(next[0]);
      setIsPolicyTextBlurred(true);
    }
    setSaveBanner(`Removed custom policy "${target.name}".`);
  };

  const handleResetDefaults = () => {
    const defaults = resetFrontendPolicies();
    setPolicies(defaults);
    notifyPolicyChange();
    if (defaults.length > 0) {
      setSelectedId(defaults[0].id);
      hydrateDraft(defaults[0]);
      setIsPolicyTextBlurred(true);
    }
    setSaveBanner("Restored all default enterprise policies in this browser.");
  };

  const handlePublishBackend = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublishResult(null);

    if (!ownerKey.trim()) {
      setPublishResult({
        ok: false,
        message:
          "Enter the Owner Backend Key to authorize writing these policies to the backend.",
      });
      return;
    }

    setIsPublishing(true);
    try {
      const response = await fetch("/api/policies/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          owner_key: ownerKey.trim(),
          policies: policies.map((p) => ({
            id: p.id,
            name: p.name,
            topicLabel: p.topicLabel,
            domain: p.domain,
            version: p.version,
            content: p.content,
            availability: p.availability,
          })),
        }),
      });

      const body = (await response.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
        synced_count?: number;
        last_synced_at?: string;
      };

      if (response.ok && body.ok) {
        setPublishResult({
          ok: true,
          message:
            body.message ??
            "Published policies to CalibraShield backend successfully.",
        });
        setOwnerKey("");
        setSyncMeta({
          backend_sync_enabled: true,
          synced_count: body.synced_count ?? policies.length,
          last_synced_at: body.last_synced_at ?? new Date().toISOString(),
        });
      } else {
        setPublishResult({
          ok: false,
          message:
            body.error ??
            `Backend rejected sync request (HTTP ${response.status}).`,
        });
      }
    } catch {
      setPublishResult({
        ok: false,
        message:
          "Network error while contacting /api/policies/sync. Changes remain in frontend preview only.",
      });
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <div
      className={
        stageMode
          ? "mx-auto flex h-full min-h-0 w-full max-w-6xl flex-col gap-3"
          : "mx-auto max-w-6xl px-4 pt-10 pb-12 sm:px-6 lg:px-8"
      }
    >
      {/* Compact Header + Sub-Tab Bar */}
      <div className="cosmic-glass flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/12 px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] font-bold tracking-[0.18em] text-[#ff9b5e] uppercase">
              03 · B2B Policy Studio
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/35 bg-violet-500/15 px-2 py-0.5 font-mono text-[9px] font-bold text-violet-200 uppercase">
              <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
              Frontend Preview
            </span>
          </div>
          <h1 className="font-display mt-0.5 text-lg font-extrabold tracking-tight text-white uppercase sm:text-xl">
            Policies, Owner Key &amp; Embed
          </h1>
        </div>

        {/* Sub-Tab Switcher (Eliminates long vertical scrolling!) */}
        <div
          role="tablist"
          aria-label="Settings studio panels"
          className="inline-flex flex-wrap items-center gap-1 rounded-full border border-white/12 bg-black/40 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "editor"}
            onClick={() => setSubTab("editor")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition-all ${
              subTab === "editor"
                ? "bg-white text-[#05070e]"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <FileEdit className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Policy Editor</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "backend"}
            onClick={() => setSubTab("backend")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition-all ${
              subTab === "backend"
                ? "bg-white text-[#05070e]"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Owner Key Sync</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "embed"}
            onClick={() => setSubTab("embed")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition-all ${
              subTab === "embed"
                ? "bg-white text-[#05070e]"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Embed &amp; API</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {onOpenOverview ? (
            <button
              type="button"
              onClick={onOpenOverview}
              className="hidden items-center gap-1 rounded-full border border-white/15 bg-white/6 px-3 py-1.5 text-[11px] font-bold text-slate-200 uppercase hover:border-violet-400 sm:inline-flex"
            >
              <Eye className="h-3 w-3" aria-hidden="true" />
              <span>Policies</span>
            </button>
          ) : (
            <Link
              href="/"
              className="hidden items-center gap-1 rounded-full border border-white/15 bg-white/6 px-3 py-1.5 text-[11px] font-bold text-slate-200 uppercase hover:border-violet-400 sm:inline-flex"
            >
              <Eye className="h-3 w-3" aria-hidden="true" />
              <span>Policies</span>
            </Link>
          )}
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/6 px-3 py-1.5 text-[11px] font-bold text-slate-200 uppercase hover:border-[#ff7a2f] hover:text-white"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Main Content Stage (Fits cleanly inside viewport!) */}
      <div className="stage-scroll min-h-0 flex-1 overflow-y-auto pr-0.5">
        {subTab === "editor" && (
          <div
            key="sub-editor"
            className="animate-tab-overview grid grid-cols-1 gap-4 lg:grid-cols-12"
          >
            {/* Policy Roster */}
            <aside className="cosmic-glass rounded-3xl border border-white/12 p-4 lg:col-span-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-extrabold tracking-wide text-white uppercase">
                  Active Policies ({policies.length})
                </h2>
                <button
                  type="button"
                  onClick={handleCreateCustomPolicy}
                  className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#ff7a2f] to-[#a78bfa] px-3 py-1 text-[11px] font-extrabold text-white uppercase hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </div>

              <ul className="space-y-2">
                {policies.map((policy) => {
                  const active = policy.id === selectedId;
                  return (
                    <li key={policy.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectPolicy(policy)}
                        className={`w-full rounded-2xl border p-2.5 text-left transition-all ${
                          active
                            ? "border-violet-400/70 bg-violet-500/18 text-white shadow-[0_8px_22px_rgba(124,58,237,0.22)]"
                            : "border-white/8 bg-black/25 text-slate-300 hover:border-white/20 hover:bg-white/6"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-bold text-[#ff9b5e]">
                            {policy.id}
                          </span>
                          {(policy.isCustom || policy.modifiedLocally) && (
                            <span className="rounded-full bg-violet-400/20 px-2 py-0.5 font-mono text-[9px] font-bold text-violet-200 uppercase">
                              {policy.isCustom ? "Custom" : "Edited"}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 truncate text-xs font-semibold">
                          {policy.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {policy.topicLabel} · v{policy.version}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </aside>

            {/* Policy Editor Form with Blurred Governing Policy Text */}
            <form
              onSubmit={handleSaveFrontend}
              className="cosmic-glass rounded-3xl border border-white/12 p-5 lg:col-span-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <h2 className="font-display text-base font-extrabold tracking-wide text-white uppercase">
                    Frontend Policy Editor
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Saves locally in browser preview only — backend stays
                    protected.
                  </p>
                </div>
                {selectedPolicy?.isCustom && (
                  <button
                    type="button"
                    onClick={() => handleDeleteCustomPolicy(selectedPolicy.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-rose-400/35 bg-rose-500/15 px-3 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                )}
              </div>

              {saveBanner && (
                <div
                  role="status"
                  className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-100"
                >
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-emerald-300"
                    aria-hidden="true"
                  />
                  <span>{saveBanner}</span>
                </div>
              )}

              {formError && (
                <div
                  role="alert"
                  className="mt-3 flex items-center gap-2 rounded-xl border border-rose-400/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-100"
                >
                  <AlertCircle
                    className="h-4 w-4 shrink-0 text-rose-300"
                    aria-hidden="true"
                  />
                  <span>{formError}</span>
                </div>
              )}

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="policy-id-input"
                    className="mb-1 block font-mono text-[10px] font-bold tracking-wider text-violet-300 uppercase"
                  >
                    Policy ID
                  </label>
                  <input
                    id="policy-id-input"
                    type="text"
                    value={draftId}
                    onChange={(e) => setDraftId(e.target.value)}
                    className="w-full rounded-xl border border-white/12 bg-black/35 px-3 py-2 font-mono text-xs text-white focus:border-violet-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="policy-topic-input"
                    className="mb-1 block font-mono text-[10px] font-bold tracking-wider text-violet-300 uppercase"
                  >
                    Assistant Option Label
                  </label>
                  <input
                    id="policy-topic-input"
                    type="text"
                    value={draftTopic}
                    onChange={(e) => setDraftTopic(e.target.value)}
                    className="w-full rounded-xl border border-white/12 bg-black/35 px-3 py-2 text-xs text-white focus:border-violet-400 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="policy-name-input"
                    className="mb-1 block font-mono text-[10px] font-bold tracking-wider text-violet-300 uppercase"
                  >
                    Policy Title
                  </label>
                  <input
                    id="policy-name-input"
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    className="w-full rounded-xl border border-white/12 bg-black/35 px-3 py-2 text-xs text-white focus:border-violet-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="policy-domain-input"
                    className="mb-1 block font-mono text-[10px] font-bold tracking-wider text-violet-300 uppercase"
                  >
                    Business Domain
                  </label>
                  <input
                    id="policy-domain-input"
                    type="text"
                    value={draftDomain}
                    onChange={(e) => setDraftDomain(e.target.value)}
                    className="w-full rounded-xl border border-white/12 bg-black/35 px-3 py-2 text-xs text-white focus:border-violet-400 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="policy-version-input"
                      className="mb-1 block font-mono text-[10px] font-bold tracking-wider text-violet-300 uppercase"
                    >
                      Version
                    </label>
                    <input
                      id="policy-version-input"
                      type="text"
                      value={draftVersion}
                      onChange={(e) => setDraftVersion(e.target.value)}
                      className="w-full rounded-xl border border-white/12 bg-black/35 px-3 py-2 font-mono text-xs text-white focus:border-violet-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="policy-availability-select"
                      className="mb-1 block font-mono text-[10px] font-bold tracking-wider text-violet-300 uppercase"
                    >
                      Status
                    </label>
                    <select
                      id="policy-availability-select"
                      value={draftAvailability}
                      onChange={(e) =>
                        setDraftAvailability(
                          e.target.value as "available" | "offline"
                        )
                      }
                      className="w-full rounded-xl border border-white/12 bg-[#0d111e] px-3 py-2 text-xs text-white focus:border-violet-400 focus:outline-none"
                    >
                      <option value="available">available</option>
                      <option value="offline">offline</option>
                    </select>
                  </div>
                </div>

                {/* BLURRED GOVERNING POLICY PACKET TEXT */}
                <div className="sm:col-span-2">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor="policy-content-textarea"
                      className="block font-mono text-[10px] font-bold tracking-wider text-violet-300 uppercase"
                    >
                      Governing Policy Packet Text
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsPolicyTextBlurred((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/40 bg-violet-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-violet-200 uppercase hover:border-white hover:text-white"
                    >
                      {isPolicyTextBlurred ? (
                        <>
                          <Eye className="h-3 w-3" aria-hidden="true" />
                          <span>Reveal &amp; Edit</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3 w-3" aria-hidden="true" />
                          <span>Blur Text</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="relative overflow-hidden rounded-2xl border border-white/12 bg-black/40">
                    <textarea
                      id="policy-content-textarea"
                      rows={6}
                      readOnly={isPolicyTextBlurred}
                      value={draftContent}
                      onChange={(e) => setDraftContent(e.target.value)}
                      className={`w-full bg-transparent p-3 font-mono text-xs leading-relaxed text-slate-200 transition-all duration-300 focus:outline-none ${
                        isPolicyTextBlurred
                          ? "pointer-events-none select-none blur-[6px] opacity-60"
                          : "blur-0 opacity-100"
                      }`}
                    />

                    {isPolicyTextBlurred && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#05070e]/45 p-3 text-center backdrop-blur-[3px]">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#ff7a2f] to-[#a78bfa] text-white shadow-lg">
                          <Lock className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <p className="font-display text-xs font-extrabold tracking-wider text-white uppercase">
                          Protected Policy Packet
                        </p>
                        <button
                          type="button"
                          onClick={() => setIsPolicyTextBlurred(false)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-[11px] font-extrabold tracking-wider text-[#05070e] uppercase hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Click to Reveal &amp; Edit</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                <span className="text-[11px] text-slate-400">
                  Browser <code className="font-mono text-violet-300">localStorage</code> preview only.
                </span>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2 text-xs font-extrabold tracking-wider text-[#05070e] uppercase shadow-sm hover:bg-slate-100"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Save Frontend Changes</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {subTab === "backend" && (
          <div
            key="sub-backend"
            className="animate-tab-settings mx-auto max-w-2xl"
          >
            <section
              aria-label="Backend Policy Sync Authorization"
              className="cosmic-glass rounded-3xl border border-violet-400/30 p-6 text-white"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ff7a2f] to-[#a78bfa] text-white">
                  <Lock className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-xl font-extrabold tracking-wide text-white uppercase">
                    Publish to Backend Server
                  </h2>
                  <p className="font-mono text-[10px] tracking-wider text-[#ff9b5e] uppercase">
                    Owner Backend Key Required · {policies.length} Policies Queued
                  </p>
                </div>
              </div>

              <p className="mt-4 text-xs leading-relaxed text-slate-300">
                B2B frontend edits stay isolated to your browser preview. To
                write your updated policy catalog to the live CalibraShield
                backend server, enter the owner&apos;s secret{" "}
                <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-violet-200">
                  ADMIN_POLICY_KEY
                </code>
                .
              </p>

              {syncMeta && (
                <div className="mt-4 rounded-2xl border border-white/10 bg-black/35 px-4 py-3 font-mono text-[11px] text-slate-300">
                  <p>
                    Server Gate:{" "}
                    <strong className="text-white">
                      {syncMeta.backend_sync_enabled
                        ? "Owner Key Armed"
                        : "Locked (ADMIN_POLICY_KEY not set on server)"}
                    </strong>
                  </p>
                  {syncMeta.last_synced_at && (
                    <p className="mt-1">
                      Last Authorized Sync: {syncMeta.synced_count} policies at{" "}
                      {new Date(syncMeta.last_synced_at).toLocaleTimeString()}
                    </p>
                  )}
                </div>
              )}

              <form
                onSubmit={(e) => void handlePublishBackend(e)}
                className="mt-5 space-y-4"
              >
                <div>
                  <label
                    htmlFor="owner-backend-key"
                    className="mb-1.5 block font-mono text-[11px] font-bold tracking-wider text-violet-200 uppercase"
                  >
                    Owner Backend Key
                  </label>
                  <div className="relative">
                    <KeyRound
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="owner-backend-key"
                      type="password"
                      autoComplete="off"
                      value={ownerKey}
                      onChange={(e) => setOwnerKey(e.target.value)}
                      placeholder="Enter owner secret key..."
                      className="w-full rounded-xl border border-white/15 bg-black/45 py-2.5 pr-4 pl-10 font-mono text-xs text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isPublishing}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-extrabold tracking-wider text-[#05070e] uppercase transition-colors hover:bg-slate-100 disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isPublishing
                      ? "Verifying Key..."
                      : "Authorize & Publish Backend"}
                  </span>
                </button>
              </form>

              {publishResult && (
                <div
                  role="alert"
                  className={`mt-4 flex items-start gap-2 rounded-xl border px-3.5 py-3 text-xs ${
                    publishResult.ok
                      ? "border-emerald-400/40 bg-emerald-950/60 text-emerald-100"
                      : "border-rose-400/40 bg-rose-950/60 text-rose-100"
                  }`}
                >
                  {publishResult.ok ? (
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300"
                      aria-hidden="true"
                    />
                  ) : (
                    <ShieldAlert
                      className="mt-0.5 h-4 w-4 shrink-0 text-rose-300"
                      aria-hidden="true"
                    />
                  )}
                  <span>{publishResult.message}</span>
                </div>
              )}
            </section>
          </div>
        )}

        {subTab === "embed" && (
          <div key="sub-embed" className="animate-tab-assistant">
            <EmbedSnippetCard policy={selectedPolicy} />
          </div>
        )}
      </div>
    </div>
  );
}
