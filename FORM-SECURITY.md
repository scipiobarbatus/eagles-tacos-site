# Form protection

Cloudflare Turnstile protects the first-party form endpoints listed in `src/form-security-entry.js`. The original form payload, receipt IDs, destinations, and delivery handlers are preserved. The verification token is sent only in the `X-Turnstile-Token` header; it is never added to the form fields. The original request is passed unchanged after verification.

`TURNSTILE_SITE_KEY` is public configuration. `TURNSTILE_SECRET_KEY` is a Cloudflare Worker secret and must never be committed. Third-party embedded forms and authenticated management pages are excluded.

Validation uses builds, source/config inspection, GET/HEAD requests, and UI checks. Do not submit forms or send test messages from automation.
