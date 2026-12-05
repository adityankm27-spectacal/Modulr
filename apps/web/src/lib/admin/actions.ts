"use server";

import { z } from "zod";
import { getViewer, isAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { validateQuestionImport, type ImportValidation } from "@/lib/question-import";
import { configuredProviderName, getVideoProvider } from "@/lib/video";
import { PDF_DOCUMENT_KINDS } from "@/lib/pdf-documents";
import { SLIDE_MAX_BYTES, SLIDE_PATH_PATTERN, slideExtension } from "@/lib/slide-files";
import { providerChaptersUpdate } from "@/lib/video/chapters";
import type { UploadTarget } from "@/lib/video/types";
import { AdminError, check, runAdminAction } from "./action";
import type { ActionState } from "./state";
import {
  branchSchema,
  checkbox,
  collegeSchema,
  documentSchema,
  formulaCardSchema,
  idSchema,
  moduleSchema,
  codeProgramSchema,
  practicalBulkSchema,
  practicalSchema,
  PUBLISHABLE,
  questionSchema,
  REORDERABLE,
  subjectSchema,
  syllabusSchema,
  videoSchema,
} from "./schemas";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Fails with a clear message when an update or delete matched no row. */
function mustAffect<T>(rows: T[] | null, what: string): T {
  const row = rows?.[0];
  if (!row) throw new AdminError(`That ${what} no longer exists. Reload the page.`);
  return row;
}

async function assertEmpty(
  supabase: Supabase,
  checks: {
    table:
      | "branches"
      | "syllabus_versions"
      | "subjects"
      | "modules"
      | "questions"
      | "videos"
      | "documents"
      | "formula_cards"
      | "topics";
    column: string;
    id: string;
    label: string;
  }[],
) {
  for (const c of checks) {
    const { count, error } = await supabase
      .from(c.table)
      .select("id", { count: "exact", head: true })
      .eq(c.column, c.id);
    check(error);
    if (count) {
      throw new AdminError(`Remove its ${c.label} first (${count} left). Nothing was deleted.`);
    }
  }
}

// --- Colleges, branches, syllabus versions ----------------------------------

export async function saveCollege(_: ActionState, form: FormData) {
  return runAdminAction(form, collegeSchema, async ({ id, ...values }, supabase) => {
    const values_ = { ...values, short_code: values.short_code.toUpperCase() };
    if (id) {
      const { data, error } = await supabase
        .from("colleges")
        .update(values_)
        .eq("id", id)
        .select("id");
      check(error);
      mustAffect(data, "college");
      return "College saved";
    }
    check((await supabase.from("colleges").insert(values_)).error);
    return "College added";
  });
}

export async function deleteCollege(_: ActionState, form: FormData) {
  return runAdminAction(form, idSchema, async ({ id }, supabase) => {
    await assertEmpty(supabase, [
      { table: "branches", column: "college_id", id, label: "branches" },
    ]);
    const { data, error } = await supabase.from("colleges").delete().eq("id", id).select("id");
    check(error);
    mustAffect(data, "college");
    return "College deleted";
  });
}

export async function saveBranch(_: ActionState, form: FormData) {
  return runAdminAction(form, branchSchema, async ({ id, ...values }, supabase) => {
    const values_ = { ...values, code: values.code.toUpperCase() };
    if (id) {
      const { data, error } = await supabase
        .from("branches")
        .update(values_)
        .eq("id", id)
        .select("id");
      check(error);
      mustAffect(data, "branch");
      return "Branch saved";
    }
    check((await supabase.from("branches").insert(values_)).error);
    return "Branch added";
  });
}

export async function deleteBranch(_: ActionState, form: FormData) {
  return runAdminAction(form, idSchema, async ({ id }, supabase) => {
    await assertEmpty(supabase, [
      { table: "syllabus_versions", column: "branch_id", id, label: "syllabus versions" },
    ]);
    const { data, error } = await supabase.from("branches").delete().eq("id", id).select("id");
    check(error);
    mustAffect(data, "branch");
    return "Branch deleted";
  });
}

export async function saveSyllabus(_: ActionState, form: FormData) {
  return runAdminAction(form, syllabusSchema, async ({ id, ...values }, supabase) => {
    // Only one current syllabus per branch: clear the flag elsewhere first.
    if (values.is_current) {
      let clear = supabase
        .from("syllabus_versions")
        .update({ is_current: false })
        .eq("branch_id", values.branch_id)
        .eq("is_current", true);
      if (id) clear = clear.neq("id", id);
      check((await clear).error);
    }
    if (id) {
      const { data, error } = await supabase
        .from("syllabus_versions")
        .update(values)
        .eq("id", id)
        .select("id");
      check(error);
      mustAffect(data, "syllabus version");
      return "Syllabus version saved";
    }
    check((await supabase.from("syllabus_versions").insert(values)).error);
    return "Syllabus version added";
  });
}

export async function deleteSyllabus(_: ActionState, form: FormData) {
  return runAdminAction(form, idSchema, async ({ id }, supabase) => {
    await assertEmpty(supabase, [
      { table: "subjects", column: "syllabus_version_id", id, label: "subjects" },
    ]);
    const { data, error } = await supabase
      .from("syllabus_versions")
      .delete()
      .eq("id", id)
      .select("id");
    check(error);
    mustAffect(data, "syllabus version");
    return "Syllabus version deleted";
  });
}

// --- Subjects and modules ----------------------------------------------------

export async function saveSubject(_: ActionState, form: FormData) {
  return runAdminAction(form, subjectSchema, async ({ id, ...values }, supabase) => {
    if (id) {
      const { data, error } = await supabase
        .from("subjects")
        .update(values)
        .eq("id", id)
        .select("id");
      check(error);
      mustAffect(data, "subject");
      return "Subject saved";
    }
    const { count } = await supabase
      .from("subjects")
      .select("id", { count: "exact", head: true })
      .eq("syllabus_version_id", values.syllabus_version_id);
    check(
      (await supabase.from("subjects").insert({ ...values, sort_order: (count ?? 0) + 1 })).error,
    );
    return "Subject added";
  });
}

export async function deleteSubject(_: ActionState, form: FormData) {
  return runAdminAction(form, idSchema, async ({ id }, supabase) => {
    await assertEmpty(supabase, [
      { table: "modules", column: "subject_id", id, label: "modules" },
      { table: "questions", column: "subject_id", id, label: "questions" },
    ]);
    const { data, error } = await supabase.from("subjects").delete().eq("id", id).select("id");
    check(error);
    mustAffect(data, "subject");
    return "Subject deleted";
  });
}

export async function saveModule(_: ActionState, form: FormData) {
  return runAdminAction(
    form,
    moduleSchema,
    async ({ id, is_free_preview, ...values }, supabase) => {
      const free =
        is_free_preview === "yes" || is_free_preview === "on"
          ? true
          : is_free_preview === "no"
            ? false
            : undefined;
      if (id) {
        const { data, error } = await supabase
          .from("modules")
          .update({ ...values, is_free_preview: free ?? false })
          .eq("id", id)
          .select("id");
        check(error);
        mustAffect(data, "module");
        return "Module saved";
      }
      const { count } = await supabase
        .from("modules")
        .select("id", { count: "exact", head: true })
        .eq("subject_id", values.subject_id);
      // Omitting is_free_preview lets the database apply the default from app_settings.
      const insert =
        free === undefined
          ? { ...values, sort_order: (count ?? 0) + 1 }
          : { ...values, sort_order: (count ?? 0) + 1, is_free_preview: free };
      check(
        (
          await supabase
            .from("modules")
            .insert(insert as typeof insert & { is_free_preview: boolean })
        ).error,
      );
      return "Module added";
    },
  );
}

export async function deleteModule(_: ActionState, form: FormData) {
  return runAdminAction(form, idSchema, async ({ id }, supabase) => {
    await assertEmpty(supabase, [
      { table: "videos", column: "module_id", id, label: "videos" },
      { table: "documents", column: "module_id", id, label: "notes and formula sheet" },
      { table: "formula_cards", column: "module_id", id, label: "formula cards" },
      { table: "questions", column: "module_id", id, label: "questions" },
      { table: "topics", column: "module_id", id, label: "topics" },
    ]);
    const { data, error } = await supabase.from("modules").delete().eq("id", id).select("id");
    check(error);
    mustAffect(data, "module");
    return "Module deleted";
  });
}

// --- Practicals ----------------------------------------------------------------

/** Adds or edits one practical (a lab experiment with explanation videos). */
export async function savePractical(_: ActionState, form: FormData) {
  return runAdminAction(form, practicalSchema, async ({ id, ...values }, supabase) => {
    if (id) {
      const { data, error } = await supabase
        .from("practicals")
        .update(values)
        .eq("id", id)
        .select("id");
      check(error);
      mustAffect(data, "practical");
      return "Practical saved";
    }
    const { count } = await supabase
      .from("practicals")
      .select("id", { count: "exact", head: true })
      .eq("subject_id", values.subject_id);
    check(
      (await supabase.from("practicals").insert({ ...values, sort_order: (count ?? 0) + 1 })).error,
    );
    return "Practical added";
  });
}

/** Adds several practicals from a pasted list, numbering them after the existing ones. */
export async function addPracticals(_: ActionState, form: FormData) {
  return runAdminAction(form, practicalBulkSchema, async (data, supabase) => {
    const { data: existing, error } = await supabase
      .from("practicals")
      .select("number")
      .eq("subject_id", data.subject_id);
    check(error);
    const start = Math.max(0, ...(existing ?? []).map((p) => p.number));
    if (start + data.titles.length > 99) {
      throw new AdminError("A subject can have at most 99 practicals.");
    }
    check(
      (
        await supabase.from("practicals").insert(
          data.titles.map((title, i) => ({
            subject_id: data.subject_id,
            number: start + i + 1,
            sort_order: start + i + 1,
            title,
            is_published: data.is_published,
          })),
        )
      ).error,
    );
    return `${data.titles.length} practicals added`;
  });
}

/** Deletes a practical together with its videos (the files are removed from the provider too). */
/** Adds or edits a worked program on a module's Code tab. New ones start as drafts. */
export async function saveCodeProgram(_: ActionState, form: FormData) {
  return runAdminAction(form, codeProgramSchema, async ({ id, ...values }, supabase) => {
    if (id) {
      const { data, error } = await supabase
        .from("code_programs")
        .update(values)
        .eq("id", id)
        .select("id");
      check(error);
      mustAffect(data, "program");
      return "Program saved";
    }
    const { count } = await supabase
      .from("code_programs")
      .select("id", { count: "exact", head: true })
      .eq("module_id", values.module_id);
    const { data, error } = await supabase
      .from("code_programs")
      .insert({ ...values, sort_order: (count ?? 0) + 1 })
      .select("id")
      .single();
    check(error);
    if (!data) throw new AdminError("Couldn't add the program. Please try again.");
    return {
      message: "Program added. Paste its code and add its video.",
      redirectTo: `/admin/code-programs/${data.id}`,
    };
  });
}

/** Deletes a program together with its videos (the files are removed from the provider too). */
export async function deleteCodeProgram(_: ActionState, form: FormData) {
  return runAdminAction(form, idSchema, async ({ id }, supabase) => {
    const { data: program } = await supabase
      .from("code_programs")
      .select("module_id")
      .eq("id", id)
      .maybeSingle();
    const { data: videos } = await supabase
      .from("videos")
      .select("provider, provider_video_id")
      .eq("code_program_id", id);
    for (const video of videos ?? []) {
      if (!video.provider_video_id) continue;
      try {
        await getVideoProvider(video.provider).deleteVideo(video.provider_video_id);
      } catch (error) {
        // Don't block the delete; a leftover provider copy can be cleaned up by hand.
        console.error(error);
      }
    }
    const { data, error } = await supabase.from("code_programs").delete().eq("id", id).select("id");
    check(error);
    mustAffect(data, "program");
    return {
      message: "Program deleted",
      redirectTo: program ? `/admin/modules/${program.module_id}?tab=code` : "/admin/catalog",
    };
  });
}

export async function deletePractical(_: ActionState, form: FormData) {
  return runAdminAction(form, idSchema, async ({ id }, supabase) => {
    const { data: practical } = await supabase
      .from("practicals")
      .select("subject_id")
      .eq("id", id)
      .maybeSingle();
    const { data: videos } = await supabase
      .from("videos")
      .select("provider, provider_video_id")
      .eq("practical_id", id);
    for (const video of videos ?? []) {
      if (!video.provider_video_id) continue;
      try {
        await getVideoProvider(video.provider).deleteVideo(video.provider_video_id);
      } catch (error) {
        // Don't block the delete; a leftover provider copy can be cleaned up by hand.
        console.error(error);
      }
    }
    const { data, error } = await supabase.from("practicals").delete().eq("id", id).select("id");
    check(error);
    mustAffect(data, "practical");
    return {
      message: "Practical deleted",
      redirectTo: practical ? `/admin/subjects/${practical.subject_id}` : "/admin/catalog",
    };
  });
}

// --- Generic toggles and ordering -------------------------------------------

const flagSchema = z.object({
  table: z.enum(PUBLISHABLE),
  id: z.uuid(),
  field: z.enum(["is_published", "is_free_preview"]),
  value: checkbox,
});

/** Publish/unpublish any content row, or toggle a module's free preview. */
export async function setFlag(_: ActionState, form: FormData) {
  return runAdminAction(form, flagSchema, async ({ table, id, field, value }, supabase) => {
    if (field === "is_free_preview" && table !== "modules") {
      throw new AdminError("Only modules have a free preview.");
    }
    const { data, error } = await supabase
      .from(table)
      .update({ [field]: value } as { is_published: boolean })
      .eq("id", id)
      .select("id");
    check(error);
    mustAffect(data, "item");
    if (field === "is_free_preview") return value ? "Now a free preview" : "No longer free";
    return value ? "Published" : "Unpublished";
  });
}

const reorderSchema = z.object({
  table: z.enum(REORDERABLE),
  ids: z.array(z.uuid()).min(1).max(500),
});

export async function reorder(table: string, ids: string[]): Promise<ActionState> {
  return runAdminAction({ table, ids }, reorderSchema, async (data, supabase) => {
    check((await supabase.rpc("reorder_items", { p_table: data.table, p_ids: data.ids })).error);
    return "Order saved";
  });
}

// --- Module content ------------------------------------------------------------

export async function saveVideo(_: ActionState, form: FormData) {
  return runAdminAction(form, videoSchema, async ({ id, duration: _d, ...values }, supabase) => {
    if (id) {
      const { data, error } = await supabase
        .from("videos")
        .update(values)
        .eq("id", id)
        .select("provider, provider_video_id");
      check(error);
      const row = mustAffect(data, "video");
      // Keep the provider's own player (chapters menu, title) in sync. Best effort.
      if (row.provider_video_id && row.provider !== "dev") {
        try {
          await getVideoProvider(row.provider).updateMetadata(row.provider_video_id, {
            title: values.title,
            chapters: values.chapters,
            durationSec: values.duration_sec,
          });
        } catch (error) {
          console.error(error);
          return "Saved. (Couldn't update the chapters on the video provider; they still show on Modulr.)";
        }
      }
      return "Video saved";
    }
    // New videos go at the end of their module's, practical's or program's list.
    const parent = values.module_id
      ? ({ column: "module_id", id: values.module_id } as const)
      : values.practical_id
        ? ({ column: "practical_id", id: values.practical_id } as const)
        : ({ column: "code_program_id", id: values.code_program_id ?? "" } as const);
    const { count } = await supabase
      .from("videos")
      .select("id", { count: "exact", head: true })
      .eq(parent.column, parent.id);
    check(
      (
        await supabase
          .from("videos")
          .insert({ ...values, provider: configuredProviderName(), sort_order: (count ?? 0) + 1 })
      ).error,
    );
    return "Video added. Now upload the file.";
  });
}

const uploadStart = z.object({
  videoId: z.uuid(),
  fileName: z.string().min(1).max(300),
  fileType: z.string().max(100),
  fileSize: z.number().int().positive(),
});

export type StartUploadResult =
  | { status: "ok"; target: UploadTarget; replacedProviderVideoId?: string }
  | { status: "error"; message: string };

/**
 * Starts an upload: creates the video on the provider if needed and returns a
 * short-lived upload target for the admin's browser. Saves the provider id first
 * so an interrupted upload can be resumed against the same video.
 */
export async function startVideoUpload(
  input: z.infer<typeof uploadStart>,
): Promise<StartUploadResult> {
  const out: { target?: UploadTarget; replaced?: string } = {};
  const result = await runAdminAction(
    input,
    uploadStart,
    async ({ videoId, fileName, fileType }, supabase) => {
      if (!fileType.startsWith("video/"))
        throw new AdminError("Choose a video file (MP4, MOV or WebM).");
      const { data: video, error } = await supabase
        .from("videos")
        .select("id, title, provider, provider_video_id, processing_status")
        .eq("id", videoId)
        .maybeSingle();
      check(error);
      if (!video) throw new AdminError("That video no longer exists. Reload the page.");

      // An interrupted upload (still "uploading") resumes against the same provider video.
      // Anything else that already has a file is a replacement: the provider won't take a
      // second upload into a finished video, so it gets a fresh one and the old is removed
      // once the new file has arrived (see finishVideoUpload).
      const resuming = Boolean(video.provider_video_id) && video.processing_status === "uploading";
      const providerName = resuming ? video.provider : configuredProviderName();
      const provider = getVideoProvider(providerName);
      let providerVideoId = video.provider_video_id;
      if (!resuming || !providerVideoId) {
        const previous = video.provider_video_id;
        providerVideoId = await provider.createVideo(video.title);
        check(
          (
            await supabase
              .from("videos")
              .update({
                provider: providerName,
                provider_video_id: providerVideoId,
                processing_status: "uploading",
                ...(previous ? { thumbnail_url: null } : {}),
              })
              .eq("id", videoId)
          ).error,
        );
        if (previous && video.provider === providerName) out.replaced = previous;
      } else {
        check(
          (
            await supabase
              .from("videos")
              .update({ processing_status: "uploading" })
              .eq("id", videoId)
          ).error,
        );
      }
      out.target = await provider.createUpload(providerVideoId, { name: fileName, type: fileType });
      return "Uploading";
    },
  );
  if (result.status === "ok" && out.target) {
    return { status: "ok", target: out.target, replacedProviderVideoId: out.replaced };
  }
  return { status: "error", message: result.message ?? "Couldn't start the upload." };
}

const uploadDone = z.object({
  videoId: z.uuid(),
  durationSec: z
    .number()
    .int()
    .min(0)
    .max(24 * 60 * 60)
    .nullable(),
  /** The provider video this upload replaced; removed once the new file is in. */
  replacedProviderVideoId: z.string().min(1).max(100).optional(),
});

/** Called by the browser after the bytes are uploaded; then checks the provider's status. */
export async function finishVideoUpload(input: z.infer<typeof uploadDone>): Promise<ActionState> {
  return runAdminAction(
    input,
    uploadDone,
    async ({ videoId, durationSec, replacedProviderVideoId }, supabase) => {
      const { data: video, error } = await supabase
        .from("videos")
        .select("provider, provider_video_id, duration_sec, chapters")
        .eq("id", videoId)
        .maybeSingle();
      check(error);
      if (!video?.provider_video_id) throw new AdminError("Upload not found. Try again.");
      const status = await getVideoProvider(video.provider).getStatus(video.provider_video_id);
      const processing = status.status === "pending" ? "processing" : status.status;
      check(
        (
          await supabase
            .from("videos")
            .update({
              processing_status: processing,
              duration_sec: status.durationSec ?? durationSec ?? video.duration_sec,
              ...(status.thumbnailUrl ? { thumbnail_url: status.thumbnailUrl } : {}),
              ...providerChaptersUpdate(video.chapters, status),
            })
            .eq("id", videoId)
        ).error,
      );
      // The replaced file is no longer needed. Best effort: a failure only leaves an unused
      // video on the provider, so it doesn't fail the upload.
      if (replacedProviderVideoId && replacedProviderVideoId !== video.provider_video_id) {
        await getVideoProvider(video.provider)
          .deleteVideo(replacedProviderVideoId)
          .catch(() => undefined);
      }
      return processing === "ready"
        ? "Uploaded and ready"
        : "Uploaded. The provider is processing it now.";
    },
  );
}

/** Re-reads processing status, duration and thumbnail from the provider. */
export async function refreshVideoStatus(_: ActionState, form: FormData) {
  return runAdminAction(form, idSchema, async ({ id }, supabase) => {
    const { data: video, error } = await supabase
      .from("videos")
      .select("provider, provider_video_id, duration_sec, chapters")
      .eq("id", id)
      .maybeSingle();
    check(error);
    if (!video?.provider_video_id)
      throw new AdminError("No file has been uploaded for this video yet.");
    const status = await getVideoProvider(video.provider).getStatus(video.provider_video_id);
    const chapterUpdate = providerChaptersUpdate(video.chapters, status);
    check(
      (
        await supabase
          .from("videos")
          .update({
            processing_status: status.status,
            duration_sec: status.durationSec ?? video.duration_sec,
            ...(status.thumbnailUrl ? { thumbnail_url: status.thumbnailUrl } : {}),
            ...chapterUpdate,
          })
          .eq("id", id)
      ).error,
    );
    return chapterUpdate.chapters
      ? `Status: ${status.status} · ${chapterUpdate.chapters.length} chapters added`
      : `Status: ${status.status}`;
  });
}

const pdfAttach = z.object({
  moduleId: z.uuid(),
  kind: z.enum(PDF_DOCUMENT_KINDS),
  // Uploaded by the admin's browser to notes/<module id>/<random uuid>.pdf.
  path: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.pdf$/, "Invalid file path."),
  title: z.string().trim().min(1).max(200),
});

