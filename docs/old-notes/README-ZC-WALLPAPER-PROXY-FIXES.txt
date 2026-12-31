ZC UPDATE — WALLPAPER STORAGE AND PROXY DIAGNOSTICS

Wallpaper changes:
- Uploaded image wallpapers are stored in IndexedDB instead of localStorage, avoiding the common localStorage quota failure for photos.
- Custom uploaded wallpaper is restored on reload.
- Built-in wallpaper presets continue to use the existing theme picker.
- Uploads are limited to image files up to 25 MB.

Proxy engines:
- Scramjet, Ultraviolet, and Pepe runtime files and service workers are included unchanged.
- Engine selection and navigation continue to call each engine's own ensure/encode/go methods.
- All 28 inline JavaScript blocks in index.html pass Node syntax validation.
- All local proxy runtime directories are included in this package.

Deployment:
- Extract this ZIP and upload the extracted folder contents to Cloudflare Pages.
- Keep index.html at the deployment root and preserve the Scramjet/, uv/, pepe-proxy/, and baremux/ directories.
- Service workers require HTTPS (Cloudflare Pages provides HTTPS).

Important proxy limitation:
A static frontend cannot repair a down or misconfigured remote Wisp/WebSocket server. The included Wisp endpoints must be reachable and accept WebSocket upgrades from the deployed domain. If an engine still fails, use ZC's engine status/debug console to identify whether the failure is service-worker registration, WebSocket/Wisp handshake, or remote-site blocking. This package has not been live-tested against the remote Wisp servers.
