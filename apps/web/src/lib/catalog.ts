import type { FreeModule } from "@/lib/free-modules";
import { subjectStyles } from "@/lib/subject-style";
import "server-only";
import { resolveSettings, type AppSettings } from "@modulr/shared";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import type { PdfDocumentKind } from "@/lib/pdf-documents";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";

interface QueryResult {
  data: unknown;
  error: { message: string } | null;
}

// Both throw on query errors so they reach the route's error boundary instead of
// rendering as empty. They take the whole response so the success type is preserved.
function rows<R extends QueryResult>(result: R, what: string): NonNullable<R["data"]> {
  if (result.error) throw new Error(`Failed to load ${what}: ${result.error.message}`);
  return (result.data ?? []) as NonNullable<R["data"]>;
}

function maybe<R extends QueryResult>(result: R, what: string): R["data"] {
  if (result.error) throw new Error(`Failed to load ${what}: ${result.error.message}`);
  return result.data;
}

/**
 * Tag on cached public data (plans, settings). Admin saves refresh it at once;
 * otherwise it is re-read from the database at most every 5 minutes, so busy
 * pages don't query these on every visit.
 */
export const CATALOG_CACHE_TAG = "catalog";
const PUBLIC_CACHE = { revalidate: 300, tags: [CATALOG_CACHE_TAG] };

export const getSettings = cache(
  unstable_cache(
    async (): Promise<AppSettings> => {
      const supabase = createPublicClient();
      const settingRows = rows(
        await supabase.from("app_settings").select("key, value"),
        "settings",
      );
      return resolveSettings(settingRows);
    },
    ["app-settings"],
    PUBLIC_CACHE,
  ),
);

export const getActivePlans = cache(
  unstable_cache(
    async () => {
      const supabase = createPublicClient();
      return rows(
        await supabase
          .from("plans")
          .select(
            "id, name, description, price_paise, interval, billing_months, scope, validity_days, razorpay_plan_id",
          )
          .eq("is_active", true)
          .order("sort_order")
          .order("price_paise"),
        "plans",
      );
    },
    ["active-plans"],
    PUBLIC_CACHE,
  ),
);

export async function getCollegesWithBranches() {
  const supabase = await createClient();
  return rows(
    await supabase
      .from("colleges")
      .select("id, name, branches(id, name, code)")
      .order("name")
      .order("name", { referencedTable: "branches" }),
    "colleges",
  );
}

export async function getCurrentSyllabusVersion(branchId: string) {
  const supabase = await createClient();
  return maybe(
    await supabase
      .from("syllabus_versions")
      .select("id, label, branches(name, code)")
      .eq("branch_id", branchId)
      .eq("is_current", true)
      .maybeSingle(),
    "syllabus version",
  );
}

/*
 * Catalog structure (subjects, modules, tab counts) is the same for every visitor and
 * only lists published items, so it is read with the anonymous client and cached across
 * requests like plans: admin saves refresh it at once (updateTag in lib/admin/action.ts),
 * otherwise it is re-read at most every 5 minutes. Paid content itself (videos, notes,
 * questions) is still read per viewer, through RLS.
 */

export const getSubjectsForSemester = cache(
  unstable_cache(
    async (syllabusVersionId: string, semester: number) => {
      const supabase = createPublicClient();
      return rows(
        await supabase
          .from("subjects")
          .select("id, code, name, description, modules(count)")
          .eq("syllabus_version_id", syllabusVersionId)
          .eq("semester", semester)
          .eq("is_published", true)
          .eq("modules.is_published", true)
          .order("sort_order"),
        "subjects",
      );
    },
    ["subjects-for-semester"],
    PUBLIC_CACHE,
  ),
);

/** A semester's published subjects with how many PYQ papers each has. */
export async function getPyqSubjects(syllabusVersionId: string, semester: number) {
  const supabase = await createClient();
  return rows(
    await supabase
      .from("subjects")
      .select("id, name, code, updated_at, subject_pyq_papers(count)")
      .eq("syllabus_version_id", syllabusVersionId)
      .eq("semester", semester)
      .eq("is_published", true)
      .order("sort_order"),
    "subjects",
  );
}

