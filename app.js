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
const sourceUrl = v => v.url || (v.platform === 'youtube' ? `https://www.youtube.com/shorts/${v.vid}` : v.platform === 'tiktok' ? `https://www.tiktok.com/@${v.handle}/video/${v.vid}` : v.platform === 'instagram' ? `https://www.instagram.com/reel/${v.vid}/` : '#');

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
  country: saved0.country || null,
  hidden: new Set(saved0.hidden || []),
  removed: new Set(saved0.removed || []),
  myVideos: saved0.myVideos || [],
  ledger: saved0.ledger || [],
  creator: saved0.creator || null,
  models: new Set(saved0.models || []),
  muted: true,
  feed: 'foryou',
  custom: null,
  screen: 'home',
};
const persist = () => localStorage.setItem(KEY, JSON.stringify({
  profile: S.profile, liked: [...S.liked], saved: [...S.saved], following: [...S.following],
  rsvp: [...S.rsvp], helpful: [...S.helpful], comments: S.comments, userParts: S.userParts, country: S.country,
  hidden: [...S.hidden], removed: [...S.removed], myVideos: S.myVideos, ledger: S.ledger, creator: S.creator, models: [...S.models],
}));

let VIDEOS = [], UNVER = [], EVENTS = [], PARTS = [], MEMBERS = [];
const byId = id => VIDEOS.find(v => v.id === id) || UNVER.find(v => v.id === id);
const gone = id => S.hidden.has(id) || S.removed.has(id);

/* ---------- country ---------- */
const TZ_CC = {'Asia/Dubai':'AE','Asia/Muscat':'OM','Asia/Riyadh':'SA','Asia/Qatar':'QA','Asia/Kuwait':'KW','Asia/Bahrain':'BH','Asia/Kolkata':'IN','Asia/Calcutta':'IN','Asia/Tokyo':'JP','Asia/Seoul':'KR','Asia/Singapore':'SG','Asia/Kuala_Lumpur':'MY','Asia/Jakarta':'ID','Asia/Bangkok':'TH','Asia/Hong_Kong':'HK','Asia/Shanghai':'CN','Asia/Manila':'PH','Asia/Karachi':'PK','Asia/Istanbul':'TR','Europe/Istanbul':'TR','Asia/Jerusalem':'IL','Africa/Cairo':'EG','Africa/Johannesburg':'ZA','Africa/Lagos':'NG','Europe/London':'GB','Europe/Dublin':'IE','Europe/Berlin':'DE','Europe/Paris':'FR','Europe/Monaco':'MC','Europe/Rome':'IT','Europe/Madrid':'ES','Europe/Amsterdam':'NL','Europe/Brussels':'BE','Europe/Zurich':'CH','Europe/Vienna':'AT','Europe/Stockholm':'SE','Europe/Oslo':'NO','Europe/Copenhagen':'DK','Europe/Helsinki':'FI','Europe/Warsaw':'PL','Europe/Prague':'CZ','Europe/Lisbon':'PT','Europe/Athens':'GR','Europe/Moscow':'RU','Australia/Sydney':'AU','Australia/Melbourne':'AU','Australia/Brisbane':'AU','Australia/Perth':'AU','Australia/Adelaide':'AU','Pacific/Auckland':'NZ','America/Toronto':'CA','America/Vancouver':'CA','America/Montreal':'CA','America/Edmonton':'CA','America/Winnipeg':'CA','America/Halifax':'CA','America/Mexico_City':'MX','America/Sao_Paulo':'BR','America/Argentina/Buenos_Aires':'AR','America/Bogota':'CO','America/Santiago':'CL','America/Lima':'PE'};
const REGIONS = [['AE','SA','QA','KW','BH','OM'], ['GB','IE','DE','FR','MC','IT','ES','NL','BE','CH','AT','SE','NO','DK','FI','PL','CZ','PT','GR'], ['US','CA','MX'], ['JP','KR','SG','MY','ID','TH','HK','CN','PH','IN','AU','NZ'], ['BR','AR','CO','CL','PE','MX']];
function detectCountry() {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  if (TZ_CC[tz]) return TZ_CC[tz];
  if (tz.startsWith('America/')) return 'US';
  const lang = (navigator.languages || [navigator.language || '']).map(l => l.split('-')[1]).find(Boolean);
  return lang ? lang.toUpperCase() : 'US';
}
const flag = cc => cc ? [...cc.toUpperCase()].map(c => String.fromCodePoint(127397 + c.charCodeAt(0))).join('') : '🌍';
let regionNames; try { regionNames = new Intl.DisplayNames(['en'], { type: 'region' }); } catch { regionNames = { of: c => c }; }
const SHORT = { AE: 'UAE', US: 'USA', GB: 'UK', SA: 'Saudi', KR: 'Korea' };
const countryName = cc => SHORT[cc] || regionNames.of(cc) || cc;
const countryLong = cc => regionNames.of(cc) || cc;
function localList(cc) {
  const own = VIDEOS.filter(v => v.countries?.includes(cc));
  if (own.length >= 12) return { list: own, own: own.length, near: 0 };
  const reg = REGIONS.find(r => r.includes(cc)) || [];
  const near = VIDEOS.filter(v => !v.countries?.includes(cc) && v.countries?.some(c => reg.includes(c)));
  return { list: own.concat(near), own: own.length, near: near.length };
}

/* ---------- engagement ---------- */
const hotScore = v => (v.er || 0) * Math.log10(Math.max(v.views, 10)) + (v.views >= 1e6 ? 6 : 0);
let HOT_RANK = new Map();
function computeHot() {
  const ranked = [...VIDEOS].filter(v => v.views >= 50000).sort((a, b) => hotScore(b) - hotScore(a));
  HOT_RANK = new Map(ranked.slice(0, Math.ceil(VIDEOS.length * 0.12)).map((v, i) => [v.id, i + 1]));
}
const isHot = v => HOT_RANK.has(v.id);
const statDate = d => { try { return new Date(d).toLocaleDateString('en', { day: 'numeric', month: 'short' }); } catch { return d; } };

/* ---------- toast ---------- */
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1800); }

/* ---------- navigation ---------- */
function go(screen) {
  if (S.screen === 'home' && screen !== 'home') pauseActive();
  S.screen = screen;
  $$('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-' + screen));
  $('#screen-' + screen)?.querySelector('.page')?.scrollTo(0, 0);
  $$('#tabbar button').forEach(b => b.classList.toggle('on', b.dataset.goto === (screen === 'models' ? 'home' : screen)));
  $$('#desk-rail [data-goto]').forEach(b => b.classList.toggle('on', b.dataset.goto === screen));
  $('#desk-models')?.classList.toggle('on', screen === 'models');
  if (screen === 'home') resumeActive();
  if (screen === 'discover') renderDiscover();
  if (screen === 'models') renderModels();
  if (screen === 'meets') renderMeets();
  if (screen === 'parts') renderParts();
  if (screen === 'profile') renderProfile();
  reveal($('#screen-' + screen));
}
let revealIO;
function reveal(root) {
  if (!root) return;
  revealIO = revealIO || new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); revealIO.unobserve(en.target); } }), { threshold: 0, rootMargin: '0px 0px -30px 0px' });
  const items = root.querySelectorAll('.page > *:not(.rv), .page-body > *:not(.rv), #meet-list > *:not(.rv), #part-list > *:not(.rv), #profile-page > *:not(.rv)');
  let i = 0;
  items.forEach(el => { if (el.id === 'profile-page') return; el.classList.add('rv'); el.style.setProperty('--d', Math.min(i++, 8) * 55 + 'ms'); revealIO.observe(el); });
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
function hotFirst(list) {
  // high-engagement videos lead and keep coming back every few swipes
  const hot = seededShuffle(list.filter(isHot).sort((a, b) => HOT_RANK.get(a.id) - HOT_RANK.get(b.id)));
  const rest = seededShuffle(list.filter(v => !isHot(v)));
  const out = [];
  while (hot.length || rest.length) {
    if (hot.length) out.push(hot.shift());
    for (let i = 0; i < 2 && rest.length; i++) out.push(rest.shift());
  }
  return out;
}
function listFor(feed) {
  if (feed === 'following') return VIDEOS.filter(v => S.following.has(v.handle)).sort((a, b) => (b.published || '').localeCompare(a.published || ''));
  if (feed === 'local') return hotFirst(localList(S.country).list);
  if (feed === 'installs') return hotFirst(VIDEOS.filter(v => v.cats.includes('installs')));
  let out = hotFirst(VIDEOS.filter(v => !v.by));
  if (S.models.size) { const fav = out.filter(v => [...S.models].some(m => modelOf(m)?.re.test(vText(v)))), rest = out.filter(v => !fav.includes(v)); out = []; while (fav.length || rest.length) { if (fav.length) out.push(fav.shift()); if (rest.length) out.push(rest.shift()); } }
  S.myVideos.filter(v => !v.unverified && !gone(v.id)).forEach(v => out.unshift(v));
  UNVER.filter(v => !gone(v.id)).forEach((v, i) => out.splice(Math.min(out.length, [3, 7, 12, 18, 24, 30][i] ?? 30 + i * 6), 0, v));
  return out;
}
function updateLocalTab() {
  $('#local-flag').textContent = flag(S.country) + ' ';
  $('#local-name').textContent = countryName(S.country);
}
function openCountryPicker() {
  const counts = {};
  VIDEOS.forEach(v => (v.countries || []).forEach(c => counts[c] = (counts[c] || 0) + 1));
  const list = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
  if (!list.includes(S.country)) list.unshift(S.country);
  openSheet(`
    <div class="sheet-h"><span>Your local feed</span><button data-action="close-sheet">${ic('x')}</button></div>
    <p class="text-[13px] text-zinc-400 -mt-1 mb-3">We picked ${flag(detectCountry())} ${esc(countryLong(detectCountry()))} from your device. Choose another country to see its Porsche community.</p>
    <div class="space-y-1">${list.map(c => `<button class="country-row ${c === S.country ? 'on' : ''}" data-action="set-country" data-cc="${c}"><span class="text-2xl">${flag(c)}</span><span class="flex-1 text-left font-semibold">${esc(countryLong(c))}</span><span class="text-xs text-zinc-500">${counts[c] || 0} videos</span>${c === S.country ? ic('check', 'text-[#ff2d45]') : ''}</button>`).join('')}</div>`);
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
  if (S.feed === 'local' && !S.custom) {
    const l = localList(S.country);
    toast(l.own ? `${flag(S.country)} ${l.own} videos from ${countryName(S.country)}${l.near ? ` + ${l.near} nearby` : ''}` : `${flag(S.country)} Showing Porsche videos near ${countryName(S.country)}`);
  }
  appendCards(Math.max(BATCH, startIdx + 3));
  setConf();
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
  if (v.unverified) chips.unshift(`<button class="vchip warn" data-action="flag" data-id="${v.id}"><span class="ci">${ic('flag')}</span><span class="t"><span>Not Porsche?</span><small>Flag it for the community</small></span></button>`);
  if (ev) chips.push(`<button class="vchip" data-action="meet" data-ev="${ev.id}"><span class="ci" style="background:rgba(213,0,28,.25);color:#ff5a6e">${ic('map-pin')}</span><span class="t"><span>${esc(ev.title)}</span><small>${esc(ev.date)} · ${esc(ev.city.split(',')[0])}</small></span></button>`);
  const ctry = (v.countries || [])[0];
  el.innerHTML = `
    <div class="frame">
      <div class="bg" style="background-image:url('${esc(v.thumb)}')"></div>
      <img class="poster" src="${esc(v.thumb)}" alt="" loading="${i < 2 ? 'eager' : 'lazy'}" referrerpolicy="no-referrer" />
      <div class="player"></div>
      <div class="shade"></div>
      <div class="spinner"></div>
      <div class="tap"></div>
      <div class="paused-ico"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></div>
      <div class="ftop">
        <div class="ftl">${v.by ? `<span class="src-badge apex-post">${apxBadge()}<b>APEX post</b></span>` : `<button class="src-badge" data-action="stats" data-id="${v.id}" aria-label="${PLATFORM[v.platform]} stats">${platLogo(v.platform)}<b>${fmt(v.views)}</b></button>`}
        ${v.unverified ? `<span class="unv">${ic('scan-eye')} Oriane ${v.oconf}% • Unverified</span>` : ''}</div>
        <button class="conf-chip" data-action="conf" aria-label="Oriane Sort Confidence">${confRing()}</button>
      </div>
      <div class="lower">
        ${chips.length ? `<div class="chiprow">${chips.join('')}</div>` : ''}
        <div class="dock">
          <div class="who">
            <div class="av ${fol ? 'following' : ''}" data-action="follow" data-handle="${esc(v.handle)}">
              <img src="${esc(v.avatar)}" alt="" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'" />
              <span class="plus">${ic(fol ? 'check' : 'plus')}</span>
            </div>
            <div class="whot">
              <span class="h" data-action="creator" data-handle="${esc(v.handle)}">${esc(v.name || v.handle)}${v.verified ? `<span class="vbadge">${ic('badge-check')}</span>` : ''}</span>
              <small>@${esc(v.handle)}${ctry ? ` · ${flag(ctry)} ${esc(countryName(ctry))}` : ''} · ${statDate(v.statsAt)}</small>
            </div>
          </div>
          <div class="cap" data-action="expand">${cap}</div>
          ${(v.caption || '').length > 70 ? '<button class="more-t" data-action="expand"></button>' : ''}
          <div class="acts">
            <button class="rbtn ${liked ? 'liked' : ''}" data-action="like" data-id="${v.id}" aria-label="Like"><span class="ic">${ic('heart')}</span><span class="n">${fmt(v.likes)}</span></button>
            <button class="rbtn" data-action="comments" data-id="${v.id}" aria-label="Comments"><span class="ic">${ic('message-circle')}</span><span>${fmt(v.comments)}</span></button>
            <button class="rbtn" data-action="share" data-id="${v.id}" aria-label="Share"><span class="ic">${ic('send')}</span><span>${v.shares ? fmt(v.shares) : ''}</span></button>
            <button class="rbtn flag" data-action="flag" data-id="${v.id}" aria-label="Report"><span class="ic">${ic('flag')}</span></button>
            <button class="rbtn save ${sv ? 'saved' : ''}" data-action="save" data-id="${v.id}" aria-label="Save"><span class="ic">${ic('bookmark')}</span><span class="lbl">${sv ? 'Saved' : 'Save'}</span></button>
          </div>
        </div>
      </div>
      <div class="progress"><i></i></div>
    </div>`;
  return el;
}

