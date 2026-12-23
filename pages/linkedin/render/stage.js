// LinkedIn stage (1080x1350). render.mjs calls window.loadTimeline(tl), then window.seek(t) for each frame (video)
// or window.seek(i) for each slide (carousel / image: every scene shown finished).
// tl: { mode: 'video' | 'slides', total, chip, site, scenes: [{ type, start, dur, data }] }   (times in seconds)
// Text marks *accent* words with stars; images are paths under pages/linkedin/media/.

const $ = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const acc = (s) => esc(s).replace(/\*([^*]+)\*/g, '<span class="acc">$1</span>');
const bold = (s) => esc(s).replace(/\*([^*]+)\*/g, '<b>$1</b>');
const img = (p) => `../media/${encodeURI(p)}`;

const AV = '<img class="av" src="avatar.jpg" alt="">';  // his avatar (render/avatar.jpg, 320x320)

function browser(src, url, maxH) {
  return `<div class="browser a"><div class="bar3"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i>
    ${url ? `<span class="url">${esc(url)}</span>` : ''}</div><div class="img" style="max-height:${maxH}px"><img class="zoom" src="${img(src)}"></div></div>`;
}
const phone = (src, w) => `<div class="phone a" style="width:${w}px"><div class="scr"><img class="zoom" src="${img(src)}"></div></div>`;

/** Each scene type builds its DOM once; elements with class "a" fade up one after another. */
const SCENES = {
  hook: (d) => `<div class="body" style="justify-content:center">
      ${d.label ? `<div class="label a">${esc(d.label)}</div>` : ''}
      <div class="h1">${(d.lines || []).map((l) => `<div class="a">${acc(l)}</div>`).join('')}</div>
      ${d.sub ? `<div class="lead a">${bold(d.sub)}</div>` : ''}</div>`,

  statement: (d) => `<div class="body" style="justify-content:center">
      ${d.label ? `<div class="label a">${esc(d.label)}</div>` : ''}
      <div class="h2" style="font-size:78px">${(d.lines || []).map((l) => `<div class="a">${acc(l)}</div>`).join('')}</div>
      ${d.sub ? `<div class="lead a">${bold(d.sub)}</div>` : ''}</div>`,

  shot: (d) => {
    const tall = d.frame === 'phone';
    return `<div class="body" style="justify-content:${tall ? 'flex-start' : 'center'}">
      ${d.label ? `<div class="label a">${esc(d.label)}</div>` : ''}
      <div class="a" style="display:flex;justify-content:center">${tall ? phone(d.img, 430) : browser(d.img, d.url, 600)}</div>
      <div class="cap">${d.title ? `<div class="h2 a">${acc(d.title)}</div>` : ''}${d.caption ? `<div class="lead a">${bold(d.caption)}</div>` : ''}</div></div>`;
  },

  phones: (d) => {
    const n = (d.imgs || []).length || 1;
    const w = n === 1 ? 430 : n === 2 ? 380 : 290;
    return `<div class="body">
      ${d.label ? `<div class="label a">${esc(d.label)}</div>` : ''}
      <div style="display:flex;gap:26px;justify-content:center;align-items:flex-start">${(d.imgs || []).map((s) => phone(s, w)).join('')}</div>
      <div class="cap">${d.title ? `<div class="h2 a">${acc(d.title)}</div>` : ''}${d.caption ? `<div class="lead a">${bold(d.caption)}</div>` : ''}</div></div>`;
  },

  points: (d) => `<div class="body" style="justify-content:center">
      ${d.label ? `<div class="label a">${esc(d.label)}</div>` : ''}
      ${d.title ? `<div class="h2 a">${acc(d.title)}</div>` : ''}
      <div style="margin-top:20px">${(d.items || []).map((it, i) => {
        const [main, small] = String(it).split(' | ');
        return `<div class="pt a"><div class="n">${i + 1}</div><div class="t">${bold(main)}${small ? `<small>${esc(small)}</small>` : ''}</div></div>`;
      }).join('')}</div></div>`,

  stat: (d) => `<div class="body" style="justify-content:center">
      ${d.label ? `<div class="label a">${esc(d.label)}</div>` : ''}
      <div class="big a"><span class="acc count" data-v="${esc(d.value)}">${esc(d.value)}</span></div>
      <div class="h2 a" style="margin-top:26px">${acc(d.title || '')}</div>
      ${d.sub ? `<div class="lead a">${bold(d.sub)}</div>` : ''}</div>`,

  stack: (d) => `<div class="body" style="justify-content:center">
      <div class="label a">${esc(d.label || 'Built with')}</div>
      ${d.title ? `<div class="h2 a">${acc(d.title)}</div>` : ''}
      <div class="chips">${(d.items || []).map((s) => `<span class="a">${esc(s)}</span>`).join('')}</div>
      ${d.sub ? `<div class="lead a">${bold(d.sub)}</div>` : ''}</div>`,

  compare: (d) => `<div class="body" style="justify-content:center">
      ${d.label ? `<div class="label a">${esc(d.label)}</div>` : ''}
      ${d.title ? `<div class="h2 a">${acc(d.title)}</div>` : ''}
      <div class="cmp a">
        <div class="col"><h4>${esc(d.left || 'Before')}</h4><ul>${(d.before || []).map((x) => `<li>${bold(x)}</li>`).join('')}</ul></div>
        <div class="col good"><h4>${esc(d.right || 'After')}</h4><ul>${(d.after || []).map((x) => `<li>${bold(x)}</li>`).join('')}</ul></div>
      </div></div>`,

  end: (d) => `<div class="body end">
      <div class="a">${AV}</div>
      <div class="name a">Hatem Sfar</div>
      <div class="role a">${esc(d.role || 'Full-Stack Software Engineer · Java · React · AWS')}</div>
      <div class="a"><div class="open"><i></i>${esc(d.open || 'Open to new roles in Germany')}</div></div>
      ${d.cta ? `<div class="lead a" style="margin-top:34px">${bold(d.cta)}</div>` : ''}
      <div class="url a">hatem-sfar.vercel.app</div></div>`,
};

