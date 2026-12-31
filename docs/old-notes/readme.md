# Noctis

Deploy the entire directory to Cloudflare Pages or another static host. Keep the Scramjet, baremux, libcurl, and service-worker files at their existing relative paths.

Noctis uses Scramjet as its single proxy engine. The interface includes selectable visual themes, a first-launch screen, optional about:blank opening, and tab-title/icon cloaking inside the Noctis tab strip.

The proxy engine and transport components retain their upstream license files.

## Machines (virtual machines)
`vm/` holds the v86 emulator (BSD license), SeaBIOS/VGABIOS (LGPL) and four small open-source images
(Linux, FreeDOS, KolibriOS, OpenBSD install floppy). The other machines download from https://i.copy.sh/
the first time they are started, then are kept in the browser. To host those images yourself, put them in a
folder that allows cross-origin requests and set `localStorage.noctis_vm_host` to its URL (ending in `/`).

## Noctis OS
The opening screen offers Noctis OS or the original Noctis (Settings > When Noctis opens skips it).
Noctis OS is a Windows 11-style desktop that opens over Noctis from that screen, the OS button, the Machines page, or `/#desktop`.
It is an original recreation: the icons, wallpapers and code were made for this project and nothing comes from Microsoft.

- `assets/desktop/icons.js` holds the icons, `shell.js` the windows, taskbar, Start and files, `apps.js` the programs, and `desktop.css` the look.
- These load the first time the desktop is opened, so Noctis itself starts as fast as before.
- Files live in the browser's IndexedDB (`noctis-desk`) and settings in `localStorage.noctis_desk`.
- After editing anything in `assets/desktop/`, raise `DESK` in `assets/noctis.js` (`?v=2`, `?v=3`, ...). After editing `noctis.js`, `noctis.css` or `vm.js`, raise their `?v=` in both `index.html` and `noctis-sw.js`. Otherwise returning visitors keep the old copy.
