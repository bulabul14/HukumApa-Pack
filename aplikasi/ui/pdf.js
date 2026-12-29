/* Halaman #pdf/<id>: membaca PDF milik pengguna di tab sendiri. Mesinnya pdf.js (ui/pdfjs, Apache-2.0) dan baru dimuat saat dipakai.
   Semuanya berjalan di komputer ini; tautan ke luar yang ada di dalam PDF dimatikan. */
window.buatPdf = I => {
  const { $, ikn, simpanan } = I, el = $('pdf'), DASAR = new URL('pdfjs/', location.href).href;
  const SKALA = [.5, .67, .8, .9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4];
  let mesin = null, kini = 0, urut = 0, dok = null, lihat = null, bus = null, taut = null, cariT, letakT, muatan = null;
  const tb = (a, i, n) => '<button type="button" class="ab" data-a="' + a + '" title="' + n + '" aria-label="' + n + '" data-i="' + i + '">' + ikn(i) + '</button>';
  el.innerHTML = '<div class="kb"><div class="kb-a"><h2 class="kb-j" data-j></h2><span class="rg"></span><span class="pf-a" data-alat hidden>'
    + '<label class="pf-h"><input inputmode="numeric" autocomplete="off" aria-label="Halaman" data-hal><span data-dari></span></label>'
    + tb('kecil', 'kurang', 'Perkecil') + '<button type="button" class="ab pf-z" data-a="pas" title="Paskan dengan lebar jendela" data-z></button>' + tb('besar', 'tambah', 'Perbesar') + tb('cari', 'cari', 'Cari di PDF ini') + '</span>'
    + tb('ket', 'ket', 'Keterangan') + tb('luar', 'luar', 'Buka di aplikasi PDF') + '<button type="button" class="ab ts" data-tutup-sisi title="Tutup sisi ini" aria-label="Tutup sisi ini">' + ikn('silang') + '</button></div>'
    + '<div class="kb-s" data-bar hidden><label class="p2-c">' + ikn('cari', 16) + '<input type="search" autocomplete="off" placeholder="Cari kata di PDF ini" aria-label="Cari kata di PDF ini" data-q><span class="pf-n" role="status" data-n></span></label>'
    + tb('naik', 'naik', 'Hasil sebelumnya') + tb('turun', 'turunk', 'Hasil berikutnya') + tb('tutup', 'silang', 'Tutup pencarian') + '</div><div class="pop pf-k" data-k hidden></div></div>'
    + '<div class="pf-w"><div class="pf-g" tabindex="0" data-g hidden><div class="pdfViewer"></div></div><div class="pf-p" data-p></div></div>';
  const $$ = a => el.querySelector('[data-' + a + ']');
  const g = $$('g'), hal = $$('hal'), q = $$('q');
  const letak = () => { try { return JSON.parse(simpanan.ambil('hukumapa-pdf')) || {}; } catch (e) { return {}; } };

  function kata(judul, isi, luar) {
    g.hidden = $$('alat').hidden = true; $$('bar').hidden = true;
    const p = $$('p'); p.hidden = false; p.innerHTML = '<p><b></b></p><p></p>' + (luar ? '<button type="button" class="ai-go" data-a="luar">Buka di aplikasi PDF</button>' : '');
    p.querySelector('b').textContent = judul; p.children[1].textContent = isi || '';
  }
  async function muatMesin() {
    const L = await import(DASAR + 'pdf.js'); globalThis.pdfjsLib = L;
    L.GlobalWorkerOptions.workerSrc = DASAR + 'pdf.worker.js';
    const V = await import(DASAR + 'pdf_viewer.js');
    bus = new V.EventBus(); taut = new V.PDFLinkService({ eventBus: bus }); taut.externalLinkEnabled = false;
    const cari = new V.PDFFindController({ eventBus: bus, linkService: taut });
    lihat = new V.PDFViewer({ container: g, viewer: g.firstElementChild, eventBus: bus, linkService: taut, findController: cari, annotationMode: L.AnnotationMode.ENABLE, annotationEditorMode: L.AnnotationEditorType.DISABLE, removePageBorders: true, l10n: new V.GenericL10n('id') });
    taut.setViewer(lihat);
    bus.on('pagesinit', () => {
      const x = letak()[kini]; lihat.currentScaleValue = 'auto';
      if (x > 1 && x <= dok.numPages) lihat.currentPageNumber = x;
    });
    bus.on('pagechanging', e => {
      if (document.activeElement !== hal) hal.value = e.pageNumber;
      clearTimeout(letakT); const id = kini;
      letakT = setTimeout(() => { const x = letak(); x[id] = e.pageNumber; simpanan.isi('hukumapa-pdf', JSON.stringify(x)); }, 400);
    });
    bus.on('scalechanging', e => { $$('z').textContent = Math.round(e.scale * 100) + '%'; });
    const jumlah = ({ matchesCount: m, state: s }) => {
      const n = $$('n');
      n.textContent = !q.value.trim() ? '' : m && m.total ? m.current + ' dari ' + m.total : s === V.FindState.NOT_FOUND ? 'Tidak ada' : s === V.FindState.PENDING ? 'Mencari…' : '';
    };
    bus.on('updatefindcontrolstate', jumlah); bus.on('updatefindmatchescount', e => jumlah({ ...e, state: 0 }));
    // Lebar berubah (dibelah, jendela diperbesar): ukuran "pas" dihitung lagi.
    let lebar = 0;
    new ResizeObserver(() => { if (!g.clientWidth || g.clientWidth === lebar || !lihat.pdfDocument) return; lebar = g.clientWidth; if (isNaN(lihat.currentScaleValue)) lihat.currentScaleValue = lihat.currentScaleValue; lihat.update(); }).observe(g);
  }
  function lepas() {
    clearTimeout(letakT);
    if (lihat) { lihat.setDocument(null); taut.setDocument(null); }
    if (muatan) { muatan.destroy(); muatan = null; }
    dok = null;
  }
  async function buka(id) {
    const d = I.dokumen().find(x => x.id === id);
    $$('j').textContent = d ? [I.namaDok(d), I.ketDok(d)].filter(Boolean).join(' · ') : 'PDF'; $$('j').title = $$('j').textContent;
    el.querySelector('.kb-a>[data-a=luar]').hidden = el.querySelector('[data-a=ket]').hidden = !d; $$('k').hidden = true;
    if (!d) { lepas(); kini = 0; urut++; kata('PDF ini sudah tidak ada', 'Berkasnya sudah dihapus dari Perpustakaanku.'); return; }
    if (kini === id && (dok || muatan)) return;
    const u = ++urut; lepas(); kini = id; kata('Membuka PDF…');
    let isi;
    try { isi = await I.isi(id); } catch (e) { if (u === urut) { kini = 0; kata('PDF tidak bisa dibuka', String(e)); } return; }
    try {
      await (mesin = mesin || muatMesin());
      if (u !== urut) return;
      muatan = pdfjsLib.getDocument({ data: new Uint8Array(isi), cMapUrl: DASAR + 'cmaps/', cMapPacked: true, standardFontDataUrl: DASAR + 'standard_fonts/', wasmUrl: DASAR + 'wasm/', useWasm: false, useWorkerFetch: true, enableXfa: false });
      const h = await muatan.promise;
      if (u !== urut) return;
      dok = h; $$('p').hidden = true; g.hidden = $$('alat').hidden = false;
      $$('dari').textContent = '/ ' + h.numPages; hal.value = 1; hal.style.width = String(h.numPages).length + 1.6 + 'ch'; q.value = $$('n').textContent = '';
      taut.setDocument(h); lihat.setDocument(h); g.focus({ preventScroll: true });
    } catch (e) {
      if (u !== urut) return;
      console.warn('pdf', e); if (!lihat) mesin = null; lepas(); kini = 0;
      const n = e && e.name;
      if (n === 'PasswordException') kata('PDF ini memakai kata sandi', 'Buka di aplikasi PDF komputermu untuk memasukkan kata sandinya.', d);
      else if (n === 'InvalidPDFException') kata('PDF ini tampaknya rusak', 'Coba buka di aplikasi PDF. Kalau tetap gagal, unduh ulang berkasnya lalu tambahkan lagi.', d);
      else kata('PDF ini belum bisa ditampilkan di sini', 'Berkasnya tetap tersimpan dan bisa dibuka di aplikasi PDF komputermu.', d);
      el.querySelector('.pf-p [data-a=luar]').dataset.id = id;
    }
  }
  function keterangan() {
    const d = I.dokumen().find(x => x.id === +I.alamat()), k = $$('k'); if (!d || !k.hidden) { k.hidden = true; return; }
    const isi = [['Jenis', d.jenis], ['Nama', d.nama], ['Nomor', d.nomor], ['Tahun', d.tahun], ['Tentang', d.tentang], ['Singkatan', d.singkatan], ['Lembaran atau berita', d.lembaran]].filter(x => x[1]);
    k.innerHTML = '<dl>' + isi.map(x => '<dt>' + x[0] + '</dt><dd>' + I.esc(x[1]) + '</dd>').join('') + (d.tautan ? '<dt>Tautan asal</dt><dd><button type="button" class="tl" data-a="asal">' + I.esc(d.tautan) + '</button></dd>' : '') + '<dt>Berkas</dt><dd>' + I.esc(d.berkas) + '</dd></dl>';
    k.hidden = false;
  }
  function skala(arah) {
    if (!dok) return;
    if (!arah) { lihat.currentScaleValue = 'page-width'; return; }
    const s = lihat.currentScale, x = arah > 0 ? SKALA.find(v => v > s + .01) : SKALA.slice().reverse().find(v => v < s - .01);
    if (x) lihat.currentScaleValue = String(x);
  }
  const temukan = (lagi, mundur) => bus.dispatch('find', { source: el, type: lagi ? 'again' : '', query: q.value.trim(), caseSensitive: false, entireWord: false, highlightAll: true, findPrevious: !!mundur, matchDiacritics: false });
  function tutupCari() { if ($$('bar').hidden) return; $$('bar').hidden = true; clearTimeout(cariT); $$('n').textContent = ''; bus.dispatch('findbarclose', { source: el }); g.focus({ preventScroll: true }); }
  function cari() { if (!dok) return; const lama = !$$('bar').hidden; $$('bar').hidden = false; q.focus(); q.select(); if (!lama && q.value.trim()) temukan(); }
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'kecil') skala(-1); else if (a === 'besar') skala(1); else if (a === 'pas') skala(0);
    else if (a === 'cari') { if ($$('bar').hidden) cari(); else tutupCari(); }
    else if (a === 'naik' || a === 'turun') { if (q.value.trim()) temukan(true, a === 'naik'); }
    else if (a === 'tutup') tutupCari();
    else if (a === 'ket') keterangan();
    else if (a === 'asal') I.asal(+I.alamat());
    else if (a === 'luar') I.luar(+(b.dataset.id || I.alamat()));
  });
  q.addEventListener('input', () => { clearTimeout(cariT); cariT = setTimeout(() => temukan(), 250); });
  q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(cariT); if (q.value.trim()) temukan(true, e.shiftKey); } });
  hal.addEventListener('focus', () => hal.select());
  hal.addEventListener('change', () => { const n = parseInt(hal.value, 10); if (dok && n >= 1) lihat.currentPageNumber = Math.min(n, dok.numPages); if (dok) hal.value = lihat.currentPageNumber; });
  hal.addEventListener('keydown', e => { if (e.key === 'Enter') { hal.blur(); g.focus({ preventScroll: true }); } });
  el.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$$('k').hidden) $$('k').hidden = true; else tutupCari(); } });
  el.addEventListener('pointerdown', e => { if (!e.target.closest('.pf-k,[data-a=ket]')) $$('k').hidden = true; });
  g.addEventListener('wheel', e => { if (!e.ctrlKey || !dok) return; e.preventDefault(); lihat.updateScale({ scaleFactor: Math.exp(-Math.max(-40, Math.min(40, e.deltaY)) / 200), origin: [e.clientX, e.clientY], drawingDelay: 300 }); }, { passive: false });
  return { buka, cari, skala, tutup() { urut++; lepas(); kini = 0; } };
};