let TL = null;
const els = [];

window.loadTimeline = async (tl) => {
  TL = tl;
  document.getElementById('top').innerHTML = `${AV}<div class="who"><b>Hatem Sfar</b><span>Full-Stack Software Engineer</span></div>${tl.chip ? `<div class="chip">${esc(tl.chip)}</div>` : ''}`;
  const box = document.getElementById('scenes');
  for (const s of tl.scenes) {
    const el = $(`<div class="scene">${(SCENES[s.type] || SCENES.statement)(s.data || {})}</div>`);
    box.appendChild(el);
    els.push(el);
  }
  // wait for every image and font, so no frame shows a half-loaded picture
  await Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; }))));
  await document.fonts.ready;
};

function show(i, local, dur, finished) {
  els.forEach((el, k) => el.classList.toggle('on', k === i));
  const el = els[i];
  if (!el) return;
  el.querySelectorAll('.a').forEach((a, k) => {
    const pr = finished ? 1 : easeOut((local - 0.15 - 0.13 * k) / 0.55);
    a.style.opacity = pr;
    a.style.transform = `translateY(${(1 - pr) * 36}px)`;
  });
  el.querySelectorAll('.zoom').forEach((z) => { z.style.transform = `scale(${finished ? 1 : 1 + 0.045 * clamp(local / dur)})`; z.style.transformOrigin = '50% 0'; });
  el.querySelectorAll('.count').forEach((c) => {
    // count up real numbers only (€300, 20%), not labels that hold a digit (B1, Web3)
    const m = /^([^\p{L}\d]*)([\d.,]+)(.*)$/u.exec(c.dataset.v);
    if (m && /^\p{L}/u.test(m[3])) return;
    if (!m) return;
    const target = parseFloat(m[2].replace(',', '.'));
    const pr = finished ? 1 : easeOut((local - 0.2) / 1.2);
    const v = target * pr;
    c.textContent = m[1] + (Number.isInteger(target) ? Math.round(v) : v.toFixed(1)) + m[3];
  });
  el.style.opacity = finished ? 1 : clamp((dur - local) / 0.3);
}

window.seek = (t) => {
  const foot = document.getElementById('foot');
  if (TL.mode === 'slides') {
    const n = TL.scenes.length;
    show(t, 0, 1, true);
    const deck = TL.swipe !== false && n > 1;  // a carousel shows page numbers and "Swipe"; an image or a video cover doesn't
    foot.innerHTML = `${deck ? `<span>${t + 1} / ${n}</span>` : ''}<span class="site">hatem-sfar.vercel.app</span>${deck && t === 0 ? '<span class="swipe">Swipe →</span>' : ''}`;
    return;
  }
  const i = Math.max(0, TL.scenes.findIndex((s) => t >= s.start && t < s.start + s.dur));
  const s = TL.scenes[i];
  show(i, t - s.start, s.dur, false);
  foot.innerHTML = `<div class="bar"><i style="width:${(100 * t / TL.total).toFixed(2)}%"></i></div><span class="site">hatem-sfar.vercel.app</span>`;
};
