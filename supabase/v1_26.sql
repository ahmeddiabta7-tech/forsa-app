-- ============================================================
-- Forsa V1.26 database update (app version 2.5). Safe to run more than once.
-- Forsa AI mentor: the advisor becomes a personal mentor for every business and keeps teaching itself.
-- 1) mentor_profiles: what the mentor knows about each business (short answers, memory, current focus).
-- 2) mentor_tasks: the steps it gave, and what the seller decided (done / skipped + reason).
-- 3) product_studies: a full study of each product the seller added (any product).
-- 4) mentor_insights: what sellers say worked or failed, written without names or numbers of people.
-- 5) mentor_experience(): real results of ALL sellers together. A row is only shown when it comes from at least
--    3 different sellers, so nobody can see one seller's numbers.
-- 6) mentor_lessons + mentor_trainings: the lessons the AI writes for itself every night and uses with every seller.
-- 7) Ratings for answers, and a separate daily limit for studies and plans.
-- ============================================================

-- ---------- 1) What the mentor knows about a business ----------
create table if not exists public.mentor_profiles (
  business_id uuid primary key references public.businesses(id) on delete cascade,
  owner_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  answers     jsonb not null default '{}'::jsonb check (length(answers::text) <= 2000),
  memory      jsonb not null default '[]'::jsonb check (jsonb_typeof(memory) = 'array' and length(memory::text) <= 6000),
  plan        jsonb not null default '{}'::jsonb check (length(plan::text) <= 3000),
  updated_at  timestamptz not null default now()
);
alter table public.mentor_profiles enable row level security;
drop policy if exists "mentor profiles read" on public.mentor_profiles;
create policy "mentor profiles read" on public.mentor_profiles for select using (owner_id = auth.uid() or public.is_admin());
drop policy if exists "mentor profiles add own" on public.mentor_profiles;
create policy "mentor profiles add own" on public.mentor_profiles for insert with check (owner_id = auth.uid() and public.owns_business(business_id));
drop policy if exists "mentor profiles change own" on public.mentor_profiles;
create policy "mentor profiles change own" on public.mentor_profiles for update using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and public.owns_business(business_id));
revoke all on public.mentor_profiles from anon;
grant select, insert, update on public.mentor_profiles to authenticated;

-- ---------- 2) Steps and decisions ----------
create table if not exists public.mentor_tasks (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  product_id  uuid references public.products(id) on delete set null,
  category    text not null default 'Other' check (length(category) <= 60),
  stage       text not null default '' check (length(stage) <= 20),
  tactic      text not null check (tactic in ('whatsapp_circle','facebook_page','facebook_groups','marketplace','instagram','tiktok','website','paid_ad',
                'influencer','bazaar','local_shops','corporate','online_marketplace','price','bundle','content','follow_up','repeat_customers',
                'reduce_returns','product_change','account_fix','learn')),
  title       text not null check (length(title) between 3 and 160),
  why         text not null default '' check (length(why) <= 400),
  how         text not null default '' check (length(how) <= 1000),
  lesson_ids  uuid[] not null default '{}' check (cardinality(lesson_ids) <= 12),
  status      text not null default 'open' check (status in ('open','done','skipped','replaced')),
  skip_reason text check (skip_reason is null or skip_reason in ('no_time','no_money','not_suitable','not_clear','other')),
  created_at  timestamptz not null default now(),
  closed_at   timestamptz
);
create index if not exists mentor_tasks_biz_idx on public.mentor_tasks (business_id, created_at desc);
alter table public.mentor_tasks enable row level security;
drop policy if exists "mentor tasks read" on public.mentor_tasks;
create policy "mentor tasks read" on public.mentor_tasks for select using (owner_id = auth.uid() or public.is_admin());
drop policy if exists "mentor tasks add own" on public.mentor_tasks;
create policy "mentor tasks add own" on public.mentor_tasks for insert with check (owner_id = auth.uid() and public.owns_business(business_id));
drop policy if exists "mentor tasks change own" on public.mentor_tasks;
create policy "mentor tasks change own" on public.mentor_tasks for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
revoke all on public.mentor_tasks from anon;
grant select, insert, update on public.mentor_tasks to authenticated;

