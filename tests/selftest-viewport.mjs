#!/usr/bin/env node
// Runs the prototype's #selftest in a CDP tab at an exact viewport on the virtual clock.
// Usage: node tests/selftest-viewport.mjs <port> <WxH[m]> <budget ms> [light|dark] [trip|metrics|summary|pick|finish]
const [port, size, budget, scheme, run] = process.argv.slice(2);
const m = size.match(/^(\d+)x(\d+)(m?)$/);
const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0; const pending = new Map(); let expired;
const done = new Promise((r) => { expired = r; });
ws.onmessage = (e) => { const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) { const p = pending.get(msg.id); pending.delete(msg.id); msg.error ? p.rej(new Error(msg.error.message)) : p.res(msg.result); }
  else if (msg.method === 'Emulation.virtualTimeBudgetExpired') expired(); };
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable'); await send('Runtime.enable'); await send('Page.bringToFront');
await send('Emulation.setDeviceMetricsOverride', { width: +m[1], height: +m[2], deviceScaleFactor: m[3] ? 2 : 1, mobile: !!m[3] });
await send('Emulation.setTouchEmulationEnabled', { enabled: !!m[3] });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme || 'light' }] });
const url = 'file://' + encodeURI(process.cwd() + '/index.html') + '#selftest' + (run ? '=' + run : '');
await send('Emulation.setVirtualTimePolicy', { policy: 'pause' });
await send('Page.navigate', { url });
await send('Emulation.setVirtualTimePolicy', { policy: 'pauseIfNetworkFetchesPending', budget: +budget });
await done;
const r = await send('Runtime.evaluate', { returnByValue: true, expression: `(()=>{const e=document.querySelector('#selftest-result');return JSON.stringify(e?{w:innerWidth,h:innerHeight,ms:e.dataset.ms,text:e.textContent.slice(0,300)}:{w:innerWidth,h:innerHeight,text:'no result element'})})()` });
console.log(size, scheme || 'light', 'budget', budget, r.result.value);
await fetch(`http://127.0.0.1:${port}/json/close/${t.id}`); ws.close();
