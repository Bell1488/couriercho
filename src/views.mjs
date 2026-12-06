import { company, nav, services, advantages, steps, faq } from './content.mjs';
import { servicePath } from './services.mjs';
import { dialNumber } from './config.mjs';
import { icon } from './icons.mjs';

export const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const titleBrand = 'Курьерские решения';
const description = 'Доставка документов, посылок и небольших грузов в Санкт-Петербурге. Экспресс и регулярные маршруты для бизнеса.';
const brand = (dark = false) => `<a class="brand" href="/" aria-label="Курьерские решения — главная"><img src="/brand${dark ? '-light' : ''}.webp" width="560" height="150" alt=""></a>`;
const link = (href, text, className = 'text-link', glyph = 'arrow') => `<a class="${className}" href="${escapeHtml(href)}">${text}${glyph ? icon(glyph) : ''}</a>`;
const order = (href = '/#request', text = 'Оставить заявку') => link(href, text, 'button button-primary');
const label = text => `<span class="eyebrow">${text}</span>`;
const navLinks = (path, items = nav) => items.map(([href, name]) => `<a href="${href}"${href === path ? ' aria-current="page"' : href === '/services' && path.startsWith('/services/') ? ' aria-current="location"' : ''}>${name}</a>`).join('');
const address = escapeHtml(company.address);
const aboutPhoto = (intro = false) => `<img class="about-photo" src="/about-photo.webp" srcset="/about-photo-card.webp 680w, /about-photo.webp 1200w" sizes="(max-width: 760px) 92vw, 45vw" width="1200" height="839" ${intro ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'} alt="Два курьера в фирменной форме проверяют посылку у фургона">`;
const number = n => String(n).padStart(2, '0');
const bread = (title, catalog = false) => `<nav class="breadcrumb" aria-label="Путь к странице"><a href="/">Главная</a><span aria-hidden="true">/</span>${catalog ? '<a href="/services">Услуги</a><span aria-hidden="true">/</span>' : ''}<span aria-current="page">${title}</span></nav>`;
const serviceLinks = () => services.map(s => `<a href="${servicePath(s.id)}">${s.title}</a>`).join('');
const hasRequest = path => ['/', '/services', '/contacts'].includes(path) || path.startsWith('/services/');

function contactLinks({ phone, email, telegram }) {
  return [
    phone && link(`tel:${dialNumber(phone)}`, `${icon('phone')}${escapeHtml(phone)}`, 'contact-link', ''),
    email && link(`mailto:${email}`, `${icon('mail')}${escapeHtml(email)}`, 'contact-link', ''),
    telegram && link(telegram, `${icon('send')}Telegram`, 'contact-link', '')
  ].filter(Boolean).join('');
}

function header(path, { phone }) {
  return `<header class="site-header"><div class="wrap header-inner">${brand()}
    <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="main-nav" aria-label="Открыть меню" hidden><svg class="menu-glyph" width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M5 6h14"/><path d="M5 12h14"/><path d="M5 18h14"/></svg></button>
    <nav class="main-nav" id="main-nav" aria-label="Основное меню">${navLinks(path)}</nav>
    ${phone ? `<a class="header-phone" href="tel:${dialNumber(phone)}" aria-label="Позвонить: ${escapeHtml(phone)}">${icon('phone')}<span>${escapeHtml(phone)}</span></a>` : ''}
    <div class="header-cta">${order(hasRequest(path) ? '#request' : '/#request')}</div>
  </div></header>`;
}

function footer(path, contacts) {
  return `<footer class="site-footer"><div class="wrap"><div class="footer-main">
    <div class="footer-brand">${brand(true)}<p>Курьерская служба для частных клиентов и бизнеса в Санкт-Петербурге.</p></div>
    <nav class="footer-nav" aria-label="Услуги в подвале"><h2>Услуги</h2>${serviceLinks()}</nav>
    <nav class="footer-nav" aria-label="Разделы компании в подвале"><h2>Компания</h2>${navLinks(path, nav.slice(1).filter(([url]) => url !== '/services'))}</nav>
    <div class="footer-address"><h2>Контакты</h2>${contactLinks(contacts)}<span>${address}</span>${link('/contacts', 'Адрес и реквизиты')}</div>
    </div><div class="footer-bottom"><span>© ${new Date().getFullYear()} ${company.legalName}</span><div><a href="/privacy">Политика конфиденциальности</a><a href="/consent">Согласие на обработку данных</a></div></div>
  </div></footer>`;
}

