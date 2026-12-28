'use strict';
/* The tools under the self-test: the page-side eyes, a clock that is stepped by hand, real presses, and pixels.
   No library, no install, no network. */
const zlib = require('zlib');

/* ---------- 1. the stepped clock, put into the page before its own script runs ----------
   Timers, frames and performance.now() follow a clock the test moves, 1/60 s at a time. CSS transitions and
   animations are held to the same clock. So a motion is measured exactly, on a slow machine too. */
const CLOCK = () => {
  const R = window.__T = { now: 0, id: 1, raf: new Map(), timers: new Map(), seen: new Map(), clicks: 0,
    real: { st: window.setTimeout.bind(window), raf: window.requestAnimationFrame.bind(window) } };
  performance.now = () => R.now;
  window.setTimeout = (f, ms, ...a) => { const id = R.id++; R.timers.set(id, { at: R.now + Math.max(0, +ms || 0), f, a }); return id; };
  window.setInterval = (f, ms, ...a) => { const id = R.id++; R.timers.set(id, { at: R.now + Math.max(4, +ms || 0), every: Math.max(4, +ms || 0), f, a }); return id; };
  window.clearTimeout = window.clearInterval = id => { R.timers.delete(id); };
  window.requestAnimationFrame = f => { const id = R.id++; R.raf.set(id, f); return id; };
  window.cancelAnimationFrame = id => { R.raf.delete(id); };
  R.call = (f, a = []) => { try { typeof f === 'function' ? f(...a) : 0; } catch (e) { window.__errs.push(String(e && e.stack || e)); } };
  R.moving = () => document.getAnimations().filter(a => a.playState !== 'finished' && a.playState !== 'idle' && a.effect && a.effect.getComputedTiming().endTime !== Infinity);
  R.css = () => {
    for (const a of document.getAnimations()) {
      if (a.playState === 'finished' || a.playState === 'idle' || !a.effect) continue;
      let s = R.seen.get(a);
      if (!s) { s = { t0: R.now - (+a.currentTime || 0) }; R.seen.set(a, s); try { a.pause(); } catch (e) { } if (R.onAnim) R.onAnim(a); }
      const end = a.effect.getComputedTiming().endTime, tt = R.now - s.t0;
      try { if (end !== Infinity && tt >= end) { a.finish(); R.seen.delete(a); } else a.currentTime = tt; } catch (e) { }
    }
  };
  R.frame = (dt = 1000 / 60) => {
    const end = R.now + dt;
    for (let guard = 0; guard < 5000; guard++) {
      let n = null; for (const [id, t] of R.timers) if (t.at <= end && (!n || t.at < n[1].at)) n = [id, t];
      if (!n) break;
      R.now = Math.max(R.now, n[1].at);
      if (n[1].every) n[1].at += n[1].every; else R.timers.delete(n[0]);
      R.call(n[1].f, n[1].a);
    }
    R.now = end;
    const q = [...R.raf.values()]; R.raf.clear(); q.forEach(f => R.call(f, [R.now]));
    R.css();
  };
  R.run = ms => { const end = R.now + ms; while (R.now < end - .01) {
    if (!R.raf.size && !document.getAnimations().some(a => a.playState !== 'finished' && a.playState !== 'idle')) { let next = end; for (const t of R.timers.values()) next = Math.min(next, t.at); if (next - R.now > 20) { R.now = next - .5; continue; } }
    R.frame(Math.min(1000 / 60, end - R.now)); } return R.now; };
  /* still: nothing moves, and nothing is due in the next moment. A later step of the story may still be waiting. */
  R.still = (soon = 320) => { if (R.raf.size) return false; if (R.moving().length) return false; for (const t of R.timers.values()) if (!t.every && t.at <= R.now + soon) return false; return true; };
  R.settle = (max = 4000, soon = 320) => { const t0 = R.now; do R.frame(); while (!R.still(soon) && R.now - t0 < max); return { ms: Math.round(R.now - t0), still: R.still(soon) }; };
  R.until = (js, max = 8000) => { const t0 = R.now, f = new Function('return (' + js + ')'); while (R.now - t0 < max) { let ok = false; try { ok = f(); } catch (e) { } if (ok) return true; R.frame(); } return false; };
  addEventListener('click', () => { R.clicks++; }, true);
};

