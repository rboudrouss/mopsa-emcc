# End-to-end tests

The page in Chromium, Firefox and WebKit, with [Playwright](https://playwright.dev/):
loading and analyzing the default example, a parse error, every configuration of
every example of the Examples panel (the alarms its button announces), an
example opened apart from the files then kept, a link with its settings, and the
interactive engine. In CI they run after each successful build of a push to
`main`, on that commit and with the backends of that build, or on demand
(`.github/workflows/browsers.yml`).

```sh
pnpm --dir ../frontend build     # with the backends in frontend/public
npm ci
npx playwright install chromium firefox webkit
npx playwright test              # serves ../frontend/dist with vite preview
MOPSA_URL=https://mopsa.rboud.com/ npx playwright test app.spec.ts
```

Playwright's WebKit runs on Ubuntu and Debian. Elsewhere it lacks libraries
(`libicu74`, `libxml2.so.2`, `libflite1`, `libbacktrace0`), which can be taken
from Ubuntu 24.04's packages and copied to `minibrowser-wpe/sys/lib` of the
browser.

Served by `vite preview` over http://localhost, WebKit refuses some loads of
`mopsa_worker.js` for Cross-Origin-Embedder-Policy, which the site over https
does not; the tests pass anyway.
