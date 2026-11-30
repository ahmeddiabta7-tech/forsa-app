# Change requests from Advisor mode

Agreed with Ahmed in Advisor mode on 12 Oct 2026 (full reasoning: "Forsa_Business_Decisions.docx").
**Status (13 Oct 2026):** R4, R5, R6, R7 and a new version of the 3-pieces rule are BUILT in version 1.7 (see PROGRESS.md).
The EGP 100 option was removed. Part 2 (free AI advisor) is BUILT in version 1.10; it switches on when Ahmed adds the Gemini key.

## ✅ Solved problems
1. **Preventing personal purchases** — SOLVED (13 Oct 2026, Ahmed's decision). The 3-pieces rule (v1.7) holds the
   seller's profit until 3 pieces are delivered, so nobody buys 3 pieces at near-market price just for personal use.
   Orders to the seller's own number don't count toward 3. Once a seller is unlocked, buying for himself and getting
   his profit back is accepted (he may resell it by hand). R1–R3 below are no longer needed.

Everything else in the app stays as it is (no new tabs, Make your own unchanged).

---

## R1. Seller approval gate (ready products only) — ON HOLD (part of open problem 1)
- A new seller signs up, creates a business with its page link (Instagram / Facebook / TikTok / online shop),
  then taps **"Apply to sell"**.
- Until approved: they can browse products but cannot add them or place orders. Make your own needs **no** approval.
- Admin → new "Applications" list: business name, page link (opens), seller info → **Approve** / **Reject** (with a short reason).
- The bar is **seriousness, not followers**: a new page with few followers is fine if it is a real selling page.
- Rejected sellers see the reason plus a short guide ("Create your page in 10 minutes: name, logo, 3 product posts")
  and can apply again.

## R2. Hold the money, not the package (replaces the "on hold" orders rule) — ON HOLD (part of open problem 1)
- Remove "on hold" orders. Every ready-product order goes to Forsa right away (status `pending`).
- A seller's **profit** from ready products is **locked** until, in the current cycle, **3 pieces are delivered**.
  Orders to the seller's **own registered phone number do not count** (checked automatically; formats like 010… / +2010… are matched).
- When reached: all locked profit is released into the normal weekly payout, and the seller is **unlocked for 30 days**
  (profit released normally during that time).
- After 30 days: locked again, count starts from 0, **or** pay EGP 100 (admin approves) to unlock profit for 30 days.
- The seller's own custom products (Make your own) stay outside this rule.
- Enforce in the database; mirror in the app. Migrate existing `on_hold` orders to `pending`.
- Update all texts (How it works, intro slide 3, Home card, Plan page, product notice, Admin → Sellers) in English and Arabic.

## R3. Ordering for yourself is allowed, at the full price — ON HOLD (part of open problem 1)
- No blocking. A seller may order for himself, but the price is never below the minimum price
  (which already includes the profit margin) — the same as any customer pays.
- Orders to his own phone number never count toward the 3 pieces in R2.
- **Self-orders never pay profit, even after unlocking** (a purchase, not a sale) — recommended; confirm with Ahmed when building.

## R4. Payout details in My Account
- Seller adds how to receive money: method (bank account / InstaPay / Vodafone Cash) and the details
  (bank name + account holder + account/IBAN, or InstaPay address, or Vodafone Cash number).
- Only the seller and admin can see them. Admin sees them when recording a payout.
- Suggested (decide when building): Vodafone Cash / InstaPay must be on the seller's registered phone number,
  so sellers register their real number (makes the own-number check in R2 reliable).
- Home: balance card shows how withdrawal works ("Paid every week to your InstaPay ...") and a link
  to add payout details if missing.

## R5. Market price on products
- Admin product form: new "Market price" field.
- Minimum price must be at least 90% of market price (warning if not); suggested price = market price by default.

## R6. Forsa fee shown openly
- Forsa keeps **10% of the seller's profit** on delivered ready-product orders (on top of the Forsa margin
  already built into the product price).
- Show it openly: on the product page profit calculator, on each order, in Earnings and Analytics
  ("Forsa fee: 10% of your profit"). Seller balances and Admin → Sellers use profit after the fee.
- Keep the percentage in one setting (config) so it can change later.

## R7. Forsa percentage on Make-your-own deals
- Admin quote form: add a "Forsa %" field. **No default** — Ahmed sets the percentage manually for each deal.
- The quote shows the factory price and Forsa's share separately in Admin; the seller sees one total price.

---

## Part 2: free AI advisor — BUILT in v1.10 (on when Ahmed saves GEMINI_API_KEY in Supabase secrets)
- "Get advice" button gives a short report for that business; the seller can also ask a question. Each = 1 Gemini request.
- Daily limit per seller = a setting (start at 5; Ahmed can change it to 3, 10… without an app update).
- Use the lightest model (Gemini Flash-Lite) for the highest free limit. Free limits are per Google project
  (roughly 100–1,000 requests/day and 5–15/minute in 2026; check the real numbers in Google AI Studio).
  With 5 per seller: 100/day ≈ 20 heavy users (50–100 realistic); 1,000/day ≈ 200 heavy users (500–1,000 realistic).
- When the minute or day limit is reached, show "try again later" and the normal smart tips; nothing else breaks.
- Runs in a Supabase Edge Function; the key is a Supabase secret Ahmed saves himself. Send only anonymous numbers
  (free plan data may be used by Google). Move to paid billing when sellers grow.

