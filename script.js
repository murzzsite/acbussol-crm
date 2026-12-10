const LEAD_ENDPOINT = 'https://lead-relay.leestygpt.workers.dev/lead/733WEM4W3X';

(() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const fmt = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const clamp = v => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);

  /* меню */
  const burger = $('#burger'), nav = $('#nav');
  const setMenu = o => { nav.classList.toggle('is-open', o); burger.setAttribute('aria-expanded', o); };
  burger.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  $$('a', nav).forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

  /* ---------- сцена: хаос → процесс по ролям ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const scheme = $('#scheme'), svg = $('#map'), steps = $$('#steps li');
  const LANES = ['Маркетинг', 'Продажи', 'Команда', 'Вы'];
  // lane, order, подпись в хаосе, подпись в системе, позиция в хаосе (доли поля), наклон
  const NODES = [
    { lane: 0, col: 0, a: 'Заявка', b: 'Заявка', c: [.09, .16], r: -9 },
    { lane: 1, col: 1, a: 'Звонок?', b: 'Ответ', c: [.78, .12], r: 7 },
    { lane: 1, col: 2, a: 'Где КП?', b: 'КП', c: [.16, .76], r: 6 },
    { lane: 1, col: 3, a: 'Договор?', b: 'Договор', c: [.84, .62], r: -8 },
    { lane: 2, col: 4, a: 'Горит!', b: 'Работа', c: [.45, .09], r: 4 },
    { lane: 2, col: 5, a: 'Оплата?', b: 'Оплата', c: [.54, .9], r: -5 },
    { lane: 1, col: 6, a: 'Забыли', b: 'Повтор', c: [.9, .88], r: 11 },
    { lane: 3, col: 6, a: 'Всё на вас', b: 'Ваш отчёт', c: [.48, .48], r: 0, owner: true }
  ];
  let G, parts = [], lastM = -1, M = 0, tall = null;

  function build() {
    const t = innerWidth <= 860;
    if (t === tall) return;
    tall = t;
    G = t
      ? { w: 360, h: 470, nw: 80, nh: 38, pos: n => [48 + n.lane * 88, 62 + n.col * 61] }
      : { w: 940, h: 500, nw: 100, nh: 44, pos: n => [176 + n.col * 117, 68 + n.lane * 121] };
    svg.setAttribute('viewBox', `0 0 ${G.w} ${G.h}`);
    $$('#map g').forEach(g => (g.textContent = ''));
    const lanes = $('#gLanes');
    LANES.forEach((name, i) => {
      if (t) {
        el('rect', { class: 'lane', x: 6 + i * 88, y: 4, width: 84, height: 462, rx: 8 }, lanes);
        el('text', { class: 'lane-t', x: 48 + i * 88, y: 22, 'text-anchor': 'middle' }, lanes).textContent = name;
      } else {
        el('rect', { class: 'lane', x: 4, y: 11 + i * 121, width: 932, height: 114, rx: 10 }, lanes);
        el('text', { class: 'lane-t', x: 18, y: 33 + i * 121 }, lanes).textContent = name;
      }
    });
    parts = NODES.map(n => {
      const g = el('g', { class: 'node' + (n.owner ? ' owner' : '') }, $('#gNodes'));
      const w = n.owner ? G.nw + (t ? 4 : 22) : G.nw;
      el('rect', { x: -w / 2, y: -G.nh / 2, width: w, height: G.nh, rx: 9 }, g);
      const label = el('text', {}, g);
      if (t) label.style.fontSize = '12px';
      return { n, g, label, x: 0, y: 0, chaos: el('path', { class: 'edge-c' }, $('#gChaos')) };
    });
    parts.flow = parts.slice(0, 6).map(() => el('path', { class: 'edge-s', pathLength: 1 }, $('#gFlow')));
    parts.report = [1, 3, 5].map(() => el('path', { class: 'edge-r' }, $('#gFlow')));
    dots = [];
    $('#gDots').textContent = '';
    for (let i = 0; i < 7; i++) dots.push(newDot(i / 7));
    lastM = -1;
    layout(M);
  }

  const route = (a, b) => tall
    ? `M${a.x} ${a.y}L${a.x} ${(a.y + b.y) / 2}L${b.x} ${(a.y + b.y) / 2}L${b.x} ${b.y}`
    : `M${a.x} ${a.y}L${(a.x + b.x) / 2} ${a.y}L${(a.x + b.x) / 2} ${b.y}L${b.x} ${b.y}`;

  function layout(m) {
    if (Math.abs(m - lastM) < .001) return;
    lastM = m;
    const e = ease(m);
    parts.forEach(p => {
      const n = p.n, [sx, sy] = G.pos(n);
      const cx = G.nw / 2 + 12 + n.c[0] * (G.w - G.nw - 24);
      const cy = G.nh / 2 + 24 + n.c[1] * (G.h - G.nh - 36);
      p.x = lerp(cx, sx, e);
      p.y = lerp(cy, sy, e);
      p.g.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${n.r * (1 - e)})`);
      p.label.textContent = m < .5 ? n.a : n.b;
    });
    const o = parts[7];
    parts.forEach((p, i) => {
      p.chaos.setAttribute('d', i === 7 ? '' : `M${p.x} ${p.y}Q${(p.x + o.x) / 2 + (i % 2 ? 50 : -50)} ${(p.y + o.y) / 2 + (i % 3 ? -36 : 36)} ${o.x} ${o.y}`);
    });
    $('#gChaos').style.opacity = clamp(1 - m * 1.6);
    $('#gLanes').style.opacity = clamp((m - .35) / .4);
    parts.flow.forEach((path, i) => {
      path.setAttribute('d', route(parts[i], parts[i + 1]));
      const k = clamp((m - .55 - i * .05) / .2);
      path.style.strokeDasharray = '1 1';
      path.style.strokeDashoffset = 1 - k;
      path.style.opacity = k ? 1 : 0;
    });
    [1, 3, 5].forEach((from, i) => {
      const a = parts[from];
      parts.report[i].setAttribute('d', `M${a.x} ${a.y}L${o.x} ${o.y}`);
      parts.report[i].style.opacity = clamp((m - .85) / .15) * .7;
    });
  }

  /* точки-заявки */
  let dots = [], lost = 0, running = false, prev = 0;
  const lostEl = $('#lost');
  function newDot(t) {
    return { c: el('circle', { r: 6, opacity: 0 }, $('#gDots')), t, i: (Math.random() * 7) | 0, drop: Math.random() < .45, fall: 0 };
  }
  function tick(now) {
    if (!running) return;
    const dt = Math.min(.05, (now - prev) / 1000);
    prev = now;
    const sys = M > .85;
    dots.forEach((d, k) => {
      let x, y, color = '#c8432b', op = 1;
      if (sys) {
        d.t = (d.t + dt / 6) % 1;
        d.fall = 0;
        const s = d.t * 6, i = Math.floor(s), f = s - i;
        const path = parts.flow[i], pt = path.getPointAtLength(f * path.getTotalLength());
        x = pt.x; y = pt.y; color = '#0b7a8c';
      } else if (M > .3) {
        op = 0; x = y = 0;
      } else {
        d.t += dt / 1.5;
        if (d.t >= 1) {
          if (d.drop && d.fall < 1) { d.fall += dt * 1.4; d.t = 1; }
          if (!d.drop || d.fall >= 1) {
            if (d.drop) lostEl.textContent = ++lost;
            d.t = 0; d.fall = 0; d.i = (d.i + 1 + k) % 7; d.drop = Math.random() < .45;
          }
        }
        const a = parts[d.i], o = parts[7];
        const t = Math.min(1, d.t);
        x = lerp(a.x, o.x, t); y = lerp(a.y, o.y, t) + d.fall * d.fall * 110;
        op = 1 - d.fall;
      }
      d.c.setAttribute('cx', x);
      d.c.setAttribute('cy', y);
      d.c.setAttribute('fill', color);
      d.c.setAttribute('opacity', op);
    });
    requestAnimationFrame(tick);
  }

  let stepNow = -1;
  const STATES = ['Ручное управление', 'Ищем разрывы', 'Проектируем маршрут', 'Настраиваем и обучаем', 'Работает по системе'];
  function setStep(s) {
    if (s === stepNow) return;
    stepNow = s;
    steps.forEach((li, i) => li.classList.toggle('is-on', i === s));
    $('#boardState').textContent = STATES[s];
  }
  function onScroll() {
    if (reduce) return;
    const r = scheme.getBoundingClientRect();
    const p = clamp((64 - r.top) / (r.height - innerHeight + 64));
    M = clamp((p - .16) / .64);
    layout(M);
    setStep(p < .16 ? 0 : p < .34 ? 1 : p < .54 ? 2 : p < .78 ? 3 : 4);
  }

  if (reduce) { scheme.classList.add('is-static'); M = 1; }
  build();
  if (reduce) {
    $('#boardState').textContent = STATES[4];
    $('.board__count').hidden = true;
  } else {
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    new IntersectionObserver(([en]) => {
      const was = running;
      running = en.isIntersecting;
      if (running && !was) { prev = performance.now(); requestAnimationFrame(tick); }
    }).observe(scheme);
  }
  addEventListener('resize', () => { build(); onScroll(); });

  /* ---------- ситуации ---------- */
  const SIT = [
    ['Собственник тушит пожар за пожаром и хочет вернуть управляемость.', 'Быстрая стабилизация: берём один самый важный процесс', 'Не перестраиваем всё сразу. Выбираем участок, где потери самые заметные, описываем его и настраиваем. Дальше расширяем по результату.'],
    ['Штат и филиалы больше, а контроль слабее.', 'Системный проект с планом возврата вложений', 'Единые воронки и правила для отделов и филиалов, задачи с ответственными и сроками, отчёты, по которым цифры можно сравнивать.'],
    ['Своя система уже работает, осталось добавить ещё один процесс.', 'Пакет расширения и сопровождения', 'Не ломаем то, что работает. Добавляем недостающий участок, связываем его с остальным и берём на поддержку.'],
    ['Поток и чек сжались, а остальное зависит от того, как повезёт с менеджером.', 'Автоматизируем конверсию и повторные продажи', 'Каждая заявка получает ответственного и следующий шаг с датой, а прошлые клиенты не выпадают из поля зрения.']
  ];
  const tabs = $$('[data-sit]'), out = $('.sit__out');
  let cur = 0, timer;
  tabs.forEach(b => b.addEventListener('click', () => {
    cur = +b.dataset.sit;
    tabs.forEach(x => x.setAttribute('aria-selected', x === b));
    const apply = () => {
      $('#sitWho').textContent = SIT[cur][0];
      $('#sitStep').textContent = SIT[cur][1];
      $('#sitText').textContent = SIT[cur][2];
      out.classList.remove('is-swap');
    };
    clearTimeout(timer);
    if (reduce) apply(); else { out.classList.add('is-swap'); timer = setTimeout(apply, 200); }
  }));
  $('#sitGo').addEventListener('click', () => { $('#fSit').selectedIndex = cur; });

  /* ---------- расчёт потерь ---------- */
  const cL = $('#cLeads'), cX = $('#cLost'), cC = $('#cConv'), cK = $('#cCheck');
  const calc = () => {
    const leads = +cL.value, lostN = leads * cX.value / 100, sum = lostN * cC.value / 100 * cK.value;
    $('#oLeads').textContent = fmt(leads);
    $('#oLost').textContent = cX.value + '%';
    $('#oConv').textContent = cC.value + '%';
    $('#oCheck').textContent = fmt(cK.value) + ' ₽';
    $('#cSum').textContent = fmt(sum) + ' ₽';
    $('#cNote').textContent = `Теряется около ${fmt(lostN)} обращений в месяц. Внедрение CRM у нас начинается от 150 000 ₽.`;
  };
  [cL, cX, cC, cK].forEach(i => i.addEventListener('input', calc));
  calc();

  /* столбики выручки растут при появлении */
  const bars = $('#bars');
  if (!reduce && bars.getBoundingClientRect().top > innerHeight) {
    bars.classList.add('is-wait');
    new IntersectionObserver(([en], o) => {
      if (en.isIntersecting) { bars.classList.remove('is-wait'); o.disconnect(); }
    }, { threshold: .5 }).observe(bars);
  }

  /* ---------- заявка → Worker → Telegram ---------- */
  const form = $('#leadForm'), note = $('#formNote');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    if (data._gotcha) return;
    if (!data.name.trim() || !data.phone.trim()) { note.textContent = 'Заполните имя и телефон или Telegram.'; return; }
    if (!form.consent.checked) { note.textContent = 'Отметьте согласие на обработку данных.'; return; }
    delete data.consent;
    delete data._gotcha;
    const btn = $('button[type=submit]', form);
    btn.disabled = true;
    note.textContent = 'Отправляем…';
    try {
      const resp = await fetch(LEAD_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      note.textContent = 'Заявка отправлена. Свяжемся с вами по указанному контакту.';
      form.reset();
    } catch (err) {
      console.warn(err);
      note.textContent = 'Не отправилось. Позвоните: +7 931 888-90-89.';
    } finally {
      btn.disabled = false;
    }
  });
})();
