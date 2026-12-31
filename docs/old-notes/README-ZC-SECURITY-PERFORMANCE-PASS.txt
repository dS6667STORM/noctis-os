ZC OS SECURITY / RELIABILITY PASS
=================================

Changes made
------------
- Restricted the embedded browser's delegated permissions. Camera, microphone,
  display capture, geolocation, payment, USB and serial access are not delegated.
  Autoplay, fullscreen and clipboard permissions remain available.
- Removed the storage-access-by-user-activation iframe sandbox exception.
- Added HSTS, no-sniff, no-referrer and restrictive Permissions-Policy headers
  in Cloudflare Pages _headers. HSTS assumes HTTPS deployment.
- Removed a duplicate Movies-grid render.
- Removed a redundant Scramjet warm-up call; the existing shared engine warm-up
  already initializes available engines.
- Hardened the standalone UV form bootstrap with HTTP(S)-only URL parsing,
  service-worker capability checks and visible startup error reporting.

Not changed
-----------
- Scramjet, Ultraviolet, BareMux, Wisp and other proxy transport/vendor bundles
  were left untouched. This pass does not add proxy speed/bypass capabilities.
- YouTube/TikTok playback depends on third-party policies, browser codec support,
  network conditions and deployment. Static changes cannot guarantee streaming.

Validation
----------
- ZIP integrity and JavaScript syntax checks were run on modified entry scripts.
- The full application still needs browser/device testing after deployment.
- No static audit can prove every vulnerability is eliminated. Review hosting
  configuration, dependencies and live service-worker behavior as well.
