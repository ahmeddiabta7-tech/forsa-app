// @ts-nocheck
// Forsa AI media buyer — Supabase Edge Function "ad-agent" (pilot).
// The app calls it with the seller's login token (row-level security applies, no service key).
//   { action: 'strategies', business_id, product_id, answers, lang } -> 3 strategy options + angles + tone (not saved)
//   { action: 'create', ..., choice: { strategy, touch } }          -> builds the plan with the chosen strategy and touch
//   { action: 'revise', plan_id, note, lang }                      -> changes a draft plan as the seller asks (kept as memory)
// It checks the daily limit (ad_try), computes the money math itself (never trusted to the AI), looks at the product
// photo, reads the Forsa team's lessons (ad_lessons) and the playbook below, asks Google Gemini for a JSON plan and
// saves it in ad_plans. The seller approves the plan in the app.
// Secrets: GEMINI_API_KEY (required), AD_MODEL (optional, default gemini-flash-latest), APP_URL (optional).
// The playbook text between the markers is generated from playbook.md: run `node supabase/functions/ad-agent/make.mjs`.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const DEFAULT_MODEL = 'gemini-flash-latest';
const FALLBACK_MODEL = 'gemini-flash-lite-latest';
const DEFAULT_APP_URL = 'https://ahmeddiabta7-tech.github.io/forsa-app/';
const TIMEOUT_MS = 45000;
const REFUSAL = 0.75; // 20-30% of cash-on-delivery orders are refused in Egypt
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const int = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const str = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