/** Best effort: a leftover file is harmless (unreachable once no document points at it). */
async function removePdfFile(supabase: Supabase, path: string | null | undefined) {
  if (!path) return;
  // A mirrored subject's document shares the file with its original: keep it while any
  // document still points at it.
  const { count } = await supabase
    .from("documents")
    .select("id", { count: "exact", head: true })
    .eq("pdf_path", path);
  if (count) return;
  const { count: programs } = await supabase
    .from("code_programs")
    .select("id", { count: "exact", head: true })
    .eq("pdf_path", path);
  if (programs) return;
  const { count: subjects } = await supabase
    .from("subjects")
    .select("id", { count: "exact", head: true })
    .eq("pyq_pdf_path", path);
  if (subjects) return;
  const { count: papers } = await supabase
    .from("subject_pyq_papers")
    .select("id", { count: "exact", head: true })
    .eq("pdf_path", path);
  if (papers) return;
  await supabase.storage.from("notes").remove([path]);
}

/**
 * Called after the browser uploaded a PDF to storage: attaches it to the module's
 * document of that kind (short notes, formula sheet or a question sheet), creating
 * it as a draft if needed. Any Markdown on the document is kept but hidden.
 */
export async function attachPdf(input: z.infer<typeof pdfAttach>): Promise<ActionState> {
  return runAdminAction(input, pdfAttach, async ({ moduleId, kind, path, title }, supabase) => {
    if (!path.startsWith(`${moduleId}/`))
      throw new AdminError("That file belongs to another module.");
    const { data: existing, error } = await supabase
      .from("documents")
      .select("id, pdf_path, is_published")
      .eq("module_id", moduleId)
      .eq("kind", kind)
      .maybeSingle();
    check(error);
    if (existing) {
      check(
        (await supabase.from("documents").update({ pdf_path: path }).eq("id", existing.id)).error,
      );
      if (existing.pdf_path !== path) await removePdfFile(supabase, existing.pdf_path);
      return existing.is_published
        ? "PDF attached. Students can see it now."
        : "PDF attached as a draft. Publish it to show it to students.";
    }
    check(
      (
        await supabase.from("documents").insert({
          module_id: moduleId,
          kind,
          title,
          content_md: "",
          pdf_path: path,
          is_published: false,
        })
      ).error,
    );
    return "PDF attached as a draft. Publish it to show it to students.";
  });
}

