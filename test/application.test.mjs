import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../server.mjs';
import { readConfig } from '../src/config.mjs';
import { success } from '../src/content.mjs';
import { createTelegramSender } from '../src/leads.mjs';
import { services, servicePath } from '../src/services.mjs';

const form = { name: 'Тестовый Пользователь', phone: '+7 (000) 123-45-67', city: 'Санкт-Петербург', service: 'documents', comment: 'Локальная тестовая заявка.', consent: 'true', website: '' };
const sampleToken = '123456:TEST_TOKEN_NOT_A_REAL_SECRET';

async function start(t, { sendLead = async () => {}, env = {}, leadsReady = true } = {}) {
  const server = createApp({ config: { ...readConfig(env), leadsReady }, sendLead, onDeliveryError() {} });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}`;
}

function post(base, data, headers = {}) {
  return fetch(base + '/api/lead', {
    method: 'POST', headers: { 'Content-Type': 'application/json', origin: base, ...headers },
    body: typeof data === 'string' ? data : JSON.stringify(data)
  });
}

test('страницы, обязательные разделы, файлы и ответ на неизвестный адрес', async t => {
  const base = await start(t);
  const routes = {
    '/': 'Курьерская доставка', '/about': 'О компании', '/services': 'Услуги',
    '/advantages': 'Преимущества', '/process': 'Как мы работаем', '/contacts': 'Контакты',
    '/privacy': 'Политика конфиденциальности', '/consent': 'Согласие на обработку персональных данных'
  };
  await Promise.all(Object.entries(routes).map(async ([path, title]) => {
    const response = await fetch(base + path);
    assert.equal(response.status, 200, path);
    assert.ok((await response.text()).includes(title), path);
  }));
  const home = await (await fetch(base)).text();
  assert.match(home, /id="lead-form"/);
  assert.match(home, /name="consent"[^>]+required/);
  assert.match(home, /href="\/services\/documents"/);
  const assets = ['site.css', 'site.js', 'brand.webp', 'brand-light.webp', 'brand-icon.png', 'hero-1440.webp', 'hero-1920.webp', 'hero-mobile.webp', 'about-photo.webp', 'about-photo-card.webp', 'manrope-cyrillic.woff2', 'manrope-latin.woff2'];
  await Promise.all(assets.map(async file => {
    const response = await fetch(`${base}/${file}`, { method: 'HEAD' });
    assert.equal(response.status, 200, file);
    assert.ok(Number(response.headers.get('content-length')) > 0, file);
  }));
  assert.equal((await fetch(base + '/unknown')).status, 404);
});

test('главная и каталог ведут на три полноценных страницы с формой выбранной услуги', async t => {
  const deliveries = [];
  const base = await start(t, { sendLead: async lead => deliveries.push(lead) });
  assert.deepEqual(services.map(service => service.id), ['documents', 'express', 'business']);
  for (const path of ['/', '/services']) {
    const content = await (await fetch(base + path)).text();
    assert.equal((content.match(/class="catalog-card"/g) || []).length, 3);
    for (const { id } of services) {
      const href = servicePath(id);
      assert.ok(content.includes(`href="${href}"`));
      assert.ok(content.includes(`href="${href}#request"`));
      assert.ok(content.includes(`src="/${id}-photo-card.webp"`));
    }
  }
  for (const { id, title, heading, casesHeading, termsTitle, faq } of services) {
    const response = await fetch(base + servicePath(id));
    assert.equal(response.status, 200);
    const content = await response.text();
    for (const text of [`<h1>${title}</h1>`, heading, casesHeading, termsTitle, faq[0][0], 'Что указать в заявке', 'Другие услуги', '<ol class="detail-steps">']) {
      assert.ok(content.includes(text), `${id}: ${text}`);
    }
    assert.ok(content.includes(`<option value="${id}" selected>`));
    assert.ok(content.includes('href="/services" aria-current="location"'));
    assert.ok(content.includes(`src="/${id}-photo.webp"`));
    for (const asset of [`/${id}-photo.webp`, `/${id}-photo-card.webp`]) {
      assert.equal((await fetch(base + asset, { method: 'HEAD' })).headers.get('content-type'), 'image/webp');
    }
    assert.equal((await post(base, { ...form, service: id })).status, 200);
    assert.equal(deliveries.at(-1).service, title);
  }
  assert.equal((await fetch(base + '/services/parcels', { redirect: 'manual' })).status, 301);
  assert.equal((await fetch(base + '/services/unknown')).status, 404);
});

test('география — вся Россия, удалённая услуга недоступна, город без предзаполнения', async t => {
  const base = await start(t);
  for (const path of ['/', '/services', '/about', '/contacts', '/process', '/advantages', '/privacy', '/consent', ...services.map(s => servicePath(s.id))]) {
    const html = await (await fetch(base + path)).text();
    assert.doesNotMatch(html, /Доставка посылок и грузов|services\/parcels|value="parcels"|САНКТ-ПЕТЕРБУРГ|в Санкт-Петербурге|из Санкт-Петербурга/u, path);
    if (html.includes('name="city"')) {
      assert.match(html, /name="city"[^>]*placeholder="Укажите город"/);
      assert.doesNotMatch(html.match(/<input name="city"[^>]*>/)[0], /\svalue=/);
    }
    assert.match(html, /по всей России/);
  }
  const removed = await fetch(base + '/services/parcels/', { redirect: 'manual' });
  assert.equal(removed.status, 301);
  assert.equal(removed.headers.get('location'), '/services');
  assert.equal((await post(base, { ...form, service: 'parcels' })).status, 422);
});

test('главная корректно описывает небольшие посылки без отдельной услуги', async t => {
  const base = await start(t);
  const html = await (await fetch(base)).text();
  assert.match(html, /Передать документы или небольшие посылки без поездки через город\./);
  assert.match(html, /Работаем с документами, срочными передачами и небольшими посылками/);
  assert.doesNotMatch(html, /Доставка посылок и грузов/);
});

test('публичные контакты подставляются, секреты в HTML не попадают, услуга выбрана из ссылки', async t => {
  const base = await start(t, { env: {
    PUBLIC_PHONE: '8 (000) 123-45-67', PUBLIC_EMAIL: 'office@example.test', PUBLIC_TELEGRAM_URL: 'https://t.me/test_company',
    TELEGRAM_BOT_TOKEN: sampleToken, TELEGRAM_CHAT_ID: '-123456789',
    TELEGRAM_PROXY_URL: 'socks5h://sample-user:sample-proxy-secret@proxy.example.test:1080'
  } });
  const home = await (await fetch(base + '/?service=business')).text();
  assert.match(home, /href="tel:\+70001234567"/);
  assert.match(home, /href="mailto:office@example\.test"/);
  assert.match(home, /href="https:\/\/t\.me\/test_company"/);
  assert.match(home, /<option value="business" selected>/);
  assert.ok(!home.includes(sampleToken));
  assert.ok(!home.includes('-123456789'));
  assert.ok(!home.includes('sample-proxy-secret'));
  assert.equal((await fetch(base + '/.env')).status, 404);

  const blankBase = await start(t, { leadsReady: false });
  const contacts = await (await fetch(blankBase + '/contacts')).text();
  assert.doesNotMatch(contacts, /href="tel:|href="https:\/\/t\.me/);
  assert.equal(readConfig({ TELEGRAM_BOT_TOKEN: sampleToken, TELEGRAM_CHAT_ID: '123456789' }).leadsReady, false);
  assert.equal(readConfig({ LEADS_ENABLED: 'true', TELEGRAM_BOT_TOKEN: sampleToken }).leadsReady, false);
});

test('у каталога и документов работают оглавления, у контактов — собственная форма', async t => {
  const base = await start(t);
  for (const [path, anchors] of [
    ['/services', services.map(s => s.id)],
    ['/services/documents', ['overview', 'scenarios', 'delivery-steps', 'terms', 'questions', 'request']],
    ['/process', ['delivery-steps']], ['/contacts', ['request']],
    ['/privacy', ['operator', 'data', 'storage', 'rights']], ['/consent', ['data', 'actions', 'withdrawal']]
  ]) {
    const markup = await (await fetch(base + path)).text();
    for (const anchor of anchors) {
      assert.ok(markup.includes(`href="#${anchor}"`), `${path}: link to ${anchor}`);
      assert.ok(markup.includes(`id="${anchor}"`), `${path}: target ${anchor}`);
    }
    if (path === '/contacts') assert.ok(markup.includes('id="lead-form"'));
  }
  const svg = await fetch(base + '/route-grid.svg');
  assert.equal(svg.status, 200);
  assert.equal(svg.headers.get('content-type'), 'image/svg+xml');
});

test('валидная форма передаёт контакт, услугу, комментарий и возвращает точный текст успеха', async t => {
  const calls = [];
  const base = await start(t, { sendLead: async (lead, id) => calls.push({ lead, id }) });
  const response = await post(base, form);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, ...success });
  assert.equal(calls.length, 1);
  assert.match(calls[0].id, /^[\da-f-]{36}$/);
  assert.deepEqual(calls[0].lead, { name: form.name, phone: form.phone, city: form.city, service: 'Доставка документов', comment: form.comment });
});

test('валидация, обязательное согласие, пустое поле-ловушка и формат запроса', async t => {
  let calls = 0;
  const base = await start(t, { sendLead: async () => { ++calls; } });
  for (const [field, input] of [['phone', '111'], ['name', '  '], ['city', '123'], ['service', 'other'], ['comment', 'а'.repeat(801)], ['consent', false]]) {
    const response = await post(base, { ...form, [field]: input });
    assert.equal(response.status, 422, field);
    assert.equal((await response.json()).field, field);
  }
  assert.equal((await post(base, { ...form, website: 'filled' })).status, 422);
  assert.equal((await post(base, '[')).status, 400);
  assert.equal((await post(base, { comment: 'а'.repeat(5000) })).status, 413);
  assert.equal((await post(base, form, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await post(base, form, { origin: 'https://other.example.test' })).status, 403);
  assert.equal((await fetch(base + '/api/lead')).status, 405);
  assert.equal(calls, 0);
});

test('без подключения или при отказе Telegram успех не подтверждается', async t => {
  const unavailable = await start(t, { leadsReady: false });
  const failed = await start(t, { sendLead: async () => { throw new Error(sampleToken); } });
  for (const [base, code] of [[unavailable, 503], [failed, 502]]) {
    const response = await post(base, form);
    const result = await response.json();
    assert.equal(response.status, code);
    assert.equal(result.ok, false);
    assert.ok(!result.message.includes(sampleToken));
  }
});

test('ограничение частоты и повторного одновременного запроса', async t => {
  let done, entered;
  const blocked = new Promise(resolve => { done = resolve; });
  const ready = new Promise(resolve => { entered = resolve; });
  const base = await start(t, { sendLead: async () => { entered(); await blocked; } });
  const first = post(base, form);
  await ready;
  try { assert.equal((await post(base, form)).status, 429); }
  finally { done(); }
  assert.equal((await first).status, 200);
  for (let i = 0; i < 3; i++) assert.equal((await post(base, form)).status, 200);
  assert.equal((await post(base, form)).status, 429);
});

test('адаптер Telegram: записывает в заданный чат и требует подтверждённый message_id', async () => {
  const config = { botToken: sampleToken, chatId: '-100123456789', telegramProxyUrl: 'socks5h://127.0.0.1:1080' };
  const lead = { ...form, service: 'Доставка документов' };
  let payload;
  const sender = createTelegramSender(config, async (url, init) => {
    assert.equal(new URL(url).hostname, 'api.telegram.org');
    assert.ok(url.endsWith('/sendMessage'));
    assert.equal(init.agent.shouldLookup, false);
    assert.ok(init.signal instanceof AbortSignal);
    payload = JSON.parse(init.body);
    return { ok: true, result: { message_id: 42 } };
  });
  await sender(lead, 'test-id');
  assert.equal(payload.chat_id, config.chatId);
  for (const value of [lead.name, lead.phone, lead.city, lead.service, lead.comment, 'test-id']) assert.ok(payload.text.includes(value));
  assert.equal(payload.link_preview_options.is_disabled, true);
  assert.ok(!Object.hasOwn(payload, 'parse_mode'));
  const rejected = createTelegramSender(config, async () => ({ ok: false }));
  await assert.rejects(rejected(lead, 'test-id'), { message: 'Telegram не подтвердил получение заявки.' });
});
