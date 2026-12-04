"use client";

import { CheckCircle2, FileText, Loader2, TriangleAlert, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { attachPdf, attachProgramPdf, attachSubjectPyqPdf } from "@/lib/admin/actions";
import type { PdfDocumentKind } from "@/lib/pdf-documents";
import { createClient } from "@/lib/supabase/client";

/** Matches the `notes` bucket's file_size_limit. */
const MAX_BYTES = 20 * 1024 * 1024;

type Phase =
  | { kind: "idle" }
  | { kind: "uploading"; label: string }
  | { kind: "done"; message: string }
  | { kind: "error"; message: string };

/**
 * Uploads a PDF straight from the admin's browser to the private `notes` bucket
 * (storage policy: admins only), then attaches it to the module's document of `kind`,
 * or, with `programId`, to that code program, or, with `subjectId`, as new PYQ papers of
 * that subject (several files at once, each named after its file).
 */
export function PdfUpload({
  moduleId,
  kind,
  programId,
  subjectId,
  title,
  hasPdf,
  hint,
}: {
  /** Not needed with `subjectId`. */
  moduleId?: string;
  /** The module document to attach to, unless `programId` is given. */
  kind?: PdfDocumentKind;
  programId?: string;
  subjectId?: string;
  title?: string;
  hasPdf: boolean;
  /** What students see, shown while no PDF is attached. */
  hint: string;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });

  /** Uploads and attaches one file. */
  async function uploadOne(file: File): Promise<{ ok: boolean; message: string }> {
    const fail = (message: string) => ({ ok: false, message });
    if (file.type !== "application/pdf") return fail(`${file.name} is not a PDF.`);
    if (file.size > MAX_BYTES) return fail(`${file.name} is larger than 20 MB.`);
    const folder = subjectId ? `subjects/${subjectId}` : moduleId;
    if (!folder) return fail("Nothing to attach the PDF to.");
    const path = `${folder}/${crypto.randomUUID()}.pdf`;
    const { error } = await createClient()
      .storage.from("notes")
      .upload(path, file, { contentType: "application/pdf", upsert: false });
    if (error) return fail(`Upload of ${file.name} failed: ${error.message}`);
    const result = subjectId
      ? await attachSubjectPyqPdf({ subjectId, path, title: paperTitle(file.name) })
      : programId
        ? await attachProgramPdf({ programId, path })
        : moduleId && kind && title
          ? await attachPdf({ moduleId, kind, path, title })
          : { status: "error" as const, message: "Nothing to attach the PDF to." };
    if (result.status === "error") return fail(result.message ?? `Couldn't attach ${file.name}.`);
    return { ok: true, message: result.message ?? "PDF attached." };
  }

  async function upload(files: File[]) {
    const errors: string[] = [];
    let added = 0;
    let lastMessage = "";
    for (const [index, file] of files.entries()) {
      setPhase({
        kind: "uploading",
        label: files.length > 1 ? `Uploading ${index + 1} of ${files.length}…` : "Uploading…",
      });
      const outcome = await uploadOne(file);
      if (outcome.ok) {
        added += 1;
        lastMessage = outcome.message;
      } else errors.push(outcome.message);
    }
    if (added) router.refresh();
    if (errors.length) {
      setPhase({
        kind: "error",
        message: added ? `${added} added. ${errors.join(" ")}` : errors.join(" "),
      });
    } else {
      setPhase({
        kind: "done",
        message: files.length > 1 ? `${added} PYQ papers added.` : lastMessage,
      });
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border-2 border-dashed p-4">
      <div className="flex flex-wrap items-center gap-3">
        <FileText className="size-5 text-muted-foreground" aria-hidden="true" />
        <p className="flex-1 text-sm">
          {subjectId
            ? hint
            : hasPdf
              ? "A PDF is attached. Students see it (view only, no download)."
              : hint}
        </p>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          multiple={Boolean(subjectId)}
          className="sr-only"
          aria-label={subjectId ? "Choose PDFs" : "Choose a PDF"}
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (files.length) void upload(subjectId ? files : files.slice(0, 1));
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={phase.kind === "uploading"}
          onClick={() => inputRef.current?.click()}
        >
          {phase.kind === "uploading" ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <Upload aria-hidden="true" />
          )}
          {subjectId ? "Upload PDFs" : hasPdf ? "Replace PDF" : "Upload PDF"}
        </Button>
      </div>
      <p role="status" aria-live="polite" className="text-sm">
        {phase.kind === "uploading" ? phase.label : null}
        {phase.kind === "done" ? (
          <span className="inline-flex items-center gap-1 font-semibold text-success">
            <CheckCircle2 className="size-4" aria-hidden="true" />
            {phase.message}
          </span>
        ) : null}
        {phase.kind === "error" ? (
          <span className="inline-flex items-center gap-1 font-semibold text-destructive">
            <TriangleAlert className="size-4" aria-hidden="true" />
            {phase.message}
          </span>
        ) : null}
      </p>
    </div>
  );
}

/** "May_2024 IT.pdf" -> "May 2024 IT": the paper's starting name, editable afterwards. */
function paperTitle(fileName: string) {
  const name = fileName
    .replace(/\.pdf$/i, "")
    .replace(/[_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return (name || "PYQ paper").slice(0, 120);
}
