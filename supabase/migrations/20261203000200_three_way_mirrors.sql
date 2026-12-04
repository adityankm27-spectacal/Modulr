-- Let a mirror group have more than two subjects, and connect AIDS FM to IT FM and
-- Computer Engineering FM, so all three FM subjects share one set of content.
--
-- What changes from two_way_mirrors
--   * subject_mirrors may list a subject as the target of several sources (and the source
--     of several targets). A group of N subjects is N*(N-1) rows: every ordered pair.
--   * A new row in any subject is copied into every other subject of its group. Copies
--     point at the row they were made from (mirror_of). All rows of one group of copies
--     share the same "root": the row with mirror_of null, or the one the copies point at.
--   * Editing any row in a group updates every other row with the same root.
--   * Deleting a copy still deletes its original, and the cascade then removes the rest.
--   * As before, writes made by the mirror triggers are not mirrored again
--     (pg_trigger_depth() > 1) and a failing mirror only raises a warning.
--
-- AIDS FM starts empty, so it is filled from IT FM (sharing its video and PDF files).

alter table public.subject_mirrors drop constraint subject_mirrors_pkey;
alter table public.subject_mirrors drop constraint subject_mirrors_target_subject_id_key;
alter table public.subject_mirrors add primary key (source_subject_id, target_subject_id);

-- IT FM, Computer Engineering FM and AIDS FM: every pair, both directions.
insert into public.subject_mirrors (source_subject_id, target_subject_id)
select a.id, b.id
from (values ('77ffc252-bf9c-4333-a889-1937945d81af'::uuid),
             ('e1be6cfc-2612-46c6-91e6-565fa9993377'::uuid),
             ('18e58ad0-490c-4cc1-a884-cd9c98a1142e'::uuid)) a(id)
cross join (values ('77ffc252-bf9c-4333-a889-1937945d81af'::uuid),
                   ('e1be6cfc-2612-46c6-91e6-565fa9993377'::uuid),
                   ('18e58ad0-490c-4cc1-a884-cd9c98a1142e'::uuid)) b(id)
where a.id <> b.id
  and exists (select 1 from public.subjects where id = a.id)
  and exists (select 1 from public.subjects where id = b.id)
on conflict do nothing;

-- Every module in a module's mirror group, except itself.
create or replace function public.mirror_target_modules(p_module uuid) returns setof uuid
language sql stable security definer set search_path = ''
as $$
  with root as (select coalesce(mirror_of, id) as id from public.modules where id = p_module)
  select m.id from public.modules m, root
  where (m.id = root.id or m.mirror_of = root.id) and m.id <> p_module
$$;
revoke execute on function public.mirror_target_modules(uuid) from public, anon, authenticated;
drop function public.mirror_target_module(uuid);

create or replace function public.mirror_module() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_target uuid;
begin
  if pg_trigger_depth() > 1 then return new; end if;
  begin
    if tg_op = 'UPDATE' then
      update public.modules set
        number = new.number, title = new.title, sort_order = new.sort_order,
        is_free_preview = new.is_free_preview, is_published = new.is_published
      where (id = coalesce(new.mirror_of, new.id) or mirror_of = coalesce(new.mirror_of, new.id))
        and id <> new.id;
      return new;
    end if;
    if new.mirror_of is not null then return new; end if;
    for v_target in
      select target_subject_id from public.subject_mirrors where source_subject_id = new.subject_id
    loop
      -- Adopt a module that already has this number in the target, else create one.
      insert into public.modules (subject_id, number, title, sort_order, is_free_preview, is_published, mirror_of)
      values (v_target, new.number, new.title, new.sort_order, new.is_free_preview, new.is_published, new.id)
      on conflict (subject_id, number) do update set
        mirror_of = excluded.mirror_of, title = excluded.title, sort_order = excluded.sort_order,
        is_free_preview = excluded.is_free_preview, is_published = excluded.is_published;
    end loop;
  exception when others then
    raise warning 'mirror_module failed: %', sqlerrm;
  end;
  return new;
end;
$$;

