// AI media buyer (pilot): shared choices and the money math, the same rules as the "ad-agent" Edge Function.
export const AD_GOALS = ['auto', 'website', 'messages'];
export const AD_AGES = ['18-24', '25-34', '35-44', '45+'];
export const AD_DAILY = [100, 150, 250, 500];
export const AD_DAYS = [3, 5, 7, 14];
export const AD_DAILY_LIMIT = 5;
export const AD_MIN_DAILY = 50;
export const AD_TONES = ['friendly', 'funny', 'premium', 'bold'];
// Budget choices (same rules as the ad-agent function): the AI's recommended budget first, two easy starts, or custom.
export const EASY = { quick1: { daily: 100, days: 1 }, easy3: { daily: 50, days: 3 }, steady5: { daily: 70, days: 5 } };
export const adsFor = (mode) => (mode === 'quick1' ? 1 : mode === 'easy3' || mode === 'steady5' ? 2 : 3);
export function recommendBudget(math) {
  const days = 5;
  const daily = Math.min(500, Math.max(100, Math.ceil((3 * (Number(math?.break_even_cpa) || 0)) / days / 50) * 50));
  return { daily, days, total: daily * days };
}
const REFUSAL = 0.75; // 20-30% of cash-on-delivery orders are refused in Egypt

export function adMath(product, price) {
  const wholesale = Number(product?.wholesale_price) || 0;
  const feePct = product?.owner_id && !product?.seller_made ? 0 : 10;
  const profit = Math.max(0, price - wholesale);
  const fee = Math.round(profit * feePct / 100);
  const net = profit - fee;
  const beCpa = Math.round(net * REFUSAL);
  return { price, wholesale, fee_pct: feePct, profit_per_piece: net, break_even_cpa: beCpa, target_cpa: Math.round(beCpa * 0.6), weak: beCpa < 40 };
}

export function ageRange(ages) {
  const list = ages?.length ? ages : ['18-24', '25-34'];
  const lo = Math.min(...list.map((a) => parseInt(a, 10)));
  const hi = list.includes('45+') ? 65 : Math.max(...list.map((a) => parseInt(a.split('-')[1], 10)));
  return { age_min: Math.max(18, lo), age_max: hi };
}

// Demo mode only: a simple local plan so the screens can be tested without Gemini.
// Demo mode only: 3 strategy options like the AI's.
export function demoStrategies({ answers, link, lang, memoryUsed }) {
  const t = (en, a) => (lang === 'ar' ? a : en);
  const list = [
    { title: t('Trust through messages', 'ثقة عن طريق الرسايل'), objective: 'messages', summary: t('People message you, you answer and confirm the order.', 'الناس تكلّمك، ترد وتأكد الأوردر.'), why_for_you: t('Cash-on-delivery buyers trust a quick reply.', 'اللي بيدفع عند الاستلام بيثق في الرد السريع.'), recommended: true },
    { title: t('Gift push', 'دفعة الهدايا'), objective: 'messages', summary: t('Sell it as a gift for someone they love.', 'نبيعه كهدية لحد بيحبوه.'), why_for_you: t('Gifts sell well all year in Egypt.', 'الهدايا بتتباع طول السنة في مصر.'), recommended: false },
    link ? { title: t('Fast website orders', 'أوردرات سريعة من الموقع'), objective: 'website_sales', summary: t('Send buyers straight to your Forsa website.', 'نودّي المشتري لموقعك على فرصة على طول.'), why_for_you: t('Every order is counted automatically.', 'كل أوردر بيتحسب لوحده.'), recommended: false }
      : { title: t('Warm up, then sell', 'تسخين وبعدين بيع'), objective: 'engagement_then_sales', summary: t('2 days of engagement, then sales.', 'يومين تفاعل وبعدين بيع.'), why_for_you: t('Good for a new page with few followers.', 'مناسب لصفحة جديدة متابعينها قليلين.'), recommended: false },
  ];
  if (answers.goal === 'website' && link) { list[0].recommended = false; list[2].recommended = true; list.unshift(list.splice(2, 1)[0]); }
  const diagnosis = demoDiagnosis(t);
  return { diagnosis, strategies: list, angles: lang === 'ar' ? ['هدية', 'قيمة مقابل السعر', 'حياة الطلبة', 'مشكلة وحل', 'استخدام يومي', 'جودة'] : ['Gift', 'Price value', 'Student life', 'Problem → solution', 'Daily use', 'Quality'],
    recommended_tone: 'friendly', from_history: memoryUsed ? t('I used your brand notes and your last plans.', 'استخدمت ملاحظات البراند بتاعك وخططك اللي فاتت.') : t('This is your first plan; I will learn from it.', 'دي أول خطة ليك، وهتعلم منها.') };
}

function demoDiagnosis(t) {
  return { who_buys: t('Students and young workers aged 18–30 who scroll Instagram and TikTok.', 'طلبة وشباب شغالين من 18 لـ 30 بيقلّبوا في إنستجرام وتيك توك.'),
    why_it_sells: t('Useful every day and looks good in the photo.', 'مفيد كل يوم وشكله حلو في الصورة.'), ad_fit: 'good',
    verdict: t('Good for ads at this price. A strong first line will make people stop at the photo.', 'مناسب للإعلانات بالسعر ده. أول سطر قوي هيخلّي الناس توقف عند الصورة.') };
}