-- The seller only decides the status; everything else (dates, category, owner) is kept by the database.
create or replace function public.mentor_tasks_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.status := 'open'; new.skip_reason := null; new.closed_at := null; new.created_at := now();
    new.category := coalesce((select nullif(trim(category), '') from public.products where id = new.product_id),
                             (select nullif(trim(category), '') from public.businesses where id = new.business_id), 'Other');
    return new;
  end if;
  -- A deleted product or business may clear its link; nothing else in the step changes.
  new.id := old.id; new.owner_id := old.owner_id; new.business_id := old.business_id; new.category := old.category; new.stage := old.stage;
  new.tactic := old.tactic; new.title := old.title; new.why := old.why; new.how := old.how; new.created_at := old.created_at; new.lesson_ids := old.lesson_ids;
  if new.product_id is not null then new.product_id := old.product_id; end if;
  if new.status = 'open' then new.closed_at := null; new.skip_reason := null;
  elsif new.status <> old.status then new.closed_at := now();
  else new.closed_at := old.closed_at; end if;
  if new.status <> 'skipped' then new.skip_reason := null; end if;
  return new;
end $$;
revoke all on function public.mentor_tasks_guard() from public, anon, authenticated;
drop trigger if exists mentor_tasks_guard on public.mentor_tasks;
create trigger mentor_tasks_guard before insert or update on public.mentor_tasks for each row execute function public.mentor_tasks_guard();

-- ---------- 3) Product studies ----------
create table if not exists public.product_studies (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  product_id  uuid not null references public.products(id) on delete cascade,
  lang        text not null default 'en' check (lang in ('en','ar')),
  facts_key   text not null default '' check (length(facts_key) <= 200),
  study       jsonb not null check (length(study::text) <= 16000),
  sources     jsonb not null default '[]'::jsonb check (length(sources::text) <= 8000),
  researched  boolean not null default false,
  updated_at  timestamptz not null default now(),
  unique (business_id, product_id, lang)
);
alter table public.product_studies enable row level security;
drop policy if exists "product studies read" on public.product_studies;
create policy "product studies read" on public.product_studies for select using (owner_id = auth.uid() or public.is_admin());
drop policy if exists "product studies add own" on public.product_studies;
create policy "product studies add own" on public.product_studies for insert with check (owner_id = auth.uid() and public.owns_business(business_id));
drop policy if exists "product studies change own" on public.product_studies;
create policy "product studies change own" on public.product_studies for update using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and public.owns_business(business_id));
revoke all on public.product_studies from anon;
grant select, insert, update on public.product_studies to authenticated;

-- ---------- 4) What sellers experienced (no names, phones or links) ----------
create table if not exists public.mentor_insights (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  category    text not null default 'All' check (length(category) between 1 and 60),
  stage       text not null default '' check (length(stage) <= 20),
  outcome     text not null check (outcome in ('worked','failed')),
  insight     text not null check (length(insight) between 10 and 300),
  trained_at  timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists mentor_insights_new_idx on public.mentor_insights (created_at) where trained_at is null;
alter table public.mentor_insights enable row level security;
drop policy if exists "mentor insights read" on public.mentor_insights;
create policy "mentor insights read" on public.mentor_insights for select using (owner_id = auth.uid() or public.is_admin());
drop policy if exists "mentor insights add own" on public.mentor_insights;
create policy "mentor insights add own" on public.mentor_insights for insert with check (owner_id = auth.uid());
revoke all on public.mentor_insights from anon;
grant select, insert on public.mentor_insights to authenticated;

-- Hides phone numbers, emails and links in any text used for training.
create or replace function public.mask_personal(p text) returns text
language sql immutable as $$
  select regexp_replace(regexp_replace(regexp_replace(coalesce(p, ''), '[[:alnum:]_.+-]+@[[:alnum:]-]+\.[[:alnum:].]+', '***', 'g'),
    'https?://\S+', '***', 'g'), '[+]?[0-9٠-٩][0-9٠-٩ -]{6,}[0-9٠-٩]', '***', 'g');
$$;
revoke all on function public.mask_personal(text) from public, anon, authenticated;

create or replace function public.mentor_insights_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.mentor_insights where owner_id = new.owner_id and created_at > now() - interval '1 day') >= 5 then
    return null; -- enough for today; the answer itself is not affected
  end if;
  new.insight := left(public.mask_personal(new.insight), 300); new.trained_at := null; new.created_at := now();
  return new;
