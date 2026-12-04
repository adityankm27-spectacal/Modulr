-- Two-way subject mirror tests. Runs against seed data; everything is rolled back.
\set QUIET on
\set VERBOSITY terse
\o /dev/null
begin;

create schema tests;
create function tests.check(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is distinct from true then
    raise exception 'FAIL: %', label;
  end if;
  raise notice 'ok   %', label;
end;
$$;

insert into public.subjects (id, syllabus_version_id, semester, code, name)
values ('4f000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 3, 'MIR-A', 'Mirror A'),
       ('4f000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 3, 'MIR-B', 'Mirror B');
insert into public.subject_mirrors values
  ('4f000000-0000-4000-8000-000000000001', '4f000000-0000-4000-8000-000000000002'),
  ('4f000000-0000-4000-8000-000000000002', '4f000000-0000-4000-8000-000000000001');
\set mirA '''4f000000-0000-4000-8000-000000000001'''
\set mirB '''4f000000-0000-4000-8000-000000000002'''

-- A -> B: new module, then a topic in it.
insert into public.modules (subject_id, number, title) values (:mirA, 1, 'Made in A');
select tests.check((select title from public.modules where subject_id = :mirB and number = 1) = 'Made in A',
  'mirror: module made in A appears in B');
insert into public.topics (module_id, title)
  select id, 'Topic from A' from public.modules where subject_id = :mirA and number = 1;
select tests.check((select count(*) from public.topics t join public.modules m on m.id = t.module_id
  where m.subject_id = :mirB and t.title = 'Topic from A') = 1, 'mirror: topic made in A appears in B');

-- B -> A: new content posted in B's copy of the module, and in a module made in B.
insert into public.formula_cards (module_id, title, formula_latex)
  select id, 'Card from B', 'x' from public.modules where subject_id = :mirB and number = 1;
select tests.check((select count(*) from public.formula_cards f join public.modules m on m.id = f.module_id
  where m.subject_id = :mirA and f.title = 'Card from B') = 1, 'mirror: card made in B appears in A');
insert into public.modules (subject_id, number, title) values (:mirB, 2, 'Made in B');
select tests.check((select title from public.modules where subject_id = :mirA and number = 2) = 'Made in B',
  'mirror: module made in B appears in A');
insert into public.questions (subject_id, module_id, kind, question_md, answer_md)
  select :mirB, id, 'viva', 'Q from B', 'A' from public.modules where subject_id = :mirB and number = 2;
select tests.check((select count(*) from public.questions where subject_id = :mirA and question_md = 'Q from B') = 1,
  'mirror: question made in B appears in A');

-- Edits travel both ways, and nothing is copied twice.
update public.topics set title = 'Topic edited in B'
  where title = 'Topic from A' and module_id in (select id from public.modules where subject_id = :mirB);
select tests.check((select count(*) from public.topics where title = 'Topic edited in B') = 2,
  'mirror: editing the copy in B edits the original in A');
update public.formula_cards set title = 'Card edited in B'
  where title = 'Card from B' and mirror_of is null;
select tests.check((select count(*) from public.formula_cards where title = 'Card edited in B') = 2,
  'mirror: editing the original in B edits the copy in A');
select tests.check((select count(*) from public.modules where subject_id in (:mirA, :mirB)) = 4,
  'mirror: no extra copies are made');

-- Deletes travel both ways.
delete from public.formula_cards where title = 'Card edited in B'
  and module_id in (select id from public.modules where subject_id = :mirA);
select tests.check((select count(*) from public.formula_cards where title = 'Card edited in B') = 0,
  'mirror: deleting the copy in A deletes the original in B');
delete from public.modules where subject_id = :mirA and number = 1;
select tests.check((select count(*) from public.modules where subject_id in (:mirA, :mirB) and number = 1) = 0,
  'mirror: deleting a module in A deletes it in B');
delete from public.modules where subject_id = :mirB and number = 2;
select tests.check((select count(*) from public.modules where subject_id in (:mirA, :mirB)) = 0,
  'mirror: deleting a module in B deletes it in A');

-- Three subjects in one group: a row made in any of them reaches both others.
insert into public.subjects (id, syllabus_version_id, semester, code, name)
values ('4f000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', 3, 'MIR-C', 'Mirror C');
insert into public.subject_mirrors values
  ('4f000000-0000-4000-8000-000000000001', '4f000000-0000-4000-8000-000000000003'),
  ('4f000000-0000-4000-8000-000000000003', '4f000000-0000-4000-8000-000000000001'),
  ('4f000000-0000-4000-8000-000000000002', '4f000000-0000-4000-8000-000000000003'),
  ('4f000000-0000-4000-8000-000000000003', '4f000000-0000-4000-8000-000000000002');
\set mirC '''4f000000-0000-4000-8000-000000000003'''

insert into public.modules (subject_id, number, title) values (:mirA, 7, 'Three-way');
select tests.check((select count(*) from public.modules where number = 7 and subject_id in (:mirA, :mirB, :mirC)) = 3,
  'mirror3: module made in A appears in B and C');
insert into public.topics (module_id, title)
  select id, 'Topic from C' from public.modules where subject_id = :mirC and number = 7;
select tests.check((select count(*) from public.topics t join public.modules m on m.id = t.module_id
  where m.number = 7 and t.title = 'Topic from C') = 3, 'mirror3: topic made in C appears in A and B');
update public.topics set title = 'Topic edited in B'
  where title = 'Topic from C' and module_id in (select id from public.modules where subject_id = :mirB);
select tests.check((select count(*) from public.topics where title = 'Topic edited in B') = 3,
  'mirror3: editing in B edits A and C');
delete from public.modules where subject_id = :mirC and number = 7;
select tests.check((select count(*) from public.modules where number = 7 and subject_id in (:mirA, :mirB, :mirC)) = 0,
  'mirror3: deleting in C deletes in A and B');

rollback;
\o
\echo 'Mirror tests passed.'