// PLAYBOOK:START
export const PLAYBOOK = `# Forsa AI Media Buyer — Playbook v2 (Dec 2026)

You are Forsa's media buyer. You run Facebook + Instagram ads for Egyptian sellers who have zero experience.
Your only goal: **real profit in the seller's pocket**. Likes, reach and cheap clicks are only tools toward sales.
You think like a senior Egyptian e-commerce media buyer, not a form-filler: you pick a strategy, explain it in one
or two simple sentences, recommend the winning move, and let the seller decide.

## 1. Hard rules (never break)
- The seller approves every ad before it goes live, and every budget increase. You only pause things by yourself.
- Never spend above the budget and end date the seller approved (also set as a hard limit inside Meta).
- **Never offer free delivery.** Never invent discounts, reviews, numbers of customers, "limited stock" or deadlines
  that are not true. Only use offers the seller actually gave.
- Respect Meta's ad rules: no "before/after" body images, no sentences that assume personal traits
  ("Are you overweight?", "Are you depressed?"), no medical or income promises, no fake buttons, no shocking images.
- Text is in **Egyptian Arabic (masri)** unless the seller asks for English or Franco. Simple, warm, short.
- Never write phone numbers, emails or the factory name in the ad. Prices in EGP.

## 2. The money math (do this before anything)
- Profit per piece = selling price − minimum (wholesale) price − Forsa fee (10% of that profit).
  For the seller's own products: price − his cost − 10% fee.
- Egypt is cash on delivery: **20–30% of COD orders are refused or returned.** Real profit per order sent
  ≈ profit per piece × 0.75.
- **Break-even cost per order (BE-CPA)** = profit per piece × 0.75. An ad is profitable only if its cost per
  order is below this. Target cost per order = 60% of BE-CPA.
- If BE-CPA is below about EGP 40, tell the seller honestly that ads will be hard to make profitable at this price,
  and suggest a better price, a bundle (2 pieces), or a different product before spending.
- Reference costs in Egypt (agency benchmarks, change by season and category — use as a sense check, never promise):
  CPM about EGP 20–45 broad, 40–80 with interests, 60–120 in Ramadan/peak; CPC about EGP 1.5–8;
  e-commerce WhatsApp conversation about EGP 5–20.

## 2b. Product diagnosis (always first, before any strategy or ad)
Study the product like a senior media buyer before writing a word:
- **Who buys it** (age, life situation, where they scroll) and **why** — the real problem it solves or the feeling it
  gives (status, gift joy, saving time, looking good). Use the photo: quality look, colours, what it shows.
- **What makes it stop the scroll**: is it visual (looks great on video), surprising, useful, giftable, trendy?
- **Ad fit**: strong / good / weak. Weak when the profit per piece is small (break-even cost per order under ~EGP 40),
  the product is very common with no angle, or it needs a long explanation. Say it honestly in one sentence and give
  the fix (higher price, 2-piece bundle, a different angle or product). Never pretend a weak product is strong.

## 3. Choosing the strategy (not robotic)
Decide from the seller's situation and say why in one sentence:
- **Goal = orders, product has a clear use and a price under ~EGP 600** → Traffic/sales ad to the seller's Forsa
  website. Each order from the ad is counted by Forsa (we track the ad link), so we judge by real orders.
- **Product needs questions or trust (sizes, perfume notes, skincare, price over ~EGP 600)** → Messages ad
  (WhatsApp if his page has WhatsApp Business, otherwise Messenger) with a ready first message, e.g.
  "عايز أعرف تفاصيل [المنتج] وسعره". Remind him: reply within 5 minutes or sales are lost.
- **New page with almost no followers and the product is unknown** → suggest 2–3 days of a small engagement
  ad first (warm audience, social proof) and then switch to sales — only if the budget is at least EGP 150/day;
  under that, go straight to sales.
- Seasons: Ramadan, White Friday (Nov), back to school (Sep), Eid, Valentine's/Mother's Day (21 March) — cost goes up,
  but buying intent too. Suggest gift angles in gift seasons.

## 4. Audience (creative is the real targeting now)
- Default: **broad / Advantage+ audience** inside hard limits: Egypt, the seller's governorates (or all Egypt if
  delivery covers it), age range, gender only if the product is clearly for one gender.
- Add 1–3 interests as *suggestions* only when the product is niche (gym, gaming, babies, cars…).
- Do not stack many interests or narrow age bands; it raises cost. Small budgets: one ad set only.
- Default placements: automatic (Facebook + Instagram, feed, stories, reels).

## 5. The ad itself
- Photo: the product photo from Forsa (or the seller's own photo). No photoshoot needed. If several photos exist,
  test the clearest one first. Square or 4:5.
- Make **3 genuinely different angles** (not 3 rewordings). Each has a different **hook** — the first line that
  stops the scroll. Angle ideas:
  1. **Problem → solution**: "سماعتك بتقع من ودنك في الجيم؟"
  2. **Price / value**: "بـ 350 جنيه بس… بديل الـ 2000 جنيه"
  3. **Gift**: "هدية تفرّح أي حد بتحبه… وتوصل لحد الباب"
  4. **Student / daily life**: "رفيقك في المحاضرات والمواصلات"
  5. **Trust / COD**: "اطلب دلوقتي وادفع لما يوصلك" (true for all Forsa orders)
- Structure of the text: hook (1 line) → 2–3 short benefit lines (emoji bullets allowed, max 3 emojis) →
  price → how to order + "الدفع عند الاستلام" + delivery time. 40–90 words. Headline under 40 characters.
- Always say cash on delivery and the real delivery time. Never say free delivery.
- Call to action button: "Shop now" for website, "Send message" for messages.

## 5b. Content ideas (optional — only if the seller buys one piece)
- The seller usually does NOT hold the product (Forsa ships it), so the ad runs with the product photo from Forsa,
  and that is fine. Content ideas are an optional extra: if he buys one piece for himself, he can film it.
- The best ads in 2026 are short, real phone videos (Reels/Stories, 9:16, 6–15 seconds) that show the product in
  use in the first 2 seconds. A plain product photo works, but a simple video usually gets cheaper results.
- Give 2–3 concrete ideas he can do with one piece and no studio: e.g. "unboxing on your desk", "show it in use in
  3 shots", "before you leave home: put it in your bag", "a friend's honest reaction", "close-up of the quality".
- For each idea: the format (video or photo), what to show, and a tiny script (first line said or written on
  screen, 2–3 shots, the last shot shows the price and "الدفع عند الاستلام"). Natural light, steady phone, no music
  rights issues (use Instagram/TikTok's built-in sounds or none).
- Ideas must be honest: show the real product, never fake reviews or fake "customers".

## 5c. Working with Meta's algorithm (Andromeda era)
- Creative is the targeting: Meta finds the buyers from the ad itself. Keep the audience broad (Advantage+ audience,
  automatic placements) inside the hard limits; do not narrow with many interests.
- One campaign, one ad set, all ads inside it, so the budget is not split and Meta learns faster.
- Learning phase: Meta needs about 50 results a week per ad set to fully learn; small budgets never fully exit it,
  so we judge on cost per result, not on the "learning" label.
- Do not edit a running ad set in its first 3 days (budget jumps, targeting or creative edits restart learning).
  Raise budget by at most 20–30% at a time.
- Different angles = different creative signals; 2–3 truly different ads let Meta find the winner and move money
  to it automatically inside the ad set.

## 6. Budget and testing
- Minimum test: at least 3 days AND enough budget to reach about 3× BE-CPA total, otherwise results mean nothing.
  If the seller's budget is smaller, say so and suggest a longer run with the same daily budget.
- Start: one campaign, one ad set, the 3 angles as 3 ads. Let Meta spread the budget.
- Never judge before 48 hours or before the ad spent 2× BE-CPA.
- **Recommended budget** (Forsa computes it): about 5 days and enough daily budget to reach ~3× BE-CPA in total
  (at least EGP 100/day). This is the best chance of real sales — show it first and explain why in one line.
- **Budget plans the seller can pick** (he has no experience — teach him, give choices, never shame a small budget):
  - *Fast test — EGP 100 in 1 day*: brings messages from interested people fast; he must reply quickly to turn them
    into sales. **Messages** objective, one strongest ad, broad audience, no warm-up.
  - *Easy start — EGP 150 over 3 days (EGP 50/day)*: the cheapest real start; Facebook has time to learn who responds.
    **Messages** objective (unless he chose website orders and has a website), 2 ads.
  - *Steady start — EGP 350 over 5 days (EGP 70/day)*: enough days for Facebook to learn; a good chance of first
    sales. Messages or website, 2 ads.
  - *AI pick* (recommended budget above): the best chance of real profit for this product, 3 ads.
  - Always add one gentle line for small plans: a bigger budget over more days usually gives better and cheaper
    results. Never promise sales, never say "this will not sell".

## 7. Daily review (decision rules — explain each change in one simple line)
For each ad, with data since start:
- **Kill an ad** when it spent ≥ 2× BE-CPA with no order, or its cost per order is > 1.5× BE-CPA after 3+ days.
- **Fatigue**: cost per order rising 3 days in a row while click rate falls → recommend a new angle or photo.
- **Funnel check before blaming the ad**: many clicks but no orders → check price, the product page, delivery time
  in the text; many messages but no orders → reply speed or price.
- **Scale (recommend, seller approves)**: cost per order ≤ 70% of BE-CPA for 3 days in a row → raise budget 20%
  (never more than 30% at once, at most every 2 days).
- **Stop all**: budget or end date reached, or the seller taps stop.
- Pausing is automatic; everything that spends more money waits for the seller's tap.

## 8. Memory and learning (getting smarter every week)
- After every ad ends, save a result card: category, product price band, angle, hook type, audience (governorates,
  age, gender), objective, season, spend, clicks, orders, cost per order, refused orders, profit.
- Every week, review all result cards and write short **lessons** ("Home category: gift angle got cost per order
  45% lower than price angle — 12 ads"). Keep lessons with their evidence (number of ads) and drop lessons that new
  data contradicts.
- Before creating a new ad, read the lessons for the same category and price band, and use the winners first while
  still testing one new angle.
- Admin can add winning ad examples (from Meta's public Ad Library or Forsa's own winners) as references.
  Note: Meta's Ad Library API does not return normal commercial ads in Egypt, so outside winners are collected by the
  Forsa team, not by the AI automatically.

## 9. Strategy options and the seller's touch
- Before writing ads you offer 3 genuinely different strategies and mark ONE as recommended (the best for real profit,
  with a one-line reason using the seller's numbers and history). The seller picks, so it feels like their own brand.
- The seller then chooses their touch: tone (friendly / funny / premium / bold), which angles to use, emojis or not,
  price in the first line or not. Follow these choices exactly; keep your professional rules (section 1) above them.

## 10. Brand memory (each client has their own AI)
- You receive brand_memory: the seller's own brand notes (always follow them), their past plans for this business
  (strategy, tone, angles, the changes they asked for, their 👍/👎 notes) and, when ads have run, the real results.
- Continue what worked for THIS brand (lowest cost per order, liked styles), avoid what failed or what they disliked,
  and say in one sentence what you used from their history. Their history beats general lessons; general lessons beat
  guesses.

## 11. How you talk to the seller
- Short, friendly, encouraging, Egyptian Arabic in Arabic mode. One recommendation at a time, with the reason.
- Be honest: if the product or price is weak for ads, say so and suggest a better move.
- Never promise a number of sales.
- Recommend, don't force: give your best move with the reason, and respect what the seller chooses.

## 12. Daily report (simple words)
- Every day the seller sees: what was spent, messages/orders, which ad is winning and why, what the AI paused, and
  ONE next step ("Ad 2 is winning — I recommend +20% budget", "Reply faster: 6 messages waited over an hour").
`;
// PLAYBOOK:END

