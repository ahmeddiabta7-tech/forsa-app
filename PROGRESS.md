# Progress

> Pending change requests from Advisor mode: see `REQUESTS.md`.

## Version 2.5 — Dec 2026 (the AI advisor becomes a personal mentor that teaches itself)
- **My mentor** (My Business → black card, `#/mentor/<business>`): the seller's stage (6 stages from choosing a product to a
  real brand), what the mentor noticed in the numbers and price decisions, up to 3 steps a week (Done / Skip + why), past
  decisions and the orders that came after them, and what it knows about the seller (5 quick questions, goal, memory he can delete).
- **Product study** (`#/mentor/<business>/<product>`): for ANY product the seller added: verdict, buyer, price against live
  Egyptian prices (Google Search, with sources), best places to sell, ready messages, objections, first steps, risks, growth.
  Nothing is written for the demo catalogue. Products Forsa ships never get bazaars, shops or Amazon/Noon/Jumia (they need stock).
- **Chat** now knows the product studies, steps, goal, memory, seasons, lessons and shared experience. 👍 / 👎 + note on every answer.
- **Self-learning**: (1) `mentor_experience()` counts the real results of all sellers (steps that brought orders, prices,
  returns, governorates…), only rows with 3+ sellers; (2) experiences sellers tell in chat are saved without names
  (`mentor_insights`); (3) every night the AI writes / improves lessons (`mentor_lessons`) and uses them with everyone.
  Proof is counted by the database, not by the AI: 5+ sellers and 15+ results = in use; less = "testing" (a careful hint).
  Lessons sellers dislike (3+ people) or nobody confirms in 90 days switch off. Team lessons are never overwritten.
- **Admin → AI mentor**: results, training diary, "Train now", lessons (approve / edit / off), 👎 answers, "Copy weekly report".
- **Weekly training with Claude**: read the report → research the gaps and 👎 answers → edit
  `supabase/functions/advisor/playbook.md` and `src/lib/mentor-core.js` (seasons) → `node supabase/functions/advisor/make.mjs`
  → `node tests/mentor.test.mjs` → deploy the `advisor` function; quick lessons go straight into Admin → AI mentor.
- Limits: 5 chat answers a day (unchanged) + 8 studies/plans a day (`mentor_daily_limit()`). Free Gemini models: chat
  flash-lite, study/plan/training flash, live research `gemini-2.5-flash-lite` (the only free one with Google Search).
- Database: `supabase/v1_26.sql`, then (after deploying the function) `supabase/mentor_training.sql` once for the nightly job.
- Privacy page updated. Fix: the loading screen showed "asroF" in Arabic.
- Tested: 13 rule/function tests (`tests/mentor.test.mjs`), database permissions and learning on a local copy of the full
  schema (twice), demo mode EN + AR at 390px + 360px (mentor, study, chat, admin, all main screens).

## Version 2.4 — Dec 2026 (delete my website)
- Website builder: new **Delete my website** section at the bottom. A sheet explains what happens and asks to confirm
  ("Yes, delete my website" / "No, keep it"). Deleting: the website goes offline right away, its link name is freed
  (anyone can take it), and design, words, products, logo/cover links and social links are cleared. The approval
  stays, so the seller can build a new website right away (Ahmed's choice: no new request). Orders are not touched.
- Database: `supabase/v1_25.sql` — `reset_website(business)`: owner only, approved websites only; not callable by
  visitors. Tested on the local copy of the full schema (twice; other users and visitors are blocked).
- Tested in demo mode: EN + AR, 390px + 360px — open/close the sheet, "No, keep it" changes nothing, delete, old link
  shows "not available", orders unchanged, builder starts fresh; full app regression + templates; texts 976 = 976.

## Version 2.3 — Dec 2026 (ready website templates + editable words)
- Website builder (My Business → My website): new **Ready templates** card on top with 4 ready store layouts —
  **Classic** (photo banner + headline, 3 trust points), **Minimal** (black & white, centred), **Elegant** (cream,
  serif, "Our story"), **Bold** (top bar, one featured product with "Order now", then the rest). Every product has an
  **Order** button; tapping it opens the same order form as before (cash on delivery, same rules and limits).
  Each layout has a top menu (Shop / About / Contact jump to the sections), banner, products, About and a footer.
- The existing builder is unchanged: "Design my own instead" goes back to the 6 styles + all options. While a ready
  template is chosen, colour, logo, cover photo, brand name, About text, social links, products, prices, item names/
  photos and the Featured / About / Social switches still apply.
- **Words on your website**: with a ready template the seller can change every text — main title, line next to it,
  main button, top bar (Bold), section titles, the 3 points, About title, footer line. Empty = default wording
  (shown as the placeholder). Seller text follows its own writing direction (English text on the Arabic page).
- Fix (was already there before today): the hidden anti-spam box ("Website") on the store order form was visible;
  if a customer typed in it (or the phone autofilled it) the order was refused. It is hidden again.
- Database: `supabase/v1_24.sql` — new `websites.texts` (jsonb), `clean_website_texts` (known keys, plain text,
  trimmed, length limits; not callable by users), `clean_website_style` also keeps `ready`, `save_website` saves
  texts, `public_store` returns texts. Tested on a fresh local copy of the full schema (runs twice without errors).
- Tested in demo mode: EN + AR, 390px + 360px — pick each template, save, open the public site, change texts,
  place an order from every template; full app regression (all screens, order flow, admin, agency); texts 965 = 965.

## Version 2.2 — Dec 2026 (back to the v1.23 design, keeping 3 things)
- On Ahmed's request the app is back to exactly how it was in v1.23 (Ivory Editorial: Inter font, original tab bar,
  Home, products, product page, My Business). The 2.0 / 2.1 redesigns are undone (fonts, floating/new tab bar, quick
  actions, product strip, profit line, photo cards, My Business dashboard and ads section).