function hero() {
  return `<section class="lead-hero"><picture class="lead-hero-media"><source media="(max-width: 760px)" srcset="/hero-mobile.webp" width="900" height="608"><img src="/hero-1440.webp" srcset="/hero-1440.webp 1440w, /hero-1920.webp 1920w" sizes="100vw" width="1920" height="640" fetchpriority="high" alt="Курьер в фирменной форме вручает посылку получателю"></picture><div class="wrap lead-hero-inner">
    <div class="location-tag">${icon('pin')} Курьерская служба · Санкт-Петербург</div>
    <h1>Курьерская доставка <br>документов и <em>отправлений</em></h1>
    <p>Передаём документы, доставляем посылки и небольшие грузы, выполняем срочные поручения и регулярные маршруты для бизнеса.</p>
    <div class="hero-actions">${order('#request', 'Рассчитать доставку')}${link('#services', 'Смотреть услуги', 'button button-ghost', 'down')}</div>
  </div><div class="hero-caption" aria-hidden="true">${icon('check-circle')} Передача из рук в руки</div></section><div class="hero-proof"><div class="wrap hero-proof-grid">
    <div>${icon('route')}<span><strong>Маршрут и цена заранее</strong><small>Согласуем условия до выезда</small></span></div>
    <div>${icon('clock')}<span><strong>Планово или срочно</strong><small>Подтвердим доступное время</small></span></div>
    <div>${icon('check-circle')}<span><strong>Передача получателю</strong><small>Сообщим о результате</small></span></div>
  </div></div>`;
}

function sectionHead(kicker, title, text = '', aside = '') {
  return `<div class="section-head"><div>${label(kicker)}<h2>${title}</h2>${text ? `<p>${text}</p>` : ''}</div>${aside}</div>`;
}

function serviceCards(items = services) {
  return `<div class="catalog-grid">${items.map(s => {
    const href = servicePath(s.id);
    const index = services.indexOf(s) + 1;
    return `<article class="catalog-card" id="${s.id}">
      <a class="catalog-media" href="${href}" aria-label="Открыть услугу: ${s.title}">
        <img src="/${s.id}-photo-card.webp" srcset="/${s.id}-photo-card.webp 680w, /${s.id}-photo.webp 1200w" sizes="(max-width: 540px) 92vw, 44vw" width="680" height="${s.cardHeight}" loading="lazy" decoding="async" alt="${s.alt}"><span class="catalog-tag">${icon(s.icon)} ${s.tag}</span><span class="catalog-index" aria-hidden="true">${number(index)}</span><span class="catalog-arrow" aria-hidden="true">${icon('diagonal')}</span>
      </a>
      <div class="catalog-card-body"><h3>${s.title}</h3><p>${s.summary}</p>
        <div class="card-actions">${link(href, `<span>Подробнее<span class="sr-only">: ${s.title}</span></span>`, 'button button-secondary', 'diagonal')}${order(`${href}#request`)}</div>
      </div></article>`;
  }).join('')}</div>`;
}

function benefitGrid() {
  return `<div class="benefit-grid">${advantages.map(a => `<article class="benefit"><div class="tile-icon">${icon(a.icon)}</div><h3>${a.title}</h3><p>${a.summary}</p></article>`).join('')}</div>`;
}

function stepGrid() {
  return `<ol class="step-grid">${steps.map((s, i) => `<li><div class="step-marker"><span class="tile-icon">${icon(s.icon)}</span><b aria-hidden="true">0${i + 1}</b></div><h3>${s.title}</h3><p>${s.summary}</p></li>`).join('')}</ol>`;
}