const platLogo = p => p === 'youtube'
  ? '<svg class="plat" viewBox="0 0 24 24"><path fill="#ff0033" d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .6 12 31 31 0 0 0 1 16.8a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1c.4-1.6.4-4.8.4-4.8s0-3.2-.4-4.8z"/><path fill="#fff" d="m9.7 15.1 5.8-3.1-5.8-3.1z"/></svg>'
  : '<svg class="plat" viewBox="0 0 24 24"><path fill="#25F4EE" d="M9.4 9.6v-1a7.6 7.6 0 0 0-1-.1 6.4 6.4 0 1 0 3.7 11.7 6.4 6.4 0 0 1-2.7-10.6z"/><path fill="#FE2C55" d="M9.6 20.8a2.9 2.9 0 0 0 2.9-2.8V3.2h2.7a5 5 0 0 1-.1-1h-3.7v14.8a2.9 2.9 0 0 1-4.3 2.5 2.9 2.9 0 0 0 2.5 1.3zM20.4 8V7a5 5 0 0 1-2.8-.8A5.1 5.1 0 0 0 20.4 8z"/><path fill="#fff" d="M17.6 6.2a5 5 0 0 1-1.3-3.4h-1a5.1 5.1 0 0 0 2.3 3.4zM8.4 13.5a2.9 2.9 0 0 0-1.3 5.5 2.9 2.9 0 0 1 2.3-4.6 2.9 2.9 0 0 1 .9.1V10.6a6.4 6.4 0 0 0-.9-.1h-.1v2.9a2.9 2.9 0 0 0-.9.1zM20.4 8v2.8a8.2 8.2 0 0 1-4.8-1.5v6.7a6.4 6.4 0 0 1-10 5.2 6.4 6.4 0 0 0 11-4.4V10.1a8.2 8.2 0 0 0 4.8 1.5V8.1a4.9 4.9 0 0 1-1-.1z"/></svg>';

function openStats(id) {
  const v = byId(id), plat = PLATFORM[v.platform];
  const apexComments = (S.comments[id] || []).length;
  const cell = (label, val, icn) => `<div class="stat-cell"><div class="stat-ic">${ic(icn)}</div><b>${val}</b><span>${label}</span></div>`;
  openSheet(`
    <div class="sheet-h"><span class="flex items-center gap-2">${platLogo(v.platform)} ${plat} stats</span><button data-action="close-sheet">${ic('x')}</button></div>
    ${isHot(v) ? `<div class="hot-banner">🔥 <b>${HOT_RANK.get(v.id) <= 10 ? '#' + HOT_RANK.get(v.id) + ' trending on APEX' : 'Trending on APEX'}</b><span>${v.er}% of viewers liked, commented or shared</span></div>` : ''}
    <div class="stat-grid">
      ${cell('Views', fmt(v.views), 'play')}
      ${cell('Likes', fmt(v.likes), 'heart')}
      ${cell('Comments', fmt(v.comments), 'message-circle')}
      ${cell('Shares', v.shares != null ? fmt(v.shares) : '—', 'send')}
      ${cell('Engagement', v.er + '%', 'trending-up')}
      ${cell('Followers', fmt(v.followers), 'users')}
    </div>
    <p class="text-[11px] text-zinc-500 mt-3 flex items-center gap-1">${ic('refresh-cw', '!w-3 !h-3')} ${v.live ? 'Fetched live from ' + plat : 'From ' + plat} on ${statDate(v.statsAt)} via Oriane. Counts on ${plat} keep changing.</p>
    <div class="mt-4 pt-4 border-t border-white/10">
      <div class="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">APEX community</div>
      <div class="grid grid-cols-3 gap-2 text-center">
        <div class="card p-3"><b>${S.liked.has(id) ? 1 : 0}</b><div class="text-[11px] text-zinc-400">Your like</div></div>
        <div class="card p-3"><b>${S.saved.has(id) ? 1 : 0}</b><div class="text-[11px] text-zinc-400">Saved</div></div>
        <div class="card p-3"><b>${apexComments}</b><div class="text-[11px] text-zinc-400">Comments</div></div>
      </div>
    </div>
    <a class="pill-btn white w-full justify-center h-11 mt-4" href="${sourceUrl(v)}" target="_blank" rel="noopener">${ic('external-link')} Open on ${plat}</a>`);
}