end $$;
revoke all on function public.mentor_insights_guard() from public, anon, authenticated;
drop trigger if exists mentor_insights_guard on public.mentor_insights;
create trigger mentor_insights_guard before insert on public.mentor_insights for each row execute function public.mentor_insights_guard();

-- ---------- 5) Real results of all sellers together ----------
create table if not exists public.mentor_stats (
  id          integer primary key default 1 check (id = 1),
  data        jsonb not null default '[]'::jsonb,
  computed_at timestamptz not null default now()
);
alter table public.mentor_stats enable row level security;
revoke all on public.mentor_stats from public, anon, authenticated;

create or replace function public.mentor_compute_experience() returns jsonb
language sql stable security definer set search_path = public as $$
  with o as (
    select x.*, coalesce(nullif(trim(p.category), ''), 'Other') as category, p.min_price, p.suggested_price,
      case when x.unit_price < 200 then 'under_200' when x.unit_price < 500 then '200_499' when x.unit_price < 1000 then '500_999' else '1000_plus' end as band
    from public.orders x join public.products p on p.id = x.product_id
      join public.profiles s on s.id = x.seller_id and s.role = 'seller'
    where not x.own_order and x.status <> 'cancelled' and x.created_at > now() - interval '365 days'
  ),
  t as (
    select k.*, exists (select 1 from public.orders x where x.business_id = k.business_id and not x.own_order and x.status <> 'cancelled'
        and x.created_at >= k.closed_at and x.created_at < k.closed_at + interval '7 days') as won
    from public.mentor_tasks k join public.profiles s on s.id = k.owner_id and s.role = 'seller'
    where k.status in ('done', 'skipped') and k.closed_at < now() - interval '7 days'
  ),
  f as (
    select s.id, s.created_at, (select min(x.created_at) from public.orders x where x.seller_id = s.id and not x.own_order and x.status <> 'cancelled') as first_order
    from public.profiles s where s.role = 'seller' and exists (select 1 from public.businesses b where b.owner_id = s.id)
  ),
  facts as (
    select 'price_band|' || category || '|' || band as key, category, count(distinct seller_id) as sellers, count(*) as samples,
      jsonb_build_object('what', 'orders by selling price (EGP)', 'price', band,
        'returned_pct', round(100.0 * count(*) filter (where status = 'returned') / nullif(count(*) filter (where status in ('delivered', 'returned')), 0))) as fact
    from o group by category, band
    union all
    select 'price_choice|' || category || '|' || c, category, count(distinct seller_id), count(*),
      jsonb_build_object('what', 'selling price compared with the suggested price', 'choice', c, 'pieces', sum(quantity),
        'returned_pct', round(100.0 * count(*) filter (where status = 'returned') / nullif(count(*) filter (where status in ('delivered', 'returned')), 0)))
    from (select o.*, case when unit_price <= min_price then 'minimum price' when unit_price <= suggested_price then 'up to suggested' else 'above suggested' end as c from o) q
    group by category, c
    union all
    select 'governorate|' || category || '|' || governorate, category, count(distinct seller_id), count(*),
      jsonb_build_object('what', 'orders by governorate', 'governorate', governorate,
        'returned_pct', round(100.0 * count(*) filter (where status = 'returned') / nullif(count(*) filter (where status in ('delivered', 'returned')), 0)))
    from o group by category, governorate
    union all
    select 'order_source|' || category || '|' || source, category, count(distinct seller_id), count(*),
      jsonb_build_object('what', 'where orders were entered (app = messages and people the seller talked to)', 'source', source)
    from o group by category, source
    union all
    select 'step|' || cat || '|' || tactic || '|' || status, cat, count(distinct owner_id), count(*),
      jsonb_build_object('what', 'mentor steps: share of businesses with a new order in the next 7 days', 'step', tactic, 'seller_decision', status,
        'got_order_pct', round(100.0 * count(*) filter (where won) / count(*)))
    from (select t.*, t.category as cat from t union all select t.*, 'All' from t) q group by cat, tactic, status
    union all
    select 'skip_reason|All|' || tactic || '|' || skip_reason, 'All', count(distinct owner_id), count(*),
      jsonb_build_object('what', 'why sellers skipped this step', 'step', tactic, 'reason', skip_reason)
    from t where status = 'skipped' and skip_reason is not null group by tactic, skip_reason
    union all
    select 'first_order|All', 'All', count(*), count(*),
      jsonb_build_object('what', 'days from opening the account to the first order (sellers who sold)',
        'median_days', round((percentile_cont(0.5) within group (order by extract(epoch from first_order - created_at) / 86400))::numeric, 1))
    from f where first_order is not null
  )
  select coalesce(jsonb_agg(jsonb_build_object('key', key, 'category', category, 'sellers', sellers, 'samples', samples) || fact order by samples desc), '[]'::jsonb)
  from (select * from facts where sellers >= 3 order by samples desc limit 400) x;
