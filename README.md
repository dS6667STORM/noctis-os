# Noctis OS

A desktop and a browser that live in one tab. It is a plain static site: no build step, no database, no accounts.

![The Noctis OS desktop](site/assets/preview-os.webp)

- **Noctis OS**: windows you can snap, a dock, Start, files, a store, 900+ games, manga, and live wallpapers with tonight's real moon.
- **Original Noctis**: tabs, split screen and a home page, for going straight to the web.
- **Machines**: Linux, FreeDOS, KolibriOS and more, running inside the page.

Files and settings stay in each visitor's own browser.

## Run it on your computer

Install [Node.js](https://nodejs.org), then double-click `Start Noctis.bat`, or run `node server.js` and open http://localhost:4180/.

## Put it on Oracle Cloud (Ubuntu)

**1. Open the ports.** In the Oracle console, open your instance, click its subnet, then its security list. Add two ingress rules:

| Source | Protocol | Destination port |
| --- | --- | --- |
| `0.0.0.0/0` | TCP | `80` |
| `0.0.0.0/0` | TCP | `443` |

**2. Run this on the server:**

```bash
curl -fsSL https://raw.githubusercontent.com/dS6667STORM/noctis-os/main/deploy/oracle-setup.sh -o noctis-setup.sh && bash noctis-setup.sh
```

It installs [Caddy](https://caddyserver.com), opens Ubuntu's own firewall, downloads Noctis to `/opt/noctis-os`, gets a free HTTPS certificate, and prints the address. HTTPS is not optional: browsers refuse to run the proxy without it.

**Using a domain?** Point it at the server's IP first, then run `bash noctis-setup.sh example.com`.

**Update later** with `noctis-update` on the server.

**Not working?** `sudo journalctl -u caddy -n 40 --no-pager` shows why. It is nearly always step 1.

## What's where

| Path | What it is |
| --- | --- |
| `site/index.html`, `site/assets/noctis.*` | The browser: tabs, home page, settings |
| `site/assets/desktop/` | The desktop: `icons.js`, `shell.js`, `apps.js`, `desktop.css` |
| `site/assets/vm.js`, `site/vm/` | Machines, the v86 emulator and its disk images |
| `site/Scramjet/`, `site/libcurl/`, `site/baremux/`, `site/*sw.js` | The proxy. Keep these at their paths |
| `deploy/` | The server setup |
| `docs/old-notes/` | Notes from earlier versions |

After changing `noctis.js`, `noctis.css` or `vm.js`, raise their `?v=` in both `site/index.html` and `site/noctis-sw.js`. After changing anything in `site/assets/desktop/`, raise `DESK` in `noctis.js`. Otherwise returning visitors keep the old copy.

Web pages travel through a public [Wisp](https://github.com/MercuryWorkshop/wisp-protocol) server. Anyone can switch to their own under Proxy.

## Credits

See [LICENSE](LICENSE). The proxy engine, emulator, disk images and fonts keep their own licenses, next to their files.