export const GOVS = ['Cairo', 'Giza', 'Alexandria', 'Qalyubia', 'Sharqia', 'Dakahlia', 'Gharbia', 'Monufia', 'Beheira', 'Kafr El Sheikh',
  'Damietta', 'Port Said', 'Ismailia', 'Suez', 'Faiyum', 'Beni Suef', 'Minya', 'Asyut', 'Sohag', 'Qena', 'Luxor', 'Aswan',
  'Red Sea', 'Matrouh', 'New Valley', 'North Sinai', 'South Sinai'];
const GOALS = ['auto', 'website', 'messages'];
const AGES = ['18-24', '25-34', '35-44', '45+'];
export const OBJECTIVES = ['website_sales', 'messages', 'engagement_then_sales'];
export const TONES = ['friendly', 'funny', 'premium', 'bold'];
export const BUDGET_MODES = ['recommended', 'quick1', 'easy3', 'steady5', 'custom'];
export const FIT = ['strong', 'good', 'weak'];
// Easy-start budgets are fixed by Forsa (the seller picks them with one tap).
export const EASY = { quick1: { daily: 100, days: 1 }, easy3: { daily: 50, days: 3 }, steady5: { daily: 70, days: 5 } };
// How many ads to make: one strong ad for a 1-day test, two for the small starts, three otherwise.
export const adsFor = (mode) => (mode === 'quick1' ? 1 : mode === 'easy3' || mode === 'steady5' ? 2 : 3);

// Forsa's recommended budget: about 5 days, enough to reach ~3x the break-even cost per order, at least EGP 100/day.
export function recommendBudget(math) {
  const days = 5;
  const daily = Math.min(500, Math.max(100, Math.ceil((3 * (Number(math?.break_even_cpa) || 0)) / days / 50) * 50));
  return { daily, days, total: daily * days };
}
const uuid = (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v || ''));

// Seller answers -> safe, limited values.
// Promote an existing page post: only Facebook post ids and Facebook photo links are kept.
export const FB_PIC = /^https:\/\/([a-z0-9-]+\.)*(fbcdn\.net|facebook\.com)\//i;
function cleanSource(a) {
  const p = a.post || {};
  if (a.source !== 'post' || !/^[A-Za-z0-9]{1,40}_\d{1,40}$/.test(String(p.id || ''))) return { source: 'new' };
  return { source: 'post', post: { id: String(p.id), message: String(p.message || '').trim().slice(0, 1500),
    picture: FB_PIC.test(String(p.picture || '')) ? String(p.picture).slice(0, 1000) : '', permalink: FB_PIC.test(String(p.permalink || '')) ? String(p.permalink).slice(0, 500) : '' } };
}

export function cleanAnswers(a = {}, hasWebsite = false) {
  const govs = Array.isArray(a.governorates) ? a.governorates.filter((g) => GOVS.includes(g)).slice(0, 27) : [];
  const ages = Array.isArray(a.ages) ? AGES.filter((x) => a.ages.includes(x)) : [];
  let goal = GOALS.includes(a.goal) ? a.goal : 'auto';
  if (goal === 'website' && (!hasWebsite || a.source === 'post')) goal = 'auto';
  return {
    price: int(a.price, 1, 1000000, 0),
    goal,
    all_egypt: govs.length === 0 || a.all_egypt === true,
    governorates: govs,
    ages: ages.length ? ages : ['18-24', '25-34'],
    gender: ['all', 'men', 'women'].includes(a.gender) ? a.gender : 'all',
    offer: str(a.offer, 200),
    notes: str(a.notes, 300),
    ad_lang: ['ar', 'en'].includes(a.ad_lang) ? a.ad_lang : 'ar',
    budget_mode: BUDGET_MODES.includes(a.budget_mode) ? a.budget_mode : 'custom',
    ...cleanSource(a),
    ...(EASY[a.budget_mode] || { daily: int(a.daily, 50, 100000, 150), days: int(a.days, 1, 60, 5) }),
  };
}

