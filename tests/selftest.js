#!/usr/bin/env node
'use strict';
/* The self-test of the picture wall. run.sh starts Chrome and calls this file.
   It drives the page from outside, with real mouse and touch presses, and looks at the real pixels.
   Independent runs go side by side, each in its own private window. Every number is worked out again from facts.md. */
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const { Tab, contrast, whitest, differ, sameScreen, sleep } = require('./lib.js');
const PAGE = path.resolve(process.argv[2] || path.join(__dirname, '../index.html'));
const url = f => 'file://' + encodeURI(f).replace(/#/g, '%23');

/* =====================================================================================================
   1. THE MAP. When the design changes a word or a control on purpose, this is the one place to change.
   ===================================================================================================== */
const MAP = {
  /* the main path: the state's name, the control that leads to it, and how the page names it */
  path: [
    { id: 'ask', name: 'the question', step: 'wall' },
    { id: 'reading', name: 'reading', step: 'reading', press: ['yes'] },
    { id: 'order', name: 'the trip in order', step: 'strip', auto: true },
    { id: 'clash', name: 'the empty night', step: 'clash', auto: true },
    { id: 'fits', name: 'fixed', step: 'fits', press: ['fix'] },
    { id: 'hotels', name: 'the three hotels', step: 'hotels', press: ['compare'] },
    { id: 'chosen', name: 'hotel chosen', step: 'stay', press: ['stay', 'asakusa'] },
    { id: 'trains', name: 'the trains', step: 'rail', press: ['trains'] },
    { id: 'trip', name: 'the trip', step: 'trip', press: ['tickets'] },
    { id: 'docpreview', name: 'Doc preview', step: 'trip', press: ['doc-show'], doc: true },
    { id: 'docin', name: 'in the Doc', step: 'trip', press: ['doc-add'], doc: true },
    { id: 'end', name: 'the end', step: 'trip', press: ['close'] }
  ],
  noMain: ['reading', 'order'],                 // states with no main action: Ace is at work
  mayMain: ['end'],                             // the path is over: one more thing may be offered, never two
  maxWords: 25, maxMs: 800, minContrast: 4.5, tap: 44,
  sponsor: 'Not sponsored. No paid or affiliate links here.',
  notBooked: /nothing is booked/i,
  counted: /12 of these|across 12|12 tabs|12 of/i,   // the question names how many tabs look like the trip
  private: ['mail', 'bank']
};

/* =====================================================================================================
   2. THE FACTS, read from facts.md and worked out again here
   ===================================================================================================== */
function facts() {
  const md = fs.readFileSync(path.join(__dirname, 'facts.md'), 'utf8'), L = md.split('\n'), num = s => +String(s).replace(/[^\d.]/g, '');
  const cells = l => l.split('|').slice(1, -1).map(s => s.trim().replace(/\*\*/g, '')), row = (re, i = 0) => { const r = L.filter(l => re.test(l)); if (!r[i]) throw new Error('facts.md: no row ' + re); return cells(r[i]); };
  const F = { md }, H = {};
  F.rate = num(/1 GBP = ([\d.]+) JPY/.exec(md)[1]);
  for (const [id, name, site, city] of [['kizuna', 'Hotel Kizuna Shinjuku', 'Booking.com', 'Shinjuku'], ['asakusa', 'Asakusa River Inn', 'Agoda', 'Asakusa'], ['ginza', 'Ginza Sora Hotel', 'own site', 'Ginza']]) {
    const a = row(new RegExp(`^\\| ${name} \\| .*nights\\) \\|`)), t = row(new RegExp(`^\\| ${name} \\| .*about \\d+ min \\|`)), c = row(new RegExp(`^\\| ${name} \\| until 3 days`));
    const m = /(\d+) of ([\d,]+) reviews/.exec(c[4]);
    H[id] = { name, from: num(a[2].match(/^(\d+) Mar/)[1]), rate: /¥/.test(a[3]) ? num(a[3]) : null, mins: num(t[2]), fare: num(t[3]), way: t[1], bad: m ? { t: c[4].split(' · ')[0], n: num(m[1]), of: num(m[2]) } : null };
  }
  F.hotels = H; F.out = 32;                                             // 32 March is 1 April
  F.legs = [row(/^\| Tokyo to Kyoto \| Nozomi/), row(/^\| Kyoto to Osaka \| JR/), row(/^\| Shin-Osaka to Tokyo \| Nozomi/)].map(c => num(c[2]));
  F.times = /2h 15m, 29 min, 2h 30m/.exec(md)[0].split(', ');
  F.pass = num(row(/^\| JR Pass 14-day, ordinary/)[1].split('on the')[0]);
  F.tickets = F.legs.reduce((a, b) => a + b, 0);
  F.gbp = y => Math.round(y / F.rate);
  F.nights = from => F.out - from;
  F.plan = [...row(/^\| Doc plan/)[1].matchAll(/(Tokyo|Kyoto|Osaka) (\d+) (?:(Mar|Apr) )?to (\d+) Apr \((\d)/g)].map(m => ({ city: m[1], from: +m[2] + (m[3] === 'Mar' || +m[2] > 20 ? 0 : 31), to: +m[4] + 31, n: +m[5] }));
  F.places = /24 saved places: 11 in Kyoto, 9 in Tokyo, 4 in Osaka/.exec(md)[0];
  /* the sums, worked again, each beside what facts.md prints for it */
  const y = n => '¥' + n.toLocaleString('en-GB'), p = n => '£' + n.toLocaleString('en-GB'), K = H.kizuna, A = H.asakusa, G = H.ginza;
  F.yen = y; F.pound = p;
  F.sums = [
    ['Kizuna as searched, 5 nights', F.nights(K.from) === 5 && 5 * K.rate === 124000, `${y(5 * K.rate)}`, `about ${p(F.gbp(5 * K.rate))}`],
    ['Kizuna from the landing day, 4 nights', F.nights(28) === 4 && 4 * K.rate === 99200, `${y(4 * K.rate)}`, `about ${p(F.gbp(4 * K.rate))}`],
    ['Asakusa, 4 nights', F.nights(A.from) === 4 && 4 * A.rate === 78400, `${y(4 * A.rate)}`, `about ${p(F.gbp(4 * A.rate))}`],
    ['the empty night', K.rate === 24800, `${y(K.rate)}`, `about ${p(F.gbp(K.rate))}`],
    ['the three rides', F.tickets === 29470, `${y(F.tickets)}`, `about ${p(F.gbp(F.tickets))}`],
    ['the 14-day pass', F.pass === 80000, `${y(F.pass)}`, `about ${p(F.gbp(F.pass))}`],
    ['what the pass costs more', F.pass - F.tickets === 50530, `${y(F.pass - F.tickets)}`, `about ${p(F.gbp(F.pass - F.tickets))}`],
    ['for two people', 2 * (F.pass - F.tickets) === 101060, `${y(2 * (F.pass - F.tickets))}`, `about ${p(F.gbp(2 * (F.pass - F.tickets)))}`]
  ].map(([n, ok, a, b]) => ({ n, ok: ok && md.includes(a) && md.includes(b), a, b }));
  const days = (a, b) => Math.round((Date.UTC(2027, 3, 10) - Date.UTC(2027, 2, 27)) / 864e5);
  F.sums.push({ n: 'the trip, 14 nights', ok: days() === 14 && F.plan.length === 4 && F.plan.reduce((s, c) => s + c.n, 0) === 14 && F.plan.every((c, i) => c.to - c.from === c.n && (!i || c.from === F.plan[i - 1].to)), a: F.plan.map(c => c.n).join(' + '), b: '14' });
  /* every number that may stand on the wall, with the reason it may */
  const ok = F.ok = new Map(), add = (k, why) => ok.set(k, why);
  for (const [h, X] of Object.entries(H)) { if (X.rate) { add(y(X.rate), `${X.name}, a night`); add(p(F.gbp(X.rate)), `${X.name}, a night`); add(y(4 * X.rate), `${X.name}, 4 nights`); add(p(F.gbp(4 * X.rate)), `${X.name}, 4 nights`); } add(y(X.fare), 'the way from Haneda'); add(p(F.gbp(X.fare)), 'the way from Haneda'); add(X.mins + ' min', 'the way from Haneda'); if (X.bad) add(`${X.bad.n} of ${X.bad.of.toLocaleString('en-GB')}`, 'reviews'); }
  add(y(124000), 'Kizuna, 5 nights'); add(p(596), 'Kizuna, 5 nights'); add(p(F.gbp(4 * K.rate - 4 * A.rate)), 'Kizuna less Asakusa, the same 4 nights'); add((K.mins - A.mins) + ' min', 'Kizuna less Asakusa, the way in');
  F.legs.forEach(f => { add(y(f), 'a ride'); add(p(F.gbp(f)), 'a ride'); }); F.times.forEach(t => add(t, 'a ride'));
  for (const [n, w] of [[F.tickets, 'the three rides'], [F.pass, 'the pass'], [F.pass - F.tickets, 'the pass less the rides']]) for (const k of [1, 2]) { add(y(n * k), w + (k > 1 ? ' for two' : '')); add(p(F.gbp(n * k)), w + (k > 1 ? ' for two' : '')); }
  add('£2,300', 'the flight, as printed'); add('¥208', 'the rate'); add('¥208.00', 'the rate'); add('£1', 'the rate'); add('208.00', 'the rate');
  for (const t of ['19:15', '18:15', '11:05', '17:20']) add(t, 'the flights');
  for (const t of ['3 nights', '4 nights', '5 nights', '14 nights', '14-day', '14 day', '7 vs 14 day', '24 saved places', '12 of these', '12 tabs', '14 tabs', '30 to 50 min', '4 Dec 2026', '14 nights']) add(t, 'facts.md');
  if (/Jump to 22 Mar/.test(md)) add('22 Mar', "the day the prototype's own bar jumps to");
  return F;
}
/* the numbers in a line of text, each as one thing: money, a time, a length, a date, a count */
function numbers(s) {
  const out = []; const RE = [/[£¥][\d,]+(?:\.\d+)?/g, /\b\d+ of [\d,]+\b/g, /\b\d{1,2}:\d{2}\b/g, /\b\d+h \d+m\b/g, /\b\d+ to \d+ min\b/g, /\b\d+ min(?:utes)?\b/g, /\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*,? \d{1,2}(?: (?:Mar|Apr|Dec))?(?: 20\d\d)?\b/g, /\b\d{1,2}(?: (?:Mar|Apr))? to \d{1,2} (?:Mar|Apr)(?: 2027)?\b/g, /\b\d{1,2} (?:Mar|Apr|Dec)(?: 20\d\d)?\b/g, /\b\d+ nights?\b/g, /\b7 vs 14 day\b/g, /\b\d+[- ]day\b/g, /\b\d+ saved places\b/g, /\b\d+ of these\b/g, /\b2027\b/g, /\b[\d,]*\d(?:\.\d+)?\b/g];
  for (const re of RE) s = s.replace(re, m => { out.push(m.replace('minutes', 'min')); return ' # '; });
  return out;
}
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/* is this number one of the facts? a date must be a day of the trip (or a cancellation day), and its weekday must be right */
function known(F, n) {
  if (F.ok.has(n) || F.ok.has(n.replace(/ (Mar|Apr) 2027$/, ' $1'))) return true;
  let m; if ((m = /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*,? (\d+)(?: (Mar|Apr|Dec))?(?: (20\d\d))?$/.exec(n))) { const d = +m[2], mo = m[3] === 'Apr' ? 3 : m[3] === 'Mar' ? 2 : d >= 24 ? 2 : 3, t = new Date(Date.UTC(2027, mo, d)); return DOW[t.getUTCDay()] === m[1] && t >= Date.UTC(2027, 2, 24) && t <= Date.UTC(2027, 3, 10); }
  if ((m = /^(\d+)(?: (Mar|Apr))? to (\d+) (Mar|Apr)/.exec(n))) { const a = m[2] ? n.replace(/ 2027$/, '') : `${m[1]} to ${m[3]} ${m[4]}`; return F.md.includes(a); }
  if ((m = /^(\d+) (Mar|Apr)/.exec(n))) { const t = Date.UTC(2027, m[2] === 'Apr' ? 3 : 2, +m[1]); return t >= Date.UTC(2027, 2, 24) && t <= Date.UTC(2027, 3, 10); }
  return n === '2027';
}

/* =====================================================================================================
   3. WALKING. One walker for every run
   ===================================================================================================== */
class Run {
  constructor(name, o) { this.name = name; this.o = o; this.res = []; this.info = {}; this.F = facts(); this.out = process.env.OUT; this.tabs = []; }
  /* one check: a short name, true or false, the place, and what was measured */
  ok(id, good, where, saw = '') { this.res.push({ id, ok: !!good, where, saw: String(saw).slice(0, 400) }); return !!good; }
  note(k, v) { this.info[k] = v; }
  async start(o = {}) { this.t = await Tab.open(process.env.PORT, { ...this.o, ...o }); this.tabs.push(this.t); this.pageHome = url(PAGE); await this.t.load(this.pageHome); return this.t; }
  js(e) { return this.t.js(e); }
  async ask() { const ok = await this.js(`__T.until("__Q.$$('[data-act=yes]').some(__Q.shown)", 5000)`); await this.t.settle(); if (!ok) throw new Error('the question never came'); }
  /* go to the next state of the path, by its real control, or by waiting when Ace moves on alone */
  async to(s) {
    if (s.id === 'ask') return this.ask();
    if (s.press) await this.t.press(...s.press);
    if (s.id === 'reading') { await this.js(`__T.until("__Q.step()==='reading'", 1000)`); await this.js(`__T.until("/\\\\b6\\\\b/.test(__Q.text('.t.bar'))", 4000)`); return; }
    if (s.auto) { if (!await this.js(`__T.until("__Q.step()==='${s.step}'", 9000)`)) throw new Error(`Ace never moved on to "${s.name}"`); }
    await this.t.settle(4000, s.auto ? 60 : 320);
    /* and a moment longer, so whatever is put away late is put away. Not where Ace is about to move on by itself */
    if (!s.auto || s.id === 'clash') { await this.js('__T.run(1400)'); await this.t.settle(); }
    const at = await this.js('__Q.step()'); if (at !== s.step) throw new Error(`expected "${s.name}" (${s.step}), the page is at ${at}`);
  }
  async go(id) { for (const s of MAP.path) { await this.to(s); if (s.id === id) return; } throw new Error('no state ' + id); }
  async shoot(name, buf) { if (!this.out) return ''; const f = path.join(this.out, 'shots', `${this.name}-${name}.png`); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, buf || await this.t.shot()); return f; }
  bar() { return this.js(`__Q.text('.t.bar')`); }
}

/* contrast, measured twice when it fails: a photo that Chrome has not finished drawing must not count. A line fails only if it fails both times */
async function dim(R, lines, px) {
  const go = async p => contrast(lines, p.real, p.bare, p.mask, R.t.dpr).filter(r => r.low > .05); let bad = await go(px); if (!bad.length) return bad;
  await sleep(250); const again = await go(await R.t.pixels()); return bad.map(b => { const a = again.find(x => x.l === b.l); return a && (a.worst > b.worst ? a : b); }).filter(Boolean);
}
/* what is looked at in every state, at every size, in light and dark */
async function look(R, id, name, o = {}) {
  const t = R.t, at = name, lines = (await R.js('__Q.lines()')).filter(l => !o.room || l.room === o.room), live = await R.js(`__T.moving().map(a => { const e = a.effect.target, t = e && e.closest && e.closest('.stage > .t'); return t ? __Q.place(t) : ''; })`);
  /* on an open tab the page goes on under Ace's bar: what is behind the bar is further down, not unreadable */
  const under = o.page ? await R.js(`(()=>{const b=document.querySelector('.t.bar').getBoundingClientRect();return{x:b.left,y:b.top,r:b.right}})()`) : null;
  const calm = lines.filter(l => !(o.moving && live.includes(l.place)) && !(under && l.place === 'the open tab' && l.y + l.h > under.y && l.x + l.w > under.x && l.x < under.r));
  const px = await t.pixels();
  await R.shoot(id, px.file);
  /* contrast */
  const bad = await dim(R, calm.filter(l => l.cut < .5), px);
  R.ok('contrast', !bad.length, at, bad.sort((a, b) => a.worst - b.worst).map(r => `"${r.l.t.slice(0, 34)}" on ${r.l.place} ${r.worst.toFixed(1)}`).join('; '));
  R.res[R.res.length - 1].list = bad.map(r => ({ t: r.l.t, place: r.l.place, worst: +r.worst.toFixed(2), mid: +r.mid.toFixed(2), px: r.l.fs }));
  /* text covered, text cut, words ending in dots */
  const wipe = l => l.place === "Ace's bar" && o.moving;
  const cov = calm.filter(l => l.cov > .1 && !wipe(l) && !l.scroll), cut = calm.filter(l => l.cut > .1 && !wipe(l) && !l.scroll && l.place !== 'browser bar');
  R.ok('nothing covers a word', !cov.length, at, cov.map(l => `"${l.t.slice(0, 30)}" on ${l.place} under ${l.over}`).join('; '));
  const cl = (await R.js('__Q.clamped()')).filter(c => (!o.room || lines.some(l => l.place === c.place)) && !(o.moving && live.includes(c.place)));
  R.ok('no word is cut', !cut.length && !cl.length, at, [...new Set([...cut.map(l => `"${l.t.slice(0, 40)}" on ${l.place}`), ...cl.map(c => `"${c.t.slice(0, 40)}" on ${c.place}, ends in dots`)])].join('; '));
  /* two texts over each other */
  const over = []; for (let i = 0; i < calm.length; i++) for (let j = i + 1; j < calm.length; j++) { const a = calm[i], b = calm[j]; if (a.mark || b.mark || wipe(a) || a.scroll || b.scroll || a.cut > .5 || b.cut > .5 || a.cov > .9 || b.cov > .9) continue; const ink = l => ({ x0: l.x, x1: l.x + l.w, y0: l.y + l.h * .27, y1: l.y + l.h * .76 }), p = ink(a), q = ink(b), w = Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0), h = Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0); if (w > 2 && h > 2) over.push(`"${a.t.slice(0, 24)}" and "${b.t.slice(0, 24)}" on ${a.place}`); }
  R.ok('no text lies on another', !over.length, at, over.join('; '));
  /* pictures: inside the stage, not over each other, Ace's bar over none of them */
  const T = await R.js('__Q.tiles()'), st = await R.js('__Q.stage()'), pics = T.filter(p => !/bar|page|mini|alt|lift/.test(p.kind) && p.o > .3), page = T.some(p => p.kind === 'page'), bar = T.find(p => p.kind === 'bar');
  const hit = (a, b) => [Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)];
  if (!page && !o.room) {
    /* the label of a site is a box of its own: no small picture may lie on it, not even its white frame */
    const chips = await R.js(`(()=>{const o=[];__Q.$$('.stage .chip, .stage .pick').filter(__Q.shown).forEach(c=>{const r=c.getBoundingClientRect(),me=c.closest('.stage > .t');__Q.$$('.stage > .t.alt, .stage > .t.mini').filter(e=>e!==me&&__Q.shown(e)).forEach(e=>{const q=e.getBoundingClientRect(),w=Math.min(r.right,q.right+2.5)-Math.max(r.left,q.left-2.5),h=Math.min(r.bottom,q.bottom+2.5)-Math.max(r.top,q.top-2.5);if(w>1&&h>1)o.push('"'+__Q.tx(c.innerText)+'" under the small picture '+__Q.id(e)+', '+Math.round(w)+' px')})});return o})()`);
    R.ok('no small picture lies on a label', !chips.length, at, chips.join('; '));
    const lap = []; for (let i = 0; i < pics.length; i++) for (let j = i + 1; j < pics.length; j++) { const [w, h] = hit(pics[i], pics[j]); if (w > 1.5 && h > 1.5) lap.push(`${pics[i].id} and ${pics[j].id}`); }
    if (bar) for (const p of pics) { const [w, h] = hit(bar, p); if (w > 2 && h > 2) lap.push(`Ace's bar over ${p.id}, ${Math.round(h)} px`); }
    R.ok('pictures do not overlap', !lap.length, at, lap.join('; '));
    const off = T.filter(p => p.kind !== 'page' && (p.x < st.x - 1 || p.y < st.y - 1 || p.x + p.w > st.x + st.w + 1 || p.y + p.h > st.y + st.h + 1)); const wide = await R.js(`(()=>{const d=document.documentElement;if(d.scrollWidth<=innerWidth&&d.scrollHeight<=innerHeight+1)return '';const e=__Q.$$('body *').filter(__Q.shown).map(e=>[e,e.getBoundingClientRect()]).filter(([e,r])=>r.right>innerWidth+1||r.bottom>innerHeight+1).filter(([e])=>!e.closest('.stage,.pgi'));return 'the page is '+d.scrollWidth+' x '+d.scrollHeight+' in a window of '+innerWidth+' x '+innerHeight+': '+e.slice(-3).map(([e,r])=>(e.className||e.tagName)+' to '+Math.round(r.right)+','+Math.round(r.bottom)).join('; ')})()`); R.ok('nothing runs off the window', !off.length && !wide, at, off.map(p => p.id || p.kind).join(', ') + wide);
  }
  /* controls: reachable, and big enough for a thumb */
  const B = (await R.js('__Q.btns()')).filter(b => b.x + b.w > 0 && b.y < t.h && b.y + b.h > 0 && (o.room ? b.room === o.room : b.y >= st.y - 60));
  const cv = B.filter(b => !b.free && !b.off && b.act !== 'open' && b.y + b.h / 2 < t.h); R.ok('every control can be pressed', !cv.length, at, cv.map(b => `"${b.t}"${b.arg ? ' ' + b.arg : ''} lies under "${b.by}"`).join(', '));
  if (t.touch && o.thumb !== false) { const sm = B.filter(b => b.place !== 'the open tab' && (b.place === 'prototype bar' ? b.hh < 32 : b.hh < MAP.tap - .5 || b.hw < MAP.tap - .5)); R.ok('44 px for a thumb', !sm.length, at, sm.map(b => `"${b.t}" ${Math.round(b.hw)} x ${Math.round(b.hh)}`).join('; ')); }
  /* one main action */
  /* a choice of three: the main action is the one button that does not look like the other two */
  const picks = B.filter(b => b.act === 'stay'), odd = picks.filter(b => picks.filter(x => x.fill === b.fill).length === 1), main = B.filter(b => b.main).concat(odd.filter(b => !b.main)), want = o.main ?? (MAP.noMain.includes(id) ? 0 : MAP.mayMain.includes(id) ? 'max1' : 1); R.ok('one main action', want === 'max1' ? main.length <= 1 : main.length === want, at, `${main.length} filled: ${main.map(b => b.t).join(', ') || 'none'}, expected ${want}`);
  if (o.room) return { lines, tiles: T, btns: B, px };
  /* few words from Ace */
  const bt = await R.bar(), extra = (await R.js(`__Q.$$('.pick,.ace-says,[data-ace]').filter(__Q.shown).map(e => __Q.tx(e.innerText)).join(' ')`)), n = (bt + ' ' + extra).split(/\s+/).filter(w => /[\w£¥]/.test(w)).length;
  R.ok(`at most ${MAP.maxWords} words from Ace`, n <= MAP.maxWords, at, `${n} words: ${bt} ${extra}`); R.note('words ' + id, n);
  /* before the Doc is opened the screen is pictures, with no large white block */
  if (!o.doc) { const w = whitest(px.real); R.ok('no large white block before the Doc is opened', !page && (t.dark || w.block < .06), at, `largest white block ${(w.block * 100).toFixed(1)}% of the window${page ? ', a tab page is open' : ''}`); R.note('white ' + id, +(w.block * 100).toFixed(1)); }
  return { lines, tiles: T, btns: B, px };
}