/* ---------- 2. the eyes: what a person could see, where, over what ---------- */
const EYES = () => {
  window.__errs = []; addEventListener('error', e => window.__errs.push(e.message)); addEventListener('unhandledrejection', e => window.__errs.push(String(e.reason)));
  const $$ = (s, r = document) => { try { return [...r.querySelectorAll(s)]; } catch (e) { return []; } };
  const tx = s => String(s || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  let memo = null; const once = f => (...a) => { if (memo) return f(...a); memo = new Map(); try { return f(...a); } finally { memo = null; } };   // one look: each element is measured once
  const opac = el => { if (!el || el.nodeType !== 1) return 1; if (memo && memo.has(el)) return memo.get(el); const o = +getComputedStyle(el).opacity * opac(el.parentElement); if (memo) memo.set(el, o); return o; };
  const HIDE = '.sr,.x-sr,#meter,script,style,title,noscript,template';
  const shown = el => { if (!el || !el.isConnected || el.closest(HIDE)) return false; const c = getComputedStyle(el); if (c.visibility !== 'visible' || c.display === 'none') return false; const r = el.getBoundingClientRect(); return r.width > .5 && r.height > .5 && opac(el) > .05; };
  const alpha = c => { const m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return c === 'transparent' ? 0 : 1; const p = m[1].split(/[ ,/]+/).filter(Boolean); return p.length > 3 ? +p[3] : 1; };
  const box = e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  const favs = () => { const m = {}; $$('#favs .ft').forEach(f => { const v = f.querySelector('.fav'); if (v) m[tx(v.textContent) + '|' + getComputedStyle(v).backgroundColor] = f.id.replace('ft-', ''); }); return m; };
  const favId = e => favs()[tx(e.textContent) + '|' + getComputedStyle(e).backgroundColor] || null;
  const Q = window.__Q = { $$, tx, shown, opac, favId };
  /* the name of the place an element is in, as a person would say it */
  Q.place = el => {
    const rm = el.closest('[data-room]'); if (rm) return { panel: 'Ask Ace', guide: 'the walk through', notes: 'Build notes', deadline: 'the last free day', sheet: 'the trip sheet', kept: 'the note after a reload', strip: 'prototype bar' }[rm.dataset.room] || rm.dataset.room;
    if (el.closest('.t.bar')) return "Ace's bar";
    if (el.closest('.t.page')) return 'the open tab';
    const t = el.closest('.stage .t');
    if (t) { const n = Q.id(t); return n ? 'picture ' + n : 'a picture'; }
    if (el.closest('.hop')) return 'ride label'; if (el.closest('.prog3')) return 'the Dates, Hotel, Trains line'; if (el.closest('.rl')) return 'date line'; if (el.closest('.chrome')) return 'browser bar'; if (el.closest('.proto')) return 'prototype bar';
    return el.closest('[aria-label]') ? el.closest('[aria-label]').getAttribute('aria-label') : el.tagName.toLowerCase();
  };
  Q.id = t => { try { for (const k in items) if (items[k].el === t) return k; } catch (e) { } const h = t.querySelector('.hit'); return h ? h.dataset.arg : t.dataset.id || ''; };
  const paints = e => { if (e.tagName === 'IMG') return true; const c = getComputedStyle(e); if (e instanceof SVGElement) return e.tagName !== 'svg' && e.tagName !== 'g' && (c.fill !== 'none' || c.stroke !== 'none'); return alpha(c.backgroundColor) > .05 || c.backgroundImage !== 'none'; };
  /* is this point of the text cut off by a box around it that hides what sticks out? */
  const hidden = (el, x, y) => { for (let e = el; e && e !== document.body; e = e.parentElement) { const c = getComputedStyle(e); if (c.clipPath !== 'none') return true; if (e !== el || c.display !== 'inline') if (c.overflowX !== 'visible' || c.overflowY !== 'visible' || /paint|strict|content/.test(c.contain)) { const r = e.getBoundingClientRect(); if (x < r.left - .5 || x > r.right + .5 || y < r.top - .5 || y > r.bottom + .5) return true; } } return false; };
  const inside = (e, x, y) => { const r = e.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  /* every line of text a person can see: where it is, its colour, what lies over it, and how much of it is cut off */
  Q.lines = once(keep => {
    const css = document.createElement('style'); css.textContent = '*,*::before,*::after{pointer-events:auto!important}'; document.head.append(css);
    const inert = $$('[inert]').filter(e => opac(e) > .05); inert.forEach(e => { e.inert = false; });
    const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), rg = document.createRange(); let n;
    while ((n = w.nextNode())) {
      const t = tx(n.data), el = n.parentElement; if (!t || !shown(el)) continue;
      rg.selectNodeContents(n); const c = getComputedStyle(el), place = Q.place(el), o = opac(el), mark = !!el.closest('.fav');
      let sc = el.parentElement; while (sc && !(/(auto|scroll)/.test(getComputedStyle(sc).overflowY) && sc.scrollHeight > sc.clientHeight + 1)) sc = sc.parentElement;
      const sr = sc && sc !== document.documentElement && sc !== document.body ? sc.getBoundingClientRect() : null;
      const had = [];   // a line that ends in dots comes twice from Chrome, whole and as shown, from the same spot: it is one line
      for (const r of rg.getClientRects()) {
        if (r.width < 2 || r.height < 2) continue;
        if (had.some(h => Math.abs(h.x - r.x) < 1 && Math.abs(h.y - r.y) < 1)) continue; had.push(r);
        if (sr && (r.top < sr.top - 1 || r.bottom > sr.bottom + 1)) continue;   // scrolled out of a page: not cut, only further down
        const over = {}; let cut = 0, cov = 0, all = 0;
        for (const fy of [.255, .5, .7]) for (const fx of [.02, .2, .4, .6, .8, .98]) {
          const x = r.left + r.width * fx, y = r.top + r.height * fy; all++;
          if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) { cut++; continue; }
          const st = document.elementsFromPoint(x, y), i = st.findIndex(e => e === el || el.contains(e));
          if (i < 0) { if (hidden(el, x, y)) cut++; continue; }
          const top = st.slice(0, i).find(e => !e.contains(el) && !el.contains(e) && opac(e) > .3 && inside(e, x, y) && paints(e));
          if (top) { cov++; const k = top.closest('.t.page') ? 'page' : Q.place(top) + (top.closest('.chip') ? ' (site label)' : top.closest('.mini') ? ' (small tab picture)' : top.closest('.hop') ? '' : top.closest('.meet') ? ' (tick)' : ''); over[k] = (over[k] || 0) + 1; }
        }
        if (over.page && over.page >= cov) continue;   // under an opened tab: put away, not covered
        out.push({ t, place, x: r.left, y: r.top, w: r.width, h: r.height, color: c.webkitTextFillColor || c.color, o, fs: parseFloat(c.fontSize), fw: +c.fontWeight, mark, cut: cut / all, cov: cov / all, over: Object.keys(over).join(', '), scroll: !!sr, room: (el.closest('[data-room]') || { dataset: {} }).dataset.room || '', ...(keep ? { el } : {}) });
      }
    }
    css.remove(); inert.forEach(e => { e.inert = true; });
    return out;
  });
  /* words that end in dots, or are cut by their own box */
  Q.clamped = () => $$('body *').filter(e => shown(e) && [...e.childNodes].some(n => n.nodeType === 3 && tx(n.data)) && !e.closest('.omni')).filter(e => { const c = getComputedStyle(e); return (c.webkitLineClamp !== 'none' && e.scrollHeight > e.clientHeight + 2) || (c.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1); }).map(e => ({ t: tx(e.textContent), place: Q.place(e) }));
  Q.tiles = () => $$('.stage > .t').filter(shown).map(e => ({ id: Q.id(e), kind: ['bar', 'page', 'mini', 'alt', 'lift', 'loss'].filter(k => e.classList.contains(k)).join(' '), img: !!e.querySelector('.pic img'), ...box(e), o: opac(e) }));
  Q.stage = () => box(document.querySelector('.stage'));
  /* scrolled out of its own box: further down, not covered */
  const away = (e, r) => { let s = e.parentElement; while (s && !(/(auto|scroll)/.test(getComputedStyle(s).overflowY) && s.scrollHeight > s.clientHeight + 1)) s = s.parentElement; if (!s || s === document.body || s === document.documentElement) return false; const q = s.getBoundingClientRect(), y = r.y + r.h / 2; return y < q.top + 2 || y > q.bottom - 2; };
  Q.btns = () => $$('button,a[href],[role=button],input,select,textarea').filter(e => shown(e) && !e.closest('[inert]')).map(e => { const r = box(e), c = getComputedStyle(e), h = document.elementFromPoint(r.x + r.w / 2, r.y + r.h / 2), b = getComputedStyle(e, '::before'); let hh = r.h, hw = r.w;
    if (b.content !== 'none' && b.position === 'absolute') { hh = Math.max(hh, parseFloat(b.height) || 0); hw = Math.max(hw, parseFloat(b.width) || 0); }
    return { t: tx(e.innerText) || tx(e.getAttribute('aria-label')), act: e.dataset.act || '', room: (e.closest('[data-room]') || { dataset: {} }).dataset.room || '', arg: e.dataset.arg || '', place: Q.place(e), ...r, hh, hw, main: /gradient/.test(c.backgroundImage) && e.tagName === 'BUTTON', fill: c.backgroundColor + c.backgroundImage, solid: alpha(c.backgroundColor) > .5, free: away(e, r) || !!h && (h === e || e.contains(h) || (e.classList.contains('hit') && !!h.closest('.t') && h.closest('.t') === e.closest('.t'))), by: h ? (typeof h.className === 'string' ? h.className : h.tagName) + (opac(h) < .05 ? ', which nobody can see' : '') : 'nothing', off: e.disabled }; });
  Q.text = sel => { const e = typeof sel === 'string' ? $$(sel).find(shown) || document.querySelector(sel) : sel; return e ? tx(e.innerText) : ''; };
  /* only the words that can be seen: a value rolled out of its window does not count */
  const plain = L => tx(L.filter(l => l.cut < .5 && l.cov < .9 && !l.mark).map(l => l.t).filter((t, i, a) => t !== a[i - 1]).join(' '));
  Q.pic = id => plain(Q.lines().filter(l => l.place === 'picture ' + id));
  Q.screen = () => plain(Q.lines().filter(l => !['browser bar', 'prototype bar'].includes(l.place)));
  Q.step = () => { const s = document.querySelector('.stage'); return s ? s.dataset.step : ''; };
  Q.open = () => { const p = $$('.stage > .t.page').find(e => shown(e) && e.classList.contains('show')); return !!p; };
  Q.pageText = () => { const p = document.querySelector('.stage > .t.page'); if (!p) return ''; const o = []; const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) if (tx(n.data) && !n.parentElement.closest('svg,script,style')) o.push(/^[,.;:)]/.test(tx(n.data)) && o.length ? o.pop() + tx(n.data) : tx(n.data)); return o.join(' '); };
  /* the whole screen in words and places. Two equal strings: the same screen. */
  Q.sig = once(() => { const r = n => Math.round(n), L = []; Q.tiles().forEach(t => L.push(['pic', t.id, t.kind, r(t.x), r(t.y), r(t.w), r(t.h), t.o.toFixed(2)].join(' ')));
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), rg = document.createRange(); let n;
    while ((n = w.nextNode())) { const el = n.parentElement; if (!tx(n.data) || !shown(el)) continue; rg.selectNodeContents(n); const b = rg.getBoundingClientRect(); if (b.width) L.push(['txt', tx(n.data), r(b.left), r(b.top), getComputedStyle(el).color].join(' ')); }
    $$('button').filter(shown).forEach(b => { const q = box(b); L.push(['btn', b.dataset.act, b.dataset.arg, b.getAttribute('aria-pressed'), b.getAttribute('aria-expanded'), !!b.closest('[inert]'), r(q.x), r(q.y), r(q.w), r(q.h)].join(' ')); });
    return L.join('\n'); });
  /* every row on a picture or a ride label that states something with a number, and the tab it names */
  Q.facts = () => { const out = [], done = new Set(), L = Q.lines(true).filter(l => !l.mark && l.cut < .5 && l.cov < .9 && /^picture|^ride label/.test(l.place) && !l.el.closest('.art'));
    for (const l of L) { if (!/\d/.test(l.t)) continue; const t = l.el.closest('.stage > .t, .hop'); let row = l.el;
      const stop = e => e === t || /(^| )(f|hf|hb|cf|top|faces|legs|sm)( |$)/.test(e.className) || e.tagName === 'DL';
      if (t.classList.contains('hop')) row = t; else while (row !== t && row.parentElement && !stop(row.parentElement) && !row.querySelector('.fav')) row = row.parentElement;
      if (done.has(row)) continue; done.add(row); const own = row.querySelector('.fav'), near = [...t.querySelectorAll('.chip .fav, .fav')].find(shown);
      out.push({ pic: t.classList.contains('hop') ? 'ride label' : Q.id(t), t: tx(L.filter(x => row.contains(x.el)).map(x => x.t).join(' ')), tab: own ? favId(own) : null, chip: near ? favId(near) : null }); }
    return out; };
  /* a press: the middle of the first control that fits and is not covered */
  Q.find = (act, arg) => { const all = $$(`[data-act="${act}"]` + (arg != null ? `[data-arg="${arg}"]` : '')).filter(e => shown(e) && !e.closest('[inert]')); let why = all.length ? 'covered' : 'missing';
    for (const e of all) { const r = e.getBoundingClientRect(); for (const [fx, fy] of [[.5, .5], [.5, .3], [.3, .5], [.12, .5], [.5, .16], [.5, .8], [.85, .5], [.2, .85]]) { const x = r.left + r.width * fx, y = r.top + r.height * fy, h = document.elementFromPoint(x, y); if (h && (h === e || e.contains(h))) return { x, y, t: tx(e.innerText) || e.getAttribute('aria-label') }; } }
    return { why }; };
  /* a film of everything that moves after a press, stepped frame by frame */
  Q.film = (max = 5000, stop = '', was = '') => {
    const T = window.__T, S = new Map(), anims = [], t0 = T.now, SEL = '.stage > .t, .hop, .rl, .meet, .axis, .ft, .favs .grp', halt = stop ? new Function('return (' + stop + ')') : null;
    const key = e => e.classList.contains('t') ? Q.id(e) || 'bar' : e.classList.contains('ft') ? 'tab mark ' + e.id.slice(3) : e.classList.contains('hop') ? 'ride label ' + tx(e.innerText) : e.classList.contains('rl') ? 'date ' + tx(e.innerText) : e.classList[0];
    const look = () => { const now = T.now - t0; $$(SEL).forEach(e => { if (e.id === 'meter') return; const o = opac(e), vis = getComputedStyle(e).visibility === 'visible' ? o : 0, r = e.getBoundingClientRect(); let s = S.get(e); if (!s) S.set(e, s = { k: key(e), kind: e.className, f: [] }); s.f.push([now, r.left, r.top, r.width, r.height, vis]); }); };
    T.onAnim = a => { const tm = a.effect.getTiming(), k = a.effect.getKeyframes(), el = a.effect.target; const ease = [...new Set([tm.easing, ...k.map(x => x.easing)])].filter(x => x && x !== 'linear');
      anims.push({ at: Math.round(T.now - t0), on: el ? (el.className && el.className.baseVal !== undefined ? 'svg ' + el.tagName : (el.className || el.tagName)) + '' : '', what: a.transitionProperty || a.animationName || a.id || 'motion', ms: +tm.duration || 0, delay: tm.delay, times: tm.iterations, ease: ease.join(' ') || 'linear', props: [...new Set(k.flatMap(x => Object.keys(x)))].filter(p => !['offset', 'computedOffset', 'easing', 'composite'].includes(p)) }); };
    let halted = false, answer = null; const seen1 = () => { if (was && answer === null && T.now - t0 <= 420 && Q.sig() !== was) answer = Math.round(T.now - t0); };
    T.css(); T.frame(); look(); seen1();
    do { T.frame(); look(); seen1(); if (halt && halt()) { halted = true; for (const v of S.values()) if (v.f.length > 1) v.f.pop(); break; } } while (!T.still() && T.now - t0 < max);
    T.onAnim = null;
    const moves = [], P = ['x', 'y', 'width', 'height'];
    for (const s of S.values()) { const seen = s.f.filter(f => f[5] > .05); if (seen.length < 2 || !s.f.length) continue;
      P.forEach((p, i) => { const v = s.f.map(f => f[i + 1]), a = v[0], b = v[v.length - 1]; let hi = Math.max(...v), lo = Math.min(...v); const go = b - a;
        /* a thing that was not there appears in its place: only what is seen counts */
        const f0 = s.f.findIndex(f => f[5] > .05), a2 = v[f0], go2 = b - a2, big = Math.abs(go2) > 4 ? go2 : 0;
        if (!big) { const away = Math.max(hi - Math.max(a, b), Math.min(a, b) - lo); if (away > 6 && seen.length > 3 && f0 === 0) moves.push({ k: s.k, p, from: Math.round(a2), to: Math.round(b), ms: 0, start: 0, end: 0, over: Math.round(away), round: true }); return; }
        let s0 = f0, s1 = s.f.length - 1; while (s0 < v.length - 1 && Math.abs(v[s0 + 1] - a2) < 1) s0++;
        while (s1 > 0 && Math.abs(v[s1 - 1] - b) <= Math.max(1, Math.abs(go2) * .02)) s1--;
        const w = v.slice(f0), past = go2 > 0 ? Math.max(...w) - b : b - Math.min(...w);
        moves.push({ k: s.k, p, from: Math.round(a2), to: Math.round(b), ms: Math.round(s.f[s1][0] - s.f[s0][0]), start: Math.round(s.f[s0][0]), end: Math.round(s.f[s1][0]), over: +past.toFixed(1), hid: s.f[s.f.length - 1][5] < .05 }); }); }
    /* two big pictures over each other on the way: the worst share of the smaller one, and for how long */
    const T2 = [...S.values()].filter(s => /(^| )t( |$)/.test(s.kind) && !/bar|page/.test(s.kind)), cross = [];
    const ends = s => s.f[s.f.length - 1], over = (a, b) => { const w = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]), h = Math.min(a[2] + a[4], b[2] + b[4]) - Math.max(a[2], b[2]); return w > 0 && h > 0 ? w * h / Math.max(1, Math.min(a[3] * a[4], b[3] * b[4])) : 0; };
    const big = T2.filter(s => ends(s)[5] > .5 && s.f[0][5] > .5 && ends(s)[3] * ends(s)[4] > 14000);
    for (let i = 0; i < big.length; i++) for (let j = i + 1; j < big.length; j++) { const A = big[i], B = big[j]; if (over(ends(A), ends(B)) > .02 || over(A.f[0], B.f[0]) > .02) continue; let m = 0, n = 0; for (let k = 0; k < Math.min(A.f.length, B.f.length); k++) { const o = over(A.f[k], B.f[k]); if (o > m) m = o; if (o > .15) n++; } if (m > .15) cross.push({ a: A.k, b: B.k, share: +m.toFixed(2), ms: Math.round(n * 1000 / 60) }); }
    return { ms: Math.round(T.now - t0), still: T.still(), halted, first: answer, moves, anims, cross };
  };
};

