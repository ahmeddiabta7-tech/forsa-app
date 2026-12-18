// Forsa AI mentor: shared rules (no AI here). Used by the app AND by the "advisor" Edge Function
// (supabase/functions/advisor/make.mjs copies this file into the function, so both always agree).
// Nothing in this file knows any specific product: everything is worked out from the seller's own product.

const DAY_MS = 864e5;
const n0 = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const pieces = (o) => Number(o.quantity) || 1;

// Every step the mentor gives belongs to one tactic, so Forsa can learn which tactics really bring orders.
export const TACTICS = ['whatsapp_circle', 'facebook_page', 'facebook_groups', 'marketplace', 'instagram', 'tiktok', 'website', 'paid_ad',
  'influencer', 'bazaar', 'local_shops', 'corporate', 'online_marketplace', 'price', 'bundle', 'content', 'follow_up', 'repeat_customers',
  'reduce_returns', 'product_change', 'account_fix', 'learn'];
// The tactics that are places to sell in.
export const PLACES = ['whatsapp_circle', 'facebook_page', 'facebook_groups', 'marketplace', 'instagram', 'tiktok', 'website', 'paid_ad',
  'influencer', 'bazaar', 'local_shops', 'corporate', 'online_marketplace'];
// These need pieces in the seller's hands, so they don't fit products that Forsa ships one by one.
export const NEEDS_STOCK = ['bazaar', 'local_shops', 'online_marketplace'];
export const SKIP_REASONS = ['no_time', 'no_money', 'not_suitable', 'not_clear', 'other'];

// What the mentor knows about the seller (short taps, not free text).
export const PROFILE = {
  experience: ['none', 'some', 'pro'],
  time: ['lt1', '1_2', '3plus'],
  budget: ['0', 'lt500', '500_2000', '2000plus'],
  channels: ['whatsapp', 'facebook', 'instagram', 'tiktok', 'none'],
  reach: ['family', 'university', 'work', 'neighbours', 'online'],
};
export function cleanProfile(a = {}) {
  const one = (k) => (PROFILE[k].includes(a[k]) ? a[k] : '');
  const many = (k) => (Array.isArray(a[k]) ? PROFILE[k].filter((x) => a[k].includes(x)) : []);
  return { experience: one('experience'), time: one('time'), budget: one('budget'), channels: many('channels'), reach: many('reach'),
    goal_egp: Math.min(1000000, Math.max(0, Math.round(n0(a.goal_egp)))) };
}
export const profileReady = (a) => Boolean(a && a.experience && a.time && a.budget);

// ---------- The seller's journey ----------
export const STAGES = ['setup', 'first_order', 'first_delivery', 'three_pieces', 'grow', 'scale'];
// orders: this business only. products: how many products it has.
export function stageOf({ orders = [], products = 0, now = Date.now() }) {
  const live = orders.filter((o) => o.status !== 'cancelled' && !o.own_order);
  const done = live.filter((o) => o.status === 'delivered');
  const sold = done.reduce((s, o) => s + pieces(o), 0);
  const month = done.filter((o) => now - new Date(o.delivered_at || o.updated_at || o.created_at).getTime() <= 30 * DAY_MS).reduce((s, o) => s + pieces(o), 0);
  let stage = 'grow';
  if (!live.length && !products) stage = 'setup';
  else if (!live.length) stage = 'first_order';
  else if (!done.length) stage = 'first_delivery';
  else if (sold < 3) stage = 'three_pieces';
  else if (month >= 30) stage = 'scale';
  return { stage, index: STAGES.indexOf(stage), sold, month };
}

// ---------- Product money math (never left to the AI) ----------
// Ready products and the seller's own stocked products: Forsa keeps 10% of the profit. Own brand made through Forsa: 0%.
export function productMath(p, price, feePct = 10) {
  const cost = n0(p.wholesale_price);
  const sell = Math.max(n0(price) || n0(p.suggested_price), n0(p.min_price));
  const gross = Math.max(0, sell - cost);
  const fee = p.owner_id && !p.seller_made ? 0 : Math.round(gross * feePct / 100);
  const net = gross - fee;
  return { price: sell, cost, profit: net, profit_after_refusals: Math.round(net * 0.75), max_ad_cost_per_order: Math.round(net * 0.75) };
}
export const productType = (p) => (p.owner_id ? (p.seller_made ? 'own_product' : 'own_brand') : 'ready');
// Pieces a month (and a week) to reach the seller's goal at this profit.
export function goalMath(goalEgp, profitPerPiece) {
  if (!(goalEgp > 0) || !(profitPerPiece > 0)) return null;
  const month = Math.ceil(goalEgp / profitPerPiece);
  return { month, week: Math.max(1, Math.ceil(month / 4.3)) };
}