$$;
revoke all on function public.mentor_compute_experience() from public, anon, authenticated;

-- Recomputed at most every 6 hours, so every answer stays fast.
create or replace function public.mentor_experience() returns jsonb
language plpgsql security definer set search_path = public as $$
declare d jsonb;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select data into d from public.mentor_stats where id = 1 and computed_at > now() - interval '6 hours';
  if found then return d; end if;
  d := public.mentor_compute_experience();
  insert into public.mentor_stats (id, data, computed_at) values (1, d, now()) on conflict (id) do update set data = excluded.data, computed_at = now();
  return d;
end $$;
revoke execute on function public.mentor_experience() from public, anon;
grant execute on function public.mentor_experience() to authenticated;

-- ---------- 6) Lessons the AI learns, and the training diary ----------
create table if not exists public.mentor_lessons (
  id           uuid primary key default gen_random_uuid(),
  category     text not null default 'All' check (length(category) between 1 and 60),
  stage        text not null default 'all' check (stage in ('all','setup','first_order','first_delivery','three_pieces','grow','scale')),
  lesson       text not null check (length(lesson) between 10 and 500),
  source       text not null default 'team' check (source in ('team','results','sellers','answers')),
  status       text not null default 'trial' check (status in ('trial','proven','off')),
  evidence_key text check (evidence_key is null or length(evidence_key) <= 200),
  sellers      integer not null default 0,
  samples      integer not null default 0,
  off_reason   text not null default '' check (length(off_reason) <= 200),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create unique index if not exists mentor_lessons_evidence_idx on public.mentor_lessons (evidence_key) where evidence_key is not null;
alter table public.mentor_lessons enable row level security;
drop policy if exists "mentor lessons read" on public.mentor_lessons;
create policy "mentor lessons read" on public.mentor_lessons for select to authenticated using (status <> 'off' or public.is_admin());
drop policy if exists "mentor lessons admin" on public.mentor_lessons;
create policy "mentor lessons admin" on public.mentor_lessons for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.mentor_lessons from anon;
grant select, insert, update, delete on public.mentor_lessons to authenticated;

create table if not exists public.mentor_trainings (
  id         uuid primary key default gen_random_uuid(),
  source     text not null default 'auto' check (source in ('auto','team')),
  report     jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.mentor_trainings enable row level security;
drop policy if exists "mentor trainings admin" on public.mentor_trainings;
create policy "mentor trainings admin" on public.mentor_trainings for select to authenticated using (public.is_admin());
revoke all on public.mentor_trainings from anon, authenticated;
grant select on public.mentor_trainings to authenticated;

-- ---------- 7) Ratings + limits ----------
alter table public.ai_messages add column if not exists rating smallint check (rating in (-1, 1));
alter table public.ai_messages add column if not exists rating_note text check (rating_note is null or length(rating_note) <= 300);
alter table public.ai_messages add column if not exists lesson_ids uuid[] not null default '{}';
alter table public.ai_usage add column if not exists mentor integer not null default 0 check (mentor >= 0);

create or replace function public.rate_ai_message(p_id uuid, p_rating integer, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_rating not in (-1, 1) then raise exception 'Bad rating'; end if;
  update public.ai_messages set rating = p_rating, rating_note = nullif(left(trim(coalesce(p_note, '')), 300), '')
    where id = p_id and user_id = auth.uid() and role = 'assistant';
  if not found then raise exception 'Message not found'; end if;
end $$;
revoke execute on function public.rate_ai_message(uuid, integer, text) from public, anon;
grant execute on function public.rate_ai_message(uuid, integer, text) to authenticated;

-- Product studies + weekly plans: 8 a day for each seller (separate from the 5 chat answers). Admin unlimited.
create or replace function public.mentor_daily_limit() returns integer language sql immutable as $$ select 8 $$;
create or replace function public.mentor_quota_left() returns integer
language sql stable security definer set search_path = public as $$
  select case when public.is_admin() then public.ai_unlimited() else greatest(0, public.mentor_daily_limit() - coalesce(
    (select mentor from public.ai_usage where user_id = auth.uid() and day = public.ai_today()), 0)) end;
$$;
create or replace function public.mentor_try() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if public.is_admin() then return public.ai_unlimited(); end if;
  insert into public.ai_usage (user_id, day, used, mentor) values (auth.uid(), public.ai_today(), 0, 1)
  on conflict (user_id, day) do update set mentor = public.ai_usage.mentor + 1 where public.ai_usage.mentor < public.mentor_daily_limit()
  returning mentor into n;
  if n is null then raise exception 'AI daily limit reached'; end if;
  return public.mentor_daily_limit() - n;
end $$;
revoke execute on function public.mentor_quota_left() from public, anon;
revoke execute on function public.mentor_try() from public, anon;
grant execute on function public.mentor_daily_limit() to authenticated;
grant execute on function public.mentor_quota_left() to authenticated;
grant execute on function public.mentor_try() to authenticated;

-- ---------- Self-training (every night by the schedule, or by an admin) ----------
-- How every lesson performed: ratings of answers that used it, and steps that used it.
create or replace function public.mentor_lesson_scores() returns table (lesson_id uuid, up bigint, down bigint, steps bigint, steps_won bigint)
language sql stable security definer set search_path = public as $$
  select l.id,
    (select count(distinct m.user_id) from public.ai_messages m where l.id = any (m.lesson_ids) and m.rating = 1),
    (select count(distinct m.user_id) from public.ai_messages m where l.id = any (m.lesson_ids) and m.rating = -1),
    (select count(*) from public.mentor_tasks k where l.id = any (k.lesson_ids) and k.status = 'done' and k.closed_at < now() - interval '7 days'),
    (select count(*) from public.mentor_tasks k where l.id = any (k.lesson_ids) and k.status = 'done' and k.closed_at < now() - interval '7 days'
       and exists (select 1 from public.orders x where x.business_id = k.business_id and not x.own_order and x.status <> 'cancelled'
                   and x.created_at >= k.closed_at and x.created_at < k.closed_at + interval '7 days'))
  from public.mentor_lessons l;
$$;
revoke all on function public.mentor_lesson_scores() from public, anon, authenticated;

create or replace function public.mentor_training_data(p_secret text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
declare d jsonb;
begin
  if not (public.cron_ok(p_secret) or public.is_admin()) then raise exception 'Not allowed'; end if;
  d := public.mentor_compute_experience();
  insert into public.mentor_stats (id, data, computed_at) values (1, d, now()) on conflict (id) do update set data = excluded.data, computed_at = now();
  return jsonb_build_object(
    'experience', d,
    'totals', jsonb_build_object(
      'sellers', (select count(*) from public.profiles where role = 'seller'),
      'sellers_with_sales', (select count(distinct x.seller_id) from public.orders x join public.profiles s on s.id = x.seller_id and s.role = 'seller' where not x.own_order and x.status <> 'cancelled'),
      'answers_30d', (select count(*) from public.ai_messages where role = 'assistant' and created_at > now() - interval '30 days'),
      'liked_30d', (select count(*) from public.ai_messages where rating = 1 and created_at > now() - interval '30 days'),
      'disliked_30d', (select count(*) from public.ai_messages where rating = -1 and created_at > now() - interval '30 days'),
      'steps_done', (select count(*) from public.mentor_tasks where status = 'done'),
      'steps_skipped', (select count(*) from public.mentor_tasks where status = 'skipped'),
      'products_studied', (select count(*) from public.product_studies)),
    'insights', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'seller', i.seller, 'category', i.category, 'stage', i.stage, 'outcome', i.outcome, 'insight', i.insight))
      from (select x.*, dense_rank() over (order by x.owner_id) as seller from public.mentor_insights x
            where x.created_at > now() - interval '120 days' order by (x.trained_at is null) desc, x.created_at desc limit 150) i), '[]'::jsonb),
    'new_insights', (select count(*) from public.mentor_insights where trained_at is null),
    'disliked', coalesce((select jsonb_agg(jsonb_build_object('question', q.question, 'answer', q.answer, 'note', q.note)) from (
        select left(public.mask_personal(m.body), 900) as answer, public.mask_personal(m.rating_note) as note,
          (select left(public.mask_personal(u.body), 300) from public.ai_messages u where u.user_id = m.user_id and u.role = 'user' and u.created_at <= m.created_at
             and u.business_id is not distinct from m.business_id order by u.created_at desc limit 1) as question
        from public.ai_messages m where m.rating = -1 and m.created_at > now() - interval '30 days' order by m.created_at desc limit 15) q), '[]'::jsonb),
    'lessons', coalesce((select jsonb_agg(to_jsonb(l) - 'updated_at' || jsonb_build_object('up', s.up, 'down', s.down, 'steps', s.steps, 'steps_won', s.steps_won) order by l.created_at)
      from (select * from public.mentor_lessons order by (status = 'off'), updated_at desc limit 150) l join public.mentor_lesson_scores() s on s.lesson_id = l.id), '[]'::jsonb),
    'last_training', (select max(created_at) from public.mentor_trainings));