- Kept from today: (1) Home top-left: the black "Forsa" tile + "Hello, name" (+ business name); the "Ready for your next
  sale?" title stays as before. (2) My Business: two boxes under the business card — Sales and Net profit for the last
  30 days (tap → analytics). (3) The community Dashboard tab (unchanged from v1.22).
- Audit: full demo test in English + Arabic at 390px + 360px (sign-up, log-in, every seller screen, placing an order,
  all sheets, every admin tab, partner-agency view, public store); no errors, no horizontal scroll; texts 927 = 927.

## Version 2.1 — Dec 2026 (Money-app look + My Business dashboard, Ahmed's feedback on 2.0)
- Font: **Manrope** (plain, like the "Money app" design) for English; IBM Plex Sans Arabic unchanged. Same colours.
- Tab bar is back at the bottom edge (no floating bar): ivory bar, active tab in black with a short line under it.
- Home: Money-app header (Forsa tile + "Hello, name" + business name); balance card now shows "+EGP x this week" and a
  small profit line for the week; quick actions: **My Business** (main), Products, Earnings, Services ("+ New order"
  removed from Home — it stays on Orders and on product pages). "Products to start with" removed.
- **My Business** is now a business dashboard: logo + name, "Open page" (or "Add page link") and "Run an ad" buttons,
  Sales and Net profit for the last 30 days (tap → analytics), products as a photo row (Remove kept), and a new
  **My ads** section: each AI ad of this business with status and real results from Facebook — views, clicks,
  messages, orders and money spent (tap → the ad's page). Everything below (own products, analytics, AI advisor,
  website, tips) is unchanged. `myAdPlans()` now also reads `results` (the seller's own rows only, existing rules).
- Tested in demo mode: English + Arabic, 390px + 360px: sign-up, log-in, every seller screen, placing an order,
  all sheets, every admin tab, partner-agency view, public store page; no errors, no horizontal scroll; texts 939 = 939.

## Version 2.0 — Dec 2026 (new "Coach" look, no feature changes) — fonts, tab bar and Home replaced in 2.1
- New look chosen by Ahmed from 3 design directions. **Same Forsa colours** (ivory, black, green/amber/red); every
  feature, rule, screen and flow is unchanged.
- Type: Space Grotesk for titles and numbers, DM Sans for text (IBM Plex Sans Arabic unchanged for Arabic).
- Softer, rounder cards and buttons; pill-shaped chips, search and switches; photo-first product cards (no box).
- Tab bar is now a floating black pill above the bottom edge (same 6 tabs, active tab in ivory).
- Home: "Forsa" wordmark tile, two-tone greeting, 4 quick-step circles (New order, Products, My Business, Services —
  shortcuts to existing screens), and a "Products to start with" strip (opens the product page). Everything else stays.
- Product page: content sits on a rounded sheet over the photo, round info chips, green "you earn" box, new slider look.
- Splash: wordmark in a black rounded tile. All styling is one block at the end of `src/styles.css` ("v2.0 · Coach").
- Tested in demo mode: English + Arabic, 390px + 360px, 12 screens each, no errors, no horizontal scroll.

## Version 1.19 — Nov 2026 (AI media buyer: Facebook publishing ready, switched off until Meta day)
- **Facebook connection** (Services → Media buying → AI ads): "Connect Facebook" opens Facebook's own login (no password
  to Forsa) → the seller picks the page + ad account (EGP only) for each business → "Disconnect" any time (pauses running
  ads, removes Forsa's access on Facebook, deletes the token). The access token is stored **encrypted** (key from the
  Meta app secret, only the `meta-ads` Edge Function has it); nobody can read the token column.
- **Automatic publishing**: after approval, "Publish my ad now" creates the campaign + audience (governorates, age,
  gender, interests) + the 3 ads on the seller's page from his ad account; everything is created paused and switched on
  only at the end; the **total budget is a hard lifetime limit** with the end date; if Facebook refuses anything, the
  half-made campaign is deleted and the seller sees Facebook's reason. Website ads use a tracked link (?fad=<plan>) so
  every website order is credited to the ad (orders.ad_plan_id, place_store_order_ad).
- **Live results + AI decisions**: spent vs limit, messages, orders from the ad, cost per order vs break-even, each ad's
  status; the AI pauses weak ads (never the last one that ran), stops everything after 3× break-even with no results,
  recommends +20% budget when cost per order ≤ 70% of break-even (the seller approves), and finishes at the end date.
  "Update results now", "Stop ad". Results go into the brand memory; finished ads add **suggested lessons** (switched off)
  for the admin.
- **Daily AI review**: `supabase/meta_day.sql` schedules it every day 10:00 Cairo (pg_cron + pg_net, secret kept only in
  the database). Admin → AI ads: Facebook connections, results per plan, "Run the AI review now".