/** One published subject with its PYQ papers, in display order. */
export async function getSubjectPyq(subjectId: string) {
  const supabase = await createClient();
  return maybe(
    await supabase
      .from("subjects")
      .select("id, name, subject_pyq_papers(id, title, pdf_path)")
      .eq("id", subjectId)
      .eq("is_published", true)
      .order("sort_order", { referencedTable: "subject_pyq_papers" })
      .order("created_at", { referencedTable: "subject_pyq_papers" })
      .maybeSingle(),
    "subject",
  );
}

/** Every published subject with its syllabus context, for the public index and sitemap. */
export async function getPublishedSubjects() {
  const supabase = await createClient();
  return rows(
    await supabase
      .from("subjects")
      .select(
        "id, code, name, semester, updated_at, syllabus_versions!inner(label, is_current, branches!inner(name, code, colleges!inner(name)))",
      )
      .eq("is_published", true)
      .order("semester")
      .order("sort_order"),
    "subjects",
  );
}

export const getSubject = cache(
  unstable_cache(
    async (subjectId: string) => {
      const supabase = createPublicClient();
      return maybe(
        await supabase
          .from("subjects")
          .select(
            "id, code, name, description, semester, has_code_tab, syllabus_version_id, syllabus_versions!inner(label, branches!inner(name, code))",
          )
          .eq("id", subjectId)
          .eq("is_published", true)
          .maybeSingle(),
        "subject",
      );
    },
    ["subject"],
    PUBLIC_CACHE,
  ),
);

export const getModules = cache(
  unstable_cache(
    async (subjectId: string) => {
      const supabase = createPublicClient();
      return rows(
        await supabase
          .from("modules")
          .select("id, number, title, is_free_preview")
          .eq("subject_id", subjectId)
          .eq("is_published", true)
          .order("sort_order")
          .order("number"),
        "modules",
      );
    },
    ["modules"],
    PUBLIC_CACHE,
  ),
);

// Cached as rows (a Map isn't serialisable), turned into a Map per request.
const getContentCountRows = unstable_cache(
  async (subjectId: string) => {
    const supabase = createPublicClient();
    return rows(
      await supabase.rpc("module_content_counts", { p_subject: subjectId }),
      "content counts",
    );
  },
  ["content-counts"],
  PUBLIC_CACHE,
);

export const getContentCounts = cache(async (subjectId: string) => {
  const countRows = await getContentCountRows(subjectId);
  return new Map(countRows.map((row) => [row.module_id, row]));
});

export type ContentCounts = NonNullable<
  ReturnType<Awaited<ReturnType<typeof getContentCounts>>["get"]>
>;

/** Paid access to a whole subject (subscription, purchase, comp access, trial or admin). */
export const hasSubjectAccess = cache(async (userId: string, subjectId: string) => {
  const supabase = await createClient();
  const access = maybe(
    await supabase.rpc("has_subject_access", { p_user: userId, p_subject: subjectId }),
    "access",
  );
  return access === true;
});

/**
 * Content queries. Students only ever get published rows (`drafts: false`); RLS
 * additionally hides paid rows from unentitled users. Admins can read drafts via
 * RLS, so the explicit filter keeps the public pages truthful, and the
 * preview-as-student screen passes `drafts: true` to include them.
 */
interface ContentOptions {
  drafts?: boolean;
}

export async function getVideos(moduleId: string, { drafts = false }: ContentOptions = {}) {
  const supabase = await createClient();
  let query = supabase
    .from("videos")
    .select("id, title, duration_sec, chapters, is_published, processing_status, thumbnail_url")
    .eq("module_id", moduleId)
    .order("sort_order");
  if (!drafts) query = query.eq("is_published", true);
  return rows(await query, "videos");
}

/** A practical's videos. Like module videos, RLS only returns them to students with access. */
export async function getPracticalVideos(
  practicalId: string,
  { drafts = false }: ContentOptions = {},
) {
  const supabase = await createClient();
  let query = supabase
    .from("videos")
    .select("id, title, duration_sec, chapters, is_published, processing_status, thumbnail_url")
    .eq("practical_id", practicalId)
    .order("sort_order");
  if (!drafts) query = query.eq("is_published", true);
  return rows(await query, "practical videos");
}

