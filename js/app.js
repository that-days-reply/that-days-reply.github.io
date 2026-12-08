/* 그날의 답장 — 앱 로직
 * 구조: 해시 라우팅(#/, #/quiz, #/archive, #/letter/{id}/{concern})
 */
(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const DATA = (typeof FIGURES !== 'undefined' && FIGURES) ? FIGURES : [];
  const FIG = {};                     // id -> figure
  DATA.forEach(f => { FIG[f.id] = f; });

  const PRIOR = {};                   // 고정 tie-break(인물 순서)
  DATA.forEach((f, i) => { PRIOR[f.id] = -i * 0.001; });

  /* 균형 조정용 가중치(검증 스크립트로 분포 확인 후 조정) */
  let AFF = Object.assign({}, window.AFFINITY || {});

  const state = {
    answers: [],
    qi: 0,
    result: null,
    filters: { era: '', field: '', q: '' },
  };

  /* ───────────── 유틸 ───────────── */
  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  let toastT = null;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(() => el.classList.remove('on'), 2200);
  }

  function go(view) {
    if (view === 'quiz') { state.qi = 0; state.answers = []; state.result = null; }
    const map = { landing: '#/', quiz: '#/quiz', archive: '#/archive' };
    location.hash = map[view] || '#/';
  }

  function showView(name) {
    $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + name));
    $$('.nav button').forEach(b => {
      const n = b.dataset.nav;
      b.classList.toggle('on', (name === 'quiz' && n === 'quiz') || (name === 'archive' && n === 'archive'));
    });
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }

  /* ───────────── 매칭 ───────────── */
  function scoreAnswers(answers) {
    const c = {}, t = {};
    answers.forEach((optIdx, qi) => {
      const q = QUESTIONS[qi]; if (!q) return;
      const o = q.options[optIdx]; if (!o) return;
      c[o.concern] = (c[o.concern] || 0) + 3;
      for (const k in o.trait) t[k] = (t[k] || 0) + o.trait[k];
    });
    return { c, t };
  }

  function primaryConcern(c, answers) {
    let best = -1, keys = [];
    Object.keys(CONCERNS).forEach(k => {
      const v = c[k] || 0;
      if (v > best) { best = v; keys = [k]; }
      else if (v === best) { keys.push(k); }
    });
    if (keys.length === 1) return keys[0];
    const seed = (answers || []).reduce((a, b) => a + b, 0);
    return keys[seed % keys.length];
  }

  function pickFigure(answers) {
    const { c, t } = scoreAnswers(answers);
    const concern = primaryConcern(c, answers);
    const ranked = FIGURES.filter(f => f.letters[concern]).map(f => {
      let s = 0;
      for (const k in t) s += (f.traits[k] || 0) * t[k];
      const aff = AFF[f.id] && AFF[f.id][concern] ? AFF[f.id][concern] : 0;
      s += aff * 10;
      s += PRIOR[f.id] || 0;
      return { f, s };
    }).sort((a, b) => b.s - a.s);

    // 상위 3인 중에서 답변 조합으로 결정 (같은 답 → 같은 인물, 분포는 고르게)
    const top = ranked.slice(0, Math.min(3, ranked.length));
    const seed = answers.reduce((a, b, i) => (a * 7 + b * (i + 3) + 1), 11);
    const chosen = top[Math.abs(seed) % top.length];
    return { figure: (chosen && chosen.f) || FIGURES[0], concern, scores: c, traits: t, ranked: top.map(x => x.f.id) };
  }

  /* ───────────── 질문 화면 ───────────── */
  function renderQuiz() {
    const qi = state.qi;
    const q = QUESTIONS[qi];
    $('#quiz-count').textContent = String(qi + 1).padStart(2, '0') + ' / ' + String(QUESTIONS.length).padStart(2, '0');
    $('#quiz-bar').style.width = ((qi) / QUESTIONS.length * 100) + '%';
    $('#q-scene').textContent = q.scene;
    $('#q-title').textContent = q.title;
    const opts = $('#q-opts');
    opts.innerHTML = q.options.map((o, i) =>
      `<button type="button" class="opt" data-opt="${i}"><span class="num">${i + 1}</span><span>${esc(o.text)}</span></button>`
    ).join('');
    const bar = $('.bar');
    bar.setAttribute('aria-valuenow', String(qi));
    $('#quiz-back').hidden = qi === 0;
  }

  function answer(i) {
    state.answers[state.qi] = i;
    if (state.qi < QUESTIONS.length - 1) {
      state.qi++;
      renderQuiz();
    } else {
      const r = pickFigure(state.answers);
      state.result = r;
      location.hash = '#/letter/' + r.figure.id + '/' + r.concern;
    }
  }

  /* ───────────── 편지 화면 ───────────── */
  const KIND_LABEL = {
    quote: '인물이 남긴 말',
    record: '사료의 기록',
    desc: '백과사전 서술 · 인물의 말이 아님',
  };

  function letterHTML(f, concern, opts) {
    opts = opts || {};
    const L = f.letters[concern];
    if (!L) return '<p class="empty">이 인물은 아직 이 고민에 답장을 쓰지 않았습니다.</p>';
    const src = SOURCES[f.id] || {};
    const q = f.quote || {};
    const kind = q.kind || 'quote';
    const paras = L.body.split('\n\n');
    const salute = paras[0];
    const sign = paras[paras.length - 1];
    const middle = paras.slice(1, paras.length - 1);

    const others = FIGURES.filter(x => x.id !== f.id && x.letters[concern]).slice(0, 4);

    return `
    <div class="letter-top">
      <span class="crumb">${opts.fromQuiz ? '내 고민에 온 답장' : '직접 청한 답장'} · <b>${esc(CONCERNS[concern].label)}</b></span>
      <span class="crumb">${String(FIGURES.indexOf(f) + 1).padStart(2, '0')} / ${FIGURES.length}</span>
    </div>

    <article class="paper" id="letter-paper">
      <div class="paper-head">
        <div>
          <p class="to">To. 오늘의 나에게</p>
          <h2 id="letter-name">${esc(f.name)}<small>${esc(f.hanja)} · ${esc(f.years)} · ${esc(f.era)}</small></h2>
        </div>
        <div class="seal" aria-hidden="true">답장<br>도착</div>
      </div>

      <div class="letter-meta">
        <span class="tag">${esc(f.field)}</span>
        <span class="tag">${esc(CONCERNS[concern].label)}</span>
        <span class="tag">사료 확인</span>
      </div>

      <div class="letter-body">
        <p class="salute">${esc(salute)}</p>
        ${middle.map(p => `<p>${esc(p)}</p>`).join('\n        ')}
        <p class="sign">${esc(sign)}</p>
      </div>

      <div class="source-box">
        <span class="kind ${kind === 'quote' ? '' : 'record'}">${esc(KIND_LABEL[kind])}</span>
        <blockquote>“${esc(q.text || '')}”</blockquote>
        <p class="note">${esc(q.note || '')}${q.url ? ` · <a href="${esc(q.url)}" target="_blank" rel="noopener">원문 보기</a>` : ''}</p>
      </div>

      <div class="verify-line">
        <b>사료</b>
        <span>${esc(f.name)}의 생몰년과 행적은 <a href="${esc(src.url || '#')}" target="_blank" rel="noopener">한국민족문화대백과사전 「${esc(src.title || f.name)}」</a> 항목에서 확인했습니다. 위 편지는 그 기록을 바탕으로 지금의 말투로 다시 쓴 <b>창작 답장</b>이며, 인물이 실제로 쓴 글은 위 인용 박스에만 있습니다.</span>
      </div>
    </article>

    <div class="letter-actions">
      <button type="button" class="btn wax" id="btn-card">편지 카드 만들기 (1080×1920)</button>
      <button type="button" class="btn ghost" id="btn-link">이 답장 링크 복사</button>
      <button type="button" class="btn ghost" data-nav="archive">다른 인물 만나기</button>
    </div>

    <div class="card-preview" id="card-preview" hidden>
      <img id="card-img" alt="편지 공유 카드 미리보기" width="132">
      <div class="cp-txt">
        <b>인스타 스토리에 바로 올릴 수 있는 카드입니다</b>
        <p>1080×1920 PNG로 저장됩니다. 아래 이미지를 길게 눌러 저장하거나 다운로드 버튼을 누르세요.</p>
        <button type="button" class="btn" id="btn-download" style="margin-top:10px">PNG 다운로드</button>
      </div>
    </div>

    <div class="next-row">
      <span>같은 고민에 답한 다른 사람들</span>
      ${others.map(x => `<button type="button" class="mini-fig" data-open="${esc(x.id)}" data-concern="${esc(concern)}">${esc(x.name)}<small>${esc(x.era)} · ${esc(x.years)}</small></button>`).join('')}
    </div>
    `;
  }

  let currentCard = null;   // {figureId, concern}

  function renderLetter(f, concern, fromQuiz) {
    showView('letter');
    const stage = $('#letter-stage');
    stage.innerHTML = letterHTML(f, concern, { fromQuiz });
    currentCard = { figureId: f.id, concern };
    $('#card-preview').hidden = true;
    document.title = `${f.name}의 답장 — 그날의 답장`;
  }

  /* ───────────── 아카이브 ───────────── */
  function renderFilters() {
    const era = $('#era-chips'), field = $('#field-chips');
    era.innerHTML = `<button type="button" class="chip on" data-era="">전체 시대</button>` +
      ERAS.map(e => `<button type="button" class="chip" data-era="${esc(e.key)}">${esc(e.label)}</button>`).join('');
    field.innerHTML = `<button type="button" class="chip on" data-field="">전체 분야</button>` +
      FIELDS.map(e => `<button type="button" class="chip" data-field="${esc(e.key)}">${esc(e.label)}</button>`).join('');
  }

  function filtered() {
    const f = state.filters;
    const q = f.q.trim().toLowerCase();
    return FIGURES.filter(x => {
      if (f.era && x.era !== f.era) return false;
      if (f.field && x.field !== f.field) return false;
      if (q) {
        const hay = [x.name, x.hanja, x.tagline, x.summary, x.era, x.field].concat(x.tags || []).join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function renderArchive() {
    const list = filtered();
    $('#archive-count').textContent = `${list.length}명의 인물 · 고민 ${Object.keys(CONCERNS).length}축`;
    $('#archive-grid').innerHTML = list.map(x => `
      <button type="button" class="card" data-open="${esc(x.id)}">
        <span class="era">${esc(x.era)} · ${esc(x.field)}</span>
        <h3>${esc(x.name)}</h3>
        <p class="yr">${esc(x.hanja)} · ${esc(x.years)}</p>
        <p>${esc(x.tagline)}</p>
        <span class="go">답장 청하기 →</span>
      </button>`).join('');
    $('#archive-empty').hidden = list.length > 0;
  }

  /* ───────────── 상세 시트 ───────────── */
  function openSheet(id) {
    const f = FIG[id];
    if (!f) return;
    const keys = Object.keys(f.letters);
    const src = SOURCES[f.id] || {};
    $('#sheet').innerHTML = `
      <h3 id="sheet-title">${esc(f.name)} <span style="font-size:13px;color:#8f7a55">${esc(f.hanja)} · ${esc(f.years)}</span></h3>
      <p class="sub">${esc(f.era)} · ${esc(f.field)}</p>
      <p class="quote-mini">${esc(f.summary)}</p>
      <p class="concern-title">이 인물에게 청할 수 있는 고민</p>
      <div class="concern-list">
        ${keys.map(k => `<button type="button" class="concern" data-letter="${esc(f.id)}" data-concern="${esc(k)}">
            <span>${esc(CONCERNS[k].label)} — ${esc(CONCERNS[k].line)}</span><small>편지 받기 →</small></button>`).join('')}
      </div>
      <p class="concern-title" style="margin-top:18px">사료</p>
      <p class="sub" style="margin:0">
        <a href="${esc(src.url || '#')}" target="_blank" rel="noopener">한국민족문화대백과사전 「${esc(src.title || f.name)}」</a>
      </p>
      <button type="button" class="close" id="sheet-close">닫기</button>
    `;
    const m = $('#modal');
    m.hidden = false;
    document.body.style.overflow = 'hidden';
    $('#sheet-close').focus();
  }

  function closeSheet() {
    $('#modal').hidden = true;
    document.body.style.overflow = '';
  }

  /* ───────────── 공유 카드 (1080×1920) ───────────── */
  const CARD = { w: 1080, h: 1920, pad: 96 };

  function wrapText(ctx, text, maxW) {
    const out = [];
    let line = '';
    for (const ch of String(text)) {
      if (ch === '\n') { out.push(line); line = ''; continue; }
      const test = line + ch;
      if (ctx.measureText(test).width > maxW && line) {
        out.push(line);
        line = ch;
      } else {
        line = test;
      }
    }
    if (line) out.push(line);
    return out;
  }

  function fitLines(ctx, text, maxW, max) {
    const all = wrapText(ctx, text, maxW);
    if (all.length <= max) return all;
    const out = all.slice(0, max);
    out[max - 1] = out[max - 1].replace(/.$/, '…');
    return out;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  async function buildCard(figureId, concern) {
    const f = FIG[figureId];
    const L = f.letters[concern];
    const q = f.quote || {};
    if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) {} }

    const c = document.createElement('canvas');
    c.width = CARD.w; c.height = CARD.h;
    const ctx = c.getContext('2d');
    const SERIF = '"Gowun Batang","Noto Serif KR","Noto Serif CJK KR",serif';
    const SANS = '"Noto Sans KR","Noto Sans CJK KR",sans-serif';

    // 배경 (밤)
    const g = ctx.createLinearGradient(0, 0, 0, CARD.h);
    g.addColorStop(0, '#080b11'); g.addColorStop(0.45, '#0b1018'); g.addColorStop(1, '#080a0f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, CARD.w, CARD.h);

    const glow = ctx.createRadialGradient(CARD.w / 2, 120, 40, CARD.w / 2, 120, 760);
    glow.addColorStop(0, 'rgba(201,169,120,0.20)'); glow.addColorStop(1, 'rgba(201,169,120,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, CARD.w, 900);

    // 별
    let seed = 7;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    for (let i = 0; i < 90; i++) {
      const x = rnd() * CARD.w, y = rnd() * CARD.h;
      const r = rnd() * 1.6 + 0.4, a = rnd() * 0.5 + 0.12;
      ctx.fillStyle = `rgba(230,235,255,${a.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }

    // 상단 브랜드
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(201,169,120,0.92)';
    ctx.font = `500 24px ${SANS}`;
    ctx.letterSpacing = '6px';
    ctx.fillText('EROUN LETTER ARCHIVE', CARD.w / 2, 132);
    ctx.letterSpacing = '0px';

    ctx.fillStyle = '#f2e9d8';
    ctx.font = `700 64px ${SERIF}`;
    ctx.fillText('그날의 답장', CARD.w / 2, 214);

    // 편지지
    const px = CARD.pad, py = 286, pw = CARD.w - CARD.pad * 2, ph = 1268;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 60; ctx.shadowOffsetY = 24;
    roundRect(ctx, px, py, pw, ph, 6);
    const pg = ctx.createLinearGradient(px, py, px + pw, py + ph);
    pg.addColorStop(0, '#f8efdd'); pg.addColorStop(0.55, '#f3e6cf'); pg.addColorStop(1, '#ecdcbe');
    ctx.fillStyle = pg; ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(150,115,70,0.35)'; ctx.lineWidth = 2;
    roundRect(ctx, px + 18, py + 18, pw - 36, ph - 36, 3); ctx.stroke();

    const cx = CARD.w / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8a7a63';
    ctx.font = `400 26px ${SANS}`;
    ctx.letterSpacing = '4px';
    ctx.fillText('TO. 오늘의 나에게', cx, py + 96);
    ctx.letterSpacing = '0px';

    ctx.fillStyle = '#241f19';
    ctx.font = `700 92px ${SERIF}`;
    ctx.fillText(f.name, cx, py + 214);

    ctx.fillStyle = '#8a7a63';
    ctx.font = `400 29px ${SANS}`;
    ctx.fillText(`${f.years} · ${f.era} · ${f.field}`, cx, py + 264);

    // 고민 축 배지
    const badge = `${CONCERNS[concern].label}에 대한 답장`;
    ctx.font = `500 25px ${SANS}`;
    const bw = ctx.measureText(badge).width + 52;
    ctx.strokeStyle = 'rgba(120,95,60,0.45)'; ctx.lineWidth = 2;
    roundRect(ctx, cx - bw / 2, py + 296, bw, 52, 26); ctx.stroke();
    ctx.fillStyle = '#7c6c56';
    ctx.fillText(badge, cx, py + 331);

    // 구분선
    ctx.strokeStyle = 'rgba(120,95,60,0.32)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + 96, py + 386); ctx.lineTo(px + pw - 96, py + 386); ctx.stroke();

    // 편지 본문 발췌
    const paras = L.body.split('\n\n');
    let bodySource = (paras[1] || paras[0] || '').replace(/\s+/g, ' ');
    ctx.textAlign = 'left';
    ctx.fillStyle = '#2b2620';
    ctx.font = `400 33px ${SERIF}`;
    let lines = fitLines(ctx, bodySource, pw - 200, 8);
    if (lines.length < 6 && paras[2]) {
      bodySource = (bodySource + ' ' + paras[2].replace(/\s+/g, ' ')).trim();
      lines = fitLines(ctx, bodySource, pw - 200, 8);
    }
    let ly = py + 470;
    lines.forEach(t => { ctx.fillText(t, px + 100, ly); ly += 62; });

    // 사료 인용 — 본문 뒤에 자연스럽게 붙인다
    const qy = Math.max(py + 700, Math.min(py + 980, ly + 46));
    ctx.fillStyle = 'rgba(162,64,47,0.9)';
    ctx.fillRect(px + 100, qy - 30, 4, 168);
    ctx.fillStyle = '#8a5a2b';
    ctx.font = `500 22px ${SANS}`;
    ctx.fillText(kindText(q.kind), px + 126, qy);

    ctx.fillStyle = '#3a3229';
    ctx.font = `400 29px ${SERIF}`;
    const qlines = fitLines(ctx, '“' + (q.text || '') + '”', pw - 236, 4);
    let qyy = qy + 50;
    qlines.forEach(t => { ctx.fillText(t, px + 126, qyy); qyy += 44; });

    // 서명
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(92,81,69,0.85)';
    ctx.font = `400 27px ${SERIF}`;
    ctx.fillText('— ' + f.name, px + pw - 100, py + ph - 62);

    // 하단 크레딧
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(201,169,120,0.92)';
    ctx.font = `500 27px ${SANS}`;
    ctx.fillText('Made by EROUN · @eroun_office', cx, CARD.h - 166);

    ctx.fillStyle = 'rgba(185,182,175,0.78)';
    ctx.font = `400 23px ${SANS}`;
    ctx.fillText('사료: 한국민족문화대백과사전 · 편지는 기록을 바탕으로 재구성한 답장입니다', cx, CARD.h - 116);

    ctx.fillStyle = 'rgba(140,145,155,0.7)';
    ctx.font = `400 21px ${SANS}`;
    ctx.fillText('eroun.office.official@gmail.com', cx, CARD.h - 72);

    return c.toDataURL('image/png');
  }

  function kindText(kind) {
    if (kind === 'quote') return '인물이 남긴 말';
    if (kind === 'record') return '사료의 기록';
    return '백과사전 서술';
  }

  function downloadDataURL(dataURL, name) {
    const a = document.createElement('a');
    a.href = dataURL;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  /* ───────────── 이벤트 ───────────── */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-nav],[data-opt],[data-open],[data-letter],[data-era],[data-field]');
    if (!t) return;

    if (t.hasAttribute('data-nav')) { go(t.getAttribute('data-nav')); return; }

    if (t.hasAttribute('data-opt')) { answer(Number(t.getAttribute('data-opt'))); return; }

    if (t.hasAttribute('data-open')) { openSheet(t.getAttribute('data-open')); return; }

    if (t.hasAttribute('data-letter')) {
      const id = t.getAttribute('data-letter');
      const concern = t.getAttribute('data-concern');
      closeSheet();
      location.hash = '#/letter/' + id + '/' + concern;
      return;
    }

    if (t.hasAttribute('data-era')) {
      state.filters.era = t.getAttribute('data-era');
      $$('#era-chips .chip').forEach(c => c.classList.toggle('on', c === t));
      renderArchive();
      return;
    }

    if (t.hasAttribute('data-field')) {
      state.filters.field = t.getAttribute('data-field');
      $$('#field-chips .chip').forEach(c => c.classList.toggle('on', c === t));
      renderArchive();
      return;
    }
  });

  document.addEventListener('click', async e => {
    if (e.target.id === 'quiz-back') {
      if (state.qi > 0) { state.qi--; renderQuiz(); }
      return;
    }
    if (e.target.id === 'modal' || e.target.id === 'sheet-close') { closeSheet(); return; }

    if (e.target.id === 'btn-card') {
      const { figureId, concern } = currentCard;
      e.target.disabled = true;
      const prev = e.target.textContent;
      e.target.textContent = '카드 만드는 중…';
      try {
        const url = await buildCard(figureId, concern);
        const f = FIG[figureId];
        const img = $('#card-img');
        img.src = url;
        $('#card-preview').hidden = false;
        const dl = $('#btn-download');
        dl.onclick = () => downloadDataURL(url, `그날의답장_${f.name}_${CONCERNS[concern].label}.png`);
        $('#card-preview').scrollIntoView({ behavior: 'smooth', block: 'center' });
        toast('편지 카드가 만들어졌습니다');
      } catch (err) {
        console.error(err);
        toast('카드 생성에 실패했습니다');
      } finally {
        e.target.disabled = false;
        e.target.textContent = prev;
      }
      return;
    }

    if (e.target.id === 'btn-link') {
      const url = location.href;
      try {
        await navigator.clipboard.writeText(url);
        toast('링크를 복사했습니다');
      } catch (err) {
        toast(url);
      }
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('#modal').hidden) closeSheet();
  });

  const search = $('#archive-search');
  search.addEventListener('input', () => {
    state.filters.q = search.value;
    renderArchive();
  });

  /* ───────────── 라우터 ───────────── */
  function route() {
    const h = location.hash.replace(/^#\/?/, '');
    const parts = h.split('/').filter(Boolean);

    if (parts[0] === 'quiz') { showView('quiz'); renderQuiz(); return; }
    if (parts[0] === 'archive') { showView('archive'); renderArchive(); return; }
    if (parts[0] === 'letter' && parts[1]) {
      const f = FIG[parts[1]];
      const concern = parts[2] && CONCERNS[parts[2]] ? parts[2] : (f ? Object.keys(f.letters)[0] : 'belief');
      if (f && f.letters[concern]) { renderLetter(f, concern, false); return; }
    }
    showView('landing');
    document.title = '그날의 답장 — 2026년 겨울, 역사 속 한 사람이 내게 답장을 보냅니다';
  }

  window.addEventListener('hashchange', route);

  /* ───────────── 별 배경 ───────────── */
  function stars() {
    const cv = $('#stars');
    if (!cv) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w, h, pts = [];
    function resize() {
      w = cv.width = Math.floor(window.innerWidth * dpr);
      h = cv.height = Math.floor(window.innerHeight * dpr);
      const n = Math.round(window.innerWidth * window.innerHeight / 16000);
      let s = 11;
      const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
      pts = Array.from({ length: Math.min(n, 160) }, () => ({
        x: rnd() * w, y: rnd() * h, r: (rnd() * 1.3 + 0.3) * dpr, a: rnd() * 0.5 + 0.1, p: rnd() * Math.PI * 2,
      }));
    }
    function draw(t) {
      const ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, w, h);
      pts.forEach(p => {
        const tw = reduce ? 1 : (0.65 + 0.35 * Math.sin(t / 2200 + p.p));
        ctx.fillStyle = `rgba(226,232,255,${(p.a * tw).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      });
      if (!reduce) requestAnimationFrame(draw);
    }
    resize();
    window.addEventListener('resize', () => { resize(); if (reduce) draw(0); });
    requestAnimationFrame(draw);
  }

  /* ───────────── 시작 ───────────── */
  renderFilters();
  route();
  stars();

  // 검증 스크립트용 노출
  window.__APP = {
    FIGURES, CONCERNS, QUESTIONS, pickFigure, scoreAnswers, primaryConcern,
    buildCard, renderLetter, renderArchive, state,
    setAffinity(a) { AFF = a || {}; },
    simulate() {
      const idx = QUESTIONS.map(q => q.options.length);
      const figCount = {}, conCount = {}, perConcern = {};
      const walk = (qi, acc) => {
        if (qi === QUESTIONS.length) {
          const r = pickFigure(acc.slice());
          figCount[r.figure.id] = (figCount[r.figure.id] || 0) + 1;
          conCount[r.concern] = (conCount[r.concern] || 0) + 1;
          perConcern[r.concern] = perConcern[r.concern] || {};
          perConcern[r.concern][r.figure.id] = (perConcern[r.concern][r.figure.id] || 0) + 1;
          return;
        }
        for (let k = 0; k < idx[qi]; k++) { acc.push(k); walk(qi + 1, acc); acc.pop(); }
      };
      walk(0, []);
      return { figCount, conCount, perConcern };
    },
  };
})();
