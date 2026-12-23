# Chromium on a virtual screen: the icon, the side panel and the menu are pressed by a real mouse and keyboard.
# A scenario that hangs is stopped after three minutes.
FROM node:22.23.2-alpine3.24
RUN apk add --no-cache chromium xvfb xdotool openbox imagemagick postgresql-client font-noto font-noto-arabic font-noto-thai font-noto-khmer font-noto-lao font-noto-myanmar font-noto-devanagari font-noto-hebrew font-noto-cjk
WORKDIR /e2e
RUN npm init -y > /dev/null && npm pkg set type=module && PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm i playwright-core@1.66.1
ENV DISPLAY=:99
ENTRYPOINT ["sh", "-c", "Xvfb :99 -screen 0 1400x900x24 >/dev/null 2>&1 & sleep 1; openbox >/dev/null 2>&1 & exec timeout 180 node /e2e/$0 $1"]