/**
 * A module's worked programs for the Code tab, in order. RLS only returns them to viewers
 * with access to the module (code_program_access), like the module's other content.
 */
export async function getCodePrograms(moduleId: string, { drafts = false }: ContentOptions = {}) {
  const supabase = await createClient();
  let query = supabase
    .from("code_programs")
    .select("id, title, language, code, pdf_path, is_published")
    .eq("module_id", moduleId)
    .order("sort_order");
  if (!drafts) query = query.eq("is_published", true);
  return rows(await query, "code programs");
}

/** A code program's explanation videos. */
export async function getCodeProgramVideos(
  programId: string,
  { drafts = false }: ContentOptions = {},
) {
  const supabase = await createClient();
  let query = supabase
    .from("videos")
    .select("id, title, duration_sec, chapters, is_published, processing_status, thumbnail_url")
    .eq("code_program_id", programId)
    .order("sort_order");
  if (!drafts) query = query.eq("is_published", true);
  return rows(await query, "program videos");
}

/** The published practicals of a subject. Titles are public; the videos are not. */
export const getPracticals = cache(async (subjectId: string) => {
  const supabase = await createClient();
  const result = await supabase
    .from("practicals")
    .select("id, number, title")
    .eq("subject_id", subjectId)
    .eq("is_published", true)
    .order("sort_order")
    .order("number");
  // Practicals are an extra on the subject page: if they can't load, the modules still show.
  if (result.error) {
    console.error(`Failed to load practicals: ${result.error.message}`);
    return [];
  }
  return result.data;
});

export const getPractical = cache(async (subjectId: string, number: number) => {
  const supabase = await createClient();
  return maybe(
    await supabase
      .from("practicals")
      .select("id, number, title, subject_id")
      .eq("subject_id", subjectId)
      .eq("number", number)
      .eq("is_published", true)
      .maybeSingle(),
    "practical",
  );
});

export async function getDocument(
  moduleId: string,
  kind: PdfDocumentKind,
  { drafts = false }: ContentOptions = {},
) {
  const supabase = await createClient();
  let query = supabase
    .from("documents")
    .select("id, title, content_md, pdf_path, updated_at, is_published")
    .eq("module_id", moduleId)
    .eq("kind", kind);
  if (!drafts) query = query.eq("is_published", true);
  return maybe(await query.maybeSingle(), "document");
}

/** Seconds a notes-PDF link stays valid: long enough to load, useless if shared later. */
const NOTES_PDF_TTL_SECONDS = 5 * 60;

/**
 * Short-lived signed URL for a notes PDF, signed with the viewer's own session so the
 * storage policy (same access rule as the notes row) decides. Null if not allowed.
 */
export async function getNotesPdfUrl(pdfPath: string): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.storage
    .from("notes")
    .createSignedUrl(pdfPath, NOTES_PDF_TTL_SECONDS);
  return data?.signedUrl ?? null;
}

/** A module's Slides tab files, oldest first (RLS keeps out what the viewer can't read). */
export async function getSlides(moduleId: string, { drafts = false }: ContentOptions = {}) {
  const supabase = await createClient();
  let query = supabase
    .from("documents")
    .select("id, title, file_path, file_name, file_size, updated_at, is_published")
    .eq("module_id", moduleId)
    .eq("kind", "slides")
    .order("created_at");
  if (!drafts) query = query.eq("is_published", true);
  return rows(await query, "slides");
}

/**
 * Short-lived signed URL for a Slides-tab file, signed with the viewer's own session so
 * the `slides` storage policy decides. `download` makes the browser save it under that
 * name instead of opening it. Null if not allowed.
 */
export async function getSlideFileUrl(
  filePath: string,
  { download }: { download?: string } = {},
): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.storage
    .from("slides")
    .createSignedUrl(filePath, NOTES_PDF_TTL_SECONDS, download ? { download } : undefined);
  return data?.signedUrl ?? null;
}

export async function getFormulaCards(moduleId: string, { drafts = false }: ContentOptions = {}) {
  const supabase = await createClient();
  let query = supabase
    .from("formula_cards")
    .select("id, title, formula_latex, symbols, when_to_use, is_published")
    .eq("module_id", moduleId)
    .order("sort_order");
  if (!drafts) query = query.eq("is_published", true);
  return rows(await query, "formula cards");
}

