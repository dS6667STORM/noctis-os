ZC WEB — CLOUDFLARE PAGES STATIC DEPLOY

This is a static site. There is no build step and no framework build command.

Cloudflare Pages settings:
- Framework preset: None
- Build command: leave blank
- Build output directory: / (the uploaded folder root)
- Root directory: leave blank unless deploying this folder as the project root

For a drag-and-drop deployment, upload the CONTENTS of this folder (index.html must be at the top level), not a parent folder containing this folder.

Keep all proxy directories and service-worker files in their original paths. The _headers file prevents service-worker scripts from being served stale from cache.

Guest-first behavior: ZC/ZC account screens are disabled. Chat and Shop open in guest mode; account-backed features remain unavailable until an account is connected. Third-party providers may still require their own authentication.
