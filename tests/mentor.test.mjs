// Tests of the AI mentor's rules and Edge Function with a fake database and a fake Google.
// Run: node tests/mentor.test.mjs   (no internet, no keys)
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as core from '../src/lib/mentor-core.js';

const src = readFileSync(new URL('../supabase/functions/advisor/index.ts', import.meta.url), 'utf8');
const strip = (s) => s.replace(/\s+/g, '');
assert(strip(src).includes(strip(readFileSync(new URL('../src/lib/mentor-core.js', import.meta.url), 'utf8'))), 'run make.mjs: the function has old rules');
const file = join(mkdtempSync(join(tmpdir(), 'adv-')), 'f.mjs'); writeFileSync(file, src);
const { createHandler, pickLessons, buildSummary } = await import(file);
let n = 0; const test = async (name, f) => { await f(); n += 1; console.log('ok', name); };

const NOW = Date.parse('2026-12-18T10:00:00Z'); const ago = (d) => new Date(NOW - d * 864e5).toISOString();
const B = '20000000-0000-4000-8000-000000000001'; const P = '10000000-0000-4000-8000-000000000001'; const P2 = '10000000-0000-4000-8000-000000000002'; const U = '00000000-0000-4000-8000-000000000001';
const product = { id: P, name_en: 'Camping stove', name_ar: 'بوتاجاز رحلات', description_en: 'Small gas stove. Call 01012345678', category: 'Outdoor', image_url: 'products/x.jpg', wholesale_price: 300, min_price: 400, suggested_price: 500, ship_days: 2, owner_id: null, seller_made: false, active: true };
const order = (o) => ({ status: 'delivered', quantity: 1, unit_price: 500, wholesale_price: 300, fee_pct: 10, own_order: false, business_id: B, product_id: P, created_at: ago(3), updated_at: ago(2), ...o });

await test('stages follow the real numbers', () => {
  const s = (orders, products = 1) => core.stageOf({ orders, products, now: NOW }).stage;
  assert.equal(s([], 0), 'setup'); assert.equal(s([]), 'first_order'); assert.equal(s([order({ own_order: true })]), 'first_order');
  assert.equal(s([order({ status: 'pending' })]), 'first_delivery'); assert.equal(s([order({})]), 'three_pieces'); assert.equal(s([order({ quantity: 3 })]), 'grow'); assert.equal(s([order({ quantity: 20 }), order({ quantity: 10 })]), 'scale');
});
await test('money math: 10% fee on ready and own stock, none on own brand, never below the minimum', () => {
  assert.equal(core.productMath(product, 500).profit, 180); assert.equal(core.productMath({ ...product, owner_id: U }, 500).profit, 200);
  assert.equal(core.productMath({ ...product, owner_id: U, seller_made: true }, 500).profit, 180); assert.equal(core.productMath(product, 10).price, 400);
  assert.deepEqual(core.goalMath(3000, 180), { month: 17, week: 4 }); assert.equal(core.goalMath(3000, 0), null);
});
await test('watch notices bad decisions', () => {
  const codes = (x) => core.watch({ now: NOW, products: [product], ...x }).map((y) => y.code);
  assert(codes({ orders: [order({ unit_price: 400 }), order({ unit_price: 400 })] }).includes('cheap'));
  assert(codes({ orders: [order({})], expenses: [{ amount: 900, spent_on: '2026-12-10' }] }).includes('losing'));
  assert(codes({ orders: [order({ created_at: ago(20) })] }).includes('quiet')); assert.deepEqual(codes({ orders: [] }), []);
});
await test('unsafe promises and private data are removed', () => {
  ['Free delivery today', 'توصيل مجاني', 'الشحن علينا', 'Open a TikTok Shop'].forEach((x) => assert(core.badPromise(x), x)); assert(!core.badPromise('الدفع عند الاستلام'));
  assert(!core.maskPersonal('call 010 1234 5678 or ٠١٠١٢٣٤٥٦٧٨ a@b.com https://x.y').match(/5678|٥٦٧٨|@|https/)); assert.equal(core.maskPersonal('price 1500 EGP'), 'price 1500 EGP');
  assert.deepEqual(core.mergeMemory(['a fact here'], ['Sells to gym friends', 'has diabetes disease', 'call 01012345678 now']), ['a fact here', 'Sells to gym friends']);
});
await test('seasons are always in the future', () => { const s = core.nextSeasons(NOW); assert.equal(s[0].key, 'new_year'); assert(s.some((x) => x.key === 'ramadan' && x.days === 52)); });
await test('lessons: right category and stage, proven first', () => {
  const l = (o) => ({ id: o.lesson, category: 'All', stage: 'all', status: 'trial', source: 'sellers', sellers: 1, ...o });
  assert.deepEqual(pickLessons([l({ lesson: 'a' }), l({ lesson: 'b', category: 'Food' }), l({ lesson: 'c', category: 'outdoor', status: 'proven', sellers: 6 }), l({ lesson: 'd', stage: 'scale' }), l({ lesson: 'e', status: 'off' })], ['Outdoor'], 'first_order').map((x) => x.id), ['c', 'a']);
});

