ZC browser and launcher update

- The old left/bottom dock is hidden and replaced by a fixed ZC logo button.
- Tapping the ZC logo opens the existing Apps page. Each app tile continues to call
  openProxy(), so destinations are opened through the selected ZC proxy engine.
- The browser iframe now declares camera, microphone, display-capture, autoplay,
  fullscreen and clipboard permissions, and allows pointer lock.
- Cloudflare _headers now declares the corresponding same-origin Permissions-Policy.
- Browser back/forward controls now attempt to navigate the embedded browser history.

Discord screen-sharing limitation:
These changes remove ZC's iframe permission restrictions where the browser supports
screen capture. They cannot make getDisplayMedia available in a browser/OS that does
not implement it, and cannot bypass Discord's own browser support requirements. In
particular, iOS/iPadOS browser screen-sharing support is limited and may still require
the Discord app or a supported desktop browser. The proxy transport can also affect
real-time media and WebRTC; this update does not guarantee that every Discord call or
screen share will work on every device/network.
