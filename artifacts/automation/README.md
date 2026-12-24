# Weitrade browser and database audit

The test server used the local production build. The browser runs used installed Chrome with mobile emulation at 390 px, tablet at 768 px and desktop at 1440 px. The two HTML reports contain 75 and 6 passing checks respectively.

- [Main browser report](html/index.html) covers public pages, redirects, filters, navigation, reduced motion, the WebGL or fallback path, unknown shops and horizontal scrolling.
- [Additional browser report](extra/html/index.html) covers theme, currency and language persistence, sign-in translations and unsafe return URLs.
- [Route inventory](routes.json) checks 71 page templates. The 56 protected requests test the signed-out boundary only. Dynamic parameters use a sample key, slug or ID. Missing product and shop pages are expected to return a 404 or streamed 404.
- [Rendered pages](render.json) checks eight mobile public pages for uncaught JavaScript errors, local failed responses, broken images, horizontal overflow and common error text.
- [Product and shop pages](details.json) records five products and one shop discovered through search. A separate local process intercepted six view and visit calls. The widths array reports horizontal overflow in pixels at 390, 768 and 1440.
- Unit tests passed 115 cases. Local PGlite passed 396 assertions. The Clerk development Seller B hybrid suite passed 397 assertions including the same 396 local checks. It revoked the temporary session.

## Limits

No full authenticated browser workflows or live staging RLS writes were run. The app needs an isolated writable test environment for customer ordering, messaging, seller submissions, uploads, admin MFA and moderation, role changes, subscription changes and fulfillment across accounts. Local database tests exercise business rules independently. The preference test checks selection persistence, not live exchange-rate accuracy. The results do not establish real payment processing, delivery, email or SMS delivery.

## Repeat the browser suite in PowerShell

Run npm run build and npm run start -- --hostname localhost -p 3478 first. In another terminal use the following commands.

```powershell
$env:PLAYWRIGHT_CHANNEL="chrome"
$env:PLAYWRIGHT_NO_SERVER="1"
$env:PLAYWRIGHT_BASE_URL="http://localhost:3478"
node node_modules/@playwright/test/cli.js test --workers=3
node scripts/check-local-routes.mjs
```