## Removed after discussion
- Forsa team calling every customer (too costly). Order confirmation will be automatic later (courier or WhatsApp/SMS).
- The "at least 2 different customers" condition (the approval gate makes it unnecessary).

## Later (not now)
- Cheating alerts in Admin: same customer phone used repeatedly by one seller, a customer phone that belongs to
  another seller, or many "different" customers at the same address.
- Automatic order confirmation (courier or WhatsApp/SMS) to reduce refused orders.
- Shipping paid in advance by the customer (for new sellers / risky orders) — after courier contracts are signed.
- Return costs taken only from the seller's existing balance (never negative) — after courier contracts.
- AI analytics and business advisor monthly subscription.
- Business ranking dashboard + investing (idea from Ahmed, Nov 2026): for every business created on Forsa — not only
  ready-product sellers, but also own-brand businesses made through "Make your own" and ideas submitted through
  "Ideas" (apply your idea). A public leaderboard ranks them by real progress: for selling businesses, delivered sales,
  growth, low returns and consistency; for ideas and own brands, stage reached (idea, sample, production, live) and
  results after launch. Top businesses get badges. Investors (and incubation partners) can browse the ranking and offer
  to invest in a business or idea, or fund its production.
  Design reference: the ranking / investor dashboard in Ahmed's original Figma prototype (build it the same way).
  Before building: check Egyptian rules for raising money from the public (FRA crowdfunding rules), decide Forsa's role
  (only connecting investors and founders, or handling the money), and get the owner's permission before showing any
  numbers or idea details (protect ideas from being copied).
- Seller websites, next steps (after v1.12): own domain per seller (nourstore.com); nice link previews on WhatsApp /
  Facebook (needs Forsa's own domain + hosting — Ahmed will buy the domain later); "Connect your outside website":
  Shopify is BUILT (v1.13); still later: Wuilt, WooCommerce, EasyOrders (only if it can send orders automatically).
- **AI media buying, fully automated (planned Nov 2026; start when Forsa's company registration is almost done —
  Ahmed will say so).** Services → Media buying → "Make my ad with AI", next to the partner agency (kept for sellers
  who want a human). Flow: seller connects his Facebook page + Instagram + ad account with Facebook's own login (no
  password ever shared) → step-by-step questions (product with its photo, goal: orders on his Forsa website or
  WhatsApp messages, governorates, age, men/women, interests, offer, budget per day, days) → AI (Gemini) writes the
  ad (audience, 3 Egyptian-Arabic texts) with a preview → seller taps "Start my ad" (his approval) → published on
  Facebook + Instagram with a hard spending limit in Meta → daily auto-check: reads results, pauses weak ads, stops at
  budget/end date, shows spent / messages / orders. Seller pays Meta with HIS OWN card; Forsa never holds ad money.
  **Free at first** (a fee may come later, on the amount actually spent). Light on our servers (Meta does the heavy work).
  Needs first: Forsa Facebook page + Meta Business account (from Ahmed's personal Facebook), Meta developer app
  (Claude guides; Ahmed pastes the app secret into Supabase himself), test on Ahmed's own page/ad account with a small
  budget, privacy policy + terms pages (Claude writes), then Meta business verification (commercial register + tax
  card) and app review (screen recording) — a few weeks, Meta decides; refusals are usually fixable. If refused or
  slow, the AI ad plan still works without Meta (seller publishes it himself, step by step). TikTok later.

- **AI media buyer status (27 Nov 2026):** steps 1–3 built and deployed (questions, 3 strategies + touch, brand memory,
  AI plan, approval, Facebook connection, automatic publishing, daily AI review, admin follow-up). Only **Meta day** is
  left (see META_DAY.md): Ahmed's Facebook account was locked for 1–2 days after too many password tries; when it's back,
  he creates the Meta app and pastes the secret, Claude switches it on and tests with his page, then adds pilot testers.
  Backup if Meta requires business verification before test ads: Forsa requests partner access to the seller's page and
  ad account (seller taps Approve once in Facebook) and publishes on his page.

- **Forsa ERP website (team only — plan for the pilot / traction phase, decided 30 Nov 2026).** "The company's brain":
  one private website for Ahmed, the COO and the team (own login), built on the SAME database as the app so stock and
  orders update automatically (it grows out of today's Admin page). Sections:
  - **Partners:** factories, wholesalers, partner shops, product owners — contacts, deals, prices, what each supplies,
    and a **backup (plan B) supplier for every product**.
  - **Stock:** pieces left at each supplier / product owner / Forsa, low-stock alerts, updated by orders automatically.
  - **Shipping:** the 2 shipping companies + plan-B companies — contacts, prices per governorate, delivery times, orders
    handed over, delivered / returned / lost, cash each company holds for Forsa and when it is paid back.
  - **Performance scores** for every shipping company and supplier (speed, delivered vs returned, lost/damaged, late or
    missing stock, quality complaints, cash paid back on time) with warnings when a score drops → switch to plan B or
    remove that supplier's products before sellers are hurt.
  - **Money:** what Forsa owes suppliers and sellers, and what it is owed.
  - **Investors & VCs:** everyone Forsa talks to, what was discussed, and which Forsa ideas were shared with each one.
  - **Team goals & tasks:** goals (e.g. "talk to these 3 VCs this month") split into tasks, assigned to team members,
    progress visible to everyone.
