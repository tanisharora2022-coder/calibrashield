"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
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

export function PolicySettingsStudio() {
  const [policies, setPolicies] = useState<ManagedPolicy[]>(() =>
    getDefaultManagedPolicies()
  );
  const [selectedId, setSelectedId] = useState<string>(
    () => getDefaultManagedPolicies()[0]?.id ?? ""
  );

  // Form draft fields for selected policy
  const [draftId, setDraftId] = useState("");
  const [draftName, setDraftName] = useState("");
  const [draftTopic, setDraftTopic] = useState("");
  const [draftDomain, setDraftDomain] = useState("");
  const [draftVersion, setDraftVersion] = useState("1.0");
  const [draftAvailability, setDraftAvailability] = useState<
    "available" | "offline"
  >("available");
  const [draftContent, setDraftContent] = useState("");

  // Policy packet text blur privacy state (blurred by default!)
  const [isPolicyTextBlurred, setIsPolicyTextBlurred] = useState(true);

  const [saveBanner, setSaveBanner] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Owner Backend Key publishing state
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
        // Ignore non-fatal status check failure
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
        "Requires supporting bill, written order, or invoice proof.",
      ],
      content:
        "Custom B2B Policy: Requests under this policy require verified documentary proof (bill, invoice, or written order) verified for authenticity. Requests exceeding the stated eligibility window without a recorded written exception are rejected; if required verification is missing, request additional information.",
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
    setSaveBanner(
      `Added "${newPolicy.topicLabel}" to frontend preview. Edit fields below and click Save Frontend Changes.`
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
      `Saved "${cleanName}" in Frontend Preview only. Live now on Page 1 (35mm Film Reel) and Page 2 (AI Assistant).`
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
    setSaveBanner(`Removed custom policy "${target.name}" from frontend preview.`);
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
    setSaveBanner(
      "Restored all default enterprise policies in this browser's frontend preview."
    );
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
    <div className="mx-auto max-w-7xl px-4 pt-12 pb-12 sm:px-6 lg:px-8 lg:pt-8">
      {/* Header Banner */}
      <div className="petrol-card mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#5ec1da]/25 px-6 py-5 text-[#f3f1ea]">
        <div>
          <span className="font-mono text-[10px] tracking-[0.2em] text-[#8fd4e6] uppercase">
            03 · B2B Enterprise Policy Studio
          </span>
          <h1 className="font-display mt-1 text-3xl font-bold tracking-[0.08em] text-[#f3f1ea] uppercase">
            Policy Settings &amp; Owner Sync
          </h1>
          <p className="mt-1 max-w-2xl text-xs text-[#cde2ea]">
            B2B teams can add or edit policies below for instant{" "}
            <strong className="text-white">Frontend Preview</strong> (updates
            Page 1&apos;s 35mm film reel and Page 2&apos;s AI Assistant in this
            browser). Updating the production backend requires the{" "}
            <strong className="text-[#8fd4e6]">Owner Backend Key</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold tracking-wider text-[#f3f1ea] uppercase transition-colors hover:bg-white/20"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>View 35mm Reel</span>
          </Link>
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f1ea] px-3.5 py-2 text-xs font-bold tracking-wider text-[#061c26] uppercase transition-colors hover:bg-white"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Defaults</span>
          </button>
        </div>
      </div>

      {/* Scope Notice Banner */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-100 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
          <span>
            <strong className="text-amber-50">Frontend Preview Mode:</strong> Any
            policy added or edited here saves locally to your browser only and
            immediately drives the Overview Film Strip &amp; AI Assistant.
            Production backend policies stay protected until authorized with the
            Owner Backend Key.
          </span>
        </div>
        <span className="rounded-full border border-amber-300/35 bg-amber-400/15 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-amber-200 uppercase">
          LOCAL BROWSER ONLY
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN: Policy Roster + Owner Backend Key Gate */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="glass-surface rounded-2xl border border-[#5ec1da]/20 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold tracking-wider text-[#f3f1ea] uppercase">
                Active Policies ({policies.length})
              </h2>
              <button
                type="button"
                onClick={handleCreateCustomPolicy}
                className="inline-flex items-center gap-1 rounded-full bg-[#f3f1ea] px-3 py-1.5 text-[11px] font-bold tracking-wider text-[#061c26] uppercase transition-all hover:bg-white"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Policy</span>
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
                      className={`w-full rounded-xl border p-3 text-left transition-all ${
                        active
                          ? "border-[#8fd4e6]/60 bg-gradient-to-r from-[#17556b] to-[#0b3140] text-[#f3f1ea] shadow-[0_8px_22px_rgba(0,0,0,0.4)]"
                          : "border-white/10 bg-[#04141c]/70 text-[#d8ecf2] hover:border-[#5ec1da]/40 hover:bg-[#08222f]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-mono text-[10px] font-semibold ${
                            active ? "text-[#9ee4f5]" : "text-[#7cc0d4]"
                          }`}
                        >
                          {policy.id}
                        </span>
                        {(policy.isCustom || policy.modifiedLocally) && (
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-semibold uppercase ${
                              active
                                ? "bg-amber-400/25 text-amber-200"
                                : "bg-amber-500/20 text-amber-300"
                            }`}
                          >
                            {policy.isCustom ? "Custom" : "Edited"}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-semibold leading-snug">
                        {policy.name}
                      </p>
                      <p
                        className={`mt-0.5 text-[11px] ${
                          active ? "text-[#cde6ee]" : "text-[#8db3c0]"
                        }`}
                      >
                        Assistant Topic: {policy.topicLabel} · v{policy.version}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* OWNER BACKEND KEY GATE PANEL */}
          <section
            aria-label="Backend Policy Sync Authorization"
            className="petrol-card rounded-2xl border border-[#5ec1da]/30 p-5 text-[#f3f1ea]"
          >
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-[#8fd4e6]">
                <Lock className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-base font-semibold tracking-wider text-[#f3f1ea] uppercase">
                  Publish to Backend
                </h2>
                <p className="font-mono text-[10px] tracking-wider text-[#9bc8d6] uppercase">
                  Owner Backend Key Required
                </p>
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[#cfe3ea]">
              B2B frontend edits stay isolated to your browser. To persist
              policy changes to the live CalibraShield backend server, enter the
              owner&apos;s secret{" "}
              <code className="rounded bg-white/10 px-1 py-0.5 font-mono text-[11px] text-[#a8e2f0]">
                ADMIN_POLICY_KEY
              </code>
              .
            </p>

            {syncMeta && (
              <div className="mt-3 rounded-xl border border-white/12 bg-black/30 px-3 py-2 font-mono text-[10px] text-[#b4dae6]">
                <p>
                  Server Gate:{" "}
                  <strong className="text-white">
                    {syncMeta.backend_sync_enabled
                      ? "Owner Key Armed"
                      : "Locked (ADMIN_POLICY_KEY not set on server)"}
                  </strong>
                </p>
                {syncMeta.last_synced_at && (
                  <p className="mt-0.5">
                    Last Sync: {syncMeta.synced_count} policies at{" "}
                    {new Date(syncMeta.last_synced_at).toLocaleTimeString()}
                  </p>
                )}
              </div>
            )}

            <form
              onSubmit={(e) => void handlePublishBackend(e)}
              className="mt-4 space-y-3"
            >
              <div>
                <label
                  htmlFor="owner-backend-key"
                  className="mb-1 block font-mono text-[10px] font-semibold tracking-wider text-[#a8e2f0] uppercase"
                >
                  Owner Backend Key
                </label>
                <div className="relative">
                  <KeyRound
                    className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8bb6c4]"
                    aria-hidden="true"
                  />
                  <input
                    id="owner-backend-key"
                    type="password"
                    autoComplete="off"
                    value={ownerKey}
                    onChange={(e) => setOwnerKey(e.target.value)}
                    placeholder="Enter owner secret key..."
                    className="w-full rounded-xl border border-white/20 bg-[#041219] py-2 pr-3 pl-9 font-mono text-xs text-white placeholder:text-[#6d94a3] focus:border-[#8fd4e6] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isPublishing}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#f3f1ea] px-4 py-2 text-xs font-bold tracking-wider text-[#061c26] uppercase transition-colors hover:bg-white disabled:opacity-50"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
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
                className={`mt-3 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs ${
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
        </aside>

        {/* RIGHT COLUMN: Frontend Policy Editor Form (with Blurred Governing Policy Packet Text) */}
        <section className="lg:col-span-8">
          <form
            onSubmit={handleSaveFrontend}
            className="glass-surface rounded-2xl border border-[#5ec1da]/20 p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <h2 className="font-display text-xl font-bold tracking-wider text-[#f3f1ea] uppercase">
                  Frontend Policy Editor
                </h2>
                <p className="text-xs text-[#9ec6d4]">
                  Customize rules, wording, or topics for B2B client demos in
                  this browser.
                </p>
              </div>
              {selectedPolicy?.isCustom && (
                <button
                  type="button"
                  onClick={() => handleDeleteCustomPolicy(selectedPolicy.id)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/35 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Delete Custom Policy</span>
                </button>
              )}
            </div>

            {saveBanner && (
              <div
                role="status"
                className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-medium text-emerald-100"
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
                className="mt-4 flex items-center gap-2 rounded-xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-100"
              >
                <AlertCircle
                  className="h-4 w-4 shrink-0 text-rose-300"
                  aria-hidden="true"
                />
                <span>{formError}</span>
              </div>
            )}

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="policy-id-input"
                  className="mb-1 block font-mono text-[11px] font-semibold tracking-wider text-[#9ee4f5] uppercase"
                >
                  Policy ID
                </label>
                <input
                  id="policy-id-input"
                  type="text"
                  value={draftId}
                  onChange={(e) => setDraftId(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#04131b] px-3 py-2 font-mono text-xs text-[#f3f1ea] focus:border-[#8fd4e6] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="policy-topic-input"
                  className="mb-1 block font-mono text-[11px] font-semibold tracking-wider text-[#9ee4f5] uppercase"
                >
                  Assistant Option Label
                </label>
                <input
                  id="policy-topic-input"
                  type="text"
                  value={draftTopic}
                  onChange={(e) => setDraftTopic(e.target.value)}
                  placeholder="e.g., Refund, Warranty, Shipping Claim"
                  className="w-full rounded-xl border border-white/15 bg-[#04131b] px-3 py-2 text-xs text-[#f3f1ea] placeholder:text-[#638897] focus:border-[#8fd4e6] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="policy-name-input"
                  className="mb-1 block font-mono text-[11px] font-semibold tracking-wider text-[#9ee4f5] uppercase"
                >
                  Policy Title
                </label>
                <input
                  id="policy-name-input"
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#04131b] px-3 py-2 text-xs text-[#f3f1ea] focus:border-[#8fd4e6] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="policy-domain-input"
                  className="mb-1 block font-mono text-[11px] font-semibold tracking-wider text-[#9ee4f5] uppercase"
                >
                  Business Domain
                </label>
                <input
                  id="policy-domain-input"
                  type="text"
                  value={draftDomain}
                  onChange={(e) => setDraftDomain(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#04131b] px-3 py-2 text-xs text-[#f3f1ea] focus:border-[#8fd4e6] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="policy-version-input"
                    className="mb-1 block font-mono text-[11px] font-semibold tracking-wider text-[#9ee4f5] uppercase"
                  >
                    Version
                  </label>
                  <input
                    id="policy-version-input"
                    type="text"
                    value={draftVersion}
                    onChange={(e) => setDraftVersion(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#04131b] px-3 py-2 font-mono text-xs text-[#f3f1ea] focus:border-[#8fd4e6] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="policy-availability-select"
                    className="mb-1 block font-mono text-[11px] font-semibold tracking-wider text-[#9ee4f5] uppercase"
                  >
                    Source Status
                  </label>
                  <select
                    id="policy-availability-select"
                    value={draftAvailability}
                    onChange={(e) =>
                      setDraftAvailability(
                        e.target.value as "available" | "offline"
                      )
                    }
                    className="w-full rounded-xl border border-white/15 bg-[#04131b] px-3 py-2 text-xs text-[#f3f1ea] focus:border-[#8fd4e6] focus:outline-none"
                  >
                    <option value="available">available</option>
                    <option value="offline">offline</option>
                  </select>
                </div>
              </div>

              {/* BLURRED GOVERNING POLICY PACKET TEXT AREA */}
              <div className="sm:col-span-2">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="policy-content-textarea"
                    className="block font-mono text-[11px] font-semibold tracking-wider text-[#9ee4f5] uppercase"
                  >
                    Governing Policy Packet Text
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsPolicyTextBlurred((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#8fd4e6]/30 bg-white/6 px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider text-[#bcecf8] uppercase transition-colors hover:border-[#8fd4e6] hover:bg-white/12"
                  >
                    {isPolicyTextBlurred ? (
                      <>
                        <Eye className="h-3 w-3" aria-hidden="true" />
                        <span>Reveal &amp; Edit</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3 w-3" aria-hidden="true" />
                        <span>Blur Policy Text</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="relative overflow-hidden rounded-xl border border-white/15 bg-[#04131b]">
                  <textarea
                    id="policy-content-textarea"
                    rows={10}
                    readOnly={isPolicyTextBlurred}
                    value={draftContent}
                    onChange={(e) => setDraftContent(e.target.value)}
                    className={`w-full bg-transparent p-3.5 font-mono text-xs leading-relaxed text-[#e2f1f6] transition-all duration-300 focus:outline-none ${
                      isPolicyTextBlurred
                        ? "pointer-events-none select-none blur-[6px] opacity-65"
                        : "blur-0 opacity-100"
                    }`}
                  />

                  {isPolicyTextBlurred && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[#04131b]/35 p-4 text-center backdrop-blur-[3px]">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#8fd4e6]/35 bg-[#082431]/90 text-[#8fd4e6] shadow-md">
                        <Lock className="h-4.5 w-4.5" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="font-display text-sm font-semibold tracking-[0.14em] text-[#f3f1ea] uppercase">
                          Protected Policy Packet
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#b4d9e5]">
                          Internal governing clauses are blurred by default for
                          confidentiality.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsPolicyTextBlurred(false)}
                        className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[#f3f1ea] px-4 py-1.5 text-[11px] font-bold tracking-wider text-[#061c26] uppercase shadow-sm transition-colors hover:bg-white"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Click to Reveal &amp; Edit</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
              <p className="text-[11px] text-[#8db6c4]">
                Saves to browser <code className="font-mono text-[#bcecf8]">localStorage</code>{" "}
                only. Backend remains unchanged unless synced with Owner Key.
              </p>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-full bg-[#f3f1ea] px-5 py-2.5 text-xs font-bold tracking-wider text-[#061c26] uppercase shadow-sm transition-all hover:bg-white"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save Frontend Changes</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
