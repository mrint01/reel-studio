// YourTurn reel stage. render.mjs calls window.loadTimeline(timeline) once, then window.seek(t) for every frame.
// Everything is a pure function of time, so the same timeline always renders the same reel.
// timeline: { total, scenes: [{ type, start, dur, audio, say, data }] }  (seconds; `say` may mark *accent* words)

const $ = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const easeInOut = (x) => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const back = (x) => { x = clamp(x); const c = 1.6; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
/** 0→1 between seconds a and b, eased. */
const p = (t, a, b, f = easeOut) => f((t - a) / (b - a));
const style = (el, s) => Object.assign(el.style, s);
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const accent = (s) => esc(s).replace(/\*([^*]+)\*/g, '<b>$1</b>');

const BELL = '<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#c2410c"/><path d="M32 14c-7.2 0-12 5.6-12 12.4V35l-4.2 6.1c-.7 1 .1 2.4 1.3 2.4h29.8c1.2 0 2-1.4 1.3-2.4L44 35v-8.6C44 19.6 39.2 14 32 14Z" fill="#fff"/><path d="M27 47.5a5 5 0 0 0 10 0" stroke="#fff" stroke-width="3.5" stroke-linecap="round" fill="none"/><path d="M47.5 15.5a14 14 0 0 1 4.5 9" stroke="#fed7aa" stroke-width="3.5" stroke-linecap="round" fill="none"/></svg>';
const BELL_W = '<svg viewBox="0 0 64 64"><path d="M32 14c-7.2 0-12 5.6-12 12.4V35l-4.2 6.1c-.7 1 .1 2.4 1.3 2.4h29.8c1.2 0 2-1.4 1.3-2.4L44 35v-8.6C44 19.6 39.2 14 32 14Z" fill="#fff"/><path d="M27 47.5a5 5 0 0 0 10 0" stroke="#fff" stroke-width="3.5" stroke-linecap="round" fill="none"/></svg>';
const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
const STAR = (fill) => `<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z" fill="${fill}"/></svg>`;

function phone(inner, { x = 280, y = 330, scale = 1 } = {}) {
  const el = $(`<div class="phone" style="left:${x}px;top:${y}px"><div class="bezel"><div class="screen">
    <div class="island"></div><div class="status"><span>12:45</span><span>●●● 5G</span></div>${inner}</div></div></div>`);
  el.style.transform = `scale(${scale})`;
  return el;
}

/** The guest's ticket page: waiting, then "ready" (orange band + big number like the real page). */
function ticket(number = '42', place = 'Burger Haus') {
  return `<div class="band"><div class="place"><div class="tile">${esc(place[0])}</div>${esc(place)}</div>
      <div class="lbl">DEINE BESTELLUNG</div><div class="num">${esc(number)}</div></div>
    <div class="ticket-body">
      <div class="st-wait"><span class="pill wait">● In Zubereitung</span><div class="countdown"><span class="cd">5</span><small> min</small></div><div class="ready-sub">Wir rufen dich, sobald es fertig ist.</div></div>
      <div class="st-ready" style="display:none"><span class="pill ready">✓ Fertig</span><div class="ready-title">Deine Bestellung ist fertig!</div>
        <div class="ready-sub">Bitte hol sie an der Theke ab.</div><div class="btn-got">Erhalten</div></div>
    </div>
    <div class="notif" style="opacity:0"><div class="ic">${BELL_W}</div><div style="flex:1"><div class="t1"><span>YourTurn</span><span>jetzt</span></div>
      <div class="t2">Deine Bestellung ist fertig! #${esc(number)}</div></div></div>`;
}

const S = {};

S.hook = (d) => {
  const el = $(`<div class="scene"><div class="hook-lines">${(d.lines || []).map((l, i) =>
    `<div class="hook-line${(d.accent ?? [d.lines.length - 1]).includes(i) ? ' accent' : ''}">${accent(l)}</div>`).join('')}</div>
    ${d.emoji ? `<div class="hook-emoji">${d.emoji}</div>` : ''}</div>`);
  const lines = [...el.querySelectorAll('.hook-line')], emo = el.querySelector('.hook-emoji');
  return { el, update(t) {
    lines.forEach((l, i) => { const k = p(t, .12 + i * .22, .55 + i * .22, back); style(l, { opacity: clamp(k * 1.4), transform: `translateY(${(1 - k) * 60}px)` }); });
    if (emo) { const k = p(t, .3, .8, back); style(emo, { opacity: k, transform: `scale(${.4 + .6 * k}) rotate(${Math.sin(t * 6) * 8}deg)` }); }
  } };
};

S.pager = (d) => {
  const labels = d.labels || ['Akku leer', 'Verloren', 'ab ca. 300 €'];
  const pos = [[110, 1040], [560, 1130], [200, 1210]];
  const el = $(`<div class="scene"><div class="pager" style="left:340px;top:470px">
      ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = i / 8 * Math.PI * 2; return `<div class="led" style="left:${183 + Math.cos(a) * 160}px;top:${183 + Math.sin(a) * 160}px"></div>`; }).join('')}
      <div class="face">${esc(d.number || '42')}</div></div>
    ${labels.map((l, i) => `<div class="xchip" style="left:${pos[i % 3][0]}px;top:${pos[i % 3][1] - 170}px"><i>✕</i>${esc(l)}</div>`).join('')}</div>`);
  const pg = el.querySelector('.pager'), leds = [...el.querySelectorAll('.led')], chips = [...el.querySelectorAll('.xchip')];
  return { el, update(t, dur) {
    const buzz = t < dur * .45 ? Math.sin(t * 70) * 10 : 0;
    style(pg, { transform: `translateX(${buzz}px) rotate(${buzz * .3}deg)`, opacity: t > dur * .45 ? .55 : 1 });
    leds.forEach((l, i) => { const on = t < dur * .45 && Math.floor(t * 8 + i) % 2 === 0; l.style.background = on ? '#ef4444' : '#450a0a'; l.style.boxShadow = on ? '0 0 30px #ef4444' : 'none'; });
    chips.forEach((c, i) => { const k = p(t, dur * .25 + i * dur * .18, dur * .25 + i * dur * .18 + .35, back); style(c, { opacity: clamp(k * 1.5), transform: `scale(${.6 + .4 * k})` }); });
  } };
};

S.phone_ready = (d) => {
  const ph = phone(ticket(d.number, d.place), { x: 280, y: 230 });
  const el = $('<div class="scene"></div>');
  const rings = [0, 1, 2].map(() => { const r = $('<div class="ring"></div>'); el.appendChild(r); return r; });
  el.appendChild(ph);
  const wait = ph.querySelector('.st-wait'), ready = ph.querySelector('.st-ready'), notif = ph.querySelector('.notif'),
    band = ph.querySelector('.band'), cd = ph.querySelector('.cd');
  return { el, update(t, dur) {
    const at = (d.readyAt ?? .35) * dur;
    const enter = p(t, 0, .5, back);
    const shake = t > at && t < at + 1.6 ? Math.sin(t * 60) * 9 : 0;
    style(ph, { transform: `translateY(${(1 - enter) * 300}px) rotate(${shake * .4}deg) translateX(${shake}px)`, opacity: clamp(enter * 2) });
    const isReady = t >= at;
    wait.style.display = isReady ? 'none' : 'block'; ready.style.display = isReady ? 'block' : 'none';
    cd.textContent = String(Math.max(1, Math.ceil(5 - t * 2)));
    band.style.background = isReady ? 'var(--ok)' : 'var(--yt)';
    const n = p(t, at + .15, at + .55, back); style(notif, { opacity: clamp(n * 2), transform: `translateY(${(1 - n) * -120}px)` });
    rings.forEach((r, i) => { const k = ((t - at) * .9 + i / 3) % 1; const on = t > at; const s = 520 + k * 520;
      style(r, { display: on ? 'block' : 'none', width: s + 'px', height: s + 'px', left: 540 - s / 2 + 'px', top: 775 - s / 2 + 'px', opacity: on ? (1 - k) * .7 : 0 }); });
  } };
};

S.steps = (d) => {
  const el = $(`<div class="scene">
    <div class="st st1"><div class="step-head"><span class="n">1</span><div class="t">Nummer eintippen</div></div>
      <div class="tablet"><div class="scr"><div class="tab-num"><span class="typed"></span></div><div class="keys">
        ${['1', '2', '3', '5 min', '4', '5', '6', '10 min', '7', '8', '9', '15 min'].map((k) => `<div class="key" data-k="${k}" style="${k.includes('min') ? 'font-size:30px' : ''}">${k}</div>`).join('')}
        <div class="key add">Hinzufügen</div><div class="key">0</div><div class="key">C</div></div></div></div></div>
    <div class="st st2"><div class="step-head"><span class="n">2</span><div class="t">Gast scannt</div></div>
      <div class="qr">${qrSvg()}</div><div class="qr-cap">QR-Code an der Theke</div></div>
    <div class="st st3"><div class="step-head"><span class="n">3</span><div class="t">„Fertig!“</div></div></div></div>`);
  const ph = phone(ticket('42'), { x: 280, y: 580 }); ph.style.transformOrigin = 'top center';
  el.querySelector('.st3').appendChild(ph);
  const st = [...el.querySelectorAll('.st')], typed = el.querySelector('.typed'), keys = el.querySelectorAll('.key');
  const wait = ph.querySelector('.st-wait'), ready = ph.querySelector('.st-ready'), band = ph.querySelector('.band'), notif = ph.querySelector('.notif');
  return { el, update(t, dur) {
    const seg = dur / 3, i = Math.min(2, Math.floor(t / seg)), lt = t - i * seg;
    st.forEach((s, j) => { s.style.display = j === i ? 'block' : 'none'; });
    const k = p(lt, 0, .35, back); style(st[i], { opacity: clamp(k * 2), transform: `translateX(${(1 - k) * 120}px)` });
    if (i === 0) { const n = lt < seg * .25 ? '' : lt < seg * .45 ? '4' : '42'; typed.textContent = n;
      keys.forEach((kk) => kk.classList.toggle('on', (kk.dataset.k === '4' && n === '4') || (kk.dataset.k === '2' && n === '42' && lt < seg * .6) || (kk.dataset.k === '5 min' && lt > seg * .7))); }
    if (i === 2) { const r = lt > seg * .3; wait.style.display = r ? 'none' : 'block'; ready.style.display = r ? 'block' : 'none';
      band.style.background = r ? 'var(--ok)' : 'var(--yt)'; ph.style.transform = `scale(.71) translateX(${r ? Math.sin(t * 60) * 8 : 0}px)`;
      const nn = p(lt, seg * .35, seg * .55, back); style(notif, { opacity: clamp(nn * 2), transform: `translateY(${(1 - nn) * -120}px)` }); }
  } };
};

function qrSvg() { // a fixed decorative QR-like pattern (not a real code)
  let cells = ''; let s = 7;
  for (let y = 0; y < 25; y++) for (let x = 0; x < 25; x++) {
    const finder = (x < 7 && y < 7) || (x > 17 && y < 7) || (x < 7 && y > 17);
    s = (s * 9301 + 49297) % 233280;
    if (!finder && s / 233280 > .52) cells += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
  }
  const f = (x, y) => `<rect x="${x}" y="${y}" width="7" height="7" fill="#0f172a"/><rect x="${x + 1}" y="${y + 1}" width="5" height="5" fill="#fff"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" fill="#0f172a"/>`;
  return `<svg viewBox="0 0 25 25" width="350" height="350" shape-rendering="crispEdges"><g fill="#0f172a">${cells}</g>${f(0, 0)}${f(18, 0)}${f(0, 18)}</svg>`;
}

S.feature = (d) => {
  const el = $(`<div class="scene"><div class="f-title">${d.tag ? `<span class="tag">${esc(d.tag)}</span>` : ''}<div class="t">${accent((d.title || '').replace(/-/g, '\u2011'))}</div></div><div class="vis"></div></div>`);
  const vis = el.querySelector('.vis'), head = el.querySelector('.f-title');
  const kind = d.kind || 'stamp';
  let upd = () => {};
  if (kind === 'stamp') {
    const c = $(`<div class="card" style="left:150px;top:620px;width:780px;padding:50px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:40px"><div style="font-weight:700;font-size:40px">${esc(d.place || 'Burger Bar')}</div>
      <div class="cnt" style="font-weight:700;font-size:44px;color:var(--yt)">0/8</div></div>
      <div class="stamps">${Array.from({ length: 8 }, () => `<div class="stamp">${CHECK}</div>`).join('')}</div>
      <div class="rw" style="margin-top:40px;padding:26px;border-radius:28px;background:var(--yt-light);color:var(--yt-dark);font-weight:700;font-size:38px;text-align:center">🎁 Belohnung: 1 Menü gratis</div></div>`);
    vis.appendChild(c); const st = [...c.querySelectorAll('.stamp')], cnt = c.querySelector('.cnt'), rw = c.querySelector('.rw');
    upd = (t, dur) => { const n = Math.min(8, Math.floor(clamp((t - .5) / (dur * .7)) * 8.999)); st.forEach((s, i) => s.classList.toggle('on', i < n));
      cnt.textContent = `${n}/8`; style(rw, { transform: `scale(${n === 8 ? 1 + .06 * Math.sin(t * 10) : 1})` }); };
  } else if (kind === 'reviews') {
    const c = $(`<div class="card" style="left:130px;top:640px;width:820px;padding:60px;text-align:center">
      <div style="font-size:40px;font-weight:700;margin-bottom:16px">Wie war dein Essen?</div><div style="font-size:30px;color:var(--mute);margin-bottom:40px">Bewerte uns bei Google</div>
      <div class="stars">${Array.from({ length: 5 }, () => STAR('#e2e8f0')).join('')}</div>
      <div style="margin-top:46px;padding:26px;border-radius:24px;background:var(--ink);color:#fff;font-weight:700;font-size:34px">G  Auf Google bewerten</div></div>`);
    vis.appendChild(c); const st = [...c.querySelectorAll('.stars path')];
    upd = (t, dur) => { const n = Math.floor(clamp((t - .4) / (dur * .5)) * 5.999); st.forEach((s, i) => s.setAttribute('fill', i < n ? '#f59e0b' : '#e2e8f0')); };
  } else if (kind === 'tv') {
    const c = $(`<div class="tv"><div class="h">FERTIG ZUR ABHOLUNG</div><div class="grid">${['12', '13', '14', '15', '16', '17'].map((n) => `<div class="cell">${n}</div>`).join('')}</div></div>`);
    vis.appendChild(c); const cells = [...c.querySelectorAll('.cell')];
    upd = (t, dur) => cells.forEach((x, i) => { const k = p(t, .4 + i * dur * .1, .7 + i * dur * .1, back); style(x, { opacity: k, transform: `scale(${.5 + .5 * k})` }); });
  } else if (kind === 'stats') {
    const vals = [30, 45, 80, 100, 60, 40, 70];
    const c = $(`<div class="card" style="left:130px;top:620px;width:820px;padding:50px">
      <div style="display:flex;justify-content:space-between;margin-bottom:30px"><div><div style="font-size:28px;color:var(--mute)">Bestellungen heute</div><div class="tot" style="font-size:80px;font-weight:700">0</div></div>
      <div style="text-align:right"><div style="font-size:28px;color:var(--mute)">Ø Wartezeit</div><div style="font-size:80px;font-weight:700;color:var(--ok)">6 min</div></div></div>
      <div class="bars">${vals.map(() => '<div class="bar"></div>').join('')}</div></div>`);
    vis.appendChild(c); const bars = [...c.querySelectorAll('.bar')], tot = c.querySelector('.tot');
    upd = (t, dur) => { const k = p(t, .3, dur * .7); bars.forEach((b, i) => { b.style.height = vals[i] * 3.4 * clamp(k * 1.3 - i * .05) + 'px'; }); tot.textContent = String(Math.round(184 * k)); };
  } else if (kind === 'brand') {
    const cols = ['#c2410c', '#1d4ed8', '#15803d', '#7c3aed'];
    const ph = phone(ticket(d.number || '17', d.place || 'Café Nova'), { x: 280, y: 610 }); ph.style.transform = 'scale(.62)'; ph.style.transformOrigin = 'top center';
    vis.appendChild(ph); const band = ph.querySelector('.band');
    upd = (t, dur) => { band.style.background = cols[Math.floor(t / (dur / 4)) % 4]; };
  } else if (kind === 'menu') {
    const items = d.items || [['Classic Burger', '8,90 €'], ['Cheese Burger', '9,50 €'], ['Pommes', '3,50 €'], ['Cola 0,5 l', '2,90 €']];
    const ph = phone(`<div class="band" style="padding-bottom:30px"><div class="place"><div class="tile">B</div>Burger Haus</div><div class="lbl">SPEISEKARTE</div></div>
      <div style="padding:30px">${items.map(([n, pr]) => `<div class="mi" style="display:flex;justify-content:space-between;padding:26px 6px;border-bottom:2px solid var(--line);font-size:32px;font-weight:600"><span>${esc(n)}</span><span style="color:var(--yt)">${esc(pr)}</span></div>`).join('')}</div>`, { x: 280, y: 610 });
    ph.style.transform = 'scale(.62)'; ph.style.transformOrigin = 'top center'; vis.appendChild(ph); const mi = [...ph.querySelectorAll('.mi')];
    upd = (t) => mi.forEach((m, i) => { const k = p(t, .4 + i * .25, .8 + i * .25); style(m, { opacity: k, transform: `translateX(${(1 - k) * 60}px)` }); });
  } else if (kind === 'languages') {
    const L = [['DE', 'Deine Bestellung ist fertig!'], ['EN', 'Your order is ready!'], ['TR', 'Siparişin hazır!'], ['AR', 'طلبك جاهز!']];
    const c = $(`<div><div class="chips abs" style="left:90px;right:110px;top:640px">${L.map(([k]) => `<span class="chip">${k}</span>`).join('')}</div>
      <div class="card" style="left:130px;top:820px;width:820px;padding:60px;text-align:center"><div class="lt" style="font-size:60px;font-weight:700;line-height:1.2"></div></div></div>`);
    vis.appendChild(c); const chips = [...c.querySelectorAll('.chip')], lt = c.querySelector('.lt');
    upd = (t, dur) => { const i = Math.floor(t / (dur / 4)) % 4; chips.forEach((x, j) => x.classList.toggle('on', j === i)); lt.textContent = L[i][1]; lt.dir = L[i][0] === 'AR' ? 'rtl' : 'ltr'; };
  } else if (kind === 'nodata') {
    const rows = d.rows || ['Kein Name', 'Keine Telefonnummer', 'Kein Konto'];
    const c = $(`<div class="card" style="left:150px;top:640px;width:780px;padding:56px">${rows.map((r) => `<div class="nr" style="display:flex;align-items:center;gap:24px;font-size:46px;font-weight:700;margin:18px 0"><span style="width:64px;height:64px;border-radius:50%;background:var(--bad);color:#fff;display:flex;align-items:center;justify-content:center;font-size:36px">✕</span>${esc(r)}</div>`).join('')}
      <div style="margin-top:30px;padding:24px;border-radius:24px;background:var(--ok-light);color:var(--ok);font-weight:700;font-size:36px;text-align:center">DSGVO-freundlich</div></div>`);
    vis.appendChild(c); const nr = [...c.querySelectorAll('.nr')];
    upd = (t) => nr.forEach((x, i) => { const k = p(t, .4 + i * .35, .75 + i * .35, back); style(x, { opacity: k, transform: `translateX(${(1 - k) * -60}px)` }); });
  }
  return { el, update(t, dur) { const k = p(t, 0, .45, back); style(head, { opacity: clamp(k * 1.5), transform: `translateY(${(1 - k) * 40}px)` });
    const v = p(t, .15, .6, back); style(vis, { opacity: clamp(v * 1.5), transform: `translateY(${(1 - v) * 80}px)` }); upd(t, dur); } };
};

S.fact = (d) => {
  const el = $(`<div class="scene"><div class="fact-val"></div><div class="fact-lbl">${accent(d.label || '')}</div>${d.sub ? `<div class="fact-sub">${accent(d.sub)}</div>` : ''}</div>`);
  const v = el.querySelector('.fact-val'), l = el.querySelector('.fact-lbl'), s = el.querySelector('.fact-sub');
  const target = Number(d.value ?? 0), from = Number(d.from ?? (target === 0 ? 300 : 0));
  return { el, update(t) { const k = p(t, .2, 1.4, easeInOut); v.textContent = `${d.prefix || ''}${Math.round(from + (target - from) * k)}${d.suffix || ''}`;
    style(v, { transform: `scale(${.85 + .15 * p(t, 0, .5, back)})` }); const a = p(t, .6, 1.1); style(l, { opacity: a, transform: `translateY(${(1 - a) * 40}px)` });
    if (s) style(s, { opacity: p(t, 1, 1.5) }); } };
};

S.compare = (d) => {
  const old = d.old || ['ab ca. 300 € Anschaffung', 'Akkus laden, Geräte gehen verloren', 'Nur im Lokal', 'Gast muss zurückbringen'];
  const neu = d.new || ['Keine Hardware', 'Nichts zu laden oder verlieren', 'Gäste können draußen sitzen', 'Gast tippt „Erhalten“'];
  const el = $(`<div class="scene"><div class="cmp"><div class="col old"><h3>Pager</h3>${old.map((r) => `<div class="row"><i>✕</i><span>${esc(r)}</span></div>`).join('')}</div>
    <div class="col new"><h3>YourTurn</h3>${neu.map((r) => `<div class="row"><i>✓</i><span>${esc(r)}</span></div>`).join('')}</div></div></div>`);
  const rows = [...el.querySelectorAll('.old .row')], rows2 = [...el.querySelectorAll('.new .row')], cols = [...el.querySelectorAll('.col')];
  return { el, update(t, dur) {
    cols.forEach((c, i) => { const k = p(t, i * .2, .45 + i * .2, back); style(c, { opacity: clamp(k * 1.5), transform: `translateY(${(1 - k) * 80}px)` }); });
    const step = (dur - 1) / Math.max(old.length, 1);
    rows.forEach((r, i) => { const k = p(t, .5 + i * step, .8 + i * step); style(r, { opacity: k }); });
    rows2.forEach((r, i) => { const k = p(t, .65 + i * step, .95 + i * step, back); style(r, { opacity: clamp(k), transform: `scale(${.8 + .2 * k})` }); });
  } };
};

S.cta = (d) => {
  const el = $(`<div class="scene"><div class="cta-logo">${BELL}</div><div class="cta-name">YourTurn</div>
    <div class="cta-badge">${esc(d.badge || 'Kostenlos in der Startphase')}</div><div class="cta-url">yourturnbell.com</div>
    <div class="cta-btn">${esc(d.button || 'Link in der Bio 👆')}</div></div>`);
  const logo = el.querySelector('.cta-logo'), parts = ['.cta-name', '.cta-badge', '.cta-url', '.cta-btn'].map((q) => el.querySelector(q));
  return { el, update(t) {
    const k = p(t, 0, .6, back); style(logo, { transform: `scale(${.3 + .7 * k}) rotate(${Math.sin(t * 9) * (t < 1.5 ? 10 : 3)}deg)`, opacity: clamp(k * 2) });
    parts.forEach((x, i) => { const a = p(t, .25 + i * .2, .6 + i * .2, back); const base = x.classList.contains('cta-badge') || x.classList.contains('cta-btn') ? 'translateX(-50%) ' : '';
      style(x, { opacity: clamp(a * 1.5), transform: `${base}translateY(${(1 - a) * 40}px)${x.classList.contains('cta-btn') ? ` scale(${1 + .04 * Math.sin(t * 6)})` : ''}` }); });
  } };
};

let TL = null; let built = [];
const brandEl = () => document.getElementById('brand');

window.loadTimeline = (tl) => {
  TL = tl; const stage = document.getElementById('scenes'); stage.innerHTML = ''; built = [];
  for (const sc of tl.scenes) { const b = (S[sc.type] || S.hook)(sc.data || {}); stage.appendChild(b.el); built.push(b); }
  brandEl().innerHTML = `${BELL}<span>YourTurn</span>`;
  return document.fonts.ready.then(() => true);
};

/** Subtitle chunks of at most ~6 words, timed by their share of the characters over the voice-over. */
function subtitleAt(sc, lt) {
  if (!sc.say || lt > (sc.audio || sc.dur) + .25) return '';
  // mark every word inside *…* on its own, so a chunk boundary never splits an accent
  const marked = sc.say.replace(/\*([^*]+)\*/g, (_, g) => g.split(/\s+/).map((w) => `*${w}*`).join(' '));
  const words = marked.split(/\s+/).filter(Boolean); const chunks = []; let cur = [];
  for (const w of words) { cur.push(w); if (cur.length >= 6 || /[.!?,:;–]\*?$/.test(w) && cur.length >= 3) { chunks.push(cur.join(' ')); cur = []; } }
  if (cur.length) chunks.push(cur.join(' '));
  // no lone last word ("sitzen."): it joins the chunk before
  while (chunks.length > 1 && !/\s/.test(chunks[chunks.length - 1].trim())) { const w = chunks.pop(); chunks[chunks.length - 1] += ' ' + w; }
  for (let i = 0; i < chunks.length; i++) chunks[i] = chunks[i].replace(/\* \*/g, ' ');
  const total = chunks.reduce((a, c) => a + c.length, 0); const span = sc.audio || sc.dur; let acc = 0;
  for (const c of chunks) { acc += c.length / total * span; if (lt < acc) return c; }
  return chunks[chunks.length - 1];
}

window.seek = (t) => {
  const subEl = document.getElementById('sub');
  let idx = TL.scenes.findIndex((s) => t >= s.start && t < s.start + s.dur); if (idx < 0) idx = TL.scenes.length - 1;
  built.forEach((b, i) => b.el.classList.toggle('on', i === idx));
  const sc = TL.scenes[idx]; const lt = t - sc.start;
  built[idx].update(lt, sc.dur);
  const fadeIn = p(lt, 0, .18), fadeOut = 1 - p(lt, sc.dur - .15, sc.dur);
  built[idx].el.style.opacity = idx === 0 ? fadeOut : Math.min(fadeIn, idx === TL.scenes.length - 1 ? 1 : fadeOut);
  brandEl().style.opacity = sc.type === 'cta' ? 0 : 1;
  const txt = subtitleAt(sc, lt); subEl.innerHTML = txt ? `<span>${accent(txt)}</span>` : '';
};
