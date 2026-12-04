-- Several previous-year papers per subject (e.g. "May 2024", "Dec 2023"), replacing the
-- single subjects.pyq_pdf_path. Files stay in the private `notes` bucket under
-- subjects/<subject id>/. Any signed-in student may read a published subject's papers.

create table public.subject_pyq_papers (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  pdf_path text not null unique,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index subject_pyq_papers_subject_idx
  on public.subject_pyq_papers (subject_id, sort_order, created_at);

revoke all on public.subject_pyq_papers from anon, authenticated;
grant all on public.subject_pyq_papers to service_role;
grant select, insert, update, delete on public.subject_pyq_papers to authenticated;
alter table public.subject_pyq_papers enable row level security;

create policy visible_read on public.subject_pyq_papers for select to authenticated
  using (public.subject_visible(subject_id));
create policy admin_all on public.subject_pyq_papers for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy notes_subject_pyq_paper_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'notes'
    and exists (
      select 1 from public.subject_pyq_papers p
      where p.pdf_path = objects.name
        and public.subject_visible(p.subject_id)
    )
  );

-- Carry over the single papers uploaded so far. subjects.pyq_pdf_path is no longer read.
insert into public.subject_pyq_papers (subject_id, title, pdf_path)
select id, 'PYQ paper', pyq_pdf_path from public.subjects where pyq_pdf_path is not null
on conflict (pdf_path) do nothing;