/* ---------- 3. pixels: a PNG reader, and contrast measured on them ---------- */
function png(buf) {
  let p = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (p < buf.length) { const n = buf.readUInt32BE(p), k = buf.toString('latin1', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + n); if (k === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; } else if (k === 'IDAT') idat.push(d); else if (k === 'IEND') break; p += 12 + n; }
  const ch = ct === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat)), st = w * ch, px = new Uint8Array(st * h);
  for (let y = 0, i = 0; y < h; y++) { const f = raw[i++], o = y * st, u = o - st;
    for (let x = 0; x < st; x++, i++) { const a = x >= ch ? px[o + x - ch] : 0, b = y ? px[u + x] : 0; let v = raw[i];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) { const c = x >= ch && y ? px[u + x - ch] : 0, q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[o + x] = v; } }
  return { w, h, ch, px };
}
const LIN = Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
const lum = (r, g, b) => .2126 * LIN[r] + .7152 * LIN[g] + .0722 * LIN[b];
const ratio = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
const rgba = c => { const m = /rgba?\(([^)]+)\)/.exec(c); const p = m ? m[1].split(/[ ,/]+/).filter(Boolean).map(Number) : [0, 0, 0]; return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
/* For each line of text: the pixels its letters lie on, with the letters taken away, against the letters' colour.
   bare = the screen with see-through letters; mask = the screen with every letter in magenta; real = the screen as it is.
   low = the share of letter pixels under 4.5 to 1. worst = the ratio the worst twentieth stays under. */