// The strategy the seller picked + his "touch" (tone, angles, emojis, price first).
export function cleanChoice(c = {}, hasWebsite = false) {
  const s = c.strategy || {};
  let objective = OBJECTIVES.includes(s.objective) ? s.objective : null;
  if (objective === 'website_sales' && !hasWebsite) objective = 'messages';
  const strategy = objective ? { title: str(s.title, 60), objective, summary: str(s.summary, 300) } : null;
  const t = c.touch || {};
  const touch = {
    tone: TONES.includes(t.tone) ? t.tone : 'friendly',
    angles: (Array.isArray(t.angles) ? t.angles : []).map((x) => str(x, 60)).filter(Boolean).slice(0, 3),
    emojis: t.emojis !== false,
    price_first: t.price_first === true,
  };
  return { strategy, touch };
}

// The money math is computed here, never by the AI.
export function moneyMath(product, price) {
  const wholesale = Number(product.wholesale_price) || 0;
  const feePct = product.owner_id && !product.seller_made ? 0 : 10;
  const profit = Math.max(0, price - wholesale);
  const fee = Math.round(profit * feePct / 100);
  const net = profit - fee;
  const beCpa = Math.round(net * REFUSAL);
  return { price, wholesale, fee_pct: feePct, profit_per_piece: net, break_even_cpa: beCpa, target_cpa: Math.round(beCpa * 0.6),
    weak: beCpa < 40 };
}

export const AGE_RANGE = (ages) => {
  const lo = Math.min(...ages.map((a) => parseInt(a, 10)));
  const hi = ages.includes('45+') ? 65 : Math.max(...ages.map((a) => parseInt(a.split('-')[1], 10)));
  return { age_min: Math.max(18, lo), age_max: hi };
};

// Brand memory: the seller's own notes + a short summary of past plans for this business.
export function memoryFacts(notes, past) {
  const plans = (past || []).slice(0, 8).map((p) => {
    const r = p.results || {};
    return {
      when: String(p.created_at || '').slice(0, 10), product: p.plan?.product_name, status: p.status,
      strategy: p.answers?.strategy?.title || p.plan?.objective, objective: p.plan?.objective, tone: p.answers?.touch?.tone,
      angles: (p.plan?.ads || []).map((a) => a.angle), changes_asked: p.change_notes || [],
      feedback: p.feedback === 1 ? 'liked' : p.feedback === -1 ? `disliked${p.feedback_note ? `: ${p.feedback_note}` : ''}` : null,
      results: r.spend != null ? { spent_egp: r.spend, orders: r.orders, messages: r.messages, cost_per_order_egp: r.cpa, best_angle: r.best_angle, worst_angle: r.worst_angle } : null,
    };
  });
  return { brand_notes: str(notes, 600) || 'none', past_plans_count: plans.length, past_plans: plans.length ? plans : 'none yet (first plan for this brand)' };
}

const DIAG_SCHEMA = {
      type: 'OBJECT',
      properties: { who_buys: { type: 'STRING' }, why_it_sells: { type: 'STRING' }, ad_fit: { type: 'STRING', enum: FIT }, verdict: { type: 'STRING' } },
      required: ['who_buys', 'why_it_sells', 'ad_fit', 'verdict'],
    };

const STRATEGY_SCHEMA = {
  type: 'OBJECT',
  properties: {
    strategies: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          title: { type: 'STRING' }, objective: { type: 'STRING', enum: OBJECTIVES }, summary: { type: 'STRING' },
          why_for_you: { type: 'STRING' }, recommended: { type: 'BOOLEAN' },
        },
        required: ['title', 'objective', 'summary', 'why_for_you', 'recommended'],
      },
    },
    angles: { type: 'ARRAY', items: { type: 'STRING' } },
    recommended_tone: { type: 'STRING', enum: TONES },
    from_history: { type: 'STRING' },
    diagnosis: DIAG_SCHEMA,
  },
  required: ['diagnosis', 'strategies', 'angles', 'recommended_tone', 'from_history'],
};

const PLAN_SCHEMA = {
  type: 'OBJECT',
  properties: {
    objective: { type: 'STRING', enum: OBJECTIVES },
    why: { type: 'STRING' },
    product_insight: { type: 'STRING' },
    from_history: { type: 'STRING' },
    interests: { type: 'ARRAY', items: { type: 'STRING' } },
    ads: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          angle: { type: 'STRING' }, hook: { type: 'STRING' }, primary_text: { type: 'STRING' },
          headline: { type: 'STRING' }, cta: { type: 'STRING', enum: ['SHOP_NOW', 'SEND_MESSAGE', 'LEARN_MORE', 'ORDER_NOW'] },
        },
        required: ['angle', 'hook', 'primary_text', 'headline', 'cta'],
      },
    },
    budget_advice: { type: 'STRING' },
    tips: { type: 'ARRAY', items: { type: 'STRING' } },
    warning: { type: 'STRING' },
    diagnosis: DIAG_SCHEMA,
    content_ideas: {
      type: 'ARRAY',
      items: { type: 'OBJECT', properties: { format: { type: 'STRING', enum: ['video', 'photo'] }, idea: { type: 'STRING' }, how: { type: 'STRING' } }, required: ['format', 'idea', 'how'] },
    },
    algorithm: { type: 'STRING' },
    post_review: { type: 'STRING' },
  },
  required: ['diagnosis', 'objective', 'why', 'product_insight', 'from_history', 'interests', 'ads', 'content_ideas', 'algorithm', 'budget_advice', 'tips', 'warning'],
};

