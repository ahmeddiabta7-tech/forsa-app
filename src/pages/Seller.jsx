import React, { useEffect, useMemo, useState } from 'react';
import {
  useApp, PlanRules, Button, Field, Header, StatusPill, Spinner, ErrorBox, useLoad, Sheet, Icon, go, LangSwitch, AccountButton, MiniBars, greeting,
  money, num, date, pname, imgSrc, orderProfit, orderGross, orderFee, orderCostBack, orderPayout, feeFor, planState, earningsSummary, latinDigits,
} from '../core.jsx';
import { computeStats, inPeriod, expensesIn, profitSeries, getAdvice } from '../lib/advisor.js';
import { tipText } from './Grow.jsx';
import { AddToBusiness } from './Business.jsx';
import { ProductSwitch } from './Make.jsx';
import { ReviewBanner } from './Connect.jsx';
import { GOVERNORATES, CATEGORIES } from '../lib/i18n.js';
import { PLAN } from '../config.js';
import * as api from '../lib/api.js';

export { PlanRules } from '../core.jsx';

// Small profit line for the balance card (this week, day by day).
function Sparkline({ values, label }) {
  const v = values.length > 1 ? values : [0, 0];
  const max = Math.max(...v, 1); const min = Math.min(...v, 0);
  const pts = v.map((y, i) => [(i / (v.length - 1)) * 300, 46 - ((y - min) / (max - min || 1)) * 40]);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg className="spark" viewBox="0 0 300 54" preserveAspectRatio="none" role="img" aria-label={label}>
      <path d={`${d} L300 54 L0 54Z`} fill="rgba(246,243,238,.12)" />
      <path d={d} fill="none" stroke="#f6f3ee" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      <circle cx={lx} cy={ly} r="3.5" fill="#f6f3ee" />
    </svg>
  );
}

// ---------- Balance card with this month's tracker (Home) ----------
function BalanceCard({ plan, balance, week = 0, series = [] }) {
  const { t, lang, profile } = useApp();
  const [how, setHow] = useState(false);
  return (
    <div className="ink-card">
      <button type="button" className="ink-tap" onClick={() => go('/earnings')} aria-label={t('earnings')}>
        <span className="eyebrow">{t('balance')}</span>
        <b className="big">{money(balance, lang)}</b>
        <small>{profile.payout_method ? t('paidTo', { m: t(`pm_${profile.payout_method}`) }) : t('paidWeekly')}</small>
        {plan.lockedProfit > 0 && <small className="locked-line"><Icon name="lock" size={14} /> {t('lockedProfit')} {money(plan.lockedProfit, lang)}</small>}
        {week > 0 && <span className="chip-good">▲ {t('thisWeekPlus', { m: money(week, lang) })}</span>}
        {series.some((v) => v > 0) && <Sparkline values={series} label={t('profitChart')} />}
      </button>
      <div className="tracker" role="img" aria-label={plan.unlocked ? t('openTitle') : `${plan.held}/${PLAN.goalOrders}`}>
        {Array.from({ length: PLAN.goalOrders }, (_, i) => <span key={i} className={plan.unlocked || i < plan.held ? 'on' : ''} />)}
      </div>
      <div className="ink-foot">
        {plan.unlocked
          ? <span><b>{t('openTitle')}</b> · {t('openLine', { d: num(plan.daysLeft, lang) })}</span>
          : <span>{t('lockLine', { h: num(plan.held, lang), n: num(PLAN.goalOrders, lang), need: num(plan.need, lang) })}</span>}
      </div>
      <div className="row" style={{ alignItems: 'center', gap: 14 }}>
        {!profile.payout_method && <Button onClick={() => go('/more')}>{t('addPayout')}</Button>}
        <button type="button" className="ink-link" onClick={() => setHow(true)}>{t('howItWorks')}</button>
      </div>
      <Sheet open={how} onClose={() => setHow(false)} title={t('howItWorks')}>
        <PlanRules />
        <Button block variant="ghost" onClick={() => { setHow(false); go('/plan'); }}>{t('plan')}</Button>
      </Sheet>
    </div>
  );
}

// ---------- Home ----------
const PERIODS = ['week', 'month', 'all'];

