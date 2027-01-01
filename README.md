# Noctis OS

A desktop and a browser that live in one tab. It is a plain static site: no build step, no database, no accounts.

![The Noctis OS desktop](site/assets/preview-os.webp)

- **Noctis OS**: windows you can snap, a dock, Start, files, a browser with tabs, history and suggestions, 3,000 games, music, weather, manga, and live wallpapers with tonight's real moon.
- **Original Noctis**: tabs, split screen and a home page, for going straight to the web.
- **Machines**: Linux, FreeDOS, KolibriOS and more, running inside the page.

Files and settings stay in each visitor's own browser.

## Run it on your computer

Install [Node.js](https://nodejs.org), then double-click `Start Noctis.bat`, or run `node server.js` and open http://localhost:4180/.

## Put it on a server

Works on Ubuntu 22.04 and 24.04, on AWS, Oracle Cloud or anywhere else. Two ports have to be open to everyone (`0.0.0.0/0`): TCP `80` and TCP `443`.

**A new AWS instance, hands off.** Launch an instance with Ubuntu, tick *Allow HTTP* and *Allow HTTPS*, open *Advanced details*, and paste this into *User data*. Noctis is online a few minutes after the instance starts, at `https://` and its public IP.

```bash
#!/bin/bash
curl -fsSL https://raw.githubusercontent.com/dS6667STORM/noctis-os/main/deploy/ubuntu-setup.sh -o /root/noctis-setup.sh
bash /root/noctis-setup.sh > /var/log/noctis-setup.log 2>&1
```

**A server you already have.** Open the ports (AWS: the instance's *Security* tab, its security group, *Edit inbound rules*. Oracle: the instance's subnet, its security list, *Add ingress rules*), then run:

```bash
curl -fsSL https://raw.githubusercontent.com/dS6667STORM/noctis-os/main/deploy/ubuntu-setup.sh -o noctis-setup.sh && bash noctis-setup.sh
```

It installs [Caddy](https://caddyserver.com), opens Ubuntu's own firewall, downloads Noctis to `/opt/noctis-os`, gets a free HTTPS certificate, and prints the address. HTTPS is not optional: browsers refuse to run the proxy without it.

**Using a domain?** Point it at the server's IP first, then run `bash noctis-setup.sh example.com`.

## More links to the same Noctis

Point any domain or subdomain at the server's IP (a DNS `A` record) and open it with `https://`. The first visit takes a few seconds while the server gets a certificate for that name; after that it is instant. There is nothing to run or restart.

- **No domain?** `anything.1-2-3-4.sslip.io` already points at `1.2.3.4`, for free. Put your own IP in it, with dashes.
- **Own a domain?** One wildcard record, `*` pointing at the IP, makes every `name.yourdomain.com` work.
- **On Cloudflare,** set the record to *DNS only* (grey cloud).

Names that don't point at the server are refused, and at most 40 new names a day are accepted. `sudo journalctl -u noctis-links -n 40` shows each decision and why.

## Updating

**Update later** with `noctis-update` on the server.

**New IP?** Stopping and starting an AWS instance changes its public IP. Run the setup again and it moves to the new one. A plain reboot keeps the IP.

**Not working?** `sudo journalctl -u caddy -n 40 --no-pager` shows why. It is nearly always the ports.

## What's where

| Path | What it is |
| --- | --- |
| `site/index.html`, `site/assets/noctis.*` | The browser: tabs, home page, settings |
| `site/assets/desktop/` | The desktop: `icons.js`, `shell.js`, `apps.js`, `desktop.css` |
| `site/assets/vm.js`, `site/vm/` | Machines, the v86 emulator and its disk images |
| `site/Scramjet/`, `site/libcurl/`, `site/baremux/`, `site/*sw.js` | The proxy. Keep these at their paths |
| `deploy/` | The server setup |
| `tools/update-games.js` | Rebuilds the games list: `node tools/update-games.js` |
| `docs/old-notes/` | Notes from earlier versions |

After changing `noctis.js`, `noctis.css` or `vm.js`, raise their `?v=` in both `site/index.html` and `site/noctis-sw.js`. After changing anything in `site/assets/desktop/`, raise `DESK` in `noctis.js`. Otherwise returning visitors keep the old copy. For a new release, raise the version in `site/version.json` and `W.VERSION` in `shell.js` too; Settings > Noctis Update shows it.

Web pages travel through a public [Wisp](https://github.com/MercuryWorkshop/wisp-protocol) server. Anyone can switch to their own under Proxy.

## Credits

Music: the song lists and search come from the music page of Achroma (svg-main), and the songs play in YouTube's own player with YouTube's ads, kept off the screen so only album covers show. The list server belongs to that project and can change or go away; radio ([Radio Browser](https://www.radio-browser.info)) and independent artists ([Audius](https://audius.co)) keep working without it. The address is `LISTS` at the top of `site/assets/desktop/music.js`.

Games come from [GamePix](https://www.gamepix.com), which offers them for other sites to embed and shows its own ads. Weather data is from [Open-Meteo](https://open-meteo.com).

See [LICENSE](LICENSE). The proxy engine, emulator, disk images and fonts keep their own licenses, next to their files.