export function demoAdPlan({ product, business, answers, link, lang, note, choice, memoryUsed }) {
  const m = adMath(product, answers.price);
  const name = (answers.ad_lang === 'ar' ? product.name_ar : product.name_en) || product.name_en;
  let objective = answers.goal === 'website' && link ? 'website_sales' : answers.goal === 'messages' || !link ? 'messages' : 'website_sales';
  if (choice?.strategy?.objective) objective = choice.strategy.objective === 'website_sales' && !link ? 'messages' : choice.strategy.objective;
  const ar = answers.ad_lang === 'ar';
  const end = ar ? `بـ ${answers.price} جنيه بس.\nالدفع عند الاستلام، والتوصيل من 2 لـ 5 أيام.` : `Only EGP ${answers.price}.\nCash on delivery, delivered in 2-5 days.`;
  const ads = (ar
    ? [['مشكلة وحل', `محتاج ${name} يريّحك؟`], ['السعر', `${name} بسعر مش هتلاقيه تاني`], ['هدية', `هدية تفرّح أي حد بتحبه`]]
    : [['Problem → solution', `Need a ${name} that just works?`], ['Value', `${name} at a price you won't find again`], ['Gift', 'A gift anyone you love will enjoy']])
    .slice(0, adsFor(answers.budget_mode)).map(([angle, hook]) => ({ angle, hook, primary_text: `${hook}\n✔️ ${ar ? 'جودة مضمونة' : 'Quality checked'}\n✔️ ${ar ? 'مناسب للاستخدام اليومي' : 'Made for daily use'}\n${end}${note ? `\n(${note})` : ''}`,
      headline: name.slice(0, 38), cta: objective === 'website_sales' ? 'SHOP_NOW' : 'SEND_MESSAGE' }));
  const t = (en, a) => (lang === 'ar' ? a : en);
  const { age_min, age_max } = ageRange(answers.ages);
  return {
    objective, why: t('Messages let buyers ask before they order, which builds trust for cash on delivery.', 'الرسايل بتخلّي العميل يسأل قبل ما يطلب، وده بيبني ثقة مع الدفع عند الاستلام.'),
    product_insight: t(`Good for young buyers who want ${product.category || 'useful'} items at a fair price.`, 'مناسب للشباب اللي عايزين حاجة مفيدة بسعر معقول.'),
    interests: [], ads, budget_advice: t('Run it at least 3 days before judging.', 'سيبه 3 أيام على الأقل قبل ما تحكم عليه.'),
    tips: [t('Reply to every message within 5 minutes.', 'رد على كل رسالة خلال 5 دقايق.')],
    warning: m.weak ? t('Your profit per piece is small for ads. Try a higher price or a bundle.', 'ربحك في القطعة قليل على الإعلانات. جرّب سعر أعلى أو عرض قطعتين.') : '',
    math: m, link: link || '', audience: { all_egypt: answers.all_egypt, governorates: answers.governorates, age_min, age_max, gender: answers.gender, interests: [] },
    budget: { daily: answers.daily, days: answers.days, total: answers.daily * answers.days, mode: answers.budget_mode || 'custom', recommended: recommendBudget(m) }, image_url: product.image_url, product_name: product.name_en,
    diagnosis: demoDiagnosis(t),
    content_ideas: [
      { format: 'video', idea: t('Show it in use in 3 shots', 'وريه وهو بيتستخدم في 3 لقطات'), how: t('Line on screen: "Look how easy it is". Shot 1: the problem. Shot 2: the product in use. Shot 3: price + cash on delivery.', 'كلام على الشاشة: "شوف سهل إزاي". لقطة 1: المشكلة. لقطة 2: المنتج وهو شغال. لقطة 3: السعر + الدفع عند الاستلام.') },
      { format: 'photo', idea: t('Close-up on a plain table near a window', 'صورة قريبة على ترابيزة سادة جنب الشباك'), how: t('Natural light, the product fills the photo, a hand holding it.', 'نور طبيعي، المنتج مالي الصورة، وإيد ماسكاه.') },
    ],
    algorithm: t('One ad set with a broad audience so Facebook finds the buyers from the ad itself. No changes in the first 3 days; Facebook moves the money to the winning ad.', 'مجموعة إعلانية واحدة وجمهور واسع، عشان فيسبوك يلاقي المشترين من الإعلان نفسه. مفيش تعديل أول 3 أيام، وفيسبوك بيحوّل الفلوس للإعلان الكسبان.'),
    business_name: business.name, used_photo: true, strategy: choice?.strategy || null, touch: choice?.touch || null,
    from_history: memoryUsed ? t('I used your brand notes and your last plans.', 'استخدمت ملاحظات البراند بتاعك وخططك اللي فاتت.') : t('This is your first plan; I will learn from it.', 'دي أول خطة ليك، وهتعلم منها.'),
  };
}
