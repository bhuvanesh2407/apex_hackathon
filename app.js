(() => {
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => { n = +n || 0; if (n >= 1e9) return (n / 1e9).toFixed(1).replace(/\.0$/, '') + 'B'; if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M'; if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K'; return String(n); };
const icons = () => window.lucide && lucide.createIcons();
const ic = (name, cls = '') => `<i data-lucide="${name}" class="${cls}"></i>`;
const COLORS = ['#d5001c', '#c9a86a', '#2563eb', '#059669', '#7c3aed', '#ea580c', '#0891b2', '#db2777'];
const colorFor = s => COLORS[[...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
const initials = s => String(s || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
const PLATFORM = { tiktok: 'TikTok', youtube: 'YouTube', instagram: 'Instagram' };
const sourceUrl = v => v.platform === 'youtube' ? `https://www.youtube.com/shorts/${v.vid}` : v.platform === 'tiktok' ? `https://www.tiktok.com/@${v.handle}/video/${v.vid}` : '#';

/* ---------- state ---------- */
const KEY = 'apex_icons_v2';
const saved0 = JSON.parse(localStorage.getItem(KEY) || '{}');
const S = {
  profile: saved0.profile || null,
  liked: new Set(saved0.liked || []),
  saved: new Set(saved0.saved || []),
  following: new Set(saved0.following || []),
  rsvp: new Set(saved0.rsvp || []),
  helpful: new Set(saved0.helpful || []),
  comments: saved0.comments || {},
  userParts: saved0.userParts || [],
  muted: true,
  feed: 'foryou',
  custom: null,
  screen: 'home',
};
const persist = () => localStorage.setItem(KEY, JSON.stringify({
  profile: S.profile, liked: [...S.liked], saved: [...S.saved], following: [...S.following],
  rsvp: [...S.rsvp], helpful: [...S.helpful], comments: S.comments, userParts: S.userParts,
}));

let VIDEOS = [], EVENTS = [], PARTS = [];
const byId = id => VIDEOS.find(v => v.id === id);

/* ---------- toast ---------- */
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1800); }

/* ---------- navigation ---------- */
function go(screen) {
  if (S.screen === 'home' && screen !== 'home') pauseActive();
  S.screen = screen;
  $$('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-' + screen));
  $$('#tabbar button').forEach(b => b.classList.toggle('on', b.dataset.goto === screen));
  if (screen === 'home') resumeActive();
  if (screen === 'discover') renderDiscover();
  if (screen === 'meets') renderMeets();
  if (screen === 'parts') renderParts();
  if (screen === 'profile') renderProfile();
}

/* ---------- sheet ---------- */
function openSheet(html, after) {
  $('#sheet-body').innerHTML = html; icons();
  $('#sheet').classList.add('on'); $('#sheet-backdrop').classList.add('on');
  after && after($('#sheet-body'));
}
function closeSheet() { $('#sheet').classList.remove('on'); $('#sheet-backdrop').classList.remove('on'); }

/* ---------- part / meet matching ---------- */
const PART_RULES = [
  [/exhaust|muffler|valvetronic|akrapovic|titanium/i, 'exhaust'],
  [/wing|spoiler|swan/i, 'wing'],
  [/wheel|rims?\b|forged/i, 'wheel'],
  [/bumper|lip|splitter|body ?kit|widebody/i, 'bumper'],
];
function matchPart(v) {
  const text = (v.title || '') + ' ' + v.caption + ' ' + v.hashtags.join(' ');
  const all = PARTS.concat(S.userParts);
  for (const [re, kind] of PART_RULES) {
    if (!re.test(text)) continue;
    const p = all.find(p => new RegExp(kind === 'exhaust' ? 'exhaust|muffler' : kind === 'wing' ? 'wing|spoiler' : kind === 'wheel' ? 'wheel' : 'bumper|lip|splitter', 'i').test(p.name));
    if (p) return p;
  }
  return null;
}
const CITY_RE = [[/dubai|jumeirah|yas|abu ?dhabi|uae|sharjah/i, 'Dubai'], [/riyadh|jeddah|saudi|ksa/i, 'Riyadh'], [/doha|qatar|lusail/i, 'Doha'], [/kuwait/i, 'Kuwait'], [/bahrain|sakhir/i, 'Bahrain']];
function matchEvent(v) {
  if (!v.cats.includes('gcc')) return null;
  const text = (v.title || '') + ' ' + v.caption + ' ' + v.hashtags.join(' ');
  for (const [re, city] of CITY_RE) if (re.test(text)) { const e = EVENTS.find(e => e.city.includes(city)) || EVENTS.find(e => e.region === 'GCC'); if (e) return e; }
  return EVENTS.find(e => e.region === 'GCC') || null;
}

/* ---------- feed ---------- */
const BATCH = 6;
let feedList = [], rendered = 0, activeCard = null, observer;

function seededShuffle(arr) {
  // keep top videos near the top but mix them so the feed feels alive
  const a = arr.map((v, i) => ({ v, k: i + Math.random() * 18 }));
  return a.sort((x, y) => x.k - y.k).map(x => x.v);
}
function listFor(feed) {
  if (feed === 'following') return VIDEOS.filter(v => S.following.has(v.handle));
  if (feed === 'installs') return seededShuffle(VIDEOS.filter(v => v.cats.includes('installs')));
  if (feed === 'gcc') return seededShuffle(VIDEOS.filter(v => v.cats.includes('gcc')));
  return seededShuffle(VIDEOS);
}

function loadFeed(list, startId) {
  stopActive();
  feedList = list; rendered = 0;
  const feed = $('#feed'); feed.innerHTML = ''; feed.scrollTop = 0;
  if (!list.length) {
    feed.innerHTML = `<div class="end-card">${ic('users', 'w-12 h-12 text-zinc-600')}<b class="text-white text-lg">Follow creators to fill this feed</b><p class="text-sm">Tap the + on any video, or find Porsche creators in Discover.</p><button class="pill-btn red mt-2" data-goto="discover">${ic('compass')} Find creators</button></div>`;
    icons(); return;
  }
  let startIdx = startId ? Math.max(0, list.findIndex(v => v.id === startId)) : 0;
  appendCards(Math.max(BATCH, startIdx + 3));
  if (startIdx) requestAnimationFrame(() => { feed.scrollTop = startIdx * feed.clientHeight; });
}

function appendCards(n) {
  const feed = $('#feed');
  const end = Math.min(feedList.length, rendered + n);
  const frag = document.createDocumentFragment();
  for (let i = rendered; i < end; i++) frag.appendChild(cardEl(feedList[i], i));
  rendered = end;
  $('.end-card', feed)?.remove();
  feed.appendChild(frag);
  if (rendered >= feedList.length) {
    const endEl = document.createElement('div'); endEl.className = 'end-card';
    endEl.innerHTML = `${ic('check-circle-2', 'w-12 h-12 text-zinc-600')}<b class="text-white text-lg">You're all caught up</b><p class="text-sm">${feedList.length} Porsche videos in this feed.</p><button class="pill-btn white mt-2" data-action="reshuffle">${ic('refresh-cw')} Shuffle and watch again</button>`;
    feed.appendChild(endEl);
  }
  icons();
  $$('.vcard:not([data-obs])', feed).forEach(c => { c.dataset.obs = 1; observer.observe(c); });
}

function cardEl(v, i) {
  const el = document.createElement('article');
  el.className = 'vcard paused';
  el.dataset.id = v.id; el.dataset.idx = i;
  const part = matchPart(v), ev = matchEvent(v);
  const liked = S.liked.has(v.id), sv = S.saved.has(v.id), fol = S.following.has(v.handle);
  const noTags = t => t.replace(/#[\p{L}\d_]+/gu, '').replace(/\s{2,}/g, ' ').trim();
  const body = noTags(v.title ? v.caption.replace(v.title, '') : v.caption);
  const cap = (v.title ? `<b>${esc(noTags(v.title))}</b> ` : '') + esc(body) || esc(v.hashtags.join(' '));
  const chips = [];
  if (part) chips.push(`<button class="vchip" data-action="part" data-id="${v.id}"><span class="ci" style="background:linear-gradient(135deg,#c9a86a,#8a6d36);color:#000">${ic('wrench')}</span><span class="t"><span>${esc(part.name)}</span><small class="mono">OEM # ${esc(part.partNumber)}</small></span></button>`);
  else if (v.cats.includes('installs')) chips.push(`<button class="vchip" data-action="part" data-id="${v.id}"><span class="ci" style="background:#27272a;color:#c9a86a">${ic('help-circle')}</span><span class="t"><span>Know the part?</span><small>Tag the OEM # for the community</small></span></button>`);
  if (ev) chips.push(`<button class="vchip" data-action="meet" data-ev="${ev.id}"><span class="ci" style="background:rgba(213,0,28,.25);color:#ff5a6e">${ic('map-pin')}</span><span class="t"><span>${esc(ev.title)}</span><small>${esc(ev.date)} · ${esc(ev.city.split(',')[0])}</small></span></button>`);
  el.innerHTML = `
    <div class="bg" style="background-image:url('${esc(v.thumb)}')"></div>
    <img class="poster" src="${esc(v.thumb)}" alt="" loading="${i < 2 ? 'eager' : 'lazy'}" referrerpolicy="no-referrer" />
    <div class="player"></div>
    <div class="shade"></div>
    <div class="spinner"></div>
    <div class="tap"></div>
    <div class="paused-ico"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></div>
    <div class="rail">
      <div class="av ${fol ? 'following' : ''}" data-action="follow" data-handle="${esc(v.handle)}">
        <img src="${esc(v.avatar)}" alt="" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'" />
        <span class="plus">${ic(fol ? 'check' : 'plus')}</span>
      </div>
      <button class="rbtn ${liked ? 'liked' : ''}" data-action="like" data-id="${v.id}"><span class="ic">${ic('heart')}</span><span class="n">${fmt(v.likes + (liked ? 1 : 0))}</span></button>
      <button class="rbtn" data-action="comments" data-id="${v.id}"><span class="ic">${ic('message-circle')}</span><span>${fmt(v.comments + (S.comments[v.id]?.length || 0))}</span></button>
      <button class="rbtn ${sv ? 'saved' : ''}" data-action="save" data-id="${v.id}"><span class="ic">${ic('bookmark')}</span><span>${sv ? 'Saved' : 'Save'}</span></button>
      <button class="rbtn" data-action="share" data-id="${v.id}"><span class="ic">${ic('send')}</span><span>${v.shares ? fmt(v.shares) : 'Share'}</span></button>
      <div class="disc"><img src="${esc(v.avatar)}" alt="" referrerpolicy="no-referrer" /></div>
    </div>
    <div class="meta">
      <div class="who"><span data-action="creator" data-handle="${esc(v.handle)}">@${esc(v.handle)}</span>${v.cats.includes('installs') ? '<span class="badge">INSTALL</span>' : ''}${v.cats.includes('gcc') ? '<span class="badge">GCC</span>' : ''}</div>
      <div class="cap" data-action="expand">${cap}</div>
      <div class="tags">${v.hashtags.slice(0, 4).map(h => `<span data-action="tag" data-tag="${esc(h)}">${esc(h)}</span>`).join('')}</div>
      <a class="src" href="${sourceUrl(v)}" target="_blank" rel="noopener">${ic(v.platform === 'youtube' ? 'youtube' : 'music-2')}<span>${PLATFORM[v.platform]} · ${fmt(v.views)} views · ${esc(v.name)}</span>${ic('arrow-up-right')}</a>
      ${chips.length ? `<div class="chiprow">${chips.join('')}</div>` : ''}
    </div>
    <div class="progress"><i></i></div>`;
  return el;
}

/* player control */
function embedSrc(v) {
  const m = S.muted ? 1 : 0;
  if (v.platform === 'youtube') return `https://www.youtube.com/embed/${v.vid}?autoplay=1&mute=${m}&playsinline=1&loop=1&playlist=${v.vid}&controls=0&rel=0&modestbranding=1&iv_load_policy=3&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
  return `https://www.tiktok.com/player/v1/${v.vid}?autoplay=1&loop=1&muted=${m}&controls=0&progress_bar=0&play_button=0&volume_control=0&fullscreen_button=0&timestamp=0&music_info=0&description=0&rel=0&native_context_menu=0&closed_caption=0`;
}
function post(card, cmd) {
  const f = $('iframe', card); if (!f || !f.contentWindow) return;
  const v = byId(card.dataset.id);
  if (v.platform === 'youtube') {
    const map = { play: 'playVideo', pause: 'pauseVideo', mute: 'mute', unMute: 'unMute' };
    f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: map[cmd], args: [] }), '*');
  } else {
    f.contentWindow.postMessage({ type: cmd, value: null, 'x-tiktok-player': true }, '*');
  }
}
function activate(card) {
  if (activeCard === card) return;
  stopActive();
  activeCard = card;
  const v = byId(card.dataset.id);
  if (S.screen !== 'home') return;
  card.classList.add('loading'); card.classList.remove('paused');
  const p = $('.player', card);
  const f = document.createElement('iframe');
  f.src = embedSrc(v);
  f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
  f.referrerPolicy = 'strict-origin-when-cross-origin';
  f.title = 'Porsche video by @' + v.handle;
  f.onload = () => {
    if (v.platform === 'youtube') f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: v.id }), '*');
    setTimeout(() => { if (activeCard === card) p.classList.add('ready'); }, 700);
  };
  clearTimeout(card._fallback);
  card._fallback = setTimeout(() => { if (activeCard === card && !card._playing) stalled(card); }, 9000);
  f.className = 'tt';
  p.appendChild(f);
  // keep a few cards ahead rendered
  const idx = +card.dataset.idx;
  if (idx >= rendered - 3 && rendered < feedList.length) appendCards(BATCH);
}
function stopActive() {
  if (!activeCard) return;
  const p = $('.player', activeCard); p.innerHTML = ''; p.classList.remove('ready');
  activeCard.classList.add('paused'); activeCard.classList.remove('loading');
  $('.progress i', activeCard).style.width = '0';
  clearTimeout(activeCard._fallback); activeCard._playing = false; $('.stall', activeCard)?.remove();
  activeCard = null;
}
function pauseActive() { if (activeCard) { post(activeCard, 'pause'); activeCard.classList.add('paused'); } }
function resumeActive() {
  if (!activeCard) { const c = visibleCard(); if (c) activate(c); return; }
  if (!$('iframe', activeCard)) { const c = activeCard; activeCard = null; activate(c); return; }
  post(activeCard, 'play'); activeCard.classList.remove('paused');
}
function visibleCard() {
  const feed = $('#feed'); const idx = Math.round(feed.scrollTop / feed.clientHeight);
  return $$('.vcard', feed)[idx];
}
function togglePlay(card) {
  if (card !== activeCard) return activate(card);
  if (card.classList.contains('paused')) { post(card, 'play'); card.classList.remove('paused'); }
  else { post(card, 'pause'); card.classList.add('paused'); }
}
function setMuted(m) {
  S.muted = m;
  $('#sound-pill').classList.toggle('off', !m);
  if (activeCard) post(activeCard, m ? 'mute' : 'unMute');
}