create or replace function public.mirror_video() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_module uuid;
begin
  if pg_trigger_depth() > 1 then return new; end if;
  begin
    if tg_op = 'UPDATE' then
      update public.videos set
        title = new.title, provider = new.provider, provider_video_id = new.provider_video_id,
        duration_sec = new.duration_sec, chapters = new.chapters, captions_url = new.captions_url,
        transcript_md = new.transcript_md, thumbnail_url = new.thumbnail_url, sort_order = new.sort_order,
        is_published = new.is_published, processing_status = new.processing_status
      where (id = coalesce(new.mirror_of, new.id) or mirror_of = coalesce(new.mirror_of, new.id))
        and id <> new.id;
      return new;
    end if;
    if new.mirror_of is not null or new.module_id is null then return new; end if;
    for v_module in select public.mirror_target_modules(new.module_id) loop
      insert into public.videos (module_id, title, provider, provider_video_id, duration_sec, chapters,
        captions_url, transcript_md, thumbnail_url, sort_order, is_published, processing_status, mirror_of)
      values (v_module, new.title, new.provider, new.provider_video_id, new.duration_sec, new.chapters,
        new.captions_url, new.transcript_md, new.thumbnail_url, new.sort_order, new.is_published,
        new.processing_status, new.id);
    end loop;
  exception when others then
    raise warning 'mirror_video failed: %', sqlerrm;
  end;
  return new;
end;
$$;

create or replace function public.mirror_document() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_module uuid;
begin
  if pg_trigger_depth() > 1 then return new; end if;
  begin
    if tg_op = 'UPDATE' then
      update public.documents set
        title = new.title, content_md = new.content_md, is_published = new.is_published,
        pdf_path = new.pdf_path, file_path = new.file_path, file_name = new.file_name,
        file_size = new.file_size
      where (id = coalesce(new.mirror_of, new.id) or mirror_of = coalesce(new.mirror_of, new.id))
        and id <> new.id;
      if found or new.mirror_of is not null then return new; end if;
    elsif new.mirror_of is not null then
      return new;
    end if;
    -- New document (or one that predates the mirror).
    for v_module in select public.mirror_target_modules(new.module_id) loop
      insert into public.documents (module_id, kind, title, content_md, is_published, pdf_path,
        file_path, file_name, file_size, mirror_of)
      values (v_module, new.kind, new.title, new.content_md, new.is_published, new.pdf_path,
        new.file_path, new.file_name, new.file_size, new.id);
    end loop;
  exception when others then
    raise warning 'mirror_document failed: %', sqlerrm;
  end;
  return new;
end;
$$;

create or replace function public.mirror_formula_card() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_module uuid;
begin
  if pg_trigger_depth() > 1 then return new; end if;
  begin
    if tg_op = 'UPDATE' then
      update public.formula_cards set
        title = new.title, formula_latex = new.formula_latex, symbols = new.symbols,
        when_to_use = new.when_to_use, sort_order = new.sort_order, is_published = new.is_published
      where (id = coalesce(new.mirror_of, new.id) or mirror_of = coalesce(new.mirror_of, new.id))
        and id <> new.id;
      return new;
    end if;
    if new.mirror_of is not null then return new; end if;
    for v_module in select public.mirror_target_modules(new.module_id) loop
      insert into public.formula_cards (module_id, title, formula_latex, symbols, when_to_use,
        sort_order, is_published, mirror_of)
      values (v_module, new.title, new.formula_latex, new.symbols, new.when_to_use,
        new.sort_order, new.is_published, new.id);
    end loop;
  exception when others then
    raise warning 'mirror_formula_card failed: %', sqlerrm;
  end;
  return new;
end;
$$;

create or replace function public.mirror_topic() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_module uuid;
begin
  if pg_trigger_depth() > 1 then return new; end if;
  begin
    if tg_op = 'UPDATE' then
      update public.topics set title = new.title, sort_order = new.sort_order
      where (id = coalesce(new.mirror_of, new.id) or mirror_of = coalesce(new.mirror_of, new.id))
        and id <> new.id;
      return new;
    end if;
    if new.mirror_of is not null then return new; end if;
    for v_module in select public.mirror_target_modules(new.module_id) loop
      insert into public.topics (module_id, title, sort_order, mirror_of)
      values (v_module, new.title, new.sort_order, new.id);
    end loop;
  exception when others then
    raise warning 'mirror_topic failed: %', sqlerrm;
  end;
  return new;
