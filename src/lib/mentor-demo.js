// Demo mode only (no server): simple local answers so the mentor screens can be tested.
// They are built from whatever product is passed in, like the real AI.
import { productMath, productType, cleanStudy } from './mentor-core.js';

export function demoStudy(p, lang) {
  const t = (en, ar) => (lang === 'ar' ? ar : en);
  const name = t(p.name_en, p.name_ar || p.name_en); const ar = p.name_ar || p.name_en;
  const m = productMath(p, p.suggested_price);
  const stock = productType(p) !== 'ready';
  return cleanStudy({
    fit: m.profit >= 60 ? 'strong' : m.profit >= 30 ? 'good' : 'weak',
    verdict: t(`"${name}" gives you EGP ${m.profit} per piece. That is enough to start with people you know before paying for ads.`, `"${name}" بيكسّبك ${m.profit} جنيه في القطعة. كفاية تبدأ بيه مع معارفك قبل ما تدفع في إعلانات.`),
    buyer: { who: t('Someone who already needs this kind of product and wants to pay at the door.', 'حد محتاج النوع ده من المنتجات وعايز يدفع لما يستلم.'), why: t('It solves a daily need at a clear price.', 'بيحل احتياج يومي بسعر واضح.'), not_for: t('People who only compare the cheapest price.', 'اللي بيدوّر على الأرخص وبس.') },
    price: { market_low: Math.round(p.min_price * 0.9), market_high: Math.round(p.suggested_price * 1.3), recommended: p.suggested_price, advice: t('Keep the suggested price: it leaves room for a small offer later.', 'خليك على السعر المقترح: سايب مساحة لعرض صغير بعدين.') },
    places: [
      { place: 'whatsapp_circle', fit: 'best', why: t('People who know you trust you, so the first sale is faster.', 'اللي يعرفوك بيثقوا فيك، فأول بيعة أسرع.'), first_step: t('Send the message below to 20 people today, one by one.', 'ابعت الرسالة اللي تحت لـ20 شخص النهارده، واحد واحد.') },
      { place: 'facebook_groups', fit: 'good', why: t('Free reach to people who buy this kind of product.', 'وصول مجاني لناس بتشتري النوع ده.'), first_step: t('Join 3 groups and answer 5 questions before your first post.', 'ادخل 3 جروبات وجاوب على 5 أسئلة قبل أول بوست.') },
      { place: stock ? 'bazaar' : 'tiktok', fit: 'later', why: t('Good after your first 3 sales.', 'كويس بعد أول 3 بيعات.'), first_step: t('Prepare it after your first reviews.', 'جهّزه بعد أول تقييمات.') },
    ],
    messages: { whatsapp: `إزيك يا [اسم]، بدأت أبيع ${ar} بـ ${p.suggested_price} جنيه والدفع عند الاستلام. افتكرتك عشان ممكن يفيدك. أبعتلك صور؟`, post: `${ar} بـ ${p.suggested_price} جنيه.\nالدفع عند الاستلام لحد باب البيت.\nابعتلي رسالة وأنا أرد عليك بكل التفاصيل.`, hooks: [`ليه الناس بتدوّر على ${ar}؟`, `${ar} بـ ${p.suggested_price} جنيه بس`, 'شوف قبل ما تشتري'] },
    objections: [{ says: 'غالي', answer: `السعر ${p.suggested_price} جنيه وبتدفع لما تستلم وتشوفه بنفسك.` }, { says: 'مضمون؟', answer: 'أيوه، ولو فيه عيب بنبدّله.' }],
    first_steps: [t('Write 20 names of people who may need it.', 'اكتب 20 اسم ممكن يحتاجوه.'), t('Send each one a personal message.', 'ابعت لكل واحد رسالة شخصية.'), t('Post a story with the price tonight.', 'انزل ستوري بالسعر الليلة.'), t('Confirm the order details on WhatsApp.', 'أكّد تفاصيل الأوردر على واتساب.')],
    season: '', risks: [t('Refused orders: confirm on WhatsApp before ordering.', 'أوردرات بتترفض: أكّد على واتساب قبل ما تطلب.')],
    grow: t('After 10 sales, offer a 2-piece bundle to the same buyers.', 'بعد 10 بيعات، اعمل عرض قطعتين لنفس العملاء.'), from_experience: '',
  }, p, true);
}

export function demoPlan({ products, stage, lang }) {
  const t = (en, ar) => (lang === 'ar' ? ar : en);
  const p = products[0];
  const name = p ? t(p.name_en, p.name_ar || p.name_en) : t('your product', 'منتجك');
  return {
    review: stage.stage === 'setup' ? t('You are at the start. First, choose one product you understand well.', 'انت في البداية. الأول اختار منتج واحد فاهمه كويس.') : t(`You sold ${stage.sold} pieces so far. Let's get the next one from people who trust you.`, `بعت ${stage.sold} قطعة لحد دلوقتي. يلا نجيب اللي بعدها من ناس بتثق فيك.`),
    focus: t('Talk to more people every day', 'كلّم ناس أكتر كل يوم'), target: t('Talk to 25 people about the product', 'كلّم 25 شخص عن المنتج'),
    tasks: [
      { tactic: 'whatsapp_circle', title: t(`Message 20 people about ${name}`, `ابعت لـ20 شخص عن ${name}`), why: t('People who know you are the fastest first customers.', 'معارفك أسرع أول عملاء.'), how: t('One by one, with their name, one reason and the price. Between 7 and 10 PM.', 'واحد واحد، باسمه، وبسبب واحد والسعر. من 7 لـ10 بالليل.'), product_id: p?.id || null },
      { tactic: 'content', title: t('Post one story with the price', 'انزل ستوري واحدة بالسعر'), why: t('It reminds people you sell.', 'بتفكّر الناس إنك بتبيع.'), how: t('Use the product photo from Forsa, write the price and "cash on delivery".', 'استخدم صورة المنتج من فرصة، واكتب السعر و"الدفع عند الاستلام".'), product_id: p?.id || null },
    ],
  };
}
