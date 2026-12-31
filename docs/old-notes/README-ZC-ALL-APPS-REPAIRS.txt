ZC all-apps reliability pass

- Kept the original unified launcher and all existing shortcut categories.
- Added app-name / hostname filtering to the launcher and an empty-result message.
- Added accessible labels to app tiles; every tile continues to open through ZC's proxy engine selector.
- Hardened address normalization so non-web schemes are searched rather than navigated.
- Added navigation sequencing so a slow proxy-engine initialization cannot overwrite a more recent app selection.
- Improved iframe sandbox allowances for user-activated top-level navigation and popups used by login flows.
- Replaced blocking proxy-error alerts with a non-blocking status message and console diagnostics.
- Ran JavaScript syntax checks on the app and proxy bootstrap scripts and verified local index.html assets.

Limitations: ZC cannot repair a third-party site's own outage, account/login policy, anti-embedding rules,
regional restrictions, or unsupported browser APIs. Some services intentionally disable use inside embedded
browsers. Discord screen sharing in particular depends on getDisplayMedia/WebRTC support from the browser,
OS, device, proxy transport and Discord; these code changes cannot guarantee screen sharing on iOS or in
all proxied sessions. Use Discord's native app or a supported desktop browser if the site blocks capture.