function requestSection(config, selected, context) {
  return `<section class="request section" id="request" aria-labelledby="request-title"><div class="wrap request-panel">
    <div class="request-copy">${label('ОБСУДИМ ДОСТАВКУ')}<h2 id="request-title">${context?.cta || 'Расскажите, что нужно доставить'}</h2><p>${context?.prompt || 'Оставьте контакт, и мы свяжемся с вами, чтобы уточнить детали и рассчитать стоимость.'}</p>${bullets(['Уточним маршрут и время доставки', 'Согласуем стоимость до выезда'])}</div>
    <form class="request-form" id="lead-form" action="/api/lead" method="post">
      <div class="form-heading"><span>Контактные данные</span><small><span aria-hidden="true">*</span> Обязательные поля</small></div>
      <div class="fields"><label>Имя <span aria-hidden="true">*</span><input name="name" required minlength="2" maxlength="80" autocomplete="name" placeholder="Ваше имя"></label>
      <label>Телефон <span aria-hidden="true">*</span><input name="phone" type="tel" inputmode="tel" required minlength="10" maxlength="25" autocomplete="tel" placeholder="+7 (___) ___-__-__"></label>
      <label>Город <span aria-hidden="true">*</span><input name="city" required minlength="2" maxlength="80" autocomplete="address-level2" placeholder="Санкт-Петербург"></label>
      <label>Услуга<select name="service"><option value="">Выберите услугу</option>${services.map(s => `<option value="${s.id}"${selected === s.id ? ' selected' : ''}>${s.title}</option>`).join('')}</select></label>
      <label class="field-wide">Комментарий<textarea name="comment" rows="3" maxlength="800" placeholder="${escapeHtml(context?.commentHint || 'Адреса, желаемый срок и особенности отправления')}"></textarea></label></div>
      <div hidden><label>Не заполняйте это поле<input name="website" tabindex="-1" autocomplete="off"></label></div>
      <div class="consent-row"><input id="lead-consent" type="checkbox" name="consent" value="true" required><div><label for="lead-consent">Даю согласие на обработку персональных данных.</label> <a href="/consent" target="_blank" rel="noopener">Текст согласия</a> · <a href="/privacy" target="_blank" rel="noopener">Политика</a></div></div>
      <button type="submit" class="button button-primary">Отправить заявку ${icon('arrow')}</button>
      <p class="form-status" tabindex="-1" role="status" aria-live="polite"></p>
      ${config.leadsReady ? '' : '<p class="form-note">Приём заявок через сайт пока не подключён.</p>'}
      <noscript><p class="form-note">Для отправки формы необходимо включить JavaScript.</p></noscript>
    </form>
  </div></section>`;
}

function contactBlock(contacts) {
  const links = contactLinks(contacts);
  return `<div class="contact-grid"><div class="contact-location"><div class="address-marker">${icon('pin')}</div>${label('ЮРИДИЧЕСКИЙ АДРЕС')}<h3>Санкт-Петербург</h3><address>${address}</address>${link(company.map, 'Открыть в Яндекс Картах', 'button button-ghost', 'diagonal')}</div>
    <div class="contact-card"><div><span class="tile-icon">${icon('message')}</span><h3>Связаться с нами</h3>${links ? `<div class="contact-channels">${links}</div>` : (!contacts.leadsReady ? '<p>Онлайн-приём заявок пока не подключён.</p>' : '')}${contacts.leadsReady ? link('#request', 'Оставить заявку') : ''}</div><div class="contact-legal"><h3>Реквизиты</h3>${legalFacts()}</div></div></div>`;
}

function legalFacts() {
  return `<dl class="legal-facts"><div><dt>Организация</dt><dd>${company.legalName}</dd></div><div><dt>ИНН</dt><dd>${company.inn}</dd></div><div><dt>ОГРН</dt><dd>${company.ogrn}</dd></div></dl>`;
}

function faqSection(items = faq) {
  return `<section class="section faq-section" id="questions"><div class="wrap faq-grid"><div>${label('ВОПРОСЫ И ОТВЕТЫ')}<h2>Частые вопросы</h2></div><div class="faq-list">${items.map(([q, a]) => `<details><summary><span>${q}</span><span class="faq-toggle">${icon('plus')}</span></summary><p>${a}</p></details>`).join('')}</div></div></section>`;
}