/* player control */
function embedSrc(v) {
  const m = S.muted ? 1 : 0;
  if (v.platform === 'instagram') return `https://www.instagram.com/reel/${v.vid}/embed/`;
  if (v.platform === 'youtube') return `https://www.youtube.com/embed/${v.vid}?autoplay=1&mute=${m}&playsinline=1&loop=1&playlist=${v.vid}&controls=0&rel=0&modestbranding=1&iv_load_policy=3&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
  return `https://www.tiktok.com/player/v1/${v.vid}?autoplay=1&loop=1&muted=${m}&controls=0&progress_bar=0&play_button=0&volume_control=0&fullscreen_button=0&timestamp=0&music_info=0&description=0&rel=0&native_context_menu=0&closed_caption=0`;
}
function post(card, cmd) {
  const f = $('iframe', card); if (!f || !f.contentWindow) return;
  const v = byId(card.dataset.id);
  if (v.platform === 'instagram') return;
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
  $$('.vcard.act').forEach(c => c.classList.remove('act'));
  activeCard = card; card.classList.add('act');
  const v = byId(card.dataset.id);
  if (v.hasComments) fetchComments(v.id);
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
    if (v.platform === 'instagram') playing(card);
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
  $$(`.rbtn[data-action="like"][data-id="${id}"]`).forEach(b => b.classList.toggle('liked', S.liked.has(id)));
  if (S.screen === 'profile') renderProfile();
}
function toggleSave(id) {
  S.saved.has(id) ? S.saved.delete(id) : S.saved.add(id); persist();
  $$(`.rbtn[data-action="save"][data-id="${id}"]`).forEach(b => { b.classList.toggle('saved', S.saved.has(id)); b.lastElementChild.textContent = S.saved.has(id) ? 'Saved' : 'Save'; });
  toast(S.saved.has(id) ? 'Saved. Find it in Profile → Saved' : 'Removed from saved');
  if (S.screen === 'profile') renderProfile();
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

const COMMENT_CACHE = {};
const PAGE = 5, MAX_COMMENTS = 10;
async function fetchComments(id) {
  if (COMMENT_CACHE[id]) return COMMENT_CACHE[id];
  const v = byId(id);
  if (!v.hasComments) return (COMMENT_CACHE[id] = []);
  try { COMMENT_CACHE[id] = (await fetch(`data/comments/${id}.json`).then(r => r.ok ? r.json() : [])).slice(0, MAX_COMMENTS); } catch { COMMENT_CACHE[id] = []; }
  return COMMENT_CACHE[id];
}
const skeleton = n => Array.from({ length: n }, () => '<div class="comment"><div class="ca sk"></div><div class="flex-1"><div class="sk h-3 w-24 rounded"></div><div class="sk h-3 w-4/5 rounded mt-2"></div></div></div>').join('');
const platComment = c => `<div class="comment"><div class="ca" style="background:${colorFor(c.h)}">${esc(initials(c.h.replace(/[._]/g, ' ')))}</div><div class="flex-1 min-w-0"><div class="cn">@${esc(c.h)}${c.at ? ` · ${statDate(c.at)}` : ''}</div><div class="ct">${esc(c.t)}</div>${c.r ? `<div class="text-[11px] text-zinc-500 mt-1">${fmt(c.r)} replies</div>` : ''}</div><div class="clike">${ic('heart')}<span>${fmt(c.l)}</span></div></div>`;
function openComments(id, tab) {
  const v = byId(id), plat = PLATFORM[v.platform];
  const apex = S.comments[id] || [];
  tab = tab || (v.hasComments ? 'platform' : 'apex');
  openSheet(`
    <div class="sheet-h"><span>${fmt(v.comments)} comments</span><button data-action="close-sheet">${ic('x')}</button></div>
    <div class="seg mb-2 w-full"><button class="flex-1 ${tab === 'platform' ? 'on' : ''}" data-ctab="platform" data-id="${id}">${platLogo(v.platform)} ${plat}</button><button class="flex-1 ${tab === 'apex' ? 'on' : ''}" data-ctab="apex" data-id="${id}">APEX · ${apex.length}</button></div>
    <div id="clist" class="flex-1 overflow-y-auto min-h-[200px]">${tab === 'platform' ? skeleton(5) : (apex.length ? apex.slice().reverse().map(commentHtml).join('') : `<div class="empty">${ic('message-circle')}No APEX comments yet. Start the conversation.</div>`)}</div>
    <form class="composer" id="cform"><input id="cinput" placeholder="${S.profile ? 'Comment as @' + esc(S.profile.handle) : 'Create a profile to comment'}" maxlength="200" autocomplete="off" /><button aria-label="Send">${ic('arrow-up')}</button></form>`,
    async body => {
      $('#cform', body).onsubmit = e => {
        e.preventDefault();
        const text = $('#cinput', body).value.trim(); if (!text) return;
        requireProfile(() => {
          (S.comments[id] = S.comments[id] || []).push({ n: S.profile.name, h: S.profile.handle, t: text, at: Date.now() }); persist();
          openComments(id, 'apex');
        });
      };
      if (tab !== 'platform') return;
      const list = await fetchComments(id);
      const box = $('#clist', body); if (!box) return;
      if (!list.length) { box.innerHTML = `<div class="empty">${ic('message-circle')}Top ${plat} comments load for trending videos.<br/><a class="underline text-white" href="${sourceUrl(v)}" target="_blank" rel="noopener">Read all ${fmt(v.comments)} on ${plat}</a></div>`; icons(); return; }
      let shown = 0;
      const more = () => {
        $('.sentinel', box)?.remove();
        box.insertAdjacentHTML('beforeend', list.slice(shown, shown + PAGE).map(platComment).join(''));
        shown += PAGE;
        if (shown < list.length) { box.insertAdjacentHTML('beforeend', `<div class="sentinel">${skeleton(2)}</div>`); io.observe($('.sentinel', box)); }
        else box.insertAdjacentHTML('beforeend', `<div class="more-on">${v.comments > list.length ? `<span>Showing top ${list.length} of ${fmt(v.comments)}</span>` : ''}<a class="pill-btn white" href="${sourceUrl(v)}" target="_blank" rel="noopener">${platLogo(v.platform)} View more on ${plat}</a></div>`);
        icons();
      };
      const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { io.disconnect(); setTimeout(more, 250); } }), { root: box });
      box.innerHTML = ''; more();
    });
}
const commentHtml = c => `<div class="comment"><div class="ca" style="background:${colorFor(c.h)}">${esc(initials(c.n))}</div><div class="flex-1"><div class="cn">${esc(c.n)} ${apxBadge()} · @${esc(c.h)}</div><div class="ct">${esc(c.t)}</div></div></div>`;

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
        ${priceHtml(part)}${tipLinks(part)}
        <div class="text-[11px] text-zinc-500 mt-2">Source: ${esc(part.source || 'Community')}</div>
        <div class="mt-3 pt-3 border-t border-white/5">${posterHtml(part)}</div>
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
    <div class="grid grid-cols-[1fr_110px] gap-3"><label class="field"><span>Your price (optional)</span><input name="price" type="number" min="0" step="any" inputmode="decimal" placeholder="e.g. 1200" /></label>
    <label class="field"><span>Currency</span><select name="cur">${CURS.map(c => `<option ${c === localCur() ? 'selected' : ''}>${c}</option>`).join('')}</select></label></div>
    <label class="field"><span>Tip (optional)</span><textarea name="tip" rows="2" placeholder="Fitment notes, torque specs, where you bought it"></textarea></label>
    ${v ? `<input type="hidden" name="vid" value="${v.id}" />` : ''}
    <button class="pill-btn red w-full justify-center h-11">${ic('plus')} Add for the community</button>
  </form>`;
function bindPartForm(body) {
  $('#pform', body).onsubmit = e => {
    e.preventDefault();
    const f = new FormData(e.target);
    requireProfile(() => {
      S.userParts.unshift({ id: 'u' + Date.now(), partNumber: f.get('pn').trim(), name: f.get('name').trim(), chassis: f.get('chassis'), chassisLabel: f.get('chassis'), source: 'Community submission', by: S.profile.handle, price: +f.get('price') > 0 ? { amount: +f.get('price'), currency: f.get('cur') } : null, insight: f.get('tip').trim(), helpful: 0, pending: true, shortId: f.get('vid') });
      if (S.screen === 'profile') renderProfile();
      persist(); closeSheet(); toast('Thanks! Sent for community verification');
      if (S.screen === 'parts') renderParts();
    });
  };
}

/* ---------- onboarding / profile ---------- */
const CARS = ['992 GT3 RS', '992 GT3', '992 Turbo S', '992 Carrera', '991 GT3', '991 Turbo', '997 GT3', '996 Turbo', '993 Carrera', '964 Carrera', '718 Cayman GT4', 'Taycan', 'Cayenne', 'Macan', 'Panamera', 'Dreaming of one'];
const COUNTRIES = ['AE','SA','QA','KW','BH','OM','US','CA','MX','GB','DE','FR','IT','ES','NL','CH','AT','BE','SE','NO','PL','PT','JP','KR','CN','HK','SG','MY','ID','TH','PH','IN','AU','NZ','BR','AR','ZA','EG','TR'];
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
        <label class="field"><span>Country</span><select name="cc">${COUNTRIES.map(c => `<option value="${c}" ${c === (p.cc || S.country) ? 'selected' : ''}>${flag(c)} ${esc(countryLong(c))}</option>`).join('')}</select></label>
      </div>
      <label class="field"><span>City</span><input name="city" maxlength="30" value="${esc(p.city || '')}" placeholder="e.g. Dubai" /></label>
            <div class="field-group"><span>Your Porsche content <small>(optional)</small></span>
        <label class="soc-in">${ic('music-2')}<input name="tiktok" maxlength="40" value="${esc(p.tiktok || '')}" placeholder="TikTok username" /></label>
        <label class="soc-in">${ic('instagram')}<input name="instagram" maxlength="40" value="${esc(p.instagram || '')}" placeholder="Instagram username" /></label>
        <label class="soc-in">${ic('youtube')}<input name="youtube" maxlength="40" value="${esc(p.youtube || '')}" placeholder="YouTube channel (@handle)" /></label>
      </div>
      <label class="field"><span>Bio</span><textarea name="bio" rows="2" maxlength="120" placeholder="Track days, air-cooled, PPF nerd…">${esc(p.bio || '')}</textarea></label>
      <button class="pill-btn red w-full justify-center h-11">${S.profile ? 'Save' : 'Create profile'}</button>
    </form>`, body => {
    $('#oform', body).onsubmit = e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      f.handle = f.handle.replace(/^@/, '');
      ['tiktok', 'instagram', 'youtube'].forEach(k => f[k] = (f[k] || '').trim().replace(/^.*\.com\/@?/, '').replace(/^@/, '').replace(/\/.*$/, ''));
      S.profile = { ...S.profile, ...f, joined: S.profile?.joined || Date.now() }; persist();
      const isNew = !p.handle;
      closeSheet(); updateTabAvatar(); toast(isNew ? 'Welcome to APEX, @' + f.handle : 'Profile saved');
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
  checkVoid(true);
  const root = $('#profile-root');
  const p = S.profile;
  const suggestions = topCreators().filter(c => !S.following.has(c.handle)).slice(0, 10);
  const savedL = [...S.saved].reverse().map(byId).filter(Boolean);
  const likedL = [...S.liked].reverse().map(byId).filter(Boolean);
  const followL = topCreators(true).filter(c => S.following.has(c.handle));
  const header = p ? `
    <div class="prof-banner"><div class="shield">${esc((p.car || '911').split(' ')[0])}</div>
      <div class="absolute right-3 flex gap-2" style="top:calc(10px + var(--safe-t))"><button class="icon-btn bg-black/40 backdrop-blur" data-action="share-profile" aria-label="Share profile">${ic('share-2')}</button><button class="icon-btn bg-black/40 backdrop-blur" data-action="onboard" aria-label="Settings">${ic('settings')}</button></div>
    </div>
    <div class="px-4">
      <div class="flex items-end justify-between">
        <div class="prof-av" style="background:${colorFor(p.handle)}">${esc(initials(p.name))}</div>
        <button class="pill-btn ghost mb-1" data-action="onboard">${ic('pencil')} Edit profile</button>
      </div>
      <h1 class="text-[22px] font-black mt-2 leading-tight flex items-center gap-1.5">${esc(p.name)} ${apxBadge('lg')}</h1>
      <div class="text-sm text-zinc-400">@${esc(p.handle)} · ${flag(p.cc || S.country)} ${esc(p.city || countryLong(p.cc || S.country))}</div>
      ${p.bio ? `<p class="text-sm mt-2 text-zinc-200">${esc(p.bio)}</p>` : ''}
      ${badgeRow(p)}
      ${socialRow(p)}
      ${idCard(p, myPoints())}
      ${passportBar()}
      ${p.owner === 'verified' ? '' : `<button class="verify-cta" data-action="verify-owner">${ic(p.owner === 'pending' ? 'hourglass' : 'shield-check')}<span><b>${p.owner === 'pending' ? 'Ownership review pending' : 'Verify your Porsche'}</b><small>${p.owner === 'pending' ? 'We’ll add the Owner badge once approved' : 'Get the Owner badge and +100 CREST'}</small></span>${ic('chevron-right')}</button>`}
      <div class="garage-car mt-3"><div class="w-10 h-10 rounded-xl bg-black/40 grid place-items-center text-[#c9a86a]">${ic('car-front')}</div><div><div class="text-[11px] text-zinc-400 font-semibold uppercase tracking-wider">My garage</div><div class="font-bold">${esc(p.car)}</div></div></div>
    </div>` : `
    <div class="prof-banner"><div class="shield">911</div></div>
    <div class="px-4">
      <div class="prof-av bg-zinc-800">${ic('user', '!w-10 !h-10')}</div>
      <h1 class="text-[22px] font-black mt-2">Guest</h1>
      <p class="text-sm text-zinc-400">Your saves and likes are kept on this phone.</p>
</div>`;
  const stat = (key, n, label) => `<button data-ptab="${key}" class="${profTab === key ? 'on' : ''}"><b>${n}</b><span>${label}</span></button>`;
  const grid = l => `<div class="video-grid !m-0">${l.map(v => gridCell(v, 'profile-' + profTab)).join('')}</div>`;
  const empty = (icn, title, sub, cta) => `<div class="empty">${ic(icn)}<b class="block text-white text-[15px] mb-1">${title}</b>${sub}${cta ? `<div class="mt-4">${cta}</div>` : ''}</div>`;
  if (!p && profTab === 'posts') profTab = 'saved';
  if (p && profTab === 'join') profTab = 'saved';
  let body;
  if (profTab === 'saved') body = savedL.length ? grid(savedL) : empty('bookmark', 'No saved videos yet', 'Tap the bookmark on any video to save it here.', `<button class="pill-btn red" data-goto="home">${ic('play')} Browse the feed</button>`);
  else if (profTab === 'liked') body = likedL.length ? grid(likedL) : empty('heart', 'No liked videos yet', 'Double-tap a video to like it.');
  else if (profTab === 'join') body = `<div class="join-tab">
      <div class="jt-head">${apxBadge('lg')}<div><b>Join APEX // ICONS</b><small>Free. Takes 20 seconds. Stays on this phone during the beta.</small></div></div>
      ${[['badge-check', 'APEX Member badge', 'Shown next to your name on parts, comments and profiles'], ['crown', 'Founding member number', 'Early accounts keep their number for good'], ['gem', '+50 CREST to start', 'Earn more by sharing videos, part tips and flagging off-topic clips'], ['shield-check', 'Owner verified badge', 'Verify your Porsche for a green badge and +100 CREST'], ['key-round', 'Creator OTP', 'Link TikTok or Instagram for up to 1.5x CREST']].map(([i, b, t]) => `<div class="jt-row">${ic(i)}<div><b>${b}</b><small>${t}</small></div></div>`).join('')}
      <button class="pill-btn red w-full justify-center h-12 mt-4" data-action="onboard">${ic('sparkles')} Create profile</button></div>`;
  else if (profTab === 'posts') { const mine = S.myVideos.filter(v => !gone(v.id)); body = mine.length ? grid(mine) : empty('link', 'Showcase your Porsche content', 'Paste a TikTok, Instagram or YouTube link. Oriane checks it’s Porsche, then it goes live. +20 CREST.', `<button class="pill-btn red" data-action="submit-url">${ic('link')} Add a video link</button>`); }
  else if (profTab === 'parts') { const mine = p ? S.userParts.filter(x => x.by === p.handle) : []; body = mine.length ? `<div class="p-4 space-y-2">${mine.map(miniPart).join('')}</div>` : empty('wrench', 'No parts posted yet', 'Share an OEM number and price so others can find it. +20 CREST each.', `<button class="pill-btn red" data-goto="parts">${ic('plus')} Post a part</button>`); }
  else body = followL.length ? `<div class="p-4 space-y-3">${followL.map(c => `<div class="flex items-center gap-3"><img src="${esc(c.avatar)}" referrerpolicy="no-referrer" class="w-12 h-12 rounded-full object-cover bg-zinc-800" /><div class="flex-1 min-w-0" data-action="creator" data-handle="${esc(c.handle)}"><div class="font-bold text-sm truncate">${esc(c.name)}</div><div class="text-xs text-zinc-500">@${esc(c.handle)} · ${fmt(c.followers)} followers</div></div><button class="chip on !py-1.5" data-action="follow-btn" data-handle="${esc(c.handle)}">Following</button></div>`).join('')}</div>`
    : empty('users', 'Not following anyone yet', 'Follow Porsche creators to fill your Following feed.');
  root.innerHTML = `<div class="page !p-0" id="profile-page">
    ${header}
    <div class="prof-stats4">
      ${stat('saved', savedL.length, 'Saved')}
      ${stat('liked', likedL.length, 'Liked')}
      ${stat('following', followL.length, 'Following')}
      <button data-goto="meets"><b>${S.rsvp.size}</b><span>Meets</span></button>
    </div>
    <div class="ptabs">
      <button data-ptab="saved" class="${profTab === 'saved' ? 'on' : ''}">${ic('bookmark')}<span>Saved</span></button>
      ${p ? `<button data-ptab="posts" class="${profTab === 'posts' ? 'on' : ''}">${ic('clapperboard')}<span>Posts</span></button>` : ''}
      <button data-ptab="liked" class="${profTab === 'liked' ? 'on' : ''}">${ic('heart')}<span>Liked</span></button>
      <button data-ptab="parts" class="${profTab === 'parts' ? 'on' : ''}">${ic('wrench')}<span>Parts</span></button>
      <button data-ptab="following" class="${profTab === 'following' ? 'on' : ''}">${ic('users')}<span>Following</span></button>
      ${p ? '' : `<button data-ptab="join" class="join-t ${profTab === 'join' ? 'on' : ''}">${ic('sparkles')}<span>Join</span></button>`}
    </div>
    <div class="min-h-[240px]">${body}</div>
    ${suggestions.length ? `<div class="px-4 pb-6 fade-top"><h2 class="section-title">Porsche creators to follow</h2><div class="creator-rail">${suggestions.map(creatorHtml).join('')}</div></div>` : ''}
  </div>`;
  icons();
  reveal($('#screen-profile'));
}