end;
$$;

create or replace function public.mirror_question() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_module uuid;
  v_subject uuid;
begin
  if pg_trigger_depth() > 1 then return new; end if;
  begin
    if tg_op = 'UPDATE' then
      update public.questions set
        kind = new.kind, question_md = new.question_md, answer_md = new.answer_md, marks = new.marks,
        sessions = new.sessions, frequency = new.frequency, sort_order = new.sort_order,
        is_published = new.is_published
      where (id = coalesce(new.mirror_of, new.id) or mirror_of = coalesce(new.mirror_of, new.id))
        and id <> new.id;
      return new;
    end if;
    if new.mirror_of is not null or new.module_id is null then return new; end if;
    for v_module in select public.mirror_target_modules(new.module_id) loop
      select subject_id into v_subject from public.modules where id = v_module;
      insert into public.questions (subject_id, module_id, kind, question_md, answer_md, marks,
        sessions, frequency, sort_order, is_published, mirror_of)
      values (v_subject, v_module, new.kind, new.question_md, new.answer_md, new.marks,
        new.sessions, new.frequency, new.sort_order, new.is_published, new.id);
    end loop;
  exception when others then
    raise warning 'mirror_question failed: %', sqlerrm;
  end;
  return new;
end;
$$;

-- ---- Fill AIDS FM from IT FM ---------------------------------------------------------
-- Copies share IT's files. Skipped if AIDS FM already has modules.

do $$
declare
  it_fm   constant uuid := '77ffc252-bf9c-4333-a889-1937945d81af';
  aids_fm constant uuid := '18e58ad0-490c-4cc1-a884-cd9c98a1142e';
begin
  if not exists (select 1 from public.subjects where id = it_fm)
     or not exists (select 1 from public.subjects where id = aids_fm)
     or exists (select 1 from public.modules where subject_id = aids_fm) then
    return;
  end if;

  insert into public.modules (subject_id, number, title, sort_order, is_free_preview, is_published, mirror_of)
  select aids_fm, number, title, sort_order, is_free_preview, is_published, id
  from public.modules where subject_id = it_fm and mirror_of is null;

  insert into public.topics (module_id, title, sort_order, mirror_of)
  select t.id, s.title, s.sort_order, s.id
  from public.topics s join public.modules t on t.mirror_of = s.module_id and t.subject_id = aids_fm
  where s.mirror_of is null;

  insert into public.formula_cards (module_id, title, formula_latex, symbols, when_to_use,
    sort_order, is_published, mirror_of)
  select t.id, s.title, s.formula_latex, s.symbols, s.when_to_use, s.sort_order, s.is_published, s.id
  from public.formula_cards s join public.modules t on t.mirror_of = s.module_id and t.subject_id = aids_fm
  where s.mirror_of is null;

  insert into public.questions (subject_id, module_id, kind, question_md, answer_md, marks,
    sessions, frequency, sort_order, is_published, mirror_of)
  select aids_fm, t.id, s.kind, s.question_md, s.answer_md, s.marks, s.sessions, s.frequency,
    s.sort_order, s.is_published, s.id
  from public.questions s join public.modules t on t.mirror_of = s.module_id and t.subject_id = aids_fm
  where s.mirror_of is null;

  insert into public.documents (module_id, kind, title, content_md, is_published, pdf_path,
    file_path, file_name, file_size, mirror_of)
  select t.id, s.kind, s.title, s.content_md, s.is_published, s.pdf_path,
    s.file_path, s.file_name, s.file_size, s.id
  from public.documents s join public.modules t on t.mirror_of = s.module_id and t.subject_id = aids_fm
  where s.mirror_of is null;

  insert into public.videos (module_id, title, provider, provider_video_id, duration_sec, chapters,
    captions_url, transcript_md, thumbnail_url, sort_order, is_published, processing_status, mirror_of)
  select t.id, s.title, s.provider, s.provider_video_id, s.duration_sec, s.chapters,
    s.captions_url, s.transcript_md, s.thumbnail_url, s.sort_order, s.is_published,
    s.processing_status, s.id
  from public.videos s join public.modules t on t.mirror_of = s.module_id and t.subject_id = aids_fm
  where s.mirror_of is null;
end;
$$;