export async function getQuestions(
  moduleId: string,
  kind: "important" | "viva",
  { drafts = false }: ContentOptions = {},
) {
  const supabase = await createClient();
  let query = supabase
    .from("questions")
    .select("id, question_md, answer_md, marks, sessions, frequency, is_published")
    .eq("module_id", moduleId)
    .eq("kind", kind)
    .order("sort_order");
  if (!drafts) query = query.eq("is_published", true);
  return rows(await query, "questions");
}

/** Questions that span several modules of a subject (module_id is null). Paid-only via RLS. */
export async function getCrossModuleQuestions(
  subjectId: string,
  kind: "important" | "viva",
  { drafts = false }: ContentOptions = {},
) {
  const supabase = await createClient();
  let query = supabase
    .from("questions")
    .select("id, question_md, answer_md, marks, sessions, frequency, is_published")
    .eq("subject_id", subjectId)
    .is("module_id", null)
    .eq("kind", kind)
    .order("sort_order");
  if (!drafts) query = query.eq("is_published", true);
  return rows(await query, "questions");
}

export type QuestionRow = Awaited<ReturnType<typeof getQuestions>>[number];

/** The viewer's saved positions for a set of videos. */
export async function getWatchProgress(userId: string, videoIds: string[]) {
  if (videoIds.length === 0) return new Map<string, { position_sec: number; completed: boolean }>();
  const supabase = await createClient();
  const data = rows(
    await supabase
      .from("watch_progress")
      .select("video_id, position_sec, completed")
      .eq("user_id", userId)
      .in("video_id", videoIds),
    "progress",
  );
  return new Map(
    data.map((p) => [p.video_id, { position_sec: p.position_sec, completed: p.completed }]),
  );
}

/** Most recently watched, unfinished videos for the home page. RLS hides ones the viewer lost access to. */
export async function getContinueWatching(userId: string, limit = 3) {
  const supabase = await createClient();
  const data = rows(
    await supabase
      .from("watch_progress")
      .select(
        "position_sec, updated_at, videos!inner(id, title, duration_sec, is_published, modules!inner(number, title, is_published, subjects!inner(id, name, is_published)))",
      )
      .eq("user_id", userId)
      .eq("completed", false)
      .gt("position_sec", 0)
      .eq("videos.is_published", true)
      .eq("videos.modules.is_published", true)
      .eq("videos.modules.subjects.is_published", true)
      .order("updated_at", { ascending: false })
      .limit(limit),
    "continue watching",
  );
  return data.map((p) => ({
    videoId: p.videos.id,
    title: p.videos.title,
    position: p.position_sec,
    duration: p.videos.duration_sec,
    moduleNumber: p.videos.modules.number,
    moduleTitle: p.videos.modules.title,
    subjectId: p.videos.modules.subjects.id,
    subjectName: p.videos.modules.subjects.name,
  }));
}

/** The icon and colour a subject has on the home page, so its own pages match. */
export const getSubjectStyle = cache(
  async (subject: { id: string; syllabus_version_id: string; semester: number }) => {
    const siblings = await getSubjectsForSemester(subject.syllabus_version_id, subject.semester);
    return (
      subjectStyles(siblings).get(subject.id) ?? { icon: "atom" as const, tone: "cobalt" as const }
    );
  },
);

/** Modules an admin has made free to open (sign-in needed, no plan). Cached like plans. */
export const getFreeModules = cache(
  unstable_cache(
    async (): Promise<FreeModule[]> => {
      const supabase = createPublicClient();
      const found = rows(
        await supabase
          .from("modules")
          .select("number, subject_id, subjects!inner(name, sort_order)")
          .eq("is_free_preview", true)
          .eq("is_published", true)
          .eq("subjects.is_published", true)
          .order("sort_order"),
        "free modules",
      );
      return found
        .map((m) => ({
          subject_id: m.subject_id,
          subject_name: m.subjects.name,
          number: m.number,
          order: m.subjects.sort_order,
        }))
        .sort((a, b) => a.order - b.order || a.number - b.number)
        .map(({ subject_id, subject_name, number }) => ({ subject_id, subject_name, number }));
    },
    ["free-modules"],
    PUBLIC_CACHE,
  ),
);