/* ---------- creators ---------- */
function topCreators(all) {
  const m = new Map();
  for (const v of VIDEOS) {
    const c = m.get(v.handle) || { handle: v.handle, name: v.name, avatar: v.avatar, followers: v.followers, views: 0, count: 0, gcc: false };
    c.views += v.views; c.count++; c.gcc = c.gcc || (v.countries || []).includes(S.country); m.set(v.handle, c);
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
    ${(() => { const ps = [...new Map(vids.map(matchPart).filter(Boolean).map(x => [x.id, x])).values()]; return ps.length ? `<h3 class="sub-h">${ic('wrench')} Parts in their videos</h3><div class="space-y-2">${ps.map(miniPart).join('')}</div>` : ''; })()}
    <h3 class="sub-h">${ic('play')} Videos</h3>
    <div class="video-grid !mx-0 rounded-xl overflow-hidden">${vids.map(v => gridCell(v, 'creator-' + handle)).join('')}</div>`);
}

/* ---------- discover ---------- */
const DCHIPS = [
  ['all', 'All', null], ['gt3', 'GT3 / RS', /gt3|gt2|\brs\b|weissach|manthey/i], ['classic', 'Air-cooled', /964|993|930|classic|air.?cooled|singer|vintage|1969|1973/i],
  ['installs', 'Installs', null], ['detail', 'Detailing & PPF', /detail|ppf|wrap|ceramic|clean|wash|paint/i], ['exhaust', 'Exhaust', /exhaust|valvetronic|akrapovic|muffler|sound|flames?|revs?/i],
  ['ev', 'Taycan & EV', /taycan|electric|\bev\b|cayenne electric/i], ['hot', '🔥 Trending', null], ['edit', 'Edits', /edit|cgi|blender|4k|cinematic/i],
];
let dChip = 'all', dQuery = '', dShown = 0, dList = [];
function discoverList() {
  const chip = DCHIPS.find(c => c[0] === dChip);
  let l = VIDEOS.filter(v => {
    const text = (v.title || '') + ' ' + v.caption + ' ' + v.hashtags.join(' ') + ' ' + v.handle + ' ' + v.name;
    if (dChip === 'installs' && !v.cats.includes('installs')) return false;
    if (dChip === 'hot' && !isHot(v)) return false;
    if (chip[2] && !chip[2].test(text)) return false;
    if (dQuery && !dQuery.toLowerCase().split(/\s+/).every(w => text.toLowerCase().includes(w.replace(/^[@#]/, '')))) return false;
    return true;
  });
  return l;
}
function renderDiscover(reset = true) {
  $('#discover-chips').innerHTML = DCHIPS.map(c => `<button class="chip ${c[0] === dChip ? 'on' : ''}" data-dchip="${c[0]}">${c[1]}</button>`).join('');
  const hot = [...HOT_RANK.entries()].sort((a, b) => a[1] - b[1]).slice(0, 10).map(([id]) => byId(id));
  $('#hot-rail').innerHTML = hot.map((v, i) => `<button class="hot-card" style="--d:${i * 60}ms" data-action="open-grid" data-id="${v.id}" data-ctx="hot"><img src="${esc(v.thumb)}" referrerpolicy="no-referrer" loading="lazy" onload="this.classList.add('ld')" /><span class="rank">${i + 1}</span><span class="hc-meta"><span class="hc-er">🔥 ${v.er}%</span><span class="hc-h">@${esc(v.handle)}</span><span class="hc-v">${platLogo(v.platform)} ${fmt(v.views)} views · ${fmt(v.likes)} likes</span></span></button>`).join('');
  renderModelRail();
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
const gridCell = (v, ctx) => `<button class="gcell" data-action="open-grid" data-id="${v.id}" data-ctx="${esc(ctx)}"><img src="${esc(v.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer" onload="this.classList.add('ld')" /><span class="pf">${ic(v.platform === 'youtube' ? 'youtube' : 'music-2')}</span><span class="v"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>${fmt(v.views)}</span>${isHot(v) ? '<span class="hot-dot">🔥</span>' : ''}</button>`;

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
let meetRegion = 'local';
function renderMeets() {
  const gccVids = VIDEOS.filter(v => (v.countries || []).some(c => ['AE','SA','QA','KW','BH','OM'].includes(c)));
  const faces = topCreators().filter(c => c.gcc).map(c => c.avatar);
  const reg = REGIONS.find(r => r.includes(S.country)) || [S.country];
  const near = EVENTS.filter(e => reg.includes(e.cc));
  const evs = meetRegion === 'all' || !near.length ? EVENTS : near;
  const note = meetRegion === 'local' && !near.length ? `<div class="card p-4 text-sm text-zinc-300 flex gap-3 items-center">${ic('globe-2', 'text-[#c9a86a] shrink-0')}<span>No meets listed in ${flag(S.country)} ${esc(countryLong(S.country))} yet. Showing all meets. Hosting one? Tell us and we’ll add it.</span></div>` : '';
  $('#meet-list').innerHTML = note + evs.map((e, i) => {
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
      ${priceHtml(p)}${tipLinks(p)}
      ${p.insight ? `<p class="text-[13px] text-zinc-300 mt-3 leading-relaxed">${esc(p.insight)}</p>` : ''}
      <div class="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-white/5">
        ${posterHtml(p)}
        <button class="pill-btn !h-8 ${helped ? 'white' : ''}" data-action="helpful" data-pid="${esc(p.id)}">${ic('thumbs-up')} ${(p.helpful || 0) + (helped ? 1 : 0)}</button>
      </div>
    </div>`;
  }).join('') : `<div class="empty">${ic('search-x')}No parts match. Add it for the community.</div>`;
  icons();
}