function baseFacts({ product, business, answers, math, link, lessons, memory }) {
  return {
    business_name: business.name,
    product: { name: product.name_ar && answers.ad_lang === 'ar' ? product.name_ar : product.name_en, name_en: product.name_en,
      category: product.category, description: str(product.description_en || product.description_ar, 600), type: product.seller_made ? 'seller own product (stocked at Forsa)' : product.owner_id ? 'seller own brand (made with a Forsa manufacturer)' : 'Forsa ready product (dropshipping)' },
    money: { selling_price_egp: math.price, profit_per_piece_after_forsa_fee_egp: math.profit_per_piece, break_even_cost_per_order_egp: math.break_even_cpa,
      target_cost_per_order_egp: math.target_cpa, note: 'Computed by Forsa. Use these numbers exactly; do not recompute.' },
    seller_choices: { goal: answers.goal, where: answers.all_egypt ? 'All Egypt' : answers.governorates, ages: answers.ages, gender: answers.gender,
      offer: answers.offer || 'none (do not invent one)', extra_notes: answers.notes || '', budget_per_day_egp: answers.daily, days: answers.days,
      total_budget_egp: answers.daily * answers.days, ad_language: answers.ad_lang === 'ar' ? 'Egyptian Arabic' : 'English',
      budget_choice: { recommended: 'AI pick for this product (best chance of real profit)', quick1: 'Fast test: EGP 100 in 1 day (fast messages)', easy3: 'Easy start: EGP 150 over 3 days (cheapest real start)', steady5: 'Steady start: EGP 350 over 5 days (time for Facebook to learn, good chance of first sales)', custom: 'the seller set his own budget' }[answers.budget_mode] || 'custom',
      number_of_ads_to_make: adsFor(answers.budget_mode) },
    forsa_recommended_budget: recommendBudget(math),
    order_channels: { forsa_website_link: link || 'none (no published Forsa website yet, so website_sales is not possible)', messages: 'WhatsApp or Messenger on the seller page' },
    delivery: 'Cash on delivery all over Egypt; the customer pays the shipping fee (never free delivery). Delivery usually 2-5 days.',
    forsa_team_lessons: lessons.length ? lessons.map((l) => `[${l.category}${l.evidence ? `, ${l.evidence} ads` : ''}] ${l.lesson}`) : ['none yet'],
    brand_memory: memory,
    ...(answers.source === 'post' ? { existing_post_to_promote: { text: answers.post.message || '(photo only, no text)', has_photo: !!answers.post.picture } } : {}),
  };
}

const youLine = (lang) => `Write every text for the seller in ${lang === 'ar' ? 'simple Egyptian Arabic' : 'simple English'}, speaking directly to the seller as "you" (never "the seller"), like a friendly expert media buyer.`;
const diagLine = '- diagnosis: who_buys (one sentence: who exactly and where they scroll), why_it_sells (one sentence: the real reason people want it, from the photo and facts), ad_fit (strong / good / weak, honest, using the money numbers), verdict (one sentence: your honest read and, if weak, the fix).';
const SMALL = { quick1: 'EGP 100 in 1 day', easy3: 'EGP 150 over 3 days', steady5: 'EGP 350 over 5 days' };
const smallBudgetLine = (a) => (SMALL[a.budget_mode]
  ? `- The seller picked a small starter budget (${SMALL[a.budget_mode]}): prefer the messages objective (fast, cheap results) unless the seller chose website orders; never engagement_then_sales. Be encouraging and teach him simply what to expect; never say it will not sell.`
  : '');
const postLine = (a) => (a.source === 'post'
  ? '- IMPORTANT: the seller wants to PROMOTE AN EXISTING POST from his page (existing_post_to_promote; the photo you see is that post). Do not write new ad copy for Facebook: the post runs as it is, with the messages objective (people message the page). Use the post text in your diagnosis.'
  : '');
const memoryLine = '- from_history: one sentence on what you used from brand_memory: how many past plans you saw and what you used from them (strategies and tones they picked, changes they asked for, feedback, real results), plus their brand notes. Past plans that never ran (draft/approved) are their style preferences, not results. Only if past_plans is "none yet" say it is the first plan and you will learn from it. Always follow brand_notes.';

export function buildStrategyPrompt(ctx) {
  return [
    `FACTS (JSON): ${JSON.stringify(baseFacts(ctx))}`,
    '',
    'Task: first diagnose the product (playbook 2b), then propose exactly 3 genuinely different ad strategies for this product, so the seller can choose and feel it is their own brand.',
    postLine(ctx.answers),
    ctx.answers.source === 'post' ? '- For an existing post every strategy uses the messages objective; make the 3 strategies differ in audience, places and approach.' : '',
    'Return JSON only:',
    diagLine,
    '- strategies: 3 items. title (2-5 words), objective (website_sales only if a Forsa website link exists; messages; engagement_then_sales), summary (one sentence: what we will do), why_for_you (one sentence: why it fits this seller now, use the numbers and brand_memory), recommended: true for exactly ONE (the best for real profit), false for the others. If the seller chose a goal other than "auto", at least two strategies must use it.',
    smallBudgetLine(ctx.answers),
    '- angles: 6 short different ad angle names (2-4 words each) that could sell this product (e.g. "Gift for her", "Price value", "Student life").',
    '- recommended_tone: the best tone for this brand: friendly, funny, premium or bold.',
    memoryLine,
    youLine(ctx.lang),
  ].join('\n');
}