// ---------- Watching the numbers ----------
// Codes + numbers; the text lives in i18n (watch_*). Most important first. level: bad / warn / good.
export function watch({ orders = [], expenses = [], products = [], payoutMissing = false, now = Date.now() }) {
  const out = [];
  const add = (level, code, vars = {}) => out.push({ level, code, vars });
  const at = (o) => new Date(o.created_at).getTime();
  const moved = (o) => (now - new Date(o.updated_at || o.created_at).getTime()) / DAY_MS;
  const real = orders.filter((o) => o.status !== 'cancelled');
  const within = (a, b) => real.filter((o) => now - at(o) > a * DAY_MS && now - at(o) <= b * DAY_MS).length;
  const thisWeek = real.filter((o) => now - at(o) <= 7 * DAY_MS).length;
  const lastWeek = within(7, 14);

  const waiting = orders.filter((o) => o.status === 'pending' && moved(o) > 2).length;
  if (waiting) add('bad', 'waiting', { n: waiting });
  const shipped = orders.filter((o) => o.status === 'shipped' && moved(o) > 7).length;
  if (shipped) add('bad', 'shipping', { n: shipped });
  const month = orders.filter((o) => now - at(o) <= 30 * DAY_MS);
  const closed = month.filter((o) => ['delivered', 'returned'].includes(o.status));
  const returned = closed.filter((o) => o.status === 'returned').length;
  if (closed.length >= 4 && returned / closed.length >= 0.25) add('bad', 'returns', { p: Math.round((returned / closed.length) * 100) });
  const spent = expenses.filter((x) => now - new Date(`${x.spent_on}T12:00:00`).getTime() <= 30 * DAY_MS).reduce((s, x) => s + n0(x.amount), 0);
  const profit = month.filter((o) => o.status === 'delivered').reduce((s, o) => s + ((o.unit_price - o.wholesale_price) * pieces(o)) * (1 - n0(o.fee_pct) / 100), 0);
  if (spent > 0 && spent > profit) add('bad', 'losing', { c: Math.round(spent), g: Math.round(profit) });
  if (payoutMissing && orders.some((o) => o.status === 'delivered')) add('bad', 'payout');
  // The seller's price decisions: selling at the minimum although a better price is suggested.
  const byId = Object.fromEntries(products.map((p) => [p.id, p]));
  const cheap = month.filter((o) => byId[o.product_id] && o.status !== 'cancelled' && o.unit_price <= byId[o.product_id].min_price && byId[o.product_id].suggested_price > byId[o.product_id].min_price).length;
  if (cheap >= 2) add('warn', 'cheap', { n: cheap });
  if (real.length) {
    const last = Math.max(...real.map(at));
    const days = Math.floor((now - last) / DAY_MS);
    if (days >= 7) add('warn', 'quiet', { n: days });
    else if (lastWeek > 0 && thisWeek < lastWeek) add('warn', 'down', { a: thisWeek, b: lastWeek });
    else if (thisWeek > lastWeek) add('good', 'up', { a: thisWeek, b: lastWeek });
  }
  return out;
}

// ---------- Egyptian selling seasons ----------
// Islamic dates are expected dates (the official start follows the moon sighting, so they can move by a day).
// Weekly training: keep at least the next 12 months filled.
export const SEASONS = [
  ['valentine', '2027-02-14'], ['ramadan', '2027-02-08'], ['eid_fitr', '2027-03-10'], ['mothers_day', '2027-03-21'], ['sham_nessim', '2027-05-03'],
  ['eid_adha', '2027-05-16'], ['summer', '2027-06-15'], ['back_to_school', '2027-09-15'], ['white_friday', '2027-11-26'], ['new_year', '2027-12-31'],
  ['ramadan', '2028-01-28'], ['valentine', '2028-02-14'], ['eid_fitr', '2028-02-26'], ['mothers_day', '2028-03-21'],
  ['new_year', '2026-12-31'],
];
export function nextSeasons(now = Date.now(), count = 3) {
  return SEASONS.map(([key, d]) => ({ key, date: d, days: Math.ceil((new Date(`${d}T00:00:00Z`).getTime() - now) / DAY_MS) }))
    .filter((s) => s.days >= 0 && s.days <= 150).sort((a, b) => a.days - b.days).slice(0, count);
}

// ---------- Safety for anything the AI writes ----------
const FREE_DELIVERY = /(free\s+(delivery|shipping))|(delivery\s+(is\s+)?(included|on us))|(توصيل|شحن)\s*(مجاني|مجانى|ببلاش|فري)|(الشحن|التوصيل)\s*(علينا|مجان)/i;
export const badPromise = (s) => FREE_DELIVERY.test(String(s || '')) || /tik\s*tok\s*shop|تيك\s*توك\s*شوب/i.test(String(s || ''));
const txt = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').trim().slice(0, max);
const list = (v) => (Array.isArray(v) ? v : []);
// Removes phone numbers, emails and links from text that is remembered or used for training.
export const maskPersonal = (s) => String(s || '').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '***').replace(/https?:\/\/\S+/g, '***').replace(/[+]?[0-9٠-٩][0-9٠-٩\s-]{6,}[0-9٠-٩]/g, '***');