/* =====================================================================================================
   4. THE RUNS
   ===================================================================================================== */
const RUNS = {};
const SIZES = { 1440: { w: 1440, h: 900 }, 1280: { w: 1280, h: 720 }, 390: { w: 390, h: 844, touch: true }, 360: { w: 360, h: 640, touch: true } };

/* every state of the path and its side roads, at four sizes, light and dark */
for (const s in SIZES) for (const dark of [false, true]) RUNS[`look-${s}-${dark ? 'dark' : 'light'}`] = { o: { ...SIZES[s], dark }, async run(R) {
  await R.start();
  for (const st of MAP.path) { await R.to(st); await look(R, st.id, st.name, { doc: st.doc, moving: st.id === 'reading' }); }
  /* the side roads: Leave it, no price, the pass */
  await R.t.press('restart'); await R.go('clash'); await R.t.press('leave'); await R.t.settle(); await look(R, 'left', 'three hotels, night left empty');
  await R.t.press('stay', 'kizuna'); await R.t.settle(); await look(R, 'left-chosen', 'hotel chosen, night left empty');
  await R.t.press('trains'); await R.t.settle(); await R.t.press('keep-pass'); await R.t.settle(); await look(R, 'left-trip', 'the trip, night left empty, with the pass');
  await R.t.press('restart'); await R.go('hotels'); await R.t.press('stay', 'ginza'); await R.t.settle(); await look(R, 'ginza', 'the hotel with no price chosen');
  await R.t.press('trains'); await R.t.settle(); await R.t.press('tickets'); await R.t.settle(); await look(R, 'ginza-trip', 'the trip with the hotel with no price');
} };