const detailSteps = steps => `<ol class="detail-steps">${steps.map(([title, text], i) => `<li><span aria-hidden="true">0${i + 1}</span><h3>${title}</h3><p>${text}</p></li>`).join('')}</ol>`;
const editorialCards = items => `<div class="editorial-grid">${items.map(([title, text], i) => `<article><span aria-hidden="true">0${i + 1}</span><h3>${title}</h3><p>${text}</p></article>`).join('')}</div>`;
const bullets = items => `<ul class="check-list">${items.map(text => `<li>${icon('check')}<span>${text}</span></li>`).join('')}</ul>`;
const quickNav = (title, links) => `<nav class="quick-nav" aria-label="${title}"><div class="wrap"><strong>${title}</strong><ul>${links.map(([id, text, glyph]) => `<li>${link(`#${id}`, text, 'quick-link', glyph || 'down')}</li>`).join('')}</ul></div></nav>`;

function catalogPage(config, selected) {
  return `<section class="catalog-intro"><div class="wrap catalog-intro-grid"><div>
    ${bread('Услуги')}${label('САНКТ-ПЕТЕРБУРГ')}<h1>Услуги доставки</h1><p>От одной папки с документами до регулярных маршрутов между офисами. Выберите подходящий формат, чтобы узнать условия и оставить заявку.</p>
    </div><nav class="catalog-index-nav" aria-label="Направления доставки">${services.map((s, i) => `<a href="#${s.id}"><span aria-hidden="true">${number(i + 1)}</span><strong>${s.title}</strong>${icon('down')}</a>`).join('')}</nav></div></section>
    <section class="section catalog-section" id="services"><div class="wrap">${sectionHead('ЧЕТЫРЕ НАПРАВЛЕНИЯ', 'Выберите формат доставки')}${serviceCards()}</div></section>
    <section class="section process-section"><div class="wrap">${sectionHead('КАК МЫ РАБОТАЕМ', 'От заявки до вручения', 'Уточняем маршрут, время и условия передачи до выезда.', link('/process', 'Подробнее о процессе'))}${stepGrid()}</div></section>
    ${faqSection()}${requestSection(config, selected, { cta: 'Не нашли подходящую услугу?', prompt: 'Опишите, что, откуда и куда нужно доставить. Уточним детали и предложим подходящий формат.' })}`;
}

function servicePage(s, config, selected) {
  const href = servicePath(s.id);
  const index = number(services.indexOf(s) + 1);
  return `<section class="detail-hero"><div class="wrap">
    ${bread(s.title, true)}
    <div class="detail-hero-grid"><div>${label(s.tag.toUpperCase() + ' · САНКТ-ПЕТЕРБУРГ')}<h1>${s.title}</h1><p>${s.lead}</p>${bullets(s.highlights)}${order('#request', 'Рассчитать доставку')}</div>
      <figure class="detail-figure" data-service="${s.id}"><img src="/${s.id}-photo.webp" srcset="/${s.id}-photo-card.webp 680w, /${s.id}-photo.webp 1200w" sizes="(max-width: 760px) 92vw, 45vw" width="1200" height="${s.photoHeight}" fetchpriority="high" alt="${s.alt}"><figcaption><span>${icon(s.icon)} ${s.tag}</span><span aria-hidden="true">${index} / ${number(services.length)}</span></figcaption></figure>
    </div></div></section>
    ${quickNav('На этой странице', [['overview', 'Об услуге'], ['scenarios', 'Когда подходит'], ['delivery-steps', 'Этапы'], ['terms', 'Стоимость'], ['questions', 'Вопросы']])}
    <section class="section" id="overview"><div class="wrap detail-content"><div>${label('ОБ УСЛУГЕ')}<h2>${s.heading}</h2>${s.paragraphs.map(p => `<p>${p}</p>`).join('')}</div>
    <div class="detail-note"><span class="tile-icon">${icon(s.icon)}</span><h3>Что указать в заявке</h3>${bullets(s.prepare)}${link('#request', 'К форме заявки')}</div></div></section>
    <section class="section detail-cases" id="scenarios"><div class="wrap">${sectionHead('КОМУ И КОГДА ПОДХОДИТ', s.casesHeading)}${editorialCards(s.cases)}</div></section>
    <section class="section" id="delivery-steps"><div class="wrap">${sectionHead('ПОРЯДОК РАБОТЫ', 'Как проходит доставка')}${detailSteps(s.steps)}</div></section>
    <section class="detail-terms" id="terms"><div class="wrap detail-content"><div>${label('СТОИМОСТЬ И УСЛОВИЯ')}<h2>${s.termsTitle}</h2></div><div><p>${s.terms}</p>${link('#request', 'Запросить расчёт')}</div></div></section>
    ${faqSection(s.faq)}${requestSection(config, selected ?? s.id, { ...s, commentHint: s.prepare[0] })}
    <section class="section related-section"><div class="wrap">${sectionHead('ДРУГИЕ НАПРАВЛЕНИЯ', 'Другие услуги', '', link('/services', 'Весь каталог'))}<div class="related-grid">${services.filter(other => servicePath(other.id) !== href).map(other => `<a href="${servicePath(other.id)}"><img src="/${other.id}-photo-card.webp" width="680" height="${other.cardHeight}" loading="lazy" alt=""><span><small>${other.tag}</small><strong>${other.title}</strong></span>${icon('diagonal')}</a>`).join('')}</div></div></section>`;
}

