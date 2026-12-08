import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { isIP } from 'node:net';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { canonicalIp, readConfig } from './src/config.mjs';
import { success, nav } from './src/content.mjs';
import { services, servicePath } from './src/services.mjs';
import { createTelegramSender, validateLead } from './src/leads.mjs';
import { render } from './src/views.mjs';

const types = { css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', woff2: 'font/woff2', svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', txt: 'text/plain; charset=utf-8' };
const media = services.flatMap(({ id }) => [`${id}-photo.webp`, `${id}-photo-card.webp`]);
const files = new Map(['site.css', 'site.js', 'route-grid.svg', 'brand.webp', 'brand-light.webp', 'brand-icon.png', 'hero-1440.webp', 'hero-1920.webp', 'hero-mobile.webp', 'about-photo.webp', 'about-photo-card.webp', 'manrope-latin.woff2', 'manrope-cyrillic.woff2', 'manrope-OFL.txt', ...media].map(name => [`/${name}`, {
  type: types[name.split('.').at(-1)], bytes: readFileSync(new URL(`./public/${name}`, import.meta.url))
}]));
const pages = new Set([...nav.map(([url]) => url), ...services.map(({ id }) => servicePath(id)), '/privacy', '/consent']);
const redirects = new Map([['/services/parcels', '/services']]);
const limitBytes = 8192;
const jsonError = message => ({ ok: false, message });

function send(res, req, status, type, content, headers = {}) {
  const bytes = Buffer.isBuffer(content) ? content : Buffer.from(content);
  res.writeHead(status, {
    'Content-Type': type, 'Content-Length': bytes.length,
    'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy': "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'", ...headers
  });
  res.end(req.method === 'HEAD' ? undefined : bytes);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let received = 0;
    req.on('data', chunk => {
      received += chunk.length;
      if (received > limitBytes) { chunks.length = 0; reject(413); return; }
      chunks.push(chunk);
    });
    req.on('error', () => reject(400));
    req.on('end', () => {
      if (received > limitBytes) return;
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(400); }
    });
  });
}

export function createApp({ config = readConfig(), sendLead = createTelegramSender(config), onDeliveryError = () => console.error('Не удалось подтвердить отправку заявки в Telegram.') } = {}) {
  const limits = new Map();
  const busy = new Set();
  const cleanup = setInterval(() => {
    for (const [key, value] of limits) if (Date.now() >= value.until) limits.delete(key);
  }, 60_000).unref();

  const server = createServer({ requestTimeout: 15_000, headersTimeout: 10_000, connectionsCheckingInterval: 2000 }, async (req, res) => {
    const json = (status, data, headers) => send(res, req, status, 'application/json; charset=utf-8', JSON.stringify(data), headers);
    const text = (status, data, headers) => send(res, req, status, 'text/plain; charset=utf-8', data, headers);
    let url;
    try { url = new URL(req.url, 'http://local'); }
    catch { return text(400, 'Некорректный адрес.'); }

    if (url.pathname === '/api/lead') {
      if (req.method !== 'POST') return json(405, jsonError('Разрешён только POST.'), { Allow: 'POST' });
      const origin = config.siteOrigin || `${req.socket.encrypted ? 'https' : 'http'}://${req.headers.host}`;
      if ((req.headers.origin && req.headers.origin !== origin) || req.headers['sec-fetch-site'] === 'cross-site') {
        return json(403, jsonError('Откройте форму на сайте и попробуйте снова.'));
      }
      if (req.headers['content-type']?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
        return json(415, jsonError('Используйте форму на сайте для отправки заявки.'));
      }
      if (!config.leadsReady) return json(503, jsonError('Приём заявок через сайт пока не подключён.'));

      const close = { Connection: 'close' };
      if (Number(req.headers['content-length']) > limitBytes) return json(413, jsonError('Заявка слишком длинная.'), close);
      let data;
      try { data = await readJson(req); }
      catch (status) { if (!res.destroyed) json(status, jsonError(status === 413 ? 'Заявка слишком длинная.' : 'Проверьте данные формы и попробуйте ещё раз.'), close); return; }
      const result = validateLead(data);
      if (!result.lead) return json(422, { ...jsonError(result.message), field: result.field });

      const remote = canonicalIp(req.socket.remoteAddress);
      const forwarded = canonicalIp(req.headers['x-real-ip']);
      const ip = remote === config.proxyIp && isIP(forwarded) ? forwarded : remote;
      if (busy.has(ip) || busy.size >= 20) return json(429, jsonError('Слишком много запросов. Попробуйте немного позже.'), { 'Retry-After': '10' });
      const now = Date.now();
      const entry = limits.get(ip);
      if (entry && now < entry.until && entry.count >= 4) {
        return json(429, jsonError('Слишком много заявок. Попробуйте немного позже.'), { 'Retry-After': String(Math.ceil((entry.until - now) / 1000)) });
      }
      if (!entry && limits.size >= 10_000) return json(429, jsonError('Слишком много запросов. Попробуйте позже.'), { 'Retry-After': '60' });
      if (!entry || entry.until <= now) limits.set(ip, { until: now + 600_000, count: 1 });
      else entry.count += 1;
      busy.add(ip);
      try {
        await sendLead(result.lead, randomUUID());
        return json(200, { ok: true, ...success });
      } catch {
        onDeliveryError();
        return json(502, jsonError('Не удалось подтвердить отправку заявки. Попробуйте позже или свяжитесь с нами другим способом.'));
      } finally { busy.delete(ip); }
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') return text(405, 'Метод не поддерживается.', { Allow: 'GET, HEAD' });
    const file = files.get(url.pathname);
    if (file) return send(res, req, 200, file.type, file.bytes, { 'Cache-Control': 'public, max-age=3600' });
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const redirect = redirects.get(path);
    if (redirect) return send(res, req, 301, 'text/plain; charset=utf-8', `Перенаправление: ${redirect}`, { Location: redirect });
    return send(res, req, pages.has(path) ? 200 : 404, 'text/html; charset=utf-8', render(path, config, url.searchParams.get('service')));
  });
  server.once('close', () => clearInterval(cleanup));
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = readConfig();
  createApp({ config }).listen(config.port, config.host, () => console.log(`Курьерские решения: http://${config.host}:${config.port}`));
}