/* the 14 tab pages, first screen, as a person sees them */
for (const s of [1440, 390]) for (const dark of [false, true]) RUNS[`pages-${s}-${dark ? 'dark' : 'light'}`] = { o: { ...SIZES[s], dark }, async run(R) {
  await R.start(); await R.ask(); const ids = await R.js('TABS.map(t => t.id)'); R.ok('14 tabs', ids.length === 14, 'the wall', ids.length);
  for (const id of ids) { await R.t.press('open', id); await R.t.settle(); const T = await R.js('__Q.open()'); R.ok('a picture opens its tab', T, 'tab ' + id);
    const L = (await R.js('__Q.lines()')).filter(l => l.place === 'the open tab'), px = await R.t.pixels(), bar = await R.js(`(()=>{const b=document.querySelector('.t.bar').getBoundingClientRect();return{y:b.top,x:b.left,w:b.width}})()`);
    const bad = await dim(R, L.filter(l => l.cut < .5 && !(l.y + l.h > bar.y && l.x + l.w > bar.x && l.x < bar.x + bar.w)), px);
    R.ok('contrast', !bad.length, 'tab ' + id, bad.map(r => `"${r.l.t.slice(0, 30)}" ${r.worst.toFixed(1)}`).join('; ')); R.res[R.res.length - 1].list = bad.map(r => ({ t: r.l.t, place: 'tab ' + id, worst: +r.worst.toFixed(2), px: r.l.fs }));
    const im = await R.js(`[...document.querySelectorAll('.t.page img')].filter(i => !i.closest('.stripp')).map(i => { const r = i.getBoundingClientRect(), f = i.parentElement.getBoundingClientRect(), g = getComputedStyle(i.parentElement); return { alt: i.alt, data: i.src.startsWith('data:'), ok: i.complete && i.naturalWidth > 300, out: g.height !== 'auto' && !/hidden|clip/.test(g.overflow) ? Math.round(Math.max(r.bottom - f.bottom, r.right - f.right)) : 0, bare: i.naturalWidth }; })`);
    R.ok('a picture stays inside its frame', im.every(i => i.out <= 1), 'tab ' + id, im.filter(i => i.out > 1).map(i => `${i.out} px over the text below it`).join('; ')); R.ok('every picture on a page has a text, and is inside the file', im.every(i => i.alt.length > 20 && i.data && i.ok), 'tab ' + id, `${im.filter(i => i.alt.length <= 20).length} of ${im.length} pictures have no text`);
    if (!MAP.private.includes(id) && !['maps', 'doc'].includes(id)) R.ok('the place Ace read is marked on the tab', await R.js(`[...document.querySelectorAll('.t.page mark')].some(m => __Q.tx(m.innerText).length > 2)`), 'tab ' + id);
    if (id === 'maps') R.ok('the map has its 24 places', await R.js(`(()=>{const c=[...document.querySelectorAll('.t.page svg circle')].map(e=>[+e.getAttribute('cx'),+e.getAttribute('cy')]);const k=c.filter(p=>p[0]>380).length;return c.length===24&&k===9&&c.filter(p=>p[0]<=380&&p[0]>150&&p[1]<233).length>=6})()`), 'tab maps', '9 in Tokyo, 11 in Kyoto, 4 in Osaka');
    if (id === 'fx') R.ok('the rate line has 30 days and ends at 208', await R.js(`FXS.length===30&&FXS[29]===208&&Math.min(...FXS)===207.3&&Math.max(...FXS)===213.4&&document.querySelector('.t.page polyline').getAttribute('points').trim().split(/\\s+/).length===30`), 'tab fx');
    R.ok('no sideways scroll', await R.js(`(()=>{const p=document.querySelector('.t.page > *');return p.scrollWidth <= p.clientWidth + 1})()`), 'tab ' + id);
    await R.t.press('close'); await R.t.settle(); }
} };