function home(config, selected) {
  return `${hero()}
    <section id="services" class="section catalog-section"><div class="wrap">${sectionHead('ЧТО ДОСТАВЛЯЕМ', 'Услуги доставки', 'Четыре формата: от передачи одного документа до регулярных маршрутов.', link('/services', 'Перейти в каталог'))}${serviceCards()}</div></section>
    <section class="section about-strip"><div class="wrap about-grid">${aboutPhoto()}<div>${label('О КОМПАНИИ')}<h2>Курьерская служба,<br>с которой всё понятно</h2><p>«Курьерские решения» — служба доставки из Санкт-Петербурга. Работаем с документами и посылками: от одного отправления до регулярных маршрутов.</p><p>До выезда курьера уточняем, где забрать отправление, кому его передать и как сообщить о вручении.</p>${link('/about', 'Подробнее о компании')}</div></div></section>
    <section class="section"><div class="wrap">${sectionHead('ПОЧЕМУ МЫ', 'Что важно в доставке', '', link('/advantages', 'Все преимущества'))}${benefitGrid()}</div></section>
    <section class="section process-section"><div class="wrap">${sectionHead('КАК МЫ РАБОТАЕМ', 'От заявки до вручения', 'Четыре понятных шага.', link('/process', 'Подробнее о процессе'))}${stepGrid()}</div></section>
    <section class="section audience-section"><div class="wrap">${sectionHead('ДЛЯ КОГО', 'Частным клиентам и компаниям')}${editorialCards(audiences)}</div></section>
    ${faqSection()}${requestSection(config, selected)}
    <section class="section contacts-section"><div class="wrap">${sectionHead('ГДЕ МЫ НАХОДИМСЯ', 'Контакты')}${contactBlock(config)}</div></section>`;
}

const audiences = [
  ['Частные клиенты', 'Передать документы, личную посылку или несколько коробок без поездки через город.'],
  ['Офисы и юридические отделы', 'Обмениваться оригиналами, собирать подписи, возвращать экземпляры и передавать комплекты в канцелярию.'],
  ['Магазины и сервисные компании', 'Развозить заказы, образцы и отправления по разовому или повторяющемуся маршруту.']
];

function aboutPage() {
  return pageIntro('О компании', 'КУРЬЕРСКИЕ РЕШЕНИЯ', 'Курьерская служба из Санкт-Петербурга для разовых отправлений и регулярных маршрутов.', aboutPhoto(true), 'about-intro') +
    `<section class="section"><div class="wrap detail-content"><div>${label('НАШ ПОДХОД')}<h2>Порядок передачи согласуем до выезда</h2><p>Мы начинаем с задачи заказчика: кому передать отправление, в какое время и как подтвердить результат. Для документов на подпись, срочного поручения и нескольких коробок нужны разные условия, поэтому сначала уточняем детали.</p><p>Если на маршруте появляется изменение, действуем по согласованному порядку связи. Дополнительные поручения — ожидание, возврат или повторное посещение — обсуждаем отдельно.</p>${link('/services', 'Посмотреть услуги')}</div><div class="detail-note"><span class="tile-icon">${icon('route')}</span><h3>Что согласуем</h3>${bullets(['Маршрут и временные окна', 'Получателя и порядок передачи', 'Стоимость и подтверждение вручения'])}</div></div></section>
    <section class="section about-deep"><div class="wrap">${sectionHead('ДЛЯ КОГО', 'С кем работаем')}${editorialCards(audiences)}</div></section>
    <section class="section process-section"><div class="wrap detail-content company-facts"><div>${label('ОФИЦИАЛЬНО')}<h2>Реквизиты компании</h2><p>${address}</p>${link('/contacts', 'Контакты и карта')}</div>${legalFacts()}</div></section>` + cta();
}