function contrast(lines, real, bare, mask, dpr) {
  const res = [], ch = bare.ch, W = bare.w, key = l => Math.round(l.x) + ',' + Math.round(l.y);
  const twin = {}; lines.forEach(l => { (twin[key(l)] = twin[key(l)] || []).push(l); });
  for (const l of lines) { if (l.mark || l.w < 8) continue;   // a site mark, or a lone comma left on a line
    const [r, g, b, a0] = rgba(l.color), al = a0 * l.o, tw = twin[key(l)].filter(x => x !== l).map(x => rgba(x.color)); const R = [];
    const x0 = Math.max(0, Math.floor(l.x * dpr)), x1 = Math.min(W, Math.ceil((l.x + l.w) * dpr)), y0 = Math.max(0, Math.floor(l.y * dpr)), y1 = Math.min(bare.h, Math.ceil((l.y + l.h) * dpr));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * W + x) * ch, d = Math.abs(mask.px[i] - bare.px[i]) + Math.abs(mask.px[i + 1] - bare.px[i + 1]) + Math.abs(mask.px[i + 2] - bare.px[i + 2]); if (d < 110) continue;
      const B = [bare.px[i], bare.px[i + 1], bare.px[i + 2]], C = [r, g, b].map((v, k) => Math.round(v * al + B[k] * (1 - al)));
      if (tw.length) { const far = c => Math.abs(c[0] - real.px[i]) + Math.abs(c[1] - real.px[i + 1]) + Math.abs(c[2] - real.px[i + 2]); if (far(C) > 60 || tw.some(c => far(c) < far(C))) continue; }
      R.push(ratio(lum(...C), lum(...B))); }
    if (R.length < 6) { res.push({ l, n: R.length }); continue; }
    R.sort((p, q) => p - q); res.push({ l, n: R.length, low: R.filter(v => v < 4.5).length / R.length, worst: R[Math.floor(R.length * .05)], mid: R[R.length >> 1] }); }
  return res;
}
/* the largest near-white rectangle, as a share of the screen */
function whitest(im, cols = 48) {
  const c = im.w / cols, rows = Math.floor(im.h / c), G = []; let white = 0;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { let n = 0, k = 0; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { const q = (Math.floor((y + (j + .5) / 5) * c) * im.w + Math.floor((x + (i + .5) / 5) * c)) * im.ch, a = im.px[q], b = im.px[q + 1], d = im.px[q + 2]; k++; if (Math.min(a, b, d) >= 246 && Math.max(a, b, d) - Math.min(a, b, d) <= 7) n++; } const v = n / k >= .8 ? 1 : 0; G.push(v); white += v; }
  let best = 0; const H = Array(cols).fill(0);
  for (let y = 0; y < rows; y++) { for (let x = 0; x < cols; x++) H[x] = G[y * cols + x] ? H[x] + 1 : 0; for (let x = 0; x < cols; x++) { let m = H[x]; for (let z = x; z < cols && m; z++) { m = Math.min(m, H[z]); best = Math.max(best, m * (z - x + 1)); } } }
  return { block: best / (cols * rows), all: white / (cols * rows) };
}
/* two screens, pixel by pixel: the share that differs by more than the soft edge of a letter or a picture drawn again */
function differ(a, b) { if (a.w !== b.w || a.h !== b.h) return { share: 1, box: 'another size' }; let n = 0, x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0; const N = a.w * a.h; for (let i = 0; i < N; i++) { const p = i * a.ch, q = i * b.ch; if (Math.abs(a.px[p] - b.px[q]) + Math.abs(a.px[p + 1] - b.px[q + 1]) + Math.abs(a.px[p + 2] - b.px[q + 2]) > 90) { n++; const x = i % a.w, y = (i / a.w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } } return { share: n / N, box: n ? `${x0},${y0} to ${x1},${y1}` : '' }; }

/* ---------- 4. the browser: one tab in its own private window, real presses ---------- */
const sleep = ms => new Promise(r => setTimeout(r, ms));
class Tab {
  static async open(port, o) {
    const t = new Tab(); Object.assign(t, { w: 1440, h: 900, touch: false, dark: false, calm: false, clock: true }, o); t.errs = []; t.reqs = [];
    const v = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
    t.ws = new WebSocket(v.webSocketDebuggerUrl); await new Promise((a, b) => { t.ws.onopen = a; t.ws.onerror = () => b(new Error('no Chrome on port ' + port)); });
    t.n = 0; t.wait = new Map(); t.on = {};
    t.ws.onmessage = m => { const g = JSON.parse(m.data); if (g.id && t.wait.has(g.id)) { const p = t.wait.get(g.id); t.wait.delete(g.id); g.error ? p[1](new Error(g.error.message)) : p[0](g.result); return; }
      if (g.method === 'Runtime.exceptionThrown') t.errs.push(g.params.exceptionDetails.exception?.description || g.params.exceptionDetails.text);
      if (g.method === 'Runtime.consoleAPICalled' && g.params.type === 'error') t.errs.push('console: ' + g.params.args.map(a => a.value ?? a.description).join(' '));
      if (g.method === 'Network.requestWillBeSent' && !/^(file|data|blob|about):/.test(g.params.request.url)) t.reqs.push(g.params.request.url);
      if (t.on[g.method]) t.on[g.method](g.params); };
    t.ctx = (await t.cmd('Target.createBrowserContext', {}, null)).browserContextId;
    t.tid = (await t.cmd('Target.createTarget', { url: 'about:blank', browserContextId: t.ctx, newWindow: true, width: t.w, height: t.h }, null)).targetId;
    t.sid = (await t.cmd('Target.attachToTarget', { targetId: t.tid, flatten: true }, null)).sessionId;
    for (const d of ['Runtime', 'Page', 'Network']) await t.cmd(d + '.enable');
    await t.cmd('Emulation.setFocusEmulationEnabled', { enabled: true });
    t.dpr = t.touch ? 2 : 1; await t.size();
    await t.cmd('Page.addScriptToEvaluateOnNewDocument', { source: `(${EYES})();` + (t.clock ? `(${CLOCK})();` : '') });
    return t;
  }
  async size() {
    await this.cmd('Emulation.setDeviceMetricsOverride', { width: this.w, height: this.h, deviceScaleFactor: this.dpr, mobile: this.touch });
    await this.cmd('Emulation.setTouchEmulationEnabled', { enabled: this.touch });
    await this.cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: this.dark ? 'dark' : 'light' }, { name: 'prefers-reduced-motion', value: this.calm ? 'reduce' : 'no-preference' }] });
  }
  cmd(method, params = {}, sid = this.sid) { if (this.shut) return Promise.reject(new Error('the tab is closed')); return new Promise((a, b) => { const i = ++this.n; this.wait.set(i, [a, b]); this.ws.send(JSON.stringify({ id: i, method, params, ...(sid ? { sessionId: sid } : {}) })); }); }
  async js(e) { const r = await this.cmd('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text).split('\n').slice(0, 2).join(' ') + ' in ' + e.slice(0, 90)); return r.result.value; }
  async load(url) {
    const done = new Promise(r => { this.on['Page.loadEventFired'] = r; }); await this.cmd('Page.navigate', { url }); await done;
    /* the pictures decode in real time; then the page's own first timers are on the stepped clock */
    await this.js(`(async()=>{ await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); if (document.fonts) await document.fonts.ready; const st = window.__T ? __T.real.st : setTimeout; for (let i = 0; i < 6; i++) await new Promise(r => st(r, 8)); })()`);
  }
  async shot(o = {}) { const r = await this.cmd('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true, ...o }); return Buffer.from(r.data, 'base64'); }
  async tap(x, y) {
    const c0 = this.clock ? await this.js('__T.clicks') : 0;
    if (this.touch) { await this.cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await this.cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
    else { await this.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await this.cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await this.cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }); await this.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 }); }
    if (this.clock) for (let i = 0; i < 80 && await this.js('__T.clicks') === c0; i++) await sleep(10);
  }
  /* a press. A control that is still arriving is waited for, frame by frame, as a person would. It gives back how long that took */
  async press(act, arg, max = 2600) { for (let ms = 0; ; ms += 17) { const p = await this.js(`__Q.find(${JSON.stringify(act)}, ${JSON.stringify(arg ?? null)})`); if (p && !p.why) { await this.tap(p.x, p.y); this.waited = ms; return ms; } if (!this.clock || ms > max) throw new Error(`the control "${act}${arg ? ' ' + arg : ''}" is ${p ? p.why : 'missing'}`); await this.js('__T.run(17)'); } }
  async hover(sel) { const r = await this.js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const b=e.getBoundingClientRect();return{x:b.left+b.width/2,y:b.top+b.height/2}})()`); if (r) await this.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r.x, y: r.y }); return !!r; }
  async key(k, mod = 0) { const c = { Enter: 13, Escape: 27, Tab: 9, ' ': 32, ArrowRight: 39, ArrowLeft: 37, Home: 36, End: 35 }[k], b = { key: k, code: k === ' ' ? 'Space' : k, windowsVirtualKeyCode: c, modifiers: mod }; await this.cmd('Input.dispatchKeyEvent', { type: 'keyDown', ...b, ...(k === 'Enter' ? { text: '\r' } : k === ' ' ? { text: ' ' } : {}) }); await this.cmd('Input.dispatchKeyEvent', { type: 'keyUp', ...b }); }
  settle(max = 4000, soon = 320) { return this.js(`__T.settle(${max}, ${soon})`); }
  async pixels(masks = true) {
    const file = await this.shot(), real = png(file); if (!masks) return { real, file };
    const put = c => this.js(`(()=>{let s=document.getElementById('__ink')||document.head.appendChild(Object.assign(document.createElement('style'),{id:'__ink'}));s.textContent=${JSON.stringify(c)}?'*{-webkit-text-fill-color:'+${JSON.stringify(c)}+'!important}':'';})()`);
    await put('transparent'); const bare = png(await this.shot()); await put('rgb(255,0,255)'); const mask = png(await this.shot()); await put(''); return { real, bare, mask, file };
  }
  async close() { if (this.shut) return; try { await this.cmd('Target.disposeBrowserContext', { browserContextId: this.ctx }, null); } catch (e) { } this.shut = true; this.ws.close(); }
}
/* two screens in words and places: the same if every word is, and every place to the pixel (a half pixel may round either way) */
function sameScreen(a, b) { const A = a.split('\n'), B = b.split('\n'), bad = []; if (A.length !== B.length) return { same: false, gone: A.filter(l => !B.includes(l)), extra: B.filter(l => !A.includes(l)) };
  for (let i = 0; i < A.length; i++) { if (A[i] === B[i]) continue; const x = A[i].split(' '), y = B[i].split(' '); if (x.length !== y.length || x.some((v, k) => v !== y[k] && !(/^-?\d+$/.test(v) && /^-?\d+$/.test(y[k]) && Math.abs(v - y[k]) <= 1))) bad.push(i); }
  return { same: !bad.length, gone: bad.map(i => A[i]), extra: bad.map(i => B[i]) }; }
module.exports = { Tab, png, contrast, whitest, differ, sameScreen, sleep, rgba };