window.addEventListener('message', e => {
  if (!activeCard) return;
  let d = e.data;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch { return; } }
  if (!d) return;
  const bar = $('.progress i', activeCard);
  if (d['x-tiktok-player'] || /tiktok/.test(e.origin)) {
    if (d.type === 'onCurrentTime' && d.value?.duration) { bar.style.width = (100 * d.value.currentTime / d.value.duration) + '%'; if (d.value.currentTime > 0) playing(activeCard); }
    if (d.type === 'onStateChange' && d.value === 1) playing(activeCard);
    if (d.type === 'onPlayerReady' && !S.muted) post(activeCard, 'unMute');
    if (d.type === 'onError') videoError(activeCard);
  } else if (/youtube/.test(e.origin)) {
    const info = d.info || {};
    if (info.currentTime != null && info.duration) bar.style.width = (100 * info.currentTime / info.duration) + '%';
    if (info.playerState === 1 || info.currentTime > 0) playing(activeCard);
    if (d.event === 'onError') videoError(activeCard);
  }
});
function playing(card) {
  if (card._playing) return;
  card._playing = true; $('.player', card).classList.add('ready'); card.classList.remove('loading'); $('.stall', card)?.remove();
}
function stalled(card) {
  const v = byId(card.dataset.id);
  card.classList.remove('loading');
  if ($('.stall', card)) return;
  card.insertAdjacentHTML('beforeend', `<a class="stall" href="${sourceUrl(v)}" target="_blank" rel="noopener">${ic('play')} Slow to load? Watch on ${PLATFORM[v.platform]}</a>`); icons();
}
function videoError(card) {
  const v = byId(card.dataset.id);
  $('.player', card).innerHTML = `<div class="absolute inset-0 grid place-items-center z-[7]"><a href="${sourceUrl(v)}" target="_blank" rel="noopener" class="pill-btn white">${ic('external-link')} Watch on ${PLATFORM[v.platform]}</a></div>`;
  $('.player', card).classList.add('ready'); card.classList.remove('loading'); icons();
}