function advantagesPage() {
  return pageIntro('Преимущества', 'ПОЧЕМУ МЫ', 'Согласованный маршрут, понятные условия и подтверждение вручения.', `<div class="intro-note"><span class="tile-icon">${icon('shield')}</span><h2>Условия понятны заранее</h2><p>До выезда уточняем время, стоимость и порядок передачи.</p></div>`, 'advantages-intro') +
    `<section class="wrap section advantage-list">${sectionHead('ДЛЯ ЗАКАЗЧИКА', 'На что можно рассчитывать')}${benefitGrid()}</section>
    <section class="section detail-cases"><div class="wrap">${sectionHead('НА ПРАКТИКЕ', 'Как это выглядит на маршруте')}${editorialCards([
      ['До выезда', 'Уточняем адреса, временные окна, характеристики отправления и порядок передачи. Стоимость обсуждаем по этим условиям.'],
      ['При заборе и в пути', 'Действуем по согласованному маршруту. Если нужно изменить порядок точек или время, подтверждаем изменения с заказчиком.'],
      ['После вручения', 'Сообщаем результат. При наличии такого поручения возвращаем документы или выполняем другое согласованное действие.']
    ])}</div></section><section class="section"><div class="wrap detail-content"><div>${label('ИСКЛЮЧЕНИЯ И ДОПОЛНЕНИЯ')}<h2>Нестандартная передача обсуждается заранее</h2></div><div>${bullets(['Передача конкретному человеку или в канцелярию.', 'Ожидание подписи и возврат экземпляра.', 'Несколько адресов и повторное посещение.'])}${link('/services', 'Сравнить форматы доставки')}</div></div></section>` + cta();
}

function processPage() {
  const process = [
      ['Заявка', 'Получаем контакт, тип отправления, маршрут и желаемый срок.'],
      ['Уточнение', 'Выясняем, кто принимает отправление, есть ли окна, ожидание или возврат.'],
      ['Расчёт', 'Подтверждаем доступность, стоимость и условия до начала работы.'],
      ['Забор и маршрут', 'Принимаем подготовленное отправление и следуем согласованному порядку.'],
      ['Вручение', 'Передаём получателю и сообщаем о результате; возврат выполняем, если он согласован.']
  ];
  return pageIntro('Как мы работаем', 'ОТ ЗАЯВКИ ДО ВРУЧЕНИЯ', 'Сначала уточняем задачу, а затем выполняем согласованный маршрут.', `<div class="intro-note"><span class="tile-icon">${icon('route')}</span><h2>Пять этапов доставки</h2><p>От первого запроса до подтверждения вручения.</p>${link('#delivery-steps', 'Посмотреть этапы', 'text-link', 'down')}</div>`, 'process-intro') +
    `<section class="section" id="delivery-steps"><div class="wrap process-layout"><div>${sectionHead('ПОРЯДОК РАБОТЫ', 'Что происходит после заявки')}</div><ol class="process-timeline">${process.map(([name, text], i) => `<li><span aria-hidden="true">${number(i + 1)}</span><div><h3>${name}</h3><p>${text}</p></div></li>`).join('')}</ol></div></section><section class="section detail-cases"><div class="wrap">${sectionHead('ПОДГОТОВКА', 'Что понадобится для расчёта')}${editorialCards([
      ['Маршрут', 'Укажите адреса, число точек и временные окна. Для срочной задачи добавьте крайнее время вручения.'],
      ['Отправление', 'Назовите тип, количество, примерный вес и размеры. Сообщите об особенностях упаковки и погрузки.'],
      ['Результат', 'Уточните, кому вручить отправление и нужны ли подпись, отметка, ожидание или возврат.']
    ])}</div></section>` + faqSection() + cta();
}