export function Home({ data }) {
  const { t, lang, profile } = useApp();
  const [period, setPeriod] = useState('week');
  const [tips, setTips] = useState([]);
  const plan = planState(profile, data.orders);
  const sum = earningsSummary(data.orders, data.payouts);
  const stats = computeStats(inPeriod(data.orders, period), expensesIn(data.expenses, period));
  const series = profitSeries(data.orders, period, data.expenses || []).map((x) => x.value);
  const firstName = (profile.full_name || '').split(' ')[0];
  const weekProfit = computeStats(inPeriod(data.orders, 'week'), expensesIn(data.expenses, 'week')).net;
  const weekSeries = profitSeries(data.orders, 'week', data.expenses || []).map((x) => x.value);
  useEffect(() => { getAdvice({ orders: data.orders, plan, products: [], expenses: data.expenses }).then(setTips).catch(() => setTips([])); }, [data.orders, data.expenses]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="screen home">
      <div className="home-top">
        <div className="home-who">
          <span className="wm-tile" aria-hidden="true">Forsa</span>
          <span style={{ minWidth: 0 }}><b>{t('hello')}{firstName ? `${lang === 'ar' ? '،' : ','} ${firstName}` : ''}</b><small>{(data.businesses || [])[0]?.name || t('welcomeBack')}</small></span>
        </div>
        <div className="row"><LangSwitch /><AccountButton /></div>
      </div>
      <BalanceCard plan={plan} balance={sum.balance} week={weekProfit} series={weekSeries} />
      <nav className="qa-row" aria-label={t('quickSteps')}>
        {[['/business', 'store', 'myBusiness', true], ['/products', 'grid', 'products'], ['/earnings', 'wallet', 'earnings'], ['/services', 'megaphone', 'services']].map(([to, icon, label, main]) => (
          <button type="button" key={to} className={`qa${main ? ' main' : ''}`} onClick={() => go(to)}>
            <span className="c"><Icon name={icon} size={22} /></span>
            <span className="lbl">{t(label)}</span>
          </button>
        ))}
      </nav>
      {!plan.unlocked && <div className="rules-note"><Icon name="lock" size={16} /><p>{t('planM1')} {t('planSkip')}</p></div>}
      {(data.businesses || []).length === 0 && (
        <button type="button" className="card link-card" onClick={() => go('/business')}>
          <span className="svc-icon"><Icon name="store" /></span>
          <div><b>{t('createBusiness')}</b><p className="muted small">{t('bizIntro')}</p></div>
          <Icon name="chevron" size={16} />
        </button>
      )}
      <div className="seg" role="group" aria-label={t('analytics')}>
        {PERIODS.map((p) => <button type="button" key={p} aria-pressed={period === p} onClick={() => setPeriod(p)}>{t(`period_${p}`)}</button>)}
      </div>
      <div className="stats two">
        <button type="button" className="stat" onClick={() => go('/analytics')}>
          <span>{t('netProfit')}</span>
          <b>{money(stats.net, lang)}</b>
          <MiniBars values={series} label={t('profitChart')} />
        </button>
        <div className="stat">
          <span>{t('ordersCount')}</span>
          <b>{num(stats.orders, lang)}</b>
          <span className="note">{t('deliveredReturned', { d: num(stats.delivered, lang), r: num(stats.returned, lang) })}</span>
          {tips[0] && <span className="tipline"><b className="small">{t('tip')}: </b>{tipText(tips[0], t, lang)}</span>}
        </div>
      </div>
      <div className="section-head"><h2>{t('recentOrders')}</h2>{data.orders.length > 0 && <a href="#/orders">{t('seeAll')}</a>}</div>
      {data.orders.length === 0 ? (
        <div className="card empty"><p>{t('noOrdersYet')}</p><Button onClick={() => go('/orders/new')}>+ {t('newOrder')}</Button><button type="button" className="link-btn small" onClick={() => go('/products')}>{t('browse')}</button></div>
      ) : (
        <div className="list">{data.orders.slice(0, 3).map((o) => <OrderRow key={o.id} o={o} />)}</div>
      )}
    </div>
  );
}

