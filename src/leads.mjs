import { request } from 'node:https';
import { SocksProxyAgent } from 'socks-proxy-agent';
import { services } from './content.mjs';

const serviceNames = new Map(services.map(service => [service.id, service.title]));
const invalid = (field, message) => ({ field, message });

const cleanLine = value => typeof value === 'string' ? value.replace(/[\s\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]+/gu, ' ').trim() : '';

export function validateLead(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) || (Object.hasOwn(data, 'website') && data.website !== '')) {
    return invalid('', 'Проверьте данные формы и попробуйте ещё раз.');
  }
  const name = cleanLine(data.name);
  if (name.length < 2 || name.length > 80 || !/\p{L}/u.test(name)) return invalid('name', 'Укажите имя длиной от 2 до 80 символов.');
  const phone = typeof data.phone === 'string' ? data.phone.trim() : '';
  const digits = phone.replace(/\D/g, '');
  if (!/^\+?[\d ().-]{9,25}$/.test(phone) || digits.length < 10 || digits.length > 15) return invalid('phone', 'Укажите телефон с кодом: от 10 до 15 цифр.');
  const city = cleanLine(data.city);
  if (city.length < 2 || city.length > 80 || !/\p{L}/u.test(city)) return invalid('city', 'Укажите город длиной от 2 до 80 символов.');

  const serviceId = data.service ?? '';
  if (serviceId !== '' && !serviceNames.has(serviceId)) return invalid('service', 'Выберите услугу из списка или оставьте поле пустым.');
  const comment = data.comment ?? '';
  if (typeof comment !== 'string' || comment.length > 800) return invalid('comment', 'Комментарий должен быть не длиннее 800 символов.');
  if (data.consent !== true && data.consent !== 'true') return invalid('consent', 'Для отправки отметьте согласие на обработку данных.');

  return { lead: {
    name, phone, city, service: serviceNames.get(serviceId) || '',
    comment: comment.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu, '').trim()
  } };
}

const telegramTimeout = 7000;
const maxTelegramResponse = 64 * 1024;

async function postTelegram(url, { agent, body, signal }) {
  const response = await new Promise((resolve, reject) => {
    const req = request(url, {
      method: 'POST', agent, signal, rejectUnauthorized: true,
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }
    }, resolve);
    req.once('error', reject);
    req.end(body);
  });
  // node:https не следует редиректам; отклоняем любой статус вне 2xx.
  if (response.statusCode < 200 || response.statusCode >= 300) {
    response.destroy();
    return null;
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of response) {
    bytes += chunk.length;
    if (bytes > maxTelegramResponse) throw new Error();
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export function createTelegramSender({ botToken, chatId, telegramProxyUrl }, post = postTelegram) {
  const proxy = telegramProxyUrl && new URL(telegramProxyUrl);
  const agent = proxy?.protocol === 'socks5h:' ? new SocksProxyAgent(proxy, { timeout: telegramTimeout, keepAlive: false }) : null;
  // URL.hostname включает скобки у литерала IPv6; net.connect ожидает адрес без них.
  if (agent?.proxy.host.startsWith('[')) agent.proxy.host = agent.proxy.host.slice(1, -1);
  return async function sendLead(lead, id) {
    const text = [
      'Новая заявка · Курьерские решения', `Номер: ${id}`, '',
      `Имя: ${lead.name}`, `Телефон: ${lead.phone}`, `Город: ${lead.city}`,
      `Услуга: ${lead.service || 'не указана'}`, 'Согласие на обработку: получено',
      '', `Комментарий:\n${lead.comment || 'нет'}`
    ].join('\n');
    try {
      if (!agent) throw new Error(); // Не переходить на прямое подключение.
      const result = await post(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        agent,
        body: JSON.stringify({ chat_id: chatId, text, link_preview_options: { is_disabled: true } }),
        signal: AbortSignal.timeout(telegramTimeout)
      });
      if (result?.ok !== true || !Number.isInteger(result?.result?.message_id)) throw new Error();
    } catch {
      // Сторонняя ошибка может содержать токен, URL запроса или текст заявки.
      throw new Error('Telegram не подтвердил получение заявки.');
    }
  };
}