function contactsPage(config) {
  return pageIntro('Контакты', 'КУРЬЕРСКИЕ РЕШЕНИЯ', 'Юридический адрес, реквизиты и способы связи с курьерской службой.') +
    `<section class="wrap section contacts-directory" aria-labelledby="contacts-directory-title"><h2 class="sr-only" id="contacts-directory-title">Адрес и контакты</h2>${contactBlock(config)}</section>
    <section class="section detail-cases"><div class="wrap">${sectionHead('ПЕРЕД ОБРАЩЕНИЕМ', 'Что поможет рассчитать доставку')}${editorialCards([
      ['Опишите маршрут', 'Укажите город и адреса забора и вручения. Если точек несколько, назовите их количество.'],
      ['Назовите отправление', 'Например, договор на подпись, упакованная посылка или несколько коробок. Для расчёта не нужны конфиденциальные сведения.'],
      ['Уточните срок', 'Добавьте желаемую дату и временные окна. Для срочной заявки укажите, к какому времени нужно доставить.']
    ])}</div></section>` + requestSection(config, undefined, { cta: 'Есть вопрос по доставке?', prompt: 'Оставьте контакт и опишите задачу. Уточним детали и предложим подходящую услугу.' });
}

function pageIntro(title, kicker, text = '', aside = '', variant = '') {
  return `<section class="page-intro ${variant}"><div class="wrap">${bread(title)}<div class="intro-layout${aside ? ' intro-split' : ''}"><div>${label(kicker)}<h1>${title}</h1>${text ? `<p>${text}</p>` : ''}</div>${aside}</div></div></section>`;
}

function cta() {
  return `<section class="wrap section page-cta"><div><div>${label('ОБСУДИМ МАРШРУТ')}<h2>Обсудим вашу доставку?</h2><p>Расскажите, что и куда нужно передать.</p></div>${order()}</div></section>`;
}

function legalLayout(items, content) {
  return `<div class="wrap section legal-layout"><div class="legal-index"><span class="tile-icon">${icon('file')}</span><strong>Содержание</strong><nav aria-label="Содержание документа">${items.map(([id, text]) => link(`#${id}`, text, 'legal-index-link', 'down')).join('')}</nav></div><article class="legal-prose">${content}</article></div>`;
}

function policy(config) {
  const contact = config.email ? link(`mailto:${config.email}`, escapeHtml(config.email), '', '') : `по юридическому адресу: ${address}`;
  return legalLayout([['operator', 'Оператор'], ['data', 'Данные и цель'], ['storage', 'Доступ и хранение'], ['rights', 'Права посетителя']], `
    <section id="operator"><h2>1. Оператор и назначение политики</h2><p>Оператор — ${company.legalName} (ИНН ${company.inn}, ОГРН ${company.ogrn}), юридический адрес: ${address}. Политика описывает обработку данных посетителей при работе с сайтом и обращении за услугой.</p></section>
    <section id="data"><h2>2. Какие данные обрабатываются и зачем</h2><p>Форма запрашивает имя, телефон и город. По желанию посетитель выбирает услугу и добавляет комментарий. Данные используются для рассмотрения заявки, обратной связи, уточнения условий и расчёта стоимости доставки. Не указывайте в комментарии паспортные, платёжные, медицинские данные или данные третьих лиц.</p><p>Для безопасности и стабильной работы сервер может временно обрабатывать технические сведения (например, IP-адрес для ограничения частоты запросов). Аналитические и рекламные скрипты на сайте не установлены.</p></section>
    <section id="storage"><h2>3. Основание, доступ и хранение</h2><p>Данные формы обрабатываются на основании отдельного согласия. Уполномоченные сотрудники получают заявку, в том числе через закрытый чат Telegram, если приём подключён. Оператор ограничивает доступ и прекращает обработку по достижении цели или при отзыве согласия, если закон не требует дальнейшего хранения.</p></section>
    <section id="rights"><h2>4. Права посетителя</h2><p>Вы вправе запросить информацию об обработке, исправление, прекращение обработки или удаление данных, а также отозвать согласие. Направить обращение оператору можно ${contact}. Отзыв не влияет на законность обработки до его получения.</p></section>
    <div class="legal-crosslink">${link('/consent', 'Согласие на обработку персональных данных')}</div>`);
}

