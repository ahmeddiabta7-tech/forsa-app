-- ============================================================
-- Forsa V1.24 database update (app version 2.3). Safe to run more than once.
-- Ready website templates: a seller can pick one of 4 ready-made store layouts
-- (classic, minimal, elegant, bold), kept in websites.style as "ready", and change
-- the words on it (titles, button, section titles...), kept in the new websites.texts.
-- Nothing else changes: existing websites keep their design; templates, colours, prices
-- and ordering rules stay exactly as before.
-- ============================================================

-- 1) The seller's own words on a ready template. Empty = the default wording.
alter table public.websites add column if not exists texts jsonb not null default '{}'::jsonb;

-- 2) Only known style keys and values are kept (same as v1.13 + "ready").
create or replace function public.clean_website_style(p jsonb) returns jsonb
language plpgsql immutable as $$
declare r jsonb := '{}'::jsonb; k text; allowed jsonb := '{
  "font": ["modern","elegant","rounded","strong"],
  "bg": ["white","cream","tint","dark"],
  "buttons": ["rounded","pill","square"],
  "header": ["left","center","banner"],
  "layout": ["grid2","grid3","list","large"],
  "cover": ["wide","overlay","none"],
  "ready": ["classic","minimal","elegant","bold"]
}'::jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' then return r; end if;
  for k in select jsonb_object_keys(allowed) loop
    if allowed->k ? (p->>k) then r := r || jsonb_build_object(k, p->>k); end if;
  end loop;
  foreach k in array array['show_about','show_social','show_featured'] loop
    if jsonb_typeof(p->k) = 'boolean' then r := r || jsonb_build_object(k, p->k); end if;
  end loop;
  return r;
end $$;

-- 3) Only known text keys, plain text, trimmed and length-limited; empty values are dropped.
create or replace function public.clean_website_texts(p jsonb) returns jsonb
language plpgsql immutable as $$
declare r jsonb := '{}'::jsonb; k text; v text;
  lim jsonb := '{"headline":80,"subtitle":160,"button":30,"strip":80,"products_title":40,"featured_title":40,
                 "about_title":40,"trust1":40,"trust2":40,"trust3":40,"footer_note":120}'::jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' then return r; end if;
  for k in select jsonb_object_keys(lim) loop
    if jsonb_typeof(p->k) = 'string' then
      v := left(regexp_replace(trim(p->>k), '[[:cntrl:]]', ' ', 'g'), (lim->>k)::int);
      if v <> '' then r := r || jsonb_build_object(k, v); end if;
    end if;
  end loop;
  return r;
end $$;

-- 4) save_website: same as v1.14 + texts.
create or replace function public.save_website(p_business uuid, p jsonb) returns public.websites
language plpgsql security definer set search_path = public as $$
declare w public.websites; clean jsonb; s text; col text; tpl text;
        reserved text[] := array['admin','forsa','api','app','www','store','shop','help','support','login','signup','home','orders','products','business','s'];
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select * into w from public.websites where business_id = p_business and owner_id = auth.uid();
  if not found then raise exception 'Website not found'; end if;
  if w.status <> 'approved' then raise exception 'Your website is not approved yet'; end if;
  s := lower(trim(coalesce(p->>'slug', '')));
  if s = '' then s := null; end if;
  if s is not null and (s !~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$') then raise exception 'Link name: 3-30 small English letters, numbers or dashes'; end if;
  if s = any(reserved) then raise exception 'This link name is not allowed'; end if;
  if s is not null and exists (select 1 from public.websites where slug = s and id <> w.id) then raise exception 'This link name is taken'; end if;
  col := lower(coalesce(nullif(p->>'color', ''), w.color));
  if not (col in ('black','green','blue','red','purple','orange','pink','brown') or col ~ '^#[0-9a-f]{6}$') then raise exception 'Invalid colour'; end if;
  tpl := coalesce(nullif(p->>'template', ''), w.template);
  if tpl not in ('classic','bold','minimal','elegant','playful','dark') then raise exception 'Invalid template'; end if;
  clean := public.clean_website_items(p_business, auth.uid(), p->'items');
  update public.websites set
    slug = s, template = tpl, color = col, style = public.clean_website_style(p->'style'),
    texts = public.clean_website_texts(p->'texts'),
    brand_name = left(trim(coalesce(p->>'brand_name', '')), 60),
    about = left(trim(coalesce(p->>'about', '')), 400),
    logo_url = left(trim(coalesce(p->>'logo_url', '')), 500),
    cover_url = left(trim(coalesce(p->>'cover_url', '')), 500),
    instagram = left(trim(coalesce(p->>'instagram', '')), 200),
    tiktok = left(trim(coalesce(p->>'tiktok', '')), 200),
    facebook = left(trim(coalesce(p->>'facebook', '')), 200),
    items = clean,
    published = case when s is null or jsonb_array_length(clean) = 0 or length(trim(coalesce(p->>'brand_name', ''))) < 2 then false else published end,
    updated_at = now()
  where id = w.id returning * into w;
  return w;
end $$;

-- 5) public_store: same as v1.14 + texts.
create or replace function public.public_store(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare w public.websites;
begin
  select * into w from public.websites where slug = lower(trim(p_slug)) and status = 'approved' and published;
  if not found then return null; end if;
  return jsonb_build_object(
    'slug', w.slug, 'template', w.template, 'style', w.style, 'texts', w.texts, 'brand_name', w.brand_name, 'about', w.about, 'color', w.color,
    'logo_url', w.logo_url, 'cover_url', w.cover_url, 'instagram', w.instagram, 'tiktok', w.tiktok, 'facebook', w.facebook,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'name_en', coalesce(nullif(x.it->>'name', ''), p.name_en), 'name_ar', coalesce(nullif(x.it->>'name', ''), p.name_ar),
        'description_en', p.description_en, 'description_ar', p.description_ar,
        'image_url', coalesce(nullif(x.it->>'image_url', ''), p.image_url), 'category', p.category,
        'price', greatest((x.it->>'price')::int, p.min_price), 'featured', coalesce((x.it->>'featured')::boolean, false),
        'sold_out', p.seller_made and p.stock < 1
      ) order by x.n)
      from jsonb_array_elements(w.items) with ordinality as x(it, n)
      join public.products p on p.id = (x.it->>'product_id')::uuid and p.active
      where exists (select 1 from public.business_products bp where bp.business_id = w.business_id and bp.product_id = p.id)
    ), '[]'::jsonb),
    'shipping', coalesce((select jsonb_agg(jsonb_build_object('governorate', r.governorate, 'fee', r.fee) order by r.governorate)
                          from public.shipping_rates r where r.active), '[]'::jsonb)
  );
end $$;

-- ---------- Grants ----------
revoke all on function public.clean_website_style(jsonb) from public, anon, authenticated;
revoke all on function public.clean_website_texts(jsonb) from public, anon, authenticated;
revoke execute on function public.save_website(uuid, jsonb) from public, anon;
grant execute on function public.save_website(uuid, jsonb) to authenticated;
grant execute on function public.public_store(text) to anon, authenticated;
