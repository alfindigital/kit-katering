// Kerangka aplikasi: rute, spanduk status, mulai.
import { h, fill, button, link, pageHead, toast, clearSheet, download } from './ui.js';
import { app, hooks, buka, tema, aksi, tutupContoh, hariIni, MODE, TEMA } from './ctx.js';
import { namaBerkas } from './teks.js';
import { viewBeranda } from './view-beranda.js';
import { viewOven } from './view-oven.js';
import { viewRekap } from './view-rekap.js';
import { viewAntar } from './view-antar.js';
import { viewData } from './view-data.js';

const main = document.getElementById('main');
const banners = document.getElementById('banners');
const ROUTES = { '': viewBeranda, oven: viewOven, dapur: viewRekap, antar: viewAntar, data: viewData };

let currentHash = null;
let tertunda = false; // ada perubahan dari tab lain yang belum dimuat

function render() {
  const hash = location.hash;
  const name = hash.replace(/^#\/?/, '');
  const view = Object.hasOwn(ROUTES, name) ? ROUTES[name] : null;
  for (const a of document.querySelectorAll('[data-tab]')) {
    if (a.dataset.tab === name) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  const first = currentHash === null;
  const moved = currentHash !== hash;
  currentHash = hash;
  const y = window.scrollY;
  const focused = document.activeElement?.id;
  clearSheet();
  let content;
  try {
    if (app.store.rusakTotal && name !== 'data') content = [pageHead('Data rusak'), h('p', {}, 'Isi yang tersimpan tidak terbaca. Aplikasi tidak akan menimpanya. Unduh isi mentahnya dulu di menu Data.'), link('Buka menu Data', '#/data', 'btn--primary')];
    else content = view ? view() : [pageHead('Halaman tidak ada'), link('Ke beranda', '#/', 'btn--primary')];
  } catch (err) {
    console.warn(err);
    content = [pageHead('Halaman ini gagal ditampilkan'), h('p', {}, 'Datamu tidak diubah. Unduh cadangan di menu Data.'), link('Buka menu Data', '#/data', 'btn--primary')];
  }
  fill(main, content);
  renderBanners();
  window.scrollTo(0, moved ? 0 : y);
  if (moved && !first) main.focus({ preventScroll: true });
  else if (!moved && focused) document.getElementById(focused)?.focus({ preventScroll: true });
}

function muatBaru() {
  tertunda = false;
  buka();
  render();
}

function renderBanners() {
  const list = [];
  const banner = (text, cls, ...extra) => list.push(h('div', { class: 'banner ' + cls, role: cls.includes('bad') ? 'alert' : null }, h('span', {}, text), ...extra));
  if (app.contoh) {
    banner('DATA CONTOH, semuanya karangan. Data aslimu tidak tersentuh.', 'banner--contoh',
      button('Keluar dari contoh', () => aksi(() => { tutupContoh(); location.hash = '#/'; render(); toast('Contoh ditutup.'); }), 'btn--small'));
  }
  if (tertunda) banner('Data berubah di tab lain.', 'banner--bad', button('Muat data terbaru', () => { document.getElementById('dlg').close(); muatBaru(); }, 'btn--small'));
  const n = app.store.data.rusak.length;
  if (n) {
    banner(`${n} catatan rusak TIDAK ikut dihitung. Isinya tetap disimpan dan ikut masuk cadangan.`, 'banner--bad',
      button('Unduh isinya', () => download(namaBerkas('catatan-rusak', hariIni(), 'json'), JSON.stringify(app.store.data.rusak, null, 2), 'application/json'), 'btn--small'));
  }
  fill(banners, list);
}

const sedangNgetik = () => document.getElementById('dlg').open
  || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');

function dariTabLain(e) {
  if (e.key === TEMA) { tema.apply(); return; }
  if (e.key !== null && e.key !== MODE && !app.store.basi()) return;
  if (sedangNgetik()) { tertunda = true; renderBanners(); } else muatBaru();
}

function mulai() {
  tema.apply();
  document.getElementById('skip').addEventListener('click', (e) => { e.preventDefault(); main.focus(); });
  try {
    window.localStorage.getItem(MODE);
    buka();
  } catch (err) {
    console.warn(err);
    fill(main, pageHead('Penyimpanan diblokir'), h('p', {}, 'Browser ini tidak mengizinkan aplikasi menyimpan data, jadi belum ada yang bisa dicatat. Jangan pakai mode samaran atau blokir data situs. Lalu muat ulang.'));
    return;
  }
  hooks.render = render;
  window.addEventListener('hashchange', () => {
    const d = document.getElementById('dlg');
    if (d.open) d.close();
    if (app.store.basi()) muatBaru(); else render();
  });
  window.addEventListener('afterprint', clearSheet);
  window.addEventListener('storage', dariTabLain);
  render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => { /* mode offline itu bonus */ });
  }
}
mulai();