function consent(config) {
  const contact = config.email ? link(`mailto:${config.email}`, escapeHtml(config.email), '', '') : `по адресу: ${address}`;
  return legalLayout([['data', 'Данные и цель'], ['actions', 'Действия с данными'], ['withdrawal', 'Срок и отзыв']], `<p class="legal-lead">Отмечая отдельное поле согласия и отправляя заявку, я даю ${company.legalName} (ИНН ${company.inn}, ОГРН ${company.ogrn}, ${address}) согласие на обработку переданных через форму персональных данных.</p>
    <section id="data"><h2>Данные и цель</h2><p>Имя, телефон, город, а также выбранная услуга и комментарий, если они указаны. Цель — рассмотреть мою заявку, связаться со мной и согласовать предварительные условия доставки.</p></section>
    <section id="actions"><h2>Действия с данными</h2><p>Оператор может собирать, получать, систематизировать, хранить, уточнять, использовать, предоставлять уполномоченным получателям, блокировать, удалять и уничтожать данные. Заявка может поступать уполномоченным сотрудникам через закрытый чат Telegram.</p></section>
    <section id="withdrawal"><h2>Срок и отзыв</h2><p>Согласие действует до достижения цели обработки или до отзыва, если закон не требует дальнейшей обработки. Направить отзыв можно ${contact}.</p></section>
    <div class="legal-crosslink">${link('/privacy', 'Политика конфиденциальности')}</div>`);
}

export function render(path, config, selected) {
  const service = services.find(({ id }) => servicePath(id) === path);
  let title, main, pageDescription = description;
  if (service) {
    title = service.title;
    main = servicePage(service, config, services.some(({ id }) => id === selected) ? selected : undefined);
    pageDescription = service.lead;
  } else
  switch (path) {
    case '/': title = 'Курьерская доставка в Санкт-Петербурге'; main = home(config, selected); break;
    case '/about': title = 'О компании'; main = aboutPage(); break;
    case '/services': title = 'Услуги доставки'; main = catalogPage(config, selected); break;
    case '/advantages': title = 'Преимущества'; main = advantagesPage(); break;
    case '/process': title = 'Как мы работаем'; main = processPage(); break;
    case '/contacts': title = 'Контакты'; main = contactsPage(config); break;
    case '/privacy': title = 'Политика конфиденциальности'; main = pageIntro(title, 'ДОКУМЕНТЫ КОМПАНИИ', 'Как обрабатываются данные при использовании сайта и обращении за услугой.', '', 'legal-intro') + policy(config); break;
    case '/consent': title = 'Согласие на обработку персональных данных'; main = pageIntro(title, 'ДОКУМЕНТЫ КОМПАНИИ', 'Условия согласия при отправке заявки.', '', 'legal-intro') + consent(config); break;
    default: title = 'Страница не найдена'; main = `<section class="not-found"><div class="wrap"><span class="error-code" aria-hidden="true">404</span><div>${label('ОШИБКА 404')}<h1>${title}</h1><p>Возможно, адрес изменился. Вернитесь на главную или выберите нужную услугу в каталоге.</p><div class="hero-actions">${link('/', 'На главную', 'button button-primary')}${link('/services', 'Каталог услуг', 'button button-ghost')}</div></div></div></section>`;
  }
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#174D3A"><meta name="description" content="${escapeHtml(pageDescription)}"><title>${title} — ${titleBrand}</title><link rel="icon" type="image/png" href="/brand-icon.png"><link rel="stylesheet" href="/site.css?v=5"><script type="module" src="/site.js?v=5"></script></head><body>
  <a href="#main" class="skip-link">К содержанию</a>${header(path, config)}<main id="main" tabindex="-1">${main}</main>${footer(path, config)}
  <div id="toast" class="toast" hidden><span class="toast-icon">${icon('check')}</span><div role="status" aria-live="polite" aria-atomic="true"><strong></strong><p></p></div><button type="button" aria-label="Закрыть уведомление">${icon('close')}</button></div>
  </body></html>`;
}