/* ---------- global events ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-action],[data-goto],[data-feed],[data-dchip],[data-pchassis],[data-ptab],[data-region],[data-ctab]');
  if (!t) return;
  if (t.dataset.goto) { if (S.custom && t.dataset.goto === 'home') exitCustom(); return go(t.dataset.goto); }
  if (t.dataset.feed) {
    if (t.dataset.feed === 'local' && S.feed === 'local') return openCountryPicker();
    S.feed = t.dataset.feed;
    $$('#feed-tabs button').forEach(b => b.classList.toggle('on', b === t));
    return loadFeed(listFor(S.feed));
  }
  if (t.dataset.dchip) { dChip = t.dataset.dchip; return renderDiscover(); }
  if (t.dataset.pchassis) { pChassis = t.dataset.pchassis; return renderParts(); }
  if (t.dataset.ptab) { profTab = t.dataset.ptab; return renderProfile(); }
  if (t.dataset.region) { meetRegion = t.dataset.region; return renderMeets(); }
  if (t.dataset.ctab) return openComments(t.dataset.id, t.dataset.ctab);
  const a = t.dataset.action, id = t.dataset.id;
  e.stopPropagation();
  switch (a) {
    case 'like': toggleLike(id); break;
    case 'save': toggleSave(id); break;
    case 'follow': case 'follow-btn': toggleFollow(t.dataset.handle); break;
    case 'comments': openComments(id); break;
    case 'stats': openStats(id); break;
    case 'set-country': S.country = t.dataset.cc; persist(); updateLocalTab(); closeSheet(); S.feed = 'local'; $$('#feed-tabs button').forEach(b => b.classList.toggle('on', b.dataset.feed === 'local')); if (S.custom) exitCustom(); else loadFeed(listFor('local')); if (S.screen !== 'home') go('home'); break;
    case 'share': openShare(id); break;
    case 'part': openPart(id); break;
    case 'creator': openCreator(t.dataset.handle); break;
    case 'expand': { const d = t.closest('.dock'); if (d) { const o = !d.classList.contains('open'); d.classList.toggle('open', o); $('.cap', d).classList.toggle('open', o); } else t.classList.toggle('open'); break; }
    case 'member': openMember(t.dataset.handle); break;
    case 'flag': openFlag(id); break;
    case 'open-model': openModels(t.dataset.model); break;
    case 'model-watch': { const m = modelOf(t.dataset.model); openFeedWith(modelVideos(m), null, m.name); } break;
    case 'model-join': toggleModel(t.dataset.model, t); break;
    case 'flag-go': submitFlag(id, t.dataset.reason); break;
    case 'conf': openConf(); break;
    case 'submit-url': requireProfile(openSubmit); break;
    case 'otp': openOtp(); break;
    case 'void-test': S.creator.lastActive = Date.now() - 31 * 864e5; persist(); checkVoid(); break;
    case 'tip': requireProfile(openTip); break;
    case 'watch-mine': closeSheet(); { const v = byId(id); go('home'); S.feed = 'foryou'; $$('#feed-tabs button').forEach(b => b.classList.toggle('on', b.dataset.feed === 'foryou')); if (S.custom) exitCustom(); loadFeed(listFor('foryou'), v.id); } break;
    case 'verify-owner': openVerify(); break;
    case 'dm': toast('Direct messages arrive with real accounts. Follow to stay connected'); break;
    case 'tag': dQuery = t.dataset.tag; $('#discover-search').value = dQuery; $('#discover-clear').classList.remove('hidden'); go('discover'); break;
    case 'meet': closeSheet(); go('meets'); setTimeout(() => $('#meet-' + t.dataset.ev)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60); break;
    case 'open-live': go('meets'); break;
    case 'meet-clips': openFeedWith(hotFirst(localList(S.country).list), null, flag(S.country) + ' Local clips'); break;
    case 'rsvp': requireProfile(() => { const ev = t.dataset.ev; S.rsvp.has(ev) ? S.rsvp.delete(ev) : S.rsvp.add(ev); persist(); renderMeets(); toast(S.rsvp.has(ev) ? 'You’re going. See you there' : 'RSVP removed'); }); break;
    case 'copy-part': navigator.clipboard?.writeText(t.dataset.pn); toast('Copied ' + t.dataset.pn); break;
    case 'goto-part': closeSheet(); pQuery = ''; pChassis = 'all'; $('#parts-search').value = ''; go('parts'); setTimeout(() => $('#part-' + CSS.escape(t.dataset.pn))?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60); break;
    case 'helpful': { const p = t.dataset.pid; S.helpful.has(p) ? S.helpful.delete(p) : S.helpful.add(p); persist(); renderParts(); break; }
    case 'open-grid': {
      closeSheet();
      const ctx = t.dataset.ctx;
      let list = ctx === 'hot' ? [...HOT_RANK.entries()].sort((a, b) => a[1] - b[1]).map(([i]) => byId(i)) : ctx === 'discover' ? dList : ctx.startsWith('creator-') ? VIDEOS.filter(v => v.handle === ctx.slice(8)) : ctx === 'profile-saved' ? [...S.saved].map(byId).filter(Boolean) : ctx === 'profile-liked' ? [...S.liked].map(byId).filter(Boolean) : [byId(id)];
      const title = ctx === 'hot' ? '🔥 Trending now' : ctx === 'discover' ? ($('#grid-title').textContent) : ctx.startsWith('creator-') ? '@' + ctx.slice(8) : ctx === 'profile-saved' ? 'Saved' : ctx === 'profile-liked' ? 'Liked' : 'Install video';
      openFeedWith(list, id, title); break;
    }
    case 'onboard': openOnboarding(); break;
    case 'share-profile': navigator.clipboard?.writeText(location.origin + '/#@' + S.profile.handle).catch(() => {}); toast('Profile link copied'); break;
    case 'close-sheet': closeSheet(); break;
    case 'reshuffle': loadFeed(S.custom ? seededShuffle(feedList) : listFor(S.feed)); break;
  }
});
$('#feed').addEventListener('click', e => { const tap = e.target.closest('.tap'); if (tap) onTap(tap.parentElement, e); });
$('#sheet-backdrop').onclick = closeSheet;
$('#sound-pill').onclick = () => setMuted(false);
$('#feed-back').onclick = () => { exitCustom(); };
$('#btn-url').onclick = () => requireProfile(openSubmit);
$('#btn-tip').onclick = () => requireProfile(openTip);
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
/* liquid-glass lens that slides under the active tab */
function moveLens(nav) {
  const lens = nav && nav.querySelector('.lens'), on = nav && nav.querySelector('button.on');
  if (!lens || !on || !nav.offsetWidth) return;
  lens.style.width = on.offsetWidth + 'px';
  lens.style.transform = `translateX(${on.offsetLeft}px)`;
  lens.classList.add('ready');
}
function watchLens(sel) {
  const nav = $(sel); if (!nav) return;
  new MutationObserver(() => requestAnimationFrame(() => moveLens(nav))).observe(nav, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true, characterData: true });
  addEventListener('resize', () => moveLens(nav));
  setTimeout(() => moveLens(nav), 60); document.fonts?.ready.then(() => moveLens(nav));
}
/* ---------- currency ---------- */
const CC_CUR = {AE:'AED',SA:'SAR',QA:'QAR',KW:'KWD',BH:'BHD',OM:'OMR',US:'USD',CA:'CAD',MX:'MXN',GB:'GBP',IE:'EUR',DE:'EUR',FR:'EUR',MC:'EUR',IT:'EUR',ES:'EUR',NL:'EUR',BE:'EUR',AT:'EUR',FI:'EUR',PT:'EUR',GR:'EUR',CH:'CHF',SE:'SEK',NO:'NOK',DK:'DKK',PL:'PLN',CZ:'CZK',JP:'JPY',KR:'KRW',CN:'CNY',HK:'HKD',SG:'SGD',MY:'MYR',ID:'IDR',TH:'THB',PH:'PHP',IN:'INR',AU:'AUD',NZ:'NZD',BR:'BRL',AR:'ARS',CO:'COP',CL:'CLP',PE:'PEN',ZA:'ZAR',EG:'EGP',TR:'TRY',NG:'NGN',PK:'PKR',IL:'ILS',RU:'RUB'};
const CURS = ['AED','SAR','QAR','KWD','BHD','OMR','USD','EUR','GBP','CHF','CAD','AUD','JPY','INR','CNY','SGD','MYR'];
let FX = { live: false, rates: {USD:1,AED:3.6725,SAR:3.75,QAR:3.64,KWD:.307,BHD:.376,OMR:.385,CAD:1.38,MXN:18.5,GBP:.79,EUR:.92,CHF:.88,SEK:10.5,NOK:10.8,DKK:6.9,PLN:4,CZK:23,JPY:150,KRW:1380,CNY:7.2,HKD:7.8,SGD:1.34,MYR:4.4,IDR:16000,THB:35,PHP:57,INR:84,AUD:1.52,NZD:1.68,BRL:5.5,ARS:1000,COP:4000,CLP:930,PEN:3.7,ZAR:18,EGP:49,TRY:34,NGN:1500,PKR:280,ILS:3.7,RUB:95} };
async function loadFx() {
  try {
    const c = JSON.parse(localStorage.getItem('apex_fx') || 'null');
    if (c && Date.now() - c.at < 12 * 36e5) { FX = { live: true, rates: c.rates }; return; }
    const r = await fetch('https://open.er-api.com/v6/latest/USD').then(r => r.json());
    if (r.result === 'success') { FX = { live: true, rates: r.rates }; localStorage.setItem('apex_fx', JSON.stringify({ at: Date.now(), rates: r.rates })); if (S.screen === 'parts') renderParts(); }
  } catch {}
}
const localCur = () => CC_CUR[S.country] || 'USD';
const money = (n, cur) => { try { return new Intl.NumberFormat('en', { style: 'currency', currency: cur, currencyDisplay: 'code', maximumFractionDigits: n < 100 ? 2 : 0 }).format(n).replace(/\u00a0/g, ' '); } catch { return cur + ' ' + Math.round(n); } };
function priceHtml(p) {
  if (!p.price) return '';
  const to = localCur(), from = p.price.currency, r = FX.rates;
  const val = from === to || !r[from] || !r[to] ? p.price.amount : p.price.amount / r[from] * r[to];
  const shown = r[from] && r[to] ? to : from;
  return `<div class="price"><div><small>Price in ${flag(S.country)} ${esc(shown)}</small><b>${money(val, shown)}</b></div>${shown !== from ? `<span>Listed ${money(p.price.amount, from)}<br/>${FX.live ? 'live rate' : 'approx. rate'}</span>` : '<span>Listed price</span>'}</div>`;
}

/* ---------- members & rewards ---------- */
const APX_SVG = '<svg viewBox="0 0 24 24"><defs><linearGradient id="apxg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff2d4a"/><stop offset="1" stop-color="#e2c27e"/></linearGradient></defs><path fill="url(#apxg)" d="M12 1.5l2.6 1.9 3.2-.2 1 3.1 2.6 1.9-1 3.1 1 3.1-2.6 1.9-1 3.1-3.2-.2L12 22.5l-2.6-1.9-3.2.2-1-3.1-2.6-1.9 1-3.1-1-3.1 2.6-1.9 1-3.1 3.2.2z"/><path d="M8 12.2l2.7 2.7 5.5-5.5" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const apxBadge = (sz = '') => `<span class="apx ${sz}" title="APEX Member">${APX_SVG}</span>`;
const TIERS = [[0, 'Rookie'], [50, 'Club'], [150, 'Pit Crew'], [400, 'Paddock'], [1000, 'Icon']];
function tierOf(pts) {
  let i = TIERS.length - 1; while (pts < TIERS[i][0]) i--;
  const nx = TIERS[i + 1];
  return { name: TIERS[i][1], next: nx && nx[1], need: nx ? nx[0] - pts : 0, pct: nx ? Math.round((pts - TIERS[i][0]) / (nx[0] - TIERS[i][0]) * 100) : 100 };
}
const memberNo = h => '#' + String([...h].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7) + 1).padStart(4, '0');
function myPoints() {
  const p = S.profile; if (!p) return 0;
  const nComments = Object.values(S.comments).flat().filter(c => c.h === p.handle).length;
  return 50 + S.userParts.filter(x => x.by === p.handle).length * 20 + S.helpful.size * 5 + nComments * 2 + S.rsvp.size * 10 + (p.bio && p.city ? 15 : 0) + (p.owner === 'verified' ? 100 : 0) + S.ledger.reduce((a, x) => a + x.amt, 0);
}
function memberFor(h) {
  if (S.profile && h === S.profile.handle) return { ...S.profile, pts: myPoints(), joined: S.profile.joined, me: true };
  return MEMBERS.find(m => m.handle === h);
}
function badgeRow(m) {
  const founding = !m.joined || new Date(m.joined) < new Date('2027-06-01');
  const b = [`<span class="bdg member">${apxBadge()} APEX Member</span>`];
  if (founding) b.push(`<span class="bdg founding">${ic('crown')} Founding ${memberNo(m.handle)}</span>`);
  if (m.me && S.creator && creatorStatus() !== 'void') b.push(`<span class="bdg creator">${ic('clapperboard')} ${esc(tierInfo().name)}</span>`);
  if (m.owner === 'verified') b.push(`<span class="bdg owner">${ic('shield-check')} Owner verified</span>`);
  return `<div class="bdg-row">${b.join('')}</div>`;
}
function idCard(m, pts) {
  const t = tierOf(pts), since = new Date(m.joined || Date.now());
  return `<div class="idcard">
    <div class="idc-top"><span class="idc-logo">GARAGE <i>//</i> PASSPORT</span><span class="idc-tier">${esc(t.name)}</span></div>
    <div class="idc-name">${esc(m.name)}</div>
    <div class="idc-meta"><span>${esc(memberNo(m.handle))}</span><span>Since ${since.toLocaleDateString('en', { month: 'short', year: 'numeric' })}</span><span>${esc(m.car || '')}</span></div>
    <div class="idc-bar"><i style="width:${t.pct}%"></i></div>
    <div class="idc-foot"><b>${pts} CREST</b><span>${t.next ? `${t.need} to ${esc(t.next)}` : 'Top tier'}</span></div>
  </div>`;
}
function posterHtml(p) {
  const m = p.by && memberFor(p.by);
  if (!m) return `<span class="text-[11px] text-zinc-500 truncate">${esc(p.source || 'Community')}</span>`;
  return `<button class="poster" data-action="member" data-handle="${esc(m.handle)}"><span class="pav" style="background:${colorFor(m.handle)}">${esc(initials(m.name))}</span><span class="pt"><b>${esc(m.name)} ${apxBadge()}</b><small>@${esc(m.handle)} · ${flag(m.cc)} ${esc(m.city || '')} · ${esc(tierOf(m.pts || 0).name)}</small></span></button>`;
}
const miniPart = p => `<button class="mini-part" data-action="goto-part" data-pn="${esc(p.partNumber)}"><span class="mp-i">${ic('wrench')}</span><span class="mp-t"><b>${esc(p.name)}</b><small class="mono">${esc(p.partNumber)} · ${esc(p.chassisLabel || p.chassis)}</small></span>${p.price ? `<span class="mp-p">${money(p.price.amount / FX.rates[p.price.currency] * FX.rates[localCur()], localCur())}</span>` : ''}</button>`;
function openMember(h) {
  const m = memberFor(h); if (!m) return;
  if (m.me) { closeSheet(); profTab = 'parts'; return go('profile'); }
  const parts = PARTS.concat(S.userParts).filter(p => p.by === h);
  const on = S.following.has(h);
  openSheet(`
    <div class="sheet-h"><span></span><button data-action="close-sheet">${ic('x')}</button></div>
    <div class="flex items-center gap-3 -mt-2">
      <div class="m-av" style="background:${colorFor(h)}">${esc(initials(m.name))}</div>
      <div class="min-w-0"><div class="font-bold text-lg flex items-center gap-1.5">${esc(m.name)} ${apxBadge('lg')}</div><div class="text-[13px] text-zinc-400">@${esc(h)} · ${flag(m.cc)} ${esc(m.city || countryLong(m.cc))}</div></div>
    </div>
    ${m.bio ? `<p class="text-[13px] text-zinc-300 mt-3">${esc(m.bio)}</p>` : ''}
    ${badgeRow(m)}
    ${idCard(m, m.pts || 0)}
    <div class="flex gap-2 mt-3">
      <button class="pill-btn ${on ? '' : 'red'} flex-1 justify-center h-11" data-action="follow-btn" data-handle="${esc(h)}">${on ? 'Following' : 'Follow'}</button>
      <button class="pill-btn flex-1 justify-center h-11" data-action="dm" data-handle="${esc(h)}">${ic('message-circle')} Message</button>
    </div>
    <h3 class="sub-h">${ic('wrench')} Parts posted · ${parts.length}</h3>
    <div class="space-y-2 pb-2">${parts.length ? parts.map(miniPart).join('') : '<div class="empty !py-6">No parts posted yet.</div>'}</div>`);
}
function openVerify() {
  openSheet(`
    <div class="sheet-h"><span>Verify your Porsche</span><button data-action="close-sheet">${ic('x')}</button></div>
    <p class="text-[13px] text-zinc-400 -mt-1 mb-3">Verified owners get the <b class="text-white">Owner verified</b> badge, +100 CREST and priority on meet RSVPs.</p>
    <ol class="v-steps"><li><b>Photo of your car</b> with a note showing <span class="mono">@${esc(S.profile.handle)}</span> and today’s date.</li><li><b>Registration card</b> with your personal details covered. Only the model and VIN prefix are checked.</li></ol>
    <form id="vform"><label class="v-up">${ic('camera')}<span>Add photos</span><input type="file" accept="image/*" multiple required /></label>
    <button class="pill-btn red w-full justify-center h-11 mt-3">${ic('send')} Submit for review</button></form>`, body => {
    $('#vform', body).onsubmit = e => { e.preventDefault(); S.profile.owner = 'pending'; persist(); closeSheet(); toast('Submitted. Review usually takes 24h'); renderProfile(); };
  });
}

