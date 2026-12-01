-- Make subject mirrors two-way. Until now only IT FM -> Computer Engineering FM was
-- copied; now anything added, changed or deleted in either FM also happens in the other.
--
-- How it works
--   * Every mirror pair gets its reverse row in subject_mirrors, so a module created in
--     the target subject is copied back into the source subject.
--   * A row and its copy stay linked by mirror_of (copy -> original). Either side can be
--     edited: an update goes to the linked row in whichever direction the link points.
--   * Deleting a copy now deletes its original too (deleting an original already
--     deleted its copy through ON DELETE CASCADE).
--   * Writes made by the mirror triggers themselves are not mirrored again
--     (pg_trigger_depth() > 1), which stops ping-pong between the two subjects.
--   * Content that already existed only on the target side is not copied back here:
--     Computer Engineering FM has its own duplicate copies of the IT videos.
--   * As before, a failing mirror never blocks saving: errors become warnings.

insert into public.subject_mirrors (source_subject_id, target_subject_id)
select m.target_subject_id, m.source_subject_id
from public.subject_mirrors m
where not exists (
  select 1 from public.subject_mirrors x where x.source_subject_id = m.target_subject_id
)
and not exists (
  select 1 from public.subject_mirrors x where x.target_subject_id = m.source_subject_id
);

-- The linked module on the other side of a mirror, in either direction.
create or replace function public.mirror_target_module(p_module uuid) returns uuid
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select mirror_of from public.modules where id = p_module),
    (select id from public.modules where mirror_of = p_module limit 1)
  )
$$;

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
      where id = new.mirror_of or mirror_of = new.id;
      return new;
    end if;
    if new.mirror_of is not null then return new; end if;
    select target_subject_id into v_target
      from public.subject_mirrors where source_subject_id = new.subject_id;
    if v_target is null then return new; end if;
    -- Adopt a module that already has this number in the target, else create one.
    insert into public.modules (subject_id, number, title, sort_order, is_free_preview, is_published, mirror_of)
    values (v_target, new.number, new.title, new.sort_order, new.is_free_preview, new.is_published, new.id)
    on conflict (subject_id, number) do update set
      mirror_of = excluded.mirror_of, title = excluded.title, sort_order = excluded.sort_order,
      is_free_preview = excluded.is_free_preview, is_published = excluded.is_published;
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
      where id = new.mirror_of or mirror_of = new.id;
      return new;
    end if;
    if new.mirror_of is not null or new.module_id is null then return new; end if;
    v_module := public.mirror_target_module(new.module_id);
    if v_module is null then return new; end if;
    insert into public.videos (module_id, title, provider, provider_video_id, duration_sec, chapters,
      captions_url, transcript_md, thumbnail_url, sort_order, is_published, processing_status, mirror_of)
    values (v_module, new.title, new.provider, new.provider_video_id, new.duration_sec, new.chapters,
      new.captions_url, new.transcript_md, new.thumbnail_url, new.sort_order, new.is_published,
      new.processing_status, new.id);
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
      where id = new.mirror_of or mirror_of = new.id;
      if found or new.mirror_of is not null then return new; end if;
    elsif new.mirror_of is not null then
      return new;
    end if;
    v_module := public.mirror_target_module(new.module_id);
    if v_module is null then return new; end if;
    -- New document (or one that predates the mirror): at most one per kind per module,
    -- except practicals and slides.
    insert into public.documents (module_id, kind, title, content_md, is_published, pdf_path,
      file_path, file_name, file_size, mirror_of)
    values (v_module, new.kind, new.title, new.content_md, new.is_published, new.pdf_path,
      new.file_path, new.file_name, new.file_size, new.id);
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
      where id = new.mirror_of or mirror_of = new.id;
      return new;
    end if;
    if new.mirror_of is not null then return new; end if;
    v_module := public.mirror_target_module(new.module_id);
    if v_module is null then return new; end if;
    insert into public.formula_cards (module_id, title, formula_latex, symbols, when_to_use,
      sort_order, is_published, mirror_of)
    values (v_module, new.title, new.formula_latex, new.symbols, new.when_to_use,
      new.sort_order, new.is_published, new.id);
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
      where id = new.mirror_of or mirror_of = new.id;
      return new;
    end if;
    if new.mirror_of is not null then return new; end if;
    v_module := public.mirror_target_module(new.module_id);
    if v_module is null then return new; end if;
    insert into public.topics (module_id, title, sort_order, mirror_of)
    values (v_module, new.title, new.sort_order, new.id);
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
      where id = new.mirror_of or mirror_of = new.id;
      return new;
    end if;
    if new.mirror_of is not null or new.module_id is null then return new; end if;
    v_module := public.mirror_target_module(new.module_id);
    if v_module is null then return new; end if;
    select subject_id into v_subject from public.modules where id = v_module;
    insert into public.questions (subject_id, module_id, kind, question_md, answer_md, marks,
      sessions, frequency, sort_order, is_published, mirror_of)
    values (v_subject, v_module, new.kind, new.question_md, new.answer_md, new.marks,
      new.sessions, new.frequency, new.sort_order, new.is_published, new.id);
  exception when others then
    raise warning 'mirror_question failed: %', sqlerrm;
  end;
  return new;
end;
$$;

-- Deleting a copy deletes its original (which, by cascade, is all that is left of the pair).
create function public.mirror_delete() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if pg_trigger_depth() > 1 or old.mirror_of is null then return old; end if;
  begin
    execute format('delete from public.%I where id = $1', tg_table_name) using old.mirror_of;
  exception when others then
    raise warning 'mirror_delete on % failed: %', tg_table_name, sqlerrm;
  end;
  return old;
end;
$$;
revoke execute on function public.mirror_delete() from public, anon, authenticated;

create trigger mirror_module_delete       after delete on public.modules       for each row execute function public.mirror_delete();
create trigger mirror_video_delete        after delete on public.videos        for each row execute function public.mirror_delete();
create trigger mirror_document_delete     after delete on public.documents     for each row execute function public.mirror_delete();
create trigger mirror_formula_card_delete after delete on public.formula_cards for each row execute function public.mirror_delete();
create trigger mirror_topic_delete        after delete on public.topics        for each row execute function public.mirror_delete();
create trigger mirror_question_delete     after delete on public.questions     for each row execute function public.mirror_delete();
