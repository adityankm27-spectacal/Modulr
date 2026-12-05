import { ChevronLeft, Info, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { IntentLink as Link } from "@/components/intent-link";
import { notFound } from "next/navigation";
import { ModuleList } from "@/components/catalog/module-list";
import { PracticalList } from "@/components/catalog/practical-list";
import { SubjectHero } from "@/components/catalog/subject-hero";
import { SubjectProgressBar } from "@/components/catalog/subject-progress";
import { buttonVariants } from "@/components/ui/button";
import { getViewer } from "@/lib/auth";
import {
  getContentCounts,
  getModules,
  getSubject,
  getPracticals,
  getSubjectStyle,
  hasSubjectAccess,
} from "@/lib/catalog";
import { pluralize } from "@/lib/format";
import { subjectProgress } from "@/lib/module-progress";
import { getCompletedModuleIds } from "@/lib/module-progress-queries";
import { tabCount } from "@/lib/module-tabs";
import { signInPath } from "@/lib/redirect";
import { isChristmasTheme } from "@/lib/theme";
import { isUuid } from "@/lib/validation";

type Params = Promise<{ subjectId: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { subjectId } = await params;
  const subject = isUuid(subjectId) ? await getSubject(subjectId) : null;
  if (!subject) return { title: "Subject not found" };
  return {
    title: `${subject.name} (Semester ${subject.semester})`,
    description: `Every module of ${subject.name}, explained with animated videos, short notes, formula sheets and solved previous-year questions.`,
    alternates: { canonical: `/subjects/${subject.id}` },
  };
}

export default async function SubjectPage({ params }: { params: Params }) {
  const { subjectId } = await params;
  if (!isUuid(subjectId)) notFound();

  const [subject, viewer, festive] = await Promise.all([
    getSubject(subjectId),
    getViewer(),
    isChristmasTheme(),
  ]);
  if (!subject) notFound();

  const [modules, counts, style, access, practicals] = await Promise.all([
    getModules(subject.id),
    getContentCounts(subject.id),
    getSubjectStyle(subject),
    viewer ? hasSubjectAccess(viewer.userId, subject.id) : Promise.resolve(false),
    getPracticals(subject.id),
  ]);
  // Progress is an extra: if it can't load, the page still shows without it.
  const doneIds = viewer
    ? await getCompletedModuleIds(
        viewer.userId,
        modules.map((m) => m.id),
      ).catch((error: unknown) => {
        console.error(error);
        return null;
      })
    : null;
  const progress = doneIds
    ? subjectProgress(
        modules.map((m) => m.id),
        doneIds,
      )
    : null;

  const videoTotal = modules.reduce((sum, m) => sum + tabCount("videos", counts.get(m.id)), 0);
  const freeNumbers = modules.filter((m) => m.is_free_preview).map((m) => m.number);
  const freeText =
    freeNumbers.length === 1
      ? `Module ${freeNumbers[0]} is free`
      : freeNumbers.length > 1
        ? `Modules ${freeNumbers.join(", ")} are free`
        : null;
  const chips = [
    `Semester ${subject.semester}`,
    ...(freeText ? [freeText] : []),
    ...(modules.length > 0 ? [pluralize(modules.length, "module")] : []),
    ...(videoTotal > 0 ? [pluralize(videoTotal, "video")] : []),
    ...(practicals.length > 0 ? [pluralize(practicals.length, "practical")] : []),
  ];
  const backHref = viewer ? `/home?semester=${subject.semester}` : "/subjects";

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:py-12">
      <Link
        href={backHref}
        className="group -ml-2 inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-sm font-bold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <ChevronLeft
          className="size-4 transition-transform group-hover:-translate-x-1"
          aria-hidden="true"
        />
        Semester {subject.semester}
      </Link>

      <div className="mt-3">
        <SubjectHero
          icon={style.icon}
          tone={style.tone}
          eyebrow={`${subject.code} · ${subject.syllabus_versions.branches.name}`}
          title={subject.name}
          description={subject.description}
          chips={chips}
          festive={festive}
          santaMessage={
            freeNumbers.length > 0
              ? `Ho ho ho! Module ${freeNumbers[0]} is on me`
              : "Ho ho ho! Happy revising"
          }
        />
      </div>

      {!viewer ? (
        <div className="mt-8 flex flex-col gap-4 rounded-3xl border-[3px] border-line bg-band p-6 shadow-[0_6px_0_0_var(--color-sunflower)] text-white sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-3">
            <Sparkles className="mt-0.5 size-5 shrink-0 text-sunflower" aria-hidden="true" />
            <span>
              {freeText ? (
                <>
                  <strong>{freeText}.</strong> Sign in to watch, read and practise it now, with no
                  payment. Subscribe to unlock every other module of {subject.name}.
                </>
              ) : (
                <>
                  <strong>Unlock every module of {subject.name}.</strong> Sign in and subscribe to
                  watch, read and practise.
                </>
              )}
            </span>
          </p>
          <Link
            href={signInPath(`/subjects/${subject.id}`)}
            className={buttonVariants({ variant: "sunflower" })}
          >
            {freeText ? "Start free" : "Get started"}
          </Link>
        </div>
      ) : null}

      {progress ? (
        <SubjectProgressBar progress={progress} tone={style.tone} festive={festive} />
      ) : null}

      {/* Temporary: AIDS module names are wrong until they are corrected. */}
      {subject.syllabus_versions.branches.code === "AIDS" ? (
        <p
          role="note"
          className="mt-8 flex items-start gap-3 rounded-2xl border-[3px] border-line bg-white px-4 py-3 text-sm text-foreground"
        >
          <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span>
            <strong>Note:</strong> The part numbers on some videos are incorrect. We are correcting
            them and will update them shortly. We apologise for the inconvenience.
          </span>
        </p>
      ) : null}

      <section aria-labelledby="modules-heading" className="mt-10">
        <h2 id="modules-heading" className="text-xl">
          Modules
        </h2>
        <div className="mt-4">
          <ModuleList
            tone={style.tone}
            subjectId={subject.id}
            modules={modules}
            counts={counts}
            signedIn={Boolean(viewer)}
            hasSubjectAccess={access}
            festive={festive}
            doneIds={doneIds ?? undefined}
          />
        </div>
      </section>
      {practicals.length > 0 ? (
        <section aria-labelledby="practicals-heading" className="mt-12">
          <h2 id="practicals-heading" className="text-xl">
            Practicals
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Watch each lab experiment explained step by step.
          </p>
          <div className="mt-4">
            <PracticalList
              subjectId={subject.id}
              practicals={practicals}
              tone={style.tone}
              locked={!viewer}
            />
          </div>
        </section>
      ) : null}
    </main>
  );
}
