const $ = id => document.getElementById(id);
const L = localStorage;
const K = {plan: 'plate_plan', favs: 'plate_favs', shop: 'plate_shop', cnt: 'plate_changes'};
const DAYS = [
  {k: 'mon', n: 'Mon', full: 'Monday', c: '#4da3ff'},
  {k: 'tue', n: 'Tue', full: 'Tuesday', c: '#34d399'},
  {k: 'wed', n: 'Wed', full: 'Wednesday', c: '#a78bfa'},
  {k: 'thu', n: 'Thu', full: 'Thursday', c: '#f472b6'},
  {k: 'fri', n: 'Fri', full: 'Friday', c: '#facc15'},
  {k: 'wknd', n: 'Weekend', full: 'Weekend', c: '#2dd4bf'}
];
const FIELDS = d => d === 'wknd' ? [['t', 'Weekend']] : [['b', 'Breakfast'], ['l', 'Lunch']];
const FNAME = {b: 'Breakfast', l: 'Lunch', t: 'Weekend'};
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const blankPlan = () => {
  const p = {};
  DAYS.forEach(d => { p[d.k] = {note: ''}; FIELDS(d.k).forEach(([f]) => p[d.k][f] = ''); });
  return p;
};
function load(key, fallback) {
  try { const v = JSON.parse(L.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; }
}
function normPlan(p) {
  const b = blankPlan();
  if (p && typeof p === 'object') DAYS.forEach(d => { if (p[d.k]) Object.keys(b[d.k]).forEach(f => b[d.k][f] = String(p[d.k][f] || '')); });
  return b;
}
let plan = normPlan(load(K.plan, null));
let favs = load(K.favs, []);
let shop = load(K.shop, []);
if (!Array.isArray(favs)) favs = [];
if (!Array.isArray(shop)) shop = [];

const savePlan = () => L.setItem(K.plan, JSON.stringify(plan));
const saveFavs = () => L.setItem(K.favs, JSON.stringify(favs));
const saveShop = () => L.setItem(K.shop, JSON.stringify(shop));

/* ---------- backup reminder ---------- */
function bump() { L.setItem(K.cnt, (+L.getItem(K.cnt) || 0) + 1); updateBanner(); }
function updateBanner() {
  const n = +L.getItem(K.cnt) || 0, b = $('banner');
  if (n >= 5) { b.style.display = 'block'; b.textContent = n + ' changes since your last backup. Time to export!'; }
  else b.style.display = 'none';
}

/* ---------- toast + undo ---------- */
let undoFn = null, toastTimer = null;
function toast(msg, fn) {
  $('tmsg').textContent = msg;
  undoFn = fn || null;
  $('tundo').style.display = fn ? 'block' : 'none';
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').classList.remove('on'); undoFn = null; }, 6000);
}
$('tundo').onclick = () => { if (undoFn) undoFn(); $('toast').classList.remove('on'); undoFn = null; };

/* ---------- today / tomorrow ---------- */
const KEYMAP = ['wknd', 'mon', 'tue', 'wed', 'thu', 'fri', 'wknd'];
const todayKey = () => KEYMAP[new Date().getDay()];
const tomorrowKey = () => KEYMAP[(new Date().getDay() + 1) % 7];

/* ---------- plan ---------- */
function renderPlan() {
  const tk = todayKey(), nk = tomorrowKey();
  $('plan').innerHTML = DAYS.map(d => {
    const isT = d.k === tk, isN = d.k === nk && nk !== tk;
    const badge = isT ? '<span class="bd today">Today</span>' : isN ? '<span class="bd prep">Prep tonight</span>' : '';
    const fields = FIELDS(d.k).map(([f, label]) =>
      `<div class="fr"><label>${label}</label><div class="fw">` +
      `<input data-d="${d.k}" data-f="${f}" value="${esc(plan[d.k][f])}" placeholder="…" autocomplete="off">` +
      `<button class="star" data-d="${d.k}" data-f="${f}" aria-label="Favorites">★</button></div></div>`).join('');
    return `<div class="day ${isT ? 'today' : ''}" style="--c:${d.c}"><div class="dh"><span class="dn">${d.n}</span>` +
      `<input class="note" data-d="${d.k}" data-f="note" value="${esc(plan[d.k].note)}" placeholder="Note (e.g. dec 3)" autocomplete="off">${badge}</div>${fields}</div>`;
  }).join('');
}
$('plan').addEventListener('input', e => {
  const t = e.target, d = t.dataset.d, f = t.dataset.f;
  if (!d || !f || t.tagName !== 'INPUT') return;
  plan[d][f] = t.value;
  savePlan();
});
$('plan').addEventListener('change', e => { if (e.target.dataset.d) bump(); });
$('plan').addEventListener('click', e => {
  const b = e.target.closest('.star');
  if (b) openPicker(b.dataset.d, b.dataset.f);
});

/* ---------- favorites picker ---------- */
function closePicker() { $('ov').classList.remove('on'); }
$('ov').onclick = e => { if (e.target === $('ov')) closePicker(); };

function openPicker(d, f) {
  const day = DAYS.find(x => x.k === d);
  const cur = plan[d][f].trim();
  const exists = favs.some(x => x.text.toLowerCase() === cur.toLowerCase());
  $('sheet').innerHTML = `<h3>${day.full} · ${FNAME[f]}</h3>` +
    (favs.length ? `<div id="chips">${favs.map(x => `<button class="chip" data-id="${x.id}">${esc(x.text)}</button>`).join('')}</div>`
      : '<p class="hint">No favorites yet. Add some in the Favorites tab, or save this field below.</p>') +
    (cur && !exists ? '<button class="wide" id="saveFav">★ Save this field as favorite</button>' : '') +
    '<button class="wide" id="closeSheet">Close</button>';
  $('ov').classList.add('on');
  $('closeSheet').onclick = closePicker;
  const sf = $('saveFav');
  if (sf) sf.onclick = () => {
    favs.unshift({id: uid(), text: cur});
    saveFavs(); bump(); closePicker(); toast('Saved to favorites');
  };
  const chips = $('chips');
  if (chips) chips.onclick = e => {
    const c = e.target.closest('.chip');
    if (!c) return;
    const fav = favs.find(x => x.id === c.dataset.id);
    if (!fav) return;
    const base = plan[d][f].trim().replace(/[,\s]+$/, '');
    plan[d][f] = base ? base + ', ' + fav.text : fav.text;
    savePlan(); bump();
    const inp = document.querySelector(`#plan input[data-d="${d}"][data-f="${f}"]`);
    if (inp) inp.value = plan[d][f];
    closePicker();
  };
}

$('clear').onclick = () => {
  const snap = JSON.stringify(plan);
  plan = blankPlan();
  savePlan(); bump(); renderPlan();
  toast('Week cleared', () => { plan = normPlan(JSON.parse(snap)); savePlan(); renderPlan(); });
};

/* ---------- favorites tab ---------- */
function renderFavs() {
  $('favList').innerHTML = favs.length
    ? favs.map(x => `<div class="fvr"><input data-id="${x.id}" value="${esc(x.text)}" autocomplete="off"><button class="x" data-id="${x.id}" aria-label="Delete">✕</button></div>`).join('')
    : '<p class="hint">No favorites yet.</p>';
}
function addFav() {
  const v = $('newFav').value.trim();
  if (!v) return;
  favs.unshift({id: uid(), text: v});
  $('newFav').value = '';
  saveFavs(); bump(); renderFavs();
}
$('addFav').onclick = addFav;
$('newFav').onkeydown = e => { if (e.key === 'Enter') addFav(); };
$('favList').addEventListener('input', e => {
  const f = favs.find(x => x.id === e.target.dataset.id);
  if (f && e.target.tagName === 'INPUT') { f.text = e.target.value; saveFavs(); }
});
$('favList').addEventListener('change', e => { if (e.target.tagName === 'INPUT') bump(); });
$('favList').addEventListener('click', e => {
  const b = e.target.closest('.x');
  if (!b) return;
  const old = favs.slice();
  favs = favs.filter(x => x.id !== b.dataset.id);
  saveFavs(); bump(); renderFavs();
  toast('Favorite deleted', () => { favs = old; saveFavs(); renderFavs(); });
});

/* ---------- shopping tab ---------- */
function renderShop() {
  $('shopList').innerHTML = shop.length
    ? shop.map(s => `<div class="sr ${s.done ? 'done' : ''}"><input type="checkbox" data-id="${s.id}" ${s.done ? 'checked' : ''}>` +
        `<input class="st" data-id="${s.id}" value="${esc(s.text)}" autocomplete="off"><button class="x" data-id="${s.id}" aria-label="Delete">✕</button></div>`).join('')
    : '<p class="hint">The list is empty.</p>';
}
function addShop() {
  const v = $('newShop').value.trim();
  if (!v) return;
  shop.push({id: uid(), text: v, done: false});
  $('newShop').value = '';
  saveShop(); bump(); renderShop();
}
$('addShop').onclick = addShop;
$('newShop').onkeydown = e => { if (e.key === 'Enter') addShop(); };
$('shopList').addEventListener('input', e => {
  if (!e.target.classList.contains('st')) return;
  const s = shop.find(x => x.id === e.target.dataset.id);
  if (s) { s.text = e.target.value; saveShop(); }
});
$('shopList').addEventListener('change', e => {
  const t = e.target;
  if (t.type === 'checkbox') {
    const s = shop.find(x => x.id === t.dataset.id);
    if (s) { s.done = t.checked; saveShop(); renderShop(); }
  } else bump();
});
$('shopList').addEventListener('click', e => {
  const b = e.target.closest('.x');
  if (!b) return;
  const old = shop.slice();
  shop = shop.filter(x => x.id !== b.dataset.id);
  saveShop(); bump(); renderShop();
  toast('Item removed', () => { shop = old; saveShop(); renderShop(); });
});
$('fromPlan').onclick = () => {
  const have = new Set(shop.map(s => s.text.trim().toLowerCase()));
  let n = 0;
  DAYS.forEach(d => FIELDS(d.k).forEach(([f]) => {
    const t = (plan[d.k][f] || '').trim();
    if (t && !have.has(t.toLowerCase())) { shop.push({id: uid(), text: t, done: false}); have.add(t.toLowerCase()); n++; }
  }));
  saveShop(); if (n) bump(); renderShop();
  toast(n ? n + ' meals added. Edit or delete what you already have.' : 'Nothing new to add');
};
$('rmDone').onclick = () => {
  if (!shop.some(s => s.done)) return;
  const old = shop.slice();
  shop = shop.filter(s => !s.done);
  saveShop(); bump(); renderShop();
  toast('Checked items removed', () => { shop = old; saveShop(); renderShop(); });
};

/* ---------- tabs ---------- */
document.querySelectorAll('.tab').forEach(b => b.onclick = () => {
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('.panel').forEach(p => p.classList.toggle('on', p.id === 'p-' + b.dataset.t));
  if (b.dataset.t === 'plan') renderPlan();
  if (b.dataset.t === 'favs') renderFavs();
  if (b.dataset.t === 'shop') renderShop();
});

/* ---------- export / import ---------- */
$('exp').onclick = async () => {
  const d = new Date();
  const ds = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const name = 'plate-' + ds + '.json';
  const file = new File([JSON.stringify({plan, favs, shop}, null, 2)], name, {type: 'application/json'});
  try {
    if (navigator.canShare && navigator.canShare({files: [file]})) {
      await navigator.share({files: [file], title: 'Gaben Plate backup'});
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = name;
      a.click();
    }
    L.setItem(K.cnt, 0);
    updateBanner();
  } catch (e) { /* cancelled */ }
};
$('imp').onclick = () => $('file').click();
$('file').onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (!data || typeof data !== 'object' || !data.plan) throw 0;
    if (!confirm('Replace everything with this backup?')) { e.target.value = ''; return; }
    plan = normPlan(data.plan);
    favs = Array.isArray(data.favs) ? data.favs.filter(x => x && x.text).map(x => ({id: String(x.id || uid()), text: String(x.text)})) : [];
    shop = Array.isArray(data.shop) ? data.shop.filter(x => x && x.text).map(x => ({id: String(x.id || uid()), text: String(x.text), done: !!x.done})) : [];
    savePlan(); saveFavs(); saveShop();
    L.setItem(K.cnt, 0);
    renderPlan(); updateBanner();
    alert('Backup restored.');
  } catch (err) { alert('Invalid file.'); }
  e.target.value = '';
};

/* ---------- start ---------- */
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
document.addEventListener('visibilitychange', () => { if (!document.hidden && $('p-plan').classList.contains('on') && !document.activeElement.matches('input')) renderPlan(); });
renderPlan();
updateBanner();