// ---------- Fake services ----------
function world({ gem, over = {} }) {
  const calls = []; const google = [];
  const tables = { orders: [order({})], seller_expenses: [], businesses: [{ id: B, category: 'Camping', description: 'x', city: 'Cairo', page_url: '' }], profiles: [{ payout_method: null, created_at: ago(30), role: 'seller' }], payouts: [],
    business_products: [{ business_id: B, products: product }], mentor_profiles: [{ answers: { experience: 'none', time: 'lt1', budget: '0', goal_egp: 3000 }, memory: ['Old fact here'], plan: {} }], mentor_tasks: [{ id: 't', title: 'Message 20', tactic: 'whatsapp_circle', status: 'done', created_at: ago(6), closed_at: ago(5) }],
    product_studies: [], mentor_lessons: [{ id: '30000000-0000-4000-8000-000000000001', category: 'All', stage: 'all', lesson: 'Reply fast', status: 'proven', source: 'team', sellers: 0 }], ad_lessons: [], websites: [], ad_plans: [], ai_messages: [], ...over };
  const ok = (d, s = 200) => new Response(d == null ? null : JSON.stringify(d), { status: s });
  const fetchFn = async (u, o = {}) => {
    u = String(u); const body = o.body ? JSON.parse(o.body) : null;
    if (u.includes('/auth/v1/user')) return o.headers.Authorization === 'Bearer good' ? ok({ id: U }) : ok({}, 401);
    if (u.includes('generativelanguage')) { google.push({ model: u.match(/models\/([^:]+)/)[1], body }); return gem(google.at(-1), google.length); }
    if (u.endsWith('.jpg')) return new Response(new Uint8Array([1, 2]), { headers: { 'content-type': 'image/jpeg' } });
    const path = u.split('/rest/v1/')[1]; calls.push({ path, method: o.method || 'GET', body });
    if (path.startsWith('rpc/')) { const r = over[path] ?? { 'rpc/ai_quota_left': 5, 'rpc/ai_use_quota': 4, 'rpc/mentor_try': 7, 'rpc/mentor_experience': [{ key: 'step|Outdoor|x', category: 'Outdoor', sellers: 4, samples: 9 }, { key: 'k2', category: 'Food', sellers: 9, samples: 99 }], 'rpc/ai_try': null }[path]; if (r instanceof Error) return ok({ message: r.message }, 400); return ok(typeof r === 'function' ? r(body) : r); }
    if (o.method === 'POST') return ok((Array.isArray(body) ? body : [body]).map((x, i) => ({ id: `n${i}`, ...x })), 201);
    if (o.method === 'PATCH') return ok(null, 204);
    return ok(tables[path.split('?')[0]] ?? []);
  };
  const handle = createHandler({ url: 'https://db', anon: 'anon', geminiKey: 'k', fetchFn, now: () => NOW, wait: async () => {} });
  const post = async (b, h = { Authorization: 'Bearer good' }) => { const r = await handle(new Request('https://f', { method: 'POST', headers: h, body: JSON.stringify(b) })); return { status: r.status, data: await r.json() }; };
  return { post, calls, google };
}
const say = (d, extra = {}) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: typeof d === 'string' ? d : JSON.stringify(d) }] }, ...extra }] }));
const studyOut = { fit: 'good', verdict: 'Sells to campers.', buyer: { who: 'Campers', why: 'Trips', not_for: '' }, price: { market_low: 450, market_high: 700, recommended: 100, advice: 'ok' },
  places: [{ place: 'bazaar', fit: 'best', why: 'x', first_step: 'y' }, { place: 'facebook_groups', fit: 'good', why: 'trip groups', first_step: 'join 3' }, { place: 'whatsapp_circle', fit: 'best', why: 'trust', first_step: '20 people' }, { place: 'tiktok', fit: 'good', why: 'Open TikTok Shop', first_step: 'z' }],
  messages: { whatsapp: 'رسالة', post: 'توصيل مجاني', hooks: ['a', 'الشحن علينا'] }, objections: [{ says: 'غالي', answer: 'جودة' }], first_steps: ['one'], season: '', risks: [], grow: '', from_experience: '', used_lessons: [1] };