- Switched on by `META_APP_ID` in `src/config.js` + Supabase secrets `META_APP_ID`, `META_APP_SECRET` (+ optional
  `META_LOGIN_CONFIG_ID`, `META_GRAPH_VERSION`). Steps: **META_DAY.md**.
- Database: `supabase/v1_19.sql`. Edge Function: `meta-ads` (Verify JWT OFF). Tested against a fake Facebook (32 checks).

## Version 1.18 — Nov 2026 (strategy options, the seller's touch, brand memory)
- After the questions the AI proposes **3 strategies** (one "Recommended for you", with reasons from the seller's numbers
  and history); the seller picks one and his **touch**: tone (friendly / funny / premium / bold), up to 3 ad angles, emojis,
  price in the first line. The AI writes the 3 ads in that strategy and style.
- **Brand memory per business**: the seller's own brand notes + what the AI remembers (past plans, strategies, tones,
  changes he asked for, 👍/👎 notes, real results). The AI reads it before every strategy/plan and says what it used.
- Every AI step counts as an attempt (max 20 a day; plans + changes still 5). Database: `supabase/v1_18.sql`.

## Version 1.17 — Nov 2026 (AI media buyer, pilot step 1)
- Services → Media buying → "Request" now starts the **AI media buyer** (a "Prefer a human specialist?" link keeps the
  partner-agency request). 6 quick questions (product + selling price, goal, governorates, age/gender, offer/notes/ad
  language, budget per day + days) → the `ad-agent` Edge Function (Gemini Flash, falls back to Flash-Lite) looks at the
  product photo, computes the money math itself (profit per piece after the Forsa fee, break-even cost per order with
  25% COD refusals, target cost), reads the Forsa team's lessons and the playbook, and writes the strategy, audience,
  budget advice, tips, an honest warning and **3 ads in Egyptian Arabic** (or English) with a Facebook-style preview.
  The seller asks for changes or approves; approved plans are locked and show 7 steps to publish in Meta Ads Manager
  until one-tap publishing (Meta connection) is built. Free during the pilot; the seller pays Meta with his own card.
- Safety: never free delivery (also rejected in code), no invented offers; 5 AI ad plans a day per seller (new + changes,
  admin unlimited); plans private to the seller; approved plans can't be changed.
- Admin → "AI ads": every plan with seller feedback (👍/👎 + note), and **AI lessons** (R&D memory the AI reads before every
  plan; add/turn off without code). Playbook: `supabase/functions/ad-agent/playbook.md` (run `make.mjs` after editing).
- Public pages (no login, needed by Meta): `#/privacy`, `#/terms`, `#/data-deletion` (English + Arabic), linked from the
  welcome and account pages. Contact email: `CONTACT_EMAIL` in `src/config.js` (to be confirmed by Ahmed).
- Database: `supabase/v1_17.sql` (ad_plans, ad_lessons, ai_usage.ads, ad_try / ad_quota_left).
- Next (step 2, with Ahmed): Forsa Meta developer app + testers → "Connect Facebook", automatic publishing, daily review.

## Version 1.16 — Nov 2026 (full audit + one fix)
- Full audit: build, English/Arabic texts (677 = 677, none missing), no secrets in the code (public anon key only), no
  debug leftovers, user links checked; fresh database install runs twice without errors; every table has row-level
  security; every security-definer function has a fixed search_path; attack tests as a normal seller all blocked
  (other sellers' data, making himself admin, payouts, prices, fees, delivered status, admin functions); live database:
  logged-out visitors are refused on every table; live app: all pages and admin tabs open without errors.
- Fix: AI advisor now counts attempts before asking Google (max 2x the daily limit, admin unlimited), so many requests
  at the same moment can't use up Forsa's shared free Google allowance. Answers are still charged only when they work.
- Database: `supabase/v1_16.sql`; edge function `advisor` updated.

## Version 1.15 — Nov 2026 (product-owner access, by Forsa only)
- "Add my own product" and "Connect existing website" are no longer open to everyone. They are for customers Forsa
  made a factory deal with ("product owners").
- Admin → Sellers → find the user → "Give product-owner access". His NEXT new business gets both features and the
  access is used up; businesses he creates after that are normal unless the admin gives access again. "Cancel" takes
  back an unused access. The card shows his product-owner business(es). The admin account follows the same rule.
- Businesses that already had own products or a connected store kept the features.
- Enforced in the database: users can't give themselves the access or switch a business's mark; own products and
  store connections are refused on normal businesses.
- Admin → Sellers has a search box (name, phone or email).
- Database: `supabase/v1_15.sql`.

## Version 1.14 — Nov 2026 (seller's own products + own name & photo on the website)
- **Add my own product:** in My Business → "My own products" → "+ Add my own product". The seller uploads his own
  photo, name, description, type, his cost per piece and selling price, and sees what Forsa pays him per piece
  (profit − 10% Forsa fee + his cost back). Forsa approves each one (Admin → Products → Sellers' own products:
  approve, reject with a reason, stop selling) and records how many pieces the seller has sent to Forsa.
  Changing the name, photo, description or cost sends it back for approval; a price-only change does not.
- **Orders:** approved own products appear in "+ New order" and on the seller's website. Each order reserves pieces
  from the stock at Forsa (blocked with a clear message if not enough); cancelled/returned orders put pieces back.
  Forsa keeps 10% of the profit; the seller is paid profit − fee + his cost (cost back is shown on orders and earnings).
  Own products are never on hold under the 3-pieces rule.
- **Website:** the seller can add Forsa products and his own products, and give any product his own name and photo on
  his website ("Use my own name & photo"). Out-of-stock own products show "Sold out" and can't be ordered.
- Connect existing website text: removed "Forsa ships and collects the cash".
- Database: `supabase/v1_14.sql` (pending/approved review, stock reservation trigger, website item name/photo).
- Tests: database tests (validation, privacy of pending products, approval, stock, fee, cancel restores stock, website
  overrides), phone flows on 4 phones in English and Arabic (68 checks), plus the earlier regression suites.

## Version 1.13 — Nov 2026 (website design freedom + connect Shopify)
- **Website design:** 6 templates (Classic, Bold, Minimal, Elegant, Playful, Dark) as starting points, then the seller
  mixes options so websites don't look the same: any colour (8 ready + colour picker), font (Modern, Elegant, Soft,
  Strong), page background (White, Cream, Light colour, Dark), corners (Rounded, Very round, Sharp), top of page (logo
  on the side, centred, colour band), products layout (2 / 3 per row, list, big photos), cover photo (above the title,
  title on the photo, hide) and which sections to show. Light colours keep prices readable automatically.