/** Detaches a document's PDF (any Markdown shows again) and deletes the file. */
export async function removePdf(_: ActionState, form: FormData) {
  return runAdminAction(form, idSchema, async ({ id }, supabase) => {
    const { data: doc, error } = await supabase
      .from("documents")
      .select("pdf_path")
      .eq("id", id)
      .maybeSingle();
    check(error);
    if (!doc) throw new AdminError("Document not found. Reload the page.");
    check((await supabase.from("documents").update({ pdf_path: null }).eq("id", id)).error);
    await removePdfFile(supabase, doc.pdf_path);
    return "PDF removed.";
  });
}

const programPdfAttach = z.object({
  programId: z.uuid(),
  // Uploaded by the admin's browser to notes/<module id>/<random uuid>.pdf.
  path: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.pdf$/, "Invalid file path."),
});

/** Called after the browser uploaded a PDF: makes it this program's own Code PDF. */
export async function attachProgramPdf(
  input: z.infer<typeof programPdfAttach>,
): Promise<ActionState> {
  return runAdminAction(input, programPdfAttach, async ({ programId, path }, supabase) => {
    const { data: program, error } = await supabase
      .from("code_programs")
      .select("module_id, pdf_path, is_published")
      .eq("id", programId)
      .maybeSingle();
    check(error);
    if (!program) throw new AdminError("Program not found. Reload the page.");
    if (!path.startsWith(`${program.module_id}/`))
      throw new AdminError("That file belongs to another module.");
    check(
      (await supabase.from("code_programs").update({ pdf_path: path }).eq("id", programId)).error,
    );
    if (program.pdf_path && program.pdf_path !== path) {
      await removePdfFile(supabase, program.pdf_path);
    }
    return program.is_published
      ? "PDF attached. Students see it under this program's video."
      : "PDF attached. Students will see it once the program is published.";
  });
}