/* ---------- Porsche models ---------- */
const MODELS = [
  { id: 'gt3', name: '911 GT3 & RS', era: 'Motorsport', tag: 'Track-bred, naturally aspirated, built in Weissach.', re: /gt3|gt2|weissach|manthey/i, hue: '#ff2d4a' },
  { id: 'turbo', name: '911 Turbo', era: 'Since 1975', tag: 'The everyday supercar that started with the 930.', re: /\bturbo\b|930/i, ex: /taycan|cayenne|macan|panamera/i, hue: '#ffb340' },
  { id: 'carrera', name: '911 Carrera & Targa', era: '992 · 991 · 997', tag: 'The core of the 911 family, coupe, cabrio and Targa.', re: /carrera(?!\s*gt)|targa|\b99[1-2]\b|\b997\b|\b996\b/i, hue: '#e9cf98' },
  { id: 'classic', name: 'Air-cooled Classics', era: '964 · 993 · 930 · F-model', tag: 'The air-cooled era owners still drive hard.', re: /964|993|930|air.?cooled|classic|vintage|backdate/i, hue: '#c9a86a' },
  { id: '718', name: '718 Cayman & Boxster', era: 'Mid-engine', tag: 'GT4, Spyder and RS: the mid-engine drivers\u2019 cars.', re: /718|cayman|boxster|spyder|gt4/i, hue: '#5ac8fa' },
  { id: 'taycan', name: 'Taycan', era: 'Electric', tag: 'Porsche\u2019s electric sports saloon and Cross Turismo.', re: /taycan/i, hue: '#30d158' },
  { id: 'hyper', name: '918 & Carrera GT', era: 'Hypercars', tag: 'The rare halo cars that draw a crowd anywhere.', re: /918|carrera\s*gt\b|\bcgt\b|959/i, hue: '#bf5af2' },
  { id: 'tuned', name: 'Singer · RWB · RUF', era: 'Reimagined', tag: 'Restomods, widebodies and the tuners who shape the culture.', re: /singer|rwb|rauh|\bruf\b|tuthill|gunther|widebody/i, hue: '#ff6b81' },
  { id: 'suv', name: 'Cayenne · Macan · Panamera', era: 'Four doors', tag: 'The Porsches that carry the family and still lap the track.', re: /cayenne|macan|panamera/i, hue: '#64d2ff' },
];
const modelOf = id => MODELS.find(m => m.id === id);
const vText = v => (v.title || '') + ' ' + (v.caption || '') + ' ' + (v.hashtags || []).join(' ');
const modelVideos = m => VIDEOS.filter(v => m.re.test(vText(v)) && !(m.ex && m.ex.test(vText(v)))).sort((a, b) => b.views - a.views);
function modelStats(m) {
  const vids = modelVideos(m), creators = new Map(), cc = {};
  vids.forEach(v => { if (!creators.has(v.handle)) creators.set(v.handle, v); (v.countries || []).forEach(c => cc[c] = (cc[c] || 0) + 1); });
  const tot = Object.values(cc).reduce((a, b) => a + b, 0) || 1;
  const owners = MEMBERS.filter(x => m.re.test(x.car || '')).length + (S.profile && m.re.test(S.profile.car || '') ? 1 : 0);
  return { vids, creators: [...creators.values()], views: vids.reduce((a, v) => a + (v.views || 0), 0),
    eng: vids.length ? vids.reduce((a, v) => a + (v.er || 0), 0) / vids.length : 0,
    countries: Object.entries(cc).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([c, n]) => [c, Math.round(n / tot * 100)]), owners };
}
function renderModelRail() {
  const el = $('#model-rail'); if (!el) return;
  el.innerHTML = MODELS.map((m, i) => { const st = modelStats(m), v = st.vids[0]; return `<button class="model-card" style="--hue:${m.hue};--d:${i * 50}ms" data-action="open-model" data-model="${m.id}">${v ? `<img src="${esc(v.thumb)}" referrerpolicy="no-referrer" loading="lazy" onload="this.classList.add('ld')" />` : ''}<span class="mc-b"><small>${esc(m.era)}</small><b>${esc(m.name)}</b><span>${st.vids.length} videos · ${st.creators.length} creators</span></span>${S.models.has(m.id) ? `<span class="mc-in">${ic('check')}</span>` : ''}</button>`; }).join('');
}
function openModels(id) {
  go('models');
  if (id) requestAnimationFrame(() => { const p = $(`#mp-${id}`); if (p) $('#models-scroll').scrollTo({ top: p.offsetTop, behavior: 'instant' }); });
}
function renderModels() {
  const box = $('#models-scroll');
  box.innerHTML = MODELS.map(m => {
    const st = modelStats(m), hero = st.vids[0], joined = S.models.has(m.id);
    return `<section class="mpanel" id="mp-${m.id}" style="--hue:${m.hue}">
      <div class="mp-bg">${hero ? `<img src="${esc(hero.thumb)}" referrerpolicy="no-referrer" />` : ''}</div>
      <div class="mp-word">${esc(m.name.split(/[ &·]/)[0])}</div>
      <div class="mp-body">
        <small class="mp-era">${esc(m.era)}</small>
        <h2>${esc(m.name)}</h2>
        <p>${esc(m.tag)}</p>
        <div class="mp-stats"><div><b>${st.vids.length}</b><small>videos</small></div><div><b>${st.creators.length}</b><small>creators</small></div><div><b>${fmt(st.views)}</b><small>views</small></div><div><b>${st.eng.toFixed(1)}%</b><small>engagement</small></div></div>
        ${st.countries.length ? `<div class="mp-aud"><small>Where its audience is</small>${st.countries.map(([c, p]) => `<div class="aud-row"><span>${flag(c)} ${esc(countryName(c))}</span><i><em style="width:${p}%"></em></i><b>${p}%</b></div>`).join('')}</div>` : ''}
        <div class="mp-people"><div class="faces">${st.creators.slice(0, 5).map(c => `<img src="${esc(c.avatar)}" referrerpolicy="no-referrer" />`).join('')}</div><span>${st.owners ? `<b>${st.owners}</b> owner${st.owners > 1 ? 's' : ''} on APEX · ` : ''}${fmt(st.creators.reduce((a, c) => a + (c.followers || 0), 0))} followers reached</span></div>
        <div class="mp-acts">
          <button class="pill-btn red h-11 px-5" data-action="model-watch" data-model="${m.id}" ${st.vids.length ? '' : 'disabled'}>${ic('play')} Watch</button>
          <button class="pill-btn h-11 px-5 ${joined ? 'white' : ''}" data-action="model-join" data-model="${m.id}">${ic(joined ? 'check' : 'plus')} ${joined ? 'In your circle' : 'Join circle'}</button>
        </div>
      </div>
    </section>`;
  }).join('');
  $('#models-dots').innerHTML = MODELS.map((m, i) => `<i data-i="${i}" style="--hue:${m.hue}"></i>`).join('');
  icons();
  const io = new IntersectionObserver(es => es.forEach(e => { e.target.classList.toggle('in', e.isIntersecting); if (e.isIntersecting) { const i = MODELS.findIndex(m => 'mp-' + m.id === e.target.id); $$('#models-dots i').forEach((d, j) => d.classList.toggle('on', j === i)); } }), { root: box, threshold: 0.55 });
  $$('.mpanel', box).forEach(p => io.observe(p));
}
function toggleModel(id, btn) {
  const m = modelOf(id), on = !S.models.has(id);
  on ? S.models.add(id) : S.models.delete(id); persist();
  if (btn) { btn.classList.toggle('white', on); btn.innerHTML = `${ic(on ? 'check' : 'plus')} ${on ? 'In your circle' : 'Join circle'}`; icons(); }
  toast(on ? `Joined the ${m.name} circle. More of it in For You` : `Left the ${m.name} circle`);
}