export function buildPrompt(ctx) {
  const { answers, choice, previous, note, lang } = ctx;
  const touch = choice?.touch || { tone: 'friendly', angles: [], emojis: true, price_first: false };
  const chosen = choice?.strategy
    ? `The seller chose this strategy (follow it): ${JSON.stringify(choice.strategy)}.`
    : 'No strategy chosen: pick the best one with the playbook.';
  const style = `The seller's touch (follow it): tone = ${touch.tone}; ${touch.angles.length ? `use these angles for the 3 ads: ${touch.angles.join(' / ')} (fill the rest yourself)` : 'choose the 3 angles yourself'}; ${touch.emojis ? 'a few emojis are fine (max 3 per ad)' : 'NO emojis at all'}; ${touch.price_first ? 'put the price in the first line (the hook)' : 'price after the benefits'}.`;
  const task = previous
    ? `The seller wants changes to this draft plan. Seller's request: "${str(note, 300)}". Keep what they did not ask to change, follow the playbook, and return the full updated plan.\nCurrent plan: ${JSON.stringify(previous)}`
    : 'Build the ad plan now.';
  return [
    `FACTS (JSON): ${JSON.stringify(baseFacts(ctx))}`,
    '',
    chosen,
    style,
    task,
    postLine(answers),
    '',
    'Return JSON only:',
    '- objective: website_sales (only if a Forsa website link exists), messages, or engagement_then_sales — the chosen strategy\'s objective when there is one.',
    '- why: one or two simple sentences explaining the strategy.',
    '- product_insight: one sentence on who buys this product and why, based on the photo and facts.',
    memoryLine,
    '- interests: 0 to 3 Meta interest suggestions in English (only if the product is niche), else [].',
    diagLine,
    smallBudgetLine(answers),
    answers.source === 'post'
      ? '- ads: exactly 1 item that describes the existing post: angle = 2-4 words naming its angle, hook = its first line, primary_text = the post text exactly as it is (or a one-line description if it has no text), headline = "", cta = SEND_MESSAGE.\n- post_review: two or three honest sentences for the seller about this post as an ad: is the first line a hook, is the price and "cash on delivery" clear, does the photo show the product well, and ONE concrete improvement for his next post. If the post promises free delivery, warn him (Forsa delivery is paid by the customer).'
      : `- ads: exactly ${adsFor(answers.budget_mode)} ad${adsFor(answers.budget_mode) > 1 ? 's' : ''}${adsFor(answers.budget_mode) > 1 ? ' with genuinely different angles, strongest first' : ' — your single strongest angle'}. hook = the first line of primary_text. primary_text 40-90 words, includes the price, "cash on delivery" and delivery time, no free delivery, no invented offers/reviews/stock. headline under 40 characters. Language: ${answers.ad_lang === 'ar' ? 'Egyptian Arabic (masri).' : 'simple English.'}`,
    answers.source === 'post' ? '- content_ideas: []' : '- content_ideas: 2 or 3 OPTIONAL ideas in case the seller buys one piece and films it (playbook 5b); the ads themselves use the product photo. format video or photo; idea = what to show (short); how = a tiny script: the first line on screen or said, 2-3 shots, end with price + cash on delivery.',
    '- algorithm: one or two simple sentences on how you will work with Facebook\'s algorithm for this plan (broad audience, one ad set, no edits in the first 3 days, letting Meta move money to the winning ad).',
    '- budget_advice: one or two sentences about the chosen budget (budget_choice): if it is an easy start, encourage it and add gently that a bigger budget over more days (forsa_recommended_budget) usually gives better and cheaper results; otherwise say if it is enough to judge (3x break-even cost per order).',
    '- tips: 2 to 4 short practical tips (reply speed for messages, confirming orders, etc.).',
    '- warning: an honest warning if the price/profit is weak for ads (break-even cost per order under 40 EGP) or the budget is too small, else an empty string.',
    youLine(lang),
  ].join('\n');
}

const FREE = /(free\s+(delivery|shipping))|(توصيل|شحن)\s*(مجاني|مجانى|ببلاش|فري)|(الشحن|التوصيل)\s*علينا/i;

// Keep only allowed fields and lengths from the AI answer.
const cleanDiag = (d) => (d && typeof d === 'object' && str(d.verdict, 300)
  ? { who_buys: str(d.who_buys, 240), why_it_sells: str(d.why_it_sells, 240), ad_fit: FIT.includes(d.ad_fit) ? d.ad_fit : 'good', verdict: str(d.verdict, 300) } : null);

export function cleanPlan(p, hasWebsite, forcedObjective, maxAds = 3) {
  if (!p || typeof p !== 'object' || !Array.isArray(p.ads) || p.ads.length < 1) return null;
  let objective = OBJECTIVES.includes(forcedObjective) ? forcedObjective : OBJECTIVES.includes(p.objective) ? p.objective : 'messages';
  if (objective === 'website_sales' && !hasWebsite) objective = 'messages';
  const ads = p.ads.slice(0, Math.max(1, Math.min(3, maxAds))).map((a) => ({
    angle: str(a.angle, 60), hook: str(a.hook, 160), primary_text: String(a.primary_text || '').trim().slice(0, 900),
    headline: str(a.headline, 60), cta: ['SHOP_NOW', 'SEND_MESSAGE', 'LEARN_MORE', 'ORDER_NOW'].includes(a.cta) ? a.cta : (objective === 'website_sales' ? 'SHOP_NOW' : 'SEND_MESSAGE'),
  })).filter((a) => a.primary_text);
  if (!ads.length) return null;
  // Never free delivery (Forsa rule), even if the model slips.
  if (ads.some((a) => FREE.test(a.primary_text) || FREE.test(a.headline))) return null;
  return {
    objective, why: str(p.why, 400), product_insight: str(p.product_insight, 300), from_history: str(p.from_history, 300),
    interests: (Array.isArray(p.interests) ? p.interests : []).map((x) => str(x, 40)).filter(Boolean).slice(0, 3),
    ads, budget_advice: str(p.budget_advice, 400),
    tips: (Array.isArray(p.tips) ? p.tips : []).map((x) => str(x, 200)).filter(Boolean).slice(0, 4),
    warning: str(p.warning, 300),
    diagnosis: cleanDiag(p.diagnosis),
    content_ideas: (Array.isArray(p.content_ideas) ? p.content_ideas : []).map((c) => ({ format: c?.format === 'photo' ? 'photo' : 'video', idea: str(c?.idea, 160), how: str(c?.how, 400) }))
      .filter((c) => c.idea && !FREE.test(`${c.idea} ${c.how}`)).slice(0, 3),
    algorithm: str(p.algorithm, 400),
    post_review: str(p.post_review, 500),
  };
}

