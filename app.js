// DOCTOR KOHAS V6 · «Диагностический атлас»
// Линия исследования (hero, шаги, схема лаборатории), предметная лупа, наблюдения, тест, форма записи,
// плееры-заглушки, липкая запись. Все анимации разовые: в простое страница не держит ни одного requestAnimationFrame.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasIO = 'IntersectionObserver' in window;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const toast = $('[data-toast]');
  const say = (t) => { toast.textContent = t; toast.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => (toast.hidden = true), 2600); };
  const copy = (text, btn) => {
    const ok = () => {
      say('Сводка скопирована');
      if (btn) { const was = btn.dataset.label || (btn.dataset.label = btn.textContent); btn.textContent = 'Скопировано'; clearTimeout(btn._t); btn._t = setTimeout(() => (btn.textContent = was), 2000); }
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(ok, () => say('Не получилось скопировать'));
    else { const t = Object.assign(document.createElement('textarea'), { value: text }); document.body.append(t); t.select(); try { document.execCommand('copy'); ok(); } catch (e) { say('Не получилось скопировать'); } t.remove(); }
  };
  const replay = (el, cls = 'is-new') => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

  /* ---------- Шапка и меню ---------- */
  const header = $('[data-header]');
  addEventListener('scroll', () => header.classList.toggle('is-scrolled', scrollY > 30), { passive: true });
  const toggle = $('[data-menu-toggle]'), menu = $('[data-menu]');
  const setMenu = (open) => { menu.classList.toggle('open', open); toggle.setAttribute('aria-expanded', String(open)); toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню'); };
  toggle.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); toggle.focus(); } });

  /* ---------- Мессенджеры: номера ещё не получены ---------- */
  // Ссылки WhatsApp / Telegram / MAX станут настоящими, когда заказчица пришлёт номера и аккаунты (см. data-needs).
  $$('[data-msg]').forEach((a) => a.addEventListener('click', () => say(`${a.dataset.msg}: номер появится после согласования. Пока можно позвонить: +7 985 116-40-03`)));

  /* ---------- Линия исследования ---------- */
  // hero: подчёркивание «сигнала» вытягивается в короткую линию с точкой, один раз после загрузки шрифтов
  const sig = $('[data-sig]');
  if (sig) (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => setTimeout(() => sig.classList.add('is-drawn'), calm ? 0 : 250));
  // шаги и схема лаборатории: линия проявляется, когда блок дочитан до середины экрана
  const reveal = $$('[data-reveal]');
  if (hasIO && !calm) {
    // наблюдаем саму линию (список шагов, схему), а класс ставим на секцию
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.closest('[data-reveal]').classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -25% 0px' });
    reveal.forEach((el) => io.observe($('.scheme, .process__list', el) || el));
  } else reveal.forEach((el) => el.classList.add('is-in'));

  /* ---------- Наблюдения: на что смотрит врач ---------- */
  (() => {
    const obs = $$('[data-obs]'); if (!obs.length) return;
    const note = $('[data-obs-note]'), link = $('[data-obs-link]'), panel = $('#obs-note');
    const pick = (i, focus) => {
      const b = obs[i];
      obs.forEach((x, j) => { const on = j === i; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; });
      panel.setAttribute('aria-labelledby', b.id);
      note.innerHTML = b.dataset.note; if (!calm) replay(note);
      link.hidden = b.dataset.obs !== 'patch';
      if (focus) b.focus();
    };
    obs.forEach((b, i) => {
      b.addEventListener('click', () => pick(i));
      b.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); pick((i + d + obs.length) % obs.length, true); });
    });
  })();

  /* ---------- Предметная лупа по фотографии лаборатории ----------
     Без JS остаётся обычное фото. Крупный исходник 1400 грузится только при первом наведении, касании или фокусе. */
  (() => {
    const box = $('[data-loupe]'); if (!box) return;
    const img = $('img', box), hint = $('[data-loupe-hint]');
    const Z = 2.3;                                   // увеличение относительно показанного кадра
    const lens = document.createElement('span'); lens.className = 'loupe__lens'; lens.setAttribute('aria-hidden', 'true'); box.append(lens);
    box.tabIndex = 0; box.setAttribute('role', 'img');
    box.setAttribute('aria-label', 'Лупа по фотографии лаборатории: флаконы с основами крупным планом. Стрелки перемещают лупу, Escape убирает её.');
    box.classList.add('is-ready'); if (hint) hint.hidden = false;
    let src = img.currentSrc || img.src, loading = false, x = 0, y = 0, on = false, touchOn = false, raf = 0;
    const full = () => {
      if (loading) return; loading = true;
      const f = new Image(); f.decoding = 'async'; f.src = box.dataset.full;
      f.onload = () => { src = f.src; img.src = f.src; paint(); };
    };
    // геометрия object-fit: cover + object-position
    const geo = () => {
      const W = box.clientWidth, H = box.clientHeight, n = img.naturalWidth || 760, m = img.naturalHeight || 760;
      const s = Math.max(W / n, H / m), dw = n * s, dh = m * s;
      const pos = getComputedStyle(img).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
      return { W, H, dw, dh, ox: (W - dw) * pos[0], oy: (H - dh) * pos[1] };
    };
    const paint = () => {
      raf = 0;
      const g = geo(), L = lens.offsetWidth / 2;
      x = clamp(x, 0, g.W); y = clamp(y, 0, g.H);
      lens.style.transform = `translate(${x}px, ${y}px)`;
      lens.style.backgroundImage = `url("${src}")`;
      lens.style.backgroundSize = `${g.dw * Z}px ${g.dh * Z}px`;
      lens.style.backgroundPosition = `${L - (x - g.ox) * Z}px ${L - (y - g.oy) * Z}px`;
    };
    const move = (nx, ny) => { x = nx; y = ny; if (!raf) raf = requestAnimationFrame(paint); };
    const show = (v) => { on = v; box.classList.toggle('is-on', v); };
    const local = (e) => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    box.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { full(); move(...local(e)); show(true); } });
    box.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') { if (!on) show(true); move(...local(e)); }
      else if (touchOn) { e.preventDefault(); move(...local(e)); }
    });
    box.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') show(false); });
    // касание: первое касание включает лупу в точке пальца, дальше её можно вести; касание вне снимка выключает
    // пока лупа выключена, касание не мешает прокрутке: включаем её только по короткому тапу (pointerup без pointercancel)
    box.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      full();
      if (touchOn) { move(...local(e)); try { box.setPointerCapture(e.pointerId); } catch (err) {} }
    });
    box.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'mouse' || touchOn) return;
      touchOn = true; box.classList.add('is-touch-on'); move(...local(e)); show(true);
    });
    document.addEventListener('pointerdown', (e) => { if (touchOn && !box.contains(e.target)) { touchOn = false; box.classList.remove('is-touch-on'); show(false); } }, { passive: true });
    // клавиатура
    box.addEventListener('focus', () => { full(); if (!on) { const g = geo(); move(g.W * .5, g.H * .55); show(true); } });
    box.addEventListener('blur', () => { if (!touchOn) show(false); });
    box.addEventListener('keydown', (e) => {
      const st = e.shiftKey ? 48 : 16;
      const m = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
      if (m) { e.preventDefault(); if (!on) show(true); move(x + m[0], y + m[1]); }
      if (e.key === 'Escape') show(false);
    });
    addEventListener('resize', () => on && paint());
  })();

  /* ---------- Тест ---------- */
  const KEY = 'kohas-v6-dx';
  const LABEL = {
    area: { crown: 'макушка или темя', front: 'линия роста и залысины', diffuse: 'равномерно по всей голове', patch: 'круглые участки без волос', skin: 'кожа головы: зуд, перхоть, корки' },
    since: { lt3: 'меньше трёх месяцев', m36: 'от 3 до 6 месяцев', m612: 'от полугода до года', gt12: 'больше года' },
    event: { stress: 'стресс или болезнь', birth: 'беременность или роды', diet: 'диеты, усталость, мало сил', none: 'не может связать с событием' },
    who: { woman: 'для себя, женщина', man: 'для себя, мужчина', teen: 'для ребёнка или подростка' },
  };
  const ORDER = ['area', 'since', 'event', 'who'];
  const PREFIX = { area: 'Где: ', since: 'Как давно: ', event: 'Перед этим: ', who: 'Для кого: ' };
  let state = { a: {}, done: false };
  try { state = Object.assign(state, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} };
  const summary = () => ORDER.filter((k) => state.a[k]).map((k) => PREFIX[k] + LABEL[k][state.a[k]]).join('. ') + '.';
  // сводку можно приложить к заявке; она уходит только с отдельным согласием на сведения о здоровье
  let attached = false;
  const paintCarry = () => { if (window.kohasForm) window.kohasForm.sync(); };

  const quiz = $('[data-quiz]');
  const steps = $$('[data-q]', quiz), dots = $$('[data-dot]', quiz), rail = $('[data-rail]', quiz);
  const result = $('[data-result]', quiz), back = $('[data-back]', quiz), reset = $('[data-reset]', quiz);
  let cur = 0;
  const paintLog = (fresh) => ORDER.forEach((k) => {
    const row = $(`[data-row="${k}"]`), dd = $('dd', row);
    row.classList.toggle('is-set', !!state.a[k]);
    dd.textContent = state.a[k] ? LABEL[k][state.a[k]] : 'не отмечено';
    if (fresh === k && !calm) replay(row);
  });
  const paint = () => {
    steps.forEach((s) => $$('button', s).forEach((b) => b.setAttribute('aria-pressed', String(state.a[s.dataset.q] === b.dataset.v))));
    dots.forEach((d, i) => { d.classList.toggle('is-done', state.done || i < cur); d.classList.toggle('is-now', !state.done && i === cur); if (!state.done && i === cur) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current'); });
    rail.style.transform = `scaleX(${state.done ? 1 : cur / steps.length})`;
    back.hidden = cur === 0 && !state.done; reset.hidden = !Object.keys(state.a).length;
  };
  const show = (n, focus) => {
    cur = n; state.done = false; result.hidden = true;
    steps.forEach((s, i) => s.classList.toggle('is-on', i === n)); paint();
    if (focus) $('button', steps[n]).focus({ preventScroll: true });
  };
  const finish = (focus) => {
    state.done = true; save(); cur = steps.length;
    steps.forEach((s) => s.classList.remove('is-on'));
    $('[data-summary]', result).textContent = summary();
    const prep = ['Приходите с немытой головой: так видно состояние кожи.', 'Возьмите анализы, которые сдавали раньше.', 'Запишите средства для волос, которыми уже пользовались.'];
    if (state.a.who === 'teen') prep.push('Ребёнка или подростка принимаю вместе с родителем.');
    $('[data-prep]', result).innerHTML = prep.map((x) => `<li>${x}</li>`).join('');
    result.hidden = false; paint(); paintCarry();
    if (focus) result.focus({ preventScroll: true });
  };
  steps.forEach((s, i) => s.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]'); if (!b) return;
    const k = s.dataset.q; state.a[k] = b.dataset.v; save(); paint(); paintLog(k);
    const kb = e.detail === 0;
    setTimeout(() => {
      const next = ORDER.findIndex((kk, j) => j > i && !state.a[kk]);
      if (next > -1) show(next, kb); else if (i + 1 < steps.length) show(i + 1, kb); else finish(kb);
    }, calm ? 0 : 260);
  }));
  back.addEventListener('click', () => show(Math.max(0, (state.done ? steps.length : cur) - 1), true));
  reset.addEventListener('click', () => { state = { a: {}, done: false }; save(); paintLog(); paintCarry(); show(0, true); });
  $('[data-copy]', quiz).addEventListener('click', (e) => copy(summary(), e.currentTarget));
  $('[data-attach]', quiz).addEventListener('click', () => { if (window.kohasForm) window.kohasForm.attach(true); });
  paintLog();
  if (state.done && ORDER.every((k) => state.a[k])) finish(false);
  else { const f = ORDER.findIndex((k) => !state.a[k]); show(f < 0 ? 0 : f, false); }

  /* ---------- Форма записи ----------
     Канал доставки: бот MAX менеджеру + дубль на e-mail. Адрес приёмника — form.dataset.endpoint.
     Пока он пуст, форма проверяет поля и честно сообщает, что отправка не подключена, и предлагает позвонить.
     Когда адрес задан — POST JSON и экран благодарности со ссылкой на анкету перед первичной консультацией (anketa/). */
  (() => {
    const form = $('[data-book-form]'); if (!form) return;
    const box = $('[data-form-quiz]', form), boxText = $('[data-form-quiz-text]', form);
    const hc = $('[data-health-consent]', form), hcIn = $('input', hc);
    const status = $('[data-status]', form), stT = $('[data-status-t]', form), stP = $('[data-status-p]', form);
    const contact = form.elements.contact, started = Date.now();
    const SINCE_FORM = { lt3: 'Меньше 3 месяцев', m36: 'От 3 до 6 месяцев', m612: 'От полугода до года', gt12: 'Больше года' };
    const guess = () => state.a.who === 'teen' ? 'Подростки' : state.a.event === 'birth' ? 'Волосы после родов' : state.a.area === 'patch' ? 'Очаговая алопеция' : state.a.area === 'skin' ? 'Кожа головы: себорея, перхоть, псориаз, зуд' : 'Выпадение волос';
    const sync = () => {
      const on = attached && state.done;
      box.hidden = !on; hc.hidden = !on; hcIn.required = on; if (!on) hcIn.checked = false;
      if (on) boxText.textContent = summary();
    };
    const attach = (scroll) => {
      if (!state.done) return;
      attached = true; sync();
      if (!form.elements.problem.value) form.elements.problem.value = guess();
      if (!form.elements.since.value && state.a.since) form.elements.since.value = SINCE_FORM[state.a.since];
      if (scroll) {
        form.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
        setTimeout(() => form.elements.name.focus({ preventScroll: true }), calm ? 0 : 700);
      }
    };
    window.kohasForm = { sync, attach };
    $('[data-quiz-detach]', form).addEventListener('click', () => { attached = false; sync(); });
    $('[data-carry-clear]', form).addEventListener('click', () => { attached = false; state = { a: {}, done: false }; save(); paintLog(); show(0, false); sync(); say('Сводка удалена'); });
    contact.addEventListener('input', () => contact.setCustomValidity(''));
    const anketa = $('[data-status-anketa]', form);
    const done = (title, text, call, toAnketa = false) => {
      stT.textContent = title; stP.textContent = text; $('[data-status-call]', form).hidden = !call; anketa.hidden = !toAnketa;
      form.classList.add('is-sent'); status.hidden = false; status.focus();
    };
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (form.elements.website.value) return;              // honeypot
      form.classList.add('was-checked');
      const v = contact.value.trim();
      if (v && v.replace(/\D/g, '').length < 10 && !/^@?[a-zA-Z0-9_.]{4,}$/.test(v)) contact.setCustomValidity('Укажите телефон (10–11 цифр) или ник в мессенджере');
      if (!form.reportValidity()) return;
      if (Date.now() - started < 2500) return;              // слишком быстро для человека
      const endpoint = form.dataset.endpoint;
      if (!endpoint) {
        done('Онлайн-отправка ещё не подключена', 'Это предварительная версия сайта: заявка проверена, но никуда не ушла. Позвоните +7 985 116-40-03, менеджер клиники отвечает с 9:00 до 21:00.', true);
        return;
      }
      const f = form.elements;
      const payload = { name: f.name.value.trim(), contact: v, age: f.age.value.trim(), problem: f.problem.value, since: f.since.value, consent: f.consent.checked, page: location.href };
      if (!hc.hidden && hcIn.checked) { payload.summary = summary(); payload.healthConsent = true; }
      const btn = $('[type="submit"]', form); btn.disabled = true;
      fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
        .then((r) => { if (!r.ok) throw new Error(r.status); done('Спасибо, первый шаг сделан', 'Менеджер клиники перезвонит с 9:00 до 21:00 и поможет выбрать время. Мне важна ваша история — расскажите её заранее.', false, true); form.reset(); attached = false; sync(); })
        .catch(() => done('Не удалось отправить заявку', 'Позвоните +7 985 116-40-03, менеджер клиники отвечает с 9:00 до 21:00.', true))
        .finally(() => { btn.disabled = false; });
    });
    $('[data-again]', form).addEventListener('click', () => { form.classList.remove('is-sent'); status.hidden = true; form.elements.name.focus(); });
    sync();
  })();

  /* ---------- Аудиоотзывы ---------- */
  let playing = null;
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  $$('[data-audio]').forEach((p) => {
    const btn = $('button', p), time = $('[data-time]', p), fill = $('[data-fill]', p), label = btn.getAttribute('aria-label');
    let a = null;
    // длительность берётся из самого файла, а не из разметки
    const probe = new Audio(); probe.preload = 'metadata'; probe.src = p.dataset.audio;
    probe.addEventListener('loadedmetadata', () => { if (isFinite(probe.duration)) time.textContent = fmt(probe.duration); });
    const stop = () => { p.classList.remove('is-playing'); btn.setAttribute('aria-label', label); };
    btn.addEventListener('click', () => {
      if (!a) {
        a = new Audio(p.dataset.audio); a.preload = 'metadata';
        a.addEventListener('timeupdate', () => { if (!a.duration) return; fill.style.transform = `scaleX(${a.currentTime / a.duration})`; time.textContent = fmt(a.duration - a.currentTime); });
        a.addEventListener('ended', () => { stop(); fill.style.transform = 'scaleX(0)'; playing = null; });
        a.addEventListener('error', () => { stop(); say('Запись не загрузилась'); });
      }
      if (a.paused) {
        if (playing && playing !== a) { playing.pause(); $$('.player.is-playing').forEach((x) => x.classList.remove('is-playing')); }
        a.play().then(() => { playing = a; p.classList.add('is-playing'); btn.setAttribute('aria-label', 'Пауза'); }, () => {});
      } else { a.pause(); stop(); }
    });
  });

  /* ---------- Липкая запись на телефоне ---------- */
  const dock = $('[data-dock]');
  if (dock && hasIO) {
    let past = false, atContact = false, inQuiz = false;
    const sync = () => dock.classList.toggle('is-on', past && !atContact && !inQuiz);
    // кнопка появляется, когда кнопки первого экрана ушли вверх за край
    new IntersectionObserver(([e]) => { past = !e.isIntersecting && e.boundingClientRect.top < 0; sync(); }).observe($('.hero__cta'));
    new IntersectionObserver(([e]) => { atContact = e.isIntersecting; sync(); }, { rootMargin: '0px 0px -15% 0px' }).observe($('#contact'));
    new IntersectionObserver(([e]) => { inQuiz = e.isIntersecting; sync(); }, { rootMargin: '-10% 0px -10% 0px' }).observe(quiz);
  }
})();