/* ---------- CREST, creator tiers ---------- */
function creatorStatus() {
  const c = S.creator; if (!c) return null;
  if (Date.now() - c.lastActive > 30 * 864e5) return 'void';
  return S.myVideos.some(v => !v.unverified && !gone(v.id)) ? 'star' : 'creator';
}
function tierInfo() {
  const s = creatorStatus();
  return s === 'star' ? { name: 'Creator Enthusiast ★', m: 1.5 } : s === 'creator' ? { name: 'Creator', m: 1.25 } : { name: 'Enthusiast', m: 1 };
}
function checkVoid(quiet) {
  if (creatorStatus() !== 'void') return;
  const c = S.creator; S.creator = null; persist();
  toast(`Creator badge voided: no post in 30 days. Verify @${c.handle} again to restore it`);
  if (S.screen === 'profile' && !quiet) renderProfile();
}
function award(amt, why) {
  if (!S.profile) return;
  const t = tierInfo(), got = Math.round(amt * t.m);
  S.ledger.push({ amt: got, why, at: Date.now() }); persist();
  setTimeout(() => toast(`+${got} CREST · ${why}${t.m > 1 ? ` (${t.m}x ${t.name})` : ''}`), 250);
}
function passportBar() {
  const t = tierInfo(), c = S.creator;
  return `<div class="pp-bar">
    <div class="pp-t"><small>CREST multiplier</small><b>${esc(t.name)} <span>${t.m}x</span></b>${c ? `<small>${PLATFORM[c.platform]} @${esc(c.handle)} · last post ${Math.max(0, Math.round((Date.now() - c.lastActive) / 864e5))}d ago</small>` : ''}</div>
    ${c ? `<button class="pp-btn ghost" data-action="void-test">${ic('timer-off')} Test 30-day void</button>` : `<button class="pp-btn" data-action="otp">${ic('key-round')} Creator OTP</button>`}
  </div>`;
}
const SOC = { tiktok: ['music-2', h => 'https://www.tiktok.com/@' + h], instagram: ['instagram', h => 'https://www.instagram.com/' + h], youtube: ['youtube', h => 'https://www.youtube.com/@' + h] };
function socialRow(p) {
  const l = Object.keys(SOC).filter(k => p[k]);
  return `<div class="soc-row">${l.map(k => `<a class="soc" target="_blank" rel="noopener" href="${esc(SOC[k][1](p[k]))}">${ic(SOC[k][0])}@${esc(p[k])}</a>`).join('')}<button class="soc add" data-action="submit-url">${ic('link')} Add video link</button>${l.length ? '' : `<button class="soc add" data-action="onboard">${ic('plus')} Link socials</button>`}</div>`;
}
function openOtp() {
  const p = S.profile;
  openSheet(`
    <div class="sheet-h"><span>Creator OTP</span><button data-action="close-sheet">${ic('x')}</button></div>
    <p class="text-[13px] text-zinc-400 -mt-1 mb-3">Prove you own a Porsche content account. Creators earn <b class="text-white">1.25x CREST</b>, and <b class="text-white">1.5x</b> as Creator Enthusiast ★ once one of your Porsche videos passes the Oriane check.</p>
    <form id="otp1">
      <div class="seg2">${['tiktok', 'instagram'].map((k, i) => `<label><input type="radio" name="pl" value="${k}" ${i === 0 ? 'checked' : ''} /><span>${ic(SOC[k][0])} ${PLATFORM[k]}</span></label>`).join('')}</div>
      <label class="field mt-3"><span>Your username</span><input name="h" required maxlength="40" value="${esc(p.tiktok || p.instagram || '')}" placeholder="e.g. gt3_dubai" /></label>
      <button class="pill-btn red w-full justify-center h-11">${ic('send')} DM me a code</button>
    </form>`, body => {
    $('#otp1', body).onsubmit = e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target)); const h = f.h.replace(/^@/, '').trim();
      e.target.outerHTML = `<form id="otp2">
        <div class="otp-note">${ic(SOC[f.pl][0])}<span>We sent a 6-digit code from <b>@apex.icons</b> to <b>@${esc(h)}</b>'s ${PLATFORM[f.pl]} DMs.<small>Demo code: <span class="mono">911404</span></small></span></div>
        <input class="otp-in" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••" required />
        <div class="otp-err hidden">That code doesn't match. Check your DMs and try again.</div>
        <button class="pill-btn red w-full justify-center h-11 mt-3">${ic('badge-check')} Verify</button></form>`;
      icons();
      const f2 = $('#otp2'); $('.otp-in', f2).focus();
      f2.onsubmit = ev => {
        ev.preventDefault();
        if (new FormData(f2).get('code').trim() !== '911404') { $('.otp-err', f2).classList.remove('hidden'); f2.classList.remove('shake'); void f2.offsetWidth; f2.classList.add('shake'); return; }
        S.creator = { platform: f.pl, handle: h, at: Date.now(), lastActive: Date.now() };
        if (!S.profile[f.pl]) S.profile[f.pl] = h;
        persist(); closeSheet(); toast(`Verified @${h} · ${tierInfo().name} ${tierInfo().m}x CREST`); renderProfile();
      };
    };
  });
}

/* ---------- Oriane sort confidence ---------- */
let confShown = 0, confAnim;
function confValue() {
  const base = (S.feed === 'foryou' && !S.custom) ? feedList : listFor('foryou');
  const w = base.filter(v => !gone(v.id)).slice(0, 40);
  return w.length ? w.reduce((a, v) => a + (v.oconf || 90), 0) / w.length : 100;
}
const confRing = () => `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.5" class="trk"/><circle cx="18" cy="18" r="15.5" class="val" pathLength="100" stroke-dasharray="${confShown.toFixed(1)} 100"/></svg><span><b class="conf-val">${confShown ? confShown.toFixed(1) : '--'}</b><small>sort</small></span>`;
function setConf() {
  const to = confValue(), from = confShown || to - 4, t0 = performance.now();
  cancelAnimationFrame(confAnim);
  if (confShown && to > confShown + 0.05) $$('.conf-chip').forEach(c => { c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); });
  const step = now => {
    const k = Math.min(1, (now - t0) / 1100), e = 1 - Math.pow(1 - k, 3);
    confShown = from + (to - from) * e;
    $$('.conf-chip').forEach(c => { $('.conf-val', c).textContent = confShown.toFixed(1); $('.val', c).setAttribute('stroke-dasharray', confShown.toFixed(1) + ' 100'); c.classList.toggle('low', confShown < 93); });
    if (k < 1) confAnim = requestAnimationFrame(step);
  };
  confAnim = requestAnimationFrame(step);
}
function openConf() {
  const w = feedList.filter(v => !gone(v.id)).slice(0, 40), unv = w.filter(v => v.unverified).length;
  openSheet(`
    <div class="sheet-h"><span>Oriane Sort Confidence</span><button data-action="close-sheet">${ic('x')}</button></div>
    <div class="conf-big"><b>${confValue().toFixed(1)}%</b><span>average Porsche frame match across your next 40 videos</span></div>
    <div class="conf-stats"><div><b>${w.length - unv}</b><small>Porsche verified</small></div><div><b class="${unv ? 'text-amber-400' : ''}">${unv}</b><small>Unverified</small></div><div><b>${S.removed.size}</b><small>Removed by community</small></div></div>
    <p class="text-[13px] text-zinc-400 mt-3">Oriane samples frames from every video and scores how sure it is that a Porsche is on screen. Clips under 80% are marked Unverified. Flag the ones that aren't Porsche: once most reviewers agree, the clip is removed for everyone and the score goes up. You earn +15 CREST for each clip removed.</p>
    <p class="text-[11px] text-zinc-500 mt-2">Prototype: frame scores and community votes are simulated.</p>`);
}

/* ---------- report / flag ---------- */
const hashN = s => [...String(s)].reduce((a, c) => (a * 33 + c.charCodeAt(0)) % 100003, 5381);
const REASONS = [['not-porsche', 'circle-slash', 'Not Porsche content'], ['spam', 'megaphone', 'Spam or promotion'], ['offensive', 'shield-alert', 'Offensive or unsafe'], ['misleading', 'circle-help', 'Wrong car, part or place']];
function openFlag(id) {
  const v = byId(id); if (!v) return;
  openSheet(`
    <div class="sheet-h"><span>Report this video</span><button data-action="close-sheet">${ic('x')}</button></div>
    <p class="text-[13px] text-zinc-400 -mt-1 mb-3">It disappears from your feed right away. If most reviewers agree, it's removed for everyone.</p>
    <div class="space-y-2">${REASONS.map(([k, icn, label]) => `<button class="reason" data-action="flag-go" data-id="${esc(id)}" data-reason="${k}">${ic(icn)}<span>${label}</span>${ic('chevron-right')}</button>`).join('')}</div>`);
}
function submitFlag(id, reason) {
  const v = byId(id); if (!v) return;
  const h = hashN(id);
  const reviewers = v.unverified ? 40 + h % 30 : 120 + h % 240;
  const prior = v.unverified ? Math.floor(reviewers / 2) : h % 4;
  const reports = prior + 1, majority = reports > reviewers / 2;
  const pct = Math.round(reports / reviewers * 100);
  if (majority) S.removed.add(id); else S.hidden.add(id);
  persist();
  openSheet(`
    <div class="sheet-h"><span>${majority ? 'Removed for everyone' : 'Hidden for you'}</span><button data-action="close-sheet">${ic('x')}</button></div>
    <div class="vote">
      <div class="vote-bar"><i style="width:${Math.min(100, pct)}%" class="${majority ? 'maj' : ''}"></i><span class="mid"></span></div>
      <div class="vote-l"><span><b>${reports}</b> of ${reviewers} reviewers flagged it</span><span>50% removes</span></div>
    </div>
    <p class="text-[13px] text-zinc-300 mt-3">${majority ? 'Your report made it a majority, so this clip is now deleted from APEX for everyone.' : 'Thanks. You won’t see this video again. It stays up for others unless more reviewers flag it.'}</p>
    <button class="pill-btn red w-full justify-center h-11 mt-4" data-action="close-sheet">Done</button>`);
  if (majority) award(15, 'Non-Porsche clip removed');
  removeCard(id);
}
function removeCard(id) {
  VIDEOS = VIDEOS.filter(v => v.id !== id); UNVER = UNVER.filter(v => v.id !== id);
  const card = $(`.vcard[data-id="${CSS.escape(id)}"]`);
  const idx = feedList.findIndex(v => v.id === id);
  if (idx >= 0) feedList.splice(idx, 1);
  if (!card) return setConf();
  if (activeCard === card) { stopActive(); activeCard = null; }
  card.classList.add('removing');
  setTimeout(() => {
    observer.unobserve(card); card.remove(); rendered = Math.max(0, rendered - 1);
    $$('#feed .vcard').forEach((c, i) => c.dataset.idx = i);
    const vc = visibleCard(); if (vc) { activeCard = null; activate(vc); }
    setConf();
  }, 450);
}

/* ---------- submit a video link ---------- */
function parseVideoUrl(u) {
  let m;
  try { u = new URL(u.trim()); } catch { return null; }
  const h = u.hostname.replace(/^www\.|^m\./, ''), path = u.pathname;
  if (/tiktok\.com$/.test(h) && (m = path.match(/@([^/]+)\/(?:video|photo)\/(\d+)/))) return { platform: 'tiktok', vid: m[2], handle: m[1], url: u.href };
  if (h === 'youtu.be') return { platform: 'youtube', vid: path.slice(1, 12), url: u.href };
  if (/youtube\.com$/.test(h)) { const id = u.searchParams.get('v') || (path.match(/\/(?:shorts|embed|live)\/([\w-]{11})/) || [])[1]; if (id) return { platform: 'youtube', vid: id, url: u.href }; }
  if (/instagram\.com$/.test(h) && (m = path.match(/\/(?:reel|reels|p|tv)\/([\w-]+)/))) return { platform: 'instagram', vid: m[1], url: u.href };
  return null;
}
const STRONG = /porsche|911|gt3|gt2|gt4|carrera|cayman|boxster|taycan|macan|cayenne|panamera|targa|918|964|993|996|997|991|992|718|singer|ruf|rwb|weissach|spyder|pdk/gi;
const WEAK = /\bcar|cars|supercar|exhaust|track|drift|launch|engine|garage|detailing|wrap|ppf|wheels/gi;
function porscheScore(text) {
  const n = (text.match(STRONG) || []).length, w = (text.match(WEAK) || []).length;
  return n ? Math.min(99, 84 + n * 4) : w ? 60 + Math.min(12, w * 4) : 38;
}
async function oembed(p) {
  try {
    if (p.platform === 'tiktok') return await fetch('https://www.tiktok.com/oembed?url=' + encodeURIComponent(p.url)).then(r => r.json());
    if (p.platform === 'youtube') return await fetch('https://noembed.com/embed?url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + p.vid)).then(r => r.json());
  } catch {}
  return {};
}
function openSubmit() {
  openSheet(`
    <div class="sheet-h"><span>Share a Porsche video</span><button data-action="close-sheet">${ic('x')}</button></div>
    <p class="text-[13px] text-zinc-400 -mt-1 mb-3">Paste a TikTok, Instagram or YouTube link. Oriane checks the frames for a Porsche, then it goes straight into For You. <b class="text-white">+20 CREST</b></p>
    <form id="uform">
      <label class="field"><span>Video link</span><input name="url" type="url" required inputmode="url" placeholder="https://www.tiktok.com/@you/video/…" /></label>
      <label class="field"><span>Caption (optional)</span><input name="cap" maxlength="150" placeholder="e.g. 992 GT3 RS sunrise run, Jebel Jais" /></label>
      <div class="u-err hidden"></div>
      <button class="pill-btn red w-full justify-center h-11">${ic('scan-eye')} Verify & publish</button>
    </form>
    <div id="usteps" class="hidden"></div>`, body => {
    const form = $('#uform', body);
    form.onsubmit = async e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(form)), err = $('.u-err', form);
      const p = parseVideoUrl(f.url);
      if (!p) { err.textContent = 'Use a full TikTok (/@user/video/…), Instagram (/reel/…) or YouTube link.'; return err.classList.remove('hidden'); }
      const dup = VIDEOS.concat(UNVER).find(v => v.vid === p.vid);
      if (dup) { err.innerHTML = `Already on APEX. <button class="underline" data-action="watch-mine" data-id="${dup.id}">Watch it</button>`; return err.classList.remove('hidden'); }
      form.classList.add('hidden');
      const st = $('#usteps', body); st.classList.remove('hidden');
      const steps = ['Fetching the post', 'Sampling 8 frames with Oriane', 'Detecting Porsche models', 'Checking for duplicates'];
      st.innerHTML = `<div class="u-steps">${steps.map((x, i) => `<div class="u-step" data-i="${i}"><span class="dot"></span>${x}</div>`).join('')}</div>`;
      const tick = i => { const el = $(`.u-step[data-i="${i}"]`, st); el.classList.add('on'); return new Promise(r => setTimeout(() => { el.classList.add('done'); r(); }, 650)); };
      const oeP = oembed(p);
      await tick(0); const oe = await oeP; await tick(1); await tick(2); await tick(3);
      const text = [oe.title, f.cap, oe.author_name, p.handle].filter(Boolean).join(' ');
      const conf = porscheScore(text);
      const me = S.profile;
      const v = {
        id: 'u' + Date.now(), platform: p.platform, vid: p.vid, url: p.url,
        handle: oe.author_unique_id || p.handle || me[p.platform] || me.handle, name: oe.author_name || me.name,
        title: '', caption: f.cap || oe.title || '', thumb: oe.thumbnail_url || '', avatar: '',
        views: 0, likes: 0, comments: 0, shares: 0, followers: 0, published: new Date().toISOString(), statsAt: new Date().toISOString(),
        duration: 0, hashtags: [], cats: [], countries: [me.cc || S.country], er: 0, oconf: conf, by: me.handle, unverified: conf < 80,
      };
      if (conf < 50) {
        st.insertAdjacentHTML('beforeend', `<div class="u-res bad">${ic('circle-slash')}<div><b>Not published · Oriane ${conf}%</b><small>We couldn't find a Porsche in this video. Add a caption naming the car if we missed it.</small></div></div><button class="pill-btn w-full justify-center h-11 mt-3" data-action="submit-url">Try another link</button>`);
        return icons();
      }
      S.myVideos.unshift(v); (v.unverified ? UNVER : VIDEOS).unshift(v);
      if (S.creator && creatorStatus() !== 'void') S.creator.lastActive = Date.now();
      persist();
      st.insertAdjacentHTML('beforeend', (v.unverified
        ? `<div class="u-res warn">${ic('scan-eye')}<div><b>Published as Unverified · Oriane ${conf}%</b><small>It's in the feed with an Unverified label. The community can flag it if it isn't Porsche.</small></div></div>`
        : `<div class="u-res ok">${ic('badge-check')}<div><b>Porsche verified · Oriane ${conf}%</b><small>Live at the top of For You.</small></div></div>`)
        + `<button class="pill-btn red w-full justify-center h-11 mt-3" data-action="watch-mine" data-id="${v.id}">${ic('play')} Watch in feed</button>`);
      icons();
      if (!v.unverified) award(20, 'Porsche video verified');
    };
  });
}