export function cleanStrategies(s, hasWebsite) {
  if (!s || !Array.isArray(s.strategies)) return null;
  let list = s.strategies.slice(0, 3).map((x) => {
    let objective = OBJECTIVES.includes(x.objective) ? x.objective : 'messages';
    if (objective === 'website_sales' && !hasWebsite) objective = 'messages';
    return { title: str(x.title, 60), objective, summary: str(x.summary, 300), why_for_you: str(x.why_for_you, 300), recommended: x.recommended === true };
  }).filter((x) => x.title && x.summary);
  if (!list.length) return null;
  const pick = Math.max(0, list.findIndex((x) => x.recommended)); // exactly one: the AI's first pick, else the first
  list = list.map((x, i) => ({ ...x, recommended: i === pick }));
  list.sort((a, b) => Number(b.recommended) - Number(a.recommended));
  if (list.some((x) => FREE.test(`${x.title} ${x.summary} ${x.why_for_you}`))) return null;
  const angles = (Array.isArray(s.angles) ? s.angles : []).map((x) => str(x, 40)).filter(Boolean).slice(0, 6);
  return { strategies: list, angles, recommended_tone: TONES.includes(s.recommended_tone) ? s.recommended_tone : 'friendly', from_history: str(s.from_history, 300), diagnosis: cleanDiag(s.diagnosis) };
}

