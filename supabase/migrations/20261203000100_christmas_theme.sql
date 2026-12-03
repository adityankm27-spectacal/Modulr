-- Seasonal Christmas theme: festive header and Home dashboard. Switch it off after the
-- holidays without a deploy:
--   update public.app_settings set value = 'false' where key = 'theme.christmas';
-- (pages pick the change up within 5 minutes).
insert into public.app_settings (key, value, description)
values ('theme.christmas', 'true', 'Show the Christmas decorations on the header and Home dashboard')
on conflict (key) do update set value = excluded.value, description = excluded.description;