/* ---------- part tips ---------- */
const SUB = 'ApexIconsPorsche';
const domainOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const redditUrl = p => `https://www.reddit.com/r/${SUB}/submit?url=${encodeURIComponent(p.url)}&title=${encodeURIComponent(`[${p.partNumber}] ${p.name} (${p.chassisLabel || p.chassis})`)}`;
function tipLinks(p) {
  if (!p.url) return '';
  return `<div class="tip-links"><a href="${esc(p.url)}" target="_blank" rel="noopener">${ic('external-link')} ${esc(domainOf(p.url))}</a><a href="${esc(redditUrl(p))}" target="_blank" rel="noopener" class="rd">${ic('message-square-share')} r/${SUB}</a></div>`;
}
const CHASSIS = ['992', '991', '997', '996', '993', '964', '718', 'Taycan', 'Cayenne', 'Macan', 'Panamera'];
function openTip() {
  openSheet(`
    <div class="sheet-h"><span>Tip a part listing</span><button data-action="close-sheet">${ic('x')}</button></div>
    <p class="text-[13px] text-zinc-400 -mt-1 mb-3">Found a part online? Paste the listing, tag its OEM number and we'll share it to <b class="text-white">r/${SUB}</b>. <b class="text-white">+25 CREST</b> social impact.</p>
    <form id="tform">
      <label class="field"><span>Listing URL</span><input name="url" type="url" required inputmode="url" placeholder="https://www.pelicanparts.com/…" /></label>
      <label class="field"><span>OEM part #</span><input name="pn" required class="mono" minlength="6" maxlength="24" placeholder="e.g. 992.111.051.00" /></label>
      <label class="field"><span>Part name</span><input name="pname" required maxlength="80" placeholder="Filled from the link" /></label>
      <div class="grid grid-cols-3 gap-3">
        <label class="field"><span>Chassis</span><select name="chassis">${CHASSIS.map(c => `<option>${c}</option>`).join('')}</select></label>
        <label class="field"><span>Price</span><input name="price" type="number" min="0" step="any" inputmode="decimal" placeholder="Optional" /></label>
        <label class="field"><span>Currency</span><select name="cur">${CURS.map(c => `<option ${c === localCur() ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      </div>
      <button class="pill-btn red w-full justify-center h-11">${ic('link-2')} Tag & share</button>
    </form>`, body => {
    const form = $('#tform', body), F = n => form.elements[n];
    F('url').oninput = () => {
      try {
        const u = new URL(F('url').value);
        const segs = u.pathname.split('/').filter(x => x && !/^\d+$/.test(x) && x.length > 3);
        const pn = F('url').value.match(/\b(9\d{2}|7\d{2})[.\-]?\d{3}[.\-]?\d{3}[.\-]?[A-Z0-9]{2}\b/i);
        if (pn && !F('pn').value) F('pn').value = pn[0];
        const slug = decodeURIComponent(segs.pop() || '').replace(pn ? pn[0] : /$^/, '').replace(/\.(html?|php|aspx?)$/i, '').replace(/[-_+]+/g, ' ').trim();
        if (slug && !F('pname').dataset.touched) F('pname').value = slug.replace(/\b\w/g, c => c.toUpperCase()).slice(0, 80);

        const ch = CHASSIS.find(c => F('url').value.toLowerCase().includes(c.toLowerCase())); if (ch) F('chassis').value = ch;
      } catch {}
    };
    F('pname').oninput = () => F('pname').dataset.touched = 1;
    form.onsubmit = e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(form));
      const part = { id: 'u' + Date.now(), partNumber: f.pn.trim().toUpperCase(), name: f.pname.trim(), chassis: f.chassis, chassisLabel: f.chassis, source: domainOf(f.url), url: f.url, by: S.profile.handle,
        price: +f.price > 0 ? { amount: +f.price, currency: f.cur } : null, insight: '', helpful: 0, pending: true };
      S.userParts.unshift(part); persist();
      openSheet(`
        <div class="sheet-h"><span>Tip shared</span><button data-action="close-sheet">${ic('x')}</button></div>
        <div class="u-res ok">${ic('badge-check')}<div><b>${esc(part.partNumber)} tagged</b><small>${esc(part.name)} · from ${esc(part.source)}. It's in Part Market and linked to r/${SUB}.</small></div></div>
        <a class="pill-btn w-full justify-center h-11 mt-3" target="_blank" rel="noopener" href="${esc(redditUrl(part))}">${ic('message-square-share')} Post it on r/${SUB}</a>
        <button class="pill-btn red w-full justify-center h-11 mt-2" data-action="goto-part" data-pn="${esc(part.partNumber)}">${ic('wrench')} See it in Part Market</button>`);
      award(25, 'Part tip social impact');
      if (S.screen === 'parts') renderParts();
    };
  });
}

async function boot() {
  const [v, ev, mk] = await Promise.all(['data/videos.json', 'data/eventsData.json', 'data/marketData.json'].map(u => fetch(u).then(r => r.json())));
  const all = S.myVideos.concat(v).filter(x => !gone(x.id));
  VIDEOS = all.filter(x => !x.unverified); UNVER = all.filter(x => x.unverified); EVENTS = ev; PARTS = mk;
  checkVoid(true);
  MEMBERS = await fetch('data/members.json').then(r => r.json()).catch(() => []);
  loadFx();
  if (!S.country) { S.country = detectCountry(); persist(); }
  computeHot(); updateLocalTab();
  watchLens('#tabbar'); watchLens('#feed-tabs');
  observer = new IntersectionObserver(entries => {
    entries.forEach(en => { if (en.isIntersecting && en.intersectionRatio > 0.65) activate(en.target); });
  }, { root: $('#feed'), threshold: [0.65] });
  updateTabAvatar();
  loadFeed(listFor('foryou'));
  icons();
  const q = new URLSearchParams(location.search).get('screen');
  if (q) go(q);
  renderDesk();
}

/* ---------- desktop: Instagram-style rail, model stories, suggestions ---------- */
const DESK = matchMedia('(min-width:900px)');
function renderDesk() {
  if (!DESK.matches || !VIDEOS.length) return;
  const st = $('#desk-stories');
  if (!st.childElementCount) st.innerHTML = MODELS.map(m => { const v = modelVideos(m)[0]; return `<button class="ds-story" data-action="open-model" data-model="${m.id}" style="--hue:${m.hue}"><span class="ds-ring">${v ? `<img src="${esc(v.thumb)}" referrerpolicy="no-referrer" loading="lazy" alt="" />` : ''}</span><span class="ds-n">${esc(m.name.split(' ·')[0].replace(' & ', ' '))}</span></button>`; }).join('');
  const p = S.profile, da = $('#desk-avatar');
  if (p) { da.style.background = colorFor(p.handle); da.textContent = initials(p.name); }
  const me = p
    ? `<div class="ds-me"><span class="ds-av" style="background:${colorFor(p.handle)}">${esc(initials(p.name))}</span><div class="ds-t"><b>${esc(p.handle)} ${apxBadge()}</b><small>${esc(p.name)}${p.car ? ' · ' + esc(p.car) : ''}</small></div><button class="ds-link" data-goto="profile">Profile</button></div>`
    : `<div class="ds-me"><span class="ds-av guest">${ic('user')}</span><div class="ds-t"><b>Guest</b><small>Join to post and earn CREST</small></div><button class="ds-link" data-goto="profile">Join</button></div>`;
  const sug = topCreators().filter(c => !S.following.has(c.handle)).slice(0, 6);
  const circles = MODELS.filter(m => S.models.has(m.id));
  $('#desk-side').innerHTML = me +
    `<div class="ds-h"><span>Suggested for you</span><button data-goto="discover">See all</button></div>` +
    sug.map(c => `<div class="ds-row"><img src="${esc(c.avatar)}" referrerpolicy="no-referrer" loading="lazy" alt="" data-action="creator" data-handle="${esc(c.handle)}" /><div class="ds-t" data-action="creator" data-handle="${esc(c.handle)}"><b>${esc(c.handle)}</b><small>${fmt(c.followers)} followers · ${c.count} videos</small></div><button class="ds-link" data-action="follow-btn" data-handle="${esc(c.handle)}">Follow</button></div>`).join('') +
    (circles.length ? `<div class="ds-h"><span>Your Porsche circles</span></div><div class="ds-chips">${circles.map(m => `<button data-action="open-model" data-model="${m.id}" style="--hue:${m.hue}">${esc(m.name)}</button>`).join('')}</div>` : '') +
    `<div class="ds-foot">About · Meets · Parts · Creators · CREST rewards · Privacy · Terms<br>Prototype data from TikTok and YouTube via Oriane<br><br>© 2026 APEX // ICONS</div>`;
  icons();
}
function fitPhone() {
  const top = innerHeight >= 940 ? 118 : 24;
  document.body.style.setProperty('--s', Math.min(1, (innerHeight - top - 24) / 956).toFixed(4));
}
fitPhone(); addEventListener('resize', fitPhone);
$('#desk-url').onclick = () => $('#btn-url').click();
document.addEventListener('click', () => setTimeout(renderDesk, 0));
DESK.addEventListener?.('change', renderDesk);

boot();
})();
