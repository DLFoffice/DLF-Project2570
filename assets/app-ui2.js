/* ==========================================================================
   app-ui2.js — ปรับหน้าตา 2 จุด (ใช้ร่วมกันทั้งปี 2570 / 2571)
   1) หน้า "รายงานผลการดำเนินงาน": รายการโครงการแบบการ์ด จัดกลุ่มตามยุทธศาสตร์
      มีตัวกรอง (ยังไม่รายงานไตรมาสนี้ / รายงานแล้ว) ค้นหา และสถานะ Q1–Q4 ในการ์ด
   2) หน้าต่าง "รายละเอียดโครงการ": แถบลัดไปยังแต่ละหัวข้อ (ติดด้านบนเมื่อเลื่อน)
   ========================================================================== */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const baht = n => Math.round(Number(n) || 0).toLocaleString('th-TH');
  const short = n => { n = Number(n) || 0; return Math.abs(n) >= 1e6 ? (n / 1e6).toLocaleString('th-TH', { maximumFractionDigits: 2 }) + ' ล้าน' : baht(n); };
  const projs = () => (typeof projects !== 'undefined' && Array.isArray(projects)) ? projects : [];
  const curQ = () => (window.DLFPerf && DLFPerf.currentQ) ? DLFPerf.currentQ() : 1;
  const qRep = (p, q) => (typeof getQuarterReport === 'function') ? getQuarterReport(p, q) : (p.reportsByQuarter || {})[q];
  const state = (p, q) => (window.DLFPerf && DLFPerf.reportState) ? DLFPerf.reportState(p, q) : (qRep(p, q) ? 'submitted' : 'missing');

  // ──────────────────────────────────────────────────────────────────────
  //  1) รายการโครงการ ในหน้ารายงานผล
  // ──────────────────────────────────────────────────────────────────────
  const F = { show: 'all', q: '', s: '' };
  const ST = {
    missing:   ['ยังไม่รายงาน', 'none'],
    submitted: ['รอตรวจ', 'sub'],
    approved:  ['อนุมัติแล้ว', 'ok'],
    revise:    ['ส่งกลับแก้ไข', 'bad'],
  };

  function qPill(p, q, cq) {
    const r = qRep(p, String(q)), s = state(p, q), [lbl, cls] = ST[s];
    const cur = q === cq ? ' cur' : '';
    if (!r) return `<button type="button" class="rp-q none${cur}" onclick="event.stopPropagation();goToReportForm(${p.id},'${q}')" title="ไตรมาส ${q}: ยังไม่รายงาน — กดเพื่อกรอก">
      <b>Q${q}</b><span>${q === cq ? 'รอรายงาน' : 'ยังไม่รายงาน'}</span></button>`;
    return `<button type="button" class="rp-q ${cls}${cur}" onclick="event.stopPropagation();openQuarterReportPreview(${p.id},'${q}')" title="ไตรมาส ${q}: ${lbl} · ใช้ไป ${baht(r.spent)} บาท">
      <b>Q${q}</b><span>${short(r.spent || 0)}</span><i>${lbl}</i></button>`;
  }

  function card(p, cq) {
    const sc = (typeof S_COLORS !== 'undefined' && S_COLORS[p.strategy]) || 'var(--accent)';
    const budget = Number(p.budget) || 0, spent = Number(p.spent) || 0, remain = budget - spent;
    const pct = budget ? Math.min(100, spent / budget * 100) : 0;
    const coms = (typeof _getCommittees === 'function') ? _getCommittees(p) : [];
    const comTxt = coms.map(k => { const c = (typeof COM_LIST !== 'undefined' ? COM_LIST : []).find(x => x.key === k); return c ? c.label.replace('ด้าน', '') : k; });
    const sel = typeof reportSelectedId !== 'undefined' && reportSelectedId != null && String(reportSelectedId) === String(p.id);
    const due = state(p, cq) === 'missing';
    return `<article class="rp-card${sel ? ' sel' : ''}" style="--sc:${sc}" data-id="${p.id}">
      <div class="rp-top">
        <h4 class="rp-name" title="${esc(p.name)}">${esc(p.name)}</h4>
        ${due ? `<span class="rp-due">ยังไม่รายงาน Q${cq}</span>` : `<span class="rp-done">✓ Q${cq}</span>`}
      </div>
      <div class="rp-meta">${p.owner ? `<span>${esc(p.owner)}</span>` : ''}${comTxt.map(t => `<span class="rp-com">${esc(t)}</span>`).join('')}</div>
      <div class="rp-nums">
        <div><small>งบอนุมัติ</small><b>${baht(budget)}</b></div>
        <div><small>ใช้ไปสะสม</small><b class="g">${baht(spent)}</b></div>
        <div><small>คงเหลือ</small><b class="${remain < 0 ? 'r' : ''}">${baht(remain)}</b></div>
      </div>
      <div class="rp-bar" title="ใช้ไป ${pct.toFixed(1)}% ของงบอนุมัติ"><i style="width:${pct}%"></i></div>
      <div class="rp-bar-l"><span>ใช้ไป ${pct.toFixed(1)}%</span><span>ปีงบประมาณ</span></div>
      <div class="rp-qs">${[1, 2, 3, 4].map(q => qPill(p, q, cq)).join('')}</div>
      <div class="rp-act">
        <button type="button" class="btn btn-sm" onclick="event.stopPropagation();openAnnualSummary(${p.id})">สรุป Q1–Q4</button>
        <button type="button" class="btn btn-sm btn-primary" onclick="event.stopPropagation();goToReportForm(${p.id},'${cq}')">รายงานผล Q${cq} →</button>
      </div>
    </article>`;
  }

  function match(p, cq) {
    if (F.s && String(p.strategy) !== F.s) return false;
    const s = state(p, cq);
    if (F.show === 'missing' && s !== 'missing') return false;
    if (F.show === 'done' && s === 'missing') return false;
    if (F.q) {
      const hay = [p.name, p.owner, p.coordinator].join(' ').toLowerCase();
      if (!F.q.toLowerCase().split(/\s+/).filter(Boolean).every(w => hay.includes(w))) return false;
    }
    return true;
  }

  function renderGroups() {
    const wrap = document.getElementById('reportProjectListWrap'); if (!wrap) return;
    const cq = curQ();
    const keys = typeof S_KEYS !== 'undefined' ? S_KEYS : [...new Set(projs().map(p => String(p.strategy)))];
    const all = projs();
    const nMiss = all.filter(p => state(p, cq) === 'missing').length;
    const toolbar = `<div class="rp-toolbar">
      <div class="rp-tabs" role="tablist">
        ${[['all', 'ทั้งหมด', all.length], ['missing', `ยังไม่รายงาน Q${cq}`, nMiss], ['done', `รายงานแล้ว Q${cq}`, all.length - nMiss]]
          .map(([k, l, n]) => `<button type="button" role="tab" class="${F.show === k ? 'on' : ''}" onclick="DLFUi2.show('${k}')">${l}<b>${n}</b></button>`).join('')}
      </div>
      <div class="rp-tools">
        <select class="select-filter" onchange="DLFUi2.strat(this.value)"><option value="">ทุกยุทธศาสตร์</option>${keys.map(k => `<option value="${k}" ${F.s === String(k) ? 'selected' : ''}>${esc((typeof S_NAMES !== 'undefined' && S_NAMES[k]) || k)}</option>`).join('')}</select>
        <input class="search-input rp-search" id="rpSearch" placeholder="ค้นหาชื่อโครงการ / ผู้รับผิดชอบ" value="${esc(F.q)}" oninput="DLFUi2.search(this.value)">
      </div>
    </div>`;
    let shown = 0;
    const groups = keys.map(s => {
      const ps = all.filter(p => String(p.strategy) === String(s));
      if (!ps.length) return '';
      const vis = ps.filter(p => match(p, cq));
      if (!vis.length) return '';
      shown += vis.length;
      const gB = ps.reduce((a, p) => a + (Number(p.budget) || 0), 0), gS = ps.reduce((a, p) => a + (Number(p.spent) || 0), 0);
      const sc = (typeof S_COLORS !== 'undefined' && S_COLORS[s]) || 'var(--accent)';
      const unit = (typeof S_UNIT !== 'undefined' && S_UNIT[s]) || 'โครงการ';
      return `<section class="rp-group" style="--sc:${sc}">
        <header class="rp-gh">
          <span class="rp-gdot"></span>
          <div class="rp-gt"><b>${esc((typeof S_NAMES !== 'undefined' && S_NAMES[s]) || s)}</b><span>${esc((typeof S_FULL !== 'undefined' && S_FULL[s]) || '')}</span></div>
          <div class="rp-gs"><span>${vis.length}${vis.length !== ps.length ? '/' + ps.length : ''} ${esc(unit)}</span><span>งบ ${short(gB)}</span><span>ใช้ไป ${gB ? (gS / gB * 100).toFixed(1) : '0.0'}%</span></div>
        </header>
        <div class="rp-grid">${vis.map(p => card(p, cq)).join('')}</div>
      </section>`;
    }).join('');
    wrap.innerHTML = toolbar + (shown ? groups : `<div class="rp-empty">${F.show === 'missing' ? `🎉 ทุกโครงการรายงานไตรมาส ${cq} แล้ว` : 'ไม่พบโครงการตามเงื่อนไขที่เลือก'}</div>`);
    wrap.querySelectorAll('.rp-card').forEach(el => el.addEventListener('click', () => { if (typeof selectReportProject === 'function') selectReportProject(Number(el.dataset.id) || el.dataset.id); }));
  }

  window.DLFUi2 = {
    show: k => { F.show = k; renderGroups(); },
    strat: s => { F.s = s; renderGroups(); },
    search: q => { F.q = q; renderGroups(); const i = document.getElementById('rpSearch'); if (i) { i.focus(); i.setSelectionRange(q.length, q.length); } },
    render: renderGroups,
  };

  // ──────────────────────────────────────────────────────────────────────
  //  2) หน้าต่างรายละเอียดโครงการ: แถบลัดหัวข้อ
  // ──────────────────────────────────────────────────────────────────────
  function detailNav() {
    const body = document.getElementById('detailBody'); if (!body) return;
    const old = body.querySelector('.dtn'); if (old) old.remove();
    const secs = Array.from(body.querySelectorAll('.detail-section')).filter(s => s.querySelector('.detail-section-title'));
    if (secs.length < 3) return;
    const label = s => {
      const t = s.querySelector('.detail-section-title');
      const span = t.querySelector('span');
      return ((span && span.textContent) || t.textContent).replace(/[\u{1F300}-\u{1FAFF}☀-➿️📐]/gu, '').replace(/\(.*?\)/g, '').trim();
    };
    const nav = document.createElement('nav');
    nav.className = 'dtn'; nav.setAttribute('aria-label', 'หัวข้อในโครงการ');
    nav.innerHTML = secs.map((s, i) => { s.id = s.id || ('dts' + i); return `<button type="button" data-t="${s.id}">${esc(label(s))}</button>`; }).join('');
    const hero = body.querySelector('.dt-hero');
    if (hero) hero.after(nav); else body.prepend(nav);
    // หา element ที่เลื่อนจริง (#detailBody หรือกล่อง modal)
    let sc = nav.parentElement;
    while (sc && sc !== document.body) { const o = getComputedStyle(sc).overflowY; if ((o === 'auto' || o === 'scroll') && sc.scrollHeight > sc.clientHeight + 4) break; sc = sc.parentElement; }
    if (!sc || sc === document.body) sc = body;
    let lockUntil = 0;
    const setOn = id => nav.querySelectorAll('button').forEach(b => {
      const on = b.dataset.t === id;
      if (on && !b.classList.contains('on')) { const l = b.offsetLeft - 12; if (l < nav.scrollLeft || l + b.offsetWidth > nav.scrollLeft + nav.clientWidth) nav.scrollTo({ left: l, behavior: 'smooth' }); }
      b.classList.toggle('on', on);
    });
    nav.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const t = document.getElementById(b.dataset.t); if (!t) return;
      t.style.scrollMarginTop = (nav.offsetHeight + 12) + 'px';
      t.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setOn(t.id); lockUntil = Date.now() + 900;
    });
    const sync = () => {
      if (Date.now() < lockUntil) return;
      const top = sc.getBoundingClientRect().top + nav.offsetHeight + 40;
      let cur = secs[0];
      secs.forEach(s => { if (s.getBoundingClientRect().top <= top) cur = s; });
      if (sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 4) cur = secs[secs.length - 1];
      setOn(cur.id);
    };
    if (sc._dtnSync) sc.removeEventListener('scroll', sc._dtnSync);
    sc._dtnSync = sync;
    sc.addEventListener('scroll', sync, { passive: true });
    sync();
  }

  function init() {
    window.renderReportProjectGroups = renderGroups;
    const o = window.openDetail;
    if (typeof o === 'function' && !o._ui2) {
      window.openDetail = function () { const r = o.apply(this, arguments); try { detailNav(); } catch (e) { console.warn('ui2 detail', e); } return r; };
      window.openDetail._ui2 = 1;
    }
    // ช่องค้นหา dropdown ในหน้ารายงาน: ยกการ์ดขึ้นเหนือรายการด้านล่างขณะเปิด
    const host = document.querySelector('#reportSelectSection > .card');
    if (host) host.classList.add('rp-pick');
    if (document.getElementById('page-report') && document.getElementById('page-report').style.display !== 'none') renderGroups();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