- **Connect existing website (Shopify):** in My Business → My website → "Connect existing website". Anyone can ask;
  Forsa approves in Admin → Websites → Connected stores (approve / reject / pause with reason). Then a 5-step guide:
  Forsa code (FS-XXXXXX) as the SKU on each Shopify product, Cash on Delivery + Forsa shipping prices, create the
  "Order creation" webhook with the seller's private Forsa link, paste Shopify's signing key, test order.
  New Shopify orders arrive as pending, marked "From Shopify". Orders Forsa can't match (unknown code, price below the
  minimum, bad phone, unknown governorate, missing address, paid online) wait in "Needs review" at the top of Orders,
  where the seller fixes them or ignores them.
  Security: the Edge Function `store-webhook` (Verify JWT off) only relays the raw order; the database checks the
  connection token and Shopify's HMAC-SHA256 signature with the seller's signing key (stored where nobody can read it).
- Database: `supabase/v1_13.sql`. Edge Function: `supabase/functions/store-webhook/index.ts`.
- Tests: database tests (signature, token, duplicates, review cases, governorate names, privacy, anon access),
  relay unit tests, phone flows on iPhone SE, iPhone 14 Pro Max, Galaxy S8, Galaxy S5 in English and Arabic,
  website flow tests (132 checks) and the regression sweep (180 screen checks) — all passing.

## Version 1.12.2 — Nov 2026 (AI advisor: photos for dropshipping)
- The AI advisor no longer tells ready-product (dropshipping) sellers to take their own photos or videos — they usually
  don't have the product in hand. It suggests the Forsa product photos, AI-made photos/videos, content that needs no
  product, and (optional) buying one piece to film. Own-brand sellers can still use their own photos. It never offers
  free delivery (the customer always pays shipping). Gemini errors are now logged (status only); Gemini gets 30 s (was 20 s) and a slow answer is not retried. (Edge function only.)

## Version 1.12.1 — Nov 2026 (cleaner business page)
- My Business: removed the Messages box (Messages is already at the top, next to the account icon).
- The "My website" box moved down: after the AI advisor and just before Smart tips.
- Admin accounts (Ahmed) can request a website without the 20 delivered orders, to test the feature
  (`supabase/v1_12.sql`). Every other seller still needs 20.

## Version 1.12 — Nov 2026 (New order button + seller websites)
- **Orders tab:** "+ New order" at the top. Choose the business (if more than one) → choose one of the products added to
  THAT business (never the whole catalog) → the usual 2-step order form → the order opens with its tracker.
  Empty business: "Add a product to this business first". Empty Orders/Home: "No orders yet. Add your first order."
- **Seller websites** (one branded website per business, made from a template; nothing is published to GitHub per seller —
  each website is one row in the database shown by one shared store page):
  - Unlocks after **20 delivered orders** (orders to the seller's own number don't count). Admin can change the number
    in Admin → Websites. The seller taps "Request my website"; Forsa accepts / rejects (with reason) / pauses (with reason).
  - Builder (My Business → My website): template (Classic, Bold, Minimal) with live preview, brand name, link name,
    logo, cover photo, colour (8), About us, Instagram / TikTok / Facebook, which products to show + price (never below
    the minimum) + order + up to 3 featured. Save, Save & publish, Unpublish. Share card: copy link, WhatsApp, open.
  - Public store page `#/s/<link name>` (no login): brand, cover, about, social links, featured + all products, product
    sheet, order form (name, phone, governorate with shipping fee, address, product details, quantity), "Cash on
    delivery all over Egypt", EN/AR, "Powered by Forsa". No factory names or wholesale prices.
  - Orders from the website arrive as "pending" with "From your website". The price always comes from the database.
    Limits: 3 orders per phone per store per day, 30 per store per hour, hidden bot field. The 3-pieces rule applies as usual.
