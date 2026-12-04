-- إصلاح سياسات RLS وصلاحيات القراءة/الكتابة في Supabase لمشروع GTI-Market
-- شغّل هذا الكود كاملاً في Supabase SQL Editor (مرة واحدة)

create extension if not exists "pgcrypto";

-- منح الصلاحيات الأساسية لمخطط public لدور anon و authenticated
grant usage on schema public to anon, authenticated;
grant all on all tables in schema public to anon, authenticated;
grant all on all sequences in schema public to anon, authenticated;

-- 1) الجداول الأساسية الفعلية في GTI-Market: users, works, orders, reviews
do $$
declare
  tbl text;
begin
  foreach tbl in array array['users', 'works', 'orders', 'reviews']
  loop
    if to_regclass(format('public.%I', tbl)) is not null then
      execute format('alter table public.%I enable row level security;', tbl);
      execute format('grant all on table public.%I to anon, authenticated;', tbl);

      execute format('drop policy if exists "Public read %s" on public.%I;', tbl, tbl);
      execute format('create policy "Public read %s" on public.%I for select to anon, authenticated using (true);', tbl, tbl);

      execute format('drop policy if exists "Allow all on %s" on public.%I;', tbl, tbl);
      execute format('create policy "Allow all on %s" on public.%I for all to anon, authenticated using (true) with check (true);', tbl, tbl);
    end if;
  end loop;
end $$;

-- 2) دعم أي جداول إضافية إن وُجدت (products, categories, settings) بدون أخطاء إذا لم تكن منشأة
do $$
declare
  opt_tbl text;
begin
  foreach opt_tbl in array array['products', 'categories', 'settings']
  loop
    if to_regclass(format('public.%I', opt_tbl)) is not null then
      execute format('alter table public.%I enable row level security;', opt_tbl);
      execute format('grant select, insert, update, delete on table public.%I to anon, authenticated;', opt_tbl);

      execute format('drop policy if exists "Public read %s" on public.%I;', opt_tbl, opt_tbl);
      execute format('create policy "Public read %s" on public.%I for select to anon, authenticated using (true);', opt_tbl, opt_tbl);

      execute format('drop policy if exists "Allow all on %s" on public.%I;', opt_tbl, opt_tbl);
      execute format('create policy "Allow all on %s" on public.%I for all to anon, authenticated using (true) with check (true);', opt_tbl, opt_tbl);
    end if;
  end loop;
end $$;

-- 3) التأكد من أن مساحة التخزين gti-files عامة وتعمل لرفع وعرض الصور والملفات
insert into storage.buckets (id, name, public)
values ('gti-files', 'gti-files', true)
on conflict (id) do update set public = true;

drop policy if exists "Public Access gti-files" on storage.objects;
create policy "Public Access gti-files" on storage.objects
for all to anon, authenticated
using (bucket_id = 'gti-files')
with check (bucket_id = 'gti-files');