end $$;
revoke execute on function public.mentor_training_data(text) from public;
grant execute on function public.mentor_training_data(text) to anon, authenticated; -- checked inside: schedule secret or admin

-- Saves what the AI learned. The proof (how many sellers, how many results) is always counted here, never by the AI.
-- proven = at least 5 sellers and 15 results (or 5 sellers telling the same experience); trial = used only as a careful hint.
create or replace function public.mentor_save_training(p_secret text, p_lessons jsonb, p_report jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare l jsonb; ev jsonb; k text; ids uuid[]; n_sellers integer; n_samples integer; src text; st text; txt text; old public.mentor_lessons;
  added integer := 0; changed integer := 0; dropped integer := 0; r jsonb;
begin
  if not (public.cron_ok(p_secret) or public.is_admin()) then raise exception 'Not allowed'; end if;
  for l in select * from jsonb_array_elements(coalesce(p_lessons, '[]'::jsonb)) limit 12 loop
    txt := left(public.mask_personal(trim(l->>'lesson')), 500);
    continue when length(coalesce(txt, '')) < 10;
    k := null; ev := null; n_sellers := 0; n_samples := 0; src := 'answers';
    if coalesce(l->>'evidence_key', '') <> '' then
      select x into ev from public.mentor_stats s, jsonb_array_elements(s.data) x where s.id = 1 and x->>'key' = l->>'evidence_key' limit 1;
      continue when ev is null; -- invented proof is refused
      k := ev->>'key'; n_sellers := (ev->>'sellers')::int; n_samples := (ev->>'samples')::int; src := 'results';
    elsif jsonb_typeof(l->'insight_ids') = 'array' and jsonb_array_length(l->'insight_ids') > 0 then
      select array_agg(i.id), count(distinct i.owner_id), count(*) into ids, n_sellers, n_samples from public.mentor_insights i
        where i.id::text in (select jsonb_array_elements_text(l->'insight_ids'));
      continue when coalesce(n_samples, 0) = 0;
      src := 'sellers'; k := 'insight|' || (select min(x::text) from unnest(ids) x);
    end if;
    st := case when (src = 'results' and n_sellers >= 5 and n_samples >= 15) or (src = 'sellers' and n_sellers >= 5) then 'proven' else 'trial' end;
    old := null;
    if coalesce(l->>'lesson_id', '') ~ '^[0-9a-f-]{36}$' then select * into old from public.mentor_lessons where id = (l->>'lesson_id')::uuid; end if;
    if old.id is null and k is not null then select * into old from public.mentor_lessons where evidence_key = k; end if;
    if old.id is null then select * into old from public.mentor_lessons where lower(lesson) = lower(txt) limit 1; end if;
    if old.id is not null then
      continue when old.status = 'off' or old.source = 'team'; -- the Forsa team's decisions are never overwritten
      update public.mentor_lessons set lesson = txt, sellers = greatest(old.sellers, n_sellers), samples = greatest(old.samples, n_samples),
        status = case when old.status = 'proven' then 'proven' else st end, updated_at = now() where id = old.id;
      changed := changed + 1;
    elsif (select count(*) from public.mentor_lessons where status <> 'off') < 200 then
      insert into public.mentor_lessons (category, stage, lesson, source, status, evidence_key, sellers, samples)
      values (left(coalesce(nullif(trim(coalesce(ev->>'category', l->>'category')), ''), 'All'), 60),
        case when l->>'stage' in ('setup','first_order','first_delivery','three_pieces','grow','scale') then l->>'stage' else 'all' end, txt, src, st, k, n_sellers, n_samples);
      added := added + 1;
    end if;
  end loop;
  -- Self-correction: a lesson sellers find unhelpful, or a trial nobody confirmed in 90 days, is switched off.
  update public.mentor_lessons x set status = 'off', off_reason = 'Sellers found answers with it unhelpful', updated_at = now()
    from public.mentor_lesson_scores() s where s.lesson_id = x.id and x.status <> 'off' and x.source <> 'team' and s.down >= 3 and s.down > s.up;
  get diagnostics dropped = row_count;
  update public.mentor_lessons set status = 'off', off_reason = 'Not confirmed in 90 days', updated_at = now()
    where status = 'trial' and source <> 'team' and updated_at < now() - interval '90 days';
  update public.mentor_insights set trained_at = now() where trained_at is null and created_at < now() - interval '1 minute';
  r := jsonb_build_object('added', added, 'updated', changed, 'dropped', dropped) || coalesce(p_report, '{}'::jsonb);
  insert into public.mentor_trainings (source, report) values (case when public.is_admin() then 'team' else 'auto' end, r);
  return r;
end $$;
revoke execute on function public.mentor_save_training(text, jsonb, jsonb) from public;
grant execute on function public.mentor_save_training(text, jsonb, jsonb) to anon, authenticated; -- checked inside: schedule secret or admin

-- ---------- First lessons (from our market research, 18 Dec 2026). The team can edit or switch them off. ----------
insert into public.mentor_lessons (category, stage, lesson, source, status)
select * from (values
  ('All', 'first_order', 'Start with 20 to 30 personal WhatsApp messages to people the seller already knows before any paid ad. Each message names the person, one reason the product suits them and the price.', 'team', 'proven'),
  ('All', 'all', 'Reply to a new customer message within minutes. Interest drops very fast, so prepare ready answers for price, size, delivery time and photos.', 'team', 'proven'),
  ('All', 'first_delivery', 'Before entering an order, confirm on WhatsApp the product and size, the total price with shipping, the address with a landmark and the delivery day. This is the cheapest way to cut refused cash-on-delivery orders.', 'team', 'proven'),
  ('All', 'all', 'TikTok brings views in Egypt but its in-app shop is not open to Egyptian sellers, so every video must send people to WhatsApp, messages or the seller''s website.', 'team', 'proven')
) v(category, stage, lesson, source, status)
where not exists (select 1 from public.mentor_lessons where source = 'team');
