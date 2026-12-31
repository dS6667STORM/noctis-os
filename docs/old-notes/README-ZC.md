# ZC Web

ZC Web is a browser and workspace interface with a built-in proxy, multi-tab browser, games library, AI hub, settings, and wallpaper support.

## Deploy
Upload the complete folder to your static host (including Cloudflare Pages). Keep the root-level directories and service workers in place:

- `/index.html`
- `/uv/`
- `/Scramjet/`
- `/libcurl/`
- `/baremux/`
- `/pepe-proxy/`
- `/assets/`

Do not rename or move the proxy engine files or service workers: the browser depends on their existing paths and registrations.

## Notes
- The ZC visual refresh is layered on top of the existing app.
- Existing proxy engines, browser tabs/address bar, service-worker files, and local settings keys are retained.
- Wallpaper controls remain available in Settings and on the home screen.


The ZC-only promo-code, insights, push-notification, and seasonal icon files have been removed. The Scramjet and Ultraviolet proxy loaders remain in place under ZC filenames because the proxy engines depend on them.

The navigation uses a narrow, solid-black, icon-only vertical rail inspired by the supplied reference screenshot; the main workspace retains the available width.

## Guest-first build

This build removes ZC/ZC sign-in and account-creation screens from the app UI. Chat opens in guest/read-only mode, the cosmetics shop catalog is browseable without an account, and local appearance preferences remain saved in this browser. Account-only actions (messaging, calls, friend requests, Lux wallet, server management, and leaderboard data) remain unavailable without a valid account and no longer open ZC sign-in prompts. External services such as CloudMoon may still require their own provider authentication to launch hosted games.
