ZC AI sign-in compatibility patch

Integrated into the ZC proxy browser iframe:
- Preserves the existing Scramjet / UV / Pepe proxy navigation path for AI app shortcuts.
- Adds Permissions Policy delegation for WebAuthn credential get/create requests, which can be needed by passkey-capable sign-in flows.
- Keeps existing sandbox permissions for scripts, same-origin behavior, forms, pop-ups, pop-up escape, downloads, modals, and user-activated top-level navigation.

Important limitations:
- This does not bypass CAPTCHA, MFA, identity checks, account restrictions, or provider security.
- Third-party cookie blocking, proxy-domain origin changes, unsupported passkey RP IDs, and provider anti-embedding rules can still prevent sign-in. Some providers require their own supported browser/app or a top-level provider login page.
- The AI shortcuts still enter through ZC's existing proxy engine; this patch does not replace the browser UI or proxy engines.
