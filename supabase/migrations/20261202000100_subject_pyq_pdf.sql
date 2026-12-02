-- One previous-year-papers PDF per subject, opened from the PYQs card on the home page.
-- The file lives in the private `notes` bucket like the other PDFs, under subjects/<id>/.
alter table public.subjects add column if not exists pyq_pdf_path text;
create unique index if not exists subjects_pyq_pdf_path_idx
  on public.subjects (pyq_pdf_path) where pyq_pdf_path is not null;

-- Any signed-in student may read a published subject's PYQ paper: no plan needed.
create policy notes_subject_pyq_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'notes'
    and exists (
      select 1 from public.subjects s
      where s.pyq_pdf_path = objects.name
        and public.subject_visible(s.id)
    )
  );
