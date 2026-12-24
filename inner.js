// Внутренние страницы: меню, тень шапки, мессенджеры-плейсхолдеры. Без анимаций в простое.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const header = $('[data-header]');
  addEventListener('scroll', () => header.classList.toggle('is-scrolled', scrollY > 30), { passive: true });
  const toggle = $('[data-menu-toggle]'), menu = $('[data-menu]');
  const setMenu = (open) => { menu.classList.toggle('open', open); toggle.setAttribute('aria-expanded', String(open)); toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню'); };
  toggle.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); toggle.focus(); } });
  const toast = $('[data-toast]');
  const say = (t) => { toast.textContent = t; toast.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => (toast.hidden = true), 2600); };
  // липкая запись на телефоне: появляется, когда шапка страницы ушла вверх, прячется у финального блока записи
  const dock = $('[data-dock]'), top = $('.phead'), end = $('.cta');
  if (dock && top && 'IntersectionObserver' in window) {
    let past = false, atEnd = false;
    const sync = () => dock.classList.toggle('is-on', past && !atEnd);
    new IntersectionObserver(([e]) => { past = !e.isIntersecting && e.boundingClientRect.top < 0; sync(); }).observe(top);
    if (end) new IntersectionObserver(([e]) => { atEnd = e.isIntersecting; sync(); }, { rootMargin: '0px 0px -15% 0px' }).observe(end);
  }
  // номера WhatsApp / Telegram / MAX ещё не получены
  document.querySelectorAll('[data-msg]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); say(`${a.dataset.msg}: номер появится после согласования. Пока можно позвонить: +7 985 116-40-03`); }));

  // Анкета перед первичной консультацией: тот же механизм, что у формы записи на главной (data-endpoint, POST JSON).
  const form = $('[data-anketa-form]');
  if (form) {
    const status = $('[data-status]', form), stT = $('[data-status-t]', form), stP = $('[data-status-p]', form), call = $('[data-status-call]', form);
    const started = Date.now();
    const done = (title, text, showCall) => { stT.textContent = title; stP.textContent = text; call.hidden = !showCall; form.classList.add('is-sent'); status.hidden = false; status.focus(); };
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (form.elements.website.value) return;              // honeypot
      form.classList.add('was-checked');
      if (!form.reportValidity()) return;
      if (Date.now() - started < 2500) return;              // слишком быстро для человека
      const endpoint = form.dataset.endpoint;
      if (!endpoint) {
        done('Онлайн-отправка ещё не подключена', 'Это предварительная версия сайта: анкета проверена, но никуда не ушла. Принесите ответы на приём или позвоните +7 985 116-40-03, менеджер клиники отвечает с 9:00 до 21:00.', true);
        return;
      }
      const payload = { type: 'anketa', page: location.href };
      new FormData(form).forEach((v, k) => { if (k !== 'website') payload[k] = typeof v === 'string' ? v.trim() : v; });
      const btn = $('[type="submit"]', form); btn.disabled = true;
      fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
        .then((r) => { if (!r.ok) throw new Error(r.status); done('Спасибо, анкета у меня', 'Прочитаю её до встречи — так на приёме у нас останется больше времени на главное.', false); form.reset(); })
        .catch(() => done('Не удалось отправить анкету', 'Позвоните +7 985 116-40-03, менеджер клиники отвечает с 9:00 до 21:00.', true))
        .finally(() => { btn.disabled = false; });
    });
    $('[data-again]', form).addEventListener('click', () => { form.classList.remove('is-sent'); status.hidden = true; });
  }
})();
