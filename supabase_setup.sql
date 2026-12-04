-- إعداد قاعدة بيانات والتخزين لتطبيق GTI-Market في Supabase
-- قم بنسخ هذا الكود وتشغيله في SQL Editor داخل لوحة تحكم Supabase

create extension if not exists "pgcrypto";

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  username text unique not null,
  full_name text not null,
  last_name text default '',
  phone text default '',
  major text default '',
  avatar_url text default '',
  password text not null,
  role text not null check (role in ('student', 'teacher', 'owner')),
  is_banned boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.users add column if not exists last_name text default '';
alter table public.users add column if not exists avatar_url text default '';

create table if not exists public.works (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  student_name text not null,
  title text not null,
  description text not null,
  price numeric not null default 0,
  category text not null,
  image_url text default '',
  file_url text default '',
  created_at timestamptz not null default now()
);

alter table public.works drop constraint if exists works_category_check;
alter table public.works add constraint works_category_check check (
  char_length(trim(category)) > 0
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works(id) on delete cascade,
  work_title text not null,
  buyer_name text not null,
  buyer_phone text not null,
  buyer_address text default '',
  message text default '',
  status text not null default 'جديد',
  created_at timestamptz not null default now()
);

alter table public.orders add column if not exists buyer_address text default '';

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works(id) on delete cascade,
  order_id uuid unique not null references public.orders(id) on delete cascade,
  student_id uuid not null references public.users(id) on delete cascade,
  reviewer_name text not null,
  rating integer not null check (rating >= 1 and rating <= 5),
  comment text default '',
  created_at timestamptz not null default now()
);

-- منح الصلاحيات الكاملة للجداول لعميل Supabase
grant usage on schema public to anon, authenticated;
grant all on table public.users, public.works, public.orders, public.reviews to anon, authenticated;
grant all on all sequences in schema public to anon, authenticated;

alter table public.users enable row level security;
alter table public.works enable row level security;
alter table public.orders enable row level security;
alter table public.reviews enable row level security;

drop policy if exists "Allow all on users" on public.users;
create policy "Allow all on users" on public.users for all to anon, authenticated using (true) with check (true);

drop policy if exists "Allow all on works" on public.works;
create policy "Allow all on works" on public.works for all to anon, authenticated using (true) with check (true);

drop policy if exists "Allow all on orders" on public.orders;
create policy "Allow all on orders" on public.orders for all to anon, authenticated using (true) with check (true);

drop policy if exists "Allow all on reviews" on public.reviews;
create policy "Allow all on reviews" on public.reviews for all to anon, authenticated using (true) with check (true);

insert into storage.buckets (id, name, public)
values ('gti-files', 'gti-files', true)
on conflict (id) do update set public = true;

drop policy if exists "Public Access gti-files" on storage.objects;
create policy "Public Access gti-files" on storage.objects
for all to anon, authenticated using (bucket_id = 'gti-files') with check (bucket_id = 'gti-files');
