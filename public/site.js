const header = document.querySelector('.site-header');
const menu = document.querySelector('.menu-toggle');
const nav = document.querySelector('#main-nav');
const compact = matchMedia('(max-width: 1000px)');

function setMenu(open, restoreFocus = false) {
  nav.classList.toggle('is-open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  if (restoreFocus) menu.focus();
}

if (header && menu && nav) {
  header.classList.add('enhanced');
  menu.hidden = false;
  menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
  header.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) setMenu(false, true);
  });
  document.addEventListener('click', event => {
    if (nav.classList.contains('is-open') && (!header.contains(event.target) || event.target.closest('a'))) setMenu(false);
  });
  compact.addEventListener('change', () => setMenu(false));
}

// Контент виден по умолчанию. Наблюдатель добавляет эффект лишь при первом появлении.
if ('IntersectionObserver' in window) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const blocks = document.querySelectorAll(
    '.section-head, .catalog-card, .about-strip .about-grid > *, .benefit, .step-grid li, ' +
    '.editorial-grid article, .process-timeline li > div, .detail-steps li, .detail-note, ' +
    '.faq-list details, .contact-grid > *, .related-grid > a'
  );
  const seen = new WeakSet();
  const observer = new IntersectionObserver(entries => {
    if (motion.matches) return;
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      seen.add(target);
      if (!target.matches(':focus-within, :target')) {
        target.classList.add('rise-in');
      }
    }
  }, { threshold: 0.1 });

  const syncMotion = () => {
    observer.disconnect();
    for (const block of blocks) {
      if (motion.matches) block.classList.remove('rise-in');
      else if (!seen.has(block)) observer.observe(block);
    }
  };
  syncMotion();
  motion.addEventListener('change', syncMotion);
}

const form = document.querySelector('#lead-form');
const toast = document.querySelector('#toast');
let toastTimer;

function closeToast() {
  clearTimeout(toastTimer);
  if (toast.contains(document.activeElement)) form.querySelector('button[type="submit"]').focus({ preventScroll: true });
  toast.hidden = true;
}

toast?.querySelector('button').addEventListener('click', closeToast);
toast?.addEventListener('focusin', () => clearTimeout(toastTimer));
toast?.addEventListener('focusout', event => {
  if (!toast.hidden && !toast.contains(event.relatedTarget)) toastTimer = setTimeout(closeToast, 8500);
});

if (form) {
  const button = form.querySelector('button[type="submit"]');
  const status = form.querySelector('.form-status');
  const phone = form.elements.phone;
  const phonePattern = /^\+?[\d ().-]{9,25}$/;
  const clearErrors = () => {
    status.textContent = '';
    status.classList.remove('error');
    form.querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
  };
  form.addEventListener('input', () => {
    clearErrors();
    phone.setCustomValidity('');
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    clearErrors();
    const digits = phone.value.replace(/\D/g, '');
    if (!phonePattern.test(phone.value.trim()) || digits.length < 10 || digits.length > 15) {
      phone.setCustomValidity('Укажите телефон с кодом: от 10 до 15 цифр.');
      phone.reportValidity();
      return;
    }

    if (!toast.hidden) closeToast();
    button.disabled = true;
    form.setAttribute('aria-busy', 'true');
    status.textContent = 'Отправляем заявку…';
    let focusTarget;
    try {
      const response = await fetch(form.action, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
        signal: AbortSignal.timeout(12_000)
      });
      const result = await response.json();
      if (!response.ok || result.ok !== true) {
        const invalidField = ['name', 'phone', 'city', 'service', 'comment', 'consent'].includes(result.field) ? form.elements.namedItem(result.field) : null;
        if (invalidField) invalidField.setAttribute('aria-invalid', 'true');
        focusTarget = invalidField || status;
        throw new Error(result.message || 'Не удалось отправить заявку. Попробуйте позже.');
      }

      form.reset();
      status.textContent = result.title;
      toast.hidden = false;
      toast.querySelector('strong').textContent = result.title;
      toast.querySelector('p').textContent = result.message;
      toastTimer = setTimeout(closeToast, 8500);
    } catch (error) {
      status.classList.add('error');
      status.textContent = focusTarget ? error.message : 'Не удалось получить ответ сервера. Проверьте подключение и попробуйте позже.';
      focusTarget ||= status;
    } finally {
      button.disabled = false;
      form.removeAttribute('aria-busy');
      focusTarget?.focus({ preventScroll: true });
    }
  });
}
