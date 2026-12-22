// Pembantu DOM. Semua teks masuk lewat textContent atau text node, tidak pernah lewat HTML.
import { utuh, linkWa, MUAT_WA } from './teks.js';

const isi = (c) => c.flat(9).filter((x) => x !== null && x !== undefined && x !== false && x !== '');
function pasang(el, attrs, children) {
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...isi(children));
  return el;
}
export const h = (tag, attrs, ...children) => pasang(document.createElement(tag), attrs, children);
export const svg = (tag, attrs, ...children) => pasang(document.createElementNS('http://www.w3.org/2000/svg', tag), attrs, children);
export const fill = (el, ...children) => el.replaceChildren(...isi(children));

export const tombolWa = (teks) => (teks.length > MUAT_WA ? hint('Terlalu panjang untuk tautan WhatsApp. Pakai Salin teks, lalu tempel di chat.')
  : h('a', { class: 'btn', href: linkWa(teks), target: '_blank', rel: 'noopener noreferrer' }, 'Kirim lewat WhatsApp'));
export const button = (label, onclick, cls = '', attrs = {}) => h('button', { type: 'button', class: 'btn ' + cls, onclick, ...attrs }, label);
export const link = (label, href, cls = '') => h('a', { href, class: 'btn ' + cls }, label);
export const hint = (...c) => h('p', { class: 'hint' }, ...c);
export const actions = (...c) => h('div', { class: 'actions' }, ...c);
export const pageHead = (title, ...extra) => h('div', { class: 'pagehead' }, h('h1', {}, title), ...extra);
export const section = (title, ...c) => h('section', { class: 'block' }, title ? h('h2', {}, title) : null, ...c);

// Lipatan yang tetap terbuka atau tertutup sesudah halaman digambar ulang.
const lipatan = new Map();
export function fold(id, title, bukaAwal, ...c) {
  const open = lipatan.has(id) ? lipatan.get(id) : bukaAwal;
  const el = h('details', { open, class: 'fold' }, h('summary', {}, title), h('div', { class: 'fold__isi' }, ...c));
  el.addEventListener('toggle', () => lipatan.set(id, el.open));
  return el;
}

let nomor = 0;
export function field(label, input, note) {
  input.id ||= `f${(nomor += 1)}`;
  if (note) input.setAttribute('aria-describedby', input.id + 'h');
  return h('div', { class: 'field' }, h('label', { for: input.id }, label), input, note ? h('p', { class: 'hint', id: input.id + 'h' }, note) : null);
}
export const textInput = (value = '', attrs = {}) => h('input', { type: 'text', autocomplete: 'off', value: value ?? '', ...attrs });
export const numInput = (value, attrs = {}) => textInput(value, { inputmode: 'numeric', maxlength: '12', ...attrs });
export const textArea = (value = '', attrs = {}) => h('textarea', { value, ...attrs });
export const select = (value, options, attrs = {}) => {
  const el = h('select', attrs, options.map(([v, label]) => h('option', { value: v }, label)));
  el.value = value;
  return el;
};
export function fileInput(label, accept, onfiles) {
  const input = h('input', {
    type: 'file', accept,
    onchange: () => { const files = [...input.files]; input.value = ''; if (files.length) onfiles(files); },
  });
  return field(label, input);
}

let toastTimer;
export function toast(message) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
}

export function alertDialog(title, ...content) {
  const dlg = document.getElementById('dlg');
  if (dlg.open) dlg.close();
  fill(dlg, h('h2', {}, title), h('div', { role: 'alert' }, content), actions(button('Mengerti', () => dlg.close(), 'btn--primary')));
  dlg.showModal();
}

// Dialog berisi form. onSubmit mengembalikan false atau melempar galat kalau dialog harus tetap terbuka.
export function formDialog(title, content, submit, onSubmit, cls = 'btn--primary') {
  const dlg = document.getElementById('dlg');
  if (dlg.open) dlg.close();
  const pesan = h('p', { class: 'field-msg', role: 'alert' });
  const form = guardForm(() => {
    pesan.textContent = '';
    try {
      if (onSubmit(form) !== false) dlg.close();
    } catch (err) {
      pesan.textContent = err.message;
      pesan.scrollIntoView({ block: 'nearest' });
    }
  }, h('h2', {}, title), content, pesan, actions(
    button('Batal', () => dlg.close()),
    h('button', { type: 'submit', class: 'btn ' + cls }, submit)));
  fill(dlg, form);
  dlg.showModal();
}

export function guardForm(onSubmit, ...children) {
  const form = h('form', { novalidate: true, onsubmit: (e) => { e.preventDefault(); onSubmit(form); } }, ...children);
  return form;
}

export function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export const table = (caption, head, rows) => h('div', { class: 'tablewrap', tabindex: '0', role: 'region', 'aria-label': caption },
  h('table', {}, h('caption', {}, caption), h('thead', {}, h('tr', {}, head.map((x) => h('th', { scope: 'col' }, x)))),
    h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c, i) => h(i === 0 ? 'th' : 'td', i === 0 ? { scope: 'row' } : {}, c)))))));

export async function salin(teks) {
  try {
    await navigator.clipboard.writeText(utuh(teks));
    toast('Teks disalin.');
  } catch {
    alertDialog('Salin manual', h('p', {}, 'Browser tidak mengizinkan salin otomatis. Tekan lama teks di bawah, lalu pilih salin.'), textArea(teks, { rows: '10', readonly: true, 'aria-label': 'Teks untuk disalin' }));
  }
}

// Lembar cetak: isi disiapkan di #cetak, hanya itu yang ikut tercetak.
export function printSheet(...children) {
  fill(document.getElementById('cetak'), ...children);
  window.print();
}
export const clearSheet = () => fill(document.getElementById('cetak'));
