# Деплой «Курьерских решений» на Linux VPS

Команды рассчитаны на **Ubuntu 24.04 LTS или Debian 12/13** с `systemd`. Все команды на VPS выполняются **от root**, без `sudo`. Само приложение systemd запускает от отдельного пользователя `couriercho`: ему не нужны права root, и оно слушает только `127.0.0.1:3000`.

`example.com` — зарезервированный домен для примеров. Пока своего домена нет, можно поставить приложение и проверить его через SSH-туннель (шаг 4). Для публикации и выпуска сертификата замените `example.com` своим доменом.

## 1. Войти на VPS

Выполните на компьютере, заменив `VPS_IP` на IP сервера. Для нестандартного порта добавьте `-p ПОРТ`. Если провайдер не разрешает вход по SSH как root, используйте его консоль или войдите обычным пользователем и получите root-сессию через `sudo -i`. Не включайте парольный SSH-доступ root специально для деплоя.

```bash
ssh root@VPS_IP
```

## 2. На VPS: установить зависимости и получить проект из GitHub

```bash
whoami  # Должно вывести root.
apt-get update
apt-get install -y ca-certificates curl xz-utils git openssh-client nano nginx certbot python3-certbot-nginx

# Установка Node.js из официальной сборки с проверкой SHA-256.
(
  set -euo pipefail
  NODE_DIST=https://nodejs.org/dist/latest-v24.x
  case "$(uname -m)" in
    x86_64) NODE_ARCH=x64 ;;
    aarch64|arm64) NODE_ARCH=arm64 ;;
    *) echo 'Ожидается VPS x86_64 или arm64' >&2; exit 1 ;;
  esac
  cd "$(mktemp -d)"
  curl -fsSLO "$NODE_DIST/SHASUMS256.txt"
  NODE_TAR=$(awk -v suffix="-linux-$NODE_ARCH.tar.xz" 'index($2, suffix) { print $2; exit }' SHASUMS256.txt)
  test -n "$NODE_TAR"
  curl -fsSLO "$NODE_DIST/$NODE_TAR"
  awk -v file="$NODE_TAR" '$2 == file' SHASUMS256.txt | sha256sum --check
  install -d -m 0755 /opt/couriercho-node
  tar -xJf "$NODE_TAR" -C /opt/couriercho-node --strip-components=1 --no-same-owner
  /opt/couriercho-node/bin/node --version
)

# Отдельный системный пользователь только для запуска сайта.
if ! id couriercho >/dev/null 2>&1; then
  useradd --system --user-group --no-create-home --shell /usr/sbin/nologin couriercho
fi
install -d -m 0755 /srv/couriercho /srv/couriercho/releases
```

Если репозиторий публичный, клонируйте его по HTTPS **один раз**:

```bash
git clone --branch main --single-branch https://github.com/Bell1488/couriercho.git /srv/couriercho/repo
```

Если репозиторий приватный, вместо команды выше используйте отдельный SSH-ключ для чтения. Создайте ключ на VPS:

```bash
install -d -m 0700 /root/.ssh
ssh-keygen -t ed25519 -f /root/.ssh/couriercho-github -C couriercho-vps-readonly
cat /root/.ssh/couriercho-github.pub
```

Добавьте **публичный** ключ в GitHub: **Settings → Deploy keys → Add deploy key**, не включайте **Allow write access**. При первом подключении сверьте отпечаток хоста с [официальным списком GitHub](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints). Если задали пароль для ключа, Git будет запрашивать его при подключении, если ключ не загружен в `ssh-agent`.

```bash
GIT_SSH_COMMAND='ssh -i /root/.ssh/couriercho-github -o IdentitiesOnly=yes' \
  git clone --branch main --single-branch git@github.com:Bell1488/couriercho.git /srv/couriercho/repo
git -C /srv/couriercho/repo config core.sshCommand 'ssh -i /root/.ssh/couriercho-github -o IdentitiesOnly=yes'
```