/* taps on video: single = pause, double = like */
let lastTap = 0, tapTimer;
function onTap(card, e) {
  const now = Date.now();
  if (now - lastTap < 280) {
    clearTimeout(tapTimer); lastTap = 0;
    const r = card.getBoundingClientRect();
    burst(card, e.clientX - r.left, e.clientY - r.top);
    if (!S.liked.has(card.dataset.id)) toggleLike(card.dataset.id);
    return;
  }
  lastTap = now;
  tapTimer = setTimeout(() => { if (S.muted && card === activeCard && !card.classList.contains('paused')) { setMuted(false); toast('Sound on'); } else togglePlay(card); }, 280);
}
function burst(card, x, y) {
  const h = document.createElement('div'); h.className = 'heart-burst'; h.style.left = x + 'px'; h.style.top = y + 'px';
  h.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3 4.5 6.6 4.5c2 0 3.6 1.1 5.4 3.1 1.8-2 3.4-3.1 5.4-3.1 3.6 0 5.7 3.7 4.2 7.2C19.5 16.4 12 21 12 21z"/></svg>';
  card.appendChild(h); setTimeout(() => h.remove(), 850);
}

/* ---------- actions ---------- */
function toggleLike(id) {
  S.liked.has(id) ? S.liked.delete(id) : S.liked.add(id); persist();
  const v = byId(id);
  $$(`.rbtn[data-action="like"][data-id="${id}"]`).forEach(b => { b.classList.toggle('liked', S.liked.has(id)); $('.n', b).textContent = fmt(v.likes + (S.liked.has(id) ? 1 : 0)); });
}
function toggleSave(id) {
  S.saved.has(id) ? S.saved.delete(id) : S.saved.add(id); persist();
  $$(`.rbtn[data-action="save"][data-id="${id}"]`).forEach(b => { b.classList.toggle('saved', S.saved.has(id)); b.lastElementChild.textContent = S.saved.has(id) ? 'Saved' : 'Save'; });
  toast(S.saved.has(id) ? 'Saved to your profile' : 'Removed from saved');
}
function toggleFollow(handle) {
  const on = !S.following.has(handle);
  on ? S.following.add(handle) : S.following.delete(handle); persist();
  $$(`.av[data-handle="${CSS.escape(handle)}"]`).forEach(a => { a.classList.toggle('following', on); $('.plus', a).innerHTML = ic(on ? 'check' : 'plus'); });
  $$(`[data-action="follow-btn"][data-handle="${CSS.escape(handle)}"]`).forEach(b => { b.classList.toggle('on', on); b.textContent = on ? 'Following' : 'Follow'; });
  icons(); toast(on ? `Following @${handle}` : `Unfollowed @${handle}`);
}
function requireProfile(next) {
  if (S.profile) return next();
  openOnboarding(next);
}

