ZC OS stability and compatibility patch
=======================================

This update addresses several concrete crash and reliability issues found in the
previous ZIP:

- Replaced unsupported inline case-insensitive regex syntax in the Scramjet
  bundled controller files with standard JavaScript-compatible regex flags.
  The previous pattern prevented those files from parsing in standard browsers.
- Added guarded preference storage with an in-memory fallback when browser
  storage is blocked or full, so settings and startup do not terminate the UI.
- Validated startup view names and guarded the proxy-mode browser-view check.
- Applied saved theme, glass, wallpaper and dim settings on startup.
- Implemented the existing pause-animated-wallpaper-in-browser preference.
- Revoked replaced/cleared temporary wallpaper object URLs to reduce memory leaks.
- Reset now also clears additional engine, startup and cloak preferences.
- Added visible runtime and async-error reporting in the status area and console.

Validation performed:
- All JavaScript and MJS files passed Node syntax checks.
- All local src/href references in index.html resolve inside the package.
- ZIP integrity verified after packaging.

Not guaranteed by static checks:
- Remote Wisp server availability, third-party site iframe policies, browser
  service-worker permissions, and host deployment behavior depend on the live
  browser/network/hosting environment and must be tested after deployment.
