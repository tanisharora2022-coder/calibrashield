"use client";

import { useRef, useState } from "react";
import { AlertCircle, ImagePlus, ShieldCheck, X } from "lucide-react";
import type { ProofAttachment } from "@/lib/schemas";

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_FILE_BYTES = 4 * 1024 * 1024; // 4 MB

export interface ProofUploaderProps {
  proof: ProofAttachment | null;
  previewUrl: string | null;
  disabled?: boolean;
  onAttach: (proof: ProofAttachment, previewUrl: string) => void;
  onRemove: () => void;
}

export function ProofUploader({
  proof,
  previewUrl,
  disabled = false,
  onAttach,
  onRemove,
}: ProofUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = (file: File | undefined) => {
    setUploadError(null);
    if (!file) return;

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      setUploadError("Please upload a PNG, JPG, or WEBP image.");
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setUploadError("Image is too large. Maximum size is 4 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      const commaIndex = dataUrl.indexOf(",");
      if (commaIndex === -1) {
        setUploadError("Could not read image file.");
        return;
      }

      const base64Data = dataUrl.slice(commaIndex + 1);
      onAttach(
        {
          id: "PROOF-IMG-01",
          filename: file.name,
          mime_type: file.type as ProofAttachment["mime_type"],
          base64_data: base64Data,
        },
        dataUrl
      );
    };
    reader.onerror = () => {
      setUploadError("Failed to read image file.");
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-[0.08em] text-zinc-900">
          Receipt or Proof Image{" "}
          <span className="font-normal normal-case tracking-normal text-zinc-400">
            (Optional)
          </span>
        </span>
        {proof && (
          <span className="font-mono text-[11px] text-zinc-500">
            {proof.id}
          </span>
        )}
      </div>

      {proof && previewUrl ? (
        <div className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-zinc-50/80 p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt={`Uploaded proof ${proof.filename}`}
            className="h-14 w-14 shrink-0 rounded-lg border border-zinc-200 object-cover"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-zinc-900">
              {proof.filename}
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>AI will read receipt &amp; check for AI/patch edits</span>
            </p>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setUploadError(null);
              if (inputRef.current) inputRef.current.value = "";
              onRemove();
            }}
            aria-label="Remove uploaded proof image"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-500 transition-colors hover:border-zinc-400 hover:text-zinc-900 disabled:opacity-50"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (!disabled) handleFile(e.dataTransfer.files?.[0]);
          }}
          className={`rounded-xl border border-dashed p-4 text-center transition-colors ${
            isDragging
              ? "border-zinc-900 bg-fuchsia-50/50"
              : "border-zinc-300 bg-zinc-50/60 hover:border-zinc-400 hover:bg-zinc-50"
          }`}
        >
          <input
            ref={inputRef}
            id="proof-image-upload"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={disabled}
            onChange={(e) => handleFile(e.target.files?.[0])}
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
              Upload receipt, invoice, or damage photo
            </span>
            <span className="text-[11px] text-zinc-500">
              PNG, JPG, WEBP up to 4 MB · Reads facts &amp; checks for AI or
              patched edits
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