const web = (s = 'Prices 450-700') => say(s, { groundingMetadata: { groundingChunks: [{ web: { uri: 'https://g/1', title: 'shop.eg' } }], webSearchQueries: ['سعر'] } });

await test('study: any product, photo + live research, unsafe parts removed', async () => {
  const w = world({ gem: (g) => (g.body.tools ? web() : say(studyOut)) });
  const r = await w.post({ action: 'study', business_id: B, product_id: P, lang: 'en' }); assert.equal(r.status, 200);
  const s = r.data.study; assert.deepEqual(s.study.places.map((x) => x.place), ['whatsapp_circle', 'facebook_groups']); assert.equal(s.study.price.recommended, 400);
  assert.equal(s.study.messages.post, ''); assert.deepEqual(s.study.messages.hooks, ['a']); assert.equal(s.study.price.market_low, 450); assert.equal(s.researched, true); assert.equal(s.sources.length, 2);
  const sent = JSON.stringify(w.google); assert(sent.includes('Camping stove') && sent.includes('inlineData')); assert(!sent.includes('01012345678')); assert(!sent.includes('cotton shirt'));
  assert(!sent.includes('"Food"'), 'other categories stay out');
});
await test('study without live research never shows market prices', async () => {
  const w = world({ gem: (g) => (g.body.tools ? new Response('{}', { status: 429 }) : say(studyOut)) });
  const r = await w.post({ action: 'study', business_id: B, product_id: P, lang: 'ar' }); assert.equal(r.data.study.study.price.market_low, null); assert.equal(r.data.study.researched, false);
});
await test('study refuses a product that is not in the business, and the daily limit', async () => {
  const gem = () => say(studyOut);
  assert.equal((await world({ gem, over: { business_products: [] } }).post({ action: 'study', business_id: B, product_id: P2 })).data.code, 'product_not_in_business');
  const w = world({ gem, over: { 'rpc/mentor_try': new Error('limit') } }); assert.equal((await w.post({ action: 'study', business_id: B, product_id: P })).status, 429); assert.equal(w.google.length, 0);
});
await test('plan: 3 steps, old steps replaced only after success', async () => {
  const task = (tactic, title = 'Do it') => ({ tactic, title, why: 'w', how: 'h', product_number: 1 });
  const w = world({ gem: () => say({ review: 'r', focus: 'f', target: 't', tasks: [task('bazaar'), task('whatsapp_circle'), task('content', 'Free shipping post'), task('follow_up')], used_lessons: [1, 9] }) });
  const r = await w.post({ action: 'plan', business_id: B }); assert.deepEqual(r.data.tasks.map((x) => x.tactic), ['whatsapp_circle', 'follow_up']); assert.equal(r.data.tasks[0].product_id, P); assert.equal(r.data.tasks[0].lesson_ids.length, 1);
  const data = w.google[0].body.contents[0].parts[0].text; assert(data.includes('"new_orders_in_next_7_days":1') && data.includes('"pieces_needed"'));
  const bad = world({ gem: () => new Response('x', { status: 500 }) }); assert.equal((await bad.post({ action: 'plan', business_id: B })).status, 503); assert(!bad.calls.some((c) => c.method === 'PATCH')); assert.equal(bad.google.length, 2);
});
await test('chat: answers, remembers, and shares experience without names', async () => {
  const w = world({ gem: () => say({ answer: 'Do this.', remember: ['Sells at the club'], experience: { outcome: 'worked', insight: 'Selling in trip groups after answering questions, call 01012345678' }, used_lessons: [1] }) });
  const r = await w.post({ question: 'I tried groups, my phone 01099999999', business_id: B }); assert.equal(r.status, 200); assert.equal(r.data.remaining, 4); assert.equal(r.data.messages[1].lesson_ids.length, 1);
  assert(!JSON.stringify(w.google).includes('01099999999')); assert.deepEqual(w.calls.find((c) => c.path.startsWith('mentor_profiles?on')).body.memory, ['Old fact here', 'Sells at the club']);
  const ins = w.calls.find((c) => c.path === 'mentor_insights').body; assert(!ins.insight.includes('010')); assert.equal(ins.category, 'Outdoor');
});
await test('chat: second model when the first fails; learning errors never break the answer', async () => {
  const w = world({ gem: (g, i) => (i === 1 ? new Response('x', { status: 503 }) : say({ answer: 'Hi', remember: [], used_lessons: [] })) }); assert.equal((await w.post({})).data.answer, 'Hi');
  assert.equal((await w.post({}, { Authorization: 'Bearer bad' })).status, 401); assert.equal((await w.post({}, {})).status, 401);
});
await test('training: only with permission, proof is checked, bad lessons refused', async () => {
  const lessons = [{ lesson: 'Use WhatsApp first because more sellers got orders.', evidence_key: 'real', category: 'All', stage: 'all' }, { lesson: 'Invented', evidence_key: 'fake', category: 'All', stage: 'all' }, { lesson: 'Offer free delivery', evidence_key: 'real', category: 'All', stage: 'all' }, { lesson: 'Contact 01012345678 to sell', insight_numbers: [1], category: 'All', stage: 'all' }, { lesson: 'Answer questions in groups first.', insight_numbers: [1, 7], category: 'All', stage: 'all' }];
  const dbData = { experience: [{ key: 'real', sellers: 6 }], insights: [{ id: 'i1', seller: 1, insight: 'x' }], disliked: [], lessons: [], totals: {} };
  const w = world({ gem: () => say({ lessons, summary: 's', gaps: [] }), over: { 'rpc/mentor_training_data': dbData, 'rpc/mentor_save_training': (b) => ({ added: b.p_lessons.length }) } });
  const r = await w.post({ action: 'train' }, { 'x-cron-secret': 'sec', Authorization: 'Bearer anon' }); assert.equal(r.data.added, 2); assert.deepEqual(w.calls.at(-1).body.p_lessons[1].insight_ids, ['i1']); assert.equal(w.calls[0].body.p_secret, 'sec');
  const no = world({ gem: () => say({}), over: { 'rpc/mentor_training_data': new Error('Not allowed') } }); assert.equal((await no.post({ action: 'train' })).status, 403); assert.equal(no.google.length, 0);
  const quiet = world({ gem: () => say({}), over: { 'rpc/mentor_training_data': { experience: [], insights: [], disliked: [], lessons: [], totals: {} }, 'rpc/mentor_save_training': (b) => b.p_report } }); assert((await quiet.post({ action: 'train' })).data.summary.startsWith('Not enough')); assert.equal(quiet.google.length, 0);
});
console.log(`${n} tests passed`);