// ---------- Products ----------
export function Products({ data: appData }) {
  const { t, lang } = useApp();
  const { loading, data, error, reload } = useLoad(() => api.listProducts(), []);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const list = useMemo(() => (data || []).filter((p) => !p.owner_id && (cat === 'All' || p.category === cat)
    && (!q || `${p.name_en} ${p.name_ar}`.toLowerCase().includes(q.toLowerCase()))), [data, q, cat]);
  return (
    <div className="screen">
      <Header title={t('products')} />
      <ProductSwitch active="ready" />
      <div className="search"><Icon name="search" size={18} /><input aria-label={t('search')} placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="chips" role="group">
        <button type="button" className="chip" aria-pressed={cat === 'All'} onClick={() => setCat('All')}>{t('all')}</button>
        {CATEGORIES.slice(0, 4).map(([c, k]) => <button type="button" key={c} className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>{t(k)}</button>)}
      </div>
      {loading ? <Spinner /> : error ? <ErrorBox error={error} onRetry={reload} /> : (
        <div className="grid">
          {list.map((p) => (
            <button type="button" key={p.id} className="product" onClick={() => go(`/product/${p.id}`)}>
              <div className="ph"><img src={imgSrc(p.image_url)} alt="" loading="lazy" /></div>
              {(appData?.businesses || []).some((b) => b.product_ids.includes(p.id)) && <span className="badge-added">✓ {t('added')}</span>}
              <div className="pbody">
                <b className="pname">{pname(p, lang)}</b>
                <span className="muted small">Forsa Factory {p.factory_code}</span>
                <div className="prow"><span className="muted small">{t('wholesale')}</span><span>{money(p.wholesale_price, lang)}</span></div>
                <div className="prow"><span className="muted small">{t('youEarn')}</span><span className="earn">+{money((p.suggested_price - p.wholesale_price) - feeFor(p, p.suggested_price - p.wholesale_price), lang)}</span></div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- Product detail + create order ----------
export function ProductDetail({ id, data, reload: reloadData, onOrdered, notify }) {
  const { t, lang, profile } = useApp();
  const { loading, data: products, error, reload } = useLoad(() => api.listProducts(), []);
  const p = (products || []).find((x) => x.id === id);
  const plan = planState(profile, data.orders);
  const [price, setPrice] = useState(null);
  const [qty, setQty] = useState(1);
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const businesses = data.businesses || [];
  if (loading) return <div className="screen"><Header title="" back="/products" /><Spinner /></div>;
  if (error || !p) return <div className="screen"><Header title="" back="/products" /><ErrorBox error={error} onRetry={reload} /></div>;
  const sell = price ?? p.suggested_price;
  const max = Math.round(p.wholesale_price * 2.5);
  const gross = (sell - p.wholesale_price) * qty;
  const fee = feeFor(p, gross);
  const profit = gross - fee;
  const inBiz = businesses.filter((b) => b.product_ids.includes(p.id));
  const post = lang === 'ar'
    ? `✨ ${p.name_ar}\n${p.description_ar}\nالسعر: ${num(sell, 'ar')} جنيه\nالدفع عند الاستلام 🚚 ابعتلي رسالة واطلب دلوقتي!`
    : `✨ ${p.name_en}\n${p.description_en}\nPrice: EGP ${sell}\nCash on delivery 🚚 Message me to order now!`;
  async function copy() {
    try { await navigator.clipboard.writeText(post); notify(t('copied')); }
    catch { window.prompt?.('', post); }
  }
  return (
    <div className="screen detail">
      <Header title={pname(p, lang)} back="/products" />
      <div className="hero-img"><img src={imgSrc(p.image_url)} alt={pname(p, lang)} /></div>
      <div className="stack">
        <h2 className="dname">{pname(p, lang)}</h2>
        <div className="facts">
          <span><Icon name="shield" size={15} />Forsa Factory {p.factory_code}</span>
          <span>★ {p.quality_score}</span>
          <span>{t('shipsIn', { n: num(p.ship_days, lang) })}</span>
        </div>
        <p className="muted">{lang === 'ar' ? p.description_ar : p.description_en}</p>
        <div className={`price-grid${p.market_price ? ' four' : ''}`}>
          <div><span>{t('wholesale')}</span><b>{money(p.wholesale_price, lang)}</b></div>
          {p.market_price ? <div><span>{t('marketPrice')}</span><b>{money(p.market_price, lang)}</b></div> : null}
          <div><span>{t('minPrice')}</span><b>{money(p.min_price, lang)}</b></div>
          <div><span>{t('suggested')}</span><b>{money(p.suggested_price, lang)}</b></div>
        </div>
      </div>
      <div className="card">
        <h3>{t('profitCalc')}</h3>
        <Field id="pd-price" label={`${t('yourPrice')}: ${money(sell, lang)}`}>
          <input id="pd-price" type="range" min={p.min_price} max={max} step="5" value={sell} onChange={(e) => setPrice(Number(e.target.value))} />
        </Field>
        <Field id="pd-qty" label={t('quantity')}>
          <div className="stepper">
            <button type="button" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="−">−</button>
            <output id="pd-qty">{num(qty, lang)}</output>
            <button type="button" onClick={() => setQty(Math.min(20, qty + 1))} aria-label="+">+</button>
          </div>
        </Field>
      </div>
      <div className="stack">
        {fee > 0 && <dl className="kv fee-kv"><dt>{t('profitBeforeFee')}</dt><dd>{money(gross, lang)}</dd><dt>{t('forsaFeeLine', { p: num(PLAN.feePct, lang) })}</dt><dd>−{money(fee, lang)}</dd></dl>}
        <div className="profit-box"><span>{fee > 0 ? t('youKeep') : qty > 1 ? t('profit') : t('earnPerSale')}</span><b>{money(profit, lang)}</b></div>
        {inBiz.length > 0 && <div className="biz-chips">{inBiz.map((b) => <span key={b.id}>✓ {t('inBusiness', { b: b.name })}</span>)}</div>}
        {inBiz.length === 0 ? <Button block onClick={() => setAdding(true)}><Icon name="store" size={18} /> {t('addToBusiness')}</Button>
          : <Button block onClick={() => setOpen(true)}>{t('createOrder')}</Button>}
        {inBiz.length > 0 && !p.owner_id && !plan.unlocked && <p className="small muted">{t('holdNotice', { h: num(plan.held, lang) })}</p>}
        {inBiz.length > 0 && inBiz.length < businesses.length && <Button block variant="ghost" onClick={() => setAdding(true)}><Icon name="store" size={18} /> {t('addToBusiness')}</Button>}
        <Button block variant="ghost" onClick={copy}><Icon name="copy" size={18} /> {t('copyPost')}</Button>
      </div>
      <OrderSheet open={open} onClose={() => setOpen(false)} product={p} price={sell} qty={qty} businesses={inBiz} plan={plan} onDone={(o) => { setOpen(false); onOrdered(o); }} />
      <AddToBusiness open={adding} product={p} businesses={businesses} notify={notify} onClose={() => setAdding(false)} onDone={() => { setAdding(false); reloadData?.(); }} />
    </div>
  );
}

// Two short steps: 1) customer & address  2) review (price, quantity, shipping, total to collect, profit) and confirm.
const EMPTY_ORDER = { customer_name: '', customer_phone: '', governorate: 'Cairo', address: '', product_options: '', notes: '' };
function OrderSheet({ open, onClose, product, price, qty, businesses, plan, onDone }) {
  const { t, lang } = useApp();
  const [step, setStep] = useState(1);
  const [bizId, setBizId] = useState('');
  const [f, setF] = useState(EMPTY_ORDER);
  const [unit, setUnit] = useState(price);
  const [count, setCount] = useState(qty);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState('');
  const rates = useLoad(() => api.listShippingRates(), []);
  useEffect(() => {
    if (!open) return;
    setStep(1); setUnit(price); setCount(qty); setServerError(''); setErrors({});
    setBizId((cur) => (businesses.some((b) => b.id === cur) ? cur : businesses[0]?.id || ''));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); if (errors[k]) setErrors({ ...errors, [k]: undefined }); };
  const active = (rates.data || []).filter((r) => r.active);
  const rate = active.find((r) => r.governorate === f.governorate);
  const govName = (g) => (lang === 'ar' ? (GOVERNORATES.find((x) => x[0] === g)?.[1] || g) : g);
  const phone = latinDigits(f.customer_phone).replace(/[\s-]/g, '');
  const u = Number(unit) || 0;
  const products = u * count;
  const shipping = rate ? rate.fee : 0;
  const gross = (u - product.wholesale_price) * count;
  const fee = feeFor(product, gross);

  function next(ev) {
    ev.preventDefault();
    const e = {};
    if (!f.customer_name.trim()) e.customer_name = t('required');
    if (!/^(\+?20)?0?1[0125]\d{8}$/.test(phone)) e.customer_phone = t('invalidPhone');
    if (!rate) e.governorate = t('noDelivery');
    if (!f.address.trim()) e.address = t('required');
    if (!bizId) e.business = t('businessRequired');
    setErrors(e);
    if (!Object.keys(e).length) setStep(2);
  }
  async function place() {
    if (u < product.min_price) { setErrors({ price: t('priceTooLow', { p: money(product.min_price, lang) }) }); return; }
    setBusy(true); setServerError('');
    try {
      const o = await api.createOrder({ ...f, customer_phone: phone, product_options: f.product_options.trim(), product_id: product.id, business_id: bizId, unit_price: Math.round(u), quantity: count });
      setF(EMPTY_ORDER);
      onDone(o);
    } catch (err) { setServerError(err.message); }
    finally { setBusy(false); }
  }
  return (
    <Sheet open={open} onClose={onClose} title={t('createOrder')}>
      <ol className="order-steps" aria-label={t('createOrder')}>
        <li className={step === 1 ? 'on' : 'done'}><span>1</span>{t('stepCustomer')}</li>
        <li className={step === 2 ? 'on' : ''}><span>2</span>{t('stepReview')}</li>
      </ol>
      {step === 1 ? (
        <form onSubmit={next} noValidate className="stack">
          <div className="order-summary"><span>{pname(product, lang)} × {num(count, lang)}</span><b>{money(products, lang)}</b></div>
          {businesses.length > 1 && (
            <Field id="os-biz" label={t('orderFor')} error={errors.business}>
              <select id="os-biz" value={bizId} onChange={(e) => setBizId(e.target.value)}>{businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
            </Field>
          )}
          <Field id="os-name" label={t('customerName')} error={errors.customer_name}><input id="os-name" value={f.customer_name} onChange={set('customer_name')} autoComplete="off" /></Field>
          <Field id="os-phone" label={t('customerPhone')} error={errors.customer_phone}><input id="os-phone" value={f.customer_phone} onChange={set('customer_phone')} inputMode="tel" dir="ltr" placeholder="01012345678" /></Field>
          <Field id="os-gov" label={t('city')} error={errors.governorate} hint={rate ? t('shippingTo', { a: money(rate.fee, lang) }) : undefined}>
            <select id="os-gov" value={f.governorate} onChange={set('governorate')}>
              {GOVERNORATES.filter(([en]) => active.some((r) => r.governorate === en)).map(([en, ar]) => <option key={en} value={en}>{lang === 'ar' ? ar : en}</option>)}
            </select>
          </Field>
          <Field id="os-addr" label={t('address')} error={errors.address}><textarea id="os-addr" rows="2" value={f.address} onChange={set('address')} placeholder={t('addressHint')} /></Field>
          <Field id="os-opts" label={t('productOptions')} hint={t('productOptionsHint')}><input id="os-opts" value={f.product_options} onChange={set('product_options')} maxLength={200} /></Field>
          <Field id="os-notes" label={t('notes')}><input id="os-notes" value={f.notes} onChange={set('notes')} placeholder={t('notesHint')} /></Field>
          <button type="submit" className="btn btn-primary block">{t('nextReview')}</button>
        </form>
      ) : (
        <div className="stack">
          <div className="review-who">
            <div><b>{f.customer_name}</b><span className="muted small" dir="ltr">{phone}</span><span className="muted small">{govName(f.governorate)} · {f.address}</span>{f.product_options.trim() && <span className="small">{t('productOptions')}: {f.product_options}</span>}</div>
            <button type="button" className="ink-link dark" onClick={() => setStep(1)}>{t('edit')}</button>
          </div>
          <div className="two-col">
            <Field id="os-price" label={t('pricePerPiece')} error={errors.price} hint={t('minIs', { p: money(product.min_price, lang) })}>
              <input id="os-price" type="number" inputMode="numeric" min={product.min_price} value={unit} onChange={(e) => { setUnit(e.target.value); setErrors({}); }} />
            </Field>
            <Field id="os-qty" label={t('quantity')}>
              <div className="stepper">
                <button type="button" onClick={() => setCount(Math.max(1, count - 1))} aria-label="−">−</button>
                <output id="os-qty">{num(count, lang)}</output>
                <button type="button" onClick={() => setCount(Math.min(20, count + 1))} aria-label="+">+</button>
              </div>
            </Field>
          </div>
          <dl className="kv sum-kv">
            <dt>{t('productsTotal')}</dt><dd>{money(products, lang)}</dd>
            <dt>{t('shippingFee')} ({govName(f.governorate)})</dt><dd>{money(shipping, lang)}</dd>
            <dt className="strong">{t('collectTotal')}</dt><dd className="strong">{money(products + shipping, lang)}</dd>
          </dl>
          <dl className="kv sum-kv">
            {fee > 0 && <><dt>{t('profitBeforeFee')}</dt><dd>{money(gross, lang)}</dd><dt>{t('forsaFeeLine', { p: num(PLAN.feePct, lang) })}</dt><dd>−{money(fee, lang)}</dd></>}
          </dl>
          <div className="profit-box"><span>{t('youKeep')}</span><b>{money(gross - fee, lang)}</b></div>
          {!product.owner_id && plan && !plan.unlocked && <p className="small muted"><Icon name="lock" size={13} /> {t('holdNotice', { h: num(plan.held, lang) })}</p>}
          {serverError && <p className="form-error" role="alert">{serverError}</p>}
          <button type="button" className="btn btn-primary block" disabled={busy} onClick={place}>{busy ? t('loading') : `${t('placeOrder')} · ${money(products + shipping, lang)}`}</button>
        </div>
      )}
    </Sheet>
  );
}

// ---------- New order from the Orders tab: business → one of ITS products → the 2-step order form ----------
function NewOrder({ open, data, onClose, onDone }) {
  const { t, lang, profile } = useApp();
  const businesses = data.businesses || [];
  const [bizId, setBizId] = useState('');
  const [product, setProduct] = useState(null);
  const { data: products } = useLoad(() => (open ? api.listProducts() : Promise.resolve(null)), [open]);
  useEffect(() => { if (open) { setProduct(null); setBizId(businesses.length === 1 ? businesses[0].id : ''); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;
  const biz = businesses.find((b) => b.id === bizId);
  const mine = biz ? (products || []).filter((p) => biz.product_ids.includes(p.id)) : [];
  if (product && biz) {
    return <OrderSheet open onClose={() => setProduct(null)} product={product} price={product.suggested_price} qty={1} businesses={[biz]} plan={planState(profile, data.orders)} onDone={onDone} />;
  }
  return (
    <Sheet open onClose={onClose} title={t('newOrder')}>
      {businesses.length === 0 ? (
        <div className="stack"><p>{t('createBizFirst')}</p><Button block onClick={() => go('/business')}>{t('createBusiness')}</Button></div>
      ) : (
        <div className="stack">
          {businesses.length > 1 && (
            <>
              <p className="small muted">{t('chooseBusiness')}</p>
              <div className="chips" role="group" aria-label={t('chooseBusiness')}>
                {businesses.map((b) => <button type="button" key={b.id} className="chip" aria-pressed={b.id === bizId} onClick={() => setBizId(b.id)}>{b.name}</button>)}
              </div>
            </>
          )}
          {biz && (!products ? <Spinner /> : mine.length === 0 ? (
            <div className="card empty"><p>{t('addProductFirst')}</p><Button onClick={() => go('/products')}>{t('addProducts')}</Button></div>
          ) : (
            <>
              <p className="small muted">{t('chooseProduct')}</p>
              <div className="list">
                {mine.map((p) => (
                  <button type="button" key={p.id} className="order-row pick-product" onClick={() => setProduct(p)}>
                    <img src={imgSrc(p.image_url)} alt="" />
                    <div className="or-main"><b>{pname(p, lang)}</b><span className="muted small">{t('minIs', { p: money(p.min_price, lang) })}</span></div>
                    <Icon name="chevron" size={16} />
                  </button>
                ))}
              </div>
            </>
          ))}
        </div>
      )}
    </Sheet>
  );
}

// ---------- Orders ----------
// Where the order is now: Placed → Confirmed → Shipped → Delivered (returned / cancelled shown as an end note).
const TRACK = ['pending', 'confirmed', 'shipped', 'delivered'];
function OrderTracker({ o }) {
  const { t } = useApp();
  const at = TRACK.indexOf(o.status);
  if (at < 0) return <p className={`track-end track-${o.status}`}>{t(`track_${o.status}`)}</p>;
  return (
    <div className="track">
      <ol aria-label={t('orderProgress')}>
        {TRACK.map((s, i) => <li key={s} className={i < at ? 'done' : i === at ? 'on' : ''} aria-current={i === at ? 'step' : undefined}><i />{t(`track_step_${s}`)}</li>)}
      </ol>
      <p className="small muted">{t(o.status === 'delivered' && o.profit_locked ? 'track_delivered_locked' : `track_${o.status}`)}</p>
    </div>
  );
}

export function OrderRow({ o, onClick }) {
  const { t, lang } = useApp();
  return (
    <button type="button" className="order-row" onClick={onClick || (() => go(`/orders/${o.id}`))}>
      <img src={imgSrc(o.products?.image_url)} alt="" />
      <div className="or-main">
        <b>{pname(o.products, lang)}</b>
        <span className="muted small">{t('orderNo', { n: o.order_no })} · {date(o.created_at, lang)}{o.source === 'website' ? ` · ${t('fromWebsite')}` : o.source === 'shopify' ? ` · ${t('fromShopify')}` : ''}</span>
      </div>
      <div className="or-side"><StatusPill status={o.status} /><span className={o.status === 'cancelled' || o.status === 'returned' ? 'muted small' : 'earn small'}>{o.status === 'delivered' && o.profit_locked ? <><Icon name="lock" size={12} /> </> : '+'}{money(orderPayout(o), lang)}</span></div>
    </button>
  );
}

const STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'returned', 'cancelled'];

export function Orders({ data, openId, reload, notify, onOrdered }) {
  const { t, lang } = useApp();
  const [filter, setFilter] = useState('all');
  const creating = openId === 'new';
  const [confirming, setConfirming] = useState(false);
  const list = data.orders.filter((o) => filter === 'all' || o.status === filter);
  const current = data.orders.find((o) => o.id === openId);
  async function cancel() {
    try { await api.cancelOrder(current.id); setConfirming(false); notify(t('status_cancelled')); reload(); }
    catch (err) { notify(err.message); }
  }
  return (
    <div className="screen">
      <Header title={t('orders')} right={<button type="button" className="btn btn-primary small new-order-btn" onClick={() => go('/orders/new')}>+ {t('newOrder')}</button>} />
      <ReviewBanner data={data} onDone={reload} notify={notify} />
      <div className="chips scroll" role="group">
        <button type="button" className="chip" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>{t('all')}</button>
        {STATUSES.map((s) => <button type="button" key={s} className="chip" aria-pressed={filter === s} onClick={() => setFilter(s)}>{t(`status_${s}`)}</button>)}
      </div>
      {data.orders.length === 0 ? (
        <div className="card empty"><p>{t('noOrdersYet')}</p><Button onClick={() => go('/orders/new')}>+ {t('newOrder')}</Button><button type="button" className="link-btn small" onClick={() => go('/products')}>{t('browse')}</button></div>
      ) : list.length === 0 ? <div className="card empty"><p>{t('noOrdersFilter')}</p></div>
        : <div className="list">{list.map((o) => <OrderRow key={o.id} o={o} />)}</div>}
      <NewOrder open={creating} data={data} onClose={() => go('/orders')} onDone={(o) => onOrdered?.(o)} />
      <Sheet open={Boolean(current)} onClose={() => { setConfirming(false); go('/orders'); }} title={current ? t('orderNo', { n: current.order_no }) : ''}>
        {current && (
          <div className="stack">
            <div className="row-between"><b>{pname(current.products, lang)} × {num(current.quantity, lang)}</b><StatusPill status={current.status} /></div>
            {(current.source === 'website' || current.source === 'shopify') && <span className="src-tag"><Icon name="globe" size={13} /> {t(current.source === 'shopify' ? 'fromShopify' : 'fromWebsite')}</span>}
            <OrderTracker o={current} />
            <dl className="kv">
              <dt>{t('yourPrice')}</dt><dd>{money(current.unit_price, lang)}</dd>
              {orderFee(current) > 0 && <><dt>{t('profitBeforeFee')}</dt><dd>{money(orderGross(current), lang)}</dd><dt>{t('forsaFeeLine', { p: num(Number(current.fee_pct), lang) })}</dt><dd>−{money(orderFee(current), lang)}</dd></>}
              <dt>{t('youKeep')}</dt><dd className="earn">{money(orderProfit(current), lang)}{current.status === 'delivered' && current.profit_locked ? ` · ${t('locked')}` : ''}</dd>
              {orderCostBack(current) > 0 && <><dt>{t('costBack')}</dt><dd className="earn">+{money(orderCostBack(current), lang)}</dd><dt className="strong">{t('forsaPaysYou')}</dt><dd className="strong earn">{money(orderPayout(current), lang)}</dd></>}
              <dt>{t('customerName')}</dt><dd>{current.customer_name}</dd>
              <dt>{t('customerPhone')}</dt><dd dir="ltr">{current.customer_phone}</dd>
              <dt>{t('address')}</dt><dd>{current.address}, {lang === 'ar' ? (GOVERNORATES.find((g) => g[0] === current.governorate)?.[1] || current.governorate) : current.governorate}</dd>
              {current.product_options ? <><dt>{t('productOptions')}</dt><dd>{current.product_options}</dd></> : null}
              <dt>{t('shippingFee')}</dt><dd>{money(current.shipping_fee || 0, lang)}</dd>
              <dt>{t('collectTotal')}</dt><dd><b>{money(current.unit_price * current.quantity + (current.shipping_fee || 0), lang)}</b></dd>
              {current.notes ? <><dt>{t('notes')}</dt><dd>{current.notes}</dd></> : null}
            </dl>
            {current.own_order && <p className="small muted">{t('ownOrder')}</p>}
            {current.status === 'pending' && (confirming ? (
              <div className="card warn stack"><p>{t('cancelConfirm')}</p><div className="row"><Button variant="danger" small onClick={cancel}>{t('yesCancel')}</Button><Button variant="ghost" small onClick={() => setConfirming(false)}>{t('keep')}</Button></div></div>
            ) : <Button variant="ghost" block onClick={() => setConfirming(true)}>{t('cancelOrder')}</Button>)}
          </div>
        )}
      </Sheet>
    </div>
  );
}

// ---------- Earnings ----------
export function Earnings({ data }) {
  const { t, lang, profile } = useApp();
  const sum = earningsSummary(data.orders, data.payouts);
  return (
    <div className="screen">
      <Header title={t('earnings')} back="/home" />
      <div className="ink-card">
        <span className="eyebrow">{t('balance')}</span>
        <b className="big">{money(sum.balance, lang)}</b>
        <small>{profile.payout_method ? t('paidTo', { m: t(`pm_${profile.payout_method}`) }) : t('paidWeekly')}</small>
      </div>
      {!profile.payout_method && <button type="button" className="card link-card" onClick={() => go('/more')}><span className="svc-icon"><Icon name="bank" /></span><div><b>{t('addPayout')}</b><p className="muted small">{t('payoutMissing')}</p></div><Icon name="chevron" size={16} /></button>}
      <div className="stats two">
        <div className="stat"><span>{t('totalEarned')}</span><b>{money(sum.earned, lang)}</b></div>
        <div className="stat"><span>{t('lockedProfit')}</span><b>{money(sum.locked, lang)}</b>{sum.locked > 0 && <span className="note">{t('lockedNote')}</span>}</div>
        <div className="stat"><span>{t('pendingEarn')}</span><b>{money(sum.onTheWay, lang)}</b></div>
        <div className="stat"><span>{t('forsaFee')}</span><b>{money(sum.fees, lang)}</b><span className="note">{t('feePctNote', { p: num(PLAN.feePct, lang) })}</span></div>
        {sum.costBack > 0 && <div className="stat"><span>{t('costBack')}</span><b>{money(sum.costBack, lang)}</b><span className="note">{t('costBackNote')}</span></div>}
      </div>
      <p className="muted small">{t('earnedNote')}</p>
      <div className="section-head"><h2>{t('payouts')}</h2></div>
      {data.payouts.length === 0 ? <div className="card empty"><p>{t('noPayouts')}</p></div> : (
        <div className="list">
          {data.payouts.map((p) => (
            <div key={p.id} className="order-row static">
              <Icon name="wallet" />
              <div className="or-main"><b>{money(p.amount, lang)}</b><span className="muted small">{date(p.paid_at, lang)} · {t(`pm_${p.method}`)}</span></div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