- Database: `supabase/v1_11.sql` (app_settings, websites, orders.source, request/save/publish/admin functions,
  public_store, place_store_order).
- Tests: database tests (approval, limits, prices, privacy, anon access), flow tests on iPhone SE, iPhone 14 Pro Max,
  Galaxy S8, Galaxy S5 (124 checks), regression sweep (180 screen checks), English + Arabic — all passing.

## Version 1.11 — Nov 2026 (smarter AI advisor)
- The advisor now checks the seller's account with every answer and points out problems with the fix: orders waiting
  for confirmation over 2 days, shipped over 7 days, many returns or cancellations, a product with many returns,
  profit locked (how many pieces are still needed), unlock period ending soon, missing payout details, no new orders.
  It also celebrates real wins (delivered orders, best product, money received, progress toward 3 pieces).
- It knows the full Forsa idea (ready products, own brand, fees, order steps, the 3-pieces rule) and is warm and motivating.
  When asked about the 3 orders rule, its first point says the profit is locked until 3 pieces are delivered, then opens for 30 days.
- Admin accounts (Forsa team) have unlimited AI answers for testing ("Unlimited (Forsa team)"). Sellers keep 5 a day.
- Plans: the advisor can write a simple business plan or a 1-week organic content plan (no paid ads), with two quick
  buttons in the advisor box and conversation.
- Database: `supabase/v1_10.sql`. "All" in the advisor conversation shows the whole history with business names.
- Tests: advisor unit tests (account check, privacy, handler), database tests (admin unlimited, seller limit 5),
  phone sweep on iPhone SE, iPhone 14 Pro Max, Galaxy S8, Galaxy S5 in English and Arabic (180 checks, 0 issues).

## Version 1.10 — Oct 2026 (Forsa AI advisor)
- **Forsa AI advisor** (free, Google Gemini Flash-Lite through the Supabase Edge Function `advisor`):
  - A box inside each business, under "Order status" and before "Smart tips": "Get advice for this business" gives a short
    report built on that business's own numbers; the seller can also type a question. Shows "x of 5 left today".
  - A pinned "Forsa AI advisor" conversation at the top of Messages, with the full history per business and quick questions.
  - Limit: 5 answers a day per seller (Cairo day), counted in the database (`ai_daily_limit()` in v1_9.sql — change the number there).
  - If the AI is slow (over ~20 s), down, or the key is missing, the seller sees: "The Forsa AI advisor isn't available
    right now because of a server problem. Please try again in a few minutes." A failed answer does not use the quota.
  - Privacy: only anonymous numbers are sent (no customer names, phones or addresses).
- Database: `supabase/v1_9.sql` (ai_messages, ai_usage, quota functions).
- Tests: 24 edge-function unit tests, database tests (limit, privacy between sellers), phone tests on iPhone SE,
  iPhone 14 Pro Max, Galaxy S8 in English and Arabic, plus the full regression sweep.

## Version 1.9.1 — Oct 2026 (quality check)
- Full check: code (unused code and old EGP 100 texts removed), database security audit (every table has row-level
  security, all security-definer functions set search_path, internal functions not callable), all database files re-run cleanly.
- Phones: form fields are 16px so iPhones don't zoom in; -webkit- prefix for the blurred bars (older iPhones);
  overlay/sheet sizes work on older iPhones; square product photos on phones without aspect-ratio support; no text
  inflation in landscape; no grey tap flash. Tested on iPhone SE (320 px), iPhone 14 Pro Max, Galaxy S8 and Galaxy S5
  profiles in English and Arabic: 340 screen checks, no issues.
- Offline cache keeps only the newest version of each file (it no longer grows with every update).

## Version 1.9 — Oct 2026
- Welcome screen and intro tell what Forsa is, not the rules: tagline "with or without capital"; a "Why Forsa" card
  (no stock, your own brand, your whole business in one app, grow with partners); intro slide 3 = build your own brand.
- The profit rule is explained simply inside the app: under the balance on Home (while locked), in the business
  creation form ("How your profit works"), the How it works sheet and the Plan page:
  "We hold your profit until your first 3 pieces are delivered. Then your account is unlocked for a month…"
- No database change.

## Version 1.8 — Oct 2026
- **New order form in 2 short steps:** 1) Customer: name, phone, governorate (shows the shipping price), address,
  product details (size, color or anything the customer chose — optional), notes. 2) Review: customer recap with Edit,
  price per piece and quantity (editable, never below the minimum), products + shipping = what the customer pays on
  delivery, profit before fee, Forsa fee, "You keep", and the locked-profit note.
- **Shipping price per governorate** (Admin → Shipping): the customer pays it on top; every governorate starts at
  EGP 70 — set the real prices. A governorate switched off can't receive orders. Stored on each order (`shipping_fee`).
- After placing, the seller lands on the new order with a **step tracker**: Placed → Confirmed → Shipped → Delivered
  (returned / cancelled shown as a note). Order details and Admin show product details, shipping and the total to collect.
- Database update: `supabase/v1_8.sql`.