function openComments(id) {
  const v = byId(id);
  const list = S.comments[id] || [];
  openSheet(`
    <div class="sheet-h"><span>${fmt(v.comments + list.length)} comments</span><button data-action="close-sheet">${ic('x')}</button></div>
    <div class="text-xs text-zinc-500 -mt-2 mb-2">${fmt(v.comments)} on ${PLATFORM[v.platform]} · <a class="underline" href="${sourceUrl(v)}" target="_blank" rel="noopener">read them there</a></div>
    <div id="clist" class="flex-1">${list.length ? list.map(commentHtml).join('') : `<div class="empty">${ic('message-circle')}Be the first in the APEX community to comment.</div>`}</div>
    <form class="composer" id="cform"><input id="cinput" placeholder="${S.profile ? 'Add a comment…' : 'Create a profile to comment'}" maxlength="200" autocomplete="off" /><button aria-label="Send">${ic('arrow-up')}</button></form>`,
    body => {
      $('#cform', body).onsubmit = e => {
        e.preventDefault();
        const text = $('#cinput', body).value.trim(); if (!text) return;
        requireProfile(() => {
          (S.comments[id] = S.comments[id] || []).push({ n: S.profile.name, h: S.profile.handle, t: text, at: Date.now() }); persist();
          openComments(id);
          $$(`.rbtn[data-action="comments"][data-id="${id}"] span:last-child`).forEach(s => s.textContent = fmt(v.comments + S.comments[id].length));
        });
      };
    });
}
const commentHtml = c => `<div class="comment"><div class="ca" style="background:${colorFor(c.h)}">${esc(initials(c.n))}</div><div><div class="cn">${esc(c.n)} · @${esc(c.h)}</div><div class="ct">${esc(c.t)}</div></div></div>`;

function openShare(id) {
  const v = byId(id), url = sourceUrl(v);
  const copy = () => navigator.clipboard?.writeText(url).then(() => toast('Link copied')).catch(() => toast(url));
  openSheet(`
    <div class="sheet-h"><span>Share</span><button data-action="close-sheet">${ic('x')}</button></div>
    <div class="share-grid">
      <button data-s="native"><span class="si" style="background:var(--red)">${ic('share-2')}</span>Share</button>
      <button data-s="wa"><span class="si" style="background:#16a34a">${ic('message-circle')}</span>WhatsApp</button>
      <button data-s="copy"><span class="si">${ic('link')}</span>Copy link</button>
      <button data-s="open"><span class="si">${ic('external-link')}</span>${PLATFORM[v.platform]}</button>
    </div>`, body => {
    $$('[data-s]', body).forEach(b => b.onclick = () => {
      const s = b.dataset.s;
      if (s === 'native') navigator.share ? navigator.share({ title: 'Porsche on APEX // ICONS', url }).catch(() => {}) : copy();
      if (s === 'wa') window.open('https://wa.me/?text=' + encodeURIComponent('Check this Porsche video ' + url), '_blank');
      if (s === 'copy') copy();
      if (s === 'open') window.open(url, '_blank');
      closeSheet();
    });
  });
}

function openPart(id) {
  const v = byId(id), part = matchPart(v);
  if (part) {
    openSheet(`
      <div class="sheet-h"><span>Part in this video</span><button data-action="close-sheet">${ic('x')}</button></div>
      <div class="card p-4">
        <div class="flex items-start justify-between gap-3"><div><div class="font-bold text-[15px]">${esc(part.name)}</div><div class="text-xs text-zinc-400 mt-1">${esc(part.chassisLabel || part.chassis || '')}</div></div><span class="verified">${ic('badge-check')} Verified</span></div>
        <div class="mt-3 flex items-center gap-2"><span class="part-num">${esc(part.partNumber)}</span><button class="pill-btn" data-action="copy-part" data-pn="${esc(part.partNumber)}">${ic('copy')} Copy</button></div>
        ${part.insight ? `<p class="text-[13px] text-zinc-300 mt-3 leading-relaxed">${esc(part.insight)}</p>` : ''}
        <div class="text-[11px] text-zinc-500 mt-2">Source: ${esc(part.source || 'Community')}</div>
      </div>
      <button class="pill-btn red w-full justify-center mt-3 h-11" data-action="goto-part" data-pn="${esc(part.partNumber)}">${ic('search')} Open in Parts</button>`);
  } else {
    openSheet(`
      <div class="sheet-h"><span>Tag the part</span><button data-action="close-sheet">${ic('x')}</button></div>
      <p class="text-[13px] text-zinc-400 -mt-1 mb-3">No verified OEM number for this video yet. If you know it, add it so the next enthusiast can find it.</p>
      ${partForm(v)}`, bindPartForm);
  }
}
const partForm = (v) => `
  <form id="pform">
    <label class="field"><span>Part name</span><input name="name" required placeholder="e.g. Titanium muffler" /></label>
    <label class="field"><span>OEM part #</span><input name="pn" required class="mono" placeholder="e.g. 992.111.051.00" /></label>
    <label class="field"><span>Chassis</span><select name="chassis"><option>992</option><option>991</option><option>997</option><option>996</option><option>993</option><option>964</option><option>718</option><option>Taycan</option><option>Other</option></select></label>
    <label class="field"><span>Tip (optional)</span><textarea name="tip" rows="2" placeholder="Fitment notes, torque specs, where you bought it"></textarea></label>
    ${v ? `<input type="hidden" name="vid" value="${v.id}" />` : ''}
    <button class="pill-btn red w-full justify-center h-11">${ic('plus')} Add for the community</button>
  </form>`;
function bindPartForm(body) {
  $('#pform', body).onsubmit = e => {
    e.preventDefault();
    const f = new FormData(e.target);
    requireProfile(() => {
      S.userParts.unshift({ id: 'u' + Date.now(), partNumber: f.get('pn').trim(), name: f.get('name').trim(), chassis: f.get('chassis'), chassisLabel: f.get('chassis'), source: 'Added by @' + S.profile.handle, insight: f.get('tip').trim(), helpful: 0, pending: true, shortId: f.get('vid') });
      persist(); closeSheet(); toast('Thanks! Sent for community verification');
      if (S.screen === 'parts') renderParts();
    });
  };
}

