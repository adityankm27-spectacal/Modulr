import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { BackButton } from "@/components/back-button";
import { PdfViewer } from "@/components/content/pdf-viewer";
import { requireOnboardedViewer } from "@/lib/auth";
import { getCurrentSyllabusVersion, getNotesPdfUrl, getSubjectPyq } from "@/lib/catalog";
import { branchHasPyqs } from "@/lib/pyqs";
import { isUuid } from "@/lib/validation";

export const metadata: Metadata = { title: "PYQ paper", robots: { index: false } };

export default async function PyqPaperPage({ params }: { params: Promise<{ subjectId: string }> }) {
  const { subjectId } = await params;
  const viewer = await requireOnboardedViewer(`/pyqs/${subjectId}`);
  const syllabus = await getCurrentSyllabusVersion(viewer.profile.branch_id);
  if (!branchHasPyqs(syllabus?.branches?.code)) redirect("/home");
  const subject = isUuid(subjectId) ? await getSubjectPyq(subjectId) : null;
  const url = subject?.pyq_pdf_path ? await getNotesPdfUrl(subject.pyq_pdf_path) : null;
  if (!subject || !url) notFound();
  const title = `${subject.name} PYQs`;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:py-10">
      <BackButton fallbackHref="/pyqs" />
      <h1 className="mt-4 mb-6 text-3xl font-black sm:text-4xl">{title}</h1>
      <PdfViewer
        url={url}
        title={title}
        watermark={{ name: viewer.profile.full_name ?? "", email: viewer.email ?? "" }}
        userId={viewer.userId}
        marksKey={`pyq:${subject.id}:${subject.pyq_pdf_path}`}
      />
    </main>
  );
}