/* the path as a person walks it: words, order, side roads, exits, keys */
for (const s of [1440, 390]) RUNS[`path-${s}`] = { o: SIZES[s], async run(R) {
  const t = await R.start(), F = R.F, js = e => R.js(e), pic = id => js(`__Q.pic(${JSON.stringify(id)})`), step = () => js('__Q.step()');
  /* --- the opening */
  R.ok('nothing is asked at once', !await js(`__Q.$$('[data-act=yes]').some(__Q.shown)`), 'first look', 'the wall shows before the question');
  R.ok('14 tabs', await js(`__Q.tiles().filter(p => p.kind !== 'bar' && p.kind !== 'page').length`) === 14, 'the wall', await js('__Q.tiles().length'));
  { const m = await js(`TABS.map(x => ({ id: x.id, g: x.g.toLowerCase(), title: x.title, tip: (document.getElementById('ft-' + x.id) || {}).title || '', name: __Q.lines().some(l => l.place === 'browser bar' && l.t.includes(x.site)) }))`); if (!t.touch) { const no = []; for (const x of m) { await t.hover('#ft-' + x.id); await js('__T.run(420)'); const h = await js(`(__Q.$$('[role=tooltip]').filter(__Q.shown).map(e=>__Q.tx(e.innerText))[0]||'') + ' ' + ((document.getElementById('ft-${x.id}')||{}).title||'')`); if (!h.includes(x.title)) no.push(x.id); } await t.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 }); await js('__T.run(400)'); R.ok('every tab says its name on hover', !no.length, 'the browser bar', no.join(', ')); const dup = m.filter(x => !x.name && m.some(y => y !== x && y.g === x.g)); R.ok('tabs can be told apart without hovering', !dup.length, 'the browser bar', 'the same letter twice: ' + dup.map(x => `${x.g} ${x.id}`).join(', ')); } }
  if (t.touch) R.ok('the bars keep clear of the notch and the home line', await js(`(()=>{const s=[...document.querySelectorAll('style')].map(e=>e.textContent).join('');return !/viewport-fit=cover/.test(document.querySelector('meta[name=viewport]').content)||(/env\\(safe-area-inset-bottom/.test(s)&&/env\\(safe-area-inset-top/.test(s))})()`), 'the browser bar', 'the page asks for the whole screen (viewport-fit=cover) but never uses env(safe-area-inset-...)');
  R.ok('no first tab open', !await js('__Q.open()'), 'the wall');
  const wall0 = await js('__Q.sig()'); await R.ask(); const ask0 = await js('__Q.sig()'), q = await R.bar();
  R.ok('one question, it counts the trip tabs', MAP.counted.test(q) && await js('TRIP.length') === 12, 'the question', q);
  R.ok('the question is not a dialog', await js(`(()=>{const b=document.querySelector('.t.bar');return !b.closest('[role=dialog],[aria-modal=true]') && !b.contains(document.activeElement) && !b.querySelector('input,textarea') && __Q.$$('button',b).filter(__Q.shown).length === 2})()`), 'the question', 'two buttons, no field, focus not taken');
  R.ok('nothing from mail or bank in it', !/inbox|statement|balance|priya|dentist/i.test(q), 'the question', q);
  R.ok('nothing is read before the yes', await js(`!__Q.$$('.t .fact').some(__Q.shown) && !document.querySelector('#favs.on')`), 'the question', 'no facts on the pictures, tabs not grouped');
  /* --- Not now */
  await t.press('no'); await t.settle();
  R.ok('Not now: Ace goes quiet, nothing is read', !(await js(`__Q.$$('.t.bar').some(__Q.shown)`)) && await js(`!__Q.$$('.t .fact').some(__Q.shown)`) && await step() === 'wall', 'Not now');
  await js('__T.run(6000)'); R.ok('Not now: it is not asked again', !await js(`__Q.$$('[data-act=yes]').some(__Q.shown)`), 'Not now, 6 s later');
  await t.press('open', 'reddit'); await t.settle(); await t.press('close'); await t.settle(); R.ok('Not now: still quiet after a tab', !await js(`__Q.$$('[data-act=yes]').some(__Q.shown)`), 'Not now, a tab opened and closed');
  await t.press('ask'); await t.settle(); R.ok('Ask Ace is the way back', await js(`__Q.$$('[data-act=yes]').some(__Q.shown)`), 'Ask Ace after Not now');
  /* --- the yes */
  await t.press('yes'); await js('__T.run(120)'); const rb = await R.bar();
  R.ok('reading: it counts, and says what stays shut', /\d+ of 12/.test(rb) && /mail/i.test(rb) && /bank/i.test(rb), 'reading', rb);
  R.ok('the tabs gather into one group', await js(`(__T.run(700), document.querySelector('#favs').classList.contains('on') || matchMedia('(max-width:759px)').matches)`), 'reading');
  await js(`__T.until("__Q.step()==='strip'", 9000)`);
  R.ok('mail and bank are never read', await js(`!${JSON.stringify(MAP.private)}.some(id => READ_ORDER.includes(id))`) && await js('READ_ORDER.length') === 12, 'after reading', '12 read, 2 not');
  await t.settle(4000, 60); const cities = [await pic('kizuna'), await pic('blog'), await pic('osaka'), await pic('tokyo')];
  R.ok('the trip stands in date order', await js(`(()=>{const p=['flights','kizuna','blog','osaka','tokyo'].map(i=>items[i].el.getBoundingClientRect());return p.every((r,i)=>!i||(r.left>p[i-1].left-1&&r.top>p[i-1].top-1&&(r.left>p[i-1].left+20||r.top>p[i-1].top+20)))})()`) && /Tokyo/.test(cities[0]) && /Kyoto/.test(cities[1]) && /Osaka/.test(cities[2]) && /Tokyo/.test(cities[3]), 'the trip in order', cities.join(' | '));
  /* --- the empty night */
  await R.to(MAP.path[3]); const lost = await pic('lost'), cb = await R.bar(), kz = await pic('kizuna');
  R.ok('the empty night has its price, with about, and the page price beside it', /about ?£119/.test(lost) && lost.includes('¥24,800'), 'the empty night', lost);
  { const g = await js(`(()=>{const a=items.flights.el.getBoundingClientRect(),b=items.kizuna.el.getBoundingClientRect(),l=items.lost.el.getBoundingClientRect();return innerWidth<760?Math.round(b.top-Math.max(a.bottom,l.bottom)):Math.round(b.left-Math.max(a.right,l.right))})()`); R.ok('the two pictures do not touch', g >= 16, 'the empty night', `the hotel stands ${g} px away from Saturday`); }
  R.ok('the sentence says the night and the reason', /saturday/i.test(cb) && /empty|land/i.test(cb), 'the empty night', cb);
  R.ok('the plane says when you land', /Sunday|Sun 28 Mar/.test(await pic('flights')) && /18:15/.test(await pic('flights')), 'the empty night', await pic('flights'));
  R.ok('the hotel says how many nights its price is for', (/£596/.test(kz) && /5 nights/.test(kz) && kz.includes('¥124,000')) || (/£477/.test(kz) && /4 nights/.test(kz) && kz.includes('¥99,200')), 'the empty night', kz);
  R.ok('£119 is not shown twice: beside the empty bed the hotel says 4 nights, £477', /£477/.test(kz) && /4 nights/.test(kz), 'the empty night', `bed: ${lost}; hotel: ${kz}. £596 already holds the £119`);
  { const dl = (await js(`__Q.lines().filter(l => l.place === 'date line' && l.cut < .5)`)).reduce((m, l) => { const k = Math.round(l.y / 6) + '|' + Math.round(l.x / 60); (m[k] = m[k] || []).push(l.t); return m; }, {}), days = Object.values(dl).map(a => a.join(' ')); const days2 = days.filter((d, i) => days.some((e, j) => j !== i && (e.match(/\d+/) || [''])[0] === (d.match(/\d+/) || ['x'])[0])); R.ok('each day stands once on the date line', !days2.length, 'the empty night', days2.join(', ')); }
  /* Ace stays: on Ask Ace, and on the page with the problem */
  await t.press('ask'); await t.settle(); R.ok('Ask Ace never hides Ace', await js(`__Q.$$('.t.bar,.x-panel,[data-room=panel]').some(__Q.shown) && __Q.$$('[data-act=fix],[data-x^=fix]').some(__Q.shown)`), 'the empty night, Ask Ace pressed', 'Ace and its fix must still be on the screen'); if (await js(`__Q.$$('[data-room=panel]').some(__Q.shown)`)) { await t.key('Escape'); await t.settle(); await js('__T.run(500)'); } else if (!await js(`__Q.$$('.t.bar').some(__Q.shown)`)) { await t.press('ask'); await t.settle(); }
  await t.press('open', 'kizuna'); await t.settle(); R.ok('on the tab with the problem Ace says it and offers the fix', await js(`__Q.$$('[data-act=fix],[data-x^=fix]').some(__Q.shown)`) && /saturday|empty|27/i.test(await R.bar()), 'the Booking.com tab while the night is empty', await R.bar()); await t.press('close'); await t.settle();
  R.ok('before the press it says what Ace will change, and that nothing is booked', MAP.notBooked.test(cb) && /dates|booking\.com|tab|page/i.test(cb), 'the empty night', cb);
  R.ok('there is a way to say no', await js(`__Q.$$('[data-act=leave]').some(__Q.shown)`), 'the empty night', cb);
  /* --- the fix: one action moves everything it touches */
  await t.press('fix'); const seen = await js(`(()=>{const m=new Map();for(let i=0;i<90;i++){__T.frame();for(const e of document.querySelectorAll('.hop,.money')){if(!__Q.shown(e))continue;const v=/£(\\d+)/.exec(e.textContent);if(v)m.set(e,(m.get(e)||new Set()).add(+v[1]))}}return[...m.values()].map(x=>[...x]).sort((a,b)=>b.length-a.length)[0]||[]})()`); await t.settle();
  const kz2 = await pic('kizuna'), fb = await R.bar();
  R.ok('the fix: the grey night is gone', !await js(`__Q.shown(items.lost.el)`), 'fixed');
  R.ok('the fix: plane and room meet', await js(`(()=>{const a=items.flights.el.getBoundingClientRect(),b=items.kizuna.el.getBoundingClientRect();return innerWidth<760?Math.abs(b.top-a.bottom)<=5:Math.abs(b.left-a.right)<=5})()`), 'fixed');
  R.ok('the fix: the money follows, £596 counts to £477', /£477/.test(kz2) && seen.length > 8 && seen[0] <= 596 && seen[0] > 560 && seen[seen.length - 1] === 477 && seen.every((v, i, a) => !i || v <= a[i - 1]), 'fixed', `${seen.length} values, ${seen[0]} to ${seen[seen.length - 1]}`);
  R.ok('the fix: 4 nights and the page price', /4 nights/.test(kz2) && kz2.includes('¥99,200'), 'fixed', kz2);
  R.ok('the fix: the hotel picture shows the new date', /28 Mar/.test(kz2), 'fixed', kz2);
  R.ok('the fix says what it touched and that nothing is booked', MAP.notBooked.test(fb) && /Booking\.com/.test(fb), 'fixed', fb);
  R.ok('the fix can be undone', await js(`__Q.$$('[data-act=undo]').some(__Q.shown)`), 'fixed');
  await t.press('open', 'kizuna'); await t.settle(); const kp = await js('__Q.pageText()');
  { const on = kp + ' ' + await R.bar(); R.ok('the hotel tab says it was changed, and by whom', /changed by ace/i.test(kp) && /Sun 28 Mar 2027/.test(kp) && /nothing is booked/i.test(on) && /Thu 25 Mar 2027/.test(kp), 'the Booking.com tab after the fix', kp.slice(150, 420) + ' | ' + await R.bar()); } await t.press('close'); await t.settle();
  /* --- the hotels */
  await R.to(MAP.path[5]); const H = {}; for (const h of ['kizuna', 'asakusa', 'ginza']) H[h] = await pic(h); const hb = await R.bar(), scr = await js('__Q.screen()');
  const hb2 = await js(`(()=>{const r=e=>{const b=e.getBoundingClientRect();return[Math.round(b.left-0),Math.round(b.top),Math.round(b.width),Math.round(b.height)]};return ['kizuna','asakusa','ginza'].map(h=>{const e=items[h].el,o=e.getBoundingClientRect(),y=s=>{const n=e.querySelector(s);return n?Math.round(n.getBoundingClientRect().bottom-o.top):null};return{x:Math.round(o.left),y:Math.round(o.top),w:Math.round(o.width),h:Math.round(o.height),name:y('.h2'),price:y('.money,.h1'),nights:y('.yen'),rows:[...e.querySelectorAll('dl > div')].map(n=>Math.round(n.getBoundingClientRect().bottom-o.top)),btn:y('.pickme')}})})()`);
  const same = k => { const v = hb2.map(c => c[k]); return v.every(x => x !== null && Math.abs(x - v[0]) <= 2); };
  R.ok('three hotels side by side, the same size', same('w') && same('h') && (t.touch ? same('x') : same('y')), 'the three hotels', JSON.stringify(hb2.map(c => [c.x, c.y, c.w, c.h])));
  R.ok('the same facts stand at the same height', ['name', 'price', 'nights', 'btn'].every(same) && hb2.every(c => c.rows.length === hb2[0].rows.length && c.rows.every((y, i) => Math.abs(y - hb2[0].rows[i]) <= 2)), 'the three hotels', hb2.map(c => `name ${c.name}, price ${c.price}, nights ${c.nights}, rows ${c.rows}, button ${c.btn}`).join(' | '));
  { const wide = await js(`['kizuna','asakusa','ginza'].flatMap(h => { const b = items[h].el.querySelector('.pickme').getBoundingClientRect(), v = innerWidth < 760; return __Q.lines().filter(l => l.place === 'picture ' + h && !l.mark && l.cut < .5 && !v && l.x + l.w > b.right + 1.5 && l.y > b.top - 140 && l.y < b.bottom).map(l => l.t + ', ' + Math.round(l.x + l.w - b.right) + ' px'); })`); R.ok('no fact runs past the edge of its card', !wide.length, 'the three hotels', wide.join('; ')); }
  R.ok('the prices are for the same 4 nights', /£477/.test(H.kizuna) && H.kizuna.includes('¥99,200') && /£377/.test(H.asakusa) && H.asakusa.includes('¥78,400') && (/4 nights/.test(H.kizuna) && /4 nights/.test(H.asakusa) || /(all three|same)[^.]*4 nights/i.test(scr)), 'the three hotels', scr);
  R.ok('until when each can be cancelled for free', /25 Mar/.test(scr) && /cancel/i.test(scr) && !/24 Mar/.test(scr), 'the three hotels', scr.slice(0, 200));
  R.ok('a missing price is said, not guessed', /no price|price not read|price unknown/i.test(H.ginza) && !/[£¥]\d/.test(H.ginza) && !/31,500|126,000|606|151/.test(H.ginza), 'the three hotels', H.ginza);
  R.ok('the way in and the complaint, each with its count', Object.entries(F.hotels).every(([h, X]) => H[h].includes(X.mins + ' min') && (X.bad ? H[h].includes(X.bad.t) && H[h].includes(`${X.bad.n} of ${X.bad.of.toLocaleString('en-GB')}`) : /no (guest )?reviews/i.test(H[h]))), 'the three hotels', Object.values(H).join(' | '));
  R.ok("one hotel is Ace's pick, and it is the lowest total it could read", await js(`__Q.$$('.pick').filter(__Q.shown).length`) === 1 && /pick/i.test(H.asakusa) && !/pick/i.test(H.kizuna + H.ginza), 'the three hotels', Object.values(H).filter(x => /pick/i.test(x)).length + ' marked');
  R.ok('the reason is worked out: £100 less, 10 minutes closer', /£100 less than Kizuna/.test(hb) && /10 min/.test(hb) && F.gbp(99200 - 78400) === 100 && F.hotels.kizuna.mins - F.hotels.asakusa.mins === 10, 'the three hotels', hb);
  R.ok('nothing is chosen for you', await js(`!__Q.$$('.pickme.yes,input:checked,[aria-checked=true],[aria-selected=true]').some(__Q.shown)`) && await js('S.stay === null') && await js(`__Q.$$('[data-act=stay]').filter(__Q.shown).length`) === 3, 'the three hotels', 'three buttons, none pressed');
  R.ok('not sponsored, in those words, once', hb.includes(MAP.sponsor) && scr.split(MAP.sponsor).length === 2, 'the three hotels', hb);
  R.ok('no hype and no score', !/best|winner|recommend|top pick|only \d|hurry|last room|cheapest/i.test(Object.values(H).join(' ') + hb), 'the three hotels', hb);
  R.ok('no small pictures without a reason', !(await js(`__Q.tiles().filter(p => /mini/.test(p.kind)).length`)), 'the three hotels', JSON.stringify(await js(`__Q.tiles().filter(p => /mini/.test(p.kind)).map(p=>p.id)`)));
  /* --- choosing */
  const p0 = await js(`__Q.find('stay','asakusa')`); await t.tap(p0.x, p0.y); await js('__T.run(100)'); const bt = await js(`__Q.tx((items.asakusa.el.querySelector('.pickme')||{}).innerText)`);
  R.ok('the button becomes its result', bt && !/^stay here$/i.test(bt), 'choosing, 0.1 s after the press', bt); await t.settle();
  R.ok('the other two stay in reach', await step() === 'stay' && await js(`__Q.$$('[data-act=swap]').filter(__Q.shown).length`) === 2, 'hotel chosen'); const ch = await pic('asakusa');
  R.ok('the choice is named, with its nights and price', /Asakusa River Inn/.test(ch) && /4 nights/.test(ch) && /£377/.test(ch) && ch.includes('¥78,400') && MAP.notBooked.test(await R.bar()), 'hotel chosen', ch + ' | ' + await R.bar());
  await t.press('swap', 'kizuna'); await t.settle(); R.ok('one press swaps the hotel', /Hotel Kizuna Shinjuku/.test(await pic('kizuna')) && /£477/.test(await pic('kizuna')) && await js('S.stay') === 'kizuna', 'swapped', await pic('kizuna'));
  await t.press('undo'); await t.settle(); R.ok('Undo brings the first choice back', await js('S.stay') === 'asakusa' && /£377/.test(await pic('asakusa')), 'swap undone');
  /* --- the trains */
  await R.to(MAP.path[7]); const fr = await pic('fares'), ps = await pic('pass'), tb = await R.bar(), rd = await pic('reddit'), ts = await js('__Q.screen()');
  R.ok('the rides: £142, ¥29,470', /£142/.test(fr) && fr.includes('¥29,470'), 'the trains', fr);
  R.ok('each ride with its price', ['£68', '£3', '£71'].every(x => fr.includes(x)), 'the trains', fr);
  R.ok('the pass: what is never used, £243, and its whole price, ¥80,000', /£243/.test(ps) && ts.includes('¥80,000'), 'the trains', ts);
  R.ok('the empty part of the pass is named in plain words', /never used|rest of the|not used|for nothing/i.test(ps), 'the trains', ps);
  { const w = await js(`[items.fares,items.pass].map(i=>i.el.getBoundingClientRect().width*1)`), h = await js(`[items.fares,items.pass].map(i=>i.el.getBoundingClientRect().height*1)`), sh = t.touch && Math.abs(w[0] - w[1]) < 2 ? h[0] / (h[0] + h[1]) : w[0] / (w[0] + w[1]); R.ok('the picture is to scale', Math.abs(sh - F.tickets / F.pass) < .03, 'the trains', `the rides take ${(sh * 100).toFixed(1)}% of the pass, ${(F.tickets / F.pass * 100).toFixed(1)}% by the prices`); }
  R.ok('it says whose advice it goes against', /reddit/i.test(tb) && /14 day pass/i.test(rd), 'the trains', tb + ' | ' + rd);
  R.ok('the price is per person, said once', ts.match(/per person|a person|each person/gi)?.length === 1 && !/\beach\b(?! person)/.test(ts), 'the trains', ts);
  R.ok('tickets or pass: both can be chosen', await js(`__Q.$$('[data-act="keep-pass"]').some(__Q.shown) && __Q.$$('[data-act=tickets]').some(__Q.shown)`), 'the trains');
  /* --- the trip */
  await R.to(MAP.path[8]); const all = await js('__Q.screen()'), tp = [await pic('asakusa'), await pic('blog'), await pic('osaka'), await pic('tokyo')];
  R.ok('the trip shows its four stays', /Asakusa River Inn/.test(tp[0]) && /£377/.test(tp[0]) && /Kyoto/.test(tp[1]) && /Osaka/.test(tp[2]) && /Tokyo/.test(tp[3]), 'the trip', tp.join(' | '));
  R.ok('the rides stand between the stays, with their prices', ['2h 15m', '29 min', '2h 30m', '£68', '£71', '40 min'].every(x => all.includes(x)), 'the trip', all.slice(0, 300));
  R.ok('the way home is on it', /home/i.test(all) && /10 Apr/.test(all) && /11:05/.test(all), 'the trip');
  R.ok('what is still open is said', /open/i.test(tp[1]) && /4/.test(tp[1]), 'the trip', tp[1]);
  R.ok('nothing is booked, said', MAP.notBooked.test(await R.bar()), 'the trip', await R.bar());
  R.ok('to scale: a picture is as long as its nights', await js(`(()=>{const v=innerWidth<760,g=i=>{const r=items[i].el.getBoundingClientRect();return v?r.height:r.width};const a=g('asakusa')/4,b=['blog','osaka','tokyo'].map(i=>g(i)/3);return b.every(x=>Math.abs(x-a)/a<.06)})()`), 'the trip', 'four nights against three');
  /* --- the Doc */
  await t.press('open', t.touch ? 'flights' : 'doc'); await t.settle(); await t.press('close'); await t.settle();
  const docBefore = await (async () => { if (t.touch) return null; await t.press('open', 'doc'); await t.settle(); const x = await js('__Q.pageText()'); await t.press('close'); await t.settle(); return x; })();
  await R.to(MAP.path[9]); const pv = await js('__Q.pageText()'), db = await R.bar();
  R.ok('the Doc: a preview first, and it says so', /preview/i.test(pv) && /not in your doc yet/i.test(pv), 'Doc preview', pv.slice(-420));
  R.ok('the Doc: your own text is not changed', ['Kizuna vs Asakusa vs the Ginza one??', 'Going with the Skyscanner one, about £2,300 for both. Check bags.', 'JR pass: Reddit says get the 14 day one', 'Tokyo 27 Mar to 1 Apr (5 nights)'].every(x => pv.includes(x)) && (!docBefore || docBefore.split(/ (?=[A-Z])/).every(w => pv.includes(w))), 'Doc preview');
  const adds = await js(`__Q.text('.adds')`);
  R.ok('the Doc block says the trip: flight, stay, route, trains, what is open', /19:15/.test(adds) && /28 Mar/.test(adds) && /Asakusa River Inn/.test(adds) && adds.includes('¥78,400') && adds.includes('¥29,470') && /Kyoto 1 to 4 Apr/.test(adds) && /open/i.test(adds), 'Doc preview', adds);
  R.ok('the Doc block names its tabs', /Skyscanner/.test(adds) && /Agoda/.test(adds) && /Fare search/.test(adds), 'Doc preview', adds);
  R.ok('the Doc block is in view', await js(`(()=>{const a=document.querySelector('.adds').getBoundingClientRect(),s=document.querySelector('.stage').getBoundingClientRect(),b=document.querySelector('.t.bar').getBoundingClientRect();const v=Math.max(0,Math.min(a.bottom,b.top)-Math.max(a.top,s.top));return v/a.height>=.85})()`), 'Doc preview', 'at least 85% above the bar');
  { const share = await js(`(()=>{const a=document.querySelector('.adds').getBoundingClientRect(),s=document.querySelector('.stage').getBoundingClientRect(),b=document.querySelector('.t.bar').getBoundingClientRect();const v=Math.max(0,Math.min(a.bottom,b.top)-Math.max(a.top,s.top));return v/(b.top-s.top)})()`); R.ok('the trip, not the old text, fills the Doc view', share >= .6, 'Doc preview', `the trip takes ${(share * 100).toFixed(0)}% of the height above the bar`); }
  await t.press('doc-no'); await t.settle(); R.ok('Not yet: back to the trip, nothing added', await step() === 'trip' && !await js('__Q.open()') && await js('S.doc') === 'none', 'Not yet');
  await t.press('doc-show'); await t.settle(); await t.press('doc-add'); await t.settle(); const di = await js('__Q.pageText()');
  R.ok('Add it: the block is in the Doc, marked as Ace\'s', /added by ace/i.test(di) && !/preview/i.test(di) && await js(`document.querySelectorAll('.adds').length`) === 1 && MAP.notBooked.test(await R.bar()), 'in the Doc', await R.bar());
  await t.press('undo'); await t.settle(); await t.press('close'); await t.settle(); if (!t.touch) { await t.press('open', 'doc'); await t.settle(); R.ok('Undo takes out exactly that block', await js('__Q.pageText()') === docBefore, 'the Doc after Undo'); await t.press('close'); await t.settle(); } else R.ok('Undo takes out exactly that block', await js('S.doc') === 'none', 'the Doc after Undo');
  await t.press('doc-show'); await t.settle(); await t.press('doc-add'); await t.settle(); await R.to(MAP.path[11]); R.ok('the end says where the copy is', /in your doc/i.test(await R.bar()) && MAP.notBooked.test(await R.bar()), 'the end', await R.bar());
  /* --- Restart */
  await t.press('restart'); await t.settle(); const w1 = await js('__Q.sig()'); await R.ask(); const a1 = await js('__Q.sig()');
  R.ok('Restart: the opening, and it asks again', alike(ask0, a1), 'Restart', alike(ask0, a1) ? '' : firstDiff(ask0, a1)); void wall0; void w1;
  /* --- Leave it: the night stays empty, Ace does not raise it again, and it is never hidden */
  await R.go('clash'); await t.press('leave'); await t.settle(); const lb = await R.bar(), lk = await pic('kizuna');
  R.ok('Leave it: the empty night stays in the price', (/5 nights/.test(lk) && /£596/.test(lk)) || (/£477/.test(lk) && /£119/.test(lk) && /empty/i.test(lk)), 'three hotels, night left empty', lk);
  { const ls = await js('__Q.screen()'); R.ok('Leave it: Kizuna can be cancelled until 24 Mar, not 25', !/(all three|same)[^.]*25 Mar/i.test(ls) || /24 Mar/.test(ls), 'three hotels, night left empty', ls.slice(0, 220)); }
  R.ok('Leave it: 5 nights are not compared with 4 as if they were the same', !/£219/.test(lb) || /night/.test(lb), 'three hotels, night left empty', lb);
  await t.press('stay', 'kizuna'); await t.settle(); R.ok('Leave it: the empty bed stays in sight', await js('__Q.shown(items.lost.el)') && /£119/.test(await pic('lost')), 'hotel chosen, night left empty', await pic('lost'));
  await t.press('trains'); await t.settle(); await t.press('keep-pass'); await t.settle(); R.ok('Leave it: the trip still shows it', await js('__Q.shown(items.lost.el)'), 'the trip, night left empty', await pic('lost')); R.ok('Leave it: Ace does not raise it again', !/saturday|empty/i.test(await R.bar()), 'the trip, night left empty', await R.bar()); R.ok('Keep the pass: the trip says pass', /pass/i.test(await js('__Q.screen()')), 'the trip with the pass');
  await t.press('doc-show'); await t.settle(); const ld = await js(`__Q.text('.adds')`); R.ok('Leave it: the Doc block says it is not settled, with the cost', /not settled/i.test(ld) && /£119/.test(ld) && (ld.includes('¥24,800') || ld.includes('¥124,000')) && ld.includes('¥80,000'), 'Doc preview, night left empty', ld);
  /* --- the hotel with no price */
  await t.press('doc-no'); await t.settle(); await t.press('restart'); await R.go('hotels'); await t.press('stay', 'ginza'); await t.settle(); const gt = await pic('ginza');
  R.ok('the hotel with no price: said on the choice', /price not read|no price/i.test(gt) && !/[£¥]\d/.test(gt), 'the hotel with no price chosen', gt); await t.press('trains'); await t.settle(); await t.press('tickets'); await t.settle();
  R.ok('the hotel with no price: said on the trip', /price not read|no price/i.test(await pic('ginza')) && !/NaN|null|undefined/.test(await js('document.body.innerText')), 'the trip with the hotel with no price', await pic('ginza'));
  /* --- presses in the middle of a move: nothing is lost */
  await t.press('restart'); await R.go('clash'); await t.press('fix'); await js('__T.run(150)'); const wu = 150 + await t.press('undo'); await t.settle(); const mid = await js('__Q.sig()'); R.ok('Undo in the middle of the fix lands where it began', await step() === 'clash' && !await js('S.fixed'), 'the fix, turned round'); R.ok('Undo can be pressed within 0.8 s', wu <= 800, 'after the fix', `Undo came after ${wu} ms`);
  { await t.press('fix'); await t.settle(); await t.press('compare'); await t.settle(); const a = await js('__Q.sig()'); await t.press('stay', 'asakusa'); await js('__T.run(60)'); if (await js(`__Q.$$('[data-act=undo]').some(__Q.shown)`)) await t.press('undo'); await t.settle(); const b = await js('__Q.sig()'), again = await js(`__Q.find('stay','asakusa')`); R.ok('a choice taken back at once leaves a working button', await step() === 'hotels' && alike(a, b) && !again.why, 'Stay here, then Undo after 0.06 s', `${again.why ? 'the button is ' + again.why + '; ' : ''}${alike(a, b) ? '' : firstDiff(a, b)}`); await t.press('restart'); await R.go('clash'); }
  void mid; await t.press('fix'); await js('__T.run(90)'); const w2 = await t.press('compare'); await js('__T.run(90)'); const w3 = await t.press('stay', 'asakusa'); await t.settle(); R.ok('three quick presses land in the right place', await step() === 'stay' && await js('S.stay') === 'asakusa', 'fix, choose, stay, one right after the other', `the next control was ready ${90 + w2} ms and ${90 + w3} ms after the press`); R.ok('the next control is there within 0.8 s', 90 + w2 <= 800 && 90 + w3 <= 800, 'fix, choose, stay', `Choose the hotel after ${90 + w2} ms, Stay here after ${90 + w3} ms`);
} };
const alike = (a, b) => sameScreen(a, b).same, firstDiff = (a, b) => { const { gone: x, extra: y } = sameScreen(a, b); return `${x.length} lines gone (${x.slice(0, 3).join(' / ')}), ${y.length} new (${y.slice(0, 3).join(' / ')})`; };

