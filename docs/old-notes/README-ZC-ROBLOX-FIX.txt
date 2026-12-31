ZC Roblox compatibility fix

- Roblox URLs now open as a top-level page outside the proxied iframe.
- This avoids iframe/proxy sandbox restrictions interfering with Roblox native-player handoff.
- Select Play on the official Roblox page; Roblox must be installed and supported by the device/browser.
- Roblox gameplay itself is not rendered by the proxy. Most experiences require the official Roblox client.
- If the browser blocks the new tab, allow pop-ups for the ZC site and try again.

All existing proxy engines and app shortcuts are preserved.
