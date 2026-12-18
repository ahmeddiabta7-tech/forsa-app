// Forsa AI mentor: one personal mentor per business. It shows where the seller stands, watches the numbers, gives up to
// 3 steps for the week, studies every product the seller added (any product), and remembers what it learned about the business.
import React, { useCallback, useEffect, useState } from 'react';
import { useApp, Header, Icon, Spinner, ErrorBox, Button, Field, Sheet, go, money, num, date, pname, imgSrc, latinDigits } from '../core.jsx';
import { STAGES, PROFILE, SKIP_REASONS, cleanProfile, profileReady, stageOf, watch, nextSeasons, productMath, goalMath } from '../lib/mentor-core.js';
import * as api from '../lib/api.js';

const bizOrders = (data, id) => (data.orders || []).filter((o) => o.business_id === id);
const bizCosts = (data, id) => (data.expenses || []).filter((x) => x.business_id === id);
const avgProfit = (orders) => {
  const d = orders.filter((o) => o.status === 'delivered');
  const n = d.reduce((s, o) => s + (Number(o.quantity) || 1), 0);
  return n ? d.reduce((s, o) => s + (o.unit_price - o.wholesale_price) * (Number(o.quantity) || 1) * (1 - (Number(o.fee_pct) || 0) / 100), 0) / n : 0;
};

function useMentor(businessId) {
  const [d, setD] = useState(null);
  const [error, setError] = useState(null);
  const load = useCallback(() => { setError(null); return api.mentorData(businessId).then(setD).catch(setError); }, [businessId]);
  useEffect(() => { setD(null); load(); }, [load]);
  return { d, setD, error, load };
}

const ErrNote = ({ code }) => {
  const { t, lang } = useApp();
  if (!code) return null;
  return <p className={`ai-notice${code === 'limit' ? '' : ' down'}`} role="alert">{code === 'limit' ? t('mtLimit', { n: num(api.MENTOR_DAILY_LIMIT, lang) }) : t('aiDown')}</p>;
};
const Thinking = ({ text }) => <p className="ai-thinking" role="status"><span className="ai-dots" aria-hidden="true"><i /><i /><i /></span>{text}</p>;

// ---------- Card inside My Business ----------
export function MentorCard({ business, data }) {
  const { t, lang } = useApp();
  const st = stageOf({ orders: bizOrders(data, business.id), products: business.product_ids.length });
  return (
    <button type="button" className="mt-hero link" onClick={() => go(`/mentor/${business.id}`)}>
      <span className="mt-top"><Icon name="sparkle" size={18} /><span>{t('mtTitle')}</span><Icon name="chevron" size={16} /></span>
      <b>{t(`stage_${st.stage}`)}</b>
      <span className="mt-sub">{t('mtCardSub')}</span>
      <StageBar index={st.index} label={t('mtStageOf', { a: num(st.index + 1, lang), b: num(STAGES.length, lang) })} />
    </button>
  );
}
function StageBar({ index, label }) {
  return <span className="mt-stage"><span className="mt-bar" aria-hidden="true">{STAGES.map((s, i) => <i key={s} className={i <= index ? 'on' : ''} />)}</span><span className="mt-sub">{label}</span></span>;
}