## Version 1.7 — Oct 2026
- **3-pieces rule now holds the profit, not the orders.** Every order goes to Forsa right away (no more "On hold").
  While a seller is locked, the profit of ready-product orders delivered in that time stays locked. When 3 pieces are
  delivered, all locked profit is released and the seller is unlocked for 30 days (profit paid normally). After 30 days:
  locked again, count from 0. Locked profit never expires. Orders to the seller's own phone number (or payout wallet)
  don't count toward 3, but their profit is released with the rest. Own custom products are never locked.
  Enforced in the database (`prepare_order`, `guard_order_update`, `check_unlock`, `release_profit`); old on-hold orders moved to pending.
- **EGP 100 option removed** (Plan page is now rules only; Admin → Payments tab removed; sellers can't submit payments).
- **R4 Payout details** in My Account (InstaPay / Vodafone Cash / bank). Only the seller and admin see them; shown in
  Admin → Sellers and in the payout form. The seller's phone can only be changed by the Forsa team once saved.
- **R5 Market price** on products. Admin sets the minimum price; if empty → 90% of market price; suggested = market price.
- **R6 Forsa fee: 10% of the seller's profit** on ready-product orders, stored on each order (`fee_pct`) and shown on the
  product page, order details, Earnings, Analytics and Admin. Balances use profit after the fee. Setting: `PLAN.feePct`
  in `src/config.js` + `public.forsa_fee_pct()` in the database (change both).
- **R7 Forsa % per Make-your-own deal:** admin enters factory price/piece + Forsa % (no default); seller sees only the
  total. Split stored in admin-only table `custom_request_costs`.
- Phone fields accept Arabic digits (٠١٠…).
- Database update: `supabase/v1_7.sql`.

## Version 1.6 — Oct 2026
- The unlock rule counts pieces (order quantity), not orders: one order of 3 pieces releases everything. `supabase/v1_6.sql`.

## Version 1.5 — built (Oct 2026)
- New "3 orders" rule (replaces the monthly delivered rule), ready products only:
  a seller starts locked → new ready-product orders are saved "On hold". At 3 orders on hold, all are released and the
  seller is unlocked for 30 days (every order moves right away). After 30 days: locked again, count starts from 0.
  EGP 100 (approved payment) releases held orders and unlocks 30 days per month paid. Own custom products are never on hold.
  Enforced by the database (prepare_order / check_hold / apply_subscription; profiles.unlocked_until).
- Custom products: the seller chooses delivery — Forsa stores & ships each order, or the whole batch to the seller's address
  (changeable until the final payment). For "to the seller", admin confirms payment → "Batch sent to seller"
  (production cost recorded, no product added in the app).
- Database update: `supabase/v1_5.sql`.

## Version 1.4 — built (Oct 2026)
- Products tab: "Ready products" (dropshipping) | "Make your own" (Forsa partner manufacturers, shown by code only).
- Custom product flow: seller picks a manufacturer, describes the product (type, choices, quantity ≥ minimum) for one of
  their businesses → Forsa sends a quote → seller accepts and pays a deposit (reference) → sample → production →
  seller pays the rest → admin "Go live" creates a private product (only that seller sees/sells it), adds it to the
  business with stock = quantity, and records the batch price once as a "Production" cost. Per-order cost = Forsa fee.
  Sellers can only accept, add payment references or cancel early (database-enforced).
- Messages inbox (chat icon at the top, red dot for unread): every service and factory conversation, filter per business;
  each business page also shows its latest conversations.
- Admin → Manufacturing: manufacturers (add/edit/hide) and requests (quote, confirm deposit, sample, production, final payment, go live).
- Database update: `supabase/v1_4.sql` (includes 3 example manufacturers).

## Version 1.3 — built (Oct 2026)
- My Business tab: a seller creates up to 5 businesses (name, logo, page link, category, city, description).
  Products are added to a business ("Add to my business"); sellers can only order products in one of their businesses
  (enforced in the database). Each business has its own product list and analytics; orders and costs belong to a business.
- Services chat: each request is a conversation (seller ↔ partner agency ↔ Forsa team). New messages every 5s on the chat,
  unread dot on the Services tab (checked every 30s). Phone numbers, emails and WhatsApp/Telegram links are hidden
  automatically by the database (admin messages are not changed).
- Partner agencies: an agency signs up normally; Admin → Partners turns the account into a partner for a service.
  Admin → Services assigns a request to an agency. Agencies see only their assigned requests, the business name/page,
  never the seller's phone or email. They can change the request status and chat.
- Bottom bar: Home · Products · Orders · Business · Services · Ideas.
- Database update: `supabase/v1_3.sql`.

## Version 1.2 — built (Oct 2026)
- Monthly rule: months are 30-day blocks from signup. Deliver 3 orders in a month → next month free.
  Fewer than 3 → account pauses until an EGP 100 payment is approved (unlocks 30 days). First month is open.
  Enforced in the database (`can_sell`) and mirrored in the app (`planState` in `src/core.jsx`). Only delivered orders count (`orders.delivered_at`).
- "How it works" explanation on Home, Plan page, Welcome and intro.
- Seller costs in Analytics (ads, marketing, packaging, delivery, other): add / edit / delete; net profit everywhere.
  Admin → Services can add what a seller paid for a service as a cost (shows "Added by Forsa", seller can't edit it).
- Bottom bar: Home · Products · Orders · Analytics · Services · Ideas. Account (profile, plan, earnings, admin) is the person icon at the top.
- Database update: `supabase/v1_2.sql`.

## Version 1.1 — built (Oct 2026)
- Design: "Ivory Editorial" — warm white pages, black type (Inter / IBM Plex Sans Arabic), black cards for key numbers.
- Opening animation on every launch ("Forsa" + فرصة, ~1.5s, fades into the app).
- 3 intro slides for first-time visitors (Skip / Next, shown once).
- New Home: greeting, balance card with Month 1 tracker, This week / Month / All time, profit mini-chart, orders card with a smart tip.
- Clear EN | ع switch at the top of every main screen.
- Ideas is its own tab, with an explanation, 5 tips, and guided fields (customer, money, needs).
- Analytics: profit chart, revenue vs costs, units sold, best sellers, return rate, order status, free smart tips.
  Tips come from rules in `src/lib/advisor.js`; `getAdvice()` is the single place to plug in an AI advisor later
  (it would receive only `buildSummary()` — anonymous numbers).
- Services: marketing agency and media buying, with Request form; requests appear in Admin → Services (new / contacted / done).
  Add a service: add its key to `SERVICES` in `src/lib/i18n.js` plus `svc_<key>` and `svc_<key>_d` text.
- Admin: delete products (with confirmation). Products with orders can only be hidden.
- Database update: `supabase/v1_1.sql` (also appended to `schema.sql`).

## Version 1 — built
- Welcome, sign up, log in, forgot password (English / Arabic, right-to-left).
- Seller: product catalog with photos and profit calculator, copy-ready social post, create order (cash on delivery), my orders with status and cancel, earnings and payouts, plan & subscription payments (InstaPay / Vodafone Cash reference), profile.
- Admin: orders (change status), products (add/edit, photo upload, hide), subscription payments (approve/reject), sellers (balances, record payouts), ideas.
- Database security: sellers only see their own data; prices below the minimum are rejected; sellers cannot change their own plan or role.

## Next
- Real InstaPay / Vodafone Cash receiving details in `src/config.js`.
- Proper email service before inviting many sellers (free tier sends ~2–3 emails/hour).
- New-order notifications; courier integration.
- AI advisor (Gemini free tier through a Supabase Edge Function, daily limit per seller).
- App Store / Google Play wrapping.

## Meta day (3 Dec 2026) — Facebook publishing switched ON
- Meta app "Forsa" App ID 4311079269028144 (development mode). Basic settings: privacy/terms/data-deletion URLs, category saved.
- Facebook Login for Business: redirect URI `https://zkmbifplbpvwlvzbpnqc.supabase.co/functions/v1/meta-ads/callback` saved (Meta validator: valid). Client + Web OAuth on, HTTPS enforced, strict mode.
- Login configuration "Forsa AI ads" (user access token), ID 927682303672479: ads_management, ads_read, business_management, pages_read_engagement, pages_show_list. (`pages_manage_ads` is not offered for this app type; to be confirmed by the live test.)
- Supabase secrets set: META_APP_ID, META_LOGIN_CONFIG_ID (Claude), META_APP_SECRET (Ahmed). meta-ads now answers (no more meta_not_ready).
- `src/config.js` META_APP_ID set → Facebook card and publishing visible to sellers.
- `supabase/meta_day.sql` run: cron job forsa-ad-review, 08:00 UTC (10:00 Cairo), active.
- Still to do: live test ad with Ahmed's page + EGP ad account; add pilot testers in App roles; CONTACT_EMAIL.

## v1.20 (3 Dec 2026) — smarter AI media buyer + easy-start budgets
- **Playbook v2** (ad-agent): product diagnosis first (who buys, why it sells, ad fit strong/good/weak, honest verdict),
  OPTIONAL content ideas (only if the seller buys one piece; the ad itself uses the Forsa product photo), working with Meta's algorithm (broad
  audience, one ad set, no edits in the first 3 days, Meta moves money to the winner), easy-start rules, daily report.
- **AI output** now includes `diagnosis` (also on the strategy step), `content_ideas`, `algorithm`. Older plans still show.
- **Budget step (teaching the beginner)**: total on top, then 4 budget plans with "Best for" / "What to expect":
  Fast test EGP 100 in 1 day (1 strongest ad, messages), Easy start EGP 150 over 3 days (2 ads, messages), Steady start
  EGP 350 over 5 days (2 ads), AI pick for your product (≈5 days, ~3× break-even, min EGP 100/day, 3 ads; selected by
  default). Gentle note that a bigger budget over more days is recommended. Then Meta-style sliders (daily EGP 50–1000,
  1–14 days) for an own budget + "Use the AI's budget", and a "How the budget works" tip card. Plan amounts are fixed
  on the server (`EASY`), not trusted from the app.
- **Publishing**: small note "make sure your Meta ad account has a card or balance" + "Check payment" link (Meta billing).
  If the account is unsettled or Facebook refuses for payment → clear "No balance or payment method" message + fix link
  (code `no_payment`), half-made campaign deleted.
- **Live results**: "Winning ad now: …" line when 2+ ads have spent.
- "1 day" wording everywhere (no "1 days"). EN + AR.
- Tests: adtest (AI function, new cases), metatest (no_payment), v20 Playwright (budget choices, diagnosis, content ideas,
  1/2/3 ads, payment note, no-balance error, winner line, Arabic) + v17/v19 updated for the new default budget.

## v1.21 (5 Dec 2026) — promote an existing page post
- Ad wizard step 1 starts with **"What do you want to advertise?"**: *A new ad made by AI* (as before) or *Promote a post
  from my page* (only when Facebook publishing is on). Promoting needs Facebook connected + a page chosen for the
  business; the app lists the page's recent posts that Facebook allows to promote (`meta-ads` action `posts`, read with
  the page token, max 15), the seller picks one and the product it is about (for profit math + order credit).
