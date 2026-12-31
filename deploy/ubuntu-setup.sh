#!/usr/bin/env bash
# Puts Noctis OS online on an Ubuntu server: AWS, Oracle Cloud or any other, x86 or ARM.
#
#   bash ubuntu-setup.sh               -> https://<this server's IP>/
#   bash ubuntu-setup.sh example.com   -> https://example.com/   (point the domain at the server first)
#
# Any other name you point at the server later gets HTTPS by itself, the first time someone opens it.
#
# Safe to run again, and safe as AWS "user data", where it runs by itself on the first boot.
# Ports 80 and 443 must be open in the cloud's own firewall; README.md shows where.
set -euo pipefail

REPO="${NOCTIS_REPO:-https://github.com/dS6667STORM/noctis-os.git}"
DIR=/opt/noctis-os
CONF=/etc/caddy/Caddyfile
MARK="# Written by Noctis OS setup"

say()  { printf '\n\033[1m%s\033[0m\n' "$*"; }
stop() { printf '\n\033[1;31mStopped:\033[0m %s\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || exec sudo NOCTIS_REPO="$REPO" bash "$0" "$@"
export HOME="${HOME:-/root}"                         # not set when a cloud runs this at first boot
command -v apt-get >/dev/null || stop "this needs Ubuntu or Debian."

# ---------- Address ----------
HOST="${1:-}"
HOST="${HOST#http://}"; HOST="${HOST#https://}"; HOST="${HOST%%/*}"
is_ip() { [[ "$1" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]]; }
if is_ip "$HOST"; then IP="$HOST"
else IP="$(curl -4fsS -m 10 https://api.ipify.org || curl -4fsS -m 10 https://ifconfig.me/ip || true)"; fi
is_ip "$IP" || stop "could not work out the server's address. Run: bash ubuntu-setup.sh YOUR.SERVER.IP"
[ -n "$HOST" ] || HOST="$IP"
is_ip "$HOST" || [[ "$HOST" =~ ^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$ ]] || stop "$HOST is not a domain name."
say "Setting up Noctis OS at https://$HOST/"

# ---------- Is something already here? ----------
if [ -f "$CONF" ] && ! grep -qF "$MARK" "$CONF" && ! grep -q 'The Caddyfile is an easy way to configure' "$CONF"; then
  stop "Caddy already serves another site here, and I won't replace it. See $CONF."
fi
if [ -e "$DIR" ] && [ ! -d "$DIR/.git" ]; then stop "$DIR exists but is not a Noctis checkout. Move it away first."; fi
OTHER="$(ss -ltnpH '( sport = :80 or sport = :443 )' 2>/dev/null | grep -v '"caddy"' || true)"
[ -z "$OTHER" ] || stop "another program is using port 80 or 443:
$OTHER"

# ---------- Programs ----------
say "Installing Caddy and git"
export DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a
# A new server may still be running its own updates, so wait for them instead of giving up.
APT=(apt-get -y -q -o DPkg::Lock::Timeout=300)
refresh() { local n; for n in 1 2 3 4 5 6 7 8 9 10; do "${APT[@]}" update && return 0; sleep 10; done; stop "could not refresh Ubuntu's package list."; }
refresh
"${APT[@]}" install ca-certificates curl git gnupg
if ! command -v caddy >/dev/null; then
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt > /etc/apt/sources.list.d/caddy-stable.list
  chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
  refresh
  "${APT[@]}" install caddy
fi

# ---------- Firewall ----------
# Oracle's Ubuntu blocks everything except SSH with iptables rules that end in REJECT, so these go in above it.
# On AWS there is nothing to block them and they do no harm.
# ufw is left alone on purpose: on Oracle it can cut the server off from its own disk.
say "Opening ports 80 and 443"
for rule in "tcp 80" "tcp 443" "udp 443"; do
  command -v iptables >/dev/null || break                # no iptables, nothing to open
  read -r proto port <<<"$rule"
  iptables -C INPUT -p "$proto" --dport "$port" -j ACCEPT 2>/dev/null || iptables -I INPUT 1 -p "$proto" --dport "$port" -j ACCEPT
done
if command -v netfilter-persistent >/dev/null; then
  netfilter-persistent save >/dev/null 2>&1 || echo "Could not save the firewall rules; they will be lost at the next restart."
fi

# ---------- Noctis ----------
say "Downloading Noctis OS"
if [ -d "$DIR/.git" ]; then
  git -C "$DIR" fetch -q --depth 1 origin main
  git -C "$DIR" reset -q --hard origin/main
else
  git clone -q --depth 1 --branch main "$REPO" "$DIR"
fi

chmod -R a+rX "$DIR"

# ---------- Automatic links ----------
# Any name that points here gets its own certificate on its first visit. links.pl decides which names may.
cat > /etc/systemd/system/noctis-links.service <<UNIT
[Unit]
Description=Noctis links: decides which names get an HTTPS certificate
After=network-online.target
Wants=network-online.target

[Service]
Environment=NOCTIS_IP=$IP "RES_OPTIONS=timeout:2 attempts:2"
ExecStart=/usr/bin/perl $DIR/deploy/links.pl
StateDirectory=noctis-links
DynamicUser=yes
ProtectHome=yes
PrivateDevices=yes
CapabilityBoundingSet=
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable -q noctis-links
systemctl restart noctis-links

# ---------- Web server ----------
{
  echo "$MARK. Run ubuntu-setup.sh again to change the address."
  printf '{\n'
  # Browsers don't name the site when it is only an IP, and IP certificates last six days. Caddy renews them itself.
  if is_ip "$HOST"; then printf '\tdefault_sni %s\n' "$HOST"; fi
  printf '\ton_demand_tls {\n\t\task http://127.0.0.1:9180/\n\t}\n}\n'
  printf 'import %s/deploy/site.caddy\n\n%s {\n' "$DIR" "$HOST"
  if is_ip "$HOST"; then printf '\ttls {\n\t\tissuer acme {\n\t\t\tprofile shortlived\n\t\t}\n\t}\n'; fi
  printf '\timport noctis\n}\n\n'
  printf '# Every other name that points here\nhttps:// {\n\ttls {\n\t\ton_demand\n\t}\n\timport noctis\n}\nhttp:// {\n\tredir https://{host}{uri} 308\n}\n'
} > "$CONF.new"
caddy validate --adapter caddyfile --config "$CONF.new" >/dev/null 2>&1 || { caddy validate --adapter caddyfile --config "$CONF.new" || true; stop "Caddy did not accept the settings above."; }
mv "$CONF.new" "$CONF"
echo "$HOST" > /etc/noctis-os.host
systemctl enable -q caddy
systemctl restart caddy

cat > /usr/local/bin/noctis-update <<'UPDATE'
#!/usr/bin/env bash
# Gets the newest Noctis OS from GitHub.
set -euo pipefail
[ "$(id -u)" -eq 0 ] || exec sudo "$0"
cd /opt/noctis-os
before="$(cat deploy/ubuntu-setup.sh deploy/links.pl 2>/dev/null | cksum)"
git fetch -q --depth 1 origin main
git reset -q --hard origin/main
if [ "$before" != "$(cat deploy/ubuntu-setup.sh deploy/links.pl | cksum)" ]; then
  bash deploy/ubuntu-setup.sh "$(cat /etc/noctis-os.host)"      # the server setup itself changed
fi
systemctl reload caddy
echo "Noctis OS is now at: $(git log -1 --format='%h %s')"
UPDATE
chmod 755 /usr/local/bin/noctis-update

# ---------- Does it work? ----------
say "Getting the HTTPS certificate (up to a minute)"
for _ in $(seq 1 30); do
  if curl -fsS -m 5 -o /dev/null --connect-to "$HOST:443:127.0.0.1:443" "https://$HOST/" 2>/dev/null; then
    say "Done. Noctis OS is at https://$HOST/"
    echo "Point any other name at $IP and it gets HTTPS by itself. To update later, run: noctis-update"
    exit 0
  fi
  sleep 2
done
cat >&2 <<HELP

Noctis is installed, but there is no HTTPS certificate yet. That almost always means the outside world
can't reach ports 80 and 443. Allow both, TCP from 0.0.0.0/0, in the cloud's own firewall:
  AWS     the instance's Security tab, its security group, Edit inbound rules
  Oracle  the instance's subnet, its security list, Add ingress rules
Caddy keeps trying by itself; give it a few minutes, then open https://$HOST/

If it still fails, this shows why:  sudo journalctl -u caddy -n 40 --no-pager
HELP
exit 1