// ---------- Mentor screen ----------
export function MentorPage({ bizId, productId, data, notify }) {
  const { t, lang, profile } = useApp();
  const businesses = data.businesses || [];
  const current = businesses.find((b) => b.id === bizId) || businesses[0];
  const [products, setProducts] = useState(null);
  useEffect(() => { api.listProducts({ all: false }).then(setProducts).catch(() => setProducts([])); }, []);
  const m = useMentor(current?.id || 'none');
  if (!current) {
    return (
      <div className="screen"><Header title={t('mtTitle')} back="/business" />
        <div className="card empty"><p>{t('mtNoBiz')}</p><Button onClick={() => go('/business')}>{t('createBusiness')}</Button></div></div>
    );
  }
  const mine = (products || []).filter((p) => current.product_ids.includes(p.id));
  if (productId) {
    const p = mine.find((x) => x.id === productId);
    if (!products || (!m.d && !m.error)) return <div className="screen"><Header title={t('mtStudy')} back={`/mentor/${current.id}`} /><Spinner /></div>;
    if (!p) return <div className="screen"><Header title={t('mtStudy')} back={`/mentor/${current.id}`} /><div className="card empty"><p>{t('mtNotInBiz')}</p></div></div>;
    return <StudyPage product={p} business={current} m={m} notify={notify} />;
  }
  const orders = bizOrders(data, current.id);
  const st = stageOf({ orders, products: current.product_ids.length });
  const signs = watch({ orders, expenses: bizCosts(data, current.id), products: mine, payoutMissing: !profile.payout_method });
  return (
    <div className="screen">
      <Header title={t('mtTitle')} back={`/business/${current.id}`} />
      {businesses.length > 1 && (
        <div className="chips scroll" role="group">
          {businesses.map((b) => <button type="button" key={b.id} className="chip" aria-pressed={b.id === current.id} onClick={() => go(`/mentor/${b.id}`)}>{b.name}</button>)}
        </div>
      )}
      <section className="mt-hero" aria-label={t('mtWhere')}>
        <span className="mt-sub">{current.name}</span>
        <b>{t(`stage_${st.stage}`)}</b>
        <p>{t(`stage_${st.stage}_d`)}</p>
        <StageBar index={st.index} label={t('mtStageOf', { a: num(st.index + 1, lang), b: num(STAGES.length, lang) })} />
      </section>
      {m.error ? <ErrorBox error={m.error} onRetry={m.load} /> : !m.d || !products ? <Spinner /> : (
        <MentorBody key={current.id} business={current} products={mine} orders={orders} signs={signs} m={m} notify={notify} />
      )}
    </div>
  );
}

