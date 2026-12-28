'use strict';
/* The moments between the rooms and the path: Ask Ace on an open tab, the one open question settled where it is read,
   a trip that changes after it went into the Doc, one Saturday in the trip sheet, and the wall when something stands beside it.
   The visit counter: one count a step and nothing else, and none from a file on disk. */
module.exports = (RUNS, { SIZES, MAP, look }) => {
  for (const s of [1440, 390]) RUNS[`more-${s}`] = { o: SIZES[s], async run(R) {
    const t = await R.start(), js = e => R.js(e), txt = q => js(`__Q.text(${JSON.stringify(q)})`), is = n => js(`X.is(${JSON.stringify(n)})`), rest = async () => { await js(`new Promise(r => { const up = () => document.querySelector('button:active') ? __T.real.st(up, 20) : r(); __T.real.st(up, 80); })`); await t.settle(); await js('__T.run(500)'); await t.settle(); };   // Chrome lets go of a tapped button in its own time; the stepped clock goes on after that
    const px = async x => { const p = await js(`(()=>{const e=__Q.$$('[data-x]').find(e=>(e.dataset.x===${JSON.stringify(x)}||e.dataset.x.startsWith(${JSON.stringify(x + ':')}))&&__Q.shown(e)&&!e.disabled&&!e.closest('[inert]'));if(!e)return null;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}})()`); if (!p) throw new Error('no control "' + x + '" on the screen'); await t.tap(p.x, p.y); await rest(); };
    const bars = () => js(`__Q.$$('.t.bar').some(e=>__Q.shown(e)&&__Q.tx(e.innerText))`), saw = () => js(`JSON.stringify({step:S.step,open:S.open,fixed:S.fixed,stay:S.stay,kyoto:S.kyoto||null,doc:S.doc})`);

    /* Ask Ace on the tab with the problem: the page stays, Ace speaks in one place, the press changes the page itself */
    await R.go('clash'); await t.press('open', 'kizuna'); await rest(); await t.press('ask'); await rest();
    R.ok('Ask Ace opens beside the page the person is on', await is('panel') && await js(`S.open`) === 'kizuna' && await js(`__Q.shown(document.querySelector('.t.page'))`), 'the Booking.com tab', await saw());
    R.ok('on a tab too, Ace speaks in one place', !await bars(), 'the Booking.com tab, Ask Ace open', await txt('.t.bar'));
    if (!t.touch) R.ok('the page makes room for Ask Ace', await js(`document.querySelector('.t.page').getBoundingClientRect().right<=document.querySelector('.x-panel .x-card').getBoundingClientRect().left+1`), 'the Booking.com tab, Ask Ace open');
    await px('fix'); const pg = await txt('.t.page');
    R.ok('a date changes on the page the person is on', await js('S.open') === 'kizuna' && await js('S.fixed') && /Sun 28 Mar 2027/.test(pg) && /changed by ace/i.test(pg) && pg.includes('¥99,200'), 'the Booking.com tab, Start it on Sunday', await saw());
    await px('close-tab'); R.ok('Ask Ace leads back to the pictures', !await js('S.open'), 'the Booking.com tab, Back to the pictures', await saw());
    await t.key('Escape'); await rest(); await t.press('compare'); await rest(); await t.press('ask'); await rest();
    R.ok('not sponsored is said while Ask Ace is open at the hotels', (await js(`__Q.tx(document.body.innerText).split(${JSON.stringify(MAP.sponsor)}).length-1`)) >= 1 && await js(`__Q.$$('.x-panel p').some(e=>__Q.shown(e)&&__Q.tx(e.innerText).includes(${JSON.stringify(MAP.sponsor)}))`), 'the three hotels, Ask Ace open', await txt('.x-panel .x-open'));
    if (!t.touch) await look(R, 'more-hotels', 'the three hotels, Ask Ace open', { room: 'panel', doc: true, main: 'max1' }); await t.key('Escape'); await rest();

    /* the one open question is settled where it is read, and the trip follows */
    await t.press('stay', 'asakusa'); await rest(); await t.press('trains'); await rest(); await t.press('tickets'); await rest();
    const was = await js('__Q.sig()'); await t.press('open', 'blog'); await rest(); const q = await txt('.t.bar');
    R.ok('the blog asks its own question', /three/i.test(q) && /four/i.test(q) && /Keep 3/.test(q) && /Make it 4/.test(q), 'the slowtrailnotes tab, the trip', q);
    await js(`[...document.querySelectorAll('.t.bar [data-act=nights]')].find(e=>e.dataset.arg==='4').click()`); await rest();
    const ky = await txt('.stage [data-step], .stage'); R.ok('four nights in Kyoto, and Osaka gives one', await js('S.kyoto') === 4 && (t.touch ? /1 to 5 Apr/.test(ky) && /5 to 7 Apr/.test(ky) : /4 nights/.test(ky) && /2 nights/.test(ky)) && !/the blog says 4/.test(ky), 'the trip', ky.slice(0, 260));
    await look(R, 'more-four', 'the trip with four nights in Kyoto', { doc: true, main: 'max1' });
    await t.press('undo'); await rest(); const again = await txt('.t.bar'); await t.press('close'); await rest(); R.ok('Undo opens the question again, where it was asked', /Keep 3/.test(again) && !await js('S.kyoto') && await js('__Q.sig()') === was, 'the trip, Undo', await js('__Q.sig()') === was ? again : (a => { const A = a.split('\n'), B = was.split('\n'); return 'gone: ' + B.filter(x => !A.includes(x)).slice(0, 4).join(' / ') + ', new: ' + A.filter(x => !B.includes(x)).slice(0, 4).join(' / '); })(await js('__Q.sig()')));

    /* what is in the Doc is what was approved. A later change waits for a new preview */
    await t.press('doc-show'); await rest(); await t.press('doc-add'); await rest(); await t.press('close'); await rest(); await t.press('open', 'blog'); await rest(); await js(`[...document.querySelectorAll('.t.bar [data-act=nights]')].find(e=>e.dataset.arg==='4').click()`); await rest();
    const st = await txt('.t.bar'); R.ok('a change after the Doc is said, and the Doc waits', /Doc/.test(st) && /earlier|changed/i.test(st) && /Update my Doc/.test(st), 'the trip changed after the Doc', st);
    await t.press('doc-show'); await rest(); const pv = await txt('.t.page') + ' ' + await txt('.t.bar'); R.ok('the new block is a preview that says it replaces the old one', /preview/i.test(pv) && /replace/i.test(pv) && /1 to 5 Apr/.test(pv), 'the Doc, a second preview', pv.slice(-300));
    await t.press('doc-no'); await rest(); await js(`ACT['doc-open']()`); await rest(); R.ok('Not yet leaves the Doc as it was approved', /1 to 4 Apr/.test(await txt('.adds')) && !/1 to 5 Apr/.test(await txt('.adds')) && await js('S.doc') === 'in', 'the Doc, after Not yet', (await txt('.adds')).slice(0, 260)); await t.press('close'); await rest();
    await t.press('doc-show'); await rest(); await t.press('doc-add'); await rest(); R.ok('Replace it: one block, the new one', await js(`document.querySelectorAll('.adds').length`) === 1 && /1 to 5 Apr/.test(await txt('.adds')) && /added by ace/i.test(await txt('.adds')), 'the Doc, replaced', (await txt('.adds')).slice(0, 260));

    /* the night left empty: one Saturday with two things on it, and its money once */
    await t.press('restart'); await R.go('clash'); await t.press('leave'); await rest(); await t.press('stay', 'kizuna'); await rest(); await t.press('ask'); await rest();
    R.ok('Ask Ace does not tick a date that is not settled', /Sat empty/.test(await txt('.x-panel .x-tiles')) && !await js(`!!document.querySelector('.x-panel .x-tile.done[aria-label^=Dates]')`), 'Ask Ace, the night left empty', await txt('.x-panel .x-tiles')); await t.key('Escape'); await rest();
    await js('ACT.sheet()'); await rest(); const sh = await txt('.x-sheet .x-ribbon'), n = (a, x) => a.split(x).length - 1, heads = await js(`[...document.querySelectorAll('.x-sheet h3')].map(e=>e.textContent).filter(x=>/27 Mar/.test(x)).length`);
    R.ok('the trip sheet has one Saturday, and counts the empty night once', heads === 1 && n(sh, '£119') === 1 && n(sh, '£596') === 0 && n(sh, '£477') === 1 && /empty bed/i.test(sh), 'the trip sheet, the night left empty', `${heads} Saturday, £119 ${n(sh, '£119')} times, £596 ${n(sh, '£596')} times`); await t.key('Escape'); await rest();

    /* something beside the wall covers no word of it */
    if (!t.touch) { await t.press('restart'); await R.go('trip'); await t.press('ask'); await rest(); await look(R, 'more-trip-panel', 'the trip, Ask Ace open', { room: 'panel', doc: true, main: 'max1' }); await t.key('Escape'); await rest(); await px('notes'); await look(R, 'more-trip-notes', 'the trip, Build notes open', { room: 'notes', doc: true, main: 'max1' }); }
  } };

  RUNS['count-1440'] = { o: SIZES[1440], async run(R) {
    const t = await R.start(), js = e => R.js(e), rest = async () => { await t.settle(); await js('__T.run(500)'); await t.settle(); }, HOME = 'broddo-baggins.github.io', AT = 'https://github.com/broddo-baggins/ace-trip-brief/releases/download/counters/{step}.gif';
    const set = await js('[COUNT_URL, COUNT_HOST]'); R.ok('the counter is off, or names this page\'s own counter and host', (set[0] === '' && set[1] === '') || (set[0] === AT && set[1] === HOME), 'the two settings', set.join(' ') || 'both empty');
    R.ok('from a file on disk nothing is counted', !await js('countOn()') && await js('COUNT.sent.size') === 0, 'the page from disk');
    await js(`(()=>{window.__sent=[];COUNT.send=u=>__sent.push(u);COUNT.url='counter.invalid/c/{step}.gif';COUNT.host='selftest.invalid';COUNT.at=()=>({protocol:'https:',hostname:'selftest.invalid',hash:''});count('visit')})()`);
    await R.go('trip'); await t.press('ask'); await rest(); await t.key('Escape'); await rest(); await t.press('doc-show'); await rest(); await t.press('doc-add'); await rest(); await t.press('close'); await rest(); await js(`(()=>{window.print=()=>{};HTMLAnchorElement.prototype.click=function(){}})()`);
    await js('ACT.sheet()'); await rest(); for (const x of ['cal', 'pdf']) { await js(`document.querySelector('.x-sheet [data-x=${x}]').click()`); await rest(); } await t.key('Escape'); await rest(); await js('ACT.notes()'); await rest(); await js(`document.querySelector('.x-notes [data-x="tab:rec"]').click()`); await rest();
    R.ok('What Ace records says that visits are counted', (await js(`__Q.text('.x-notes')`)).includes('counts visits'), 'What Ace records, the counter on'); await t.key('Escape'); await rest(); await js('ACT.guide()'); await rest(); await js('ACT.guide()'); await t.press('undo');
    const sent = await js('__sent'), steps = await js('COUNT_STEPS'); R.ok('one count for each step, once, and nothing else in it', sent.length === steps.length && new Set(sent).size === sent.length && sent.every(u => { const m = /^counter\.invalid\/c\/([a-z]+)\.gif$/.exec(u); return m && steps.includes(m[1]); }), 'the whole path, the counter on', sent.join(' '));
    R.ok('another host, a file, or #nocount: not counted', await js(`(()=>{const at=COUNT.at,no=o=>!countOn({protocol:'https:',hostname:'selftest.invalid',hash:'',...o});const a=no({hostname:'another.invalid'})&&no({protocol:'file:'}),b=countOn();const c=no({hash:'#nocount'}),d=!countOn();localStorage.removeItem(NOCOUNT_KEY);COUNT.url='';return a&&b&&c&&d&&!countOn()})()`), 'the counter\'s conditions');
  } };
};
