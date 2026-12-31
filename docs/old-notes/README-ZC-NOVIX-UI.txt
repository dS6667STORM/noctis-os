ZC — Novix-inspired UI build

This build keeps ZC's existing proxy/browser and app handlers. The supplied Novix ZIP's root index.html is a welcome/terms gate, not a complete running app shell, so its dark smoked-glass design language and wallpaper were adapted to ZC's existing markup instead of replacing ZC with that gate.

Navigation: the old dock is hidden; use the ZC / Apps button in the top bar to open the app launcher.

Deploy: extract the ZIP and upload the extracted contents to Cloudflare Pages. index.html must be at the upload root.

Compatibility: legacy internal identifiers and storage keys are retained where needed by existing app code; visible standalone ZC branding has been changed to ZC.