export function cleanStudy(s, product, researched) {
  if (!s || typeof s !== 'object' || !txt(s.verdict, 400)) return null;
  const blocked = productType(product) === 'ready' ? NEEDS_STOCK : [];
  const places = list(s.places).map((x) => ({ place: PLACES.includes(x?.place) ? x.place : '', fit: ['best', 'good', 'later'].includes(x?.fit) ? x.fit : 'good', why: txt(x?.why, 300), first_step: txt(x?.first_step, 400) }))
    .filter((x) => x.place && !blocked.includes(x.place) && x.why && !badPromise(`${x.why} ${x.first_step}`));
  const seen = new Set();
  const uniq = places.filter((x) => !seen.has(x.place) && seen.add(x.place));
  const rank = { best: 0, good: 1, later: 2 };
  uniq.sort((a, b) => rank[a.fit] - rank[b.fit]);
  if (!uniq.length) return null;
  const ok = (t) => t && !badPromise(t);
  const low = Math.round(n0(s.price?.market_low)); const high = Math.round(n0(s.price?.market_high));
  const market = researched && low > 0 && high >= low;
  const m = s.messages || {};
  return {
    fit: ['strong', 'good', 'weak'].includes(s.fit) ? s.fit : 'good',
    verdict: txt(s.verdict, 400),
    buyer: { who: txt(s.buyer?.who, 300), why: txt(s.buyer?.why, 300), not_for: txt(s.buyer?.not_for, 200) },
    price: {
      market_low: market ? low : null, market_high: market ? high : null,
      recommended: Math.max(Math.round(n0(s.price?.recommended)) || n0(product.suggested_price), n0(product.min_price)),
      advice: ok(txt(s.price?.advice, 400)) ? txt(s.price?.advice, 400) : '',
    },
    places: uniq.slice(0, 5),
    messages: {
      whatsapp: ok(txt(m.whatsapp, 600)) ? txt(m.whatsapp, 600) : '',
      post: ok(txt(m.post, 900)) ? txt(m.post, 900) : '',
      hooks: list(m.hooks).map((x) => txt(x, 160)).filter(ok).slice(0, 4),
    },
    objections: list(s.objections).map((x) => ({ says: txt(x?.says, 160), answer: txt(x?.answer, 300) })).filter((x) => x.says && ok(x.answer)).slice(0, 4),
    first_steps: list(s.first_steps).map((x) => txt(x, 260)).filter(ok).slice(0, 5),
    season: txt(s.season, 300),
    risks: list(s.risks).map((x) => txt(x, 240)).filter(Boolean).slice(0, 3),
    grow: ok(txt(s.grow, 400)) ? txt(s.grow, 400) : '',
    from_experience: txt(s.from_experience, 300),
  };
}

export function cleanPlan(p, productIds = [], hasReadyOnly = false) {
  if (!p || typeof p !== 'object') return null;
  const blocked = hasReadyOnly ? NEEDS_STOCK : [];
  const tasks = list(p.tasks).map((x) => ({
    tactic: TACTICS.includes(x?.tactic) ? x.tactic : '', title: txt(x?.title, 140), why: txt(x?.why, 300), how: txt(x?.how, 900),
    product_id: productIds[Math.round(Number(x?.product_number)) - 1] || null,
  })).filter((x) => x.tactic && !blocked.includes(x.tactic) && x.title && x.how && !badPromise(`${x.title} ${x.why} ${x.how}`)).slice(0, 3);
  if (!tasks.length) return null;
  return { review: badPromise(p.review) ? '' : txt(p.review, 600), focus: txt(p.focus, 160), target: txt(p.target, 160), tasks };
}

// Short facts the mentor keeps about this seller's business. Anything personal is dropped.
const PRIVATE = /\*\*\*|password|باسورد|كلمة السر|illness|disease|مرض|religio|muslim|christian|مسلم|مسيح|politic|سياس|pregnan|حامل|divorc|طلاق/i;
export function mergeMemory(old, fresh, max = 20) {
  const items = list(old).filter((x) => typeof x === 'string');
  list(fresh).map((x) => maskPersonal(txt(x, 160))).filter((x) => x.length >= 8 && !PRIVATE.test(x)).slice(0, 2).forEach((x) => {
    if (!items.some((y) => y.toLowerCase() === x.toLowerCase())) items.push(x);
  });
  return items.slice(-max);
}

// The part of Forsa's shared experience that matters for this seller (his categories + general rows).
export function relevantExperience(rows, categories = [], max = 30) {
  const cats = categories.map((c) => String(c || '').toLowerCase());
  return list(rows).filter((r) => !r.category || r.category === 'All' || cats.includes(String(r.category).toLowerCase()))
    .sort((a, b) => (b.samples || 0) - (a.samples || 0)).slice(0, max);
}
// A lesson switches on by itself only with enough real proof; otherwise the Forsa team decides.
export const AUTO_LESSON = { sellers: 5, samples: 15 };
export const lessonProven = (row) => Boolean(row && row.sellers >= AUTO_LESSON.sellers && row.samples >= AUTO_LESSON.samples);