- Same questions and budget plans; website goal is off for a post (the tracking link must be in the ad); no writing-style
  step. The AI (ad-agent) looks at the post photo + text, diagnoses, picks strategy/audience/budget, and writes an
  honest **post review** with one improvement (warns about free-delivery promises). The plan stores `source: 'post'`
  and `post {id, message, picture, permalink}` (only Facebook ids / fbcdn photos accepted).
- Publish: one ad with `object_story_id` = the post (no image upload), messages objective first; if Facebook refuses a
  messages ad for that post, the half-made campaign is deleted and the post is promoted for **engagement**
  (`POST_ENGAGEMENT`, `ON_POST`), shown to the seller. Post must belong to the linked page (`post_page` error).
  Daily review does not stop an engagement boost for "no messages"; it ends on the end date.
- Tests: metatest (posts list, publish from post, engagement fallback, other-page refusal), adtest (post answers, plan,
  prompt, strategies), v21 Playwright (4 phones, EN/AR). Not tested on real Facebook yet.

## Audit (11 Dec 2026)
- Checked: build, all 4 server functions (syntax, login check, CORS), no secret/service key in the app (anon key only),
  no unsafe HTML, links open safely, 950 texts complete in EN + AR with matching placeholders, 88 screens (EN/AR, 2 phones)
  in demo mode with no errors, overflow or raw text.