/** Removes a program's own Code PDF and deletes the file. */
export async function removeProgramPdf(_: ActionState, form: FormData) {
  return runAdminAction(form, idSchema, async ({ id }, supabase) => {
    const { data: program, error } = await supabase
      .from("code_programs")
      .select("pdf_path")
      .eq("id", id)
      .maybeSingle();
    check(error);
    if (!program) throw new AdminError("Program not found. Reload the page.");
    check((await supabase.from("code_programs").update({ pdf_path: null }).eq("id", id)).error);
    await removePdfFile(supabase, program.pdf_path);
    return "PDF removed.";
  });
}

const subjectPyqAttach = z.object({
  subjectId: z.uuid(),
  // Uploaded by the admin's browser to notes/subjects/<subject id>/<random uuid>.pdf.
  path: z.string().regex(/^subjects\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.pdf$/, "Invalid file path."),
  title: z.string().trim().min(1, "Give the paper a name.").max(120),
});

/** Called after the browser uploaded a PDF: adds it as one more PYQ paper of the subject. */
export async function attachSubjectPyqPdf(
  input: z.infer<typeof subjectPyqAttach>,
): Promise<ActionState> {
  return runAdminAction(input, subjectPyqAttach, async ({ subjectId, path, title }, supabase) => {
    if (!path.startsWith(`subjects/${subjectId}/`))
      throw new AdminError("That file belongs to another subject.");
    const { data: subject, error } = await supabase
      .from("subjects")
      .select("is_published")
      .eq("id", subjectId)
      .maybeSingle();
    check(error);
    if (!subject) throw new AdminError("Subject not found. Reload the page.");
    check(
      (
        await supabase
          .from("subject_pyq_papers")
          .insert({ subject_id: subjectId, title, pdf_path: path })
      ).error,
    );
    return subject.is_published
      ? `"${title}" added. Students see it under PYQs on their home page.`
      : `"${title}" added. Students will see it once the subject is published.`;
  });
}