function MentorBody({ business, products, orders, signs, m, notify }) {
  const { t, lang } = useApp();
  const { d, setD } = m;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [edit, setEdit] = useState(false);
  const [skip, setSkip] = useState(null);
  const known = d.known || {};
  const answers = cleanProfile(known.answers || {});
  const ready = profileReady(answers);
  const plan = known.plan || {};
  const open = d.tasks.filter((k) => k.status === 'open');
  const closed = d.tasks.filter((k) => ['done', 'skipped'].includes(k.status));
  const thisPlan = plan.made_at ? d.tasks.filter((k) => new Date(k.created_at) >= new Date(new Date(plan.made_at).getTime() - 6e4)) : [];
  const old = plan.made_at && Date.now() - new Date(plan.made_at).getTime() > 7 * 864e5;
  const perPiece = avgProfit(orders) || (products[0] ? productMath(products[0], products[0].suggested_price).profit : 0);
  const goal = goalMath(answers.goal_egp, perPiece);
  const seasons = nextSeasons(Date.now(), 1);

  async function makePlan() {
    setBusy(true); setErr('');
    try {
      const r = await api.makeMentorPlan({ businessId: business.id, lang });
      setD((x) => ({ ...x, known: { ...(x.known || {}), plan: r.plan }, left: r.remaining, tasks: [...r.tasks, ...x.tasks.filter((k) => k.status !== 'open')] }));
    } catch (e) { setErr(e.code === 'limit' ? 'limit' : 'down'); } finally { setBusy(false); }
  }
  async function decide(k, status, reason) {
    setSkip(null);
    try { const r = await api.setMentorTask(k.id, status, reason); setD((x) => ({ ...x, tasks: x.tasks.map((y) => (y.id === k.id ? { ...y, ...r } : y)) })); if (status === 'done') notify(t('mtDoneToast')); }
    catch (e) { notify(e.message); }
  }
  async function forget(i) {
    const memory = (known.memory || []).filter((_, j) => j !== i);
    try { await api.saveMentorProfile(business.id, { memory }); setD((x) => ({ ...x, known: { ...x.known, memory } })); } catch (e) { notify(e.message); }
  }
  return (
    <>
      {!ready ? (
        <section className="card">
          <h3>{t('mtKnowTitle')}</h3><p className="small muted">{t('mtKnowSub')}</p>
          <ProfileForm business={business} answers={answers} onSaved={(a) => setD((x) => ({ ...x, known: { ...(x.known || {}), answers: a } }))} />
        </section>
      ) : null}

      {signs.length > 0 && (
        <section className="stack">
          <div className="section-head"><h2>{t('mtWatch')}</h2></div>
          <div className="mt-signs">{signs.slice(0, 4).map((s) => <p key={s.code} className={`mt-sign ${s.level}`}><Icon name={s.level === 'good' ? 'check' : 'alert'} size={16} /><span>{t(`watch_${s.code}`, Object.fromEntries(Object.entries(s.vars).map(([k, v]) => [k, num(v, lang)])))}</span></p>)}</div>
        </section>
      )}

      <section className="stack" aria-labelledby="mt-plan">
        <div className="section-head"><h2 id="mt-plan">{t('mtPlan')}</h2>{plan.made_at && <span className="muted small">{date(plan.made_at, lang)}</span>}</div>
        {busy ? <div className="card"><Thinking text={t('mtPlanning')} /></div> : plan.made_at ? (
          <>
            <div className="card">
              {plan.focus && <h3 dir="auto">{plan.focus}</h3>}
              {plan.review && <p className="small" dir="auto">{plan.review}</p>}
              {plan.target && <p className="mt-target" dir="auto"><Icon name="target" size={16} /><span>{plan.target}</span></p>}
            </div>
            {thisPlan.map((k) => <TaskCard key={k.id} task={k} onDone={() => decide(k, 'done')} onSkip={() => setSkip(k)} onUndo={() => decide(k, 'open')} />)}
          </>
        ) : <p className="muted small">{t('mtPlanIntro')}</p>}
        <ErrNote code={err} />
        {!busy && <Button block variant={plan.made_at && open.length && !old ? 'ghost' : 'primary'} onClick={makePlan} disabled={d.left === 0}>{!plan.made_at ? t('mtMakePlan') : old || !open.length ? t('mtNextPlan') : t('mtNewPlan')}</Button>}
      </section>

      <section className="stack">
        <div className="section-head"><h2>{t('mtProducts')}</h2></div>
        {products.length === 0 ? <div className="card empty"><p>{t('noBizProducts')}</p><Button onClick={() => go('/products')}>{t('addProducts')}</Button></div> : (
          <div className="list">
            {products.map((p) => {
              const s = d.studies.find((x) => x.product_id === p.id);
              return (
                <button type="button" key={p.id} className="order-row" onClick={() => go(`/mentor/${business.id}/${p.id}`)}>
                  <img src={imgSrc(p.image_url)} alt="" />
                  <div className="or-main"><b>{pname(p, lang)}</b><span className="muted small">{s ? t('mtStudied') : t('mtNotStudied')}</span></div>
                  {s ? <span className={`pill ${s.study.fit === 'weak' ? 'pill-pending' : 'pill-delivered'}`}>{t(`mfit_${s.study.fit}`)}</span> : <Icon name="chevron" size={16} />}
                </button>
              );
            })}
          </div>
        )}
      </section>

      <button type="button" className="order-row ai-row" onClick={() => go(`/advisor/${business.id}`)}>
        <span className="svc-icon small ai-badge"><Icon name="chat" size={18} /></span>
        <div className="or-main"><b>{t('mtAsk')}</b><span className="muted small">{t('mtAskSub')}</span></div><Icon name="chevron" size={16} />
      </button>

      {ready && (
        <section className="card">
          <div className="row-between"><h3>{t('mtKnows')}</h3><button type="button" className="link-btn" onClick={() => setEdit(true)}>{t('mtEdit')}</button></div>
          {goal && <p className="small">{t('mtGoal', { g: money(answers.goal_egp, lang), m: num(goal.month, lang), w: num(goal.week, lang) })}</p>}
          <p className="small muted">{[t(`exp_${answers.experience}`), t(`time_${answers.time}`), t(`bud_${answers.budget}`)].join(' · ')}</p>
          {(known.memory || []).length > 0 && <ul className="mt-memory">{known.memory.map((x, i) => <li key={x}><span dir="auto">{x}</span><button type="button" className="icon-btn small" aria-label={t('mtForget')} onClick={() => forget(i)}><Icon name="close" size={14} /></button></li>)}</ul>}
        </section>
      )}
      {seasons[0] && <p className="muted small">{t('mtSeason', { s: t(`season_${seasons[0].key}`), n: num(seasons[0].days, lang) })}</p>}

      {closed.length > 0 && (
        <section className="stack">
          <div className="section-head"><h2>{t('mtHistory')}</h2></div>
          <div className="card mt-history">{closed.slice(0, 8).map((k) => {
            const after = orders.filter((o) => o.status !== 'cancelled' && new Date(o.created_at) >= new Date(k.closed_at) && new Date(o.created_at) - new Date(k.closed_at) < 7 * 864e5).length;
            return <div key={k.id} className="row-between small"><span dir="auto">{k.title}</span><span className="muted">{k.status === 'done' ? (after ? t('mtAfter', { n: num(after, lang) }) : t('mtDone')) : t('mtSkipped')}</span></div>;
          })}</div>
        </section>
      )}
      <p className="muted small">{t('mtPrivacy')}</p>

      <Sheet open={edit} onClose={() => setEdit(false)} title={t('mtKnowTitle')}>
        <ProfileForm business={business} answers={answers} onSaved={(a) => { setD((x) => ({ ...x, known: { ...(x.known || {}), answers: a } })); setEdit(false); notify(t('saved')); }} />
      </Sheet>
      <Sheet open={Boolean(skip)} onClose={() => setSkip(null)} title={t('mtWhySkip')}>
        <p className="muted small">{t('mtWhySkipSub')}</p>
        <div className="stack">{SKIP_REASONS.map((r) => <Button key={r} block variant="ghost" onClick={() => decide(skip, 'skipped', r)}>{t(`skip_${r}`)}</Button>)}</div>
      </Sheet>
    </>
  );
}

