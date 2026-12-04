import { FileText } from "lucide-react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { BackButton } from "@/components/back-button";
import { PdfViewer } from "@/components/content/pdf-viewer";
import { IntentLink as Link } from "@/components/intent-link";
import { requireOnboardedViewer } from "@/lib/auth";
import { getCurrentSyllabusVersion, getNotesPdfUrl, getSubjectPyq } from "@/lib/catalog";
import { branchHasPyqs } from "@/lib/pyqs";
import { cn } from "@/lib/utils";
import { isUuid } from "@/lib/validation";

export const metadata: Metadata = { title: "PYQ papers", robots: { index: false } };

export default async function PyqPaperPage({
  params,
  searchParams,
}: {
  params: Promise<{ subjectId: string }>;
  searchParams: Promise<{ paper?: string | string[] }>;
}) {
  const [{ subjectId }, { paper: paperParam }] = await Promise.all([params, searchParams]);
  const viewer = await requireOnboardedViewer(`/pyqs/${subjectId}`);
  const syllabus = await getCurrentSyllabusVersion(viewer.profile.branch_id);
  if (!branchHasPyqs(syllabus?.branches?.code)) redirect("/home");
  const subject = isUuid(subjectId) ? await getSubjectPyq(subjectId) : null;
  const papers = subject?.subject_pyq_papers ?? [];
  const wanted = typeof paperParam === "string" ? paperParam : undefined;
  const paper = papers.find((p) => p.id === wanted) ?? papers[0];
  if (!subject || !paper) notFound();
  const url = await getNotesPdfUrl(paper.pdf_path);
  if (!url) notFound();

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:py-10">
      <BackButton fallbackHref="/pyqs" />
      <h1 className="mt-4 text-3xl font-black sm:text-4xl">{subject.name} PYQs</h1>
      {papers.length > 1 ? (
        <nav aria-label="PYQ papers" className="mt-4 mb-6">
          <ul className="flex flex-wrap gap-2">
            {papers.map((p) => {
              const active = p.id === paper.id;
              return (
                <li key={p.id}>
                  <Link
                    href={`/pyqs/${subject.id}?paper=${p.id}`}
                    replace
                    scroll={false}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border-[3px] border-line px-4 py-1.5 text-sm font-bold transition-[translate,box-shadow,background-color] duration-200",
                      active
                        ? "bg-primary text-white shadow-none"
                        : "bg-card shadow-[0_3px_0_0_var(--line)] hover:-translate-y-0.5 hover:shadow-[0_5px_0_0_var(--line)]",
                    )}
                  >
                    <FileText className="size-4" aria-hidden="true" />
                    {p.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : (
        <p className="mt-1 mb-6 text-muted-foreground">{paper.title}</p>
      )}
      <PdfViewer
        key={paper.id}
        url={url}
        title={`${subject.name} · ${paper.title}`}
        watermark={{ name: viewer.profile.full_name ?? "", email: viewer.email ?? "" }}
        userId={viewer.userId}
        marksKey={`pyq:${subject.id}:${paper.pdf_path}`}
      />
    </main>
  );
}
