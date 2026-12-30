// HukumApa: isi satu tab (halaman depan, perpustakaan, unduh paket, direktori, pembaca, perbandingan).
// Bilah tab, panel, dan menu ada di kerangka.js; keduanya saling memanggil lewat window.parent.KERANGKA dan window.HA.
// Teks peraturan datang dari SQLite di komputer ini lewat perintah Rust (src-tauri/src/main.rs).
{
  const $ = id => document.getElementById(id);
  // Tauri hanya memasang __TAURI__ di halaman terluar, jadi bingkai ini meminjamnya dari sana.
  const K = window.parent.KERANGKA, TAURI = window.parent.__TAURI__;
  /* ---------- Tema tampilan (disimpan di perangkat bila bisa) ---------- */
  const TEMA = ['', 'gelap'];  // tema lain (sepia, biru, hijau) dihapus; pilihan lama jatuh ke Terang
  // Tombol tema, kontras, dan ukuran di kotak Aa dan di Setelan mengikuti keadaan sekarang.
  function segarTampil() {
    const d = document.documentElement.dataset, kini = { tema: d.theme || '', kontras: d.kontras || '' };
    document.querySelectorAll('[data-atur]').forEach(b => { const [k, v] = b.dataset.atur.split(':'); if (k in kini) b.setAttribute('aria-pressed', String(kini[k] === v)); });
    document.querySelectorAll('.nama-uk').forEach(x => { const o = $('stUkuran').selectedOptions[0]; if (o) x.textContent = o.textContent + ' (' + o.value + '%)'; });
  }
  function pasangTema(t) {
    if (!TEMA.includes(t)) t = '';
    if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
    document.querySelectorAll('.theme-sel').forEach(x => { x.value = t; });
    segarTampil();
  }
  let temaAwal = '';
  try { temaAwal = localStorage.getItem('hukumapa-tema') || ''; } catch (e) { /* penyimpanan tidak tersedia */ }
  pasangTema(temaAwal);
  function pasangWarna(on) {
    if (on) delete document.documentElement.dataset.warna; else document.documentElement.dataset.warna = 'mati';
    document.querySelectorAll('.warna-chk').forEach(x => { x.checked = on; });
  }
  let warnaAwal = true;
  try { warnaAwal = localStorage.getItem('hukumapa-warna') !== 'mati'; } catch (e) { /* abaikan */ }
  pasangWarna(warnaAwal);
  document.addEventListener('change', e => {
    if (e.target.classList && e.target.classList.contains('warna-chk')) {
      pasangWarna(e.target.checked);
      try { localStorage.setItem('hukumapa-warna', e.target.checked ? 'hidup' : 'mati'); } catch (err) { /* abaikan */ }
      K.tampil(window);
    }
  });
  document.addEventListener('change', e => {
    if (!e.target.classList || !e.target.classList.contains('theme-sel')) return;
    pasangTema(e.target.value);
    try { localStorage.setItem('hukumapa-tema', e.target.value); } catch (err) { /* abaikan */ }
  });
  /* ---------- Ukuran huruf dan kontras ---------- */
  // Ukuran memakai pembesaran halaman bawaan jendela, jadi tata letaknya ikut menyesuaikan seperti di peramban.
  const UKURAN = [90, 100, 115, 130, 150, 175];
  const ingatan = (k, v) => { try { if (v === undefined) return localStorage.getItem(k) || ''; localStorage.setItem(k, v); } catch (e) { /* penyimpanan tidak tersedia */ } return ''; };
  let ukuran = 100;
  function pasangUkuran(n) {
    ukuran = UKURAN.includes(n) ? n : 100;
    $('stUkuran').value = ukuran; segarTampil();
  }
  function pasangKontras(tinggi) {
    if (tinggi) document.documentElement.dataset.kontras = 'tinggi'; else delete document.documentElement.dataset.kontras;
    $('stKontras').value = tinggi ? 'tinggi' : ''; segarTampil();
  }
  pasangUkuran(+ingatan('hukumapa-ukuran') || 100);
  pasangKontras(ingatan('hukumapa-kontras') === 'tinggi');
  const ubahUkuran = n => { pasangUkuran(n); ingatan('hukumapa-ukuran', String(ukuran)); K.tampil(window); };
  $('stUkuran').addEventListener('change', e => ubahUkuran(+e.target.value));
  $('stKontras').addEventListener('change', e => { pasangKontras(e.target.value === 'tinggi'); ingatan('hukumapa-kontras', e.target.value); K.tampil(window); });
  document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const arah = e.key === '+' || e.key === '=' ? 1 : e.key === '-' || e.key === '_' ? -1 : 0;
    if (!arah && e.key !== '0') return;
    e.preventDefault();
    ubahUkuran(arah ? UKURAN[Math.max(0, Math.min(UKURAN.length - 1, UKURAN.indexOf(ukuran) + arah))] : 100);
  });
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NAMA = { buku: 'Buku', bab: 'BAB', bagian: 'Bagian', paragraf: 'Paragraf' };

  const { invoke } = TAURI.core;
  const utama = /[?&]utama=1/.test(location.search);   // bingkai halaman depan, satu untuk tiap jendela
  let REG = null;          // peraturan yang sedang dibuka di pembaca
  let PASAL = [];          // daftar datar pasal peraturan itu: {p, path:[{jenis,nomor,judul}], id, teks}
  let pasalEls = [], curSlug = null;
  const REGS = {};         // slug -> Promise<{data, PASAL}>
  /* ---------- Muat data & rute ---------- */
  // Alamat halaman ada di HALAMAN di bawah; halaman menu panel kiri digambar halaman.js, Forum dan Opini oleh komunitas.js.
  // #<slug>[/<id>] = pembaca (mis. #kuhp/pasal-3, #uu-1-2026/pvii-1).
  let DAFTAR = [];     // peraturan yang sudah terpasang
  let PUTUSAN = [];    // putusan yang sudah terpasang
  let KAT = { paket: [], peraturan: [], putusan: [] };   // katalog unduhan
  let SUMBER = '', UTAMA = true;
  const terpasang = slug => DAFTAR.find(r => r.slug === slug) || PUTUSAN.find(r => r.slug === slug);
  const diKatalog = slug => KAT.peraturan.find(r => r.slug === slug) || KAT.putusan.find(r => r.slug === slug);
  // Putusan memakai pembaca yang sama dengan peraturan; satuannya butir putusan ("[3.14]"), bukan pasal.
  // Peraturan yang hanya mencabut peraturan lain bukan peraturan pengubah; pasalnya tetap berwarna status.
  const pengubah = () => REG.mengubah && !/ini mencabut/.test(REG.label_mengubah || '');
  const sebut = p => REG.jenis_dokumen || p.lampiran ? p.nomor : 'Pasal ' + p.nomor;
  const kenal = slug => terpasang(slug) || diKatalog(slug);
  function terima(k) {
    // Peraturan yang isinya berganti harus dibaca ulang, bukan dari ingatan.
    for (const s of Object.keys(REGS)) { const a = k.terpasang.find(r => r.slug === s); if (!a || a.sha256 !== terpasang(s)?.sha256) { delete REGS[s]; if (curSlug === s) curSlug = null; } }
    DAFTAR = k.terpasang.filter(r => !r.jenis_dokumen); PUTUSAN = k.terpasang.filter(r => r.jenis_dokumen); KAT = k.katalog; SUMBER = k.sumber; UTAMA = k.sumber_utama;
    // Urutan "Pilihan kami" mengikuti katalog.
    const urut = new Map(KAT.peraturan.map((r, i) => [r.slug, i]));
    DAFTAR.sort((a, b) => (urut.get(a.slug) ?? 1e6) - (urut.get(b.slug) ?? 1e6));
    $('versiApl').textContent = k.versi;
    catatBaru();
    renderAwal(); renderPaket(); renderSetelan(); segarPanel(); K.kabarBaru();
  }
  /* Kabar pembaruan: aplikasi memeriksa katalog saat dibuka dan tiap 6 jam selama terbuka. */
  const simpanan = { ambil(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, isi(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* abaikan */ } } };
  const otomatis = () => simpanan.ambil('hukumapa-otomatis') === 'ya';
  const BARU = new Set();   // peraturan yang baru muncul di katalog dan belum diunduh
  function catatBaru() {
    const dulu = simpanan.ambil('hukumapa-katalog');
    if (dulu !== null) { const kenalDulu = new Set(dulu.split(' ')); for (const r of KAT.peraturan) if (!kenalDulu.has(r.slug)) BARU.add(r.slug); }
    for (const s of BARU) if (terpasang(s) || !diKatalog(s)) BARU.delete(s);
    // Yang belum dilihat pengguna tidak dicatat dulu, supaya kabarnya tetap muncul sesudah aplikasi dibuka ulang.
    simpanan.isi('hukumapa-katalog', KAT.peraturan.map(r => r.slug).filter(s => !BARU.has(s)).join(' '));
  }
  async function periksa() {
    if (sibuk) return;
    try { terima(await invoke('segarkan')); } catch (e) { return; /* tanpa internet: pakai katalog tersimpan */ }
    K.sinkron('muat', window);
    const ubah = [...KAT.peraturan, ...KAT.putusan].filter(usang).map(r => r.slug);
    if (otomatis()) {
      // Ikut dipasang: aturan baru yang masuk ke paket yang selebihnya sudah lengkap.
      const ikut = [...BARU].filter(s => KAT.paket.some(p => p.isi.includes(s) && p.isi.some(x => terpasang(x)) && isiPaket(p).every(r => terpasang(r.slug) || BARU.has(r.slug))));
      if (ubah.length + ikut.length) await kerja(() => invoke('unduh', { slug: [...ubah, ...ikut] }), ubah.length + ' dokumen diperbarui, ' + ikut.length + ' aturan baru ditambahkan.');
    } else if (KAT.peraturan.some(usang) || BARU.size) {
      const n = KAT.peraturan.filter(usang).length;
      pesan([n && n + ' peraturan punya versi baru', BARU.size && BARU.size + ' aturan baru tersedia'].filter(Boolean).join(', ') + '. Buka "Tambah peraturan".');
    }
  }
  async function boot() {
    try { terima(await invoke('muat')); } catch (e) { pesan(e, true); return; }
    await Promise.all([muatCatatan(), muatDokumen()]);
    await route();
    K.siap(window);
    if (utama && K.jendelaUtama) {
      const semua = () => { periksa(); periksaAplikasi(false); };
      semua(); setInterval(semua, 6 * 3600 * 1000);
    }
  }
  // Pesan singkat tampil di bawah jendela, juga bila tab ini sedang tidak terlihat.
  const pesan = (teks, galat) => K.pesan(String(teks), !!galat);
  function loadReg(slug) {
    if (!REGS[slug]) REGS[slug] = invoke('baca', { slug }).then(t => { const d = typeof t === 'string' ? JSON.parse(t) : t; const P = []; index(d.isi, [], P); indexLampiran(d, P); return { data: d, PASAL: P, slug }; });
    REGS[slug].catch(() => { delete REGS[slug]; });
    return REGS[slug];
  }
  let scrollReady = false;
  async function openReader(slug) {
    const r = await loadReg(slug);
    if (curSlug === slug) return;
    REG = r.data; PASAL = r.PASAL; curSlug = slug;
    clearSearch();
    renderHead(); renderNav(); renderContent(); susunKelompok();
    if (!scrollReady) { setupScroll(); scrollReady = true; }
  }
  const link = (slug, anchor) => '#' + slug + (anchor ? '/' + anchor : '');
  const href = anchor => link(curSlug, anchor);
  const HALAMAN = { awal: 'awal', baru: 'awal', terakhir: 'lembar', favorit: 'lembar', beranda: 'lembar', peraturan: 'lembar', 'putusan-mk': 'lembar', 'putusan-pengadilan': 'lembar', perda: 'lembar', forum: 'lembar', opini: 'lembar', akun: 'akun', banding: 'banding', paket: 'paket', direktori: 'dir', setelan: 'setelan', catatan: 'catatan', kontribusi: 'kontribusi', rincian: 'rinci', belum: 'belum', pdf: 'pdf', baca: 'reader' };
  function tampil(nama, bagian = '') {
    if (nama === 'catatan') renderCatatan();
    tutupSorotBar();
    for (const id of new Set([...Object.values(HALAMAN), 'mk'])) $(id).hidden = id !== (nama === 'putusan-mk' && bagian ? 'mk' : HALAMAN[nama]);
    if (nama !== 'pdf') PDF.tutup();
    tampilPanel(nama, bagian);
  }
  /* ---------- Halaman awal ---------- */
  function renderAwal() {
    $('awJumlah').textContent = DAFTAR.length ? DAFTAR.length + ' peraturan di komputer ini' : KAT.peraturan.length + ' peraturan bisa diunduh';
    for (const [id, xs] of [['awMk', putusanMk()], ['awPn', putusanPn()]]) {
      const ada = xs.filter(r => terpasang(r.slug)).length;
      $(id).textContent = ada ? ada + ' putusan di komputer ini' : xs.length ? xs.length + ' putusan bisa diunduh' : 'Belum ada isinya';
    }
  }
  // Nama untuk sambutan diisi sendiri oleh pengguna dan tidak pernah dikirim ke mana pun.
  async function route() { await rute(); kabarkan(); }
  async function rute() {
    const h = decodeURIComponent(location.hash.slice(1)) || 'awal';
    const [awal, anchor, lagi] = h.split('/');
    catatJejak(h);
    if (awal === 'direktori') {
      tampil('direktori'); scrollTo(0, 0);
      await openDir();
      if (anchor && DIR) dirGo(+anchor);
      return;
    }
    if (awal === 'pdf') { tampil('pdf'); PDF.buka(+anchor || 0); return; }
    if (awal === 'banding') { tampil('banding'); scrollTo(0, 0); await renderBanding(anchor, lagi); return; }
    if (awal === 'rincian') { tampil('rincian'); scrollTo(0, 0); await renderRinci(anchor || ''); return; }
    if (awal in HALAMAN && !['baca', 'belum'].includes(awal)) { const lama = halaman; tampil(awal, h.slice(awal.length + 1)); if (lama !== awal || sub) scrollTo(0, 0); return; }
    const slug = awal;
    if (!terpasang(slug)) { tampil('belum'); renderBelum(slug); scrollTo(0, 0); return; }
    const same = !$('reader').hidden && curSlug === slug;
    tampil('baca');
    if (!same) $('kbJ').textContent = $('psN').textContent = regName(slug);
    try { await openReader(slug); } catch (e) { $('content').innerHTML = '<p class="loading">Gagal membuka dokumen. ' + esc(e) + '</p>'; return; }
    if (!same) { catatBaca(slug); catatLetak(slug, anchor && PASAL.some(x => x.id === anchor) ? anchor : ''); renderMenu('baca'); }
    if (!anchor) { if (!same) scrollTo(0, 0); }
    else { tahanPasal(anchor); jump(anchor, false); }
    activeIdx = -2; updateActive(); catatJangkar();
  }
  addEventListener('hashchange', route);

  /* ---------- Direktori ---------- */
  // data/direktori.json: {jenis:[{id,nama,singkat}], tipe:[..], subjek:[..], rows:[[jenisIdx, id, nomor, tahun, tentang, [subjekIdx], [[tipeIdx, id, label?]]]]}
  let DIR = null, dirPromise = null, dirShown = 50;
  const dState = { q: '', jenis: new Set(), status: 'semua', tahun: '', sort: 'baru' };
  const STATUS = [['semua', 'Semua'], ['berlaku', 'Berlaku'], ['dicabut', 'Dicabut'], ['diubah', 'Pernah diubah']];
  function loadDir() {
    if (!dirPromise) dirPromise = fetch('data/direktori.json').then(r => r.json()).then(d => {
      const byId = new Map();
      const items = d.rows.map(r => {
        const j = d.jenis[r[0]];
        const it = { j, id: r[1], nomor: r[2], tahun: r[3], tentang: r[4], subjek: r[5].map(i => d.subjek[i]), rel: r[6].map(x => ({ tipe: d.tipe[x[0]], id: x[1], label: x[2] })) };
        it.label = j.singkat + ' No. ' + it.nomor + ' Tahun ' + it.tahun;
        const has = t => it.rel.some(x => x.tipe === t);
        it.dicabut = has('Dicabut dengan');
        it.ditetapkan = has('Ditetapkan dengan');
        it.diubah = it.rel.filter(x => x.tipe === 'Diubah dengan' || x.tipe === 'Diubah sebagian dengan').length;
        it.cabutSebagian = has('Dicabut sebagian dengan');
        it.hay = norm(j.nama + ' ' + j.singkat + ' ' + it.tentang + ' ' + it.subjek.join(' '));
        byId.set(it.id, it);
        return it;
      });
      for (const it of items) for (const x of it.rel) if (!x.label) x.label = byId.has(x.id) ? byId.get(x.id).label : 'Peraturan ' + x.id;
      DIR = { ...d, items, byId, byKunci: new Map(items.map(it => [kunci(it.j.nama, it.nomor, it.tahun), it]).filter(x => x[0])) };
      return DIR;
    });
    return dirPromise;
  }
  /* ---------- Rincian peraturan dan aturan turunan ---------- */
  // data/hubungan.json (alat/susun_hubungan.py): {diambil, P: [[sebutan, tentang, kode]], R: {kode: {i: [ditetapkan, diundangkan, lembaran negara], t: aturan turunan, d: dasar hukum, m: yang dilaksanakan, w: aturan turunan warisan}}}
  // Kodenya sama dengan alamat di peraturan.go.id, misalnya "uu-no-7-tahun-2021".
  let HUB = null, hubPromise = null;
  const loadHub = () => hubPromise = hubPromise || fetch('data/hubungan.json').then(r => r.json()).then(d => HUB = d);
  const KODE_JENIS = { 'Undang-Undang': 'uu', 'Peraturan Pemerintah Pengganti Undang-Undang': 'perpu', 'Peraturan Pemerintah': 'pp', 'Peraturan Presiden': 'perpres' };
  const kunci = (jenis, nomor, tahun) => KODE_JENIS[jenis] && nomor ? KODE_JENIS[jenis] + '-no-' + String(nomor).toLowerCase() + '-tahun-' + tahun : '';
  const kunciReg = r => kunci(r.jenis, r.nomor, r.tahun);
  const regKunci = k => k && [...KAT.peraturan, ...DAFTAR].find(r => kunciReg(r) === k);
  const jmlTurunan = k => ((HUB && HUB.R[k] || {}).t || []).length;
  // Alamat rincian: slug bila teksnya ada di HukumApa, selain itu id di direktori.
  function rinciKe(k, it = DIR.byKunci.get(k)) { const r = regKunci(k); return r ? '#rincian/' + r.slug : it ? '#rincian/' + it.id : ''; }
  function statusKunci(k, it = DIR.byKunci.get(k)) {
    const r = regKunci(k);
    if (it && it.dicabut || r && rbKelas(r.status) === 'dicabut') return '<span class="badge b-off">Dicabut</span>';
    if (it && it.ditetapkan) return '<span class="badge b-set">Ditetapkan jadi UU</span>';
    return it || r ? '<span class="badge b-ok">Berlaku</span>' : '';
  }
  // it = barisnya di direktori; perlu untuk jenis tanpa kode, misalnya UU Darurat.
  function rcButir(sebutan, tentang, k, ket, it) {
    const ke = rinciKe(k, it), r = regKunci(k);
    return '<li><div><a href="' + esc(ke || 'https://peraturan.go.id/id/' + encodeURIComponent(k)) + '">' + esc(sebutan) + (ke ? '' : ' ↗') + '</a> tentang ' + esc(tentang)
      + (ket ? '<small>' + esc(ket) + '</small>' : '') + '</div><div class="rc-st">' + (r ? '<a class="rc-baca" href="' + esc(link(r.slug)) + '">' + (terpasang(r.slug) ? 'Baca teks' : 'Unduh teks') + '</a>' : '') + statusKunci(k, it) + '</div></li>';
  }
  const dariP = x => { const [n, ket] = [x].flat(), [s, t, k] = HUB.P[n]; return rcButir(s, t, k.replace(/-+/g, '-') in HUB.R || DIR.byKunci.has(k) ? k.replace(/-+/g, '-') : k, ket && 'Melaksanakan ' + ket); };
  const dariKode = (k, ket) => { const it = DIR.byKunci.get(k), r = regKunci(k); return it || r ? rcButir((it ? it.j.nama : r.jenis) + ' Nomor ' + (it || r).nomor + ' Tahun ' + (it || r).tahun, it ? it.tentang : r.judul, k, ket) : ''; };
  // Aturan turunan dikelompokkan menurut jenisnya: PP, Perpres, lalu peraturan menteri dan lembaga.
  const jenisTurunan = s => (s.match(/^(Undang-Undang|Peraturan Pemerintah Pengganti Undang-Undang|Peraturan Pemerintah|Peraturan Presiden|Keputusan Presiden|Instruksi Presiden|Peraturan Menteri|Keputusan Menteri|Peraturan Daerah)/) || [])[1] || 'Peraturan lembaga lain';
  function rcTurunan(t) {
    const g = new Map();
    for (const x of t) { const j = jenisTurunan(HUB.P[[x].flat()[0]][0]); g.set(j, [...(g.get(j) || []), x]); }
    return [...g].map(([j, xs]) => '<details class="rc-g"' + (xs.length <= 15 || g.size === 1 ? ' open' : '') + '><summary>' + esc(j) + ' <small>' + xs.length + '</small></summary><ol>' + xs.map(dariP).join('') + '</ol></details>').join('');
  }
  let rinciNo = 0;
  async function renderRinci(id) {
    const ke = ++rinciNo;
    if (!DIR || !HUB) $('rinciIsi').innerHTML = '<p class="loading">Memuat rincian…</p>';
    try { await Promise.all([loadDir(), loadHub()]); } catch (e) { $('rinciIsi').innerHTML = '<p class="loading">Rincian tidak bisa dimuat.</p>'; return; }
    if (ke !== rinciNo) return;
    let r = kenal(id), it = /^\d+$/.test(id) ? DIR.byId.get(+id) : null;
    // Naskah tanpa nomor (UUD 1945 dan perubahannya) tidak ada di direktori.
    if (r) it = DIR.byKunci.get(kunciReg(r)) || null;
    else if (it) r = [...DAFTAR, ...KAT.peraturan].find(x => x.bpk_id === it.id) || regKunci(kunci(it.j.nama, it.nomor, it.tahun));
    if (!r && !it) { $('rinciIsi').innerHTML = '<h2>Peraturan ini tidak ditemukan</h2><p class="band-sub">Cari di <a href="#direktori">direktori</a>.</p>'; return; }
    const jenis = it ? it.j.nama : r.jenis, nomor = it ? it.nomor : r.nomor, tahun = it ? it.tahun : r.tahun;
    const k = kunci(jenis, nomor, tahun), h = HUB.R[k] || {}, i = h.i || [];
    const sebutan = nomor ? jenis + ' Nomor ' + nomor + ' Tahun ' + tahun : r.singkatan;
    const pasang = r && terpasang(r.slug);
    const resmi = it ? 'https://peraturan.bpk.go.id/Details/' + it.id : r.pdf;
    let o = '<p class="rc-no">' + esc(sebutan) + '</p><h2>' + esc(r ? r.judul : it.tentang) + '</h2><div class="rc-chip">' + (it ? badges(it) : '') + (it ? '' : statusKunci(k) || '<span class="badge b-ok">' + esc(r.status) + '</span>') + '</div><div class="pk-atas">'
      + (pasang ? '<a class="ai-go" href="' + esc(link(r.slug)) + '">Baca peraturannya</a>' : r ? '<button class="ai-go" data-unduh="' + esc(r.slug) + '">Unduh teksnya (' + uk(r.ukuran) + ')</button>' : '<button class="ai-go" type="button" data-minta="' + it.id + '">Minta teks peraturan ini</button>')
      + '<a class="tb" href="' + esc(resmi) + '">PDF resmi ↗</a></div>';
    const baris = [['Singkatan', r && r.singkatan !== sebutan ? r.singkatan : ''], ['Ditetapkan', i[0]], ['Diundangkan', i[1]], ['Pengundangan', i[2]], ['Bidang', it ? it.subjek.join(', ') : ''], ['Isi', r ? r.pasal + ' pasal' + (r.angka ? ', ' + r.angka : '') : ''], ['Catatan', r && r.perubahan]];
    o += '<dl class="rc-info">' + baris.filter(b => b[1]).map(([a, b]) => '<dt>' + a + '</dt><dd>' + esc(b) + '</dd>').join('') + '</dl>';
    const bagian = (judul, isi, n, ket) => isi ? '<section class="rc-b"><h3>' + esc(judul) + (n ? ' <small>' + n + '</small>' : '') + '</h3>' + (ket ? '<p class="rc-ket">' + ket + '</p>' : '') + isi + '</section>' : '';
    const ol = xs => { xs = xs.filter(Boolean); return xs.length ? '<ol>' + xs.join('') + '</ol>' : ''; };
    const rel = (...t) => (it ? it.rel : []).filter(x => t.includes(x.tipe)).map(x => { const y = DIR.byId.get(x.id); return y ? rcButir(y.j.nama + ' Nomor ' + y.nomor + ' Tahun ' + y.tahun, y.tentang, kunci(y.j.nama, y.nomor, y.tahun) || '', /sebagian/.test(x.tipe) ? 'Sebagian' : '', y) : '<li><div>' + esc(x.label) + '</div></li>'; });
    const t = h.t || [];
    if (KODE_JENIS[jenis]) o += bagian('Aturan turunan', t.length ? rcTurunan(t) : '<p class="rc-ket">Belum ada aturan turunan yang tercatat untuk peraturan ini.</p>', t.length, t.length ? 'Peraturan yang dibuat untuk melaksanakan ' + esc(sebutan) + '.' : '');
    for (const [lama, pasal] of h.w || []) {
      const xs = (HUB.R[lama] || {}).t || [];
      if (xs.length) o += bagian('Aturan turunan dari undang-undang sebelumnya', rcTurunan(xs), xs.length, 'Dibuat untuk ' + esc(lama.replace(/^uu-no-(.*)-tahun-(.*)$/, 'UU Nomor $1 Tahun $2')) + '. ' + (pasang ? '<a href="' + esc(link(r.slug, 'pasal-' + pasal)) + '">Pasal ' + esc(pasal) + '</a>' : 'Pasal ' + esc(pasal)) + ' menyatakan peraturan pelaksananya tetap berlaku dengan syarat yang disebut di pasal itu.');
    }
    const daftar = [['Melaksanakan', (h.m || []).map(x => dariKode([x].flat()[0], [x].flat()[1]))], ['Dicabut dengan', rel('Dicabut dengan', 'Dicabut sebagian dengan')], ['Diubah dengan', rel('Diubah dengan', 'Diubah sebagian dengan')], ['Ditetapkan dengan', rel('Ditetapkan dengan')], ['Mengubah', rel('Mengubah', 'Mengubah sebagian')], ['Mencabut', rel('Mencabut', 'Mencabut sebagian')], ['Menetapkan', rel('Menetapkan')], ['Dasar hukum', (h.d || []).map(dariP)]];
    for (const [j, xs] of daftar) o += bagian(j, ol(xs), xs.filter(Boolean).length);
    if (KODE_JENIS[jenis]) o += '<p class="rc-sumber">Aturan turunan dan dasar hukum: <a href="https://peraturan.go.id/id/' + esc(k) + '">peraturan.go.id</a> (dibaca ' + esc(tgl(HUB.diambil)) + '), ditambah konsideran peraturan yang teksnya ada di HukumApa. Perubahan dan pencabutan: JDIH BPK. Catatan di kedua sumber itu bisa belum lengkap atau keliru. “Berlaku” berarti tidak ada catatan pencabutannya di JDIH BPK; peraturan tanpa tanda status belum kami ketahui masih berlaku atau tidak.</p>';
    $('rinciIsi').innerHTML = o;
  }
  const tgl = t => new Date(t + 'T12:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  let dirReady = false;
  async function openDir() {
    if (dirReady) return;
    try { await Promise.all([loadDir(), loadHub()]); } catch (e) { $('dSum').textContent = 'Gagal memuat direktori.'; return; }
    dirReady = true;
    const n = DIR.items.length, off = DIR.items.filter(x => x.dicabut).length, on = DIR.items.filter(x => !x.dicabut && !x.ditetapkan).length;
    $('dSum').textContent = n.toLocaleString('id-ID') + ' peraturan pusat. ' + on.toLocaleString('id-ID') + ' tercatat masih berlaku, ' + off.toLocaleString('id-ID') + ' sudah dicabut.';
    $('dJenis').innerHTML = DIR.jenis.map(j => '<button class="chip-b" aria-pressed="false" data-j="' + j.id + '">' + esc(j.singkat) + '<small>' + DIR.items.filter(x => x.j === j).length.toLocaleString('id-ID') + '</small></button>').join('');
    $('dStatus').innerHTML = STATUS.map(([k, t]) => '<button class="chip-b" aria-pressed="' + (k === 'semua') + '" data-s="' + k + '">' + t + '</button>').join('');
    const years = [...new Set(DIR.items.map(x => x.tahun))].sort((a, b) => b - a);
    $('dTahun').innerHTML = '<option value="">Semua</option>' + years.map(y => '<option>' + y + '</option>').join('');
    renderDir();
  }
  function badges(it) {
    let h = '';
    if (it.dicabut) h += '<span class="badge b-off">Dicabut</span>';
    else if (it.ditetapkan) h += '<span class="badge b-set">Ditetapkan jadi UU</span>';
    else h += '<span class="badge b-ok">Berlaku</span>';
    if (it.diubah) h += '<span class="badge b-chg">Diubah ' + it.diubah + '×</span>';
    if (it.cabutSebagian && !it.dicabut) h += '<span class="badge b-chg">Dicabut sebagian</span>';
    const n = jmlTurunan(kunci(it.j.nama, it.nomor, it.tahun));
    if (n) h += '<span class="badge b-set">' + n + ' aturan turunan</span>';
    return h;
  }
  function dirFilter() {
    const toks = norm(dState.q).split(/[\s,]+/).filter(t => t && !/^(no\.?|nomor|tahun|thn|tentang)$/.test(t));
    let list = DIR.items.filter(it => {
      if (dState.jenis.size && !dState.jenis.has(String(it.j.id))) return false;
      if (dState.tahun && it.tahun !== +dState.tahun) return false;
      if (dState.status === 'berlaku' && (it.dicabut || it.ditetapkan)) return false;
      if (dState.status === 'dicabut' && !it.dicabut) return false;
      if (dState.status === 'diubah' && !it.diubah && !it.cabutSebagian) return false;
      for (const t of toks) {
        if (/^\d+$/.test(t)) { if (norm(it.nomor) !== t && String(it.tahun) !== t) return false; }
        else if (!it.hay.includes(t)) return false;
      }
      return true;
    });
    const dir = dState.sort === 'lama' ? 1 : -1;
    // Dengan kata kunci: yang cocok di judul ("tentang") didahulukan, lalu urut tahun.
    const words = toks.filter(t => !/^\d+$/.test(t)), phrase = words.join(' ');
    const skor = it => { if (!words.length) return 0; const t = norm(it.tentang); return (phrase && t.includes(phrase) ? 4 : 0) + words.filter(w => t.includes(w)).length + (t === phrase ? 4 : 0); };
    list.forEach(it => { it._s = skor(it); });
    list.sort((a, b) => b._s - a._s || dir * (a.tahun - b.tahun || (parseInt(a.nomor) || 0) - (parseInt(b.nomor) || 0)));
    return list;
  }
  function renderDir() {
    const list = dirFilter();
    $('dCount').textContent = list.length.toLocaleString('id-ID') + ' peraturan';
    $('dItems').innerHTML = list.slice(0, dirShown).map(it => '<div class="d-it" data-id="' + it.id + '"><button aria-expanded="false"><span class="d-no">' + esc(it.label) + '</span><span class="d-st">' + badges(it) + '</span><span class="d-t">' + esc(it.tentang) + '</span></button></div>').join('');
    $('dMore').hidden = list.length <= dirShown;
    if (list.length === 1) toggleItem($('dItems').firstElementChild, true);
  }
  const REL_ORDER = ['Dicabut dengan', 'Dicabut sebagian dengan', 'Diubah dengan', 'Diubah sebagian dengan', 'Ditetapkan dengan', 'Mencabut', 'Mencabut sebagian', 'Mengubah', 'Mengubah sebagian', 'Menetapkan'];
  function toggleItem(el, open) {
    const b = el.firstElementChild;
    open = open ?? b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', open);
    const old = el.querySelector('.d-det');
    if (!open) { if (old) old.remove(); return; }
    if (old) return;
    const it = DIR.byId.get(+el.dataset.id);
    let h = '<div class="d-det"><div>' + esc(it.j.nama + ' Nomor ' + it.nomor + ' Tahun ' + it.tahun + ' tentang ' + it.tentang) + '</div>';
    if (it.subjek.length) h += '<div class="d-subj">' + it.subjek.map(s => '<span>' + esc(s) + '</span>').join('') + '</div>';
    const groups = {};
    for (const x of it.rel) (groups[x.tipe] = groups[x.tipe] || []).push(x);
    for (const t of Object.keys(groups).sort((a, b) => (REL_ORDER.indexOf(a) + 99) % 99 - (REL_ORDER.indexOf(b) + 99) % 99)) {
      h += '<h4>' + esc(t) + '</h4><ul>' + groups[t].map(x => {
        const site = [...DAFTAR, ...KAT.peraturan].find(r => r.bpk_id === x.id);
        return '<li>' + (DIR.byId.has(x.id) ? '<a href="#direktori" data-go="' + x.id + '">' + esc(x.label) + '</a> ' + esc(DIR.byId.get(x.id).tentang) : esc(x.label)) + (site ? ' · <a href="' + esc(link(site.slug)) + '">baca teksnya</a>' : '') + '</li>';
      }).join('') + '</ul>';
    }
    const nT = jmlTurunan(kunci(it.j.nama, it.nomor, it.tahun));
    h += '<div class="d-links"><a href="#rincian/' + it.id + '">' + (nT ? 'Rincian dan ' + nT + ' aturan turunan' : 'Rincian lengkap') + '</a>';
    const onSite = [...DAFTAR, ...KAT.peraturan].find(r => r.bpk_id === it.id);
    if (onSite) h += '<a href="' + link(onSite.slug) + '">' + (terpasang(onSite.slug) ? 'Baca teks lengkap' : 'Unduh teks lengkap') + '</a>';
    h += '<a href="https://peraturan.bpk.go.id/Details/' + it.id + '">PDF resmi di JDIH BPK ↗</a>' + (onSite ? '' : '<button class="tb" type="button" data-minta="' + it.id + '">Minta peraturan ini</button>') + '</div></div>';
    el.insertAdjacentHTML('beforeend', h);
  }
  $('dItems').addEventListener('click', e => {
    const go = e.target.closest('[data-go]');
    if (go) { e.preventDefault(); dirGo(+go.dataset.go); return; }
    const b = e.target.closest('.d-it > button');
    if (b) toggleItem(b.parentElement);
  });
  // Tampilkan satu peraturan (dicari lewat labelnya) dan buka rinciannya.
  function dirGo(id) {
    const it = DIR.byId.get(id);
    if (!it) return;
    dState.q = it.label; $('dq').value = it.label;
    dState.jenis.clear(); dState.status = 'semua'; dState.tahun = '';
    syncDirControls(); dirShown = 50; renderDir();
    const el = $('dItems').querySelector('[data-id="' + id + '"]');
    if (el) toggleItem(el, true);
    $('dItems').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function syncDirControls() {
    document.querySelectorAll('#dJenis .chip-b').forEach(b => b.setAttribute('aria-pressed', dState.jenis.has(b.dataset.j)));
    document.querySelectorAll('#dStatus .chip-b').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === dState.status));
    $('dTahun').value = dState.tahun;
  }
  let dTmr;
  $('dq').addEventListener('input', () => { clearTimeout(dTmr); dTmr = setTimeout(() => { dState.q = $('dq').value; dirShown = 50; renderDir(); }, 150); });
  $('dForm').addEventListener('submit', e => e.preventDefault());
  $('dJenis').addEventListener('click', e => { const b = e.target.closest('.chip-b'); if (!b) return; dState.jenis.has(b.dataset.j) ? dState.jenis.delete(b.dataset.j) : dState.jenis.add(b.dataset.j); syncDirControls(); dirShown = 50; renderDir(); });
  $('dStatus').addEventListener('click', e => { const b = e.target.closest('.chip-b'); if (!b) return; dState.status = b.dataset.s; syncDirControls(); dirShown = 50; renderDir(); });
  $('dTahun').addEventListener('change', () => { dState.tahun = $('dTahun').value; dirShown = 50; renderDir(); });
  $('dSort').addEventListener('change', () => { dState.sort = $('dSort').value; renderDir(); });
  $('dMore').addEventListener('click', () => { dirShown += 100; renderDir(); });

  /* ---------- Riwayat baca ---------- */
  // Hanya di komputer ini: {slug: [jumlah dibuka, terakhir dihitung (ms), hari-hari dibuka (nomor hari, 30 hari terakhir)]}.
  const HARI = 864e5, HANGAT = 30;
  let RIWAYAT = {};
  try { RIWAYAT = JSON.parse(simpanan.ambil('hukumapa-riwayat')) || {}; } catch (e) { /* mulai dari kosong */ }
  function catatBaca(slug) {
    RIWAYAT = bacaJson('hukumapa-riwayat', {});
    const kini = Date.now(), [n, akhir, hari] = RIWAYAT[slug] || [0, 0, []];
    // Bolak-balik antardokumen dalam setengah jam dihitung satu kali.
    if (kini - akhir < 18e5) return;
    RIWAYAT[slug] = [n + 1, kini, [...hari, Math.floor(kini / HARI)].filter(h => h > kini / HARI - HANGAT)];
    simpanan.isi('hukumapa-riwayat', JSON.stringify(RIWAYAT));
  }
  $('stRiwayat').addEventListener('click', () => { RIWAYAT = {}; simpanan.isi('hukumapa-riwayat', '{}'); pesan('Riwayat baca dihapus.'); });
  if ($('stMcp')) {
    $('stMcp').addEventListener('click', async e => {
      const btn = e.currentTarget;
      try {
        const info = await invoke('info_mcp');
        await salin(info.konfigurasi, btn);
        pesan('Konfigurasi MCP disalin. Tempel ke pengaturan Claude Desktop, Cursor, atau Antigravity.');
      } catch (err) { pesan(err, true); }
    });
  }

  /* ---------- Daftar putusan ---------- */
  const BULAN = 'januari februari maret april mei juni juli agustus september oktober november desember'.split(' ');
  function tanggalAngka(r) {
    const m = String(r.tanggal || '').toLowerCase().match(/^(\d+) ([a-z]+) (\d{4})$/);
    return m ? +m[3] * 1e4 + (BULAN.indexOf(m[2]) + 1) * 100 + +m[1] : (+r.tahun || 0) * 1e4;
  }
  const kata = t => rbNorm(t).split(/[^a-z0-9]+/).filter(Boolean);
  // Kata yang bisa dicari: isi kartunya, singkatan nama ("Tentara Nasional Indonesia" = TNI), dan nama pendek undang-undang yang disebut.
  function kataPutusan(r) {
    const teks = [r.singkatan, r.judul, r.pokok, r.hasil, r.tanggal, r.jenis, r.kategori].filter(Boolean).join(' . ');
    const inisial = [];
    for (const m of teks.matchAll(/[A-Z][a-z]+(?:-[A-Z][a-z]+)*(?: [A-Z][a-z]+(?:-[A-Z][a-z]+)*)+/g)) {
      const h = m[0].split(' ').map(x => x[0]).join('');
      for (let i = 0; i < h.length - 1; i++) for (let j = i + 2; j <= h.length; j++) inisial.push(h.slice(i, j));
    }
    const uu = [...teks.matchAll(/(?:Undang-Undang Nomor|UU) (\d+)(?: Tahun |\/)(\d{4})/g)].map(m => {
      const x = KAT.peraturan.find(p => p.jenis === 'Undang-Undang' && String(p.nomor) === m[1] && String(p.tahun) === m[2]);
      return 'uu ' + (x ? x.singkatan : '');
    });
    return kata([teks, ...inisial, ...uu].join(' '));
  }
  const KATA_UMUM = new Set('putusan tentang soal mengenai perkara nomor no tahun uji materiil pengujian yang di dan'.split(' '));
  // Seluruh putusan yang dikenal: isi katalog ditambah yang terpasang dari berkas.
  const isMk = r => /^putusan[-_]mk$/.test(r.jenis_dokumen);
  const semuaPutusan = () => { const ada = new Set(KAT.putusan.map(r => r.slug)); return [...KAT.putusan, ...PUTUSAN.filter(r => !ada.has(r.slug))]; };
  const putusanMk = () => semuaPutusan().filter(isMk), putusanPn = () => semuaPutusan().filter(r => !isMk(r));

  /* ---------- Halaman depan ---------- */
  /* Pencarian dan nama jenis yang dipakai semua daftar */
  const rbNorm = t => String(t == null ? '' : t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[–—]/g, '-');
  const rbKelas = st => /sudah masuk/i.test(st) ? 'pengubah' : /^berlaku/i.test(st || '') ? 'berlaku' : /dicabut|tidak berlaku/i.test(st) ? 'dicabut' : 'berlaku';
  // Jenis menurut tata urutan peraturan. Jenis yang tidak ada di sini tetap tampil dengan nama lengkapnya, di urutan akhir.
  const RB_JENIS = { 'Undang-Undang Dasar': 'UUD', 'Perubahan UUD': 'UUD', 'Undang-Undang': 'UU', 'Peraturan Pemerintah Pengganti Undang-Undang': 'Perppu', 'Peraturan Pemerintah': 'PP', 'Peraturan Presiden': 'Perpres', 'Peraturan Mahkamah Konstitusi': 'Peraturan MK' };
  const rbJenis = r => RB_JENIS[r.jenis] || r.jenis;
  const RB_SINGKAT = { 'Undang-Undang': 'uu', 'Peraturan Pemerintah': 'pp', 'Peraturan Presiden': 'perpres', 'Peraturan Mahkamah Konstitusi': 'pmk' };
  function rbHay(r) {
    if (!r._hay) r._hay = rbNorm([r.singkatan, r.judul, r.daerah, r.jenis, r.status, r.perubahan, r.angka,
      r.nomor ? 'nomor ' + r.nomor + ' tahun ' + r.tahun + ' ' + r.nomor + '/' + r.tahun + ' no ' + r.nomor : r.tahun,
      RB_SINGKAT[r.jenis] && r.nomor ? RB_SINGKAT[r.jenis] + ' ' + r.nomor + '/' + r.tahun + ' ' + RB_SINGKAT[r.jenis] + ' ' + r.nomor + ' ' + r.tahun : ''].join(' '));
    return r._hay;
  }
  function rbHi(text, toks) {
    let h = esc(text);
    if (!toks.length) return h;
    const re = new RegExp('(' + toks.map(t => esc(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
    return h.replace(/(<[^>]*>)|([^<]+)/g, (m, tag, txt) => tag || txt.replace(re, '<mark>$1</mark>'));
  }
  const kutip = t => esc(t).replace(/\[\[/g, '<mark>').replace(/\]\]/g, '</mark>');
  let cariKe = 0;
  const HIT_ST = { diubah: ['Diubah', 'ubah'], disisipkan: ['Disisipkan', 'sisip'], dihapus: ['Dihapus', 'cabut'], dicabut: ['Dicabut', 'cabut'] };
  // Status tiap hasil: status peraturannya, status pasalnya, lalu akibat putusan MK.
  function hitStatus(x) {
    const s = String(terpasang(x.slug)?.status || ''), c = [];
    if (/^(Dicabut|Dibatalkan)/.test(s) && !/sebagian/i.test(s)) c.push(['Peraturan tidak berlaku', 'cabut']);
    else if (/^Sudah masuk/.test(s)) c.push(['Naskah pengubah', '']);
    if (HIT_ST[x.status]) c.push(HIT_ST[x.status]);
    if (x.mk) c.push([MK[x.mk], x.mk === 'batal' ? 'cabut' : 'mk']);
    if (!c.length) c.push(['Berlaku', 'ok']);
    return '<span class="hit-st">' + c.map(([t, k]) => '<span class="tag' + (k ? ' st-' + k : '') + '">' + esc(t) + '</span>').join('') + '</span>';
  }
  async function homeSearch(query, batas = 20) {
    const box = $('hResults'), ke = ++cariKe;
    query = query.trim();
    if (!query) { box.hidden = true; box.innerHTML = ''; return; }
    const jenis = $('hJenis') ? ($('hJenis').value || null) : null;
    const thVal = $('hTahun') ? parseInt($('hTahun').value, 10) : NaN;
    const tahun = Number.isFinite(thVal) && thVal > 1900 ? thVal : null;
    let r;
    try { r = await invoke('cari', { teks: query, batas, berlaku: $('hBerlaku').checked, jenis, tahun }); } catch (e) { pesan(e, true); return; }
    if (ke !== cariKe) return;   // sudah ada ketikan yang lebih baru
    box.hidden = false;
    const pdf = jenis ? [] : cariDok(query).filter(d => !tahun || +d.tahun === tahun).slice(0, 10);
    box.innerHTML = (pdf.length ? '<h3>PDF milikmu</h3>' + pdf.map(d => '<button type="button" class="hit" data-dok="' + d.id + '"><b>' + esc(namaDok(d)) + '</b><p>' + esc(ketDok(d)) + '</p></button>').join('') : '') + '<h3>' + (r.jumlah ? r.jumlah.toLocaleString('id-ID') + ' pasal cocok dengan “' + esc(query) + '”' : 'Tidak ada pasal yang cocok dengan “' + esc(query) + '” di peraturan yang sudah diunduh.' + ($('hBerlaku').checked ? ' Hilangkan centang “Hanya yang masih berlaku” untuk melihat yang sudah dicabut.' : '')) + '</h3>'
      + r.temuan.map(x => '<a class="hit" href="' + esc(link(x.slug, x.anchor)) + '"><b>' + (x.anchor.startsWith('lampiran-') ? '' : 'Pasal ') + esc(x.nomor) + ' · ' + esc(x.singkatan) + '</b>' + hitStatus(x) + '<small>' + esc(x.letak) + '</small><p>' + kutip(x.kutipan) + '</p></a>').join('')
      + (r.jumlah > r.temuan.length && batas < 200 ? '<button class="hit more" id="hMore">Tampilkan lebih banyak</button>' : '');
  }
  let hT;
  $('hq').addEventListener('input', () => { clearTimeout(hT); hT = setTimeout(cariDepan, 180); });
  $('hForm').addEventListener('submit', e => { e.preventDefault(); cariDepan(); });
  $('hBerlaku').addEventListener('change', () => homeSearch($('hq').value));
  if ($('hJenis')) $('hJenis').addEventListener('change', () => homeSearch($('hq').value));
  if ($('hTahun')) $('hTahun').addEventListener('input', () => { clearTimeout(hT); hT = setTimeout(() => homeSearch($('hq').value), 220); });
  $('hResults').addEventListener('click', e => { const b = e.target.closest('[data-dok]'); if (b) { bukaDok(b.dataset.dok); return; } if (e.target.id === 'hMore') homeSearch($('hq').value, 200); });

  /* ---------- Paket unduhan ---------- */
  const uk = n => n >= 1e6 ? (n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB';
  const jml = xs => xs.reduce((a, r) => a + r.ukuran, 0);
  const usang = r => { const t = terpasang(r.slug); return !!t && t.sha256 !== r.sha256; };
  const perlu = xs => xs.filter(r => !terpasang(r.slug) || usang(r));
  const isiPaket = p => p.isi.map(diKatalog).filter(Boolean);
  let sibuk = false, dibuka = new Set();
  // Paket pilihan sendiri: jenis peraturan dan rentang tahun.
  const PILIH = { jenis: '', dari: '', sampai: '' };
  const tahunDok = r => +(String(r.tahun || '').match(/\d{4}/) || [0])[0];
  const jenisDokumen = r => r.jenis_dokumen ? 'Putusan MK' : rbJenis(r);
  function renderPilih() {
    const semua = [...KAT.peraturan, ...KAT.putusan];
    const jenis = [...new Set(semua.map(jenisDokumen))];
    const tahun = [...new Set(semua.map(tahunDok).filter(Boolean))].sort((a, b) => b - a);
    const xs = semua.filter(r => (!PILIH.jenis || jenisDokumen(r) === PILIH.jenis) && (!PILIH.dari || tahunDok(r) >= +PILIH.dari) && (!PILIH.sampai || tahunDok(r) <= +PILIH.sampai));
    const kurang = perlu(xs);
    const sel = (k, kosong, isi) => '<span class="lm-s' + (PILIH[k] ? ' on' : '') + '"><select data-pilih="' + k + '" aria-label="' + kosong + '"><option value="">' + kosong + '</option>' + isi.map(v => '<option' + (String(v) === PILIH[k] ? ' selected' : '') + '>' + esc(v) + '</option>').join('') + '</select><svg class="ik" width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg></span>';
    $('pkPilih').innerHTML = '<h3>Pilih menurut jenis dan tahun</h3><div class="pk-saring">' + sel('jenis', 'Semua jenis', jenis) + sel('dari', 'Dari tahun', tahun) + sel('sampai', 'Sampai tahun', tahun) + '</div>'
      + (kurang.length ? '<button class="ai-go" type="button" data-unduh="' + esc(kurang.map(r => r.slug).join(' ')) + '">Unduh ' + kurang.length.toLocaleString('id-ID') + ' dokumen (' + uk(jml(kurang)) + ')</button>'
        : '<p class="ks">' + (xs.length ? 'Semua yang cocok sudah ada di komputer ini.' : 'Tidak ada yang cocok dengan pilihan ini.') + '</p>');
  }
  function renderPaket() {
    const baru = KAT.peraturan.filter(usang), kurang = perlu(KAT.peraturan);
    $('pkRingkas').textContent = DAFTAR.length + ' dari ' + KAT.peraturan.length + ' peraturan sudah ada di komputer ini.';
    $('pkAtas').innerHTML = (baru.length ? '<button class="ai-go" data-unduh="' + baru.map(r => r.slug).join(' ') + '">Perbarui ' + baru.length + ' peraturan</button>' : '')
      + (kurang.length > baru.length ? '<button class="' + (baru.length ? 'tb' : 'ai-go') + '" data-unduh="' + kurang.map(r => r.slug).join(' ') + '">Unduh semua (' + uk(jml(kurang)) + ')</button>' : '')
      + '<label class="tb">Pasang dari berkas<input type="file" id="pkBerkas" accept=".hukumapa,.zip"></label>'
      + '<button class="tb" id="pkSegar">Periksa pembaruan</button>'
      + (DAFTAR.length + PUTUSAN.length ? '<button class="tb" data-hapus-semua="ya">Hapus semua</button>' : '');
    renderPilih();
    const br = [...BARU].map(diKatalog).filter(Boolean);
    $('pkBaru').innerHTML = br.length ? '<h3>Aturan baru</h3><ul>' + br.map(r => '<li><span class="pk-j"><b>' + esc(r.singkatan) + '</b> ' + esc(r.judul) + '<small>' + (r.nomor ? 'Nomor ' + esc(r.nomor) + ' Tahun ' + esc(r.tahun) + ' · ' : '') + esc(r.perubahan || r.status) + ' · <a href="' + esc(r.pdf) + '">PDF resmi ↗</a></small></span><button class="tb" data-unduh="' + r.slug + '">Unduh</button></li>').join('') + '</ul>' + '<button class="tb" id="pkLihat">Tandai sudah dilihat</button>' : '';
    $('pkIsi').innerHTML = KAT.paket.filter(p => halaman === 'paket' && p.id === sub).map(p => {
      const xs = isiPaket(p), ada = xs.filter(r => terpasang(r.slug)), kur = perlu(xs);
      const pembaruan = kur.length && ada.length === xs.length;
      return '<details class="pk" data-p="' + esc(p.id) + '"' + ' open' + '><summary><span class="pk-n">' + esc(p.nama) + '</span><span class="pk-d">' + esc(p.deskripsi) + '</span>'
        + '<span class="pk-s">' + (ada.length === xs.length ? '<span class="badge b-ok">Terpasang</span>' : ada.length ? '<span class="badge b-chg">' + ada.length + ' dari ' + xs.length + ' terpasang</span>' : '') + '<small>' + xs.length + ' peraturan · ' + uk(jml(xs)) + '</small></span>'
        + '<span class="pk-b">' + (kur.length ? '<button class="ai-go" data-unduh="' + kur.map(r => r.slug).join(' ') + '">' + (pembaruan ? 'Perbarui' : ada.length ? 'Unduh sisanya' : 'Unduh') + '</button>' : '<button class="tb" data-hapus-paket="' + esc(p.id) + '">Hapus</button>') + '</span></summary>'
        + '<ul>' + xs.map(r => '<li><span class="pk-j"><b>' + esc(r.singkatan) + '</b> ' + esc(r.judul) + '<small>' + (r.nomor ? 'Nomor ' + esc(r.nomor) + ' Tahun ' + esc(r.tahun) + ' · ' : '') + esc(r.status) + ' · ' + uk(r.ukuran) + ' · <a href="' + esc(r.pdf) + '">PDF resmi ↗</a></small></span>'
          + (!terpasang(r.slug) ? '<button class="tb" data-unduh="' + r.slug + '">Unduh</button>'
            : (usang(r) ? '<button class="tb" data-unduh="' + r.slug + '">Perbarui</button>' : '<a class="tb" href="' + link(r.slug) + '">Baca</a>') + '<button class="tb" data-hapus="' + r.slug + '">Hapus</button>') + '</li>').join('') + '</ul></details>';
    }).join('');
    kunciTombol();
  }
  function kunciTombol() { document.querySelectorAll('[data-unduh],[data-hapus],[data-hapus-paket],[data-hapus-semua],#pkBerkas,#pkSegar,#stSimpan,#stBawaan').forEach(b => { b.disabled = sibuk; }); }
  async function kerja(f, ok) {
    if (sibuk) return false;
    if (!K.mulaiUnduh()) { pesan('Tunggu sampai pemasangan sebelumnya selesai.'); return false; }
    sibuk = true; kunciTombol();
    let hasil = true;
    try { terima(await f()); if (ok) pesan(typeof ok === 'function' ? ok() : ok); }
    catch (e) {
      hasil = false;
      try { terima(await invoke('muat')); } catch (e2) { /* pesan pertama sudah cukup */ }
      pesan(e, true);
    } finally {
      sibuk = false;
      K.selesaiUnduh(); K.sinkron('muat', window);
      kunciTombol(); if (halaman === 'belum' || halaman === 'banding') route();
    }
    return hasil;
  }
  const unduh = slug => kerja(() => invoke('unduh', { slug }), slug.length + (slug.every(s => diKatalog(s)?.jenis_dokumen) ? ' putusan' : slug.some(s => diKatalog(s)?.jenis_dokumen) ? ' dokumen' : ' peraturan') + ' sudah ada di komputer ini.');
  $('pkIsi').addEventListener('click', e => { if (e.target.closest('summary') && !e.target.closest('button,a')) e.preventDefault(); });
  $('pkIsi').addEventListener('toggle', e => { const id = e.target.dataset.p; if (id) e.target.open ? dibuka.add(id) : dibuka.delete(id); }, true);
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-unduh],[data-hapus],[data-hapus-paket],[data-hapus-semua]');
    if (!b) return;
    e.preventDefault();
    if (b.dataset.unduh) { if (await unduh(b.dataset.unduh.split(' ')) && (!$('belum').hidden || !$('rinci').hidden)) route(); return; }
    // Klik pertama meminta kepastian, klik kedua menghapus.
    if (!b.classList.contains('yakin')) { const asal = b.textContent; b.classList.add('yakin'); b.textContent = b.dataset.hapusSemua ? 'Yakin hapus ' + (DAFTAR.length + PUTUSAN.length) + ' dokumen?' : 'Yakin hapus?'; setTimeout(() => { if (b.isConnected) { b.classList.remove('yakin'); b.textContent = asal; } }, 4000); return; }
    if (b.dataset.hapusSemua) {
      const semua = [...DAFTAR, ...PUTUSAN].map(r => r.slug);
      kerja(() => invoke('hapus', { slug: semua }), semua.length + ' dokumen dihapus dari komputer ini. Semuanya bisa diunduh lagi kapan saja.');
      return;
    }
    let slug = [b.dataset.hapus];
    if (b.dataset.hapusPaket) {
      // Peraturan yang juga dipakai paket lain yang terpasang lengkap tidak ikut dihapus.
      const p = KAT.paket.find(x => x.id === b.dataset.hapusPaket);
      const lain = KAT.paket.filter(x => x !== p && isiPaket(x).every(r => terpasang(r.slug)));
      slug = p.isi.filter(s => terpasang(s) && !lain.some(x => x.isi.includes(s)));
      if (!slug.length) { pesan('Semua isi paket ini juga dipakai paket lain yang terpasang.'); return; }
    }
    kerja(() => invoke('hapus', { slug }), slug.length + (terpasang(slug[0])?.jenis_dokumen ? ' putusan' : ' peraturan') + ' dihapus dari komputer ini.');
  });
  $('pkAtas').addEventListener('click', e => { if (e.target.id === 'pkSegar') kerja(() => invoke('segarkan'), () => { const n = KAT.peraturan.filter(usang).length; return n ? n + ' peraturan punya versi baru.' : 'Semua peraturan sudah versi terbaru.'; }); });
  $('pkAtas').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const data = new Uint8Array(await f.arrayBuffer());
    let n = 0;
    kerja(async () => { n = await invoke('pasang_berkas', data); return invoke('muat'); }, () => n + ' dokumen dipasang dari ' + f.name + '.');
  });

  $('pkPilih').addEventListener('change', e => { const k = e.target.dataset.pilih; if (!k) return; PILIH[k] = e.target.value; renderPilih(); kunciTombol(); $('pkPilih').querySelector('[data-pilih="' + k + '"]').focus(); });
  $('pkBaru').addEventListener('click', e => { if (e.target.id !== 'pkLihat') return; BARU.clear(); simpanan.isi('hukumapa-katalog', KAT.peraturan.map(r => r.slug).join(' ')); renderPaket(); });

  /* ---------- Peraturan yang belum diunduh ---------- */
  function renderBelum(slug) {
    const r = diKatalog(slug);
    $('belumIsi').innerHTML = r
      ? '<h1>' + esc(r.singkatan) + ' belum diunduh</h1><p class="lead">' + esc(r.jenis_dokumen ? r.judul : r.jenis + (r.nomor ? ' Nomor ' + r.nomor + ' Tahun ' + r.tahun : '') + ' tentang ' + r.judul) + '. Setelah diunduh, teksnya bisa dibaca tanpa internet.</p><div class="pk-atas"><button class="ai-go" data-unduh="' + r.slug + '">Unduh (' + uk(r.ukuran) + ')</button><a class="tb" href="' + esc(r.pdf) + '">PDF resmi ↗</a></div>'
      : '<h1>Peraturan ini tidak ada di katalog</h1><p class="lead">Cari di <a href="#direktori">direktori</a> untuk membuka PDF resminya, atau <a href="#kontribusi">minta peraturannya</a>.</p>';
  }

  /* ---------- Setelan ---------- */
  function renderSetelan() {
    $('stAlamat').value = SUMBER;
    $('stKini').textContent = (UTAMA ? 'Ini alamat utama HukumApa di GitHub.' : 'Memakai alamat lain, bukan alamat utama HukumApa.') + ' Katalog terbit ' + (KAT.terbit || '?') + '.';
    $('stBawaan').hidden = UTAMA;
    $('stOto').checked = otomatis();
  }
  $('stForm').addEventListener('submit', e => { e.preventDefault(); kerja(() => invoke('atur_sumber', { alamat: $('stAlamat').value }), 'Sumber paket disimpan.'); });
  $('stOto').addEventListener('change', e => { simpanan.isi('hukumapa-otomatis', e.target.checked ? 'ya' : 'tidak'); if (e.target.checked) periksa(); });
  $('stBawaan').addEventListener('click', () => kerja(() => invoke('atur_sumber', { alamat: '' }), 'Kembali ke alamat utama.'));

  /* ---------- Versi baru aplikasi ---------- */
  // Pengunduhan baru dimulai sesudah pengguna menekan Perbarui. "Nanti" berlaku sampai aplikasi dibuka lagi.
  let aplBaru = null, aplNanti = '', aplJalan = false;
  async function periksaAplikasi(diminta) {
    if (aplJalan) return;
    let v;
    try { v = await invoke('periksa_aplikasi'); } catch (e) { if (diminta) pesan(e, true); return; }
    if (aplJalan) return;
    aplBaru = v;
    $('apl').hidden = !v || (!diminta && v.versi === aplNanti);
    if (!v) { if (diminta) pesan('HukumApa sudah versi terbaru.'); return; }
    $('aplJudul').textContent = 'HukumApa ' + v.versi + ' tersedia';
    K.kabarBaru();
    $('aplCatatan').textContent = (v.catatan ? v.catatan + ' ' : '') + 'Aplikasi akan tertutup sebentar lalu terbuka lagi. Peraturan yang sudah diunduh tetap ada.';
  }
  $('aplPeriksa').addEventListener('click', async e => { const b = e.currentTarget; b.disabled = true; await periksaAplikasi(true); b.disabled = false; });
  $('aplNanti').addEventListener('click', () => { aplNanti = aplBaru.versi; $('apl').hidden = true; });
  $('aplPasang').addEventListener('click', async () => {
    if (aplJalan) return;
    if (sibuk) { pesan('Tunggu sampai pemasangan peraturan selesai.'); return; }
    aplJalan = true; $('aplTombol').hidden = true; $('aplBar').hidden = false; $('aplBar').removeAttribute('value');
    $('aplJudul').textContent = 'Mengunduh HukumApa ' + aplBaru.versi + '…';
    try { await invoke('perbarui_aplikasi', { versi: aplBaru.versi }); }
    catch (e) { pesan(e, true); $('aplJudul').textContent = 'HukumApa ' + aplBaru.versi + ' tersedia'; }
    aplJalan = false; $('aplTombol').hidden = false; $('aplBar').hidden = true;
  });
  if (utama) TAURI.event.listen('unduhan-aplikasi', ({ payload: k }) => {
    if (k.jumlah) { $('aplBar').max = k.jumlah; $('aplBar').value = k.selesai; }
    if (k.jumlah && k.selesai >= k.jumlah) { $('aplJudul').textContent = 'Memasang HukumApa ' + aplBaru.versi + '…'; $('aplBar').removeAttribute('value'); }
  });

  /* ---------- Tautan keluar ---------- */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="http"]');
    if (!a) return;
    e.preventDefault();
    invoke('buka_resmi', { alamat: a.href }).catch(x => pesan(x, true));
  });

  function index(nodes, path, out) {
    for (const n of nodes) {
      if (n.jenis === 'pasal') out.push({ p: n, path, id: pid(n), teks: pasalTeks(n) });
      else index(n.isi || [], path.concat([{ jenis: n.jenis, nomor: n.nomor, judul: n.judul }]), out);
    }
  }
  // Lampiran yang sudah menjadi teks: l.bagian = butir berisi blok, seperti butir putusan. p.lampiran dan p.pdf hanya ada di ingatan.
  function indexLampiran(d, out) {
    for (const l of d.lampiran || []) for (const p of l.bagian || []) {
      p.lampiran = l.judul; p.pdf = l.pdf;
      out.push({ p, path: [{ jenis: 'lampiran', judul: l.judul }].concat(p.kelompok && p.kelompok !== p.nomor ? [{ jenis: 'lampiran', judul: p.kelompok }] : []), id: p.id, teks: pasalTeks(p) });
    }
  }
  const pid = p => p.id || 'pasal-' + p.nomor;
  // Letak pasal untuk hasil cari: BAB, Aturan Peralihan/Tambahan, atau naskah perubahan.
  const letak = x => x.path.filter(p => ['bab', 'aturan', 'perubahan', 'lampiran'].includes(p.jenis)).map(p => p.jenis === 'lampiran' ? p.judul : p.jenis === 'bab' && p.nomor ? 'BAB ' + p.nomor + ' · ' + p.judul : judulKapital(p.judul)).join(' · ');
  const judulKapital = t => String(t || '').toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase());
  // Sel tabel: teks saja, atau {t, k: jumlah kolom, b: jumlah baris} untuk sel gabungan.
  const selTeks = c => typeof c === 'string' ? c : c.t;
  function pasalTeks(p) {
    if (p.blok) return p.blok.map(b => b.gambar ? b.gambar + ' (gambar, lihat PDF resmi)' : b.tabel ? (b.judul ? b.judul + '\n' : '') + b.tabel.map(r => r.map(selTeks).filter(Boolean).join(' | ')).join('\n') : '  '.repeat(b.inden || 0) + (b.label ? b.label + ' ' : '') + b.teks).join('\n');
    const out = [];
    if (p.pembuka) out.push(p.pembuka);
    for (const c of p.perubahan || []) {
      out.push((c.no ? c.no + '. ' : '') + (c.instruksi || ''));
      for (const x of c.pasal || []) out.push('Pasal ' + x.nomor + '\n' + pasalTeks({ ayat: x.ayat }));
    }
    for (const a of p.ayat) {
      out.push((a.nomor ? '(' + a.nomor + ') ' : '') + a.teks);
      for (const h of a.huruf || []) {
        out.push('  ' + h.label + '. ' + h.teks);
        for (const g of h.angka || []) {
          out.push('    ' + g.label + '. ' + g.teks);
          for (const z of g.sub || []) out.push('      ' + z.label + ' ' + z.teks);
        }
      }
      if (a.penutup) out.push(a.penutup);
    }
    return out.join('\n');
  }
  function penjelasanTeks(p) {
    return (p.penjelasan || []).map(e => (e.label ? e.label + ': ' : '') + e.isi.map(b => b.subjudul || (b.butir ? b.butir + '. ' : '') + (b.teks || '')).join('\n')).join('\n');
  }

  /* ---------- Kepala ---------- */
  // Nama di kolom pasal yang sempit: singkatannya bila pendek (KUHP), selain itu nomornya (UU 13/2003).
  const namaRingkas = () => REG.singkatan.length <= 10 ? REG.singkatan : REG.jenis_dokumen ? REG.nomor : nomorPendek(REG);
  function renderHead() {
    const pdf = REG.pdf_resmi[0];
    $('pdfBtn').href = pdf.url; $('pdfBtn').title = 'Buka ' + pdf.judul + ' di situs resmi (perlu internet)';
    $('regTitle').textContent = REG.singkatan;
    const putusan = !!REG.jenis_dokumen;
    $('regSub').textContent = putusan ? 'Diucapkan ' + REG.tanggal : REG.daerah ? nomorPendek(REG) : REG.nomor ? REG.jenis + ' No. ' + REG.nomor + ' Tahun ' + REG.tahun : REG.jenis + ' · ' + REG.tahun;
    $('q').placeholder = 'Cari di ' + (putusan ? 'putusan' : REG.singkatan); $('q').title = putusan ? 'Kata, atau nomor seperti 3.15' : 'Kata, atau nomor pasal';
    $('lnPdf').href = pdf.url; $('lnRinci').hidden = putusan; $('lnRinci').href = '#rincian/' + curSlug;
    $('ckSemua').textContent = putusan ? 'Seluruh putusan' : 'Seluruh peraturan'; $('ckPjL').hidden = putusan;
    $('kbJ').textContent = REG.singkatan; $('psN').textContent = namaRingkas(); $('psN').title = REG.singkatan;
    $('regRinci').hidden = putusan; $('regRinci').href = '#rincian/' + curSlug;
  }

  /* ---------- Unduh & cetak ---------- */
  // Pasal yang ditawarkan = pasal yang sedang terbaca di layar.
  let cetakPasal = null;
  function bukaCetak(on) {
    $('cetakPanel').hidden = !on; $('unduhBtn').setAttribute('aria-expanded', on);
    if (!on) return;
    updateActive();
    cetakPasal = PASAL[activeIdx] || null;
    $('ckPasal').hidden = !cetakPasal;
    $('ckPasalTeks').textContent = cetakPasal ? sebut(cetakPasal.p) + ' saja' : '';
    $('cetakPanel').elements.isi.value = 'semua';
  }
  $('unduhBtn').addEventListener('click', () => bukaCetak($('cetakPanel').hidden));
  document.addEventListener('click', e => { if (!e.target.closest('#cetakPanel,#unduhBtn')) bukaCetak(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('cetakPanel').hidden) { bukaCetak(false); $('unduhBtn').focus(); } });
  addEventListener('hashchange', () => bukaCetak(false));
  $('cetakPanel').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.currentTarget, cetak = !!e.submitter && e.submitter.dataset.c === 'cetak';
    const tombol = f.querySelectorAll('button');
    tombol.forEach(b => { b.disabled = true; });
    pesan('Menyiapkan PDF…');
    try {
      const r = await invoke('buat_pdf', {
        slug: curSlug, pasal: f.elements.isi.value === 'pasal' && cetakPasal ? cetakPasal.id : null, penjelasan: $('ckPj').checked,
        tanggal: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }), cetak
      });
      bukaCetak(false);
      pesan(cetak ? 'PDF dibuka (' + r.halaman + ' halaman). Cetak dari sana dengan ' + (/Mac/.test(navigator.platform) ? '⌘P' : 'Ctrl+P') + '.' : 'Tersimpan di folder Unduhan: ' + r.nama + ' (' + r.halaman + ' halaman).');
    } catch (x) { pesan(x, true); }
    tombol.forEach(b => { b.disabled = false; });
  });

  /* ---------- Navigasi ---------- */
  const NAMA_ST = { ubah: 'Diubah', sisip: 'Disisipkan', cabut: 'Dicabut', mk: 'Putusan MK' };
  function stNav(n) {
    const v = n.versi && n.versi.length ? n.versi[n.versi.length - 1] : null, mk = akibatMK(n.riwayat || []);
    if (pengubah() || (REG.status && REG.status.berlaku === false)) return ['', ''];
    if (mk === 'batal') return ['cabut', 'Dibatalkan MK'];
    if (v && ST_VERSI[v.status] && ST_VERSI[v.status] !== 'ok') return [ST_VERSI[v.status], STATUS_VERSI[v.status]];
    if (['sebagian', 'syarat'].includes(mk)) return ['mk', NAMA_ST.mk];
    return !v && (n.riwayat || []).some(x => !x.efek) ? ['ubah', NAMA_ST.ubah] : ['', ''];
  }
  // Baris daftar: nomor pasal, awal bunyinya, dan statusnya bila bukan berlaku.
  function renderNav() {
    const cuplik = new Map(PASAL.map(x => [x.id, x.teks.replace(/\s+/g, ' ').slice(0, 110)]));
    const sec = (id, t) => '<a class="sec" href="' + esc(href(id)) + '">' + esc(t) + '</a>';
    const baris = n => {
      const id = pid(n), [k, t] = stNav(n), u = ubahUU(n);
      const subs = (n.perubahan || []).filter(c => c.no).map(c => '<a class="sub" href="' + esc(href(amdId(n, c))) + '">' + esc(c.no + '. ' + amdTarget(c)) + '</a>').join('');
      return '<a class="br pl' + (k === 'cabut' ? ' cabut' : '') + '" href="' + esc(href(id)) + '" data-p="' + esc(id) + '"><span class="br-a"><b>' + esc(sebut(n)) + '</b>' + (t ? '<em class="tx-' + k + '">' + esc(t) + '</em>' : '') + '</span><span class="br-b">' + esc(u ? 'Mengubah ' + u.teks : cuplik.get(id) || '') + '</span></a>' + (subs ? '<div class="subs">' + subs + '</div>' : '');
    };
    const jalan = nodes => (nodes || []).map(n => n.jenis === 'pasal' ? baris(n)
      : n.jenis === 'buku' ? '<div class="kp buku">Buku ' + esc(n.nomor + ', ' + judulKapital(n.judul)) + '</div>' + jalan(n.isi)
      : n.jenis === 'bab' || n.jenis === 'aturan' || n.jenis === 'perubahan' ? '<a class="kp" href="' + esc(href(babId(n))) + '"><b>' + esc(n.jenis === 'bab' && n.nomor ? 'Bab ' + n.nomor : judulKapital(n.judul)) + '</b>' + (n.status === 'dihapus' ? ' (dihapus)' : n.jenis === 'bab' && n.nomor ? ' ' + esc(judulKapital(n.judul)) : '') + '</a>' + jalan(n.isi)
      : '<div class="kk">' + esc((n.jenis === 'kelompok' ? '' : NAMA[n.jenis] + ' ' + n.nomor + ', ') + n.judul) + '</div>' + jalan(n.isi)).join('');
    let h = REG.konsideran ? sec('konsideran', 'Konsideran') : '';
    if (REG.pembukaan) h += sec('pembukaan', 'Pembukaan');
    if (REG.batang) h += '<a class="kp" href="' + href('batang') + '"><b>Batang Tubuh</b></a>' + REG.batang.map(baris).join('');
    if (REG.lampiran_utama) h += sec('lampiran-utama', 'Lampiran: ' + REG.lampiran_utama.singkat);
    h += jalan(REG.isi);
    if (REG.lampiran && REG.lampiran.length) h += sec('lampiran', 'Lampiran') + REG.lampiran.filter(l => l.bagian).map(l => kelompokLampiran(l).map(k => '<div class="kp"><b>' + esc(l.judul) + '</b> ' + esc(k.judul) + '</div>' + k.isi.map(baris).join('')).join('')).join('');
    if (REG.pengesahan) h += sec('pengesahan', 'Pengesahan');
    if (REG.penjelasan_umum && REG.penjelasan_umum.length) h += sec('penjelasan-umum', 'Penjelasan Umum');
    if (REG.lampiran_utama && REG.lampiran_utama.penjelasan_umum) h += sec('penjelasan-umum-lampiran', 'Penjelasan Umum ' + REG.lampiran_utama.singkat);
    $('nav').innerHTML = h; $('nav').scrollTop = 0;
    // Saringan hanya berguna bila sebagian pasal sudah dicabut.
    $('tbSaring').hidden = !$('nav').querySelector('.br.cabut'); $('tbSaring').setAttribute('aria-pressed', 'false'); $('reader').classList.remove('saring');
  }
  // Bagian lampiran yang berurutan dengan kelompok yang sama (BAB, Sasaran Strategis, tabel per daerah).
  function kelompokLampiran(l) {
    const out = [];
    for (const p of l.bagian) {
      const k = p.kelompok || l.judul;
      if (!out.length || out[out.length - 1].judul !== k) out.push({ judul: k, isi: [] });
      out[out.length - 1].isi.push(p);
    }
    return out;
  }
  $('nav').addEventListener('click', e => {
    const tg = e.target.closest('.pgrp .tg');
    if (tg) { const open = tg.closest('.pgrp').classList.toggle('open'); tg.setAttribute('aria-expanded', open); return; }
    const b = e.target.closest('.bab > button');
    if (b) { const open = b.parentElement.classList.toggle('open'); b.setAttribute('aria-expanded', open); return; }
    if (e.target.closest('a')) { clearSearch(); closeSide(); }
  });
  // Pasal yang mengubah UU lain (mis. Pasal 17 UU Cipta Kerja): "UU 26/2007 tentang Penataan Ruang".
  function ubahUU(p) {
    const c = (p.perubahan || []).find(c => c.target && (c.target.judul || c.target.peraturan));
    if (!c) return null;
    const t = c.target, tentang = (t.judul || '').split(' tentang ').slice(1).join(' tentang ');
    return { t, teks: (t.uu ? 'UU ' + t.uu : (t.peraturan ? regName(t.peraturan) : t.judul)) + (tentang ? ' tentang ' + tentang : '') };
  }
  /* ---------- Tingkat bukti ---------- */
  const TINGKAT = { manusia: 'Diperiksa manusia', otomatis: 'Diperiksa otomatis', belum: 'Belum ditinjau' };
  // Hasil pemeriksaan di katalog hanya berlaku untuk versi yang sama dengan yang terpasang.
  function buktiReg() {
    const t = terpasang(curSlug), k = diKatalog(curSlug);
    return (k && (!t || k.versi === t.versi) && k.bukti) || (t && t.bukti) || { tingkat: 'belum' };
  }
  function renderBukti() {
    const b = buktiReg(), tm = b.temuan || [], ada = b.tanggal ? ' pada ' + new Date(b.tanggal + 'T12:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    const ini = b.tingkat === 'manusia' ? 'Teks ini dibandingkan dengan PDF resmi oleh ' + b.oleh + ada + '. Cakupan: ' + b.lingkup + '.'
      : b.tingkat === 'otomatis' ? 'Program memeriksa teks ini' + ada + ' dan tidak menemukan ayat, huruf, atau angka yang terlompat, butir kosong, atau tanda salah baca yang lazim. Kalimatnya belum dibandingkan satu per satu dengan PDF resmi oleh manusia.'
      : tm.length ? 'Program menemukan ' + tm.length + ' tempat yang perlu dilihat manusia' + ada + '. Sebagian mungkin memang begitu di naskah aslinya, sebagian mungkin salah baca:' : 'Teks ini belum diperiksa.';
    return '<details class="bukti ' + esc(b.tingkat) + '"><summary>' + TINGKAT[b.tingkat] + (tm.length ? ' · ' + tm.length + ' tempat perlu dilihat' : '') + '</summary><p>' + esc(ini) + '</p>'
      + (tm.length ? '<ul>' + tm.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>' : '')
      + '<dl><dt>Diperiksa manusia</dt><dd>seseorang membandingkannya dengan PDF resmi.</dd><dt>Diperiksa otomatis</dt><dd>lolos pemeriksaan program saja.</dd><dt>Belum ditinjau</dt><dd>belum diperiksa, atau program menemukan hal yang belum dilihat manusia.</dd></dl></details>';
  }

  /* ---------- Isi ---------- */
  function renderContent() {
    const k = REG.konsideran;
    let h = '<header class="cover"><h1>' + esc(REG.judul) + '</h1>';
    h += '<div class="no">' + esc(REG.sebutan || REG.jenis + ' Nomor ' + REG.nomor + ' Tahun ' + REG.tahun) + '</div>';
    h += '<div class="ln">' + esc(REG.lembaran_negara) + '</div>';
    const st = REG.status || {}, putusan = !!REG.jenis_dokumen;
    if (putusan) h += '<div class="ln">Diucapkan ' + esc(REG.tanggal) + '</div><div class="card amar"><div class="lbl">' + esc(REG.hasil) + '</div>' + REG.ringkas.map(t => '<p>' + esc(t) + '</p>').join('') + '<p><a href="' + esc(href('amar')) + '">Baca bunyi amar lengkap →</a></p><small>Ringkasan ini dibuat HukumApa, bukan bagian dari putusan.</small></div>';
    else {
    h += '<div class="status"><span class="chip ' + (st.berlaku ? 'ok' : 'off') + '">' + (st.berlaku ? 'Berlaku' : 'Tidak berlaku') + '</span>';
    h += '<span class="chip">' + (REG.jumlah_pasal || PASAL.filter(x => !x.p.lampiran).length) + ' pasal</span>';
    if (st.catatan) h += '<span class="chip">' + esc(st.catatan) + '</span>';
    h += '</div>';
    if (!pengubah()) h += '<div class="legend" aria-label="Arti warna"><span class="lg st-ok">Berlaku</span><span class="lg st-ubah">Diubah</span><span class="lg st-sisip">Disisipkan</span><span class="lg st-cabut">Dicabut / dihapus / dibatalkan MK</span><span class="lg st-mk">Sebagian dibatalkan atau dimaknai MK</span></div>';
    h += renderBukti();
    }
    for (const u of st.perubahan || []) h += '<div class="amend"><b>Perubahan: </b>' + (u.slug && kenal(u.slug) ? '<a href="' + esc(link(u.slug)) + '">' + esc(u.peraturan) + '</a>' : esc(u.peraturan)) + (u.tanggal ? ' (' + esc(u.tanggal) + ')' : '') + '. ' + esc(u.catatan || '') + '</div>';
    if (REG.mengubah && REG.mengubah.length) {
      h += '<div class="amend"><b>' + esc(REG.label_mengubah || 'Undang-Undang ini mengubah:') + '</b><ul>' + REG.mengubah.map(m => '<li>' + targetLink(m.peraturan, m.bpk, m.judul) + (m.oleh ? ' <small>lewat ' + esc(m.oleh) + '</small>' : '') + '</li>').join('') + '</ul></div>';
    }
    h += '<div class="resmi"><p><b>Ini bukan naskah resmi.</b> ' + (REG.pdf_resmi.length > 1 ? 'Teks ini gabungan naskah asli dan perubahannya, disusun untuk memudahkan membaca.' : 'Teks ini disalin dari PDF agar mudah dibaca dan dicari.') + ' Untuk keperluan hukum, periksa PDF resminya:</p><ul>' + REG.pdf_resmi.map(p => '<li><a href="' + esc(p.url) + '">' + esc(p.judul) + ' ↗</a>' + (p.peran === 'pengubah' ? ' <small>pengubah</small>' : '') + '</li>').join('') + '</ul></div>';
    h += '</header>';

    if (REG.pembukaan) {
      h += '<section id="pembukaan"><div class="pembuka">PEMBUKAAN<br><small>(Preambule)</small></div><div class="card pembukaan">' + REG.pembukaan.map(t => '<p>' + esc(t) + '</p>').join('') + '</div></section>';
    }
    if (k) {
    h += '<section id="konsideran">';
    h += k.pembuka.map(t => '<div class="pembuka">' + esc(t) + '</div>').join('');
    const isi = t => t && String(t).trim(); const mnb = (k.menimbang || []).filter(isi), mng = (k.mengingat || []).filter(isi);
    h += '<div class="card"><div class="lbl">Menimbang</div>' + mnb.map((t, i) => '<div class="ay"><span class="n">' + (mnb.length > 1 ? 'abcdefghijklmnopqrstuvwxyz'[i] + '.' : '') + '</span><span>' + esc(t) + '</span></div>').join('') + '</div>';
    h += '<div class="card"><div class="lbl">Mengingat</div>' + mng.map((t, i) => '<div class="ay"><span class="n">' + (mng.length > 1 ? i + 1 + '.' : '') + '</span><span>' + esc(t) + '</span></div>').join('') + '</div>';
    h += (k.persetujuan || []).map(t => '<div class="pembuka" style="margin:6px 0">' + esc(t) + '</div>').join('');
    if (k.memutuskan) h += '<div class="card"><div class="lbl">Memutuskan</div><div class="ay"><span class="n"></span><span>Menetapkan: ' + esc(k.memutuskan) + '</span></div></div>';
    h += '</section>';
    }

    if (REG.batang) h += '<section id="batang"><div class="sec-t">Batang Tubuh</div>' + REG.batang.map(renderPasal).join('') + '</section>';
    const LU = REG.lampiran_utama;
    if (LU) {
      h += '<section id="lampiran-utama" class="lamp-h"><div class="sec-t">Lampiran</div><h2>' + esc(LU.judul) + '</h2>' + (LU.catatan ? '<div class="sec-s">' + esc(LU.catatan) + '</div>' : '');
      if (LU.menimbang && LU.menimbang.length) h += '<details class="card"><summary class="lbl">Menimbang dan Mengingat ' + esc(LU.singkat) + '</summary>' + LU.menimbang.map((t, i) => '<div class="ay"><span class="n">' + 'abcdefghijklmnop'[i] + '.</span><span>' + esc(t) + '</span></div>').join('') + (LU.mengingat || []).map(t => '<div class="ay"><span class="n">·</span><span>' + esc(t) + '</span></div>').join('') + '</details>';
      h += '</section>';
    }
    h += renderNodes(REG.isi);

    if (REG.penutup) h += '<div class="card"><div class="ay"><span class="n"></span><span>' + esc(REG.penutup) + '</span></div></div>';
    if (REG.lampiran && REG.lampiran.length) {
      h += '<section id="lampiran"><div class="sec-t">Lampiran</div>' + REG.lampiran.map(renderLampiran).join('') + '</section>';
    }
    const s = REG.pengesahan;
    if (s) {
      h += '<section id="pengesahan"><div class="sec-t">Pengesahan</div><div class="card sah">';
      for (const [lbl, x] of [['Disahkan', s.disahkan], ['Diundangkan', s.diundangkan]]) if (x) h += '<div>' + esc(lbl + ' di ' + x.tempat) + '<br>pada tanggal ' + esc(x.tanggal) + '<br>' + esc(x.jabatan) + '<b>' + esc(x.nama) + '</b></div>';
      h += '</div></section>';
    }
    if (REG.penjelasan_umum && REG.penjelasan_umum.length) {
      h += '<section id="penjelasan-umum"><div class="sec-t">Penjelasan Umum</div><div class="sec-s">Bagian dari Penjelasan atas ' + esc(/^Peraturan (Pemerintah|Presiden)$/.test(REG.jenis) ? REG.jenis : 'Undang-Undang') + ' ini</div><div class="card">' + REG.penjelasan_umum.map(t => '<p style="text-align:justify">' + esc(t) + '</p>').join('') + '</div></section>';
    }
    if (LU && LU.penjelasan_umum && LU.penjelasan_umum.length) h += '<section id="penjelasan-umum-lampiran"><div class="sec-t">Penjelasan Umum ' + esc(LU.singkat) + '</div><div class="card">' + LU.penjelasan_umum.map(t => '<p style="text-align:justify">' + esc(t) + '</p>').join('') + '</div></section>';
    h += '<p class="sec-s" style="margin-top:40px">' + esc(REG.sumber || '') + '</p>';
    $('content').innerHTML = h;
    pasalEls = PASAL.map(x => document.getElementById(x.id)); tahan = ''; hitungAktif();
    setupVersions();
    pasangSemuaTanda();
  }
  const VER_DIFF_CACHE = new WeakMap();
  $('content').addEventListener('click', e => {
    const b = e.target.closest('.pj-btn');
    if (b) {
      const open = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', open);
      $(b.getAttribute('aria-controls')).hidden = !open;
      return;
    }
    const cp = e.target.closest('.cp');
    if (cp && cp.dataset.cp) { const f = COPY.get(cp.dataset.cp); if (f) salin(f(), cp); return; }
    const vd = e.target.closest('.ver-diff');
    if (vd) {
      const ver = vd.closest('.ver'), on = vd.getAttribute('aria-pressed') !== 'true';
      vd.setAttribute('aria-pressed', String(on));
      toggleVerDiff(ver, on);
      return;
    }
    const kt = e.target.closest('.ver-kt');
    if (kt) { kt.setAttribute('aria-expanded', String(kt.closest('.ver').classList.toggle('ket'))); return; }
    const lk = e.target.closest('.ver-lk');
    if (lk) { const w = lk.closest('.ver'), n = w.querySelectorAll('.ver-slide').length - 1, i = verIndex(w.querySelector('.ver-track')); verGo(w, i === n ? -1 : n - i); return; }
    const v = e.target.closest('.ver-btn');
    if (v) verGo(v.closest('.ver'), +v.dataset.d);
  });

  // l.bagian = teksnya, l.berkas = [{nama, url}] PDF resminya. Tanpa keduanya, tautannya ke PDF utama.
  function renderLampiran(l) {
    const berkas = l.pdf ? [{ nama: 'Buka PDF resmi ' + l.judul, url: l.pdf }] : l.berkas || [{ nama: 'Buka PDF resmi peraturan ini', url: REG.pdf_resmi[0].url }];
    const tautan = '<p class="lp-b">' + berkas.map(b => '<a href="' + esc(b.url) + '">' + esc(b.nama) + ' ↗</a>').join('') + '</p>';
    const gambar = (l.bagian || []).some(p => p.blok.some(b => b.gambar));
    let h = '<div class="card lp"><p><b>' + esc(l.judul) + '.</b> ' + esc(l.isi) + '</p>' + (l.catatan ? '<p class="lp-k">' + esc(l.catatan) + '</p>' : '')
      + (l.bagian ? (gambar ? '<p class="lp-k">Gambar tidak disalin. Tautannya membuka halaman aslinya di PDF resmi.</p>' : '') : '<p class="lp-k">Isi lampiran ini belum diubah menjadi teks. Baca di PDF resminya (perlu internet):</p>') + tautan + '</div>';
    if (l.bagian) h += kelompokLampiran(l).map(k => '<div class="bab-h"><div class="k">' + esc(l.judul.toUpperCase()) + '</div><h2>' + esc(k.judul) + '</h2></div>' + k.isi.map(renderPasal).join('')).join('');
    return h;
  }
  function renderNodes(nodes) {
    return nodes.map(n => {
      if (n.jenis === 'pasal') return renderPasal(n);
      let h;
      if (n.jenis === 'buku') h = '<div class="buku-h"><div class="k">' + esc('BUKU ' + n.nomor.toUpperCase()) + '</div><h2>' + esc(n.judul) + '</h2></div>';
      else if (n.jenis === 'bab' || n.jenis === 'aturan' || n.jenis === 'perubahan') h = babHead(n);
      else if (n.jenis === 'kelompok') h = '<div class="bag-h" id="' + esc(n.id) + '"><h3>' + esc(n.judul) + '</h3></div>';
      else if (n.jenis === 'bagian') h = '<div class="bag-h"><div class="k">' + esc('BAGIAN ' + n.nomor.toUpperCase()) + '</div><h3>' + esc(n.judul) + '</h3></div>';
      else h = '<div class="par-h"><div class="k">' + esc('PARAGRAF ' + n.nomor) + '</div><h4>' + esc(n.judul) + '</h4></div>';
      if (n.judul_lama) h += '<div class="ver-note">Judul diubah' + (n.perubahan ? ' oleh ' + esc(n.perubahan.oleh) : '') + '. Judul lama: “' + esc(n.judul_lama) + '”.' + (n.perubahan && n.perubahan.tautan ? ' <a href="#' + esc(n.perubahan.tautan) + '">Lihat ketentuan pengubahnya →</a>' : '') + '</div>';
      return h + renderNodes(n.isi || []) + babTail(n);
    }).join('');
  }

  // Judul BAB, Aturan Peralihan/Tambahan, atau satu naskah perubahan. n.catatan, n.asli (bunyi naskah asli), n.tautan,
  // n.pengantar dan n.penutup (naskah perubahan).
  const babId = n => n.id || (n.jenis === 'bab' && n.nomor ? 'bab-' + n.nomor : 'bag-' + String(n.judul).toLowerCase().replace(/[^a-z0-9]+/g, '-'));
  function babHead(n) {
    const k = n.jenis === 'bab' && n.nomor ? 'BAB ' + n.nomor : n.jenis === 'perubahan' ? 'NASKAH PERUBAHAN' : '';
    let h = '<div class="bab-h' + (n.status === 'dihapus' ? ' off' : '') + '" id="' + esc(babId(n)) + '">' + (k ? '<div class="k">' + esc(k) + '</div>' : '') + '<h2>' + esc(n.judul) + '</h2>' + (n.sub ? '<div class="bab-s">' + esc(n.sub) + '</div>' : '') + '</div>';
    if (n.catatan || n.asli) {
      h += '<div class="ver-note">' + esc(n.catatan || '') + (n.tautan ? ' <a href="#' + esc(n.tautan) + '">Lihat naskah perubahannya →</a>' : '');
      if (n.asli && n.asli.length) h += '<details class="asli"><summary>Bunyi naskah asli 1945</summary>' + n.asli.map(t => '<p>' + esc(t) + '</p>').join('') + '</details>';
      h += '</div>';
    }
    if (n.pengantar) h += '<div class="card">' + n.pengantar.map(t => '<p class="pgt">' + esc(t) + '</p>').join('') + '</div>';
    return h;
  }
  function babTail(n) {
    return n.penutup && n.penutup.length ? '<div class="card ptp">' + n.penutup.map(t => '<p>' + esc(t) + '</p>').join('') + '</div>' : '';
  }

  // Versi pasal: p.versi = [{label, sumber, berlaku, status, ayat, penjelasan?, catatan?}], urut dari paling lama ke paling baru.
  // p.ayat selalu sama dengan versi terakhir (dipakai pencarian).
  const ST_VERSI = { asli: 'ok', diubah: 'ubah', disisipkan: 'sisip', dicabut: 'cabut', dihapus: 'cabut', dimaknai: 'mk', sebagian: 'mk', dibatalkan: 'cabut' };
  const STATUS_VERSI = { asli: 'Asli', diubah: 'Diubah', dicabut: 'Dicabut', dihapus: 'Dihapus', disisipkan: 'Disisipkan', dimaknai: 'Dimaknai MK', sebagian: 'Sebagian dibatalkan MK', dibatalkan: 'Dibatalkan MK' };
  // Versi yang lahir dari putusan MK, bukan dari undang-undang pengubah. `sumber`-nya sama dengan `oleh` di riwayat pasal.
  const versiMK = v => ['dimaknai', 'sebagian', 'dibatalkan'].includes(v.status);
  const versiMati = v => ['dicabut', 'dihapus', 'dibatalkan'].includes(v.status) && !(v.ayat || []).length;
  const TANDA = ['', 'Perubahan Pertama', 'Perubahan Kedua', 'Perubahan Ketiga', 'Perubahan Keempat'];
  const tandaHtml = t => t && t.length ? ' <sup class="tanda" title="' + esc(t.map(k => TANDA[k]).join(' dan ')) + '">' + esc(t.map(k => '*'.repeat(k)).join('/') + ')') + '</sup>' : '';
  // Status tiap ayat/huruf dibanding versi sebelumnya: '' (tetap), 'ubah', 'sisip', 'cabut'.
  const DIHAPUS = /^\(?(?:dihapus|dibatalkan MK)\)?\.?$/i;
  const sama = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function stBanding(x, prevList, key, i) {
    if (x && DIHAPUS.test(String(x.teks || '').trim())) return 'cabut';
    if (!prevList) return '';
    const k = x[key];
    const q = k != null && k !== '' ? prevList.find(y => String(y[key]) === String(k)) : prevList[i];
    if (!q) return 'sisip';
    return sama(x, q) ? '' : 'ubah';
  }
  const stCls = st => st ? ' st-' + st : '';
  // Peta nomor pasal peraturan aktif (huruf kecil -> entri PASAL) untuk tautan silang & pratinjau.
  function petaPasalAktif() {
    if (REG._pmap) return REG._pmap;
    const m = new Map();
    for (const x of PASAL) {
      if (x.p && x.p.nomor && !x.p.lampiran) {
        const k = String(x.p.nomor).toLowerCase();
        if (!m.has(k)) m.set(k, x);
      }
    }
    REG._pmap = m;
    return m;
  }
  // "Pasal 46 Undang-Undang Nomor 40 Tahun 2004" adalah pasal peraturan lain, jadi tidak boleh ditautkan ke pasal di sini.
  // `sisa`: teks sesudah "Pasal X". Rincian dan pasal lain dalam deretan yang sama dilewati dulu.
  const RINCIAN = '(?:(?:ayat|huruf|angka|butir)\\s+)?(?:\\(\\d+[a-z]?\\)|\\d+[a-z]?|[a-z])(?![A-Za-z0-9])';
  const PASAL_LAIN = new RegExp('^(?:\\s+(?:ayat|huruf|angka|butir)\\s+(?:\\(\\d+[a-z]?\\)|\\d+[a-z]?|[a-z])(?![A-Za-z0-9])'
    + '|(?:\\s*,\\s*(?:(?:dan\\/atau|dan|atau)\\s+)?|\\s+(?:dan\\/atau|dan|atau|sampai\\s+dengan|juncto|jo\\.?)\\s+)(?:Pasal\\s+\\d+[A-Za-z]?(?![A-Za-z0-9])|' + RINCIAN + '))*'
    + '\\s+(?:(?:dalam|pada|dari)\\s+)?(?:<a\\b[^>]*>)?(?:(?:Undang-Undang|Peraturan|Keputusan|Kitab|Ordonansi|Konvensi|UU|PP|Perppu|Perpu|Perpres)(?:\\s+(?!ini\\b)|$)|KUH[A-Z])', 'i');
  function milikPeraturanLain(sisa) {
    if (!PASAL_LAIN.test(sisa)) return false;
    const m = sisa.match(/(?:Nomor|No\.?)\s+(\d+)\s+Tahun\s+(\d{4})/i);
    // Peraturan yang sedang dibaca kadang menyebut dirinya sendiri dengan nomor lengkap.
    return !(m && m[1] === String(REG.nomor) && m[2] === String(REG.tahun) && !/<a\b/.test(sisa.slice(0, m.index)));
  }
  // Ubah rujukan "Pasal X" dan "UU/PP/Perpres Nomor X Tahun Y" di teks yang sudah di-escape menjadi tautan halus.
  function tautanSilang(escapedHtml) {
    if (!REG || REG.jenis_dokumen) return escapedHtml;
    const pmap = petaPasalAktif();
    let out = escapedHtml.replace(/\b(Undang-Undang|UU|Peraturan Pemerintah|PP|Peraturan Presiden|Perpres)\s+(?:Nomor|No\.?)\s+(\d+)\s+Tahun\s+(\d{4})\b/g, (all, jRaw, no, th) => {
      const j = /Pemerintah/i.test(jRaw) || jRaw === 'PP' ? 'Peraturan Pemerintah' : /Presiden/i.test(jRaw) || jRaw === 'Perpres' ? 'Peraturan Presiden' : 'Undang-Undang';
      const target = KAT.peraturan.find(r => r.jenis === j && String(r.nomor) === no && String(r.tahun) === th);
      if (!target || target.slug === curSlug) return all;
      return '<a class="xref" href="' + esc(link(target.slug)) + '" data-xslug="' + esc(target.slug) + '">' + all + '</a>';
    });
    out = out.replace(/(<a\b[^>]*>.*?<\/a>)|\b(Pasal\s+(\d+[A-Za-z]?)(?:\s+ayat\s+\(\d+\))?)(?![A-Za-z0-9])/g, (all, tag, frasa, no, letak, utuh) => {
      if (tag) return tag;
      if (milikPeraturanLain(utuh.slice(letak + all.length, letak + all.length + 600))) return all;
      const target = pmap.get(no.toLowerCase());
      if (!target) return all;
      return '<a class="xref" href="' + esc(href(target.id)) + '" data-xslug="' + esc(curSlug) + '" data-xpasal="' + esc(target.id) + '">' + frasa + '</a>';
    });
    return out;
  }
  // Diff tingkat kata (LCS ringan) untuk mode "Bandingkan" pada riwayat versi pasal.
  function diffKata(lama, baru) {
    const a = String(lama || '').split(/(\s+)/), b = String(baru || '').split(/(\s+)/);
    if (a.length * b.length > 160000) return '<del class="df-del">' + esc(lama) + '</del> <ins class="df-ins">' + esc(baru) + '</ins>';
    const m = a.length, n = b.length, dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
    for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    let i = 0, j = 0, out = '', del = '', ins = '';
    const flush = () => {
      if (del) { out += '<del class="df-del">' + esc(del) + '</del>'; del = ''; }
      if (ins) { out += '<ins class="df-ins">' + esc(ins) + '</ins>'; ins = ''; }
    };
    while (i < m && j < n) {
      if (a[i] === b[j]) { flush(); out += esc(a[i]); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { del += a[i++]; }
      else { ins += b[j++]; }
    }
    while (i < m) del += a[i++];
    while (j < n) ins += b[j++];
    flush();
    return out.replace(/\n/g, '<br>');
  }
  // `mk`: versi hasil putusan MK; bagian yang berubah memakai warna MK, bukan warna "diubah" atau "disisipkan".
  function renderAyat(ayat, prev, modeDiff = false, mk = false) {
    const stCls = st => st ? ' st-' + (mk && st !== 'cabut' ? 'mk' : st) : '';
    // Tingkat: ayat > huruf > angka > sub > sub2. Label "a" atau "1" diberi titik; label yang sudah berakhiran ")" atau "." dibiarkan.
    const lb = l => esc(l) + (/[.)]$/.test(String(l)) ? '' : '.');
    const pad = n => '<span></span>'.repeat(n);
    const fmt = (teks, teksLama) => modeDiff && teksLama != null && teksLama !== teks ? diffKata(teksLama, teks) : tautanSilang(esc(teks).replace(/\n/g, '<br>'));
    const row = (lvl, label, teks, st, teksLama) => '<div class="ay l' + lvl + stCls(st) + '">' + pad(lvl) + '<span class="n">' + lb(label) + '</span><span>' + fmt(teks, teksLama) + '</span></div>';
    const pen = (lvl, t) => t ? '<div class="ay l' + lvl + '">' + pad(lvl) + '<span></span><span>' + tautanSilang(esc(t)) + '</span></div>' : '';
    let h = '';
    ayat.forEach((a, ia) => {
      const sa = stBanding(a, prev, 'nomor', ia);
      const pa = prev && sa === 'ubah' ? (a.nomor != null ? prev.find(y => String(y.nomor) === String(a.nomor)) : prev[ia]) : null;
      const aTeksSama = pa && pa.teks === a.teks;
      h += '<div class="ay' + stCls(sa === 'ubah' && aTeksSama ? '' : sa) + '"><span class="n">' + (a.nomor ? '(' + a.nomor + ')' : '') + '</span><span>' + fmt(a.teks, pa && !aTeksSama ? pa.teks : null) + tandaHtml(a.tanda) + '</span></div>';
      (a.huruf || []).forEach((x, ix) => {
        const sx = sa === 'sisip' ? '' : sa === 'ubah' && pa ? stBanding(x, pa.huruf || [], 'label', ix) : DIHAPUS.test(String(x.teks || '').trim()) ? 'cabut' : '';
        const px = pa && sx === 'ubah' ? (pa.huruf || []).find(y => String(y.label) === String(x.label)) : null;
        h += row(1, x.label, x.teks, sx, px && px.teks !== x.teks ? px.teks : null);
        for (const g of x.angka || []) {
          h += row(2, g.label, g.teks);
          for (const z of g.sub || []) {
            h += row(3, z.label, z.teks);
            for (const w of z.sub2 || []) h += row(4, w.label, w.teks);
            h += pen(3, z.penutup);
          }
          h += pen(2, g.penutup);
        }
        h += pen(1, x.penutup);
      });
      if (a.penutup) h += '<div class="ay"><span></span><span>' + tautanSilang(esc(a.penutup)) + '</span></div>';
    });
    return h;
  }

  const PJ_LBL = { ubah: 'diubah', sisip: 'baru', cabut: 'dicabut' };
  function renderPenjelasan(pj, pid, st, prev) {
    let h = '<button class="pj-btn' + stCls(st) + '" aria-expanded="false" aria-controls="' + esc(pid) + '"><span>▶</span> Penjelasan' + (st ? ' <em>(' + PJ_LBL[st] + ')</em>' : '') + '</button><div class="pj' + stCls(st) + '" id="' + esc(pid) + '" hidden>';
    for (const e of pj) {
      const se = st === 'ubah' && prev ? (prev.find(q => q.label === e.label) ? (sama(prev.find(q => q.label === e.label), e) ? '' : 'ubah') : 'sisip') : '';
      if (e.label) h += '<div class="pl' + stCls(se) + '">' + esc(e.label) + (se ? ' <em>(' + PJ_LBL[se] + ')</em>' : '') + '</div>';
      for (const b of e.isi) {
        if (b.subjudul) h += '<div class="sj">' + esc(b.subjudul) + '</div>';
        else if (b.butir) h += '<p class="bt"><span>' + esc(b.butir) + '.</span><span>' + esc(b.teks) + '</span></p>';
        else h += '<p' + (b.teks === 'Cukup jelas.' ? ' class="cj"' : '') + '>' + esc(b.teks) + '</p>';
      }
    }
    return h + '</div>';
  }
  // Keterangan di atas bunyi pasal: "Diubah oleh UU 1/2026. Lihat bunyi lama".
  const uuPendek = t => String(t).replace(/\b(UU|PP|Perpres|Perppu) (?:No\.|Nomor) (\d+[A-Z]?) Tahun (\d{4})/g, '$1 $2/$3');
  function verLabel(v, i, n) {
    const st = STATUS_VERSI[v.status] || v.status || 'Versi ' + (i + 1), kapan = v.berlaku ? (versiMK(v) ? ', diucapkan ' : ', berlaku ') + v.berlaku : '';
    return uuPendek((v.status === 'asli' ? 'Bunyi asli' + (v.sumber ? ' dalam ' + v.sumber : '') : st + (v.sumber ? (versiMK(v) ? ' lewat ' : ' oleh ') + v.sumber : '')) + kapan + '.');
  }
  // Rujukan kutipan: "Pasal 17 angka 29 Lampiran Undang-Undang Nomor 6 Tahun 2023 tentang ..."
  const COPY = new Map();
  function rujukan() {
    if (/Dasar/.test(REG.jenis || '') && REG.judul) return REG.judul;
    const dasar = (REG.lampiran_utama ? 'Lampiran ' : '') + (REG.daerah ? REG.sebutan : REG.jenis + (REG.nomor ? ' Nomor ' + REG.nomor + ' Tahun ' + REG.tahun : ' Tahun ' + REG.tahun)) + (REG.judul ? ' tentang ' + REG.judul : '');
    const perub = (REG.status && REG.status.perubahan || []).filter(u => u.peraturan && !/Putusan MK/i.test(u.peraturan) && !/Mencabut/i.test(u.catatan || ''));
    if (perub.length && !/Perubahan/i.test(REG.judul || '')) {
      return dasar + ' (sebagaimana terakhir diubah oleh ' + perub[perub.length - 1].peraturan + ')';
    }
    return dasar;
  }
  // b.kepala = jumlah baris judul kolom. Sel yang memenuhi semua kolom adalah judul kelompok baris.
  function renderTabel(b) {
    const lebar = Math.max(...b.tabel.map(r => r.reduce((n, c) => n + (c.k || 1), 0))), kepala = b.kepala || 0;
    const baris = (r, i) => '<tr>' + r.map((c, j) => {
      const t = selTeks(c), tag = i < kepala ? 'th' : 'td';
      const cls = i < kepala ? '' : c.k === lebar ? 'jd' : j && /^[<≥≤(]?\d[\d.,]*\)?$/.test(t) ? 'ang' : '';
      const isi = t.includes('\n') ? t.split('\n').map(x => '<span class="br' + (/^(•|\w{1,2}\.) /.test(x) ? ' bt' : '') + '">' + esc(x) + '</span>').join('') : esc(t);
      return '<' + tag + (cls ? ' class="' + cls + '"' : '') + (c.k > 1 ? ' colspan="' + c.k + '"' : '') + (c.b > 1 ? ' rowspan="' + c.b + '"' : '') + '>' + isi + '</' + tag + '>';
    }).join('') + '</tr>';
    return (b.judul ? '<p class="tb-j">' + esc(b.judul) + '</p>' : '') + '<div class="tb-w" tabindex="0"><table class="tb-p">'
      + (kepala ? '<thead>' + b.tabel.slice(0, kepala).map(baris).join('') + '</thead>' : '') + '<tbody>' + b.tabel.slice(kepala).map((r, i) => baris(r, i + kepala)).join('') + '</tbody></table></div>';
  }
  // Isi satu butir putusan: alinea berlabel atau tidak, dan tabel.
  function renderBlok(b) {
    if (b.tabel) return renderTabel(b);
    if (b.gambar) return '<p class="bl gbr"><span>' + esc(b.gambar) + '</span><a href="' + esc(b.url) + '">Lihat gambarnya di PDF resmi, hlm. ' + b.hal + ' ↗</a></p>';
    return '<p class="bl' + (b.label ? ' lb' : '') + (b.tengah ? ' tg' : '') + (b.tebal ? ' tb-l' : '') + '"' + (b.inden ? ' style="--i:' + b.inden + '"' : '') + '>' + (b.label ? '<span class="n">' + esc(b.label) + '</span><span>' + esc(b.teks) + '</span>' : esc(b.teks)) + '</p>';
  }
  const cpBtn = key => '<button class="cp" data-cp="' + esc(key) + '" aria-label="Salin untuk dikutip">Salin</button>';
  async function salin(text, btn) {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
      ta.remove();
    }
    btn.textContent = ok ? 'Tersalin' : 'Gagal menyalin'; btn.classList.toggle('ok', ok);
    setTimeout(() => { btn.textContent = 'Salin'; btn.classList.remove('ok'); }, 1800);
  }
  /* ---------- Putusan MK pada pasal ---------- */
  // efek: batal | sebagian | syarat. usang = pasal diubah sesudah putusan, jadi bunyi sekarang belum tentu yang diuji.
  const MK = { batal: 'Dibatalkan MK', sebagian: 'Sebagian dibatalkan MK', syarat: 'Dimaknai MK', usang: 'Pernah diuji MK' };
  const MK_DASAR = {
    putusan: 'Amar dibaca dari PDF putusan di situs MK.', ikhtisar: 'Amar dibaca dari ikhtisar putusan di situs MK.', risalah: 'Amar dibaca dari risalah sidang pengucapan putusan di situs MK.',
    anotasi: 'Amar dibaca dari buku Anotasi undang-undang terbitan MK.', resmi: 'Dicatat dari sumber resmi; berkas putusannya belum ditautkan.', belum: 'Belum dicocokkan dengan naskah putusan.' };
  const akibatMK = r => { const ada = r.filter(x => x.efek).map(x => x.usang ? 'usang' : x.efek); return Object.keys(MK).find(k => ada.includes(k)) || ''; };
  const mkCls = k => k === 'batal' ? ' st-cabut' : ' st-mk';
  // Satu catatan bisa menyebut lebih dari satu putusan. Yang sudah ada di katalog putusan dibuka di dalam HukumApa.
  function putusanDiHukumApa(oleh) {
    const nomor = [...new Set(String(oleh || '').match(/\d+(?:-\d+)*\/PUU-[IVXLC]+\/\d{4}/g) || [])];
    const ada = nomor.map(n => KAT.putusan.find(r => r.nomor === n)).filter(Boolean);
    return ada.map(r => '<a href="' + esc(link(r.slug)) + '">Baca putusan ' + (nomor.length > 1 ? esc(r.nomor) + ' ' : '') + 'di HukumApa →</a> ').join('');
  }
  function renderRiwayat(x) {
    let h = '<div class="riwayat' + (x.efek ? mkCls(x.usang ? 'usang' : x.efek) : '') + '"><b>' + esc(x.efek ? MK[x.usang ? 'usang' : x.efek] : x.jenis) + '</b> ' + (x.efek ? 'lewat ' : 'oleh ') + esc(x.oleh) + (x.tanggal ? ' (' + esc(x.tanggal) + ')' : '') + (x.catatan ? '. ' + esc(x.catatan) : '');
    if (x.usang) h += '<p>Pasal ini diubah sesudah putusan itu. Bunyi sekarang bisa berbeda dari yang diuji MK.</p>';
    if (x.efek) h += '<small>' + putusanDiHukumApa(x.oleh) + (x.tautan ? '<a href="' + esc(x.tautan) + '">Buka ' + ({ risalah: 'risalah sidang', ikhtisar: 'ikhtisar putusan', anotasi: 'buku Anotasi' }[x.dasar] || 'putusan') + ' di situs MK ↗</a> ' : '') + esc(MK_DASAR[x.dasar] || MK_DASAR.belum) + '</small>';
    return h + '</div>';
  }
  // p.uji = putusan MK yang menolak permohonan. Bunyi pasal tidak berubah, jadi dicatat terpisah dari riwayat.
  const renderUji = x => '<div class="riwayat"><b>Diuji MK, permohonan ditolak</b> lewat ' + esc(x.oleh) + (x.tanggal ? ' (' + esc(x.tanggal) + ')' : '') + (x.catatan ? '. ' + esc(x.catatan) : '') + '<small>' + putusanDiHukumApa(x.oleh) + (x.tautan ? '<a href="' + esc(x.tautan) + '">Buka putusan di situs MK ↗</a> ' : '') + esc(MK_DASAR[x.dasar] || MK_DASAR.belum) + '</small></div>';
  function renderPasal(p) {
    const id = pid(p);
    if (p.blok) {
      COPY.set(id, () => p.lampiran ? p.lampiran + ' ' + rujukan().replace(/^Lampiran /, '') + ', ' + p.nomor + '\n\n' + pasalTeks(p) : REG.sebutan + ', ' + (p.nomor[0] === '[' ? 'paragraf ' : 'bagian ') + p.nomor + '\n\n' + pasalTeks(p));
      const url = (p.pdf || REG.pdf_resmi[0].url) + '#page=' + p.hal;
      return '<article class="pasal putusan' + (p.blok.some(b => b.tabel && b.tabel[0].reduce((n, c) => n + (c.k || 1), 0) > 6) ? ' lebar' : '') + '" id="' + esc(id) + '"><div class="no"><a href="' + esc(href(id)) + '">' + esc(p.nomor) + '</a>' + cpBtn(id) + alatPasal(id) + '<a class="hal" href="' + esc(url) + '" title="Buka halaman ini di PDF resmi (perlu internet)">PDF hlm. ' + esc(p.hal) + ' ↗</a></div>' + p.blok.map(renderBlok).join('') + '</article>';
    }
    COPY.set(id, () => 'Pasal ' + p.nomor + (p.id && p.id.startsWith('batang-') ? ' ' + rujukan().replace(/^Lampiran /, '') : ' ' + rujukan()) + '\n\n' + pasalTeks(p));
    const r = p.riwayat || [];
    const V = p.versi && p.versi.length > 1 ? p.versi : null;
    const last = p.versi && p.versi.length ? p.versi[p.versi.length - 1] : null;
    const lastUU = p.versi ? p.versi.filter(v => !versiMK(v)).pop() : null;
    const mk = akibatMK(r), stV = last ? ST_VERSI[last.status] || 'ok' : 'ok';
    const stP = pengubah() ? '' : REG.status && REG.status.berlaku === false || mk === 'batal' ? 'cabut' : stV !== 'ok' ? stV : mk && mk !== 'usang' ? 'mk' : r.some(x => !x.efek) && !last ? 'ubah' : 'ok';
    let h = '<article class="pasal' + stCls(stP) + '" id="' + esc(id) + '"><div class="no"><a href="' + esc(href(id)) + '">Pasal ' + esc(p.nomor) + '</a>' + cpBtn(id) + alatPasal(id);
    if (lastUU && lastUU.status !== 'asli') h += '<span class="tag' + stCls(stP === 'mk' ? ST_VERSI[lastUU.status] : stP) + '">' + esc(STATUS_VERSI[lastUU.status] || lastUU.status) + '</span>';
    else if (r.some(x => !x.efek)) h += '<span class="tag' + stCls(stP) + '">' + esc(r.filter(x => !x.efek).pop().jenis || 'Diubah') + '</span>';
    else if (stP === 'ok') h += '<span class="tag st-ok">Berlaku</span>';
    if (mk) h += '<span class="tag' + mkCls(mk) + '">' + MK[mk] + '</span>';
    if (stP === 'cabut' && REG.status && REG.status.berlaku === false) h += '<span class="tag st-cabut">' + (REG.jenis === 'Peraturan Pemerintah' ? 'PP' : REG.jenis === 'Peraturan Presiden' ? 'Perpres' : 'UU') + ' dicabut</span>';
    h += '</div>';
    if (V) {
      h += '<div class="ver" data-pid="' + esc(id) + '"><div class="ver-bar"><span class="ver-lbl" aria-live="polite">' + esc(verLabel(last, V.length - 1, V.length)) + '</span><button type="button" class="ver-lk">Lihat bunyi lama</button><button type="button" class="ver-diff" aria-pressed="false" title="Tampilkan perbandingan kata dengan versi sebelumnya">Bandingkan</button>' + (V.some(v => v.catatan && !versiMK(v)) ? '<button type="button" class="ver-kt" aria-expanded="false">Rincian</button>' : '') + '<span class="ver-pn"' + (V.length < 3 ? ' hidden' : '') + '><button class="ver-btn" data-d="-1" aria-label="Versi lebih lama">‹</button><span class="ver-no"></span><button class="ver-btn" data-d="1" aria-label="Versi lebih baru">›</button></span></div><div class="ver-track" tabindex="0" aria-label="Riwayat versi Pasal ' + esc(p.nomor) + '">';
      V.forEach((v, i) => {
        const sv = ST_VERSI[v.status] || 'ok';
        h += '<div class="ver-slide' + stCls(sv) + '" data-lbl="' + esc(verLabel(v, i, V.length)) + '">';
        if (versiMK(v)) {
          h += r.filter(x => x.oleh === v.sumber).map(renderRiwayat).join('');
          if (!versiMati(v)) h += '<p class="ver-susun">Bunyi ini disusun HukumApa dari amar putusan, bukan naskah resmi. Bagian yang berubah ditandai warna.</p>';
        } else if (v.catatan) h += '<div class="ver-note">' + esc(v.catatan) + (v.tautan ? ' <a href="#' + esc(v.tautan) + '">' + (v.tautan.startsWith('perubahan-uud') ? 'Lihat naskah ' + esc(v.sumber) : 'Lihat ketentuan pengubahnya') + ' →</a>' : '') + '</div>';
        h += '<div class="ver-body">' + (versiMati(v) ? '<p class="ver-off">Pasal ini ' + esc(v.status) + (v.sumber ? ' oleh ' + esc(v.sumber) : '') + '.</p>' : renderAyat(v.ayat || [], i && V[i - 1].ayat && V[i - 1].ayat.length ? V[i - 1].ayat : null, false, versiMK(v))) + '</div>';
        const pj = v.penjelasan || (v.status === 'asli' ? p.penjelasan : null);
        const pjPrev = i ? (V[i - 1].penjelasan || (V[i - 1].status === 'asli' ? p.penjelasan : null)) : null;
        const spj = !i ? (v.status === 'disisipkan' ? 'sisip' : '') : !pjPrev || !pjPrev.length ? 'sisip' : sama(pj, pjPrev) ? '' : 'ubah';
        if (pj && pj.length) h += renderPenjelasan(pj, 'pj-' + p.nomor + '-v' + i, spj, pjPrev);
        else if (pjPrev && pjPrev.length && versiMati(v)) h += '<p class="ver-off st-cabut-t">Penjelasan pasal ini ikut tidak berlaku.</p>';
        h += '</div>';
      });
      h += '</div></div>';
      // Putusan yang sudah punya versi sendiri dibaca di versinya.
      h += r.filter(x => !V.some(v => versiMK(v) && v.sumber === x.oleh)).map(renderRiwayat).join('') + (p.uji || []).map(renderUji).join('');
      return h + '</article>';
    }
    if (last && last.catatan) h += '<div class="ver-note">' + esc(last.catatan) + (last.tautan ? ' <a href="#' + esc(last.tautan) + '">Lihat ketentuan pengubahnya →</a>' : '') + '</div>';
    const uu = ubahUU(p);
    if (uu) h += '<div class="mengubah">Pasal ini mengubah ' + targetLink(uu.t.peraturan, uu.t.bpk, uu.teks) + '</div>';
    if (p.pembuka) h += '<div class="ay"><span class="n"></span><span>' + esc(p.pembuka) + '</span></div>';
    for (const c of p.perubahan || []) h += renderPerubahan(p, c);
    h += renderAyat(p.ayat);
    if (p.ke) h += '<div class="amd-go"><a href="#' + esc(p.ke) + '">' + esc(p.ke_teks || 'Lihat ' + (p.ke.includes('/peralihan-') ? 'Aturan Peralihan ' : p.ke.includes('/tambahan-') ? 'Aturan Tambahan ' : '') + 'Pasal ' + (p.ke.split(/pasal-|peralihan-|tambahan-/)[1] || p.nomor) + ' dalam ' + regName(p.ke.split('/')[0])) + ' (semua versi) →</a></div>';
    h += r.map(renderRiwayat).join('') + (p.uji || []).map(renderUji).join('');
    if (p.penjelasan && p.penjelasan.length) h += renderPenjelasan(p.penjelasan, 'pj-' + id);
    return h + '</article>';
  }

  /* ---------- Pasal yang mengubah peraturan lain ---------- */
  // p.perubahan = [{no, aksi: ubah|hapus|sisip|penjelasan, instruksi, target:{peraturan (slug)|null, bpk, judul, pasal}, pasal:[{nomor, ayat}], penjelasan}]
  const amdId = (p, c) => 'p' + String(p.nomor).toLowerCase() + '-' + (c.no ?? 'x');
  const regName = slug => (kenal(slug) || {}).singkatan || slug;
  // Butir yang mengubah judul bab atau tanpa sasaran tercatat tidak punya nomor pasal.
  function amdTarget(c) { const t = c.target || {}; return [t.pasal ? 'Pasal ' + t.pasal : '', t.peraturan ? regName(t.peraturan) : ''].filter(Boolean).join(' ') || 'Butir perubahan'; }
  function targetLink(slug, bpk, judul, anchor, text) {
    if (slug && kenal(slug)) return '<a href="' + esc(link(slug, anchor)) + '">' + esc(text || judul) + '</a>';
    if (bpk) return '<a href="#direktori/' + esc(bpk) + '">' + esc(text || judul) + '</a> <small>(teks belum tersedia, lihat di direktori)</small>';
    return esc(text || judul);
  }
  const AKSI = { ubah: 'Lihat bunyi terbaru', hapus: 'Lihat riwayat', sisip: 'Lihat pasal sisipan', penjelasan: 'Lihat pasal dan penjelasan barunya' };
  function renderPerubahan(p, c) {
    const id = amdId(p, c), t = c.target || {};
    let h = '<div class="amd" id="' + esc(id) + '">';
    COPY.set(id, () => 'Pasal ' + p.nomor + ' angka ' + c.no + ' ' + rujukan() + '\n\n' + c.no + '. ' + c.instruksi + (c.pasal || []).map(x => '\n\nPasal ' + x.nomor + '\n' + pasalTeks({ ayat: x.ayat })).join(''));
    if (c.no) h += '<div class="amd-i"><span class="n">' + esc(c.no) + '.</span><span>' + esc(c.instruksi) + '</span>' + cpBtn(id) + '</div>';
    const nm = t.pasal ? 'Pasal ' + t.pasal + ' ' : '';
    const txt = t.peraturan ? (t.pasal ? (AKSI[c.aksi] || 'Lihat') + ' ' + nm + regName(t.peraturan) : 'Buka ' + regName(t.peraturan)) + ' →' : nm + (t.judul || '');
    if (t.peraturan || t.bpk || t.judul) h += '<div class="amd-go">' + targetLink(t.peraturan, t.bpk, t.judul, t.pasal ? 'pasal-' + t.pasal : null, txt) + '</div>';
    const head = n => n.jenis === 'pasal' ? '<div class="amd-q"><div class="amd-pt">Pasal ' + esc(n.nomor) + '</div>' + renderAyat(n.ayat) + '</div>'
      : '<div class="amd-h"><div class="k">' + esc((NAMA[n.jenis] || n.jenis) + ' ' + n.nomor) + '</div><div>' + esc(n.judul) + '</div></div>' + (n.isi || []).map(head).join('');
    if (c.isi) h += c.isi.map(head).join('');
    else for (const x of c.pasal || []) h += head(Object.assign({ jenis: 'pasal' }, x));
    if (c.penjelasan && c.penjelasan.length) h += renderPenjelasan(c.penjelasan, 'pj-' + id);
    return h + '</div>';
  }

  /* ---------- Geser versi pasal ---------- */
  function verIndex(track) { return Math.round(track.scrollLeft / track.clientWidth) || 0; }
  function verUpdate(ver) {
    const track = ver.querySelector('.ver-track'), slides = track.children, i = Math.min(slides.length - 1, Math.max(0, verIndex(track)));
    ver.querySelector('.ver-lbl').textContent = slides[i].dataset.lbl;
    ver.querySelector('.ver-no').textContent = (i + 1) + '/' + slides.length;
    ver.querySelector('.ver-lk').textContent = i === slides.length - 1 ? 'Lihat bunyi lama' : 'Lihat bunyi terbaru';
    const [prev, next] = ver.querySelectorAll('.ver-btn');
    prev.disabled = i === 0; next.disabled = i === slides.length - 1;
    ver.classList.toggle('old', i < slides.length - 1);
  }
  function setupVersions() {
    const vers = document.querySelectorAll('.ver');
    if (!vers.length) return;
    requestAnimationFrame(() => vers.forEach(ver => {
      const track = ver.querySelector('.ver-track');
      track.scrollLeft = track.scrollWidth; // mulai dari versi terbaru
      verUpdate(ver);
      let t; track.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => verUpdate(ver), 60); }, { passive: true });
      track.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); verGo(ver, e.key === 'ArrowLeft' ? -1 : 1); } });
    }));
  }
  function verGo(ver, d) {
    const track = ver.querySelector('.ver-track');
    const i = Math.min(track.children.length - 1, Math.max(0, verIndex(track) + d));
    // Geser track saja (bukan scrollIntoView) agar halaman tidak ikut bergulir.
    track.scrollTo({ left: i * track.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function toggleVerDiff(ver, on) {
    const entry = PASAL.find(x => x.id === ver.dataset.pid);
    if (!entry || !entry.p.versi) return;
    const V = entry.p.versi, slides = ver.querySelectorAll('.ver-slide');
    let saved = VER_DIFF_CACHE.get(ver);
    if (!saved) {
      saved = [...slides].map(sl => sl.querySelector('.ver-body')?.innerHTML || '');
      VER_DIFF_CACHE.set(ver, saved);
    }
    slides.forEach((sl, i) => {
      if (i === 0) return;
      const body = sl.querySelector('.ver-body');
      if (!body) return;
      if (!on) { body.innerHTML = saved[i]; return; }
      const v = V[i], prevAyat = V[i - 1].ayat && V[i - 1].ayat.length ? V[i - 1].ayat : null;
      if (versiMati(v)) return;
      body.innerHTML = renderAyat(v.ayat || [], prevAyat, true, versiMK(v));
    });
  }

  /* ---------- Pratinjau melayang untuk tautan silang (.xref) ---------- */
  const xrefPop = $('xrefPop');
  let xrefT, xrefHideT, xrefAktif = null;
  function tutupXref() { clearTimeout(xrefT); xrefAktif = null; if (xrefPop) xrefPop.hidden = true; }
  function posisiXref(rect) {
    const w = Math.min(420, innerWidth - 24);
    const left = Math.max(12, Math.min(innerWidth - w - 12, rect.left));
    const top = rect.bottom + 8 + 220 < innerHeight ? rect.bottom + 8 : Math.max(12, rect.top - 220);
    xrefPop.style.left = left + 'px';
    xrefPop.style.top = top + 'px';
  }
  if (xrefPop) {
    $('content').addEventListener('mouseover', e => {
      const a = e.target.closest('a.xref');
      if (!a || a === xrefAktif) return;
      clearTimeout(xrefHideT); clearTimeout(xrefT);
      xrefT = setTimeout(() => {
        xrefAktif = a;
        const slug = a.dataset.xslug, pidTarget = a.dataset.xpasal;
        if (pidTarget && slug === curSlug) {
          const hit = PASAL.find(x => x.id === pidTarget);
          if (!hit) return;
          const cuplikan = hit.teks.length > 360 ? hit.teks.slice(0, 360).trim() + '…' : hit.teks;
          xrefPop.innerHTML = '<div class="xp-h"><span>' + esc(sebut(hit.p)) + ' · ' + esc(REG.singkatan) + '</span><a href="' + esc(href(hit.id)) + '">Buka pasal →</a></div><p>' + esc(cuplikan).replace(/\n/g, '<br>') + '</p>';
        } else {
          const info = kenal(slug);
          if (!info) return;
          const ada = !!terpasang(slug);
          xrefPop.innerHTML = '<div class="xp-h"><span>' + esc(info.singkatan) + '</span><a href="' + esc(link(slug)) + '">' + (ada ? 'Buka peraturan →' : 'Lihat di paket →') + '</a></div><p>' + esc(info.judul) + (info.status ? '<br><small style="color:var(--muted)">Status: ' + esc(info.status) + '</small>' : '') + '</p>';
        }
        xrefPop.hidden = false;
        posisiXref(a.getBoundingClientRect());
      }, 200);
    });
    $('content').addEventListener('mouseout', e => {
      if (!e.target.closest('a.xref')) return;
      clearTimeout(xrefT);
      xrefHideT = setTimeout(() => { if (!xrefPop.matches(':hover')) tutupXref(); }, 220);
    });
    xrefPop.addEventListener('mouseleave', () => { xrefHideT = setTimeout(tutupXref, 180); });
    xrefPop.addEventListener('click', () => tutupXref());
    addEventListener('scroll', tutupXref, { passive: true });
    addEventListener('hashchange', tutupXref);
  }

  /* ---------- Breadcrumb & pasal aktif ---------- */
  let activeIdx = -1, ticking = false, urutAktif = [], tahan = '';
  function hitungAktif() { const saring = $('reader').classList.contains('saring'); urutAktif = pasalEls.map((_, i) => i).filter(i => pasalEls[i] && !(saring && pasalEls[i].classList.contains('st-cabut'))); }
  const tahanPasal = id => { tahan = PASAL.some(x => x.id === id) ? id : ''; };
  for (const j of ['wheel', 'touchmove', 'mousedown', 'keydown']) addEventListener(j, e => { if (!(e.target.closest && e.target.closest('#nav,#strip'))) tahan = ''; }, { passive: true, capture: true });
  function setupScroll() {
    addEventListener('scroll', () => {
      $('toTop').classList.toggle('show', scrollY > 600 && $('reader').hidden === false);
      if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; updateActive(); }); }
    }, { passive: true });
    $('toTop').addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));
    updateActive();
  }
  function updateActive() {
    if ($('reader').hidden || !pasalEls.length) return;
    // Pasal aktif = pasal terakhir yang bagian atasnya sudah melewati garis di bawah kepala bacaan. Yang baru dipilih di daftar tetap terpilih sampai pengguna menggulir.
    const garis = garisBaca(); let lo = 0, hi = urutAktif.length - 1, idx = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (pasalEls[urutAktif[mid]].getBoundingClientRect().top <= garis) { idx = urutAktif[mid]; lo = mid + 1; } else hi = mid - 1;
    }
    if (tahan) { const i = PASAL.findIndex(x => x.id === tahan); if (i >= 0) idx = i; }
    if (idx === activeIdx) return;
    activeIdx = idx;
    if (idx < 0) { markNav(null); renderStrip(); kabarkan(); return; }
    const x = PASAL[idx];
    renderStrip();
    markNav(x.id); if (activeIdx >= 0) catatLetak(curSlug, x.id);
    if (activeIdx >= 0) kabarkan();
  }
  function markNav(nomor) {
    const nav = $('nav');
    const old = nav.querySelector('.pl.on');
    if (old) old.classList.remove('on');
    if (nomor == null) return;
    const a = nav.querySelector('.pl[data-p="' + CSS.escape(nomor) + '"]');
    if (!a) return;
    a.classList.add('on');
    const r = a.getBoundingClientRect(), nr = nav.getBoundingClientRect();
    if (r.top < nr.top + 40 || r.bottom > nr.bottom - 40) nav.scrollTop += r.top - nr.top - nr.height / 3;
  }

  /* ---------- Lompat ke pasal ---------- */
  function jump(id, smooth = true) {
    const el = document.getElementById(id);
    if (!el) return false;
    el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
    if (el.classList.contains('pasal') || el.classList.contains('amd')) { el.classList.add('hl'); setTimeout(() => el.classList.remove('hl'), 2500); }
    return true;
  }

  /* ---------- Cari ---------- */
  const q = $('q'), results = $('results');
  function bukaCariSini(on) { $('cariSini').hidden = !on; if (on) { q.focus(); q.select(); } else clearSearch(); }
  $('lnCari').addEventListener('click', () => bukaCariSini(true));
  $('cariTutup').addEventListener('click', () => bukaCariSini(false));
  let tmr;
  q.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(search, 200); });
  q.addEventListener('keydown', e => {
    if (e.key === 'Escape') { clearSearch(); bukaCariSini(false); }
    else if (e.key === 'Enter' && q.value.trim()) {
      e.preventDefault();
      const hits = cari(q.value.trim(), 1);
      if (hits.length) {
        const id = hits[0].x.id;
        clearSearch(); closeSide();
        const to = href(id);
        if (location.hash === to) jump(id); else location.hash = to;
      } else search();
    }
  });
  // Pintasan Ctrl+K / Cmd+K untuk lompat cepat ke kotak cari pasal.
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault(); HA.cari();
    }
  });
  function norm(s) { return s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, ''); }
  function cari(query, limit, list = PASAL) {
    const s = norm(query.trim());
    if (!s) return [];
    const m = s.match(/^(?:pasal\s*)?(\d+[a-z]?)$/) || s.match(/^pasal\s+([ivx]+)$/);
    if (m) return list.filter(x => x.p.nomor.toLowerCase() === m[1]).map(x => ({ x, skor: 99 }));
    const butir = REG.jenis_dokumen && s.match(/^(?:paragraf\s*)?\[?(\d(?:\.\d+)+)\]?$/);
    if (butir) return list.filter(x => x.p.nomor.startsWith('[' + butir[1] + ']')).map(x => ({ x, skor: 99 }));
    const words = s.split(/\s+/).filter(w => w.length > 1);
    const out = [];
    for (const x of list) {
      const t = norm(x.teks + ' ' + x.path.map(p => p.judul).join(' '));
      let skor = 0;
      for (const w of words) {
        const c = t.split(w).length - 1;
        if (!c) { skor = 0; break; }
        const utuh = (t.match(new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'g')) || []).length;
        skor += Math.min(c, 5) + 2 * Math.min(utuh, 5); // kata utuh lebih tinggi daripada potongan kata
      }
      if (t.includes(s)) skor += 10;
      if (skor) out.push({ x, skor });
    }
    return out.sort((a, b) => b.skor - a.skor).slice(0, limit);
  }
  function snippet(teks, query) {
    const t = teks.replace(/\s+/g, ' ');
    const w = norm(query).split(/\s+/).filter(Boolean)[0] || '';
    const i = Math.max(0, norm(t).indexOf(w) - 80);
    const s = (i ? '…' : '') + t.slice(i, i + 240) + (t.length > i + 240 ? '…' : '');
    let h = esc(s);
    for (const word of norm(query).split(/\s+/).filter(x => x.length > 1)) h = h.replace(new RegExp('(' + esc(word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'), '<mark>$1</mark>');
    return h;
  }
  function search() {
    const query = q.value.trim();
    if (!query) return clearSearch();
    const hits = cari(query, 40);
    let h = '<h3>' + (hits.length ? hits.length + (hits.length === 40 ? '+' : '') + ' hasil untuk “' + esc(query) + '”' : 'Tidak ada ' + (REG.jenis_dokumen ? 'bagian' : 'pasal') + ' yang cocok dengan “' + esc(query) + '”') + '</h3>';
    h += hits.map(({ x }) => '<button class="hit" data-id="' + esc(x.id) + '"><b>' + esc(sebut(x.p)) + '</b><small>' + esc(letak(x)) + '</small><p>' + snippet(x.teks, query) + '</p></button>').join('');
    results.innerHTML = h;
    results.hidden = false;
    $('content').hidden = true;
    scrollTo(0, 0);
  }
  results.addEventListener('click', e => {
    const b = e.target.closest('.hit');
    if (!b) return;
    clearSearch(); closeSide();
    const to = href(b.dataset.id);
    if (location.hash === to) jump(b.dataset.id); else location.hash = to;
  });
  function clearSearch() {
    if (results.hidden) return;
    results.hidden = true; results.innerHTML = '';
    $('content').hidden = false;
    q.value = '';
  }

  /* ---------- Bilah samping di layar kecil ---------- */
  function closeSide() { if (TIPIS() && daftarLebar()) aturDaftar(false); $('p2').classList.remove('open'); $('overlay2').classList.remove('show'); }
  $('menuBtn2').addEventListener('click', () => { $('p2').classList.add('open'); $('overlay2').classList.add('show'); });
  $('overlay2').addEventListener('click', closeSide);


  /* ---------- Catatan dan sorotan pengguna ---------- */
  // Kunci: "<slug>/<id pasal>". Isi: {nama, catatan, sorotan:[{teks, tampil, awalan}], diubah}. Tersimpan di SQLite komputer ini saja.
  const CATATAN = new Map();
  const kunciT = (slug, id) => slug + '/' + id;
  async function muatCatatan() {
    try { for (const x of await invoke('catatan')) CATATAN.set(kunciT(x.slug, x.anchor), x); } catch (e) { pesan(e, true); }
  }
  /* ---------- PDF milik pengguna di Perpustakaanku: src-tauri/src/milikku.rs. Tidak pernah dikirim ke mana pun. ---------- */
  let DOKUMEN = [];
  async function muatDokumen() { try { DOKUMEN = await invoke('dokumen'); } catch (e) { pesan(e, true); } }
  // Semua keterangan boleh kosong, jadi sebutannya diambil dari yang terisi; paling akhir dari nama berkasnya.
  const nomorDok = d => [d.jenis, d.nomor && d.tahun ? d.nomor + '/' + d.tahun : d.nomor || d.tahun].filter(Boolean).join(' ');
  const namaDok = d => d.nama || (d.nomor || d.tahun ? nomorDok(d) : '') || d.singkatan || d.tentang || d.berkas.replace(/\.pdf$/i, '');
  const ketDok = d => [nomorDok(d), d.singkatan, d.tentang].filter(x => x && x !== namaDok(d)).join(' · ');
  // Singkatan yang biasa diketik untuk jenis yang disimpan dengan nama lengkap.
  const SINGKAT = { 'peraturan menteri': 'permen', 'peraturan daerah': 'perda', 'peraturan gubernur': 'pergub', 'peraturan bupati': 'perbup', 'peraturan wali kota': 'perwali perwako', 'peraturan desa': 'perdes', 'surat edaran': 'se' };
  const cariDok = q => { const t = rbNorm(q).split(/[\s/]+/).filter(Boolean); return DOKUMEN.filter(d => { const h = rbNorm([d.jenis, SINGKAT[d.jenis.toLowerCase()], d.nama, d.nomor, d.tahun, d.tentang, d.singkatan, d.lembaran, d.berkas].join(' ')); return t.every(x => h.includes(x)); }); };
  const bukaDok = id => K.buka('pdf/' + +id);
  // f() mengubah daftar; hasilnya langsung tampil di semua tab dan jendela.
  async function ubahDok(f, ok) { try { await f(); } catch (e) { pesan(e, true); return false; } await muatDokumen(); K.sinkron('dokumen', window); gambarLembar(); pesan(ok); return true; }
  const tambahDok = async (berkas, ket) => {
    const j = new TextEncoder().encode(JSON.stringify({ ...ket, asal: berkas.name })), isi = new Uint8Array(await berkas.arrayBuffer()), d = new Uint8Array(4 + j.length + isi.length);
    new DataView(d.buffer).setUint32(0, j.length, true); d.set(j, 4); d.set(isi, 4 + j.length);
    return invoke('tambah_dokumen', d);
  };
  const namaPasal = id => { const x = PASAL.find(y => y.id === id); return (x ? sebut(x.p) : id) + ', ' + regName(curSlug); };
  // Simpan perubahan satu pasal; pasal tanpa catatan dan sorotan tidak disimpan.
  async function simpanTanda(slug, id, ubah) {
    const lama = CATATAN.get(kunciT(slug, id)), isi = { nama: lama ? lama.isi.nama : namaPasal(id), catatan: '', sorotan: [], ...(lama ? lama.isi : {}), ...ubah, diubah: new Date().toISOString() };
    const ada = isi.catatan || isi.sorotan.length;
    try { await invoke('simpan_catatan', { slug, anchor: id, isi: ada ? isi : null }); } catch (e) { pesan(e, true); return false; }
    if (ada) CATATAN.set(kunciT(slug, id), { slug, anchor: id, isi }); else CATATAN.delete(kunciT(slug, id));
    K.sinkron('catatan', window);
    return true;
  }
  // Teks pasal yang bisa disorot: bunyi dan penjelasannya, tanpa tombol, label, dan keterangan HukumApa.
  const BUKAN_BUNYI = '.no,button,.riwayat,.ver-bar,.ver-note,.ver-susun,.cttn,.isian,.mengubah,.amd-go';
  function simpulTeks(art) {
    const w = document.createTreeWalker(art, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, { acceptNode: n => n.nodeType === 3 ? NodeFilter.FILTER_ACCEPT : n.matches(BUKAN_BUNYI) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP });
    const out = []; let at = 0;
    while (w.nextNode()) { const n = w.currentNode; out.push({ n, at }); at += n.data.length; }
    return out;
  }
  // Potongan teks untuk ditampilkan dan diekspor: butir yang berbeda dipisah spasi ("a. ... b. ...").
  function kutipTeks(id, dari, sampai) {
    let out = '', wadah = null;
    for (const { n, at } of simpulTeks(document.getElementById(id))) {
      const x = n.data.slice(Math.max(0, dari - at), Math.max(0, sampai - at)), w = n.parentElement.closest('span,p,div');
      if (x) { out += (wadah && w !== wadah ? ' ' : '') + x; wadah = w; }
    }
    return rapi(out);
  }
  const PANJANG_AWALAN = 40;
  // Letak sorotan di teks sekarang. Kalimat yang sama bisa muncul beberapa kali (mis. di tiap versi), jadi teks sebelumnya ikut dicocokkan.
  function letakSorot(teks, s) {
    let best = -1, nilai = -1;
    for (let i = teks.indexOf(s.teks); i >= 0; i = teks.indexOf(s.teks, i + 1)) {
      const a = teks.slice(Math.max(0, i - PANJANG_AWALAN), i); let n = 0;
      while (n < a.length && n < s.awalan.length && a[a.length - 1 - n] === s.awalan[s.awalan.length - 1 - n]) n++;
      if (n > nilai) { nilai = n; best = i; }
    }
    return best;
  }
  function pasangSorot(art, id) {
    art.querySelectorAll('mark.sorot').forEach(m => { const p = m.parentNode; m.replaceWith(...m.childNodes); p.normalize(); });
    const t = CATATAN.get(kunciT(curSlug, id));
    if (!t) return;
    t.isi.sorotan.forEach((s, i) => {
      const xs = simpulTeks(art), dari = letakSorot(xs.map(x => x.n.data).join(''), s), sampai = dari + s.teks.length;
      if (dari < 0) return;
      for (const { n, at } of xs) {
        const a = Math.max(0, dari - at), b = Math.min(n.data.length, sampai - at);
        if (a >= b) continue;
        const k = a ? n.splitText(a) : n;
        if (b - a < k.data.length) k.splitText(b - a);
        const m = document.createElement('mark'); m.className = 'sorot'; m.dataset.i = i;
        k.replaceWith(m); m.append(k);
      }
    });
  }
  function pasangTanda(id) {
    const art = document.getElementById(id);
    if (!art) return;
    const t = CATATAN.get(kunciT(curSlug, id)), teks = t ? t.isi.catatan : '', lbl = t ? (t.isi.label || '') : '';
    pasangSorot(art, id);
    art.querySelectorAll(':scope > .cttn').forEach(x => x.remove());
    const b = art.querySelector('.no [data-catat]'); if (b) b.textContent = teks ? 'Ubah catatan' : 'Catatan';
    if (teks) art.querySelector('.no').insertAdjacentHTML('afterend', '<div class="cttn"><b>Catatanmu</b>' + (lbl ? '<span class="ct-lbl">' + esc(lbl) + '</span>' : '') + '<p>' + esc(teks) + '</p></div>');
  }
  const pasangSemuaTanda = () => { for (const t of CATATAN.values()) if (t.slug === curSlug) pasangTanda(t.anchor); };
  const alatPasal = id => tombolFav(id) + '<button class="cp" data-catat="' + esc(id) + '">Catatan</button><button class="cp" data-lapor="' + esc(id) + '">Laporkan</button>';
  function tombolFav(id) { const on = favAda(curSlug, id), t = on ? 'Hapus dari favorit' : 'Tambah ke favorit'; return '<button class="cp fv" data-fav="' + esc(id) + '" aria-pressed="' + on + '" title="' + t + '" aria-label="' + t + '">' + BINTANG + '</button>'; }
  // Formulir di dalam pasal: catatan atau laporan. Hanya satu yang terbuka per pasal.
  function bukaIsian(art, html, tutup) {
    art.querySelectorAll(':scope > .isian').forEach(x => x.remove());
    art.querySelector('.no').insertAdjacentHTML('afterend', html);
    const f = art.querySelector(':scope > .isian');
    f.querySelector('[data-batal]').addEventListener('click', () => { f.remove(); tutup.focus(); });
    f.addEventListener('keydown', e => { if (e.key === 'Escape') { f.remove(); tutup.focus(); } });
    return f;
  }
  function tulisCatatan(id, btn) {
    const art = document.getElementById(id), t = CATATAN.get(kunciT(curSlug, id)), slug = curSlug;
    const f = bukaIsian(art, '<form class="isian"><label>Label / perkara (opsional)<input name="l" maxlength="60" placeholder="Misalnya: Perkara PHK 2026, Skripsi PDP" autocomplete="off"></label><label>Catatan untuk ' + esc(namaPasal(id)) + '<textarea name="t" rows="4" maxlength="20000"></textarea></label><p class="isian-ket">Hanya tersimpan di komputer ini.</p><div class="ck-b"><button class="ai-go" type="submit">Simpan</button>' + (t && t.isi.catatan ? '<button class="tb" type="button" data-hapus-ct>Hapus catatan</button>' : '') + '<button class="tb" type="button" data-batal>Batal</button></div></form>', btn);
    const kirim = async (v, l) => { if (await simpanTanda(slug, id, { catatan: v, label: v ? l : '' })) { f.remove(); pasangTanda(id); pesan(v ? 'Catatan disimpan.' : 'Catatan dihapus.'); btn.focus(); } };
    f.l.value = t ? (t.isi.label || '') : '';
    f.t.value = t ? t.isi.catatan : ''; f.t.focus();
    f.addEventListener('submit', e => { e.preventDefault(); kirim(f.t.value.trim(), f.l.value.trim()); });
    const hp = f.querySelector('[data-hapus-ct]'); if (hp) hp.addEventListener('click', () => kirim('', ''));
  }

  /* Blok kalimat di dalam satu pasal, lalu tekan Sorot. Menekan sorotan menawarkan menghapusnya. */
  let pilihan = null;   // {id, dari, sampai} atau {id, hapus}
  function tampilSorotBar(kotak, teks) {
    const b = $('sorotBar'); $('sorotBtn').textContent = teks; b.hidden = false;
    b.style.left = Math.max(8, Math.min(innerWidth - b.offsetWidth - 8, kotak.left + kotak.width / 2 - b.offsetWidth / 2)) + 'px';
    b.style.top = (kotak.top > b.offsetHeight + 70 ? kotak.top - b.offsetHeight - 8 : Math.min(innerHeight - b.offsetHeight - 8, kotak.bottom + 8)) + 'px';
  }
  const tutupSorotBar = () => { $('sorotBar').hidden = true; pilihan = null; };
  function blokSekarang() {
    const s = getSelection();
    if (!s.rangeCount || s.isCollapsed) return null;
    const r = s.getRangeAt(0), el = n => n.nodeType === 1 ? n : n.parentElement;
    const art = el(r.startContainer).closest('.pasal');
    if (!art || !$('content').contains(art) || !(art.contains(r.endContainer) || r.endOffset === 0)) return null;
    let dari = -1, sampai = -1, teks = '';
    for (const { n, at } of simpulTeks(art)) {
      teks += n.data;
      if (!r.intersectsNode(n)) continue;
      const a = n === r.startContainer ? r.startOffset : 0, b = n === r.endContainer ? r.endOffset : n.data.length;
      if (a < b) { if (dari < 0) dari = at + a; sampai = at + b; }
    }
    while (dari < sampai && /\s/.test(teks[dari])) dari++;
    while (sampai > dari && /\s/.test(teks[sampai - 1])) sampai--;
    return dari >= 0 && sampai - dari > 1 ? { id: art.id, dari, sampai, teks, kotak: r.getBoundingClientRect() } : null;
  }
  let sorotT;
  document.addEventListener('selectionchange', () => {
    clearTimeout(sorotT);
    sorotT = setTimeout(() => {
      const p = $('reader').hidden ? null : blokSekarang();
      if (p) { pilihan = p; tampilSorotBar(p.kotak, 'Sorot'); } else if (pilihan && pilihan.hapus === undefined) tutupSorotBar();
    }, 200);
  });
  addEventListener('scroll', () => { if (pilihan) tutupSorotBar(); }, { passive: true });
  $('sorotBar').addEventListener('mousedown', e => e.preventDefault());   // jangan hilangkan bloknya
  $('sorotBtn').addEventListener('click', async () => {
    const p = pilihan, slug = curSlug; if (!p) return;
    const lama = CATATAN.get(kunciT(slug, p.id)); let xs = lama ? lama.isi.sorotan : [];
    if (p.hapus !== undefined) xs = xs.filter((_, i) => i !== p.hapus);
    else {
      // Sorotan yang bertumpuk dilebur menjadi satu.
      let { dari, sampai } = p;
      xs = xs.filter(s => { const a = letakSorot(p.teks, s), b = a + s.teks.length; if (a < 0 || b < dari || a > sampai) return true; dari = Math.min(dari, a); sampai = Math.max(sampai, b); return false; });
      xs = [...xs, { teks: p.teks.slice(dari, sampai), tampil: kutipTeks(p.id, dari, sampai), awalan: p.teks.slice(Math.max(0, dari - PANJANG_AWALAN), dari) }];
    }
    if (await simpanTanda(slug, p.id, { sorotan: xs })) { getSelection().removeAllRanges(); tutupSorotBar(); if (slug === curSlug) pasangTanda(p.id); }
  });
  $('content').addEventListener('click', e => {
    const c = e.target.closest('[data-catat]'), l = e.target.closest('[data-lapor]'), m = e.target.closest('mark.sorot');
    if (c) tulisCatatan(c.dataset.catat, c);
    else if (l) tulisLaporan(l.dataset.lapor, l);
    else if (m && getSelection().isCollapsed) { pilihan = { id: m.closest('.pasal').id, hapus: +m.dataset.i }; tampilSorotBar(m.getBoundingClientRect(), 'Hapus sorotan'); }
  });

  /* Halaman #catatan */
  let ctLabelAktif = '';
  const kelompokCatatan = (labelFilter = '') => {
    const g = new Map();
    for (const t of CATATAN.values()) {
      if (labelFilter && (t.isi.label || '') !== labelFilter) continue;
      if (!g.has(t.slug)) g.set(t.slug, []);
      g.get(t.slug).push(t);
    }
    return [...g];
  };
  const rapi = s => s.replace(/\s+/g, ' ').trim();
  function renderCatatan() {
    const semuaLbl = [...new Set([...CATATAN.values()].map(t => (t.isi.label || '').trim()).filter(Boolean))].sort();
    if (ctLabelAktif && !semuaLbl.includes(ctLabelAktif)) ctLabelAktif = '';
    const lbEl = $('ctLabels');
    if (lbEl) {
      lbEl.hidden = !semuaLbl.length;
      lbEl.innerHTML = semuaLbl.length ? '<button type="button" class="rb-chip" data-lbl="" aria-pressed="' + (!ctLabelAktif) + '">Semua <small>' + CATATAN.size + '</small></button>'
        + semuaLbl.map(l => '<button type="button" class="rb-chip" data-lbl="' + esc(l) + '" aria-pressed="' + (ctLabelAktif === l) + '">' + esc(l) + ' <small>' + [...CATATAN.values()].filter(t => (t.isi.label || '') === l).length + '</small></button>').join('') : '';
    }
    const g = kelompokCatatan(ctLabelAktif);
    $('ctAtas').hidden = !CATATAN.size;
    $('ctIsi').innerHTML = g.length ? g.map(([slug, xs]) => '<div class="ct-g"><h3>' + esc(kenal(slug) ? regName(slug) : xs[0].isi.nama.split(', ').slice(1).join(', ')) + '</h3>' + xs.map(t =>
      '<div class="ct"><a href="' + esc(link(slug, t.anchor)) + '">' + esc(t.isi.nama.split(', ')[0]) + '</a>' + (t.isi.label ? '<span class="ct-lbl">' + esc(t.isi.label) + '</span>' : '') + (t.isi.catatan ? '<p class="ct-c">' + esc(t.isi.catatan) + '</p>' : '') + t.isi.sorotan.map(s => '<blockquote>' + esc(s.tampil) + '</blockquote>').join('')
      + '<button class="tb" type="button" data-hapus-ct="' + esc(kunciT(slug, t.anchor)) + '">Hapus</button></div>').join('') + '</div>').join('') : '<p class="band-sub">Belum ada catatan atau sorotan.</p>';
  }
  if ($('ctLabels')) $('ctLabels').addEventListener('click', e => { const b = e.target.closest('button[data-lbl]'); if (!b) return; ctLabelAktif = b.dataset.lbl; renderCatatan(); });
  // Klik pertama meminta kepastian, klik kedua menghapus.
  function yakin(b, teks) {
    if (b.classList.contains('yakin')) { b.classList.remove('yakin'); b.textContent = b.dataset.asal; return true; }
    b.dataset.asal = b.textContent; b.classList.add('yakin'); b.textContent = teks;
    setTimeout(() => { if (b.isConnected && b.classList.contains('yakin')) { b.classList.remove('yakin'); b.textContent = b.dataset.asal; } }, 4000);
    return false;
  }
  $('ctIsi').addEventListener('click', async e => {
    const b = e.target.closest('[data-hapus-ct]'); if (!b || !yakin(b, 'Yakin hapus?')) return;
    const t = CATATAN.get(b.dataset.hapusCt);
    if (await simpanTanda(t.slug, t.anchor, { catatan: '', label: '', sorotan: [] })) { if (t.slug === curSlug) pasangTanda(t.anchor); renderCatatan(); }
  });
  $('ctHapus').addEventListener('click', async e => {
    if (!yakin(e.target, 'Yakin hapus semua catatan?')) return;
    try { await invoke('hapus_semua_catatan'); } catch (x) { pesan(x, true); return; }
    const xs = [...CATATAN.values()]; CATATAN.clear();
    for (const t of xs) if (t.slug === curSlug) pasangTanda(t.anchor);
    sub = ''; renderP2(); renderIsi(); renderCatatan(); K.sinkron('catatan', window); pesan('Semua catatan dan sorotan dihapus.');
  });
  $('ctEkspor').addEventListener('click', async () => {
    const teks = 'Catatan dan sorotan HukumApa\nDiekspor ' + new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) + '\n'
      + kelompokCatatan(ctLabelAktif).map(([, xs]) => xs.map(t => '\n' + t.isi.nama + (t.isi.label ? ' [' + t.isi.label + ']' : '') + '\n' + (t.isi.catatan ? 'Catatan: ' + t.isi.catatan + '\n' : '') + t.isi.sorotan.map(s => 'Sorotan: “' + s.tampil + '”\n').join('')).join('')).join('\n');
    try { pesan('Disimpan di folder Unduhan: ' + await invoke('ekspor_catatan', { teks })); } catch (e) { pesan(e, true); }
  });

  /* ---------- Laporan, permintaan, dan kontribusi lewat GitHub ---------- */
  // Aplikasi hanya membuka halaman GitHub yang sudah terisi. Nama pengguna di sambutan dan catatannya tidak pernah ikut.
  const baris = xs => xs.filter(x => x[1]).map(([k, v]) => '**' + k + ':** ' + String(v).trim()).join('\n\n') + '\n\n<sub>Ditulis lewat HukumApa ' + $('versiApl').textContent + '</sub>';
  const keGitHub = (judul, isi) => invoke('buka_laporan', { judul, isi }).then(() => { pesan('GitHub dibuka di peramban. Periksa isinya, lalu kirim di sana.'); return true; }, e => { pesan(e, true); return false; });
  function tulisLaporan(id, btn) {
    const art = document.getElementById(id), s = blokSekarang(), dipilih = s && s.id === id ? kutipTeks(id, s.dari, s.sampai).slice(0, 1200) : '';
    const f = bukaIsian(art, '<form class="isian"><h3>Laporkan ' + esc(namaPasal(id)) + '</h3><label>Yang keliru<select name="jenis"><option>Salah ketik atau salah baca</option><option>Ada bagian yang hilang atau tertukar</option><option>Status atau riwayat perubahan</option><option>Keterangan putusan MK</option><option>Lainnya</option></select></label>'
      + '<label>Yang tertulis di aplikasi<textarea name="tertulis" rows="2" maxlength="1200"></textarea></label><label>Seharusnya<textarea name="harus" rows="2" maxlength="1200" required></textarea></label><label>Halaman di PDF resmi (kalau tahu)<input name="hal" maxlength="40" autocomplete="off"></label>'
      + '<p class="isian-ket">Tombol di bawah membuka GitHub di peramban dengan isian ini. Laporan baru terkirim sesudah kamu masuk ke akun GitHub-mu dan menekan kirim di sana. Laporan bisa dibaca semua orang, jadi jangan tulis data pribadi.</p><div class="ck-b"><button class="ai-go" type="submit">Lanjut di GitHub ↗</button><button class="tb" type="button" data-batal>Batal</button></div></form>', btn);
    f.tertulis.value = dipilih; (dipilih ? f.harus : f.tertulis).focus();
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const r = terpasang(curSlug) || {};
      if (await keGitHub('Koreksi: ' + namaPasal(id), baris([['Letak', namaPasal(id) + ' (`' + curSlug + '/' + id + '`, teks versi ' + (r.versi || '?') + ')'], ['Yang keliru', f.jenis.value], ['Tertulis', f.tertulis.value], ['Seharusnya', f.harus.value], ['PDF resmi', REG.pdf_resmi[0].url + (f.hal.value.trim() ? ', halaman ' + f.hal.value.trim() : '')]]))) f.remove();
    });
  }
  function mintaPeraturan(nama, tautan) { $('fMinta').nama.value = nama; $('fMinta').tautan.value = tautan; $('mintaAda').hidden = true; location.hash = '#kontribusi'; }
  document.addEventListener('click', e => { const b = e.target.closest('[data-minta]'); if (!b) return; const it = DIR.byId.get(+b.dataset.minta); mintaPeraturan(it.j.nama + ' Nomor ' + it.nomor + ' Tahun ' + it.tahun + ' tentang ' + it.tentang, 'https://peraturan.bpk.go.id/Details/' + it.id); });
  // Peraturan yang diminta mungkin sudah ada; cocokkan jenis, nomor, dan tahunnya.
  $('fMinta').nama.addEventListener('input', e => {
    const m = e.target.value.match(/\b(uu|undang-undang|pp|peraturan pemerintah|perpres|peraturan presiden)\b\D*(\d+)(?:\s*\/\s*|\s+tahun\s+)(\d{4})/i), j = m && ({ uu: 'Undang-Undang', pp: 'Peraturan Pemerintah', perpres: 'Peraturan Presiden' }[m[1].toLowerCase()] || m[1]).toLowerCase();
    const r = m && KAT.peraturan.find(x => String(x.nomor) === m[2] && String(x.tahun) === m[3] && x.jenis.toLowerCase() === j);
    $('mintaAda').hidden = !r; if (r) $('mintaAda').innerHTML = 'Peraturan ini sudah ada: <a href="' + esc(link(r.slug)) + '">' + esc(r.singkatan) + '</a>.';
  });
  $('fMinta').addEventListener('submit', async e => { e.preventDefault(); const f = e.target; if (await keGitHub('Minta peraturan: ' + f.nama.value.trim().slice(0, 180), baris([['Peraturan', f.nama.value], ['Tautan resmi', f.tautan.value], ['Alasan', f.alasan.value]]))) f.reset(); });
  $('fBantu').addEventListener('submit', async e => { e.preventDefault(); const f = e.target; if (await keGitHub(f.bentuk.value + (f.bagian.value.trim() ? ': ' + f.bagian.value.trim().slice(0, 150) : ''), baris([['Bentuk', f.bentuk.value], ['Bagian', f.bagian.value], ['Keterangan', f.cerita.value]]))) f.reset(); });

  /* ---------- Tiga panel: menu, daftar, bacaan ---------- */
  const IKN = {"panel": "<path d=\"M4 5.5h16v13H4zM9.5 5.5v13\"/>", "bintang": "<path d=\"m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z\"/>", "gembok": "<rect x=\"5\" y=\"10.5\" width=\"14\" height=\"10\" rx=\"2.2\"/><path d=\"M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2\"/>", "surel": "<path d=\"M3.5 5.5h17v13h-17zM4 6l8 7 8-7\"/>", "cari": "<circle cx=\"10.5\" cy=\"10.5\" r=\"6.5\"/><path d=\"M15.5 15.5 21 21\"/>", "buku": "<path d=\"M5 4h13v16H5zM9 4v16\"/>", "mk": "<path d=\"M3 9.5 12 4l9 5.5zM5.5 9.5V18M10 9.5V18M14 9.5V18M18.5 9.5V18M3 20h18\"/>", "dir": "<path d=\"M8 6h13M8 12h13M8 18h13M3 6h1.5M3 12h1.5M3 18h1.5\"/>", "turun": "<path d=\"M6 4v13h6M6 9h6M15 7h6v4h-6zM15 15h6v4h-6z\"/>", "catat": "<path d=\"M4 20l1-4.5L16.5 4 20 7.5 8.5 19z\"/>", "unduh": "<path d=\"M12 4v11M7.5 11 12 15.5 16.5 11M4 20h16\"/>", "cetak": "<path d=\"M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z\"/>", "minta": "<path d=\"M6 3h9l4 4v14H6zM12 10v7M8.5 13.5h7\"/>", "lapor": "<path d=\"M5 21V4h13l-3 4.5 3 4.5H5\"/>", "ai": "<path d=\"M9 3v5M15 3v5M6 8h12v4a6 6 0 0 1-12 0zM12 18v3\"/>", "atur": "<path d=\"M4 7h9M17 7h3M4 17h3M11 17h9\"/><circle cx=\"15\" cy=\"7\" r=\"2\"/><circle cx=\"9\" cy=\"17\" r=\"2\"/>", "lain": "<path d=\"M5 12h.01M12 12h.01M19 12h.01\" stroke-width=\"3\"/>", "banding": "<path d=\"M4 4h6v16H4zM14 4h6v16h-6z\"/>", "salin": "<path d=\"M8 8h12v12H8zM16 8V4H4v12h4\"/>", "pdf": "<path d=\"M6 3h9l4 4v14H6zM9 12h7M9 16h7\"/>", "sorot": "<path d=\"M9 15 5 19h6M9 15l-1-3 8-8 4 4-8 8z\"/>", "jelas": "<path d=\"M4 5h16v11H11l-5 4v-4H4z\"/>", "menu": "<path d=\"M4 5h16v14H4zM9.5 5v14\"/>", "tema": "<circle cx=\"12\" cy=\"12\" r=\"8\"/><path d=\"M12 4v16\"/>", "jam": "<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 7v5l3.5 2\"/>", "naik": "<path d=\"M5 15l7-7 7 7\"/>", "turunk": "<path d=\"M5 9l7 7 7-7\"/>", "lipat": "<path d=\"M9 6l6 6-6 6\"/>", "opini": "<path d=\"M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.900c.6.5 1 1.2 1 2.100h5c0-.9.4-1.6 1-2.100A6 6 0 0 0 12 3z\"/>", "semat": "<path d=\"M8.5 3.5h7M9.5 3.5v6L6.5 13v1.5h11V13l-3-3.5v-6M12 14.5V21\"/>", "banding": "<path d=\"M12 5v15M4 5h16v14H4z\"/>", "tambah": "<path d=\"M12 5v14M5 12h14\"/>", "ket": "<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 11v5.500M12 7.800v.01\"/>", "kurang": "<path d=\"M5 12h14\"/>", "luar": "<path d=\"M14 4h6v6M20 4l-9 9M18 14v6H4V6h6\"/>", "silang": "<path d=\"M6 6l12 12M18 6 6 18\"/>", "kiri": "<path d=\"M15 5l-7 7 7 7\"/>", "orang": "<circle cx=\"12\" cy=\"8.5\" r=\"4\"/><path d=\"M4.5 20.5c1-4 4-6 7.5-6s6.5 2 7.5 6\"/>"};
  const ikn = (k, z = 18) => '<svg class="ik" width="' + z + '" height="' + z + '" viewBox="0 0 24 24" aria-hidden="true">' + IKN[k] + '</svg>';
  document.querySelectorAll('[data-ikon]').forEach(el => el.insertAdjacentHTML('afterbegin', ikn(el.dataset.ikon, +el.dataset.z || 18)));
  const JP = { 'Undang-Undang Dasar': 'UUD', 'Undang-Undang': 'UU', 'Peraturan Pemerintah': 'PP', 'Peraturan Presiden': 'Perpres', 'Peraturan Pemerintah Pengganti Undang-Undang': 'Perppu', 'Peraturan Mahkamah Konstitusi': 'Peraturan MK' };
  const nomorPendek = r => r.daerah ? 'Perda ' + r.daerah + ' ' + r.nomor + '/' + r.tahun : r.nomor && r.tahun ? (JP[r.jenis] || r.jenis) + ' ' + r.nomor + '/' + r.tahun : (JP[r.jenis] || r.jenis) + ' ' + (r.tahun || '');
  // Status hanya ditulis bila ada yang perlu diperhatikan.
  function stReg(r) {
    if (r.jenis_dokumen) return '';
    const k = rbKelas(r.status);
    return k === 'dicabut' ? '<em class="tx-cabut">Dicabut</em>' : k === 'pengubah' ? '<em>Pengubah</em>' : /sebagian/i.test(r.status) ? '<em class="tx-ubah">Sebagian dicabut</em>' : '';
  }
  function barisReg(r, toks = []) {
    const ada = terpasang(r.slug);
    const isi = '<span><b>' + rbHi(r.judul, toks) + '</b><i>' + rbHi(nomorPendek(r), toks) + (r.singkatan && r.singkatan !== r.judul ? ', ' + rbHi(r.singkatan, toks) : '') + (r.pasal ? ', ' + esc(r.pasal) + ' pasal' : '') + '</i></span>';
    return ada ? '<a class="rw reg" href="' + esc(link(r.slug)) + '">' + isi + stReg(r) + '</a>'
      : '<div class="rw">' + isi + '<button class="tb" type="button" data-unduh="' + esc(r.slug) + '">Unduh (' + uk(r.ukuran) + ')</button></div>';
  }
  /* Sematan dan letak baca terakhir: hanya di komputer ini. */
  const bacaJson = (k, d) => { try { return JSON.parse(simpanan.ambil(k)) || d; } catch (e) { return d; } };
  let SEMAT = bacaJson('hukumapa-sematan', []);
  const LETAK = bacaJson('hukumapa-letak', {});   // {slug: [id pasal, waktu]}
  // Favorit: pasal atau putusan yang diberi bintang. {s: slug, p: id pasal ('' untuk seluruh putusan), n: nama, k: cuplikan, w: waktu}
  let FAVORIT = bacaJson('hukumapa-favorit', []);
  const favAda = (slug, id) => FAVORIT.some(f => f.s === slug && f.p === id);
  const BINTANG = ikn('bintang', 15);
  function segarFav(b) { const on = favAda(curSlug, b.dataset.fav); b.setAttribute('aria-pressed', String(on)); b.title = on ? 'Hapus dari favorit' : 'Tambah ke favorit'; b.setAttribute('aria-label', b.title); }
  function ubahFavorit(slug, id) {
    FAVORIT = bacaJson('hukumapa-favorit', []);
    const ada = favAda(slug, id), x = slug === curSlug && PASAL.find(y => y.id === id);
    FAVORIT = ada ? FAVORIT.filter(f => f.s !== slug || f.p !== id) : [{ s: slug, p: id, n: x ? sebut(x.p) + ', ' + regName(slug) : regName(slug), k: x ? rapi(x.teks).slice(0, 140) : (kenal(slug) || {}).judul || '', w: Date.now() }, ...FAVORIT];
    simpanan.isi('hukumapa-favorit', JSON.stringify(FAVORIT)); segarFavorit(); K.sinkron('favorit', window);
    if (!ada) pesan('Ditambahkan ke Favorit.');
  }
  function segarFavorit() { $('content').querySelectorAll('[data-fav]').forEach(segarFav); renderMenu(halaman); if (halaman === 'favorit') gambarLembar(); }
  $('content').addEventListener('click', e => { const b = e.target.closest('[data-fav]'); if (b) ubahFavorit(curSlug, b.dataset.fav); });
  let letakT;
  function catatLetak(slug, id) {
    LETAK[slug] = [id || (LETAK[slug] || [])[0] || '', Date.now()];
    clearTimeout(letakT); letakT = setTimeout(() => { const x = LETAK[slug]; Object.assign(LETAK, bacaJson('hukumapa-letak', {})); if (x) LETAK[slug] = x; simpanan.isi('hukumapa-letak', JSON.stringify(LETAK)); K.sinkron('letak', window); }, 400);
  }
  $('stRiwayat').addEventListener('click', () => { clearTimeout(letakT); for (const k of Object.keys(LETAK)) delete LETAK[k]; simpanan.isi('hukumapa-letak', '{}'); K.sinkron('letak', window); });
  function renderMenu(nama) {
    if (REG && curSlug) {
      const ada = SEMAT.includes(curSlug), b = $('tbSemat');
      b.setAttribute('aria-pressed', String(ada)); b.title = ada ? 'Lepas sematan' : 'Sematkan peraturan ini'; b.lastElementChild.textContent = ada ? 'Lepas sematan' : 'Sematkan di panel kiri';
      const x = pasalKini(), on = x && favAda(curSlug, REG.jenis_dokumen ? '' : x.id);
      $('lnFav').lastElementChild.textContent = REG.jenis_dokumen ? (on ? 'Hapus putusan dari favorit' : 'Tambah putusan ke favorit') : (x ? sebut(x.p) : 'Pasal ini') + (on ? ': hapus dari favorit' : ' ke favorit');
    }
  }
  $('tbSemat').addEventListener('click', () => {
    SEMAT = bacaJson('hukumapa-sematan', []);
    SEMAT = SEMAT.includes(curSlug) ? SEMAT.filter(s => s !== curSlug) : [...SEMAT, curSlug];
    simpanan.isi('hukumapa-sematan', JSON.stringify(SEMAT)); renderMenu('baca'); K.sinkron('sematan', window);
  });

  /* Panel tengah untuk semua halaman selain pembaca. */
  let halaman = 'awal', sub = '';          // halaman yang tampil dan bagian yang dipilih
  let modus = '', p2Cari = '';
  const MODUS = { direktori: 'paket', kontribusi: 'paket' };
  const BAGIAN_ST = [['tampilan', 'Tampilan', 'Tema, ukuran huruf, kontras'], ['pembaruan', 'Pembaruan', 'Paket peraturan dan aplikasi'], ['data', 'Riwayat dan catatan', 'Tersimpan di komputer ini'], ['ai', 'Sambung ke AI', 'Claude Desktop, Cursor, Antigravity'], ['cara', 'Cara memakai', 'Tab, belah layar, dan riwayat pasal'], ['tentang', 'Tentang HukumApa', 'Kredit, lisensi, sumber naskah']];
  const cocok = (t, q) => { const h = rbNorm(t); return rbNorm(q).split(/\s+/).filter(Boolean).every(x => h.includes(x)); };
  const judulMk = r => /^Perkara Konstitusi/i.test(r.pokok || '') ? r.judul : String(r.pokok || r.judul).replace(/^Pengujian (Materiil |Formil )?/i, '').replace(/ \([^)]*\)\.?$/, '').replace(/\.$/, '');
  const terakhir = () => [...DAFTAR, ...PUTUSAN].filter(r => LETAK[r.slug] || RIWAYAT[r.slug]).map(r => [r, (LETAK[r.slug] || [])[1] || RIWAYAT[r.slug][1]]).sort((a, b) => b[1] - a[1]).slice(0, 40).map(x => x[0]);
  const sebutId = id => { const m = String(id || '').match(/^(?:batang-)?pasal-(.+)$/); return m ? 'Pasal ' + m[1] : ''; };
  const PANEL = {
    catatan: { judul: 'Catatan', ph: 'Cari catatan', sub: () => 'Hanya tersimpan di komputer ini',
      saring: () => { const ls = [...new Set([...CATATAN.values()].map(t => (t.isi.label || '').trim()).filter(Boolean))].sort(); if (!ls.includes(ctLabelAktif)) ctLabelAktif = ''; return ls.length ? '<select id="ctL" aria-label="Saring label"><option value="">Semua label</option>' + ls.map(l => '<option' + (l === ctLabelAktif ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>' : ''; },
      baris: q => [...CATATAN.values()].filter(t => (!ctLabelAktif || t.isi.label === ctLabelAktif) && cocok([t.isi.nama, t.isi.catatan, t.isi.label, ...t.isi.sorotan.map(s => s.tampil)].join(' '), q)).sort((a, b) => String(b.isi.diubah || '').localeCompare(String(a.isi.diubah || '')))
        .map(t => ({ id: kunciT(t.slug, t.anchor), a: t.isi.nama, b: rapi(t.isi.catatan || (t.isi.sorotan[0] || {}).tampil || ''), k: t.isi.label ? '<em>' + esc(t.isi.label) + '</em>' : '' })), kosong: 'Belum ada catatan atau sorotan.' },
    paket: { judul: 'Tambah peraturan', ph: 'Cari topik atau peraturan', sub: () => KAT.peraturan.length.toLocaleString('id-ID') + ' peraturan bisa diunduh',
      baris: q => [...(q ? [] : [{ id: '', a: 'Semua paket', b: 'Unduh, perbarui, atau pasang dari berkas' }, { h: '#direktori', on: halaman === 'direktori', a: 'Cari di direktori', b: 'Semua peraturan pusat menurut JDIH BPK' }, { h: '#kontribusi', on: halaman === 'kontribusi', a: 'Minta peraturan', b: 'Kalau belum ada di daftar' }]),
        ...KAT.paket.filter(p => !q || cocok(p.nama + ' ' + p.deskripsi, q) || isiPaket(p).some(r => cocok(rbHay(r), q))).map(p => { const xs = isiPaket(p), ada = xs.filter(r => terpasang(r.slug)).length;
          return { id: p.id, a: p.nama, b: xs.length + ' peraturan, ' + uk(jml(xs)), k: ada === xs.length ? '<em class="tx-ok">Terpasang</em>' : ada ? '<em>' + ada + ' terpasang</em>' : '' }; })], kosong: 'Tidak ada topik yang cocok.' },
    setelan: { judul: 'Setelan', baris: () => BAGIAN_ST.map(([id, a, b]) => ({ id, a, b })) }
  };
  let p2Baris = [];
  const p2Ke = x => x.h || '#' + modus + (x.id ? '/' + encodeURIComponent(x.id) : '');
  function renderP2(gulir) {
    const c = PANEL[modus]; if (!c) return;
    const ada = halaman === modus;
    p2Baris = c.baris(p2Cari.trim());
    $('p2J').textContent = c.judul; $('p2S').textContent = c.sub ? c.sub(p2Baris) : ''; $('p2S').hidden = !c.sub;
    $('p2C').hidden = !c.ph; if (c.ph) { $('p2Q').placeholder = c.ph; $('p2Q').setAttribute('aria-label', c.ph); }
    $('p2F').innerHTML = c.saring ? c.saring() : ''; $('p2F').hidden = !$('p2F').innerHTML;
    $('p2L').innerHTML = p2Baris.map(x => { const on = x.on || (ada && !x.h && x.id === sub); return '<li><a class="br" href="' + esc(p2Ke(x)) + '"' + (on ? ' aria-current="true"' : '') + '><span class="br-a"><b>' + esc(x.a) + '</b>' + (x.k || '') + '</span><span class="br-b">' + esc(x.b || '') + '</span></a></li>'; }).join('') || '<li class="br-k">' + esc(c.kosong || '') + '</li>';
    if (gulir) { const a = $('p2L').querySelector('[aria-current]'); if (a) a.scrollIntoView({ block: 'nearest' }); else $('p2L').scrollTop = 0; }
  }
  function renderIsi() {
    if (halaman === 'awal' || halaman === 'baru') renderDepan();
    else if (halaman === 'putusan-mk' && sub) renderMk();
    else if (HALAMAN[halaman] === 'lembar') gambarLembar();
    else if (halaman === 'catatan') renderCt();
    else if (halaman === 'setelan') document.querySelectorAll('#setelan [data-st]').forEach(x => { x.hidden = x.dataset.st !== sub; });
    else if (halaman === 'paket') { $('pkSemua').hidden = !!sub; renderPaket(); }
  }
  // Bagian pertama dipilih sendiri bila alamatnya belum menyebut bagian.
  function bagianBawaan() {
    if (sub || !['catatan', 'setelan'].includes(halaman)) return;
    const x = PANEL[halaman].baris(p2Cari.trim())[0]; sub = x ? x.id : '';
  }
  function tampilPanel(nama, s) {
    const baru = MODUS[nama] || nama;
    const pindah = baru !== modus;
    if (pindah) { p2Cari = ''; $('p2Q').value = ''; }
    halaman = nama; modus = PANEL[baru] ? baru : ''; sub = s || '';
    $('p2').hidden = !modus; $('kbB').hidden = nama === 'baca' || nama === 'banding' || nama === 'pdf' || utama && !(modus || ['rincian', 'belum'].includes(nama) || nama === 'putusan-mk' && sub); $('kbBj').textContent = JUDUL_HAL[nama] || ''; $('menuBtn2').hidden = !modus;
    document.documentElement.classList.toggle('ada-daftar', !!modus);
    if ((nama === 'awal' || nama === 'baru') && pindah && $('hq').value) { $('hq').value = ''; }
    if (nama === 'awal' || nama === 'baru') cariDepan();
    if (nama !== 'baca') { bagianBawaan(); renderP2(pindah); renderIsi(); }
    renderMenu(nama); tutupPop(); closeSide();
  }
  // Dipanggil sesudah katalog atau isi perpustakaan berubah.
  function segarPanel() { renderMenu(halaman); if (halaman !== 'baca') { bagianBawaan(); renderP2(); renderIsi(); } }
  let p2T;
  $('p2Q').addEventListener('input', () => { clearTimeout(p2T); p2T = setTimeout(() => {
    p2Cari = $('p2Q').value;
    renderP2();
  }, 160); });
  $('p2Q').addEventListener('keydown', e => { if (e.key === 'Escape' && $('p2Q').value) { e.preventDefault(); $('p2Q').value = ''; $('p2Q').dispatchEvent(new Event('input')); } });
  $('p2F').addEventListener('change', e => { if (e.target.id === 'ctL') ctLabelAktif = e.target.value; renderP2(); });
  let isiNo = 0;
  /* Putusan MK. */
  async function renderMk() {
    const el = $('mkIsi'), ke = ++isiNo, r = putusanMk().find(x => x.slug === sub);
    if (!r) { el.innerHTML = '<h1>Putusan MK</h1><p class="ks">Putusan ini tidak ada di katalog.</p>'; return; }
    const ada = terpasang(r.slug), uji = [...String(r.pokok || '').matchAll(/Pasal (\d+[A-Z]*) UU (\d+)\/(\d{4})/g)];
    let h = '<h1>Putusan MK Nomor ' + esc(r.nomor) + '</h1><p class="ks">Diucapkan ' + esc(r.tanggal) + '</p><p class="hs">' + esc(r.hasil) + '</p><p class="pj1">' + esc(r.judul) + '</p>'
      + '<div class="pk-atas">' + (!ada ? '<button class="ai-go" data-unduh="' + esc(r.slug) + '">Unduh putusan (' + uk(r.ukuran) + ')</button>' : '<a class="ai-go" href="' + esc(link(r.slug)) + '">Baca putusan</a>' + (usang(r) ? '<button class="tb" data-unduh="' + esc(r.slug) + '">Perbarui</button>' : '')) + '<a class="tb" href="' + esc(r.pdf) + '">PDF resmi ↗</a>' + (ada ? '<button class="tb" data-hapus="' + esc(r.slug) + '">Hapus</button>' : '') + '</div>';
    if (uji.length) h += '<h2>Pasal yang diuji</h2><p class="pk-atas">' + uji.map(([t, no, n, th]) => { const u = KAT.peraturan.find(x => x.jenis === 'Undang-Undang' && String(x.nomor) === n && String(x.tahun) === th); return u ? '<a class="tb" href="' + esc(link(u.slug, 'pasal-' + no)) + '">' + esc(t) + '</a>' : '<span class="tb mati">' + esc(t) + '</span>'; }).join('') + '</p>';
    el.innerHTML = h + '<div id="mkLanjut"></div>'; kunciTombol();
    if (!ada) return;
    let d; try { d = (await loadReg(r.slug)).data; } catch (e) { return; }
    if (ke !== isiNo || !$('mkLanjut')) return;
    $('mkLanjut').innerHTML = ((d.ringkas || []).length ? '<h2>Ringkasan amar</h2><ol class="ra">' + d.ringkas.map(t => '<li>' + esc(t) + '</li>').join('') + '</ol><p class="ks">Ringkasan ini dibuat HukumApa, bukan bagian putusan.</p>' : '')
      + '<h2>Isi putusan</h2><div class="dr">' + d.isi.map(n => '<a class="rw" href="' + esc(link(r.slug, babId(n))) + '"><span><b>' + esc(judulKapital(n.judul)) + '</b></span>' + ikn('lipat', 15) + '</a>').join('') + '</div>';
  }

  /* Catatan: ubah langsung di panel kanan. */
  function renderCt() {
    const t = CATATAN.get(sub), el = $('ctSatu');
    $('ctAtas').hidden = !CATATAN.size;
    if (!t) { el.innerHTML = '<h1>Catatan</h1><p class="pj1">Untuk menambah, buka sebuah pasal lalu tekan Catatan di atas bacaan. Untuk menyorot, blok kalimatnya lalu tekan Sorot.</p>'; return; }
    const [a, ...b] = t.isi.nama.split(', ');
    el.innerHTML = '<h1>' + esc(a) + '</h1><p class="ks">' + esc(b.join(', ')) + '</p>' + t.isi.sorotan.map(s => '<p class="bunyi"><mark class="sr">' + esc(s.tampil) + '</mark></p>').join('')
      + '<form class="ctf" id="ctForm"><label>Catatan<textarea name="t" rows="6" maxlength="20000" placeholder="Tulis catatan"></textarea></label><label>Label<input name="l" maxlength="60" placeholder="Misalnya: Skripsi" autocomplete="off"></label><div class="pk-atas"><button class="ai-go" type="submit">Simpan</button><a class="tb" href="' + esc(link(t.slug, t.anchor)) + '">Buka pasalnya</a><button class="tb" type="button" id="ctBuang">Hapus</button></div></form>';
    const f = $('ctForm'); f.t.value = t.isi.catatan || ''; f.l.value = t.isi.label || '';
    f.addEventListener('submit', async e => { e.preventDefault(); if (await simpanTanda(t.slug, t.anchor, { catatan: f.t.value.trim(), label: f.l.value.trim() })) { if (t.slug === curSlug) pasangTanda(t.anchor); pesan('Catatan disimpan.'); if (!CATATAN.has(sub)) { sub = ''; bagianBawaan(); renderIsi(); } renderP2(); } });
    $('ctBuang').addEventListener('click', async e => {
      if (!yakin(e.currentTarget, 'Yakin hapus?')) return;
      if (await simpanTanda(t.slug, t.anchor, { catatan: '', label: '', sorotan: [] })) { if (t.slug === curSlug) pasangTanda(t.anchor); sub = ''; bagianBawaan(); renderP2(); renderIsi(); pesan('Catatan dihapus.'); }
    });
  }

  /* Bilah di atas bacaan. */
  const pasalKini = () => PASAL[activeIdx] || PASAL[urutAktif[0]] || null;
  const alatKe = (pilih) => { const x = pasalKini(); tutupPop(); if (!x) return; const b = document.getElementById(x.id).querySelector(pilih); if (b) b.click(); };
  $('tbCatat').addEventListener('click', () => alatKe('.no [data-catat]'));
  $('lnFav').addEventListener('click', () => { const x = pasalKini(); if (REG.jenis_dokumen) ubahFavorit(curSlug, ''); else if (x) ubahFavorit(curSlug, x.id); });
  $('lnSalin').addEventListener('click', () => { const x = pasalKini(); alatKe('.no .cp[data-cp]'); if (x) pesan(sebut(x.p) + ' disalin.'); });
  $('lnLapor').addEventListener('click', () => alatKe('.no [data-lapor]'));
  $('lnSorot').addEventListener('click', () => { tutupPop(); pesan('Blok kalimat di bacaan, lalu tekan Sorot.'); });
  $('tbSaring').addEventListener('click', () => { const on = $('tbSaring').getAttribute('aria-pressed') !== 'true'; $('tbSaring').setAttribute('aria-pressed', String(on)); $('reader').classList.toggle('saring', on); hitungAktif(); activeIdx = -2; updateActive(); });
  // Dua kotak kecil: tampilan (Aa) dan Lainnya.
  function tutupPop() { for (const id of ['lnPop']) $(id).hidden = true; document.querySelectorAll('[data-pop]').forEach(b => b.setAttribute('aria-expanded', 'false')); }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pop]');
    if (b) { const buka = $(b.dataset.pop).hidden; tutupPop(); if (buka) { bukaCetak(false); renderMenu(halaman); $('tbBanding').hidden = !bisaBanding(); $(b.dataset.pop).hidden = false; b.setAttribute('aria-expanded', 'true'); } }
    else tutupPop();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') tutupPop(); });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-atur]'); if (!b) return;
    const [k, v] = b.dataset.atur.split(':');
    if (k === 'tema') { pasangTema(v); ingatan('hukumapa-tema', v); K.tampil(window); }
    else if (k === 'kontras') { pasangKontras(v === 'tinggi'); ingatan('hukumapa-kontras', v); K.tampil(window); }
    else ubahUkuran(v === '0' ? 100 : UKURAN[Math.max(0, Math.min(UKURAN.length - 1, UKURAN.indexOf(ukuran) + +v))]);
  });
  if (/Mac/.test(navigator.platform)) document.documentElement.classList.add('mac');
  $('kbB').addEventListener('click', e => { if (e.target.id === 'kbBj' && !$('menuBtn2').hidden) $('menuBtn2').click(); });


  /* ---------- Bacaan di dalam tab ---------- */
  // Tiap tab adalah bingkai (iframe) berisi halaman ini; bilah tab, panel, dan menu ada di kerangka.js.
  const JEJAK = []; let jejakKe = -1, jejakPindah = false;
  // Tombol Kembali hanya untuk tab ini. Riwayat bawaan peramban bercampur antartab, jadi tidak dipakai.
  function catatJejak(h) {
    if (jejakPindah) jejakPindah = false;
    else if (['paket', 'setelan', 'catatan', 'direktori'].includes(h.split('/')[0]) && String(JEJAK[jejakKe]).split('/')[0] === h.split('/')[0]) JEJAK[jejakKe] = h;   // berpindah bagian di halaman yang sama
    else if (JEJAK[jejakKe] !== h) { JEJAK.splice(jejakKe + 1); JEJAK.push(h); jejakKe = JEJAK.length - 1; }
    document.querySelectorAll('[data-kembali]').forEach(b => { b.hidden = jejakKe < 1; });
  }
  function mundur() {
    if (jejakKe < 1) return;
    jejakKe--; jejakPindah = true; location.hash = JEJAK[jejakKe];
  }
  const alamatKini = () => { const h = decodeURIComponent(location.hash.slice(1)) || 'awal', x = PASAL[activeIdx]; return halaman === 'baca' && x && curSlug === h.split('/')[0] ? curSlug + '/' + x.id : h; };
  const JUDUL_HAL = { awal: 'HukumApa', baru: 'Tab baru', 'putusan-mk': 'Putusan MK', 'putusan-pengadilan': 'Putusan Pengadilan', beranda: 'Perpustakaanku', peraturan: 'Peraturan', perda: 'Peraturan Daerah', terakhir: 'Terakhir dibaca', favorit: 'Favorit', forum: 'Forum', opini: 'Opini', akun: 'Akun', paket: 'Tambah peraturan', direktori: 'Direktori', setelan: 'Setelan', catatan: 'Catatan', kontribusi: 'Minta peraturan' };
  function judulTab() {
    const h = decodeURIComponent(location.hash.slice(1)).split('/');
    if (halaman === 'baca') return REG ? REG.singkatan : h[0];
    if (halaman === 'banding') return (BANDING[h[1]] || {}).nama || 'Bandingkan ' + regName(h[1]);
    if (halaman === 'pdf') { const d = DOKUMEN.find(x => x.id === +h[1]); return d ? namaDok(d) : 'PDF'; }
    if (halaman === 'belum') return regName(h[0]);
    if (halaman === 'rincian') return 'Rincian ' + (/^\d+$/.test(h[1]) ? '' : regName(h[1]));
    return JUDUL_HAL[halaman] || 'HukumApa';
  }
  function kabarkan() {
    catatJejakPasal();
    K.kabar(window, { alamat: alamatKini(), judul: judulTab(), halaman, slug: halaman === 'baca' ? curSlug : '', pasal: halaman === 'baca' ? (pasalKini() || {}).id || '' : '' });
  }
  // Kembali ke peraturan sebelumnya berarti ke pasal yang terakhir terbaca di sana.
  function catatJejakPasal() { if (halaman === 'baca' && String(JEJAK[jejakKe] || '').split('/')[0] === curSlug) JEJAK[jejakKe] = alamatKini(); }
  const HAL_DAFTAR = ['awal', 'terakhir', 'favorit', 'beranda', 'peraturan', 'putusan-mk', 'putusan-pengadilan', 'perda', 'forum', 'opini', 'akun', 'catatan', 'paket', 'direktori', 'setelan', 'kontribusi', 'rincian'];
  // Halaman menu selalu tampil di tab HukumApa, bacaan selalu di tab sendiri. Tautan antarbacaan tetap di tab yang sama.
  addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return;
    const h = decodeURIComponent(a.getAttribute('href').slice(1)) || 'awal', ke = h.split('/')[0];
    if (ke === 'awal' && !utama) { e.preventDefault(); K.depan(); return; }
    const pindahTab = e.metaKey || e.ctrlKey || utama !== HAL_DAFTAR.includes(ke);
    if (pindahTab) { e.preventDefault(); K.buka(h, { baru: e.metaKey || e.ctrlKey }); }
  }, true);
  addEventListener('pointerdown', () => K.klik(window), true);
  document.addEventListener('click', e => {
    if (e.target.closest('[data-kembali]')) mundur();
    else if (e.target.closest('[data-tutup-sisi]')) K.tutupSisi(window);
  });

  /* Bilah pasal: pasal dalam bab yang sedang terbaca, dengan jalan ke bab sebelum dan sesudahnya. */
  let KELOMPOK = [], kelKe = -1, KEL_DARI = new Map();
  function susunKelompok() {
    KELOMPOK = []; KEL_DARI = new Map(); kelKe = -1;
    PASAL.forEach((x, i) => {
      const b = x.path.find(p => ['bab', 'aturan', 'perubahan', 'lampiran'].includes(p.jenis));
      const kunci = b || null, akhir = KELOMPOK[KELOMPOK.length - 1];
      if (!akhir || akhir.kunci !== kunci && !(b && b.jenis === 'lampiran' && akhir.kunci && akhir.kunci.judul === b.judul)) KELOMPOK.push({ kunci, pendek: !b ? '' : b.jenis === 'bab' && b.nomor ? 'Bab ' + b.nomor : judulKapital(b.judul), judul: !b ? '' : b.jenis === 'bab' && b.nomor ? 'Bab ' + b.nomor + ' ' + judulKapital(b.judul) : judulKapital(b.judul), isi: [] });
      KELOMPOK[KELOMPOK.length - 1].isi.push(i); KEL_DARI.set(i, KELOMPOK.length - 1);
    });
  }
  // Kolom pasal yang sempit: pasal dalam bab yang sedang terbaca. Statusnya ditunjukkan dengan warna.
  function renderStrip() {
    const i = activeIdx < 0 ? 0 : activeIdx, k = KEL_DARI.has(i) ? KEL_DARI.get(i) : -1, g = KELOMPOK[k], s = $('strip'), x = PASAL[activeIdx];
    $('kbJ').textContent = REG.singkatan + (x ? ', ' + sebut(x.p) : ''); $('kbJ').title = $('kbJ').textContent + (g && g.judul ? ' (' + g.judul + ')' : '');
    if (k !== kelKe) {
      kelKe = k; $('psB').textContent = g ? g.pendek : ''; $('psB').title = g ? g.judul : '';
      const tepi = (n, arah) => { const y = KELOMPOK[n]; return y && y.isi.length ? '<a class="sbt tp" href="' + esc(href(PASAL[y.isi[0]].id)) + '" title="' + esc(y.judul) + '">' + (arah < 0 ? '↑ ' : '↓ ') + esc(y.pendek.length > 12 ? y.pendek.slice(0, 11) + '…' : y.pendek || 'Lainnya') + '</a>' : ''; };
      s.innerHTML = g ? tepi(k - 1, -1) + g.isi.map(j => { const [st, t] = stNav(PASAL[j].p), n = sebut(PASAL[j].p); return '<a class="sbt' + (st ? ' s-' + st : '') + (n.length > 12 ? ' pj' : '') + '" data-i="' + j + '" href="' + esc(href(PASAL[j].id)) + '"' + (t || n.length > 12 ? ' title="' + esc(n + (t ? ', ' + t : '')) + '"' : '') + '>' + esc(n) + '</a>'; }).join('') + tepi(k + 1, 1) : '';
      s.scrollTop = 0;
    }
    s.querySelectorAll('[aria-current]').forEach(a => a.removeAttribute('aria-current'));
    const a = s.querySelector('[data-i="' + activeIdx + '"]');
    if (a) {
      a.setAttribute('aria-current', 'true');
      const r = a.getBoundingClientRect(), w = s.getBoundingClientRect();
      if (r.top < w.top + 30 || r.bottom > w.bottom - 30) s.scrollTop += r.top - w.top - w.height / 3;
    }
  }
  $('strip').addEventListener('click', e => { const a = e.target.closest('a'); if (a) { clearSearch(); if (a.getAttribute('href') === location.hash) { e.preventDefault(); route(); } } });
  // Tinggi kepala berubah menurut lebar bacaan dan ada tidaknya bilah pasal.
  const garisBaca = () => $('kb').offsetHeight + 26;
  new ResizeObserver(() => document.documentElement.style.setProperty('--kb', ($('reader').hidden ? $('kbB').offsetHeight : $('kb').offsetHeight) + 'px')).observe($('kb'));
  // Saat lebar bacaan berubah (dibelah, panel dibuka), pasal yang sedang dibaca tetap di tempatnya.
  let jangkar = null, lebarLama = innerWidth;
  const catatJangkar = () => { const x = PASAL[activeIdx], el = x && document.getElementById(x.id); jangkar = el && !$('reader').hidden ? [el, el.getBoundingClientRect().top] : null; };
  addEventListener('scroll', catatJangkar, { passive: true });
  addEventListener('resize', () => {
    if (innerWidth === lebarLama) return; lebarLama = innerWidth;
    if (jangkar && jangkar[0].isConnected && !$('reader').hidden) { const d = jangkar[0].getBoundingClientRect().top - Math.min(jangkar[1], garisBaca()); if (Math.abs(d) > 2) scrollBy(0, d); }
  });
  // Daftar pasal: sempit (nomor saja) atau lebar (daftar isi lengkap). Di jendela yang sempit, daftar lebar menutup sementara di atas bacaan.
  const TIPIS = () => innerWidth < 760;
  function aturDaftar(lebar, simpan) {
    const d = document.documentElement.dataset;
    if (lebar) d.daftar = 'lebar'; else delete d.daftar;
    for (const b of document.querySelectorAll('[data-daftar-tombol]')) { b.setAttribute('aria-expanded', String(lebar)); b.title = lebar ? 'Sempitkan daftar pasal' : 'Lebarkan daftar pasal'; b.setAttribute('aria-label', b.title); }
    if (simpan && !TIPIS()) simpanan.isi('hukumapa-daftar', lebar ? 'lebar' : 'sempit');
    if (lebar) { const a = $('nav').querySelector('.pl.on'); if (a) $('nav').scrollTop = a.offsetTop - $('nav').clientHeight / 3; }
  }
  const daftarLebar = () => document.documentElement.dataset.daftar === 'lebar';
  document.addEventListener('click', e => { if (e.target.closest('[data-daftar-tombol]')) aturDaftar(!daftarLebar(), true); else if (TIPIS() && daftarLebar() && !e.target.closest('#sidebar')) aturDaftar(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && TIPIS() && daftarLebar()) aturDaftar(false); });
  if (!TIPIS()) aturDaftar(simpanan.ambil('hukumapa-daftar') === 'lebar');

  /* ---------- Bandingkan lama dan baru ---------- */
  // Pasangan undang-undang lama dan penggantinya, disusun menurut pokok bahasan: [judul, pasal lama, pasal baru].
  const BANDING = { 'uu-13-2003': { dengan: 'uu-27-2026', nama: 'Ketenagakerjaan', judul: 'Perjanjian kerja waktu tertentu', topik: [['Dasar dan jangka waktu', ['56'], ['80', '82']], ['Bentuk perjanjian', ['57'], ['83']], ['Masa percobaan', ['58'], ['86']], ['Pekerjaan yang boleh', ['59'], ['87']], ['Uang kompensasi', ['61A'], ['88']], ['Mengakhiri sebelum waktunya', ['62'], ['90']]] } };
  const pasanganDari = slug => BANDING[slug] ? slug : Object.keys(BANDING).find(k => BANDING[k].dengan === slug);
  const kataB = t => String(t || '').split(/\s+/).filter(Boolean), polos = w => w.toLowerCase().replace(/^[.,;:()]+|[.,;:()]+$/g, '');
  // Kata di a yang ada di b menurut urutannya (LCS); hasilnya larik ya/tidak sepanjang a.
  function sepadan(a, b) {
    const m = a.length, n = b.length, d = new Uint16Array((m + 1) * (n + 1)), w = n + 1;
    for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) d[i * w + j] = a[i] === b[j] ? d[(i + 1) * w + j + 1] + 1 : Math.max(d[(i + 1) * w + j], d[i * w + j + 1]);
    const ya = new Array(m).fill(false); let i = 0, j = 0;
    while (i < m && j < n) { if (a[i] === b[j]) { ya[i] = true; i++; j++; } else if (d[(i + 1) * w + j] >= d[i * w + j + 1]) i++; else j++; }
    return [ya, d[0]];
  }
  // Baris-baris satu pasal: [tingkat, label, teks].
  function barisPasal(ayat) {
    const o = [];
    for (const a of ayat || []) {
      o.push([0, a.nomor ? '(' + a.nomor + ')' : '', a.teks]);
      for (const h of a.huruf || []) {
        o.push([1, h.label, h.teks]);
        for (const g of h.angka || []) { o.push([2, g.label, g.teks]); for (const z of g.sub || []) { o.push([3, z.label, z.teks]); for (const y of z.sub2 || []) o.push([4, y.label, y.teks]); if (z.penutup) o.push([3, '', z.penutup]); } if (g.penutup) o.push([2, '', g.penutup]); }
        if (h.penutup) o.push([1, '', h.penutup]);
      }
      if (a.penutup) o.push([0, '', a.penutup]);
    }
    return o.map(x => [...x, kataB(x[2]).map(polos)]);
  }
  function htmlBanding(barisA, barisB) {
    return barisA.map(([t, l, teks, w]) => {
      let ya = null, nilai = .4;
      for (const y of barisB) {
        if (2 * Math.min(w.length, y[3].length) / ((w.length + y[3].length) || 1) <= nilai) continue;
        const [s, n] = sepadan(w, y[3]), r = 2 * n / ((w.length + y[3].length) || 1);
        if (r > nilai) { nilai = r; ya = s; if (r === 1) break; }
      }
      const ks = kataB(teks); let o = '', buka = false;
      ks.forEach((k, i) => { const beda = !ya || !ya[i]; if (beda !== buka) { o += (buka ? '</span>' : '') + (i ? ' ' : '') + (beda ? '<span class="bd">' : ''); buka = beda; } else if (i) o += ' '; o += esc(k); });
      const lb = l && !/[.)]$/.test(String(l)) ? l + '.' : l;
      return '<div class="ay l' + t + '">' + '<span></span>'.repeat(t) + '<span class="n">' + esc(lb || '') + '</span><span>' + o + (buka ? '</span>' : '') + '</span></div>';
    }).join('');
  }
  let bdNo = 0, bdTanda = true;
  async function renderBanding(a, b) {
    const ke = ++bdNo, el = $('banding'), P = BANDING[a] && (!b || BANDING[a].dengan === b) ? BANDING[a] : null;
    const kiri = a, kanan = P ? P.dengan : a, kurang = [...new Set([kiri, kanan])].filter(s => !terpasang(s));
    const kepala = (judul, topik, kelas) => '<div class="kb"><div class="kb-a"><button class="ab" type="button" data-kembali aria-label="Kembali" title="Kembali"' + (jejakKe < 1 ? ' hidden' : '') + '>' + ikn('kiri') + '</button><h1 class="kb-j">' + esc(judul) + '</h1><span class="rg"></span>'
      + (kelas ? '<button type="button" class="ab on" id="bdTutup" title="Kembali ke bacaan">' + ikn('buku') + '<span class="ob">Baca biasa</span></button><button type="button" class="ab" id="bdTanda" aria-pressed="' + bdTanda + '" title="Tandai kata yang berbeda">' + ikn('sorot') + '<span class="ob">Tandai perbedaan</span></button>' : '') + '<button type="button" class="ab ts" data-tutup-sisi title="Tutup sisi ini" aria-label="Tutup sisi ini">' + ikn('silang') + '</button></div>'
      + (topik.length > 1 ? '<nav class="strip" id="bdStrip" aria-label="Pokok bahasan">' + topik.map((t, i) => '<button type="button" class="sbt" data-k="' + i + '">' + esc(t) + '</button>').join('') + '</nav>' : '') + '</div>';
    if (kurang.length) {
      const xs = kurang.map(diKatalog).filter(Boolean);
      el.innerHTML = kepala('Bandingkan ' + (P ? P.nama : regName(a)), [], false) + '<div class="bd-isi"><p class="pj1">Unduh dulu ' + xs.map(r => esc(r.singkatan)).join(' dan ') + '. Sesudah itu perbandingannya bisa dibuka tanpa internet.</p><p><button class="ai-go" type="button" data-unduh="' + esc(xs.map(r => r.slug).join(' ')) + '">Unduh (' + uk(jml(xs)) + ')</button></p></div>';
      kunciTombol(); return;
    }
    let A, B; try { A = await loadReg(kiri); B = await loadReg(kanan); } catch (e) { el.innerHTML = '<p class="loading">Gagal membuka dokumen. ' + esc(e) + '</p>'; return; }
    if (ke !== bdNo) return;
    const cari1 = (R, n) => (R.PASAL.find(x => x.p.nomor === n && !String(x.id).startsWith('batang-')) || {}).p;
    const kini = p => p.versi && p.versi.length ? p.versi[p.versi.length - 1].ayat : p.ayat;
    let bagian;
    if (P) bagian = P.topik.map(([t, l, r]) => ({ t, l: l.map(n => cari1(A, n)).filter(Boolean).map(p => ['Pasal ' + p.nomor, kini(p), link(kiri, pid(p)), '']), r: r.map(n => cari1(B, n)).filter(Boolean).map(p => ['Pasal ' + p.nomor, kini(p), link(kanan, pid(p)), '']) }));
    else bagian = A.PASAL.filter(x => x.p.versi && x.p.versi.length > 1 || x.p.versi && x.p.versi.length && x.p.versi[0].status === 'disisipkan').map(({ p }) => {
      const v = p.versi, n = v[v.length - 1], o = v.length > 1 ? v[v.length - 2] : null, t = link(a, pid(p)), ket = x => [STATUS_VERSI[x.status] || '', x.sumber].filter(Boolean).join(', ');
      return { t: 'Pasal ' + p.nomor, l: [['Sebelumnya', o ? o.ayat : [], '', o ? ket(o) : 'Pasal ini belum ada.']], r: [['Sekarang', n.ayat || [], t, ket(n)]] };
    });
    const sr = r => { const k = rbKelas(r.status); return '<em class="tx-' + (k === 'dicabut' ? 'cabut' : 'ok') + '">' + esc(r.status) + '</em>'; };
    const ra = terpasang(kiri), rb2 = terpasang(kanan);
    const kolom = P ? [['<b>' + esc(ra.judul) + '</b>', esc(nomorPendek(ra)) + ', ' + sr(ra)], ['<b>' + esc(rb2.judul) + '</b>', esc(nomorPendek(rb2)) + ', ' + sr(rb2)]] : [['<b>Sebelum diubah</b>', esc(nomorPendek(ra))], ['<b>Sesudah diubah</b>', esc(ra.perubahan || nomorPendek(ra))]];
    if (!bagian.length) { el.innerHTML = kepala(ra.singkatan, [], true) + '<div class="bd-isi"><p class="pj1">Belum ada pasal ' + esc(ra.singkatan) + ' yang tercatat berubah. Untuk membandingkannya dengan peraturan lain, tekan Belah layar lalu pilih peraturannya di sisi yang baru.</p></div>'; pasangBd(a); return; }
    el.innerHTML = kepala(P ? P.judul : ra.singkatan + ', ' + bagian.length + ' pasal yang berubah', bagian.map(x => x.t), true) + '<div class="bd-kol">' + kolom.map(([x, y]) => '<div>' + x + '<span>' + y + '</span></div>').join('') + '</div><div class="bd-isi" id="bdIsi"></div>';
    pasangBd(a);
    const sisi = (xs, lawan) => xs.map(([n, ayat, tuju, ket]) => { const bs = barisPasal(ayat); return '<h3>' + (tuju ? '<a href="#' + esc(tuju.slice(1)) + '">' + esc(n) + '</a>' : esc(n)) + (ket ? ' <small>' + esc(ket) + '</small>' : '') + '</h3>' + (bs.length ? htmlBanding(bs, lawan) : ket && ket !== 'Pasal ini belum ada.' ? '<p class="ks">Pasal ini tidak berlaku lagi.</p>' : ''); }).join('');
    // Peraturan dengan banyak perubahan disusun sedikit demi sedikit supaya jendela tidak tersendat.
    for (let i = 0; i < bagian.length; i++) {
      const x = bagian[i], bl = x.l.flatMap(y => barisPasal(y[1])), br = x.r.flatMap(y => barisPasal(y[1]));
      $('bdIsi').insertAdjacentHTML('beforeend', '<section class="bd-s" data-k="' + i + '"><h2>' + esc(x.t) + '</h2><div class="bd-2"><div class="lama">' + sisi(x.l, br) + '</div><div class="baru">' + sisi(x.r, bl) + '</div></div></section>');
      if (i % 5 === 4) { await new Promise(r => setTimeout(r)); if (ke !== bdNo) return; }
    }
    tandaiBd();
  }
  function pasangBd(a) {
    const el = $('banding'); el.classList.toggle('polos', !bdTanda);
    $('bdTanda').addEventListener('click', () => { bdTanda = !bdTanda; el.classList.toggle('polos', !bdTanda); $('bdTanda').setAttribute('aria-pressed', String(bdTanda)); });
    $('bdTutup').addEventListener('click', () => { location.hash = '#' + (BANDING[a] ? BANDING[a].dengan : a); });
    const s = $('bdStrip'); if (s) s.addEventListener('click', e => { const b = e.target.closest('[data-k]'), t = b && el.querySelector('.bd-s[data-k="' + b.dataset.k + '"]'); if (t) { scrollBy(0, t.getBoundingClientRect().top - tinggiBd()); bdPilih = +b.dataset.k; tandaiBd(); } });
  }
  let bdPilih = -1;
  const tinggiBd = () => { const k = $('banding').querySelector('.kb'), c = $('banding').querySelector('.bd-kol'); return (k ? k.offsetHeight : 0) + (c ? c.offsetHeight : 0); };
  function tandaiBd() {
    const s = $('bdStrip'); if (!s || $('banding').hidden) return;
    let k = 0; for (const x of $('banding').querySelectorAll('.bd-s')) if (x.getBoundingClientRect().top <= tinggiBd() + 60) k = +x.dataset.k;
    if (bdPilih >= 0) k = bdPilih;
    s.querySelectorAll('[aria-current]').forEach(x => x.removeAttribute('aria-current'));
    const b = s.querySelector('[data-k="' + k + '"]'); if (!b) return; b.setAttribute('aria-current', 'true');
    const r = b.getBoundingClientRect(), w = s.getBoundingClientRect(); if (r.left < w.left + 20 || r.right > w.right - 20) s.scrollLeft += r.left - w.left - w.width / 3;
  }
  addEventListener('scroll', tandaiBd, { passive: true });
  for (const j of ['wheel', 'touchmove', 'keydown']) addEventListener(j, () => { bdPilih = -1; }, { passive: true });
  // Tombolnya hanya muncul bila memang ada yang bisa dibandingkan.
  const bisaBanding = () => !!pasanganDari(curSlug) || PASAL.some(x => x.p.versi && x.p.versi.length > 1);
  $('tbBanding').addEventListener('click', () => {
    const p = pasanganDari(curSlug);
    location.hash = p ? '#banding/' + p + '/' + BANDING[p].dengan : '#banding/' + curSlug;
  });

  /* ---------- Masuk (opsional, belum tersambung) ---------- */
  // Layarnya sudah ada, layanannya belum. Tidak ada alamat email atau data lain yang dikirim atau disimpan.
  const belumMasuk = cara => pesan('Masuk dengan ' + cara + ' belum aktif di versi ini. Semua fitur tetap bisa dipakai tanpa akun.');
  // Layar masuk disembunyikan sampai ada layanannya. Untuk melihatnya saat mengembangkan: localStorage hukumapa-masuk = 'buka'.
  $('ms').hidden = simpanan.ambil('hukumapa-masuk') !== 'buka';
  $('akun').addEventListener('click', e => { const b = e.target.closest('.ms-t'); if (b) belumMasuk(b.dataset.masuk); });
  $('msForm').addEventListener('submit', e => { e.preventDefault(); $('msSurel').value = ''; belumMasuk('email'); });
  $('msTanpa').addEventListener('click', () => K.depan());

  /* ---------- Halaman depan dan tab baru ---------- */
  function renderSambutan() {
    const nama = simpanan.ambil('hukumapa-nama') || '';
    document.querySelectorAll('[data-nama]').forEach(x => { x.textContent = nama ? ', ' + nama + ',' : ''; });
    document.querySelectorAll('[data-nama-ubah]').forEach(b => { b.textContent = nama ? 'Ubah nama' : 'Tulis namamu'; b.hidden = false; });
    document.querySelectorAll('[data-nama-form]').forEach(f => { f.hidden = true; });
  }
  document.querySelectorAll('[data-nama-ubah]').forEach(b => {
    const f = b.parentElement.querySelector('[data-nama-form]'), i = f.querySelector('input');
    b.addEventListener('click', () => { b.hidden = true; f.hidden = false; i.value = simpanan.ambil('hukumapa-nama') || ''; i.focus(); });
    f.addEventListener('submit', e => { e.preventDefault(); simpanan.isi('hukumapa-nama', i.value.trim().replace(/\s+/g, ' ')); renderSambutan(); K.sinkron('nama', window); b.focus(); });
    i.addEventListener('keydown', e => { if (e.key === 'Escape') { renderSambutan(); b.focus(); } });
  });
  function renderDepan() {
    const baru = halaman === 'baru', el = $('dpIsi'), bag = (j, isi, kanan = '') => '<section class="dp-b"><h2>' + j + (kanan ? '<span>' + kanan + '</span>' : '') + '</h2>' + isi + '</section>';
    $('dpSambut').hidden = baru;
    const brs = (r, ket, st = '') => '<a class="dp-r" href="' + esc(ket[1] || link(r.slug)) + '"><span><b>' + esc(ket[0]) + '</b><i>' + esc(ket[2]) + '</i></span>' + st + '</a>';
    if (!DAFTAR.length) {
      const xs = KAT.paket.map(p => [p, isiPaket(p)]).filter(x => x[1].length), semua = KAT.peraturan.map(r => r.slug);
      el.innerHTML = bag('Perpustakaanmu masih kosong', '<p class="ks">Unduh topik yang kamu perlukan. Setelah itu semuanya bisa dibaca tanpa internet.</p><div class="dp-u">' + xs.map(([p, ys]) => '<div class="dp-r"><span><b>' + esc(p.nama) + '</b><i>' + ys.length + ' peraturan, ' + uk(jml(ys)) + '</i></span><button class="tb" type="button" data-unduh="' + esc(ys.map(r => r.slug).join(' ')) + '">Unduh</button></div>').join('') + '</div><p class="pk-atas"><button class="ai-go" type="button" data-unduh="' + esc(semua.join(' ')) + '">Unduh semua (' + uk(jml(KAT.peraturan)) + ')</button><a class="tb" href="#paket">Pilih sendiri</a></p>');
      kunciTombol(); return;
    }
    const tr = terakhir().slice(0, 5);
    el.innerHTML = bag('Terakhir dibaca', tr.length ? tr.map(r => brs(r, [r.jenis_dokumen ? r.singkatan : r.judul, link(r.slug, (LETAK[r.slug] || [])[0]), ketBaca(r)], stBaca(r))).join('') : '<p class="ks">Peraturan yang kamu buka akan muncul di sini.</p>');
  }
  const ketBaca = r => r.jenis_dokumen ? judulMk(r) : [nomorPendek(r), sebutId((LETAK[r.slug] || [])[0])].filter(Boolean).join(', ');
  const stBaca = r => stReg(r) || (/perubahan|diubah/i.test(r.status || '') ? '<em class="tx-ubah">Diubah</em>' : '');
  function cariDepan() { const v = $('hq').value.trim(); $('dpHasil').hidden = !v; $('dpIsi').hidden = !!v; $('dpSambut').hidden = !!v || halaman === 'baru'; $('hqHapus').hidden = !v; homeSearch(v); }
  $('hqHapus').addEventListener('click', () => { $('hq').value = ''; cariDepan(); $('hq').focus(); });
  $('hq').addEventListener('keydown', e => { if (e.key === 'Escape' && $('hq').value) { e.preventDefault(); $('hq').value = ''; cariDepan(); } });

  /* ---------- Yang dipakai kerangka ---------- */
  function pasangTampil() {
    pasangTema(ingatan('hukumapa-tema')); pasangKontras(ingatan('hukumapa-kontras') === 'tinggi'); pasangWarna(ingatan('hukumapa-warna') !== 'mati'); pasangUkuran(+ingatan('hukumapa-ukuran') || 100);
  }
  function muatLokal() {
    SEMAT = bacaJson('hukumapa-sematan', []); FAVORIT = bacaJson('hukumapa-favorit', []);
    for (const k of Object.keys(LETAK)) delete LETAK[k]; Object.assign(LETAK, bacaJson('hukumapa-letak', {}));
    RIWAYAT = bacaJson('hukumapa-riwayat', {});
  }
  /* ---------- Halaman menu panel kiri (halaman.js, komunitas.js) ---------- */
  const LEMBAR = window.buatHalaman({ el: $('lembar'), $, esc, K, simpanan, pesan, link, ikn, uk, rbNorm, rbHi, rbHay, rbKelas, rbJenis, kata, kataPutusan, KATA_UMUM, tanggalAngka, terpasang, kenal, nomorPendek, judulMk, stBaca, ketBaca, terakhir, ubahFavorit, regName,
    katalog: () => KAT, daftar: () => DAFTAR, putusan: () => PUTUSAN, putusanMk, putusanPn, letak: slug => (LETAK[slug] || [])[0], favorit: () => FAVORIT,
    dokumen: () => DOKUMEN, namaDok, ketDok, cariDok, bukaDok, tambahDok: (b, k) => ubahDok(() => tambahDok(b, k), 'PDF disimpan di Perpustakaanku.'), gantiDok: (id, k) => ubahDok(() => invoke('ubah_dokumen', { id, keterangan: k }), 'Keterangan disimpan.'), hapusDok: id => ubahDok(() => invoke('hapus_dokumen', { id }), 'PDF dihapus dari komputer ini.') });
  const PDF = window.buatPdf({ $, ikn, simpanan, dokumen: () => DOKUMEN, namaDok, ketDok, esc, asal: id => invoke('buka_asal', { id }).catch(e => pesan(e, true)), isi: id => invoke('isi_dokumen', { id }), luar: id => invoke('buka_dokumen', { id }).catch(e => pesan(e, true)), alamat: () => location.hash.split('/')[1] || 0 });
  function gambarLembar() { LEMBAR.gambar(halaman, sub); }
  // Kabar untuk lonceng di bilah atas. Isinya hanya yang benar terjadi di komputer ini.
  function notifikasi() {
    const o = [], baru = KAT.peraturan.filter(usang), aturan = [...BARU].map(diKatalog).filter(Boolean);
    if (aplBaru) o.push({ id: 'apl:' + aplBaru.versi, judul: 'HukumApa ' + aplBaru.versi + ' tersedia', ket: 'Buka Setelan untuk memperbarui.', buka: 'setelan/pembaruan' });
    if (baru.length > 4) o.push({ id: 'versi:' + KAT.terbit, judul: baru.length + ' peraturan punya versi baru', ket: 'Buka Tambah peraturan untuk memperbarui semuanya.', buka: 'paket' });
    else for (const r of baru) o.push({ id: 'versi:' + r.slug + ':' + r.versi, judul: r.singkatan + ' punya versi baru', ket: r.judul, buka: 'rincian/' + r.slug });
    if (aturan.length > 8) o.push({ id: 'aturan:' + KAT.terbit, judul: aturan.length + ' peraturan baru di HukumApa', ket: 'Buka Peraturan untuk melihatnya.', buka: 'peraturan' });
    else for (const r of aturan) o.push({ id: 'aturan:' + r.slug, judul: r.singkatan + ' baru ditambahkan', ket: r.judul, buka: 'rincian/' + r.slug });
    return o;
  }
  window.HA = {
    notifikasi,
    lebarkanDaftar() { if (halaman === 'baca') aturDaftar(!daftarLebar(), true); else pesan('Buka sebuah peraturan dulu.'); },
    buka(h) { if (decodeURIComponent(location.hash.slice(1)) === h) route(); else location.hash = '#' + h; },
    tampil: pasangTampil,
    // Apakah layar sedang dibelah.
    susunan({ belah }) { const d = document.documentElement.dataset; if (belah) d.belah = ''; else delete d.belah; },
    async sinkron(jenis) {
      if (jenis === 'muat') { if (!sibuk) { try { terima(await invoke('muat')); } catch (e) { return; } if (halaman === 'belum' || halaman === 'banding') route(); } return; }
      if (jenis === 'dokumen') { await muatDokumen(); if (halaman === 'beranda') gambarLembar(); if (halaman === 'pdf') { PDF.buka(+location.hash.split('/')[1] || 0); kabarkan(); } return; }
      if (jenis === 'catatan') { const lama = [...CATATAN.values()].filter(t => t.slug === curSlug).map(t => t.anchor); CATATAN.clear(); await muatCatatan(); for (const id of new Set([...lama, ...[...CATATAN.values()].filter(t => t.slug === curSlug).map(t => t.anchor)])) pasangTanda(id); if (halaman === 'catatan' && !document.activeElement.closest('#ctForm')) segarPanel(); return; }
      muatLokal(); renderSambutan(); if (halaman === 'awal' || halaman === 'baru') renderDepan(); segarFavorit(); if (['terakhir', 'beranda'].includes(halaman)) gambarLembar();
    },
    sematan: () => SEMAT.map(kenal).filter(Boolean).map(r => ({ slug: r.slug, nama: r.singkatan })),
    cari() {
      if (halaman === 'baca') bukaCariSini(true);
      else if (halaman === 'pdf') PDF.cari();
      else if (halaman === 'awal' || halaman === 'baru') { $('hq').focus(); $('hq').select(); }
      else if (HALAMAN[halaman] === 'lembar') { const c = $('lembar').querySelector('input[type=search]'); if (c) { c.focus(); c.select(); } }
      else if (halaman === 'direktori') $('dq').focus();
      else if (!$('p2C').hidden && !$('p2').hidden) { $('p2Q').focus(); $('p2Q').select(); }
      else if (halaman === 'banding') pesan('Cari kata bisa dipakai di halaman bacaan.');
    },
    cetak() { if (halaman === 'baca') bukaCetak(true); else if (halaman === 'pdf') pesan('Untuk mencetak, buka dulu di aplikasi PDF lewat tombol di kanan atas.'); else pesan('Buka sebuah peraturan dulu, lalu pilih Cetak.'); },
    nama: regName
  };

  pasangTampil(); renderSambutan();
  boot();
}