const pyqPaperRename = z.object({
  id: z.uuid(),
  title: z.string().trim().min(1, "Give the paper a name.").max(120),
});

/** Renames one PYQ paper (the name students pick it by). */
export async function renamePyqPaper(_: ActionState, form: FormData) {
  return runAdminAction(form, pyqPaperRename, async ({ id, title }, supabase) => {
    const { data, error } = await supabase
      .from("subject_pyq_papers")
      .update({ title })
      .eq("id", id)
      .select("id");
    check(error);
    if (!data?.length) throw new AdminError("Paper not found. Reload the page.");
    return "Name saved.";
  });
}

/** Removes one PYQ paper and deletes its file. */
export async function removePyqPaper(_: ActionState, form: FormData) {
  return runAdminAction(form, idSchema, async ({ id }, supabase) => {
    const { data: paper, error } = await supabase
      .from("subject_pyq_papers")
      .select("pdf_path, title")
      .eq("id", id)
      .maybeSingle();
    check(error);
    if (!paper) throw new AdminError("Paper not found. Reload the page.");
    check((await supabase.from("subject_pyq_papers").delete().eq("id", id)).error);
    // The old single-paper column may still point at a paper carried over from it.
    check(
      (
        await supabase
          .from("subjects")
          .update({ pyq_pdf_path: null })
          .eq("pyq_pdf_path", paper.pdf_path)
      ).error,
    );
    await removePdfFile(supabase, paper.pdf_path);
    return `"${paper.title}" removed.`;
  });
}

