import { h, button, link, actions } from './ui.js';
import { app, aksi, mulaiContoh, hooks } from './ctx.js';

const ALAT = [
  ['#/oven', 'Jadwal Oven', 'Jam berapa tiap kue harus masuk oven supaya siap saat diambil?', 'Susun panggangan mundur dari jam ambil, lengkap dengan tanda benturan oven dan loyang kurang.'],
  ['#/dapur', 'Rekap Dapur', 'Total masak berapa, belanja apa, dan kotak mana untuk divisi mana?', 'Total menu dan lauk, label kotak berkode, dan daftar belanja dibulatkan ke isi kemasan.'],
  ['#/antar', 'Zona Antar', 'Zona mana yang kelebihan pesanan, dan jam berapa berangkat?', 'Hitung perjalanan kurir per zona dan jam, tanpa mencatat nama atau alamat.'],
];

export function viewBeranda() {
  return [
    h('h1', {}, 'Hitungan dapur untuk katering dan kue prapesan'),
    h('p', { class: 'lead' }, 'Tiga alat. Data disimpan di browser HP ini, tanpa akun.'),
    app.contoh
      ? actions(link('Lihat contoh Jadwal Oven', '#/oven', 'btn--primary'))
      : actions(button('Coba contoh', () => aksi(() => { mulaiContoh(); hooks.render(); }), 'btn--primary')),
    h('ul', { class: 'alat' }, ALAT.map(([href, nama, tanya, isi]) => h('li', {}, h('a', { href, class: 'kartu' },
      h('h2', {}, nama), h('p', { class: 'tanya' }, tanya), h('p', { class: 'hint' }, isi))))),
  ];
}