function TaskCard({ task, onDone, onSkip, onUndo }) {
  const { t } = useApp();
  const [more, setMore] = useState(false);
  const isOpen = task.status === 'open';
  return (
    <article className={`card mt-task${isOpen ? '' : ' closed'}`}>
      <span className="muted small">{t(`place_${task.tactic}`)}</span>
      <h3 dir="auto">{task.title}</h3>
      {isOpen ? (
        <>
          {task.why && <p className="small" dir="auto">{task.why}</p>}
          {more && <p className="mt-how" dir="auto">{task.how}</p>}
          <div className="row mt-actions">
            <Button small onClick={onDone}>{t('mtDone')}</Button>
            <Button small variant="ghost" onClick={() => setMore(!more)} aria-expanded={more}>{t(more ? 'mtHideHow' : 'mtHow')}</Button>
            <button type="button" className="link-btn" onClick={onSkip}>{t('mtSkip')}</button>
          </div>
        </>
      ) : <div className="row-between"><span className="muted small">{t(task.status === 'done' ? 'mtDone' : 'mtSkipped')}</span><button type="button" className="link-btn" onClick={onUndo}>{t('mtUndo')}</button></div>}
    </article>
  );
}

// 5 quick taps + a goal. No free text, nothing private.
function ProfileForm({ business, answers, onSaved }) {
  const { t } = useApp();
  const [f, setF] = useState(answers);
  const [goal, setGoal] = useState(answers.goal_egp ? String(answers.goal_egp) : '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const one = (k, v) => setF({ ...f, [k]: v });
  const many = (k, v) => { const cur = f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k].filter((x) => x !== 'none' && v !== 'none'), v]; setF({ ...f, [k]: cur }); };
  const group = (k, label, pre, multi) => (
    <div className="field" key={k}><span className="mt-label" id={`mt-${k}`}>{label}</span>
      <div className="opt-chips" role={multi ? 'group' : 'radiogroup'} aria-labelledby={`mt-${k}`}>
        {PROFILE[k].map((v) => { const on = multi ? f[k].includes(v) : f[k] === v; return <button type="button" key={v} className="chip" role={multi ? 'checkbox' : 'radio'} aria-checked={on} onClick={() => (multi ? many(k, v) : one(k, v))}>{t(`${pre}_${v}`)}</button>; })}
      </div></div>
  );
  async function save(e) {
    e.preventDefault();
    const a = cleanProfile({ ...f, goal_egp: latinDigits(goal).replace(/\D/g, '') });
    if (!profileReady(a)) { setErr(t('mtNeedThree')); return; }
    setBusy(true); setErr('');
    try { await api.saveMentorProfile(business.id, { answers: a }); onSaved(a); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }
  return (
    <form className="stack" onSubmit={save} noValidate>
      {group('experience', t('mtQExp'), 'exp')}
      {group('time', t('mtQTime'), 'time')}
      {group('budget', t('mtQBudget'), 'bud')}
      {group('channels', t('mtQChannels'), 'ch', true)}
      {group('reach', t('mtQReach'), 'reach', true)}
      <Field id="mt-goal" label={t('mtQGoal')}><input id="mt-goal" inputMode="numeric" dir="ltr" maxLength={8} placeholder="3000" value={goal} onChange={(e) => setGoal(e.target.value)} /></Field>
      {err && <p className="form-error" role="alert">{err}</p>}
      <button type="submit" className="btn btn-primary block" disabled={busy}>{busy ? t('loading') : t('save')}</button>
    </form>
  );
}