// --- Slides tab files ------------------------------------------------------------

const slideAttach = z.object({
  moduleId: z.uuid(),
  // Uploaded by the admin's browser to slides/<module id>/<random uuid>.<ext>.
  path: z.string().regex(SLIDE_PATH_PATTERN, "Invalid file path."),
  fileName: z.string().trim().min(1).max(255),
  fileSize: z.number().int().positive().max(SLIDE_MAX_BYTES),
  title: z.string().trim().min(1, "Give the file a title.").max(200),
  /** Replace the file of this existing slides document instead of adding a new one. */
  replaceId: z.uuid().optional(),
});

/** Best effort, like removePdfFile: keeps a file that a mirrored document still shares. */
async function removeSlideFile(supabase: Supabase, path: string | null | undefined) {
  if (!path) return;
  const { count } = await supabase
    .from("documents")
    .select("id", { count: "exact", head: true })
    .eq("file_path", path);
  if (count) return;
  await supabase.storage.from("slides").remove([path]);
}

/**
 * Called after the browser uploaded a file to the `slides` bucket: adds it to the
 * module's Slides tab as a draft, or swaps the file of an existing slides document.
 */
export async function attachSlide(input: z.infer<typeof slideAttach>): Promise<ActionState> {
  return runAdminAction(input, slideAttach, async (values, supabase) => {
    const { moduleId, path, fileName, fileSize, title, replaceId } = values;
    if (!path.startsWith(`${moduleId}/`))
      throw new AdminError("That file belongs to another module.");
    if (slideExtension(fileName) !== slideExtension(path))
      throw new AdminError("The file name doesn't match the uploaded file.");
    const file = { file_path: path, file_name: fileName, file_size: fileSize };
    if (replaceId) {
      const { data: existing, error } = await supabase
        .from("documents")
        .select("id, file_path, is_published")
        .eq("id", replaceId)
        .eq("module_id", moduleId)
        .eq("kind", "slides")
        .maybeSingle();
      check(error);
      if (!existing) throw new AdminError("That file no longer exists. Reload the page.");
      check((await supabase.from("documents").update(file).eq("id", existing.id)).error);
      if (existing.file_path !== path) await removeSlideFile(supabase, existing.file_path);
      return existing.is_published
        ? "File replaced. Students see the new one now."
        : "File replaced. It's still a draft.";
    }
    check(
      (
        await supabase.from("documents").insert({
          module_id: moduleId,
          kind: "slides",
          title,
          content_md: "",
          is_published: false,
          ...file,
        })
      ).error,
    );
    return "File added as a draft. Publish it to show it to students.";
  });
}

