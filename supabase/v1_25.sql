-- ============================================================
-- Forsa V1.25 database update (app version 2.4). Safe to run more than once.
-- "Delete my website": the seller can wipe his website and start a new one.
-- The website goes offline, its link name is freed, and its design, words, products,
-- logo/cover links and social links are cleared. The approval stays, so he can build a
-- new website right away (no new request). Orders are not touched (they never point to
-- the website). Only the owner, only for an approved website.
-- ============================================================
create or replace function public.reset_website(p_business uuid) returns public.websites
language plpgsql security definer set search_path = public as $$
declare w public.websites;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select * into w from public.websites where business_id = p_business and owner_id = auth.uid() for update;
  if not found then raise exception 'Website not found'; end if;
  if w.status <> 'approved' then raise exception 'Your website is not approved yet'; end if;
  update public.websites set
    published = false, slug = null, template = 'classic', style = '{}'::jsonb, texts = '{}'::jsonb,
    brand_name = '', about = '', color = 'black', logo_url = '', cover_url = '',
    instagram = '', tiktok = '', facebook = '', items = '[]'::jsonb, updated_at = now()
  where id = w.id returning * into w;
  return w;
end $$;
revoke execute on function public.reset_website(uuid) from public, anon;
grant execute on function public.reset_website(uuid) to authenticated;
