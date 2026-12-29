// HukumApa: kerangka jendela. Bilah tab, panel kiri, belah layar, jendela baru, notifikasi, dan menu macOS.
// Tiap tab adalah bingkai (iframe) berisi baca.html; isinya diatur app.js dan dihubungi lewat window.HA.
{
  const $ = id => document.getElementById(id), T = window.__TAURI__, { invoke } = T.core;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const IKN = {
    gembok: '<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>', tambah: '<path d="M12 5v14M5 12h14"/>', lonceng: '<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15zM10 21h4"/>', lain: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="2.600"/>',
    lipat: '<path d="M4 5.500h16v13H4zM9.500 5.500v13"/>', jam: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>', bintang: '<path d="m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900-4.300-4.100 5.900-.8z"/>',
    pustaka: '<path d="M4 4v16M8.500 4v16M12.500 4.500 18 20M4 20h4.500"/>', dokumen: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>', mk: '<path d="M3 9.500 12 4l9 5.500zM5.500 10v7M10 10v7M14 10v7M18.500 10v7M3 20h18"/>',
    palu: '<path d="m14 4 6 6M11 7l6 6M12.500 5.500l-4 4 6 6 4-4M11.500 12.500 4 20M13 21h8"/>', lokasi: '<path d="M12 21c-4.500-4.500-7-8-7-11a7 7 0 0 1 14 0c0 3-2.500 6.500-7 11z"/><circle cx="12" cy="10" r="2.500"/>',
    forum: '<path d="M4 4h11v8H9l-4 3v-3H4zM18 9h2v8h-1v3l-4-3h-5v-2"/>', opini: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.6.5 1 1.200 1 2.100h5c0-.9.4-1.600 1-2.100A6 6 0 0 0 12 3z"/>', semat: '<path d="M9 4h6l-1 6 3 3v2H7v-2l3-3-1-6zM12 15v5"/>',
    unduh: '<path d="M12 4v11M7 10.500l5 5 5-5M5 20h14"/>', atur: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', orang: '<circle cx="12" cy="8" r="4"/><path d="M4.500 20c1-4 4-6 7.500-6s6.500 2 7.500 6"/>',
    banding: '<path d="M12 5v14M4 5h16v14H4z"/>', tukar: '<path d="M4 9h15l-4-4M20 15H5l4 4"/>', silang: '<path d="M6 6l12 12M18 6 6 18"/>', jendela: '<path d="M3.500 8.500h12v11h-12zM8 8.500v-4h12.500v11h-5"/>', catat: '<path d="M4 20l1-4.500L16 4.500l3.500 3.500-11 11z"/>', cetak: '<path d="M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z"/>', tanya: '<circle cx="12" cy="12" r="8.500"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.300-1 .8-1 1.700M12 16.500h.01"/>'
  };
  const ikn = (k, z = 18) => '<svg class="ik" width="' + z + '" height="' + z + '" viewBox="0 0 24 24" aria-hidden="true">' + IKN[k] + '</svg>';
  document.querySelectorAll('[data-ikon]').forEach(el => el.insertAdjacentHTML('afterbegin', ikn(el.dataset.ikon, +el.dataset.z || 18)));
  const simpan = { ambil(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, isi(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* penyimpanan tidak tersedia */ } } };
  const json = (k, d) => { try { return JSON.parse(simpan.ambil(k)) || d; } catch (e) { return d; } };
  if (/Mac/.test(navigator.platform)) document.documentElement.classList.add('mac');
  const jendelaIni = T.window.getCurrentWindow(), jendelaUtama = jendelaIni.label === 'main';

  /* ---------- Tema, ukuran huruf, kontras ---------- */
  const UKURAN = [90, 100, 115, 130, 150, 175], NAMA_UK = ['Kecil', 'Biasa', 'Agak besar', 'Besar', 'Lebih besar', 'Paling besar'];
  let ukuran = 0;
  function pasangTampil() {
    const d = document.documentElement, kini = { tema: simpan.ambil('hukumapa-tema') === 'gelap' ? 'gelap' : '', kontras: simpan.ambil('hukumapa-kontras') === 'tinggi' ? 'tinggi' : '' };
    if (kini.tema) d.dataset.theme = kini.tema; else delete d.dataset.theme;
    if (kini.kontras) d.dataset.kontras = kini.kontras; else delete d.dataset.kontras;
    if (simpan.ambil('hukumapa-warna') === 'mati') d.dataset.warna = 'mati'; else delete d.dataset.warna;
    const n = UKURAN.includes(+simpan.ambil('hukumapa-ukuran')) ? +simpan.ambil('hukumapa-ukuran') : 100;
    if (n !== ukuran) { ukuran = n; d.style.setProperty('--z', n / 100); invoke('perbesar', { faktor: n / 100 }).catch(() => {}); }
    $('ukNama').textContent = NAMA_UK[UKURAN.indexOf(n)] + ' (' + n + '%)';
    document.querySelectorAll('[data-atur]').forEach(b => { const [k, v] = b.dataset.atur.split(':'); if (k in kini) b.setAttribute('aria-pressed', String(kini[k] === v)); });
  }
  function ubahTampil(k, v) {
    if (k === 'ukuran') { const i = UKURAN.indexOf(ukuran); v = v === '0' ? 100 : UKURAN[Math.max(0, Math.min(UKURAN.length - 1, i + +v))]; }
    simpan.isi('hukumapa-' + k, String(v)); K.tampil(null);
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-atur]'); if (b) ubahTampil(...b.dataset.atur.split(':')); });

  /* ---------- Tab ---------- */
  // Tab: {id, alamat (sesudah #), judul, f: iframe atau null, info, dipakai}. Tab 0 adalah halaman depan dan tidak ada di bilah tab.
  const TAB = [{ id: 0, alamat: 'awal', judul: 'HukumApa', f: null, info: {}, dipakai: 0 }];
  let nomor = 1, sisi = [], fokus = 0, depan = true, rasio = 50;   // sisi: satu atau dua id tab yang sedang tampil
  const tab = id => TAB.find(t => t.id === id), dariBingkai = w => TAB.find(t => t.f && t.f.contentWindow === w);
  const aktif = () => tab(depan || !sisi.length ? 0 : sisi[fokus]), HA = t => t && t.f && t.siap ? t.f.contentWindow.HA : null;
  const terlihat = () => (depan || !sisi.length ? [0] : sisi).map(tab);
  const pokok = a => { const [x, y] = a.split('/'); return x === 'rincian' || x === 'banding' || x === 'pdf' ? x + '/' + y : x; };
  // Halaman yang dibuka dari panel kiri tampil di tab HukumApa (tab 0), bukan di tab sendiri.
  const HAL_MENU = ['awal', 'terakhir', 'favorit', 'beranda', 'peraturan', 'putusan-mk', 'putusan-pengadilan', 'perda', 'forum', 'opini', 'paket', 'direktori', 'kontribusi', 'setelan', 'catatan', 'rincian', 'akun'];
  const diDepan = a => HAL_MENU.includes(a.split('/')[0]);
  function buatTab(alamat, judul) {
    const t = { id: nomor++, alamat, judul: judul || (alamat === 'baru' ? 'Tab baru' : 'Memuat…'), f: null, info: {}, dipakai: 0 };
    const i = TAB.findIndex(x => x.id === (depan ? -1 : sisi[fokus])); TAB.splice(i < 0 ? TAB.length : i + 1, 0, t);
    return t;
  }
  function pasangBingkai(t) {
    if (t.f) return;
    const f = document.createElement('iframe');
    f.src = 'baca.html' + (t.id ? '' : '?utama=1') + '#' + encodeURI(t.alamat); f.title = t.judul; f.setAttribute('aria-hidden', 'true');
    t.f = f; t.siap = false; $('isi').append(f);
  }
  // Paling banyak sepuluh bingkai hidup; yang paling lama tidak dilihat dilepas dan dimuat lagi di pasal terakhirnya saat dibuka.
  function hematkan() {
    const xs = TAB.filter(t => t.id && t.f && t.siap && !terlihat().includes(t)).sort((a, b) => a.dipakai - b.dipakai);
    while (xs.length > 9) { const t = xs.shift(); t.f.remove(); t.f = null; t.siap = false; }
  }
  function tampilkan() {
    const xs = terlihat(), dua = xs.length === 2;
    for (const t of xs) { pasangBingkai(t); t.dipakai = Date.now(); }
    for (const t of TAB) if (t.f) {
      const i = xs.indexOf(t);
      t.f.classList.toggle('on', i >= 0); if (i >= 0) t.f.removeAttribute('aria-hidden'); else t.f.setAttribute('aria-hidden', 'true');
      if (i >= 0) { t.f.style.left = i ? 'calc(' + rasio + '% + 4px)' : '0'; t.f.style.width = !dua ? '100%' : i ? 'calc(' + (100 - rasio) + '% - 4px)' : 'calc(' + rasio + '% - 4px)'; }
      t.f.classList.toggle('dua', dua && i >= 0); t.f.classList.toggle('fokus', dua && i === fokus);
    }
    $('bagi').hidden = !dua; $('bagi').style.left = 'calc(' + rasio + '% - 4px)';
    kirimSusunan(); renderTab(); renderKiri(); hematkan(); simpanTab(); samakanMenu();
  }
  function kirimSusunan() {
    const dua = terlihat().length === 2;
    for (const t of TAB) { const h = HA(t); if (h) h.susunan({ belah: dua && terlihat().includes(t) }); }
  }
  function renderTab() {
    const xs = terlihat().map(t => t.id);
    $('tabs').innerHTML = TAB.filter(t => t.id).map(t => { const on = xs.includes(t.id); return '<div class="tab' + (on ? ' on' : '') + '" role="tab" tabindex="0" data-id="' + t.id + '" aria-selected="' + on + '" title="' + esc(t.judul) + '"><span>' + esc(t.judul) + '</span><button type="button" class="tx" tabindex="-1" aria-label="Tutup ' + esc(t.judul) + '">' + ikn('silang', 13) + '</button></div>'; }).join('');
    const a = $('tabs').querySelector('.on'); if (a) a.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    $('merek').classList.toggle('on', xs[0] === 0); $('merek').setAttribute('aria-current', xs[0] === 0 ? 'page' : 'false');
    const h = aktif(); jendelaIni.setTitle(h.id ? h.judul + ' - HukumApa' : 'HukumApa').catch(() => {});
  }
  function simpanTab() {
    if (jendelaUtama) simpan.isi('hukumapa-tab', JSON.stringify({ tab: TAB.filter(t => t.id && t.alamat !== 'baru').map(t => [t.alamat, t.judul]) }));
  }
  function pilih(id, sebelah) {
    if (!id) { depan = true; tampilkan(); return; }
    const di = sisi.indexOf(id);
    if (di >= 0) fokus = di; else if (!sisi.length) { sisi = [id]; fokus = 0; } else sisi[sebelah ?? fokus] = id;
    depan = false; tampilkan();
  }
  function tutupTab(id) {
    const i = TAB.findIndex(t => t.id === id), t = TAB[i]; if (!t || !id) return;
    if (t.f) t.f.remove();
    TAB.splice(i, 1);
    const di = sisi.indexOf(id);
    if (di >= 0) {
      if (sisi.length === 2) { sisi.splice(di, 1); fokus = 0; }
      else { const lain = TAB[i] || TAB[i - 1]; sisi = lain && lain.id ? [lain.id] : []; if (!sisi.length) depan = true; }
    }
    tampilkan();
  }
  function belah(id, letak = 1) {
    const kini = depan ? null : sisi[fokus];
    let lain = id, baru = id != null;
    if (lain == null) { const xs = TAB.filter(t => t.id && t.id !== kini).sort((a, b) => b.dipakai - a.dipakai)[0]; if (xs && xs.dipakai && kini != null) lain = xs.id; else { lain = buatTab('baru').id; baru = true; } }
    let sama = kini; if (sama == null || sama === lain) { const x = TAB.filter(t => t.id && t.id !== lain).sort((a, b) => b.dipakai - a.dipakai)[0]; sama = sisi.find(s => s !== lain) || (x ? x.id : buatTab('baru').id); }
    sisi = letak ? [sama, lain] : [lain, sama]; fokus = letak === +baru ? 1 : 0; depan = false; tampilkan();
  }
  function satukan(buang) {
    if (sisi.length < 2) return;
    sisi = [sisi[buang === undefined ? fokus : 1 - buang]]; fokus = 0; tampilkan();
  }
  function keJendela(id) { const t = tab(id); if (!t || !id) return; invoke('jendela_baru', { alamat: t.alamat }).then(() => tutupTab(id)).catch(e => K.pesan(String(e), true)); }

  /* ---------- Yang dipakai isi tab ---------- */
  let sibuk = false, pesanT;
  const K = window.KERANGKA = {
    jendelaUtama,
    siap(w) { const t = dariBingkai(w); if (!t) return; t.siap = true; if (t.nanti) { HA(t).buka(t.nanti); t.nanti = ''; } kirimSusunan(); renderKiri(); },
    kabar(w, info) {
      const t = dariBingkai(w); if (!t) return;
      const ganti = t.judul !== info.judul, pindah = !t.info || t.info.slug !== info.slug || t.info.halaman !== info.halaman;
      t.info = info; t.alamat = info.alamat; t.judul = info.judul; t.siap = true; t.f.title = info.judul;
      if (ganti || pindah) renderTab();
      if (pindah && t === aktif()) renderKiri();
      clearTimeout(K.tS); K.tS = setTimeout(simpanTab, 500);
    },
    buka(alamat, { baru } = {}) {
      if (diDepan(alamat) && !baru) {
        const t = TAB[0], h = HA(t);
        if (h) h.buka(alamat); else if (t.f) t.nanti = alamat; else t.alamat = alamat;
        pilih(0); return;
      }
      const ada = !baru && TAB.find(t => t.id && pokok(t.alamat) === pokok(alamat));
      if (ada) {
        const h = HA(ada), rinci = alamat.includes('/');
        if (rinci && !ada.f) ada.alamat = alamat; else if (rinci && !h) ada.nanti = alamat;
        pilih(ada.id); if (rinci && h) h.buka(alamat); return;
      }
      const t = aktif();
      // Tab baru yang masih kosong langsung dipakai.
      if (t.id && !baru && t.info.halaman === 'baru' && HA(t)) { HA(t).buka(alamat); return; }
      pilih(buatTab(alamat).id);
    },
    depan: () => K.buka('awal'),
    // Pintasan papan ketik di Windows; di Mac pintasannya milik bilah menu.
    pintas(e) { const k = { t: 'tab-baru', n: 'jendela-baru', w: 'tutup-tab', p: 'cetak', f: 'cari', b: 'p-kiri' }[e.key.toLowerCase()]; if (!k || e.shiftKey || e.altKey || !(e.ctrlKey || e.metaKey)) return false; jalankan(k); return true; },
    belah: () => belah(buatTab('baru').id),
    tutupSisi(w) { const t = dariBingkai(w), i = t ? sisi.indexOf(t.id) : -1; if (i >= 0) satukan(i); },
    // Sisi yang diklik menjadi sisi yang dipakai menu dan panel.
    klik(w) { tutupPop(); const t = dariBingkai(w), i = t ? sisi.indexOf(t.id) : -1; if (!depan && sisi.length === 2 && i >= 0 && i !== fokus) { fokus = i; for (const x of TAB) if (x.f) x.f.classList.toggle('fokus', x === t); renderKiri(); } },
    tampil(w, dariLuar) {
      pasangTampil(); for (const t of TAB) if (t.f && t.f.contentWindow !== w && HA(t)) HA(t).tampil();
      if (!dariLuar) T.event.emit('sinkron', { dari: jendelaIni.label, jenis: 'tampil' });
    },
    sinkron(jenis, w, dariLuar) {
      for (const t of TAB) if (t.f && t.f.contentWindow !== w && HA(t)) HA(t).sinkron(jenis);
      if (jenis === 'sematan' || jenis === 'muat' || jenis === 'nama') renderKiri();
      if (jenis === 'notif') renderNotif();
      if (!dariLuar) T.event.emit('sinkron', { dari: jendelaIni.label, jenis });
    },
    kabarBaru() { renderNotif(); },
    pesan(teks, galat) { const p = $('pesan'); p.textContent = teks; p.className = 'pesan' + (galat ? ' galat' : ''); p.hidden = false; clearTimeout(pesanT); pesanT = setTimeout(() => { p.hidden = true; }, galat ? 9000 : 4000); },
    mulaiUnduh() { if (sibuk) return false; sibuk = true; return true; },
    selesaiUnduh() { sibuk = false; $('maju').hidden = true; $('majuBatal').disabled = false; $('majuBatal').textContent = 'Batal'; }
  };
  T.event.listen('sinkron', ({ payload: p }) => { if (p.dari === jendelaIni.label) return; if (p.jenis === 'tampil') K.tampil(null, true); else K.sinkron(p.jenis, null, true); });
  const ukur = n => n >= 1e6 ? (n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB';
  T.event.listen('kemajuan', ({ payload: k }) => {
    if (!sibuk) return;
    const satu = k.jumlah === 1 && k.byte_jumlah > 0, h = HA(TAB.find(t => !t.id));
    $('maju').hidden = false; $('majuBar').max = satu ? k.byte_jumlah : k.jumlah; $('majuBar').value = satu ? k.byte_selesai || 0 : k.selesai;
    $('majuTeks').textContent = 'Memasang ' + (k.selesai + 1) + ' dari ' + k.jumlah + ': ' + (h ? h.nama(k.slug) : k.slug) + (k.byte_jumlah > 0 && k.byte_selesai > 0 ? ' (' + ukur(k.byte_selesai) + ' / ' + ukur(k.byte_jumlah) + ')' : '');
  });
  $('majuBatal').addEventListener('click', () => { $('majuBatal').disabled = true; $('majuBatal').textContent = 'Membatalkan…'; invoke('batal_unduh').catch(() => {}); });

  /* ---------- Bilah tab: klik, klik kanan, seret ---------- */
  const tabDi = e => { const b = e.target.closest('.tab'); return b ? +b.dataset.id : 0; };
  $('tambah').addEventListener('click', () => pilih(buatTab('baru').id));
  $('merek').addEventListener('click', () => K.buka('awal'));
  const tukar = () => { sisi.reverse(); fokus = 1 - fokus; tampilkan(); };
  $('tabs').addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) $('tabs').scrollLeft += e.deltaY; }, { passive: true });
  $('tabs').addEventListener('auxclick', e => { if (e.button === 1 && tabDi(e)) tutupTab(tabDi(e)); });
  $('tabs').addEventListener('keydown', e => {
    const id = tabDi(e); if (!id) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pilih(id); const b = $('tabs').querySelector('[data-id="' + id + '"]'); if (b) b.focus(); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const b = e.target.closest('.tab'), n = e.key === 'ArrowRight' ? b.nextElementSibling : b.previousElementSibling; if (n) n.focus(); }
    else if (e.key === 'Delete' || e.key === 'Backspace') tutupTab(id);
    else if (e.key === 'F10' && e.shiftKey || e.key === 'ContextMenu') { e.preventDefault(); const r = e.target.getBoundingClientRect(); menuTab(id, r.left); }
  });
  function menuTab(id, x) {
    const t = tab(id), lain = TAB.filter(y => y.id && y.id !== id), p = $('tabPop'); tutupPop();
    p.innerHTML = '<p>' + esc(t.judul) + '</p>' + (lain.length ? '<small>Buka berdampingan dengan</small>' + lain.slice(0, 8).map(y => '<button type="button" class="mn" role="menuitem" data-dg="' + y.id + '">' + ikn('banding', 16) + '<span class="mt">' + esc(y.judul) + '</span></button>').join('') + '<hr>' : '')
      + '<button type="button" class="mn" role="menuitem" data-jd>' + ikn('jendela', 16) + 'Pindahkan ke jendela baru</button><button type="button" class="mn" role="menuitem" data-tt>' + ikn('silang', 16) + 'Tutup tab</button>' + (lain.length ? '<button type="button" class="mn" role="menuitem" data-tl>' + ikn('silang', 16) + 'Tutup tab lain</button>' : '');
    p.hidden = false; p.style.right = 'auto'; p.style.left = Math.max(8, Math.min(x, innerWidth - p.offsetWidth - 8)) + 'px';
    p.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; tutupPop();
      if (b.dataset.dg) { sisi = [id, +b.dataset.dg]; fokus = 0; depan = false; tampilkan(); }
      else if ('jd' in b.dataset) keJendela(id); else if ('tt' in b.dataset) tutupTab(id);
      else if ('tl' in b.dataset) { for (const y of lain) { if (y.f) y.f.remove(); TAB.splice(TAB.indexOf(y), 1); } sisi = [id]; fokus = 0; depan = false; tampilkan(); }
    };
    const b = p.querySelector('button'); if (b) b.focus({ preventScroll: true });
  }
  $('tabs').addEventListener('contextmenu', e => { e.preventDefault(); const id = tabDi(e); if (id) menuTab(id, e.clientX); });
  document.addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea')) e.preventDefault(); });
  // Seret memakai penunjuk biasa, bukan drag-and-drop bawaan, supaya sama di WKWebView dan peramban lain.
  function seret(e, el, { gerak, lepas, batal }) {
    const x0 = e.clientX, y0 = e.clientY; let jalan = false;
    try { el.setPointerCapture(e.pointerId); } catch (x) { /* penunjuk sudah lepas */ }
    const g = ev => { if (!jalan && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return; if (!jalan) { jalan = true; $('tirai').hidden = false; document.body.classList.add('seret'); } gerak(ev); };
    const usai = ev => { removeEventListener('pointermove', g); removeEventListener('pointerup', l); removeEventListener('pointercancel', c); $('tirai').hidden = true; document.body.classList.remove('seret'); return jalan; };
    const l = ev => { if (usai()) lepas(ev); else if (batal) batal(ev); }, c = () => { usai(); if (batal) batal(null); };
    addEventListener('pointermove', g); addEventListener('pointerup', l); addEventListener('pointercancel', c);
  }
  const zona = ev => { const r = $('badan').getBoundingClientRect(); return ev.clientY < r.top || ev.clientY > r.bottom ? '' : ev.clientX < r.left + r.width / 2 ? 'l' : 'r'; };
  const tandaiZona = z => { $('lepas').hidden = false; $('lepas').querySelectorAll('div').forEach(d => d.classList.toggle('di', d.dataset.z === z)); };
  $('tabs').addEventListener('pointerdown', e => {
    const id = tabDi(e); if (!id || e.button) return;
    if (e.target.closest('.tx')) return;
    const el = e.target.closest('.tab'); e.preventDefault();
    seret(e, el, {
      gerak(ev) { const z = zona(ev); if (z) tandaiZona(z); else $('lepas').hidden = true; el.classList.add('angkat'); },
      lepas(ev) {
        $('lepas').hidden = true; el.classList.remove('angkat');
        const z = zona(ev);
        if (z) { belah(id, z === 'r' ? 1 : 0); return; }
        // Dilepas di bilah tab: urutannya berpindah.
        const t = tab(id), els = [...$('tabs').children].filter(b => b !== el), k = els.find(b => { const r = b.getBoundingClientRect(); return ev.clientX < r.left + r.width / 2; });
        TAB.splice(TAB.indexOf(t), 1); TAB.splice(k ? TAB.findIndex(y => y.id === +k.dataset.id) : TAB.length, 0, t); renderTab(); simpanTab();
      },
      batal() { pilih(id); }
    });
  });
  $('tabs').addEventListener('click', e => { if (e.target.closest('.tx')) tutupTab(tabDi(e)); });
  // Garis tengah: geser antara 30 dan 70 persen.
  const aturRasio = n => { rasio = Math.max(30, Math.min(70, n)); tampilkan(); };
  $('bagi').addEventListener('pointerdown', e => { e.preventDefault(); const r = $('isi').getBoundingClientRect(), g = ev => aturRasio((ev.clientX - r.left) / r.width * 100); seret(e, $('bagi'), { gerak: g, lepas: g }); });
  $('bagi').addEventListener('dblclick', () => aturRasio(50));
  $('bagi').addEventListener('keydown', e => { const d = { ArrowLeft: -2, ArrowRight: 2 }[e.key]; if (d) { e.preventDefault(); aturRasio(rasio + d); } });

  /* ---------- Panel kiri ---------- */
  const MENU = [['terakhir', 'jam', 'Terakhir dibaca'], ['favorit', 'bintang', 'Favorit'], ['beranda', 'pustaka', 'Perpustakaanku'], ['peraturan', 'dokumen', 'Peraturan'], ['putusan-mk', 'mk', 'Putusan MK'], ['putusan-pengadilan', 'palu', 'Putusan Pengadilan'], ['perda', 'lokasi', 'Peraturan Daerah']];
  const KOMUNITAS = [['forum', 'forum', 'Forum'], ['opini', 'opini', 'Opini']], BAWAH = [['paket', 'unduh', 'Tambah peraturan'], ['setelan', 'atur', 'Setelan']];
  // Halaman yang tidak punya baris sendiri menandai baris induknya.
  const INDUK = { rincian: 'peraturan', direktori: 'peraturan', kontribusi: 'paket' };
  let kecil = simpan.ambil('hukumapa-panel') === 'kecil';
  const brs = ([a, i, n], on, sisa = '') => '<button type="button" class="kn" data-buka="' + esc(a) + '" title="' + esc(n) + '"' + (on ? ' aria-current="page"' : '') + '>' + ikn(i, 18) + '<span>' + esc(n) + '</span>' + sisa + '</button>';
  function renderKiri() {
    const h0 = HA(TAB[0]), kini = aktif().info || {}, hal = INDUK[kini.halaman] || kini.halaman;
    const sm = h0 ? h0.sematan() : [], titik = '<i class="titik"' + (notifBaru().length ? '' : ' hidden') + '></i>', gulir = $('kiri').querySelector('.kg') ? $('kiri').querySelector('.kg').scrollTop : 0;
    document.body.classList.toggle('panel-kecil', kecil);
    $('kiri').innerHTML = '<div class="kg"><button type="button" class="kn lp" id="lipat" aria-expanded="' + !kecil + '" title="' + (kecil ? 'Lebarkan panel' : 'Sempitkan panel') + '" aria-label="' + (kecil ? 'Lebarkan panel' : 'Sempitkan panel') + '">' + ikn('lipat', 18) + '</button>'
      + '<nav aria-label="Pustaka">' + MENU.map(m => brs(m, hal === m[0], m[0] === 'peraturan' ? titik : '')).join('') + '</nav><nav aria-label="Komunitas">' + KOMUNITAS.map(m => brs(m, hal === m[0], '<i class="gb" title="Coming soon">' + ikn('gembok', 14) + '</i>')).join('') + '</nav>'
      + (sm.length ? '<nav aria-label="Disematkan"><h2>Disematkan</h2>' + sm.map(r => brs([r.slug, 'semat', r.nama], kini.slug === r.slug)).join('') + '</nav>' : '') + '</div>'
      + '<nav class="kb1" aria-label="Setelan">' + BAWAH.map(m => brs(m, hal === m[0])).join('') + '</nav><nav class="kb2" aria-label="Akun"><button type="button" class="kn ak" data-buka="akun" title="Akun"' + (hal === 'akun' ? ' aria-current="page"' : '') + '><span class="av">' + ikn('orang', 16) + '</span><span>' + esc(simpan.ambil('hukumapa-nama') || 'Akun') + '</span></button></nav>';
    $('kiri').querySelector('.kg').scrollTop = gulir;
  }
  function lipatPanel() { kecil = !kecil; simpan.isi('hukumapa-panel', kecil ? 'kecil' : 'lebar'); renderKiri(); $('lipat').focus({ preventScroll: true }); samakanMenu(); }
  $('kiri').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'lipat') lipatPanel(); else K.buka(b.dataset.buka); });
  function samakanMenu() { if (document.hasFocus() || jendelaUtama) invoke('atur_menu', { centang: { 'p-kiri': !kecil, 'p-dua': !depan && sisi.length === 2 } }).catch(() => {}); }
  jendelaIni.onFocusChanged(({ payload }) => { if (payload) samakanMenu(); });

  /* ---------- Notifikasi ---------- */
  // Isinya hanya kabar yang benar ada di komputer ini: peraturan yang punya versi baru, peraturan yang baru terbit, dan versi baru aplikasi.
  const notifSemua = () => { const h = HA(TAB[0]); return h ? h.notifikasi() : []; };
  const notifBaru = () => { const lama = new Set(json('hukumapa-notif', [])); return notifSemua().filter(n => !lama.has(n.id)); };
  function renderNotif() {
    const xs = notifSemua(), baru = new Set(notifBaru().map(n => n.id)), p = $('notifPop');
    document.querySelectorAll('.titik').forEach(t => { t.hidden = !baru.size; });
    $('lonceng').setAttribute('aria-label', baru.size ? 'Notifikasi, ' + baru.size + ' belum dibaca' : 'Notifikasi');
    p.innerHTML = '<div class="nf-a"><b>Notifikasi</b>' + (baru.size ? '<button type="button" class="nf-t" data-dibaca>Tandai sudah dibaca</button>' : '') + '</div>'
      + (xs.length ? xs.slice(0, 30).map(n => '<button type="button" class="nf" data-buka="' + esc(n.buka) + '"><i class="titik"' + (baru.has(n.id) ? '' : ' hidden') + '></i><span><b>' + esc(n.judul) + '</b><small>' + esc(n.ket) + '</small></span></button>').join('') + (xs.length > 30 ? '<p class="nf-k">dan ' + (xs.length - 30) + ' lainnya di Tambah peraturan.</p>' : '') : '<p class="nf-k">Belum ada kabar baru.</p>');
  }
  $('notifPop').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if ('dibaca' in b.dataset) { simpan.isi('hukumapa-notif', JSON.stringify(notifSemua().map(n => n.id))); renderNotif(); K.sinkron('notif', null); return; }
    tutupPop(); K.buka(b.dataset.buka);
  });

  /* ---------- Kotak kecil: Aa, notifikasi, Lainnya ---------- */
  function tutupPop() { for (const p of document.querySelectorAll('.pop')) p.hidden = true; document.querySelectorAll('[data-pop]').forEach(b => b.setAttribute('aria-expanded', 'false')); }
  function renderLain() {
    const dua = !depan && sisi.length === 2, mac = document.documentElement.classList.contains('mac'), k = x => '<small>' + (mac ? '⌘' : 'Ctrl+') + x + '</small>';
    const m = (id, i, n, kn = '') => '<button type="button" class="mn" role="menuitem" data-k="' + id + '">' + ikn(i, 17) + '<span class="mt">' + n + '</span>' + kn + '</button>';
    $('lainPop').innerHTML = m('tab-baru', 'tambah', 'Tab baru', k('T')) + m('jendela-baru', 'jendela', 'Jendela baru', k('N')) + m('p-dua', 'banding', dua ? 'Kembali ke satu bacaan' : 'Belah layar') + (dua ? m('tukar', 'tukar', 'Tukar kiri dan kanan') : '') + '<hr>' + m('b-catatan', 'catat', 'Catatan') + m('cetak', 'cetak', 'Cetak', k('P')) + m('cara', 'tanya', 'Cara memakai');
  }
  $('lainPop').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) jalankan(b.dataset.k); });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pop]');
    if (b) {
      const p = $(b.dataset.pop), buka = p.hidden; tutupPop();
      if (buka) { if (p.id === 'lainPop') renderLain(); if (p.id === 'notifPop') renderNotif(); p.hidden = false; b.setAttribute('aria-expanded', 'true'); }
    } else if (e.target.isConnected && !e.target.closest('.pop')) tutupPop();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') tutupPop();
    if ((e.ctrlKey || e.metaKey) && !e.altKey) { const d = { '+': '1', '=': '1', '-': '-1', '_': '-1', 0: '0' }[e.key]; if (d) { e.preventDefault(); ubahTampil('ukuran', d); } else if (!document.documentElement.classList.contains('mac') && K.pintas(e)) e.preventDefault(); else if (e.key.toLowerCase() === 'k') { e.preventDefault(); const h = HA(aktif()); if (h) { aktif().f.focus(); h.cari(); } } }
  });

  /* ---------- Menu macOS ---------- */
  function jalankan(k) {
    const h = HA(aktif()); tutupPop();
    if (k.startsWith('b-')) K.buka(k.slice(2));
    else ({
      'tab-baru': () => pilih(buatTab('baru').id), 'jendela-baru': () => invoke('jendela_baru', { alamat: 'awal' }).catch(e => K.pesan(String(e), true)), tambah: () => K.buka('paket'),
      'tutup-tab': () => { if (aktif().id) tutupTab(aktif().id); else jendelaIni.close(); }, cetak: () => h && h.cetak(), cari: () => { if (h) { aktif().f.focus(); h.cari(); } },
      'p-kiri': lipatPanel, 'p-dua': () => { if (!depan && sisi.length === 2) satukan(); else belah(); }, tukar: () => { if (sisi.length === 2) tukar(); }, 'p-pasal': () => h && h.lebarkanDaftar(),
      depan: () => K.buka('awal'), setelan: () => K.buka('setelan/tampilan'), tentang: () => K.buka('setelan/tentang'), cara: () => K.buka('setelan/cara'), lapor: () => K.buka('kontribusi')
    }[k] || (() => {}))();
    samakanMenu();
  }
  T.event.listen('menu', ({ payload }) => jalankan(payload), { target: { kind: 'WebviewWindow', label: jendelaIni.label } });

  addEventListener('resize', renderTab);

  /* ---------- Mulai ---------- */
  pasangTampil(); renderKiri();
  const buka = new URLSearchParams(location.search).get('buka');
  if (buka && buka !== 'awal') { pasangBingkai(TAB[0]); pilih(buatTab(buka).id); }
  else {
    if (jendelaUtama) for (const [a, j] of json('hukumapa-tab', {}).tab || []) if (typeof a === 'string' && !diDepan(a)) { const t = buatTab(a, String(j || '')); TAB.push(TAB.splice(TAB.indexOf(t), 1)[0]); }
    tampilkan();
  }
}
