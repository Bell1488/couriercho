import { isIP } from 'node:net';

export const canonicalIp = address => String(address || '').replace(/^::ffff:/i, '');
export const dialNumber = phone => {
  const normalized = phone.replace(/[^\d+]/g, '');
  if (/^8\d{10}$/.test(normalized)) return `+7${normalized.slice(1)}`;
  if (/^7\d{10}$/.test(normalized)) return `+${normalized}`;
  return normalized;
};

function readTelegramProxy(value) {
  if (!value) return '';
  try {
    const url = new URL(value);
    if (url.protocol !== 'socks5h:' || !url.hostname || !url.port || Number(url.port) === 0 ||
        !['', '/'].includes(url.pathname) || url.href.includes('?') || url.href.includes('#')) throw new Error();
    const user = decodeURIComponent(url.username);
    const password = decodeURIComponent(url.password);
    if (Boolean(user) !== Boolean(password) || [user, password].some(part => Buffer.byteLength(part) > 255 || /[\x00-\x1f\x7f]/.test(part))) throw new Error();
    return url.href;
  } catch {
    // URL может содержать пароль — не выводим исходное значение в ошибке.
    throw new Error('TELEGRAM_PROXY_URL: укажите socks5h://host:port или socks5h://user:password@host:port.');
  }
}

export function readConfig(env = process.env) {
  const get = key => (env[key] || '').trim();
  const host = get('HOST') || '127.0.0.1';
  const port = Number(get('PORT') || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT: укажите целое число от 1 до 65535.');

  let siteOrigin = '';
  if (get('SITE_ORIGIN')) {
    try {
      const url = new URL(get('SITE_ORIGIN'));
      if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw new Error();
      siteOrigin = url.origin;
    } catch {
      throw new Error('SITE_ORIGIN: укажите origin сайта, например https://example.ru, без пути.');
    }
  }

  const proxyIp = canonicalIp(get('TRUSTED_PROXY_IP'));
  if (proxyIp && !isIP(proxyIp)) throw new Error('TRUSTED_PROXY_IP: ожидается IP-адрес обратного прокси.');

  const phone = get('PUBLIC_PHONE');
  if (phone && (!/^\+?[\d ().-]{10,24}$/.test(phone) || !/^\+?\d{10,15}$/.test(dialNumber(phone)))) throw new Error('PUBLIC_PHONE: укажите номер из 10–15 цифр с кодом.');
  const email = get('PUBLIC_EMAIL');
  if (email && !/^[a-z\d._+%-]+@[a-z\d-]+(?:\.[a-z\d-]+)+$/i.test(email)) throw new Error('PUBLIC_EMAIL: укажите e-mail в формате name@example.ru.');
  const telegram = get('PUBLIC_TELEGRAM_URL');
  if (telegram && !/^https:\/\/t\.me\/[a-z\d_]{5,32}\/?$/i.test(telegram)) throw new Error('PUBLIC_TELEGRAM_URL: укажите публичную ссылку https://t.me/username.');

  const botToken = get('TELEGRAM_BOT_TOKEN');
  const chatId = get('TELEGRAM_CHAT_ID');
  const telegramProxyUrl = readTelegramProxy(get('TELEGRAM_PROXY_URL'));
  if (botToken && !/^\d{5,16}:[a-z\d_-]{20,100}$/i.test(botToken)) throw new Error('TELEGRAM_BOT_TOKEN: проверьте формат токена.');
  if (chatId && !/^-?[1-9]\d{0,19}$/.test(chatId)) throw new Error('TELEGRAM_CHAT_ID: нужен числовой ID закрытого чата.');
  const leadsReady = get('LEADS_ENABLED').toLowerCase() === 'true' && Boolean(botToken && chatId && telegramProxyUrl);

  return { host, port, siteOrigin, proxyIp, phone, email, telegram, botToken, chatId, telegramProxyUrl, leadsReady };
}