const slideTitle = z.object({
  id: z.uuid(),
  title: z.string().trim().min(1, "Give the file a title.").max(200),
});

export async function renameSlide(_: ActionState, form: FormData) {
  return runAdminAction(form, slideTitle, async ({ id, title }, supabase) => {
    const { data, error } = await supabase
      .from("documents")
      .update({ title })
      .eq("id", id)
      .eq("kind", "slides")
      .select("id");
    check(error);
    mustAffect(data, "file");
    return "Title saved";
  });
}

/** Deletes a slides document and (unless a mirror still shares it) its file. */
export async function removeSlide(_: ActionState, form: FormData) {
  return runAdminAction(form, idSchema, async ({ id }, supabase) => {
    const { data, error } = await supabase
      .from("documents")
      .delete()
      .eq("id", id)
      .eq("kind", "slides")
      .select("file_path");
    check(error);
    const doc = mustAffect(data, "file");
    await removeSlideFile(supabase, doc.file_path);
    return "File deleted.";
  });
}

export async function saveDocument(_: ActionState, form: FormData) {
  return runAdminAction(form, documentSchema, async ({ id, version, ...values }, supabase) => {
    if (id) {
      // Only save if nobody else changed it since this editor loaded it.
      let update = supabase.from("documents").update(values).eq("id", id);
      if (version !== null) update = update.eq("version", version);
      const { data, error } = await update.select("id");
      check(error);
      if (!data?.length) {
        throw new AdminError(
          "Someone else saved this document after you opened it. Copy your text somewhere safe, reload the page, and apply your changes again.",
        );
      }
      return "Saved";
    }
    // New documents start as drafts; the Published/Draft switch publishes them.
    check((await supabase.from("documents").insert({ ...values, is_published: false })).error);
    return "Saved as a draft. Publish it to show it to students.";
  });
}

export async function saveFormulaCard(_: ActionState, form: FormData) {
  return runAdminAction(form, formulaCardSchema, async ({ id, ...values }, supabase) => {
    if (id) {
      const { data, error } = await supabase
        .from("formula_cards")
        .update(values)
        .eq("id", id)
        .select("id");
      check(error);
      mustAffect(data, "formula card");
      return "Formula card saved";
    }
    const { count } = await supabase
      .from("formula_cards")
      .select("id", { count: "exact", head: true })
      .eq("module_id", values.module_id);
    check(
      (await supabase.from("formula_cards").insert({ ...values, sort_order: (count ?? 0) + 1 }))
        .error,
    );
    return "Formula card added";
  });
}