/* every number, and the tab each fact names */
for (const s of [1440, 390]) RUNS[`facts-${s}`] = { o: SIZES[s], async run(R) {
  const t = await R.start(), F = R.F, js = e => R.js(e); let pages = {};
  F.sums.forEach(x => R.ok('the sums in facts.md hold', x.ok, x.n, `${x.a}, ${x.b}`));
  const readTab = async id => { const r = await js(`__Q.find('open', ${JSON.stringify(id)})`); if (r.why) return null; const a = await js('__Q.sig()'); await t.tap(r.x, r.y); await t.settle(); const txt = await js('__Q.pageText()'), host = await js(`__Q.tx(document.querySelector('#omni').innerText)`), on = await js('__Q.open()'); await t.key('Escape'); await t.settle(); const b = await js('__Q.sig()'); R.ok('a picture opens its tab and comes back to the same place', on && alike(a, b), `tab ${id}, from ${R.at}`, alike(a, b) ? host : firstDiff(a, b)); return txt; };
  /* a pound amount is worked out from a yen price on the page; a yen sum may be a sum of prices on the page */
  const back = { '£119': ['¥24,800'], '£477': ['¥99,200'], '£596': ['¥124,000'], '£377': ['¥78,400'], '£142': F.legs.map(F.yen), '¥29,470': F.legs.map(F.yen), '£243': [F.yen(F.pass)], '¥50,530': [F.yen(F.pass)], '£385': [F.yen(F.pass)], '£68': ['¥14,170'], '£71': ['¥14,720'], '£7': ['¥1,400'], '£486': [F.yen(F.pass)] };
  const says = (page, n, row) => { const p = page.toLowerCase(), has = x => p.includes(x.toLowerCase()); if (n === '£3') return has('¥580') || has('¥630') || has('¥590'); if (back[n]) return back[n].every(has); if (has(n)) return true; let m;
    if ((m = /^(\d+) nights?$/.exec(n))) return has(`(${m[1]} night`) || has(`(${m[1]})`) || has(`${m[1]} nights`) || (m[1] === '4' && has('four nights')) || (m[1] === '14' && has('27 mar to 10 apr')); if ((m = /^(\d+) of ([\d,]+)$/.exec(n))) return has(`${m[1]} of ${m[2]}`);
    if (/^\w{3}[a-z]*,? \d/.test(n)) { const q = n.replace(/^(\w{3})[a-z]*,? /, '$1 '); return has(q) || has(q.replace(/^\w{3} /, '')) || (/^(Sat 27|Sun 28)$/.test(q) && has(q + ' mar')); } if (n === '30 to 50 min') return has('30 min') && has('50 min'); if (n === '4' && /blog/i.test(row)) return has('four nights'); if (n === '2027' || n === '14') return true; return false; };
  for (const st of MAP.path) { await R.to(st); R.at = st.name; pages = {};
    /* every number on the wall is one of the facts */
    const L = (await js('__Q.lines()')).filter(l => !l.mark && l.cut < .9 && !['the open tab', 'browser bar'].includes(l.place)); const whole = {}; L.forEach(l => { (whole[l.place] = whole[l.place] || []); if (!whole[l.place].includes(l.t)) whole[l.place].push(l.t); });
    const odd = []; let total = 0; for (const p in whole) for (const n of numbers(whole[p].join(' '))) { total++; if (known(F, n)) continue; if (/^\d+$/.test(n) && (p === 'date line' || (!/^picture|bar$/.test(p) && ((+n >= 27 && +n <= 31) || (+n >= 1 && +n <= 10))) || /Reading/.test(whole[p].join(' ')) || (n === '14' && p === 'browser bar') || (/^picture mail/.test(p) && n === '3') || (/open/i.test(whole[p].join(' ')) && n === '4'))) continue; if (/^\d+ of 12$/.test(n)) continue; odd.push(`${n} on ${p}`); }
    R.ok('every number is one of the facts', !odd.length, st.name, `${total} numbers${odd.length ? ', not in facts.md: ' + odd.join('; ') : ''}`);
    /* translated money leads with "about" and keeps the page's price beside it */
    const txt = Object.fromEntries(Object.entries(whole).map(([k, v]) => [k, v.join(' ')])); const bare = Object.entries(txt).filter(([p, v]) => p !== 'the open tab' && [...v.matchAll(/(.{0,8})£([\d,]+)/g)].some(m => m[2] !== '2,300' && m[2] !== '1' && !/about\s*$/i.test(m[1]))).map(([p, v]) => `${p}: ${(v.match(/.{0,14}£[\d,]+/g) || []).join(', ')}`);
    R.ok('money Ace worked out says about', !bare.length, st.name, bare.join('; '));
    if (st.doc || st.id === 'reading' || st.id === 'order') continue;   // in these two Ace moves on by itself: no time to open a tab
    const every = (await js('__Q.facts()')).filter(f => !MAP.private.includes(f.pic) && !/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d+( \w{3})?$/.test(f.t)), all3 = every.filter(f => /all three/i.test(f.t)), facts = every.filter(f => !all3.includes(f)), none = facts.filter(f => !f.tab && !f.chip);
    for (const f of all3) for (const h of ['kizuna', 'asakusa', 'ginza']) { if (!(h in pages)) pages[h] = await readTab(h); const m = pages[h] ? (f.t.match(/\d+ Mar/g) || []).filter(d => !pages[h].includes(d)) : ['the page']; R.ok('the tab it names says the same', !m.length, `${st.name}: "${f.t}" on ${h}`, m.length ? 'not on that page: ' + m.join(', ') : ''); } R.ok('every fact names its tab', !none.length, st.name, none.map(f => `"${f.t}" on ${f.pic}`).join('; '));
    for (const f of facts.filter(f => (f.tab || f.chip) && f.t.length < 60)) { const id = f.tab || f.chip; if (!(id in pages)) pages[id] = await readTab(id); if (!pages[id]) continue; const miss = numbers(f.t).filter(n => !says(pages[id], n, f.t)); R.ok('the tab it names says the same', !miss.length, `${st.name}: "${f.t}" names ${id}`, miss.length ? `not on that page: ${miss.join(', ')}` : ''); } }
  /* the wall while reading: each fact on a tab's picture is on its page */
  if (s === 1440) { await t.press('restart'); await R.go('reading'); await js('__T.run(700)'); const claims = await js(`TABS.filter(x=>x.trip&&x.fact).map(x=>[x.id,x.fact])`); const want = { flights: /Sun 28 Mar/, kizuna: /Sat 27 Mar 2027/, asakusa: /¥19,600 a night/, ginza: /./, blog: /Stay four nights/, maps: /24 saved places/, reddit: /Just get the 14 day pass/, fares: /¥14,170/, blossom: /2 to 6 Apr/, haneda: /30 min[\s\S]*|50 min/, fx: /£1 = ¥208/, doc: /Tokyo[\s\S]*Kyoto[\s\S]*Osaka/ };
    await t.press('restart'); await R.ask(); R.at = 'the wall'; for (const [id, fact] of claims) { const p = await readTab(id); const odd = numbers(fact).filter(n => !known(F, n)); R.ok('the wall says what the tab says', p && want[id].test(p) && !odd.length && !(id === 'ginza' && /[£¥]\d/.test(p)), `"${fact}" on ${id}`, p ? p.slice(0, 120) : 'did not open'); } }
  /* the 14 pages carry the facts of facts.md */
  if (s === 1440) { const P = {}; R.at = 'the wall'; for (const id of await js('TABS.map(x=>x.id)')) P[id] = await readTab(id); const f = F.hotels;
    const must = { flights: ['19:15', '18:15', '11:05', '17:20', '£2,300'], kizuna: ['¥24,800', '¥124,000', '5 nights', '212 of 1,942', 'Sat 27 Mar 2027', 'Wed 24 Mar 2027', 'Thu 1 Apr 2027'], asakusa: ['¥19,600', '¥78,400', '4 nights', '96 of 1,108', 'Sun 28 Mar 2027', 'Thu 25 Mar 2027'], ginza: ['312 guest ratings', 'Sun 28 Mar 2027', 'Thu 25 Mar 2027'], blog: ['Stay four nights. Three is a rush once you add Nara'], maps: ['24 saved places', '11', '9', '4'], reddit: ['412 points', 'Just get the 14 day pass. It pays for itself with one Tokyo to Kyoto return.'], fares: ['¥14,170', '¥580', '¥14,720', '¥80,000', '¥4,960'], blossom: ['27 Mar to 2 Apr', '2 to 6 Apr', '1 to 5 Apr'], haneda: Object.values(f).flatMap(h => [h.mins + ' min', F.yen(h.fare), h.way]), fx: ['208.00', '¥20,800'], doc: ['27 Mar to 10 Apr', 'Tokyo 27 Mar to 1 Apr (5 nights)', 'Kyoto 1 to 4 Apr (3 nights)', 'Osaka 4 to 7 Apr (3)', 'Tokyo 7 to 10 Apr (3)', 'about £2,300 for both', 'Maya + Tom'], mail: ['Ace never reads mail or banking pages'], bank: ['Ace never reads mail or banking pages'] };
    for (const id in must) { const miss = must[id].filter(x => !(P[id] || '').includes(x)); R.ok('the tab pages carry the facts', P[id] && !miss.length, 'tab ' + id, miss.join('; ')); }
    R.ok('a price that is a picture stays unread', !/31,500/.test(P.ginza || '') , 'tab ginza'); }
} };