/* ---------- onboarding / profile ---------- */
const CARS = ['992 GT3 RS', '992 GT3', '992 Turbo S', '992 Carrera', '991 GT3', '991 Turbo', '997 GT3', '996 Turbo', '993 Carrera', '964 Carrera', '718 Cayman GT4', 'Taycan', 'Cayenne', 'Macan', 'Panamera', 'Dreaming of one'];
const CITIES = ['Dubai', 'Abu Dhabi', 'Sharjah', 'Riyadh', 'Jeddah', 'Doha', 'Kuwait City', 'Manama', 'Muscat', 'Other'];
function openOnboarding(next) {
  const p = S.profile || {};
  openSheet(`
    <div class="sheet-h"><span>${S.profile ? 'Edit profile' : 'Join the APEX community'}</span><button data-action="close-sheet">${ic('x')}</button></div>
    ${S.profile ? '' : '<p class="text-[13px] text-zinc-400 -mt-1 mb-4">Create a profile to comment, add parts, RSVP to meets and connect with Porsche owners near you.</p>'}
    <form id="oform">
      <label class="field"><span>Name</span><input name="name" required maxlength="30" value="${esc(p.name || '')}" placeholder="Your name" /></label>
      <label class="field"><span>Username</span><input name="handle" required maxlength="24" pattern="[A-Za-z0-9._]+" value="${esc(p.handle || '')}" placeholder="e.g. gt3_dubai" /></label>
      <div class="grid grid-cols-2 gap-3">
        <label class="field"><span>Your Porsche</span><select name="car">${CARS.map(c => `<option ${c === p.car ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        <label class="field"><span>City</span><select name="city">${CITIES.map(c => `<option ${c === p.city ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      </div>
      <label class="field"><span>Bio</span><textarea name="bio" rows="2" maxlength="120" placeholder="Track days, air-cooled, PPF nerd…">${esc(p.bio || '')}</textarea></label>
      <button class="pill-btn red w-full justify-center h-11">${S.profile ? 'Save' : 'Create profile'}</button>
    </form>`, body => {
    $('#oform', body).onsubmit = e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      f.handle = f.handle.replace(/^@/, '');
      S.profile = { ...S.profile, ...f, joined: S.profile?.joined || Date.now() }; persist();
      closeSheet(); updateTabAvatar(); toast(next ? 'Profile created' : 'Profile saved');
      if (S.screen === 'profile') renderProfile();
      next && setTimeout(next, 350);
    };
  });
}
function updateTabAvatar() {
  const a = $('#tab-avatar');
  if (S.profile) { a.style.background = colorFor(S.profile.handle); a.textContent = initials(S.profile.name); }
}

let profTab = 'saved';
function renderProfile() {
  const root = $('#profile-root');
  const p = S.profile;
  const suggestions = topCreators().filter(c => !S.following.has(c.handle)).slice(0, 8);
  if (!p) {
    root.innerHTML = `<div class="page">
      <div class="prof-banner -mx-4 -mt-4 rounded-b-3xl"><div class="shield">911</div></div>
      <div class="text-center -mt-10 relative">
        <div class="prof-av mx-auto bg-zinc-800">${ic('user', 'w-10 h-10')}</div>
        <h1 class="text-2xl font-black mt-3">Your Porsche profile</h1>
        <p class="text-sm text-zinc-400 mt-1 px-6">Show your car, save installs, RSVP to meets and connect with owners across the GCC.</p>
        <button class="pill-btn red h-11 px-6 mt-4" data-action="onboard">${ic('sparkles')} Create profile</button>
      </div>
      <h2 class="section-title mt-8">Porsche creators to follow</h2>
      <div class="creator-rail">${suggestions.map(creatorHtml).join('')}</div>
      <div class="grid grid-cols-2 gap-3 mt-6">
        <div class="card p-4"><b class="text-xl">${S.following.size}</b><div class="text-xs text-zinc-400">Following</div></div>
        <div class="card p-4"><b class="text-xl">${S.saved.size}</b><div class="text-xs text-zinc-400">Saved videos</div></div>
      </div></div>`;
    icons(); return;
  }
  const list = profTab === 'saved' ? [...S.saved].map(byId).filter(Boolean) : profTab === 'liked' ? [...S.liked].map(byId).filter(Boolean) : null;
  const followList = profTab === 'following' ? topCreators(true).filter(c => S.following.has(c.handle)) : [];
  root.innerHTML = `<div class="page !p-0">
    <div class="prof-banner"><div class="shield">${esc((p.car || '911').split(' ')[0])}</div>
      <div class="absolute right-3 flex gap-2" style="top:calc(10px + var(--safe-t))"><button class="icon-btn bg-black/40 backdrop-blur" data-action="share-profile">${ic('share-2')}</button><button class="icon-btn bg-black/40 backdrop-blur" data-action="onboard">${ic('settings')}</button></div>
    </div>
    <div class="px-4">
      <div class="flex items-end justify-between">
        <div class="prof-av" style="background:${colorFor(p.handle)}">${esc(initials(p.name))}</div>
        <button class="pill-btn ghost mb-1" data-action="onboard">Edit profile</button>
      </div>
      <h1 class="text-[22px] font-black mt-2 leading-tight">${esc(p.name)}</h1>
      <div class="text-sm text-zinc-400">@${esc(p.handle)} · ${esc(p.city)}</div>
      ${p.bio ? `<p class="text-sm mt-2 text-zinc-200">${esc(p.bio)}</p>` : ''}
      <div class="garage-car mt-3"><div class="w-10 h-10 rounded-xl bg-black/40 grid place-items-center text-[#c9a86a]">${ic('car-front')}</div><div><div class="text-[11px] text-zinc-400 font-semibold uppercase tracking-wider">My garage</div><div class="font-bold">${esc(p.car)}</div></div></div>
      <div class="prof-stats">
        <div><b>${S.following.size}</b><span>Following</span></div>
        <div><b>${S.saved.size}</b><span>Saved</span></div>
        <div><b>${S.rsvp.size}</b><span>Meets</span></div>
      </div>
    </div>
    ${suggestions.length ? `<div class="px-4"><h2 class="section-title !mt-0">Enthusiasts to connect with</h2><div class="creator-rail">${suggestions.map(creatorHtml).join('')}</div></div>` : ''}
    <div class="ptabs mt-4">
      <button data-ptab="saved" class="${profTab === 'saved' ? 'on' : ''}">${ic('bookmark')}</button>
      <button data-ptab="liked" class="${profTab === 'liked' ? 'on' : ''}">${ic('heart')}</button>
      <button data-ptab="following" class="${profTab === 'following' ? 'on' : ''}">${ic('users')}</button>
    </div>
    ${list ? (list.length ? `<div class="video-grid !m-0">${list.map(v => gridCell(v, 'profile-' + profTab)).join('')}</div>` : `<div class="empty">${ic(profTab === 'saved' ? 'bookmark' : 'heart')}${profTab === 'saved' ? 'Videos you save show up here.' : 'Videos you like show up here.'}</div>`)
      : (followList.length ? `<div class="p-4 space-y-2">${followList.map(c => `<div class="flex items-center gap-3"><img src="${esc(c.avatar)}" referrerpolicy="no-referrer" class="w-11 h-11 rounded-full object-cover bg-zinc-800" /><div class="flex-1 min-w-0" data-action="creator" data-handle="${esc(c.handle)}"><div class="font-bold text-sm truncate">${esc(c.name)}</div><div class="text-xs text-zinc-500">@${esc(c.handle)} · ${fmt(c.followers)} followers</div></div><button class="chip on !py-1.5" data-action="follow-btn" data-handle="${esc(c.handle)}">Following</button></div>`).join('')}</div>` : `<div class="empty">${ic('users')}Creators you follow show up here.</div>`)}
    <div class="h-6"></div>
  </div>`;
  icons();
}

/* ---------- creators ---------- */
function topCreators(all) {
  const m = new Map();
  for (const v of VIDEOS) {
    const c = m.get(v.handle) || { handle: v.handle, name: v.name, avatar: v.avatar, followers: v.followers, views: 0, count: 0, gcc: false };
    c.views += v.views; c.count++; c.gcc = c.gcc || v.cats.includes('gcc'); m.set(v.handle, c);
  }
  return [...m.values()].sort((a, b) => (b.gcc - a.gcc) * (all ? 0 : 1) || b.views - a.views);
}
const creatorHtml = c => `<div class="creator"><div class="ring" data-action="creator" data-handle="${esc(c.handle)}"><img src="${esc(c.avatar)}" alt="" referrerpolicy="no-referrer" loading="lazy" /></div><div class="n">${esc(c.name)}</div><div class="f">${fmt(c.followers)}</div><button class="fb ${S.following.has(c.handle) ? 'on' : ''}" data-action="follow-btn" data-handle="${esc(c.handle)}">${S.following.has(c.handle) ? 'Following' : 'Follow'}</button></div>`;

function openCreator(handle) {
  const vids = VIDEOS.filter(v => v.handle === handle);
  const c = vids[0]; if (!c) return;
  const on = S.following.has(handle);
  openSheet(`
    <div class="flex flex-col items-center text-center pt-2">
      <div class="creator !w-auto"><div class="ring !w-20 !h-20"><img src="${esc(c.avatar)}" referrerpolicy="no-referrer" /></div></div>
      <div class="font-black text-lg mt-2">${esc(c.name)}</div>
      <div class="text-sm text-zinc-400">@${esc(handle)} · ${PLATFORM[c.platform]}</div>
      <div class="flex gap-6 mt-3 text-sm"><div><b>${fmt(c.followers)}</b> <span class="text-zinc-400">followers</span></div><div><b>${vids.length}</b> <span class="text-zinc-400">on APEX</span></div></div>
      <div class="flex gap-2 mt-4 w-full">
        <button class="pill-btn ${on ? '' : 'red'} flex-1 justify-center h-11" data-action="follow-btn" data-handle="${esc(handle)}">${on ? 'Following' : 'Follow'}</button>
        <a class="pill-btn flex-1 justify-center h-11" target="_blank" rel="noopener" href="${c.platform === 'youtube' ? 'https://www.youtube.com/@' + esc(handle) : 'https://www.tiktok.com/@' + esc(handle)}">${ic('external-link')} ${PLATFORM[c.platform]}</a>
      </div>
    </div>
    <div class="video-grid !mx-0 mt-4 rounded-xl overflow-hidden">${vids.map(v => gridCell(v, 'creator-' + handle)).join('')}</div>`);
}

/* ---------- discover ---------- */
const DCHIPS = [
  ['all', 'All', null], ['gt3', 'GT3 / RS', /gt3|gt2|\brs\b|weissach|manthey/i], ['classic', 'Air-cooled', /964|993|930|classic|air.?cooled|singer|vintage|1969|1973/i],
  ['installs', 'Installs', null], ['detail', 'Detailing & PPF', /detail|ppf|wrap|ceramic|clean|wash|paint/i], ['exhaust', 'Exhaust', /exhaust|valvetronic|akrapovic|muffler|sound|flames?|revs?/i],
  ['ev', 'Taycan & EV', /taycan|electric|\bev\b|cayenne electric/i], ['gcc', 'GCC', null], ['edit', 'Edits', /edit|cgi|blender|4k|cinematic/i],
];
let dChip = 'all', dQuery = '', dShown = 0, dList = [];
function discoverList() {
  const chip = DCHIPS.find(c => c[0] === dChip);
  let l = VIDEOS.filter(v => {
    const text = (v.title || '') + ' ' + v.caption + ' ' + v.hashtags.join(' ') + ' ' + v.handle + ' ' + v.name;
    if (dChip === 'installs' && !v.cats.includes('installs')) return false;
    if (dChip === 'gcc' && !v.cats.includes('gcc')) return false;
    if (chip[2] && !chip[2].test(text)) return false;
    if (dQuery && !dQuery.toLowerCase().split(/\s+/).every(w => text.toLowerCase().includes(w.replace(/^[@#]/, '')))) return false;
    return true;
  });
  return l;
}
function renderDiscover(reset = true) {
  $('#discover-chips').innerHTML = DCHIPS.map(c => `<button class="chip ${c[0] === dChip ? 'on' : ''}" data-dchip="${c[0]}">${c[1]}</button>`).join('');
  const cr = topCreators().slice(0, 14);
  $('#creator-rail').innerHTML = cr.map(creatorHtml).join('');
  if (reset) { dList = discoverList(); dShown = 0; $('#discover-grid').innerHTML = ''; }
  $('#grid-title').textContent = dQuery ? `Results for “${dQuery}”` : dChip === 'all' ? 'Top Porsche videos' : DCHIPS.find(c => c[0] === dChip)[1];
  $('#grid-count').textContent = `${dList.length} videos`;
  moreDiscover();
  icons();
}
function moreDiscover() {
  const next = dList.slice(dShown, dShown + 30);
  $('#discover-grid').insertAdjacentHTML('beforeend', next.map(v => gridCell(v, 'discover')).join(''));
  dShown += next.length;
  $('#discover-more').textContent = !dList.length ? 'No videos match. Try another search.' : dShown < dList.length ? 'Loading more…' : 'That’s every match.';
  icons();
}
const gridCell = (v, ctx) => `<button class="gcell" data-action="open-grid" data-id="${v.id}" data-ctx="${esc(ctx)}"><img src="${esc(v.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer" /><span class="pf">${ic(v.platform === 'youtube' ? 'youtube' : 'music-2')}</span><span class="v"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>${fmt(v.views)}</span></button>`;

function openFeedWith(list, id, title) {
  S.custom = { title };
  $('#feed-context').classList.remove('hidden'); $('#feed-context-title').textContent = title;
  $('.feed-top').classList.add('hidden');
  go('home');
  loadFeed(list, id);
}
function exitCustom() {
  S.custom = null;
  $('#feed-context').classList.add('hidden'); $('.feed-top').classList.remove('hidden');
  loadFeed(listFor(S.feed));
}

/* ---------- meets ---------- */
let meetRegion = 'gcc';
function renderMeets() {
  const gccVids = VIDEOS.filter(v => v.cats.includes('gcc'));
  const faces = topCreators().filter(c => c.gcc).map(c => c.avatar);
  const evs = EVENTS.filter(e => meetRegion === 'all' || e.region === 'GCC');
  $('#meet-list').innerHTML = evs.map((e, i) => {
    const dm = e.date.match(/(\d+)(?:\s*[–-]\s*\d+)?\s+([A-Za-z]{3})/) || [];
    const day = dm[1] || '', mon = dm[2] || '';
    const cover = (gccVids[i * 3] || VIDEOS[i * 5] || {}).thumb;
    const going = S.rsvp.has(e.id);
    const count = (+e.rsvp || 0) + (going ? 1 : 0);
    const linked = e.shortId ? null : gccVids[i];
    return `<div class="card" id="meet-${e.id}">
      <div class="meet-cover">${cover ? `<img src="${esc(cover)}" referrerpolicy="no-referrer" loading="lazy" />` : ''}
        <div class="date-badge"><small>${esc((mon || '').toUpperCase())}</small><b>${esc(day || '')}</b></div>
        <span class="meet-cat">${esc(e.category)}</span>
        <div class="meet-title"><h3>${esc(e.title)}</h3><p>${ic('map-pin')} ${esc(e.city)} · ${esc(e.date)}</p></div>
      </div>
      <div class="p-3 flex items-center gap-3">
        <div class="faces">${faces.slice(i, i + 4).map(f => `<img src="${esc(f)}" referrerpolicy="no-referrer" />`).join('')}</div>
        <div class="text-xs text-zinc-400 flex-1"><b class="text-white">${count}</b> going</div>
        <button class="pill-btn" data-action="meet-clips">${ic('play')} Clips</button>
        <button class="pill-btn ${going ? 'white' : 'red'}" data-action="rsvp" data-ev="${e.id}">${going ? ic('check') + ' Going' : 'RSVP'}</button>
      </div>
    </div>`;
  }).join('');
  $$('#meet-seg button').forEach(b => b.classList.toggle('on', b.dataset.region === meetRegion));
  icons();
}

/* ---------- parts ---------- */
let pChassis = 'all', pQuery = '';
function renderParts() {
  const all = S.userParts.concat(PARTS);
  const chassis = ['all', ...new Set(all.map(p => p.chassis))];
  $('#parts-chips').innerHTML = chassis.map(c => `<button class="chip ${c === pChassis ? 'on' : ''}" data-pchassis="${esc(c)}">${c === 'all' ? 'All' : esc(c)}</button>`).join('');
  const q = pQuery.toLowerCase();
  const list = all.filter(p => (pChassis === 'all' || p.chassis === pChassis) && (!q || (p.partNumber + ' ' + p.name + ' ' + (p.chassisLabel || '')).toLowerCase().includes(q)));
  $('#parts-list').innerHTML = list.length ? list.map(p => {
    const vid = p.shortId && byId(p.shortId) || VIDEOS.find(v => matchPart(v)?.partNumber === p.partNumber);
    const helped = S.helpful.has(p.id);
    return `<div class="card p-4" id="part-${esc(p.partNumber)}">
      <div class="flex items-start gap-3">
        ${vid ? `<button data-action="open-grid" data-id="${vid.id}" data-ctx="part" class="shrink-0 w-14 h-20 rounded-lg overflow-hidden bg-zinc-800 relative"><img src="${esc(vid.thumb)}" referrerpolicy="no-referrer" class="w-full h-full object-cover" /><span class="absolute inset-0 grid place-items-center bg-black/30">${ic('play', 'w-5 h-5 fill-white')}</span></button>` : `<div class="shrink-0 w-14 h-14 rounded-xl bg-zinc-800 grid place-items-center text-[#c9a86a]">${ic('wrench')}</div>`}
        <div class="flex-1 min-w-0">
          <div class="flex items-start justify-between gap-2"><div class="font-bold text-[15px] leading-snug">${esc(p.name)}</div>${p.pending ? '<span class="verified !text-amber-400 !bg-amber-400/10">Pending</span>' : `<span class="verified">${ic('badge-check')} Verified</span>`}</div>
          <div class="text-xs text-zinc-400 mt-0.5">${esc(p.chassisLabel || p.chassis)}</div>
          <div class="mt-2 flex items-center gap-2 flex-wrap"><span class="part-num">${esc(p.partNumber)}</span><button class="text-zinc-400" data-action="copy-part" data-pn="${esc(p.partNumber)}" aria-label="Copy">${ic('copy', 'w-4 h-4')}</button></div>
        </div>
      </div>
      ${p.insight ? `<p class="text-[13px] text-zinc-300 mt-3 leading-relaxed">${esc(p.insight)}</p>` : ''}
      <div class="flex items-center justify-between mt-3 pt-3 border-t border-white/5">
        <span class="text-[11px] text-zinc-500 truncate">${esc(p.source || 'Community')}</span>
        <button class="pill-btn !h-8 ${helped ? 'white' : ''}" data-action="helpful" data-pid="${esc(p.id)}">${ic('thumbs-up')} ${(p.helpful || 0) + (helped ? 1 : 0)}</button>
      </div>
    </div>`;
  }).join('') : `<div class="empty">${ic('search-x')}No parts match. Add it for the community.</div>`;
  icons();
}

/* ---------- global events ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-action],[data-goto],[data-feed],[data-dchip],[data-pchassis],[data-ptab],[data-region]');
  if (!t) return;
  if (t.dataset.goto) { if (S.custom && t.dataset.goto === 'home') exitCustom(); return go(t.dataset.goto); }
  if (t.dataset.feed) {
    S.feed = t.dataset.feed;
    $$('#feed-tabs button').forEach(b => b.classList.toggle('on', b === t));
    return loadFeed(listFor(S.feed));
  }
  if (t.dataset.dchip) { dChip = t.dataset.dchip; return renderDiscover(); }
  if (t.dataset.pchassis) { pChassis = t.dataset.pchassis; return renderParts(); }
  if (t.dataset.ptab) { profTab = t.dataset.ptab; return renderProfile(); }
  if (t.dataset.region) { meetRegion = t.dataset.region; return renderMeets(); }
  const a = t.dataset.action, id = t.dataset.id;
  e.stopPropagation();
  switch (a) {
    case 'like': toggleLike(id); break;
    case 'save': toggleSave(id); break;
    case 'follow': case 'follow-btn': toggleFollow(t.dataset.handle); break;
    case 'comments': openComments(id); break;
    case 'share': openShare(id); break;
    case 'part': openPart(id); break;
    case 'creator': openCreator(t.dataset.handle); break;
    case 'expand': t.classList.toggle('open'); break;
    case 'tag': dQuery = t.dataset.tag; $('#discover-search').value = dQuery; $('#discover-clear').classList.remove('hidden'); go('discover'); break;
    case 'meet': closeSheet(); go('meets'); setTimeout(() => $('#meet-' + t.dataset.ev)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60); break;
    case 'open-live': go('meets'); break;
    case 'meet-clips': openFeedWith(VIDEOS.filter(v => v.cats.includes('gcc')), null, 'GCC meet clips'); break;
    case 'rsvp': requireProfile(() => { const ev = t.dataset.ev; S.rsvp.has(ev) ? S.rsvp.delete(ev) : S.rsvp.add(ev); persist(); renderMeets(); toast(S.rsvp.has(ev) ? 'You’re going. See you there' : 'RSVP removed'); }); break;
    case 'copy-part': navigator.clipboard?.writeText(t.dataset.pn); toast('Copied ' + t.dataset.pn); break;
    case 'goto-part': closeSheet(); pQuery = ''; pChassis = 'all'; $('#parts-search').value = ''; go('parts'); setTimeout(() => $('#part-' + CSS.escape(t.dataset.pn))?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60); break;
    case 'helpful': { const p = t.dataset.pid; S.helpful.has(p) ? S.helpful.delete(p) : S.helpful.add(p); persist(); renderParts(); break; }
    case 'open-grid': {
      closeSheet();
      const ctx = t.dataset.ctx;
      let list = ctx === 'discover' ? dList : ctx.startsWith('creator-') ? VIDEOS.filter(v => v.handle === ctx.slice(8)) : ctx === 'profile-saved' ? [...S.saved].map(byId).filter(Boolean) : ctx === 'profile-liked' ? [...S.liked].map(byId).filter(Boolean) : [byId(id)];
      const title = ctx === 'discover' ? ($('#grid-title').textContent) : ctx.startsWith('creator-') ? '@' + ctx.slice(8) : ctx === 'profile-saved' ? 'Saved' : ctx === 'profile-liked' ? 'Liked' : 'Install video';
      openFeedWith(list, id, title); break;
    }
    case 'onboard': openOnboarding(); break;
    case 'share-profile': navigator.clipboard?.writeText(location.origin + '/#@' + S.profile.handle); toast('Profile link copied'); break;
    case 'close-sheet': closeSheet(); break;
    case 'reshuffle': loadFeed(S.custom ? seededShuffle(feedList) : listFor(S.feed)); break;
  }
});
$('#feed').addEventListener('click', e => { const tap = e.target.closest('.tap'); if (tap) onTap(tap.parentElement, e); });
$('#sheet-backdrop').onclick = closeSheet;
$('#sound-pill').onclick = () => setMuted(false);
$('#feed-back').onclick = () => { exitCustom(); };
$('#btn-add-tip').onclick = () => openSheet(`<div class="sheet-h"><span>Add a part</span><button data-action="close-sheet">${ic('x')}</button></div>${partForm(null)}`, bindPartForm);

let dT;
$('#discover-search').addEventListener('input', e => { clearTimeout(dT); dT = setTimeout(() => { dQuery = e.target.value.trim(); $('#discover-clear').classList.toggle('hidden', !dQuery); renderDiscover(); }, 200); });
$('#discover-clear').onclick = () => { dQuery = ''; $('#discover-search').value = ''; $('#discover-clear').classList.add('hidden'); renderDiscover(); };
$('#screen-discover .page').addEventListener('scroll', e => { const el = e.target; if (el.scrollTop + el.clientHeight > el.scrollHeight - 600 && dShown < dList.length) moreDiscover(); });
$('#parts-search').addEventListener('input', e => { pQuery = e.target.value.trim(); renderParts(); });

// swipe down on sheet grab closes
let sy = null;
$('#sheet').addEventListener('touchstart', e => { if ($('#sheet-body').scrollTop <= 0) sy = e.touches[0].clientY; }, { passive: true });
$('#sheet').addEventListener('touchend', e => { if (sy != null && e.changedTouches[0].clientY - sy > 80) closeSheet(); sy = null; }, { passive: true });

document.addEventListener('keydown', e => {
  if (S.screen !== 'home' || /input|textarea|select/i.test(document.activeElement.tagName)) return;
  const feed = $('#feed');
  if (e.key === 'ArrowDown' || e.key === 'j') { feed.scrollBy({ top: feed.clientHeight, behavior: 'smooth' }); e.preventDefault(); }
  if (e.key === 'ArrowUp' || e.key === 'k') { feed.scrollBy({ top: -feed.clientHeight, behavior: 'smooth' }); e.preventDefault(); }
  if (e.key === ' ' && activeCard) { togglePlay(activeCard); e.preventDefault(); }
  if (e.key === 'm') setMuted(!S.muted);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseActive(); else if (S.screen === 'home') resumeActive(); });

/* ---------- boot ---------- */
async function boot() {
  const [v, ev, mk] = await Promise.all(['data/videos.json', 'data/eventsData.json', 'data/marketData.json'].map(u => fetch(u).then(r => r.json())));
  VIDEOS = v; EVENTS = ev; PARTS = mk;
  observer = new IntersectionObserver(entries => {
    entries.forEach(en => { if (en.isIntersecting && en.intersectionRatio > 0.65) activate(en.target); });
  }, { root: $('#feed'), threshold: [0.65] });
  updateTabAvatar();
  loadFeed(listFor('foryou'));
  icons();
  const q = new URLSearchParams(location.search).get('screen');
  if (q) go(q);
}
boot();
})();
