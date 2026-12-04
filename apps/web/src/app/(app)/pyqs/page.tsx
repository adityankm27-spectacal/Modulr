import { ArrowUpRight, FileText } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BackButton } from "@/components/back-button";
import { IntentLink as Link } from "@/components/intent-link";
import { SUBJECT_ICON, SUBJECT_TONE } from "@/components/catalog/subject-visuals";
import { requireOnboardedViewer } from "@/lib/auth";
import { getCurrentSyllabusVersion, getPyqSubjects } from "@/lib/catalog";
import { branchHasPyqs } from "@/lib/pyqs";
import { subjectStyles } from "@/lib/subject-style";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "PYQs", robots: { index: false } };

export default async function PyqsPage() {
  const { profile } = await requireOnboardedViewer("/pyqs");
  const semester = profile.semester;
  const syllabus = await getCurrentSyllabusVersion(profile.branch_id);
  if (!branchHasPyqs(syllabus?.branches?.code)) redirect("/home");
  const subjects = syllabus ? await getPyqSubjects(syllabus.id, semester) : [];
  const styles = subjectStyles(subjects);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:py-12">
      <BackButton fallbackHref="/home" />
      <h1 className="mt-4 text-4xl font-black sm:text-5xl">PYQs</h1>
      <p className="mt-2 text-muted-foreground">
        Previous-year question papers for Semester {semester}. Pick a subject to open its papers.
      </p>

      {subjects.length === 0 ? (
        <div className="mt-8 rounded-2xl bg-muted p-6">
          <p className="font-bold">No subjects here yet</p>
          <p className="mt-1 text-muted-foreground">Check back soon.</p>
        </div>
      ) : (
        <ul className="mt-8 space-y-3">
          {subjects.map((subject) => {
            const style = styles.get(subject.id);
            const Icon = SUBJECT_ICON[style?.icon ?? "atom"];
            const tone = SUBJECT_TONE[style?.tone ?? "cobalt"];
            const paperCount = subject.subject_pyq_papers[0]?.count ?? 0;
            const ready = paperCount > 0;
            const body = (
              <>
                <span
                  className={cn(
                    "flex size-12 shrink-0 items-center justify-center rounded-xl border-[3px] border-line",
                    tone.tile,
                  )}
                >
                  <Icon className="size-6" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-xl font-black leading-tight">
                    {subject.name}
                  </span>
                  <span className="mt-0.5 flex items-center gap-1 text-sm text-muted-foreground">
                    <FileText className="size-4" aria-hidden="true" />
                    {ready
                      ? `${paperCount} ${paperCount === 1 ? "paper" : "papers"}`
                      : "Coming soon"}
                  </span>
                </span>
                {ready ? (
                  <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors group-hover:bg-primary group-hover:text-white">
                    <ArrowUpRight className="size-5" aria-hidden="true" />
                  </span>
                ) : null}
              </>
            );
            return (
              <li key={subject.id}>
                {ready ? (
                  <Link
                    href={`/pyqs/${subject.id}`}
                    className="group flex items-center gap-4 rounded-2xl border-[3px] border-line bg-card p-4 shadow-[0_4px_0_0_var(--line)] transition-[translate,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_0_0_var(--line)] active:translate-y-1 active:shadow-none"
                  >
                    {body}
                  </Link>
                ) : (
                  <div className="flex items-center gap-4 rounded-2xl border-[3px] border-dashed border-line/40 bg-card/60 p-4 opacity-70">
                    {body}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