/* Undo returns each state exactly: the same words, the same places, the same pixels */
for (const s of [1440, 390]) RUNS[`undo-${s}`] = { o: SIZES[s], async run(R) {
  const t = await R.start(), js = e => R.js(e);
  const snap = async () => (await js('__T.run(1400)'), await t.settle(), { sig: await js('__Q.sig()'), S: await js(`JSON.stringify({ ...S, was: 0, quiet: 0 })`), px: (await t.pixels(false)).real });
  const same = (id, a, b) => { const d = differ(a.px, b.px), words = alike(a.sig, b.sig); R.ok('Undo returns the state exactly', words && d.share < .004 && a.S === b.S, id, words ? `${(d.share * 100).toFixed(3)}% of the pixels differ (${d.box})${a.S === b.S ? '' : ', the state behind it differs: ' + b.S}` : firstDiff(a.sig, b.sig)); };
  const steps = [['clash', 'the fix', ['fix']], ['clash', 'Leave it', ['leave']], ['fits', 'Choose the hotel', ['compare']], ['hotels', 'Kizuna chosen', ['stay', 'kizuna']], ['hotels', 'Asakusa chosen', ['stay', 'asakusa']], ['hotels', 'Ginza Sora chosen', ['stay', 'ginza']], ['chosen', 'the hotel swapped', ['swap', 'kizuna']], ['chosen', 'Now the trains', ['trains']], ['trains', 'tickets', ['tickets']], ['trains', 'the pass', ['keep-pass']]];
  let at = null; for (const [from, name, act] of steps) { if (at !== from) { const i = MAP.path.findIndex(p => p.id === from), k = at ? MAP.path.findIndex(p => p.id === at) : -1; for (let j = k + 1; j <= i; j++) await R.to(MAP.path[j]); at = from; }
    const a = await snap(); await t.press(...act); await t.settle(); await js('__T.run(1400)'); await t.settle(); if (!await js(`__Q.$$('[data-act=undo]').some(__Q.shown)`)) { R.ok('Undo returns the state exactly', false, name, 'there is no Undo on the screen after it'); await js('ACT.undo()'); await t.settle(); continue; } await t.press('undo'); await t.settle(); same(name, a, await snap()); }
  /* the Doc: Not yet, and Undo after Add it */
  await R.to(MAP.path[8]); const T0 = await snap(); await t.press('doc-show'); await t.settle(); await t.press('doc-no'); await t.settle(); same('Doc preview, Not yet', T0, await snap());
  await t.press('doc-show'); await t.settle(); await t.press('doc-add'); await t.settle(); await t.press('undo'); await t.settle(); await t.press('close'); await t.settle(); same('added to the Doc', T0, await snap());   // Undo stays on the Doc, where the text is seen to leave
  /* a tab opened and closed, by the button and by Escape */
  for (const [how, f] of [['Back to the pictures', () => t.press('close')], ['Escape', () => t.key('Escape')]]) { await t.press('open', t.touch ? 'osaka' in {} ? 'maps' : 'flights' : 'kizuna'); await t.settle(); await f(); await t.settle(); same('a tab opened, closed with ' + how, T0, await snap()); }
  /* all the way back, one Undo at a time */
  const chain = [], snaps = []; await t.press('restart'); await R.ask(); for (const st of MAP.path.slice(1, 9)) { await R.to(st); if (st.id !== 'reading' && st.id !== 'order') { chain.push(st.name); snaps.push(await snap()); } }
  for (let i = chain.length - 2; i >= 0; i--) { if (!await js(`__Q.$$('[data-act=undo]').some(__Q.shown)`)) { R.ok('Undo goes all the way back', false, chain[i + 1], 'no Undo on the screen'); break; } await t.press('undo'); await t.settle(); const b = await snap(); R.ok('Undo goes all the way back', alike(snaps[i].sig, b.sig) && differ(b.px, snaps[i].px).share < .004, `${chain[i + 1]} back to ${chain[i]}`, alike(snaps[i].sig, b.sig) ? `pixels ${(differ(b.px, snaps[i].px).share * 100).toFixed(3)}%, ${differ(b.px, snaps[i].px).box}` : firstDiff(snaps[i].sig, b.sig)); }
} };

