ZC OS + Proxy update
====================

The project now offers two selectable experiences:

1. Full OS (default): desktop home, quick-launch widgets, app library, games,
   music, anime/manga, AI shortcuts, browser, glass dock, and settings.
2. Proxy only: focused search/browser workspace without the desktop launcher or dock.

Open Settings > System to switch modes, show/hide desktop widgets, choose the
startup page, and optionally open directly into the browser in Proxy-only mode.

Settings additions:
- Workspace mode selector (also available in General)
- Startup page selector
- Desktop widgets toggle
- Reduce motion accessibility setting
- Compact app cards setting
- Pause-wallpaper preference
- Reset ZC preferences action
- Existing proxy engine, search engine, themes, glass UI, cloak, and wallpaper
  controls remain available.

Wallpaper Engine supports built-in presets and uploaded images, GIFs, and
live video. Small images persist locally; large media may be session-only due
to browser storage limits and object URL lifetime.

Deployment:
- Keep index.html and Staticfile at the ZIP root.
- Static host; no build command is required.
- Serve over HTTPS so service workers can register.

This package has not been deployed to a hosting account.