### Выкладка релиза

Выполните этот блок при первом деплое и после каждого нового пуша в `main`. Он забирает свежий коммит, разворачивает его в отдельном каталоге и переключает `current` только после успешных тестов. Перед выкладкой убедитесь, что коммит `main` доверенный: установка и тесты выполняются из root-сессии.

```bash
(
  set -euo pipefail
  export PATH="/opt/couriercho-node/bin:$PATH"
  umask 022
  REPO=/srv/couriercho/repo
  git -C "$REPO" fetch --prune origin
  COMMIT=$(git -C "$REPO" rev-parse --verify origin/main)
  RELEASE=$(mktemp -d "/srv/couriercho/releases/release-${COMMIT:0:12}-XXXXXXXX")
  git -C "$REPO" archive "$COMMIT" | tar -xf - -C "$RELEASE"
  cd "$RELEASE"
  npm ci --omit=dev --ignore-scripts
  npm test
  chmod 0755 "$RELEASE"
  TIP=$(mktemp -d /srv/couriercho/.switch-XXXXXXXX)
  ln -s "$RELEASE" "$TIP/current"
  mv -Tf "$TIP/current" /srv/couriercho/current
  rmdir "$TIP"
  echo "Выбран релиз: $RELEASE ($COMMIT)"
)
```

## 3. На VPS: настроить приложение и автозапуск

Создайте файл с настройками **один раз**. При обновлении релиза он не перезаписывается.

```bash
install -d -m 0750 -o root -g couriercho /etc/couriercho
if ! test -e /etc/couriercho/site.env; then
  install -m 0640 -o root -g couriercho /srv/couriercho/current/.env.example /etc/couriercho/site.env
fi
nano /etc/couriercho/site.env
```

Пока сайт только проверяется через туннель, оставьте `SITE_ORIGIN=` и `LEADS_ENABLED=false`. Для публичного HTTPS заполните `SITE_ORIGIN` реальным доменом (см. шаг 5). Публичные контакты можно задать уже сейчас в `PUBLIC_PHONE`, `PUBLIC_EMAIL`, `PUBLIC_TELEGRAM_URL`.

```bash
tee /etc/systemd/system/couriercho.service >/dev/null <<'EOF'
[Unit]
Description=Courier Solutions website
Wants=network-online.target
After=network-online.target

[Service]
Type=simple
User=couriercho
Group=couriercho
WorkingDirectory=/srv/couriercho/current
Environment=NODE_ENV=production
ExecStart=/opt/couriercho-node/bin/node --env-file=/etc/couriercho/site.env server.mjs
Restart=on-failure
RestartSec=3
UMask=0027
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now couriercho
systemctl status couriercho --no-pager
curl -fsSI http://127.0.0.1:3000/
```

## 4. Без домена: открыть предпросмотр

На компьютере откройте **отдельное окно PowerShell** и держите туннель запущенным. Порт `3000` не надо открывать в интернете.

```powershell
ssh -N -o ExitOnForwardFailure=yes -L 8080:127.0.0.1:3000 root@VPS_IP
```

Откройте <http://127.0.0.1:8080/>. Сайт будет доступен только через SSH.

## 5. С реальным доменом: подключить Nginx и HTTPS

У регистратора создайте запись **A** для домена на публичный IPv4 VPS. Запись **AAAA** добавляйте только при рабочем IPv6; если у домена есть старая AAAA, которая ведёт не на этот VPS, исправьте или удалите её. Разрешите входящие TCP `80` и `443` в панели VPS и в системном фаерволе, если он включён. Не закрывайте существующий SSH-порт.

На VPS задайте реальный домен вместо `example.com`:

```bash
DOMAIN=example.com
getent ahosts "$DOMAIN"
```

Убедитесь, что адрес совпадает с VPS, затем продолжайте в той же SSH-сессии:

```bash
tee /etc/nginx/sites-available/couriercho >/dev/null <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name ${DOMAIN};

    client_max_body_size 16k;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 20s;
    }
}
EOF

ln -sfn /etc/nginx/sites-available/couriercho /etc/nginx/sites-enabled/couriercho
nginx -t && systemctl enable --now nginx && systemctl reload nginx
curl -fsSI "http://$DOMAIN/"
```

Если дистрибутив или VPS отключает IPv6 на уровне ОС и `nginx -t` ругается на `[::]:80`, уберите эту строку. Если перед Nginx есть CDN или внешний прокси, схема с `X-Real-IP` ниже сама по себе не восстанавливает IP посетителя — сначала настройте доверенные адреса этого прокси в Nginx.

```bash
certbot --nginx -d "$DOMAIN" --redirect
systemctl enable --now certbot.timer
certbot renew --dry-run
nano /etc/couriercho/site.env
```

В `site.env` укажите действительный HTTPS-адрес. Остальные строки сохраните:

```dotenv
HOST=127.0.0.1
PORT=3000
SITE_ORIGIN=https://example.com
TRUSTED_PROXY_IP=127.0.0.1
LEADS_ENABLED=false
```

```bash
systemctl restart couriercho
curl -fsSI "https://$DOMAIN/"
curl -fsSI "https://$DOMAIN/services"
```

Инструкция выпускает сертификат только для указанного имени. Если нужен ещё и `www`, настройте для него DNS и добавьте это имя в конфигурацию Nginx и сертификат. У `SITE_ORIGIN` должен остаться один основной адрес; второе имя перенаправляйте на него.

## 6. Включить заявки через SOCKS5H

Откройте `nano /etc/couriercho/site.env`. Задайте рабочие значения на сервере, не в терминальной команде и не в переписке:

```dotenv
TELEGRAM_PROXY_URL=socks5h://user:password@proxy.example.net:1080
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
LEADS_ENABLED=false
```

Если у прокси нет авторизации, формат — `socks5h://host:port`. Спецсимволы в логине и пароле кодируйте в URL: `@` → `%40`, `#` → `%23`. Прокси должен быть доступен с VPS и разрешать HTTPS к `api.telegram.org:443`. `127.0.0.1` означает, что SOCKS5-сервер запущен на этом же VPS; данная инструкция его не устанавливает.

После согласования обработки персональных данных выставьте `LEADS_ENABLED=true`. Приложение не сохраняет заявки локально, поэтому SOCKS5H **не заменяет** первичную запись в РФ, если она требуется. Перезапустите сервис, отправьте заявку с вымышленными данными через сайт и подтвердите получение в закрытом чате Telegram.

```bash
systemctl restart couriercho
journalctl -u couriercho -n 50 --no-pager
```

## Обновление и диагностика

- Для обновления после `git push` выполните **«Выкладка релиза»** из шага 2, затем `systemctl restart couriercho` и `curl -fsSI http://127.0.0.1:3000/`. Настройки, DNS и сертификат сохраняются.
- Логи приложения: `journalctl -u couriercho -f`. Логи ошибок Nginx: `tail -n 50 /var/log/nginx/error.log`.
- Текущий релиз: `readlink -f /srv/couriercho/current`. Для отката выберите предыдущий каталог из `ls -lt /srv/couriercho/releases`, затем переключите ссылку и перезапустите сервис:

```bash
(
  set -euo pipefail
  PREVIOUS=/srv/couriercho/releases/release-ЗАМЕНИТЕ
  test -x "$PREVIOUS" && test -f "$PREVIOUS/server.mjs" && test -d "$PREVIOUS/node_modules"
  TIP=$(mktemp -d /srv/couriercho/.switch-XXXXXXXX)
  ln -s "$PREVIOUS" "$TIP/current"
  mv -Tf "$TIP/current" /srv/couriercho/current
  rmdir "$TIP"
  systemctl restart couriercho
)
```
