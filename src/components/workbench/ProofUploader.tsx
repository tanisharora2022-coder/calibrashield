"use client";

import { useRef, useState } from "react";
import { AlertCircle, FileText, ImagePlus, ShieldCheck, X } from "lucide-react";
import type { ProofAttachment } from "@/lib/schemas";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);
const MAX_FILE_BYTES = 4 * 1024 * 1024; // 4 MB
const MAX_FILES = 3;

export interface UploadedProofItem {
  attachment: ProofAttachment;
  previewUrl: string;
}

export interface ProofUploaderProps {
  proofs: readonly UploadedProofItem[];
  required?: boolean;
  requiredHint?: string;
  disabled?: boolean;
  onAddProofs: (items: UploadedProofItem[]) => void;
  onRemoveProof: (proofId: string) => void;
}

export function ProofUploader({
  proofs,
  required = false,
  requiredHint,
  disabled = false,
  onAddProofs,
  onRemoveProof,
}: ProofUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = async (fileList: FileList | null | undefined) => {
    setUploadError(null);
    if (!fileList || fileList.length === 0) return;

    const remainingSlots = MAX_FILES - proofs.length;
    if (remainingSlots <= 0) {
      setUploadError(`Maximum ${MAX_FILES} proof files allowed per case.`);
      return;
    }

    const selected = Array.from(fileList).slice(0, remainingSlots);
    const results: UploadedProofItem[] = [];

    for (let i = 0; i < selected.length; i += 1) {
      const file = selected[i];
      if (!ALLOWED_MIME_TYPES.has(file.type)) {
        setUploadError(
          `"${file.name}" is not supported. Upload PNG, JPG, WEBP, or PDF.`
        );
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        setUploadError(`"${file.name}" exceeds the 4 MB limit.`);
        continue;
      }

      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          resolve(typeof reader.result === "string" ? reader.result : "");
        reader.onerror = () => reject(new Error("Read failed"));
        reader.readAsDataURL(file);
      }).catch(() => "");

      const commaIndex = dataUrl.indexOf(",");
      if (commaIndex === -1) {
        setUploadError(`Could not read "${file.name}".`);
        continue;
      }

      const base64Data = dataUrl.slice(commaIndex + 1);
      const nextIndex = proofs.length + results.length + 1;
      const prefix = file.type === "application/pdf" ? "PROOF-PDF" : "PROOF-IMG";
      const id = `${prefix}-0${nextIndex}`;

      results.push({
        attachment: {
          id,
          filename: file.name,
          mime_type: file.type as ProofAttachment["mime_type"],
          base64_data: base64Data,
        },
        previewUrl: dataUrl,
      });
    }

    if (results.length > 0) {
      onAddProofs(results);
    }
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-[0.08em] text-zinc-900">
          Receipt, Invoice or PDF Proof{" "}
          {required ? (
            <span className="ml-1 inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-900">
              Required
            </span>
          ) : (
            <span className="font-normal normal-case tracking-normal text-zinc-400">
              (Optional · up to {MAX_FILES})
            </span>
          )}
        </span>
        {proofs.length > 0 && (
          <span className="font-mono text-[11px] text-zinc-500">
            {proofs.length}/{MAX_FILES} attached
          </span>
        )}
      </div>

      {required && proofs.length === 0 && (
        <p className="rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-900">
          {requiredHint ??
            "Please upload a receipt, invoice, or photo proof (Image or PDF) to verify this request."}
        </p>
      )}

      {proofs.length > 0 && (
        <ul className="space-y-2">
          {proofs.map(({ attachment, previewUrl }) => {
            const isPdf = attachment.mime_type === "application/pdf";
            return (
              <li
                key={attachment.id}
                className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-zinc-50/80 p-2.5"
              >
                {isPdf ? (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700">
                    <FileText className="h-5 w-5" aria-hidden="true" />
                  </div>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewUrl}
                    alt={`Uploaded proof ${attachment.filename}`}
                    className="h-12 w-12 shrink-0 rounded-lg border border-zinc-200 object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-xs font-semibold text-zinc-900">
                      {attachment.filename}
                    </p>
                    <span className="shrink-0 font-mono text-[10px] text-zinc-500">
                      {attachment.id}
                    </span>
                  </div>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-emerald-700">
                    <ShieldCheck
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {isPdf
                        ? "PDF will be read & cross-checked against records"
                        : "AI will read, check for edits & cross-check records"}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setUploadError(null);
                    onRemoveProof(attachment.id);
                  }}
                  aria-label={`Remove ${attachment.filename}`}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-500 transition-colors hover:border-zinc-400 hover:text-zinc-900 disabled:opacity-50"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {proofs.length < MAX_FILES && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (!disabled) void handleFiles(e.dataTransfer.files);
          }}
          className={`rounded-xl border border-dashed p-4 text-center transition-colors ${
            isDragging
              ? "border-purple-500 bg-fuchsia-50/50"
              : "border-zinc-300 bg-zinc-50/60 hover:border-purple-400 hover:bg-zinc-50"
          }`}
        >
          <input
            ref={inputRef}
            id="proof-image-upload"
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp,application/pdf"
            disabled={disabled}
            onChange={(e) => void handleFiles(e.target.files)}
            className="sr-only"
          />
          <label
            htmlFor="proof-image-upload"
            className={`flex cursor-pointer flex-col items-center gap-1.5 ${
              disabled ? "pointer-events-none opacity-50" : ""
            }`}
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-700">
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-xs font-medium text-zinc-900">
              Upload receipt, PDF invoice, or damage photo
            </span>
            <span className="text-[11px] text-zinc-500">
              PNG, JPG, WEBP, or PDF up to 4 MB · Cross-checks against database
              records
            </span>
          </label>
        </div>
      )}

      {uploadError && (
        <div
          role="alert"
          className="flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{uploadError}</span>
        </div>
      )}
    </div>
  );
}
