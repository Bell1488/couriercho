import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { test } from 'node:test';
import { readConfig } from '../src/config.mjs';
import { createTelegramSender } from '../src/leads.mjs';
import { createApp } from '../server.mjs';

const env = { LEADS_ENABLED: 'true', TELEGRAM_BOT_TOKEN: '123456:TEST_TOKEN_NOT_A_REAL_SECRET', TELEGRAM_CHAT_ID: '-100123456789' };
const lead = { name: 'Тест', phone: '+70001234567', city: 'Санкт-Петербург', consent: true };

test('приём требует SOCKS5H, пароль прокси не попадает в ошибку настройки', () => {
  assert.equal(readConfig(env).leadsReady, false);
  const url = 'socks5h://user:pass%40word@127.0.0.1:1080';
  const config = readConfig({ ...env, TELEGRAM_PROXY_URL: url });
  assert.equal(config.telegramProxyUrl, url);
  assert.equal(config.leadsReady, true);
  for (const bad of [
    'socks5://user:fake-secret@proxy.example.test:1080', 'http://proxy.example.test:1080',
    'socks5h://proxy.example.test', 'socks5h://proxy.example.test:0', 'socks5h://proxy.example.test:65536',
    'socks5h://proxy.example.test:1080/path', 'socks5h://proxy.example.test:1080#', 'socks5h://proxy.example.test:1080?',
    'socks5h://user@proxy.example.test:1080', 'socks5h://user:%bad@proxy.example.test:1080'
  ]) {
    assert.throws(() => readConfig({ ...env, TELEGRAM_PROXY_URL: bad }), error =>
      error.message.startsWith('TELEGRAM_PROXY_URL:') && !error.message.includes('fake-secret'), bad);
  }
});

test('без SOCKS5H адаптер не вызывает сетевой транспорт', async () => {
  let calls = 0;
  const send = createTelegramSender(readConfig(env), async () => { calls++; });
  await assert.rejects(send(lead, 'test-id'), { message: 'Telegram не подтвердил получение заявки.' });
  assert.equal(calls, 0);
});

test('локальный SOCKS5H получает домен и порт, а сбой возвращает 502 без утечки секретов', { timeout: 10_000 }, async t => {
  const steps = [];
  const proxy = createServer(socket => {
    socket.on('error', () => {});
    let input = Buffer.alloc(0);
    let step = 'greeting';
    socket.on('data', chunk => {
      input = Buffer.concat([input, chunk]);
      if (step === 'greeting' && input.length >= 2 && input.length >= 2 + input[1]) {
        steps.push([...input.subarray(0, 2 + input[1])]);
        input = input.subarray(2 + input[1]);
        step = 'auth';
        socket.write(Buffer.from([5, 2]));
      }
      if (step === 'auth' && input.length >= 3 + input[1]) {
        const userLength = input[1];
        const passLength = input[2 + userLength];
        if (input.length < 3 + userLength + passLength) return;
        steps.push([input[0], input.toString('utf8', 2, 2 + userLength), input.toString('utf8', 3 + userLength, 3 + userLength + passLength)]);
        input = input.subarray(3 + userLength + passLength);
        step = 'connect';
        socket.write(Buffer.from([1, 0]));
      }
      if (step === 'connect' && input.length >= 5) {
        const size = input[4];
        if (input.length < 7 + size) return;
        steps.push([...input.subarray(0, 4), input.toString('ascii', 5, 5 + size), input.readUInt16BE(5 + size)]);
        input = input.subarray(7 + size);
        step = 'tls';
        socket.write(Buffer.from([5, 0, 0, 1, 127, 0, 0, 1, 0, 0]));
      }
      if (step === 'tls' && input.length >= 6) {
        steps.push([...input.subarray(0, 2), input[5]]);
        step = 'done';
        socket.end(); // Не подменяем сертификат и не пересылаем ни байта в настоящий Telegram.
      }
    });
  });
  proxy.listen(0, '127.0.0.1');
  await once(proxy, 'listening');
  t.after(() => new Promise(resolve => proxy.close(resolve)));
  const config = readConfig({ ...env, TELEGRAM_PROXY_URL: `socks5h://user:pass%40word@127.0.0.1:${proxy.address().port}` });
  const app = createApp({ config, onDeliveryError() {} });
  app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  t.after(() => new Promise(resolve => app.close(resolve)));

  const base = `http://127.0.0.1:${app.address().port}`;
  const result = await fetch(`${base}/api/lead`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(lead) });
  assert.equal(result.status, 502);
  const body = await result.text();
  assert.match(body, /"ok":false/);
  assert.doesNotMatch(body, /pass%40word|pass@word|TEST_TOKEN/);
  assert.equal(steps.length, 4);
  assert.equal(steps[0][0], 5);
  assert.ok(steps[0].slice(2).includes(2));
  assert.deepEqual(steps[1], [1, 'user', 'pass@word']);
  assert.deepEqual(steps[2], [5, 1, 0, 3, 'api.telegram.org', 443]); // ATYP=3: домен разрешает прокси.
  assert.deepEqual(steps[3], [0x16, 0x03, 0x01]); // TLS ClientHello, а не HTTP в открытом виде.
});