export async function saveQuestion(_: ActionState, form: FormData) {
  return runAdminAction(form, questionSchema, async ({ id, ...values }, supabase) => {
    if (values.module_id) {
      const { data } = await supabase
        .from("modules")
        .select("id")
        .eq("id", values.module_id)
        .eq("subject_id", values.subject_id)
        .maybeSingle();
      if (!data)
        throw new AdminError("That module isn't part of this subject.", {
          module_id: "Choose a module from this subject.",
        });
    }
    if (id) {
      const { data, error } = await supabase
        .from("questions")
        .update(values)
        .eq("id", id)
        .select("id");
      check(error);
      mustAffect(data, "question");
      return "Question saved";
    }
    const { count } = await supabase
      .from("questions")
      .select("id", { count: "exact", head: true })
      .eq("subject_id", values.subject_id)
      .eq("kind", values.kind);
    check(
      (await supabase.from("questions").insert({ ...values, sort_order: (count ?? 0) + 1 })).error,
    );
    return {
      message: "Question added",
      redirectTo: values.module_id
        ? `/admin/modules/${values.module_id}?tab=questions`
        : `/admin/subjects/${values.subject_id}`,
    };
  });
}

const deletableContent = z.object({
  table: z.enum(["videos", "documents", "formula_cards", "questions"]),
  id: z.uuid(),
});

export async function deleteContent(_: ActionState, form: FormData) {
  return runAdminAction(form, deletableContent, async ({ table, id }, supabase) => {
    if (table === "videos") {
      const { data } = await supabase
        .from("videos")
        .select("provider, provider_video_id")
        .eq("id", id)
        .maybeSingle();
      // A mirrored copy (e.g. IT FM -> CS FM) shares its original's file. Deleting the copy
      // must not delete the file; deleting the original removes its copies with it.
      const { count: sharedBy } = data?.provider_video_id
        ? await supabase
            .from("videos")
            .select("id", { count: "exact", head: true })
            .eq("provider", data.provider)
            .eq("provider_video_id", data.provider_video_id)
            .neq("id", id)
            .or(`mirror_of.is.null,mirror_of.neq.${id}`)
        : { count: 0 };
      if (data?.provider_video_id && !sharedBy) {
        try {
          await getVideoProvider(data.provider).deleteVideo(data.provider_video_id);
        } catch (error) {
          // Don't block removing it from Modulr; the provider copy can be cleaned up by hand.
          console.error(error);
        }
      }
    }
    const { data, error } = await supabase.from(table).delete().eq("id", id).select("id");
    check(error);
    mustAffect(data, "item");
    return "Deleted";
  });
}

// --- CSV import --------------------------------------------------------------------

async function importContext(supabase: Supabase, subjectId: string) {
  const [modules, existing] = await Promise.all([
    supabase.from("modules").select("id, number").eq("subject_id", subjectId),
    supabase.from("questions").select("kind, question_md").eq("subject_id", subjectId),
  ]);
  check(modules.error);
  check(existing.error);
  return { modules: modules.data ?? [], existing: existing.data ?? [] };
}

/** Validates an uploaded CSV and returns a per-row report. Saves nothing. */
export async function previewQuestionImport(
  subjectId: string,
  csvText: string,
): Promise<ImportValidation> {
  const viewer = await getViewer();
  if (!isAdmin(viewer) || !z.uuid().safeParse(subjectId).success) {
    return { fileErrors: ["You don't have permission to do that."], rows: [], validCount: 0 };
  }
  const supabase = await createClient();
  return validateQuestionImport(csvText, await importContext(supabase, subjectId));
}

const commitSchema = z.object({
  subjectId: z.uuid(),
  csvText: z.string(),
  publish: z.boolean(),
  skipInvalid: z.boolean(),
});

/** Re-validates on the server (never trusts the preview) and inserts all valid rows in one statement. */
export async function commitQuestionImport(
  input: z.infer<typeof commitSchema>,
): Promise<ActionState> {
  return runAdminAction(
    input,
    commitSchema,
    async ({ subjectId, csvText, publish, skipInvalid }, supabase) => {
      const result = validateQuestionImport(csvText, await importContext(supabase, subjectId));
      if (result.fileErrors.length) throw new AdminError(result.fileErrors.join(" "));
      const invalid = result.rows.length - result.validCount;
      if (invalid && !skipInvalid) {
        throw new AdminError(`${invalid} row(s) have problems. Fix them, or choose to skip them.`);
      }
      if (result.validCount === 0) throw new AdminError("There are no valid rows to import.");

      // Append after existing questions of the same kind.
      const { data: last } = await supabase
        .from("questions")
        .select("kind, sort_order")
        .eq("subject_id", subjectId);
      const next: Record<string, number> = {};
      for (const q of last ?? []) next[q.kind] = Math.max(next[q.kind] ?? 0, q.sort_order);

      const rows = result.rows.flatMap((r) =>
        r.value
          ? [
              {
                ...r.value,
                subject_id: subjectId,
                is_published: publish,
                sort_order: (next[r.value.kind] = (next[r.value.kind] ?? 0) + 1),
              },
            ]
          : [],
      );
      check((await supabase.from("questions").insert(rows)).error);
      return `Imported ${rows.length} question${rows.length === 1 ? "" : "s"}${invalid ? `, skipped ${invalid}` : ""}.`;
    },
  );
}