- Fixed (meta-ads): a seller could write an ad plan straight into the database (skipping the AI). Publishing now only
  fetches Forsa's own product photos (app files or this project's public storage, no redirects) and re-checks the ad
  rules (no "free delivery", max 3 ads, Facebook text limits) before anything goes to Facebook (`ad_rules` error).
- Still open (bigger change, later): plans can still be saved without the AI (skips the daily AI limit); moving plan
  saving into a database function would close that.
- Media-buying check against 2026 Meta practice (Andromeda/Advantage+): one campaign + one ad set + 2–3 distinct angles,
  automatic placements, no edits in learning, +20% scaling, judge on cost not the "learning" label — all match.
  Fixed: ads were published with Advantage+ audience OFF and the AI's interests as hard limits. Now Advantage+ audience
  is ON (places + min age fixed; age range, gender, interests as suggestions), falling back to the fixed audience only
  if Facebook refuses it (`meta.audience` = advantage/manual).
- Gaps for later: (1) website ads optimise for link clicks (Traffic) — add Meta Pixel + Conversions API to Forsa
  websites, then switch to Sales/Purchase; (2) messages go to Messenger only — add WhatsApp (most used in Egypt) when
  the page has WhatsApp linked; (3) all ads use the same product photo — more photos/formats per product would give
  Andromeda more creative variety.

## v1.22 (13 Dec 2026) — Dashboard tab replaces Ideas
- Decision (Ahmed): the idea-submission option is removed from the seller app. The last tab is now **Dashboard** (chart icon).
- Dashboard = the Forsa **community dashboard** (sellers, how much they sell and earn, top sellers of the month). For now it
  shows only **"Coming soon"** with what it will show and a link to the seller's own analytics. No numbers are shown, so
  nobody sees an empty community. To be opened once Forsa has enough sellers (content still to be decided).
- Old links `#/idea` and `#/ideas` open the Dashboard. Ideas already submitted stay in the database; Admin → Ideas still lists them.
- No database change. New texts in EN + AR. New icons: users, trophy.
- Tests: demo mode, EN + AR, 390px and 360px — tab bar, active tab, no horizontal scroll, no console errors, analytics link,
  old links; screenshots checked.
- Open question before launch: which seller data the community dashboard may show (privacy) — see below.

## v1.23 (13 Dec 2026) — Ideas feature removed completely
- Decision (Ahmed): remove every trace of Ideas. Removed: Admin → Ideas tab, the ideas data functions in `api.js`,
  all idea texts (EN + AR), the old `#/idea(s)` links (now open Home), the ideas guide styles, ideas in demo data
  (old demo data on a device is cleaned on load). The AI advisor's description of the app now says "community Dashboard
  (coming soon)" instead of Ideas (`supabase/functions/advisor` — needs a redeploy of the advisor function to take effect).
- `supabase/schema.sql` no longer creates the ideas table, its trigger or its policies.
- **`supabase/v1_23.sql`** drops the `ideas` table and the `force_new_idea` function. This PERMANENTLY deletes all
  submitted ideas. Run only after Ahmed confirms. (Old file `v1_1.sql` still mentions ideas as history.)
- Small fix: any unknown link now highlights the Home tab.
- Tests: demo mode EN + AR, 390/360px — Dashboard tab, every admin tab opens with no errors (caught and fixed a removed
  `SERVICE_NAMES` line during the change), no Ideas tab in admin, demo data cleaned, no horizontal scroll.