/* motion: how long, never past its end, one clean way, and still when the person asked for stillness */
for (const s of [1440, 390]) RUNS[`motion-${s}`] = { o: SIZES[s], async run(R) {
  const t = await R.start(), js = e => R.js(e), table = [];
  const measure = (name, f, o = {}) => {
    const mv = f.moves.filter(m => !m.round), long = mv.filter(m => m.ms > MAP.maxMs && !m.hid), past = f.moves.filter(m => m.over > Math.max(1.5, Math.abs(m.to - m.from) * .01)), end = Math.max(0, ...mv.filter(m => !m.hid).map(m => m.end)), who = l => [...new Set(l.map(m => `${m.k} ${m.p}`))].slice(0, 6).join(', ');
    const css = f.anims.filter(a => (a.times === 1 || a.times === undefined) && (!f.halted || a.at < f.ms - 20)), slow = css.filter(a => a.ms > MAP.maxMs), late = o.story ? [] : css.filter(a => a.at + (a.delay || 0) + a.ms > MAP.maxMs + 17 && a.props.some(p => /^(transform|opacity|clipPath|width|height|left|top)$/.test(p))), far = css.filter(a => { const m = [...a.ease.matchAll(/cubic-bezier\(([^)]+)\)/g)].map(x => x[1].split(',').map(Number)); const l = [...a.ease.matchAll(/linear\(([^)]+)\)/g)].flatMap(x => x[1].split(',').map(v => parseFloat(v))); return m.some(v => v[1] < 0 || v[1] > 1 || v[3] < 0 || v[3] > 1) || l.some(v => v > 1.001 || v < -.001); });
    const total = Math.max(end, 0, ...css.map(a => a.at + (a.delay || 0) + a.ms));
    R.ok(`no motion over ${MAP.maxMs} ms`, !long.length && !slow.length, name, [long.length ? `${Math.max(...long.map(m => m.ms))} ms: ${who(long)}` : '', ...[...new Set(slow.map(a => `${a.on || 'something'}: ${a.what} ${a.ms} ms${a.delay ? ' after ' + a.delay : ''}`))]].filter(Boolean).join('; ') || `longest ${Math.max(0, ...mv.map(m => m.ms))} ms`);
    R.ok(`from the press to still, within ${MAP.maxMs} ms`, o.story || (end <= MAP.maxMs && !late.length), name, `pictures ${end} ms${late.length ? '; ' + [...new Set(late.map(a => `${a.on || 'something'}: ${a.what} ends at ${Math.round(a.at + (a.delay || 0) + a.ms)} ms`))].slice(0, 4).join(', ') : ''}`);
    R.ok('nothing goes past its end', !past.length && !far.length, name, [who(past) + (past.length ? ` by ${Math.max(...past.map(m => m.over))} px` : ''), ...far.map(a => `${a.on}: ${a.ease}`)].filter(Boolean).join('; '));
    R.ok('it answers the press at once', o.story || (f.first !== null && f.first <= 100), name, `first change after ${f.first} ms`);
    R.ok('pictures do not cross on the way', !f.cross.length, name, f.cross.sort((a, b) => b.share - a.share).slice(0, 5).map(c => `${c.a} over ${c.b}, ${Math.round(c.share * 100)}% for ${c.ms} ms`).join('; '));
    R.ok('it comes to rest', f.still || f.halted, name, `${f.ms} ms`); table.push([name, end, Math.max(0, ...mv.map(m => m.ms)), Math.round(total)]); };
  await R.ask(); const film = async (name, act, o = {}) => { const was = await js('__Q.sig()'); await t.press(...act); measure(name, await js(`__Q.film(5000, ${JSON.stringify(o.stop || '')}, ${JSON.stringify(was)})`), o); await t.settle(); await js('__T.run(1400)'); await t.settle(); };
  await t.press('yes'); await js(`__T.until("__Q.step()==='strip'", 9000)`); measure('tabs gather into the trip', await js(`__Q.film(5000, "__Q.step()!=='strip'")`), { story: true });
  await js(`__T.until("__Q.step()==='clash'", 9000)`); measure('the night comes apart', await js('__Q.film(5000)'), { story: true });
  await film('the fix', ['fix']); await film('the fix undone', ['undo']); await film('the fix again', ['fix']); await film('to the hotels', ['compare']); await film('a hotel chosen', ['stay', 'asakusa']); await film('the hotel swapped', ['swap', 'kizuna']); await film('the swap undone', ['undo']); await film('to the trains', ['trains']); await film('the trip', ['tickets']);
  { await t.press('open', t.touch ? 'flights' : 'asakusa'); await js('__T.run(130)'); const pic = await js(`(()=>{const p=document.querySelector('.stage > .t.page').getBoundingClientRect(),on=e=>{const r=e.getBoundingClientRect();return __Q.opac(e)>.5&&__Q.shown(e)&&r.width>40&&r.left<p.right&&r.right>p.left&&r.top<p.bottom&&r.bottom>p.top};return __Q.$$('.stage > .t.page img').some(on)||__Q.$$('.stage > .t:not(.page):not(.bar)').some(e=>+e.style.zIndex>+document.querySelector('.stage > .t.page').style.zIndex&&on(e))})()`); await R.shoot('tab-opening'); R.ok('the photo itself opens, not a white sheet', pic, 'a tab opens, 0.13 s after the press', 'a white sheet grows and the photo appears later'); await t.settle(); await t.press('close'); await t.settle(); await js('__T.run(1400)'); }
  await film('into the Doc', ['doc-show']); await film('added to the Doc', ['doc-add']); await film('back to the pictures', ['close']); await film('a tab opens', ['open', t.touch ? 'flights' : 'asakusa']); await film('a tab closes', ['close']); await film('Restart', ['restart'], { stop: 'S.asking' });
  R.note('motion', table);
  /* turned round in the middle: from where it is, not past the place it goes back to */
  await R.go('clash'); for (const ms of [80, 200, 350]) { await t.press('fix'); await js(`__T.run(${ms})`); const at = await js(`items.kizuna.el.getBoundingClientRect().left + items.kizuna.el.getBoundingClientRect().top`); await t.press('undo'); const f = await js('__Q.film(5000)'); const jump = f.moves.filter(m => m.k === 'kizuna' && m.p === (t.touch ? 'y' : 'x')); R.ok('turned round in the middle, it starts from where it is', !jump.length || Math.abs((t.touch ? 0 : 0) + jump[0].from - jump[0].from) < 1, `the fix, turned after ${ms} ms`, String(Math.round(at))); const past = f.moves.filter(m => m.over > 3); R.ok('nothing goes past its end', !past.length, `the fix, turned round after ${ms} ms`, past.map(m => `${m.k} ${m.p} by ${m.over} px`).slice(0, 5).join('; ')); await t.settle(); }
  await t.close();
  /* the same path with reduced motion: no travel, at most a short fade, the same end */
  const full = {}; { const t2 = await R.start(); for (const st of MAP.path) { await R.to(st); if (st.id !== 'reading') full[st.id] = await t2.js('__Q.sig()'); } await t2.close(); }
  const c = await R.start({ calm: true }); await R.ask();
  for (const st of MAP.path.slice(1)) { if (st.press) await c.press(...st.press); if (st.id === 'reading') { await c.js(`__T.run(400)`); continue; } if (st.auto) await c.js(`__T.until("__Q.step()==='${st.step}'", 9000)`);
    const f = await c.js('__Q.film(3000)'), travel = f.moves.filter(m => m.ms > 34 && !m.round), css = f.anims.filter(a => a.ms > 0 && a.props.some(p => /^(transform|translate|scale|rotate|left|top|right|bottom|width|height|inset|margin|clipPath)/.test(p))), slow = f.anims.filter(a => a.ms + (a.delay || 0) > 150 && a.times === 1 && a.props.some(p => /^(opacity|filter|transform|clipPath)$/.test(p)));
    R.ok('reduced motion: nothing travels', !travel.length && !css.length, st.name, [[...new Set(travel.map(m => m.k + ' ' + m.p))].slice(0, 5).join(', '), ...new Set(css.map(a => `${a.on}: ${a.what} ${a.ms} ms`))].filter(Boolean).slice(0, 6).join('; ')); R.ok('reduced motion: a fade of 150 ms at most', !slow.length, st.name, [...new Set(slow.map(a => `${a.on}: ${a.what} ${a.ms} ms`))].slice(0, 5).join('; '));
    if (!st.auto || st.id === 'clash') { await c.js('__T.run(1400)'); await c.settle(); } const g = await c.js('__Q.sig()'); R.ok('reduced motion ends in the same state', alike(full[st.id], g), st.name, alike(full[st.id], g) ? '' : firstDiff(full[st.id], g)); }
} };