// ---------- Product study ----------
function CopyBlock({ text, label, notify }) {
  const { t } = useApp();
  async function copy() { try { await navigator.clipboard.writeText(text); notify(t('copied')); } catch { notify(t('copyFailed')); } }
  if (!text) return null;
  return <div className="mt-copy"><div className="row-between"><b className="small">{label}</b><button type="button" className="link-btn" onClick={copy}>{t('mtCopy')}</button></div><p dir="auto">{text}</p></div>;
}

function StudyPage({ product, business, m, notify }) {
  const { t, lang } = useApp();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const studies = (m.d?.studies || []).filter((x) => x.product_id === product.id);
  const row = studies.find((x) => x.lang === lang) || studies[0];
  const s = row?.study;
  async function run() {
    setBusy(true); setErr('');
    try {
      const r = await api.studyProduct({ businessId: business.id, productId: product.id, lang });
      m.setD((x) => ({ ...x, left: r.remaining, studies: [r.study, ...x.studies.filter((y) => !(y.product_id === product.id && y.lang === lang))] }));
      window.scrollTo(0, 0);
    } catch (e) { setErr(e.code === 'limit' ? 'limit' : 'down'); } finally { setBusy(false); }
  }
  const at = productMath(product, s?.price?.recommended || product.suggested_price);
  const links = (row?.sources || []).filter((x) => x.url); const searches = (row?.sources || []).filter((x) => x.search);
  return (
    <div className="screen">
      <Header title={t('mtStudy')} back={`/mentor/${business.id}`} />
      <div className="order-row static"><img src={imgSrc(product.image_url)} alt="" /><div className="or-main"><b>{pname(product, lang)}</b><span className="muted small">{t('mtProfitAt', { p: money(at.profit, lang), s: money(at.price, lang) })}</span></div></div>
      {m.error && <ErrorBox error={m.error} onRetry={m.load} />}
      {busy ? <div className="card"><Thinking text={t('mtStudying')} /><ul className="own-steps"><li>{t('mtStudy1')}</li><li>{t('mtStudy2')}</li><li>{t('mtStudy3')}</li></ul></div> : !s ? (
        <div className="card"><h3>{t('mtStudyIntroT')}</h3><p className="small">{t('mtStudyIntro')}</p><ErrNote code={err} /><Button block onClick={run}>{t('mtStudyBtn')}</Button></div>
      ) : (
        <>
          <section className="card">
            <span className={`pill ${s.fit === 'weak' ? 'pill-pending' : 'pill-delivered'} mt-fit`}>{t(`mfit_${s.fit}`)}</span>
            <p dir="auto"><b>{s.verdict}</b></p>
            {s.from_experience && <p className="small muted" dir="auto">{s.from_experience}</p>}
          </section>
          <section className="card"><h3>{t('mtBuyer')}</h3><p className="small" dir="auto">{s.buyer.who}</p><p className="small" dir="auto">{s.buyer.why}</p>{s.buyer.not_for && <p className="small muted" dir="auto">{t('mtNotFor')} {s.buyer.not_for}</p>}</section>
          <section className="card">
            <h3>{t('mtPrice')}</h3>
            <div className="stats two">
              <div className="stat static"><span>{t('mtSellAt')}</span><b>{money(at.price, lang)}</b><span className="note">{t('mtEarnEach', { p: money(at.profit, lang) })}</span></div>
              <div className="stat static"><span>{t('mtMarket')}</span><b>{s.price.market_low ? `${num(s.price.market_low, lang)} – ${num(s.price.market_high, lang)}` : '—'}</b><span className="note">{t(s.price.market_low ? 'mtMarketNote' : 'mtNoMarket')}</span></div>
            </div>
            {s.price.advice && <p className="small" dir="auto">{s.price.advice}</p>}
          </section>
          <section className="stack"><div className="section-head"><h2>{t('mtPlaces')}</h2></div>
            {s.places.map((x) => <article key={x.place} className="card mt-place"><div className="row-between"><h3>{t(`place_${x.place}`)}</h3><span className={`pill ${x.fit === 'best' ? 'pill-delivered' : 'pill-confirmed'}`}>{t(`pfit_${x.fit}`)}</span></div><p className="small" dir="auto">{x.why}</p><p className="small" dir="auto"><b>{t('mtFirstStep')}</b> {x.first_step}</p></article>)}
          </section>
          {s.first_steps.length > 0 && <section className="card"><h3>{t('mtSteps')}</h3><ol className="mt-steps">{s.first_steps.map((x) => <li key={x} dir="auto">{x}</li>)}</ol></section>}
          <section className="card"><h3>{t('mtMessages')}</h3>
            <CopyBlock label={t('mtMsgWa')} text={s.messages.whatsapp} notify={notify} />
            <CopyBlock label={t('mtMsgPost')} text={s.messages.post} notify={notify} />
            <CopyBlock label={t('mtMsgHooks')} text={s.messages.hooks.join('\n')} notify={notify} />
          </section>
          {s.objections.length > 0 && <section className="card"><h3>{t('mtObjections')}</h3>{s.objections.map((x) => <div key={x.says} className="mt-obj"><b className="small" dir="auto">{x.says}</b><p className="small" dir="auto">{x.answer}</p></div>)}</section>}
          {s.risks.length > 0 && <section className="card"><h3>{t('mtRisks')}</h3><ul className="mt-steps">{s.risks.map((x) => <li key={x} dir="auto">{x}</li>)}</ul></section>}
          {(s.grow || s.season) && <section className="card"><h3>{t('mtGrow')}</h3>{s.grow && <p className="small" dir="auto">{s.grow}</p>}{s.season && <p className="small" dir="auto">{s.season}</p>}</section>}
          {(links.length > 0 || searches.length > 0) && (
            <section className="card"><h3>{t('mtSources')}</h3>
              <ul className="mt-steps">{links.map((x) => <li key={x.url}><a href={x.url} target="_blank" rel="noopener noreferrer">{x.title || 'web'}</a></li>)}</ul>
              {searches.length > 0 && <div className="opt-chips">{searches.map((x) => <a key={x.search} className="chip" dir="auto" href={`https://www.google.com/search?q=${encodeURIComponent(x.search)}`} target="_blank" rel="noopener noreferrer">{x.search}</a>)}</div>}
            </section>
          )}
          <p className="muted small">{t('mtStudiedOn', { d: date(row.updated_at, lang) })}</p>
          <ErrNote code={err} />
          <Button block variant="ghost" onClick={run} disabled={m.d?.left === 0}>{t(row.lang === lang ? 'mtStudyAgain' : 'mtStudyLang')}</Button>
        </>
      )}
    </div>
  );
}
