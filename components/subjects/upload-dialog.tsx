"use client";

import {
  CheckCircle2,
  FileUp,
  Loader2,
  ShieldAlert,
  UploadCloud,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { CATEGORY_META } from "@/components/ui/category";
import { useToast } from "@/components/ui/toast";
import { CATEGORIES, MAX_UPLOAD_BYTES } from "@/lib/constants";
import type { DocCategory } from "@/lib/types";
import { cn, formatBytes, stripFileExtension } from "@/lib/utils";

export function UploadDialog({
  open,
  onClose,
  subjectId,
  subjectName,
  defaultCategory = "notes",
}: {
  open: boolean;
  onClose: () => void;
  subjectId: string;
  subjectName: string;
  defaultCategory?: DocCategory;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState<DocCategory>(defaultCategory);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCategory(defaultCategory);
    setTitle("");
    setDescription("");
    setFile(null);
    setPages(null);
    setProgress(0);
    setError(null);
    setUploading(false);
  }, [open, defaultCategory]);

  async function inspectFile(nextFile: File) {
    setError(null);
    if (nextFile.size > MAX_UPLOAD_BYTES) {
      setError("That PDF is larger than 25 MB. Compress it or split it into smaller files.");
      return;
    }
    const isPdf = nextFile.type === "application/pdf" || nextFile.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setError("Only PDF documents can be shared on DOCURIO.");
      return;
    }

    setFile(nextFile);
    setTitle((current) => current || stripFileExtension(nextFile.name));
    setPages(null);

    try {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      const buffer = new Uint8Array(await nextFile.arrayBuffer());
      const pdf = await pdfjs.getDocument({ data: buffer }).promise;
      setPages(pdf.numPages);
      await pdf.destroy();
    } catch {
      setPages(1);
    }
  }

  function onDrop(event: React.DragEvent) {
    event.preventDefault();
    setDragging(false);
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) void inspectFile(dropped);
  }

  async function handleUpload(event: React.FormEvent) {
    event.preventDefault();
    if (!file) {
      setError("Choose a PDF to upload first.");
      return;
    }
    if (title.trim().length < 2) {
      setError("Give this document a title.");
      return;
    }

    setUploading(true);
    setError(null);
    setProgress(2);

    const form = new FormData();
    form.append("file", file);
    form.append("subjectId", subjectId);
    form.append("category", category);
    form.append("title", title);
    form.append("description", description);
    form.append("pages", String(pages ?? 1));

    try {
      const result = await new Promise<{ ok: boolean; error?: string }>((resolve) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/documents");
        xhr.upload.onprogress = (progressEvent) => {
          if (progressEvent.lengthComputable) {
            setProgress(Math.max(3, Math.round((progressEvent.loaded / progressEvent.total) * 96)));
          }
        };
        xhr.onload = () => {
          let message: string | undefined;
          try {
            const data = JSON.parse(xhr.responseText) as { error?: string };
            message = data.error;
          } catch {
            /* ignore */
          }
          resolve({ ok: xhr.status >= 200 && xhr.status < 300, error: message });
        };
        xhr.onerror = () => resolve({ ok: false, error: "Network error while uploading." });
        xhr.send(form);
      });

      if (!result.ok) {
        setError(result.error ?? "Upload failed. Please try again.");
        setUploading(false);
        setProgress(0);
        return;
      }

      setProgress(100);
      toast({
        title: "PDF shared",
        description: `“${title}” is now available in ${CATEGORY_META[category].label}.`,
        tone: "success",
      });
      onClose();
      router.refresh();
    } catch {
      setError("Upload failed. Please try again.");
      setUploading(false);
      setProgress(0);
    }
  }

  return (
    <Modal
      open={open}
      onClose={uploading ? () => undefined : onClose}
      title="Share a PDF"
      description={`Upload to ${subjectName}. Students can view and download every file.`}
      footer={
        <>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} disabled={uploading}>
            Cancel
          </button>
          <button
            type="submit"
            form="upload-form"
            className="btn btn-accent btn-sm"
            disabled={uploading || !file}
          >
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
            {uploading ? `Uploading ${progress}%` : "Upload PDF"}
          </button>
        </>
      }
    >
      <form id="upload-form" onSubmit={handleUpload} className="space-y-4">
        <div>
          <span className="label">Folder</span>
          <div className="grid grid-cols-3 gap-1.5">
            {CATEGORIES.map((item) => {
              const meta = CATEGORY_META[item.id];
              const selected = category === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCategory(item.id)}
                  className={cn(
                    "flex flex-col items-start gap-1.5 rounded-lg border p-2.5 text-left transition",
                    selected
                      ? "border-slate-400 bg-slate-50 ring-1 ring-slate-900/10 dark:border-zinc-500 dark:bg-zinc-800/60 dark:ring-white/10"
                      : "border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/40 dark:hover:border-zinc-700",
                  )}
                >
                  <span className={cn("flex h-6 w-6 items-center justify-center rounded-md", meta.tint)}>
                    <meta.icon className="h-3 w-3" />
                  </span>
                  <span className="text-[11px] font-medium leading-tight text-zinc-700 dark:text-zinc-300">
                    {item.id === "question-banks" ? "Q-Banks" : item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="upload-title" className="label">
            Document title
          </label>
          <input
            id="upload-title"
            className="input"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Unit 5 — Dynamic Programming Notes"
            maxLength={160}
            disabled={uploading}
            required
          />
        </div>

        <div>
          <label htmlFor="upload-description" className="label">
            Short description <span className="font-normal text-zinc-400">(optional)</span>
          </label>
          <textarea
            id="upload-description"
            className="textarea min-h-[64px]"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What does this document cover?"
            maxLength={400}
            disabled={uploading}
          />
        </div>

        <div>
          <span className="label">PDF file</span>

          {file ? (
            <div className="rounded-lg border border-zinc-200 bg-zinc-50/60 p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-500 dark:bg-rose-500/10 dark:text-rose-400">
                  <FileUp className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-medium text-zinc-800 dark:text-zinc-200">
                    {file.name}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-zinc-400 dark:text-zinc-500">
                    <span>{formatBytes(file.size)}</span>
                    <span className="h-2.5 w-px bg-zinc-200 dark:bg-zinc-700" />
                    <span>{pages ? `${pages} page${pages === 1 ? "" : "s"}` : "Reading pages…"}</span>
                    {pages ? <CheckCircle2 className="h-3 w-3 text-emerald-500" /> : null}
                  </p>
                </div>
                {!uploading ? (
                  <button
                    type="button"
                    onClick={() => {
                      setFile(null);
                      setPages(null);
                      if (inputRef.current) inputRef.current.value = "";
                    }}
                    className="icon-btn h-7 w-7"
                    aria-label="Remove selected file"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>

              {uploading ? (
                <div className="mt-3">
                  <div className="h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-slate-800 transition-all duration-300 dark:bg-zinc-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[10px] text-zinc-400 dark:text-zinc-500">
                    Uploading to {CATEGORY_META[category].label.toLowerCase()}… keep this tab open.
                  </p>
                </div>
              ) : null}
            </div>
          ) : (
            <div
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              onClick={() => inputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") inputRef.current?.click();
              }}
              className={cn(
                "flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-4 py-7 text-center transition",
                dragging
                  ? "border-slate-500 bg-slate-50 dark:border-zinc-400 dark:bg-zinc-800/60"
                  : "border-zinc-300 bg-zinc-50/50 hover:border-zinc-400 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900/30 dark:hover:border-zinc-600",
              )}
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-400 shadow-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400">
                <UploadCloud className="h-4.5 w-4.5" />
              </span>
              <p className="mt-2.5 text-[12.5px] font-medium text-zinc-700 dark:text-zinc-300">
                Drop your PDF here, or <span className="font-medium text-slate-900 underline underline-offset-2 dark:text-white">browse</span>
              </p>
              <p className="mt-1 text-[10.5px] text-zinc-400 dark:text-zinc-500">
                PDF only · up to 25 MB · page count is detected automatically
              </p>
            </div>
          )}
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(event) => {
              const selected = event.target.files?.[0];
              if (selected) void inspectFile(selected);
            }}
          />
        </div>

        {error ? (
          <div className="flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-2.5 text-[12px] leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}
      </form>
    </Modal>
  );
}