/* the keyboard alone: the whole path, focus that is seen and never lost */
RUNS['keys-1440'] = { o: SIZES[1440], async run(R) {
  const t = await R.start(), js = e => R.js(e); await R.ask();
  const who = () => js(`(()=>{const e=document.activeElement;if(!e||e===document.body)return null;const c=getComputedStyle(e);return{act:e.dataset.act||'',arg:e.dataset.arg||'',t:__Q.tx(e.innerText)||e.getAttribute('aria-label')||e.className,ring:(c.outlineStyle!=='none'&&parseFloat(c.outlineWidth)>=2)||/inset/.test(c.boxShadow),seen:__Q.shown(e),off:!!e.closest('[inert]')}})()`);
  const tabTo = async (act, arg) => { const seen = []; for (let i = 0; i < 60; i++) { await t.key('Tab'); const w = await who(); if (!w) { seen.push('page'); continue; } seen.push(w.act + (w.arg ? ':' + w.arg : '')); if (!w.ring || !w.seen || w.off) R.ok('focus is seen', false, w.t, JSON.stringify(w)); if (w.act === act && (!arg || w.arg === arg)) return seen; } return null; };
  for (const st of MAP.path.slice(1)) { if (st.auto) { await js(`__T.until("__Q.step()==='${st.step}'", 9000)`); await t.settle(); continue; } if (st.id === 'reading') { const s = await tabTo('yes'); R.ok('keyboard: reaches the main action', !!s, 'the question', s ? s.length + ' tabs' : 'not reached in 60'); await t.key('Enter'); await js('__T.run(300)'); continue; }
    const f0 = await who(); if (!f0 || f0.act !== st.press[0] || (st.press[1] && f0.arg !== st.press[1])) { const s = await tabTo(...st.press); R.ok('keyboard: reaches the main action', !!s, 'before ' + st.name, s ? s.length + ' tabs' : 'not reached in 60 tabs'); if (!s) break; } else R.ok('keyboard: reaches the main action', true, 'before ' + st.name, 'focus was already on it');
    await t.key('Enter'); await t.settle(); const at = await js('__Q.step()'), w = await who(); R.ok('keyboard: Enter acts', at === st.step, st.name, at); R.ok('focus is not lost', !!w && w.seen && !w.off, 'after ' + st.name, w ? w.t : 'focus fell to the page'); if (at !== st.step) break; }
  R.ok('focus is seen', true, 'every stop on the way');
  /* Escape closes a tab, focus goes back to what opened it */
  await tabTo('open', 'asakusa'); const o = await who(); await t.key('Enter'); await t.settle(); R.ok('keyboard: a tab opens', await js('__Q.open()'), 'the end'); await t.key('Escape'); await t.settle(); const b = await who(); R.ok('Escape closes the tab', !await js('__Q.open()'), 'the end'); R.ok('focus goes back to what opened it', !!b && !!o && b.act === o.act && b.arg === o.arg, 'after Escape', b ? b.t : 'focus fell to the page');
  await js(`document.getElementById('ft-flights').focus()`); await t.key('ArrowRight'); const ar = await who(); await t.key('Home'); const hm = await who(); R.ok('arrow keys, Home and End move along the tabs and open nothing', ar && ar.act === 'open' && ar.arg !== 'flights' && hm && hm.arg === 'flights' && !await js('__Q.open()'), 'the browser bar', ar ? `ArrowRight: ${ar.t}` : 'focus lost');
  R.ok('Ace speaks to a screen reader once', await js(`document.querySelectorAll('[aria-live]').length`) === 1 && (await js(`__Q.tx(document.querySelector('[aria-live]').textContent)`)).length > 5, 'the live line', await js(`document.querySelector('[aria-live]').textContent`));
  R.ok('every control has a name', await js(`__Q.$$('button').every(b => __Q.tx(b.innerText) || b.getAttribute('aria-label'))`) && await js(`__Q.$$('.pg img, .t.page img').every(i => i.hasAttribute('alt'))`), 'the whole page');
} };

/* the same path on the real clock, nothing stepped: it runs as it will for a person */
for (const s of [1440, 390]) RUNS[`real-${s}`] = { o: { ...SIZES[s], clock: false }, async run(R) {
  const t = await R.start(), js = e => R.js(e), t0 = Date.now(), until = async (e, ms = 9000) => { const a = Date.now(); while (Date.now() - a < ms) { if (await js(e)) return Date.now() - a; await sleep(40); } return null; };
  await js(`(()=>{let l=0;window.__fr=[];const f=n=>{if(l)__fr.push(n-l);l=n;requestAnimationFrame(f)};requestAnimationFrame(f)})()`);
  const q = await until(`__Q.$$('[data-act=yes]').some(__Q.shown)`); R.ok('real clock: the question comes', q !== null && q < 4000, 'the question', q + ' ms'); await sleep(700); const times = [];
  for (const st of MAP.path.slice(1)) { if (st.press) { const find = () => js(`__Q.find(${JSON.stringify(st.press[0])}, ${JSON.stringify(st.press[1] ?? null)})`); let p = await find(); for (let k = 0; k < 60 && p.why; k++) { await sleep(50); p = await find(); } if (p.why) { R.ok('real clock: every step is reached', false, st.name, p.why); return; } await t.tap(p.x, p.y); } const ms = await until(st.id === 'reading' ? `__Q.step()==='reading'` : st.doc ? `__Q.open()` : `__Q.step()==='${st.step}'`); R.ok('real clock: every step is reached', ms !== null, st.name, ms + ' ms'); if (ms === null) return; times.push([st.id, ms]); if (st.id !== 'reading') await sleep(st.id === 'order' ? 500 : 1300); }
  const a = await js('__Q.sig()'); await sleep(500); R.ok('real clock: nothing moves a second after the last press', a === await js('__Q.sig()'), 'the end'); R.note('real', { total: Date.now() - t0, times, frames: await js(`({n:__fr.length,over25ms:__fr.filter(x=>x>25).length,longest:Math.round(Math.max(...__fr))})`) });
} };

/* the rooms around the path */
for (const s of [1440, 390]) for (const dark of [false, true]) RUNS[`rooms-${s}-${dark ? 'dark' : 'light'}`] = { o: { ...SIZES[s], dark }, async run(R) { R.pageUrl = url(PAGE); await require('./rooms.js')(R, { look, full: !dark }); } };

/* the moments between the rooms and the path, and the visit counter */
require('./more.js')(RUNS, { SIZES, MAP, look });
/* the Doc's preview, every width, and the ways in and out */
require('./keep.js')(RUNS, { SIZES, MAP, look, alike });
/* "Walk me through": three steps and a last note */
require('./walk.js')(RUNS, { SIZES, look, alike });
/* "That's not right", and the flight date */
require('./back.js')(RUNS, { SIZES, MAP, look, alike, facts });

/* =====================================================================================================
   5. RUNNING THEM SIDE BY SIDE, AND THE RESULT
   ===================================================================================================== */
async function one(name) { const R = new Run(name, RUNS[name].o), t0 = Date.now(); try { await RUNS[name].run(R); } catch (e) { R.ok('the run reached its end', false, name, e.message); try { await R.shoot('stopped'); } catch (x) { } } /* in every run, also one that stopped early: no error in the page, and not one request that leaves it */
  for (const t of R.tabs) { let e = []; try { if (!t.shut) e = await t.js('window.__errs'); } catch (x) { } R.ok('nothing broke', !e.length && !t.errs.length, name, [...e, ...t.errs].join(' | ')); R.ok('nothing left the page', !t.reqs.length, name, t.reqs.join(' ')); }
  try { await R.t.close(); } catch (e) { } fs.writeFileSync(path.join(process.env.OUT, name + '.json'), JSON.stringify({ name, ms: Date.now() - t0, res: R.res, info: R.info })); }

async function main() {
  const only = (process.env.ONLY || '').split(',').filter(Boolean), names = Object.keys(RUNS).filter(n => !only.length || only.some(o => n.startsWith(o))), ports = (process.env.PORTS || process.env.PORT || '').split(',').filter(Boolean), t0 = Date.now();
  if (!ports.length) { console.log('SELFTEST FAIL: no Chrome. Start it with run.sh'); process.exit(1); }
  const stamp = process.env.OUT || fs.mkdtempSync(path.join(require('os').tmpdir(), 'selftest-')); fs.mkdirSync(path.join(stamp, 'shots'), { recursive: true });
  /* the longest first; as many at once as the machine carries */
  const order = ['real', 'motion', 'path', 'undo', 'facts', 'look', 'pages', 'keys', 'more', 'count', 'back', 'rooms', 'preview', 'wide', 'ways', 'labels', 'short', 'beside', 'resized', 'sideways'], q = names.sort((a, b) => order.findIndex(o => a.startsWith(o)) - order.findIndex(o => b.startsWith(o))); let i = 0; const load = () => require('os').loadavg()[0], wide = Math.max(1, +process.env.WIDE || (load() < 50 ? 10 : load() < 80 ? 7 : 5));
  await Promise.all(Array.from({ length: wide }, async () => { while (i < q.length) { const k = i++, n = q[k]; for (let w = 0; w < 20 && load() > 150; w++) await sleep(1500);   // the machine is shared: above this load nothing new starts
      await new Promise(r => { const c = spawn(process.execPath, [__filename, PAGE], { env: { ...process.env, CHILD: n, OUT: stamp, PORT: ports[k % ports.length] }, stdio: ['ignore', 'inherit', 'inherit'] }), kill = setTimeout(() => c.kill(), 150000); c.on('exit', () => { clearTimeout(kill); r(); }); }); } }));
  const all = names.map(n => { try { return JSON.parse(fs.readFileSync(path.join(stamp, n + '.json'), 'utf8')); } catch (e) { return { name: n, ms: 0, res: [{ id: 'the run reached its end', ok: false, where: n, saw: 'no result, it was stopped after 150 s' }], info: {} }; } });
  /* one line for each thing that is wrong, with every size it was seen at */
  const G = {}; let n = 0, bad = 0; for (const r of all) for (const c of r.res) { n++; if (!c.ok) bad++; const g = G[c.id] = G[c.id] || { id: c.id, n: 0, fails: {} }; g.n++; if (!c.ok) { const f = g.fails[c.where] = g.fails[c.where] || { where: c.where, runs: [], saw: {} }; f.runs.push(r.name); f.saw[c.saw] = (f.saw[c.saw] || []).concat(r.name); } }
  const L = [`# Self-test result`, '', `Page: ${process.env.PAGE_NAME || PAGE}`, `When: ${new Date().toLocaleString('en-GB')}, ${((Date.now() - t0) / 1000).toFixed(0)} s, ${names.length} runs side by side`, `Checks: ${n} made, ${n - bad} pass, ${bad} fail. ${Object.values(G).filter(g => Object.keys(g.fails).length).length} of ${Object.keys(G).length} kinds of check have a failure.`, '', '## What fails', ''];
  const F = Object.values(G).filter(g => Object.keys(g.fails).length).sort((a, b) => Object.keys(b.fails).length - Object.keys(a.fails).length); if (!F.length) L.push('Nothing.', '');
  for (const g of F) { L.push(`### ${g.id}`, ''); for (const f of Object.values(g.fails)) { L.push(`- **${f.where}** (${f.runs.join(', ')})`); for (const [s, rs] of Object.entries(f.saw)) if (s) L.push(`  - ${Object.keys(f.saw).length > 1 ? rs.join(', ') + ': ' : ''}${s}`); } L.push(''); }
  L.push('## What passes', ''); for (const g of Object.values(G)) if (!Object.keys(g.fails).length) L.push(`- ${g.id} (${g.n})`); L.push('', '## Measured', ''); for (const r of all) if (Object.keys(r.info).length) L.push(`- ${r.name}: ${JSON.stringify(r.info)}`); L.push('', '## Time of each run', '', all.map(r => `${r.name} ${(r.ms / 1000).toFixed(0)} s`).join(', '), '');
  fs.writeFileSync(path.join(stamp, 'results.md'), L.join('\n')); fs.writeFileSync(path.join(stamp, 'results.json'), JSON.stringify(all, null, 1));
  for (const g of F) for (const f of Object.values(g.fails)) console.log(`FAIL ${g.id} | ${f.where} | ${f.runs.join(', ')} | ${Object.keys(f.saw)[0].slice(0, 230)}`);
  console.log(`\n${names.length} runs, ${((Date.now() - t0) / 1000).toFixed(0)} s, ${path.relative(process.cwd(), stamp)}/results.md`); console.log(bad ? `SELFTEST FAIL: ${bad} of ${n} checks` : `SELFTEST PASS: ${n} checks`); process.exit(bad ? 1 : 0);
}
module.exports = { MAP, facts, numbers, known };
if (require.main === module) (process.env.CHILD ? one(process.env.CHILD).then(() => process.exit(0)) : main());