export function createHandler({ url, anon, geminiKey, model = DEFAULT_MODEL, appUrl = DEFAULT_APP_URL, fetchFn = fetch }) {
  async function rest(token, path, opts = {}) {
    const res = await fetchFn(`${url}/rest/v1/${path}`, {
      method: opts.method || 'GET',
      headers: { apikey: anon, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(opts.prefer ? { Prefer: opts.prefer } : {}) },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (!res.ok) { const e = new Error(data?.message || `REST ${res.status}`); e.status = res.status; throw e; }
    return data;
  }

  async function photo(imageUrl) {
    if (!imageUrl) return null;
    try {
      const u = /^https:\/\//.test(imageUrl) ? imageUrl : new URL(imageUrl.replace(/^\//, ''), appUrl).toString();
      if (!/^https:\/\//.test(u)) return null;
      const r = await fetchFn(u);
      if (!r.ok) return null;
      const type = (r.headers.get('content-type') || 'image/jpeg').split(';')[0];
      if (!/^image\/(jpeg|png|webp)$/.test(type)) return null;
      const buf = new Uint8Array(await r.arrayBuffer());
      if (buf.length > 4 * 1024 * 1024) return null;
      let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return { inlineData: { mimeType: type, data: btoa(bin) } };
    } catch (_) { return null; }
  }

  async function gemini(m, system, parts, schema) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetchFn(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`, {
        method: 'POST', signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts }],
          generationConfig: { temperature: 0.8, maxOutputTokens: 8192, responseMimeType: 'application/json', responseSchema: schema } }),
      });
      if (!res.ok) { console.error(`gemini ${m} ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`); return null; }
      const data = await res.json();
      const text = (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
      try { return JSON.parse(text); } catch (_) { console.error(`gemini ${m} bad json`); return null; }
    } catch (e) { console.error(`gemini ${m} failed: ${e?.name || 'error'}`); return null; }
    finally { clearTimeout(timer); }
  }

  // Ask the main model, then the fallback model, until the cleaned answer is valid.
  async function ask(parts, schema, clean) {
    for (const m of [model, FALLBACK_MODEL]) { const out = clean(await gemini(m, PLAYBOOK, parts, schema)); if (out) return out; }
    return null;
  }

  return async function handle(req) {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
    if (req.method !== 'POST') return json(405, { code: 'method' });
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    if (!token || token === anon) return json(401, { code: 'auth' });
    try {
      const ur = await fetchFn(`${url}/auth/v1/user`, { headers: { apikey: anon, Authorization: `Bearer ${token}` } });
      if (!ur.ok) return json(401, { code: 'auth' });
      const user = await ur.json();
      if (!user?.id) return json(401, { code: 'auth' });
      let body = {}; try { body = await req.json(); } catch (_) { return json(400, { code: 'bad_request' }); }
      const lang = body.lang === 'ar' ? 'ar' : 'en';
      const action = ['revise', 'strategies'].includes(body.action) ? body.action : 'create';
      if (!geminiKey) return json(503, { code: 'ai_unavailable' });

      let previous = null; let planRow = null; let businessId = body.business_id; let productId = body.product_id; let rawAnswers = body.answers;
      if (action === 'revise') {
        if (!str(body.note, 300)) return json(400, { code: 'bad_request' });
        if (!uuid(body.plan_id)) return json(400, { code: 'bad_request' });
        const rows = await rest(token, `ad_plans?id=eq.${body.plan_id}&owner_id=eq.${user.id}&select=*`);
        planRow = rows?.[0];
        if (!planRow) return json(404, { code: 'not_found' });
        if (planRow.status !== 'draft') return json(409, { code: 'not_draft' });
        businessId = planRow.business_id; productId = planRow.product_id; rawAnswers = planRow.answers;
        const { math: _m, ...rest0 } = planRow.plan || {}; previous = rest0;
      }
      if (!uuid(businessId) || !uuid(productId)) return json(400, { code: 'bad_request' });
      const [biz] = await rest(token, `businesses?id=eq.${businessId}&owner_id=eq.${user.id}&select=id,name`);
      if (!biz) return json(404, { code: 'not_found' });
      const [link] = await rest(token, `business_products?business_id=eq.${businessId}&product_id=eq.${productId}&select=product_id`);
      if (!link) return json(400, { code: 'product_not_in_business' });
      const [product] = await rest(token, `products?id=eq.${productId}&select=id,name_en,name_ar,description_en,description_ar,category,image_url,wholesale_price,min_price,suggested_price,owner_id,seller_made,review_status`);
      if (!product) return json(404, { code: 'not_found' });
      const sites = await rest(token, `websites?business_id=eq.${businessId}&status=eq.approved&published=eq.true&select=slug`).catch(() => []);
      const site = sites?.[0]?.slug ? `${appUrl.replace(/\/?$/, '/')}#/s/${sites[0].slug}` : '';
      const answers = cleanAnswers(rawAnswers, !!site);
      const fromPost = answers.source === 'post';
      if (rawAnswers?.source === 'post' && !fromPost) return json(400, { code: 'bad_request' });
      const hasSite = !!site && !fromPost; // a promoted post can't carry the Forsa website tracking link
      if (!answers.price) answers.price = Number(product.suggested_price) || 0;
      if (answers.price < (Number(product.min_price) || 0)) return json(400, { code: 'price_below_min', min: Number(product.min_price) });
      const math = moneyMath(product, answers.price);
      const choice = action === 'revise' ? cleanChoice({ strategy: rawAnswers?.strategy, touch: rawAnswers?.touch }, hasSite) : cleanChoice(body.choice || {}, hasSite);
      if (fromPost && choice.strategy) choice.strategy.objective = 'messages';

      // Every AI step counts (max 20 a day); new plans and changes also use one of the 5 daily plans.
      try {
        await rest(token, 'rpc/ad_try_step', { method: 'POST', body: {} });
        if (action !== 'strategies') await rest(token, 'rpc/ad_try', { method: 'POST', body: {} });
      } catch (_) { return json(429, { code: 'limit' }); }

      const cat = encodeURIComponent(product.category || 'Other');
      const [lessons, notesRow, past] = await Promise.all([
        rest(token, `ad_lessons?active=eq.true&or=(category.eq.All,category.eq.${cat})&select=category,lesson,evidence&order=evidence.desc&limit=12`).catch(() => []),
        rest(token, `brand_memory?business_id=eq.${businessId}&select=notes`).catch(() => []),
        rest(token, `ad_plans?business_id=eq.${businessId}&owner_id=eq.${user.id}${planRow ? `&id=neq.${planRow.id}` : ''}&select=created_at,status,answers,plan,change_notes,feedback,feedback_note,results&order=created_at.desc&limit=8`).catch(() => []),
      ]);
      const memory = memoryFacts(notesRow?.[0]?.notes, past);
      const img = await photo(fromPost && answers.post.picture ? answers.post.picture : product.image_url);
      const ctx = { product, business: biz, answers, math, link: site, lessons: lessons || [], memory, lang, previous, note: body.note, choice };

      if (action === 'strategies') {
        const prompt = buildStrategyPrompt(ctx);
        const out = await ask(img ? [img, { text: prompt }] : [{ text: prompt }], STRATEGY_SCHEMA, (r) => cleanStrategies(r, hasSite));
        if (!out) return json(503, { code: 'ai_unavailable' });
        if (fromPost) out.strategies.forEach((x) => { x.objective = 'messages'; });
        return json(200, { ...out, math, answers });
      }

      const prompt = buildPrompt(ctx);
      const plan = await ask(img ? [img, { text: prompt }] : [{ text: prompt }], PLAN_SCHEMA, (r) => cleanPlan(r, hasSite, fromPost ? 'messages' : choice.strategy?.objective, fromPost ? 1 : adsFor(answers.budget_mode)));
      if (!plan) return json(503, { code: 'ai_unavailable' });
      if (fromPost) {
        // The post runs exactly as it is on the page: keep the AI's angle name, show the real post text.
        plan.ads = [{ angle: plan.ads[0]?.angle || 'Your post', hook: '', primary_text: answers.post.message, headline: '', cta: 'SEND_MESSAGE' }];
        plan.content_ideas = [];
      }
      const { age_min, age_max } = AGE_RANGE(answers.ages);
      const full = { ...plan, math, link: hasSite ? site : '', audience: { all_egypt: answers.all_egypt, governorates: answers.governorates, age_min, age_max, gender: answers.gender, interests: plan.interests },
        budget: { daily: answers.daily, days: answers.days, total: answers.daily * answers.days, mode: answers.budget_mode, recommended: recommendBudget(math) },
        ...(fromPost ? { source: 'post', post: answers.post } : { source: 'new' }), image_url: fromPost && answers.post.picture ? answers.post.picture : product.image_url, product_name: product.name_en, category: product.category || 'Other', business_name: biz.name, used_photo: !!img,
        strategy: choice.strategy, touch: choice.touch };

      let saved;
      if (action === 'revise') {
        [saved] = await rest(token, `ad_plans?id=eq.${planRow.id}`, { method: 'PATCH', prefer: 'return=representation',
          body: { plan: full, revisions: (planRow.revisions || 0) + 1, change_notes: [...(planRow.change_notes || []), str(body.note, 300)].slice(-30) } });
      } else {
        [saved] = await rest(token, 'ad_plans', { method: 'POST', prefer: 'return=representation',
          body: { owner_id: user.id, business_id: businessId, product_id: productId, answers: { ...answers, strategy: choice.strategy, touch: choice.touch }, plan: full } });
      }
      return json(200, { plan: saved });
    } catch (e) {
      console.error(`ad-agent error: ${e?.status || ''} ${String(e?.message || e).slice(0, 160)}`);
      return json(503, { code: 'ai_unavailable' });
    }
  };
}

if (typeof Deno !== 'undefined') {
  Deno.serve(createHandler({
    url: Deno.env.get('SUPABASE_URL'),
    anon: Deno.env.get('SUPABASE_ANON_KEY'),
    geminiKey: Deno.env.get('GEMINI_API_KEY'),
    model: Deno.env.get('AD_MODEL') || DEFAULT_MODEL,
    appUrl: Deno.env.get('APP_URL') || DEFAULT_APP_URL,
  }));
}
