/* Noctis desktop, part 1: settings, files, windows, taskbar, Start, search, panels, lock screen.
 * apps.js holds the programs. noctis.js loads both the first time the desktop is opened. */
(function () {
  'use strict';
  const W = window.NoctisDesk = {};
  let host = null, root = null, stage = null, layer = null, shown = false;
  const BAR = 72;                          // the dock and the gap around it; --bar in desktop.css

  // ---------- Helpers ----------
  // h('div.w-a.w-b', { text, html, style, onclick, ... }, child, [children])
  function h(spec, props, ...kids) {
    const [tag, ...cls] = spec.split('.');
    const n = document.createElement(tag);
    if (cls.length) n.className = cls.join(' ');
    if (tag === 'button') n.type = 'button';
    for (const k in props || {}) {
      const v = props[k];
      if (v === undefined || v === null || v === false) continue;
      if (k === 'text') n.textContent = v;
      else if (k === 'html') n.innerHTML = v;            // only ever fixed markup from these files
      else if (k === 'style') for (const s in v) s[0] === '-' ? n.style.setProperty(s, v[s]) : n.style[s] = v[s];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
      else if (k === 'value' || k === 'checked' || k === 'disabled') n[k] = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    n.append(...real(kids));
    return n;
  }
  const real = kids => kids.flat(3).filter(x => x !== null && x !== undefined && x !== false);
  const fill = (n, ...kids) => n.replaceChildren(...real(kids));     // replaceChildren that skips empty values
  const glyph = (name, size) => h('span.w-g', { 'aria-hidden': 'true', style: size ? { '--s': size + 'px' } : {}, html: '<svg><use href="#wg-' + name + '"/></svg>' });
  const art = (name, size) => h('span.w-i', { 'aria-hidden': 'true', style: { '--s': (size || 24) + 'px' }, html: '<svg><use href="#wi-' + name + '"/></svg>' });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wait = ms => new Promise(ok => setTimeout(ok, ms));
  function bytes(n) {
    if (n < 1024) return n + ' bytes';
    const u = ['KB', 'MB', 'GB', 'TB'];
    let i = -1;
    do { n /= 1024; i++; } while (n >= 1024 && i < 3);
    return (n < 10 ? n.toFixed(1) : Math.round(n)) + ' ' + u[i];
  }

  W.VERSION = '3.0';
  const firstRun = (() => { try { return !localStorage.getItem('noctis_desk'); } catch (e) { return false; } })(), startedAt = Date.now();

  // ---------- Settings ----------
  const S = Object.assign({
    name: 'User', theme: 'dark', accent: '#dd7f2d', wall: 'live-midnight', align: 'center', trans: true, night: false, warm: 45, bright: 100,
    vol: 60, dnd: false, h24: null, zoom: 100, motion: true, lockOn: true, widgets: true, icons: true, iconSize: 'm', showExt: false,
    bar: ['explorer', 'browser', 'games', 'store', 'notepad', 'media', 'settings'],
    start: ['browser', 'explorer', 'games', 'notepad', 'photos', 'media', 'weather', 'terminal', 'clock', 'settings', 'store', 'machines', 'paint', 'calculator', 'web:YouTube', 'web:Discord', 'web:ChatGPT', 'web:Spotify'],
    web: ['YouTube', 'Discord', 'ChatGPT', 'Spotify', 'Reddit', 'GitHub'], recent: [], spots: {}, favs: null, note: '', cards: {}, best: {}
  }, read());
  function read() { try { return JSON.parse(localStorage.getItem('noctis_desk')) || {}; } catch (e) { return {}; } }
  if (!S.barReset) { S.bar = ['explorer', 'browser', 'games', 'store', 'notepad', 'media', 'settings']; S.barReset = true; try { localStorage.setItem('noctis_desk', JSON.stringify(S)); } catch (e) {} }
  // Three names pointed at the same picture as another; anyone using one keeps the picture.
  S.wall = { 'scene-light': 'scene-silver', 'scene-ocean': 'scene-aurora', 'scene-rose': 'scene-dusk' }[S.wall] || S.wall;
  // The first look used blue; anyone who never chose a colour moves to the lamp colour.
  if (!S.look2) { if (S.accent === '#0078d4') S.accent = '#dd7f2d'; S.look2 = true; try { localStorage.setItem('noctis_desk', JSON.stringify(S)); } catch (e) {} }
  // Version 3 brought Games and Music; they join the dock once, and can be unpinned as usual.
  if (!S.v3) { ['games', 'music'].forEach(id => { if (!S.bar.includes(id)) S.bar.splice(2, 0, id); if (!S.start.includes(id)) S.start.splice(2, 0, id); }); S.v3 = true; }
  function save() { try { localStorage.setItem('noctis_desk', JSON.stringify(S)); } catch (e) {} }
  const watchers = new Set();
  function set(patch) { Object.assign(S, patch); save(); apply(); watchers.forEach(f => f(patch)); }

  const LIVE = [['midnight', 'Night lake', 'stars'], ['aurora', 'Aurora snow', 'snow'], ['ember', 'Ember sparks', 'sparks']].map(([id, name, live]) => ({ id: 'live-' + id, name: name + ' (live)', live, src: 'assets/scenes/' + id + '.webp', small: 'assets/scenes/' + id + '-small.webp' }));
  const WALLS = LIVE.concat([['bloom', 'Bloom'], ['night', 'Night bloom'], ['ember', 'Ember'], ['violet', 'Violet'], ['mint', 'Mint']].map(([id, name]) => ({ id, name, src: 'assets/desktop/' + id + '.webp', small: 'assets/desktop/' + id + '-small.webp' }))
    .concat([['midnight', 'Midnight'], ['aurora', 'Aurora'], ['dusk', 'Dusk'], ['pine', 'Pine'], ['silver', 'Silver'], ['moon', 'Moon']].map(([id, name]) => ({ id: 'scene-' + id, name, src: 'assets/scenes/' + id + '.webp', small: 'assets/scenes/' + id + (id === 'moon' ? '.webp' : '-small.webp') }))));
  const ACCENTS = ['#dd7f2d', '#c9a227', '#6f9a3c', '#2f9468', '#2391a3', '#3577d4', '#5b62d6', '#8757cc', '#b554b0', '#d04a7c', '#d14f3d', '#66758e'];

  let wallUrl = '';
  async function wallSrc() {
    // Wallpaper Engine supplies remote image URLs through its embedded app.
    if (/^(https?:\/\/|data:image\/)/i.test(S.wall)) return S.wall;
    if (typeof S.wall === 'string' && S.wall[0] === '/') { try { return await fs.url(S.wall); } catch (e) { return WALLS[0].src; } }
    return (WALLS.find(w => w.id === S.wall) || WALLS[0]).src;
  }

  // Bridge Wallpaper Engine's iframe to the actual Noctis desktop wallpaper state.
  window.addEventListener('message', function (event) {
    if (event.origin !== location.origin || !event.data || event.data.type !== 'CHANGE_WALLPAPER') return;
    const data = event.data, obj = data.wallpaperObj || {};
    const web = u => { try { const p = new URL(u, location.href); return typeof u === 'string' && u && /^https?:$/.test(p.protocol) ? p.href : ''; } catch (e) { return ''; } };
    const link = web(data.url || obj.url), isVid = /\.(mp4|webm)(\?|#|$)/i.test(link);
    const still = web(data.instantPoster || obj.poster) || (isVid ? '' : link);
    const vid = isVid ? link : web(obj.previewUrl);
    const wall = still || WALLS[0].src;
    set({ wall, vid: /\.(mp4|webm)(\?|#|$)/i.test(vid) ? vid : '', vidBackup: web(obj.previewUrl), vidFor: wall });
    if (typeof host?.notify === 'function') host.notify({ title: 'Wallpaper updated', text: (obj.name || 'Selected wallpaper') + ' applied to the desktop.', app: 'wallpaper-engine' });
  });
  // Video wallpapers sit over the still picture, which stays as the fallback.
  function videoWall() {
    const v = h('video.w-vid');
    v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true; v.hidden = true;
    let now = '', triedBackup = false;
    const sync = () => {
      const want = S.vid && S.vidFor === S.wall ? S.vid : '';
      if (want !== now) { now = want; triedBackup = false; v.hidden = true; if (want) v.src = want; else { v.removeAttribute('src'); v.load(); } }
      if (!now) return;
      if (document.hidden || !S.motion) v.pause(); else v.play().catch(() => {});
    };
    v.onloadeddata = () => { v.hidden = false; };
    v.onerror = () => { v.hidden = true; if (now && !triedBackup && S.vidBackup && S.vidBackup !== now) { triedBackup = true; v.src = S.vidBackup; } };
    watchers.add ? watchers.add(sync) : watchers.push(sync);
    document.addEventListener('visibilitychange', sync);
    sync();
    return v;
  }
  function apply() {
    if (!root) return;
    root.dataset.theme = S.theme;
    root.dataset.align = S.align;
    paintSky();
    root.classList.toggle('solid', !S.trans);
    root.classList.toggle('still', !S.motion);
    root.classList.toggle('nowidgets', !S.widgets);
    root.style.setProperty('--base', S.accent);
    root.style.setProperty('--zoom', S.zoom / 100);
    warmth.style.opacity = S.night ? S.warm / 100 : 0;
    dimmer.style.opacity = (100 - S.bright) / 100 * .8;
    media.forEach(m => { m.volume = S.vol / 100; });
    wallSrc().then(src => {
      if (src === wallUrl) return;
      wallUrl = src;
      const paint = u => { if (wallUrl !== src) return; root.style.setProperty('--wall', 'url("' + new URL(u, location.href).href + '")'); tint(u); };
      const probe = new Image();
      probe.onload = () => paint(src);
      probe.onerror = () => paint(WALLS[0].src);
      probe.src = src;
    });
    trayIcons();
    tickClock();
  }
  // Live wallpapers draw moving stars, snow or sparks over a still scene. They stop when nobody can see them.
  function liveWall() {
    const cv = h('canvas.w-live'), x = cv.getContext('2d'), R = Math.random;
    let kind = '', bits = [], last = 0, meteor = null;
    function make() {
      const n = { stars: 130, snow: 150, sparks: 70 }[kind] || 0;
      bits = Array.from({ length: n }, () => ({ x: R(), y: kind === 'stars' ? R() ** 1.4 * .42 : R(), z: .35 + R() * .65, p: R() * 6.28 }));
      meteor = null;
    }
    function frame(t) {
      requestAnimationFrame(frame);
      if (t - last < 32) return;
      const dt = Math.min(.1, (t - last) / 1000), w = WALLS.find(q => q.id === S.wall), want = (w && w.live) || '';
      last = t;
      if (want !== kind) { kind = want; make(); cv.hidden = !kind; }
      if (!kind || !shown || !S.motion || lockBox || wins.some(q => q.state === 'max' && q.desk === desk)) return;
      if (cv.width !== cv.clientWidth || cv.height !== cv.clientHeight) { cv.width = cv.clientWidth; cv.height = cv.clientHeight; }
      const W0 = cv.width, H0 = cv.height;
      x.clearRect(0, 0, W0, H0);
      bits.forEach(b => {
        if (kind === 'stars') { x.globalAlpha = b.z * (.35 + .65 * Math.sin(t / 900 * b.z + b.p) ** 2); x.fillStyle = '#fff'; }
        else if (kind === 'snow') { b.y += dt * .055 * b.z; b.x += Math.sin(t / 1900 + b.p) * dt * .012; x.globalAlpha = b.z * .8; x.fillStyle = '#fff'; }
        else { b.y -= dt * .06 * b.z; b.x += Math.sin(t / 900 + b.p) * dt * .02; x.globalAlpha = b.z * clamp(b.y * 1.5, 0, 1) * (.6 + .4 * Math.sin(t / 160 + b.p)); x.fillStyle = '#ffb066'; }
        if (b.y > 1.02) { b.y = -.02; b.x = R(); } if (b.y < -.02 && kind === 'sparks') { b.y = 1.02; b.x = R(); }
        x.beginPath(); x.arc(b.x * W0, b.y * H0, b.z * (kind === 'stars' ? 1.3 : 2.4), 0, 6.3); x.fill();
      });
      if (kind !== 'stars') return;
      if (!meteor && R() < dt / 9) meteor = { x: .3 + R() * .7, y: R() * .16, a: 0 };
      if (meteor) {
        meteor.a += dt * 1.1;
        const mx = (meteor.x - meteor.a * .3) * W0, my = meteor.y * H0 + meteor.a * .13 * W0, g = x.createLinearGradient(mx, my, mx + 130, my - 56);
        g.addColorStop(0, '#fff'); g.addColorStop(1, '#fff0');
        x.globalAlpha = Math.max(0, Math.sin(Math.min(1, meteor.a) * Math.PI)); x.strokeStyle = g; x.lineWidth = 1.6; x.beginPath(); x.moveTo(mx, my); x.lineTo(mx + 130, my - 56); x.stroke();
        if (meteor.a >= 1) meteor = null;
      }
    }
    requestAnimationFrame(frame);
    return cv;
  }
  // The painted skies leave a spot for the moon; it is drawn there at tonight's phase.
  const MOONS = { midnight: [75.4, 23.9], aurora: [75.4, 23.9], ocean: [75.4, 23.9], dusk: [75.4, 23.9], rose: [75.4, 23.9], pine: [66, 15], ember: [58.5, 17], silver: [72.8, 21] };
  function sky() {
    const at = !(S.vid && S.vidFor === S.wall) && /^(live|scene)-/.test(S.wall) && MOONS[S.wall.replace(/^\w+-/, '')];
    return at ? h('div.w-sky', { 'aria-hidden': 'true', style: { '--mx': at[0] + '%', '--my': at[1] + '%', '--sky1': '#0b1730' }, html: host.moon.svg(host.moon.phase(Date.now())) }) : null;
  }
  let skyFor = '';
  function paintSky() {
    const key = S.wall + '|' + (S.vidFor === S.wall ? S.vid : '');
    if (key === skyFor) return;
    skyFor = key;
    const wall = stage.querySelector('.w-wall'), old = wall.querySelector('.w-sky'), now = sky();
    if (old) old.remove();
    if (now) wall.append(now);
  }
  // Windows pick up a hint of the wallpaper, like Mica does.
  function tint(src) {
    const img = new Image();
    img.onload = () => {
      try {
        const c = h('canvas'); c.width = c.height = 4;
        const x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(img, 0, 0, 4, 4);
        const d = x.getImageData(0, 0, 4, 4).data;
        let r = 0, g = 0, b = 0;
        for (let i = 0; i < 64; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
        root.style.setProperty('--tint', `rgb(${r >> 4} ${g >> 4} ${b >> 4})`);
        // Desktop icon names turn dark when the wallpaper is light on the left, where the icons are.
        let light = 0;
        for (const i of [0, 16, 32, 48]) light += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11;
        root.classList.toggle('pale', light / 4 > 165);
      } catch (e) {}
    };
    img.src = src;
  }

  // ---------- Sound ----------
  const media = new Set();   // audio and video elements that follow the volume slider
  let ac = null;
  function audio() { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume().catch(() => {}); return ac; }
  function chime(kind) {
    if (!S.vol) return;
    try {
      const a = audio(), t = a.currentTime + .02;
      const notes = { start: [[523, 0], [784, .12], [1047, .24], [1568, .38]], note: [[880, 0], [1175, .09]], error: [[330, 0], [262, .11]], done: [[784, 0], [988, .14], [1319, .28]] }[kind] || [];
      notes.forEach(([f, d]) => {
        const o = a.createOscillator(), g = a.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0, t + d);
        g.gain.linearRampToValueAtTime(.11 * S.vol / 100, t + d + .015);
        g.gain.exponentialRampToValueAtTime(.0001, t + d + (kind === 'start' ? 1.1 : .45));
        o.connect(g).connect(a.destination);
        o.start(t + d); o.stop(t + d + 1.2);
      });
    } catch (e) {}
  }

  // ---------- Files ----------
  // A small file system kept in this browser's IndexedDB. Nothing is uploaded.
  // A node is { p: path, d: is folder, b: Blob, m: modified, c: created } or points at a shipped file (u) or a shortcut (app).
  const dirOf = p => p.slice(0, p.lastIndexOf('/')) || '/';
  const nameOf = p => p === '/' ? 'This PC' : p.slice(p.lastIndexOf('/') + 1);
  const extOf = p => { const n = nameOf(p), i = n.lastIndexOf('.'); return i > 0 ? n.slice(i + 1).toLowerCase() : ''; };
  const join = (d, n) => (d === '/' ? '' : d) + '/' + n;
  const HOME = ['Desktop', 'Documents', 'Downloads', 'Music', 'Pictures', 'Videos'];
  const BIN = '/$Bin';
  const fs = (() => {
    const M = new Map(), subs = new Set(), urls = new WeakMap();
    let db = null, due = false;
    function emit() { if (due) return; due = true; setTimeout(() => { due = false; subs.forEach(f => f()); }); }
    function tx(run) {
      if (!db) return;
      try {
        const t = db.transaction('files', 'readwrite');
        run(t.objectStore('files'));
        t.onabort = () => notify({ title: 'Could not save', text: 'This browser is out of storage space.', icon: 'drive' });
      } catch (e) {}
    }
    function put(...nodes) { nodes.forEach(n => M.set(n.p, n)); tx(s => nodes.forEach(n => s.put(n))); emit(); }
    function del(...paths) { paths.forEach(p => M.delete(p)); tx(s => paths.forEach(p => s.delete(p))); emit(); }
    const under = p => [...M.keys()].filter(k => k === p || k.startsWith(p + '/'));
    const api = {
      async start() {
        db = await new Promise(ok => {
          let r;
          try { r = indexedDB.open('noctis-desk', 1); } catch (e) { return ok(null); }
          r.onupgradeneeded = () => r.result.createObjectStore('files', { keyPath: 'p' });
          r.onsuccess = () => ok(r.result);
          r.onerror = r.onblocked = () => ok(null);
        });
        if (db) await new Promise(ok => {
          const r = db.transaction('files').objectStore('files').getAll();
          r.onsuccess = () => { r.result.forEach(n => M.set(n.p, n)); ok(); };
          r.onerror = ok;
        });
        if (!M.size) seed();
        HOME.forEach(n => { if (!M.has('/' + n)) api.mkdir('/' + n); });
        // Keep every built-in Noctis app available directly from the desktop.
        const desktopApps = [
          ['Browser', 'browser'], ['File Explorer', 'explorer'], ['Store', 'store'],
          ['Notepad', 'notepad'], ['Calculator', 'calculator'], ['Paint', 'paint'],
          ['Photos', 'photos'], ['Media Player', 'media'], ['Machines', 'machines'],
          ['Terminal', 'terminal'], ['Task Manager', 'taskmgr'], ['Clock', 'clock'], ['Weather', 'weather'], ['Music', 'music'],
          ['Mines', 'mines'], ['Solitaire', 'cards'], ['Settings', 'settings'],
          ['Noctis Manga', 'manga'], ['Noctis Games', 'games'],
          ['Wallpaper Engine', 'wallpaper-engine']
        ];
        const twin = M.get('/Desktop/Noctis.lnk');
        if (twin && twin.app === 'noctis') del(twin.p);
        const missingShortcuts = desktopApps.filter(([name]) => !M.has('/Desktop/' + name + '.lnk'))
          .map(([name, app], i) => ({ p: '/Desktop/' + name + '.lnk', app, m: Date.now(), c: Date.now() + i }));
        if (missingShortcuts.length) put(...missingShortcuts);
      },
      get: p => p === '/' ? { p: '/', d: true, m: 0 } : M.get(p),
      list: d => [...M.values()].filter(n => dirOf(n.p) === d && n.p !== d && n.p !== BIN),
      all: () => [...M.values()].filter(n => !n.p.startsWith(BIN)),
      size: n => n.d ? under(n.p).reduce((a, k) => a + (M.get(k).d ? 0 : api.size(M.get(k))), 0) : n.b ? n.b.size : n.s || 0,
      async blob(p) {
        const n = M.get(p);
        if (!n || n.d) throw new Error('File not found');
        if (n.b) return n.b;
        if (n.u) return (await fetch(n.u)).blob();
        return new Blob([]);
      },
      text: async p => (await api.blob(p)).text(),
      async url(p) {
        const n = M.get(p);
        if (!n) throw new Error('File not found');
        if (n.u) return n.u;
        if (!urls.has(n)) urls.set(n, URL.createObjectURL(await api.blob(p)));
        return urls.get(n);
      },
      write(p, data, type) {
        const old = M.get(p), now = Date.now();
        const b = data instanceof Blob ? data : new Blob([data], { type: type || 'text/plain' });
        put({ p, b, m: now, c: old ? old.c : now });
        return p;
      },
      link(p, app) { put({ p, app, m: Date.now(), c: Date.now() }); return p; },
      mkdir(p) { if (!M.has(p)) put({ p, d: true, m: Date.now(), c: Date.now() }); return p; },
      unique(d, name) {
        if (!M.has(join(d, name))) return join(d, name);
        const i = name.lastIndexOf('.'), a = i > 0 ? name.slice(0, i) : name, b = i > 0 ? name.slice(i) : '';
        for (let k = 2; ; k++) if (!M.has(join(d, `${a} (${k})${b}`))) return join(d, `${a} (${k})${b}`);
      },
      move(a, b) {
        if (a === b) return b;
        if ((b + '/').startsWith(a + '/')) throw new Error('The destination folder is inside the source folder.');
        const ks = under(a), add = ks.map(k => Object.assign({}, M.get(k), { p: b + k.slice(a.length) }));
        del(...ks); put(...add);
        return b;
      },
      copy(a, b) {
        if ((b + '/').startsWith(a + '/')) throw new Error('The destination folder is inside the source folder.');
        const now = Date.now();
        put(...under(a).map(k => Object.assign({}, M.get(k), { p: b + k.slice(a.length), c: now })));
        return b;
      },
      trash(p) {
        const to = BIN + '/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5) + '~' + nameOf(p);
        api.move(p, to);
        put(Object.assign({}, M.get(to), { o: p, m: Date.now() }));
      },
      restore(p) {
        const n = M.get(p), d = dirOf(n.o), back = Object.assign({}, n);
        if (d !== '/' && !M.has(d)) api.mkdir(d);
        const to = api.unique(d, nameOf(n.o));
        delete back.o;
        M.set(p, back);
        return api.move(p, to);
      },
      remove(p) { del(...under(p)); },
      watch(f) { subs.add(f); return () => subs.delete(f); },
      reset() { del(...M.keys()); seed(); }
    };
    function seed() {
      const now = Date.now(), dir = p => ({ p, d: true, m: now, c: now }), txt = (p, s) => ({ p, b: new Blob([s], { type: 'text/plain' }), m: now, c: now });
      put(dir(BIN), ...HOME.map(n => dir('/' + n)),
        ...[['Browser', 'browser'], ['File Explorer', 'explorer'], ['Store', 'store'], ['Machines', 'machines'], ['Solitaire', 'cards']].map(([n, app], i) => ({ p: '/Desktop/' + n + '.lnk', app, m: now, c: now - 9 + i })),
        txt('/Desktop/Welcome.txt', WELCOME), txt('/Documents/Keyboard shortcuts.txt', KEYS),
        ...[['Bloom', 'bloom', 80650], ['Night bloom', 'night', 78942], ['Ember', 'ember', 83090], ['Violet', 'violet', 78086], ['Mint', 'mint', 81266]].map(([n, f, s]) => ({ p: '/Pictures/' + n + '.webp', u: 'assets/desktop/' + f + '.webp', s, m: now, c: now })));
    }
    return api;
  })();
  const WELCOME = `Welcome to your desktop

This is Noctis OS, a complete desktop in your browser.

Try these first
  - Drag a window to the top or a side of the screen to snap it.
  - Hover over a window's maximize button to pick a snap layout.
  - Right-click the desktop to make files or change the wallpaper.
  - Drop files from your computer onto the desktop or a folder.
  - Open the Store to add web apps to Start.

Files you save here stay in this browser on this device.
To go back to Noctis, open Start and choose Power > Back to Noctis.
`;
  const KEYS = `Keyboard shortcuts

Hold Alt with these keys. In full screen in Chrome or Edge the Windows key works too.

  E   File Explorer          D   Show the desktop
  S   Search                 L   Lock
  I   Settings               R   Run
  A   Quick settings         N   Notifications
  W   Widgets                X   Quick link menu
  Arrow keys                 Snap, maximize or minimize the window

Ctrl+Space opens Start. Ctrl+Alt+Down opens Task View.
`;

  const KINDS = {
    text: ['txt', 'md', 'log', 'csv', 'ini', 'json', 'xml', 'yml', 'yaml'], code: ['js', 'ts', 'css', 'html', 'htm', 'py', 'c', 'cpp', 'java', 'sh', 'bat', 'ps1'],
    image: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'avif', 'ico'], audio: ['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac', 'opus'], video: ['mp4', 'webm', 'mov', 'm4v', 'mkv', 'ogv'], pdf: ['pdf']
  };
  const LABEL = { text: 'Text Document', code: 'Source File', image: 'Image', audio: 'Audio', video: 'Video', pdf: 'PDF Document' };
  function kindOf(n) {
    if (n.d) return 'folder';
    if (n.app) return 'link';
    const e = extOf(n.p);
    return Object.keys(KINDS).find(k => KINDS[k].includes(e)) || 'file';
  }
  function typeLabel(n) {
    const k = kindOf(n), e = extOf(n.p).toUpperCase();
    return k === 'folder' ? 'File folder' : k === 'link' ? 'Shortcut' : k === 'image' || k === 'audio' || k === 'video' ? e + ' ' + LABEL[k] : LABEL[k] || (e ? e + ' File' : 'File');
  }
  function shownName(n) {
    let name = nameOf(n.p);
    if (dirOf(n.p) === BIN) name = name.replace(/^[^~]*~/, '');
    if (n.app) return name.replace(/\.lnk$/, '');
    return S.showExt || n.d || kindOf(n) === 'file' ? name : name.replace(/\.[^.]+$/, '');
  }
  function nodeIcon(n, size) {
    const k = kindOf(n);
    if (k === 'folder') return art(dirOf(n.p) === '/' && HOME.includes(nameOf(n.p)) ? 'folder-' + nameOf(n.p).toLowerCase() : 'folder', size);
    if (k === 'link') { const i = appIcon(n.app, size); i.classList.add('w-link'); return i; }
    if (k === 'image' && size > 20) {
      const box = h('span.w-i.w-thumb', { style: { '--s': size + 'px' } });
      const img = h('img', { alt: '', draggable: 'false', loading: 'lazy' });
      img.onerror = () => box.replaceWith(art('file-image', size));
      fs.url(n.p).then(u => { img.src = n.u && size < 130 ? u.replace(/\.webp$/, '-small.webp') : u; }, () => {});
      box.append(img);
      return box;
    }
    return art(k === 'file' ? 'file' : 'file-' + k, size);
  }
  const winPath = p => p === BIN ? 'Recycle Bin' : 'C:\\Users\\' + S.name + (p === '/' ? '' : p.replace(/\//g, '\\'));

  // ---------- Apps ----------
  const apps = Object.create(null);
  function app(id, def) { apps[id] = Object.assign({ id, icon: id }, def); }
  function webApp(name) { return host.apps.find(a => a.n === name); }
  function info(id) {
    if (apps[id]) return apps[id];
    if (id.startsWith('web:')) { const a = webApp(id.slice(4)); if (a) return { id, name: a.n, web: a, about: 'Web app' }; }
    return null;
  }
  function appIcon(id, size) {
    const a = info(id);
    if (!a) return art('file', size);
    if (a.iconSrc) {
      const px = size || 24;
      return h('span.w-i.w-app-logo', { style: { '--s': px + 'px' } },
        h('img', { src: a.iconSrc, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' }));
    }
    if (!a.web) return art(typeof a.icon === 'function' ? a.icon() : a.icon, size);
    const t = host.tile(a.web);
    t.style.setProperty('--s', Math.round((size || 24) * .92) + 'px');
    return h('span.w-i.w-web', { style: { '--s': (size || 24) + 'px' } }, t);
  }
  function installed() {
    return Object.values(apps).filter(a => !a.hide).concat(S.web.map(n => info('web:' + n)).filter(Boolean)).sort((a, b) => a.name.localeCompare(b.name));
  }
  function launch(id, arg) {
    closePanels();
    const a = info(id);
    if (!a) return alertBox('Noctis', 'That app is no longer available.');
    if (a.web) return host.isExternal(a.web.u) ? host.openExternal(a.web.u) : apps.browser.run({ url: a.web.u, app: id });
    if (a.single) { const w = wins.find(x => x.app === id); if (w) { focus(w); if (arg !== undefined && w.receive) w.receive(arg); return w; } }
    return a.run(arg);
  }
  function openPath(p, how) {
    const n = fs.get(p);
    if (!n) return alertBox('File not found', 'Windows can’t find that item. It may have been moved or deleted.'.replace('Windows', 'The desktop'));
    if (dirOf(p) === BIN) return properties(n);
    if (n.d) return launch('explorer', p);
    if (n.app) return launch(n.app);
    S.recent = [p].concat(S.recent.filter(x => x !== p)).slice(0, 12); save();
    const k = kindOf(n);
    const id = how || { text: 'notepad', code: 'notepad', image: 'photos', audio: 'media', video: 'media' }[k];
    if (id) return launch(id, p);
    if (k === 'pdf') return fs.url(p).then(u => apps.browser.run({ blob: u, title: nameOf(p) }));
    confirmBox('Open this file?', 'No app here opens “' + nameOf(p) + '”. You can save it to your computer instead.', 'Save to computer').then(ok => { if (ok) exportFile(p); });
  }
  async function exportFile(p) {
    const n = fs.get(p);
    if (n.d) { for (const c of fs.list(p)) await exportFile(c.p); return; }
    if (n.app) return;
    const u = await fs.url(p);
    h('a', { href: u, download: nameOf(p) }).click();
  }
  async function importFiles(dir, files) {
    const list = [...files];
    list.forEach(f => fs.write(fs.unique(dir, f.name.replace(/[\\/]/g, '-')), f));
    if (list.length) notify({ title: list.length === 1 ? list[0].name : list.length + ' files', text: 'Added to ' + (nameOf(dir) || 'your files') + '.', icon: 'explorer', run: () => launch('explorer', dir) });
  }
  function pickFromDevice(dir, accept) {
    const i = h('input', { type: 'file', multiple: true, accept, onchange: () => importFiles(dir, i.files) });
    i.click();
  }

  // ---------- Menus and dialogs ----------
  let menus = [];
  function closeMenus(from) { menus.splice(from || 0).forEach(m => m.remove()); }
  // item: { t, i, k, run, sub, off, on } | '-' | { row: [items] }
  function menu(x, y, items, depth, anchor) {
    depth = depth || 0;
    closeMenus(depth);
    items = items.filter(Boolean);
    const m = h('div.w-menu', { role: 'menu', tabindex: '-1' });
    const gutter = items.some(i => i.i || i.on !== undefined);
    items.forEach(it => {
      if (it === '-') return m.append(h('hr'));
      if (it.row) return m.append(h('div.w-menurow', {}, it.row.map(r => h('button', { role: 'menuitem', title: r.t, 'aria-label': r.t, disabled: r.off, onclick: () => { closeMenus(); r.run(); } }, glyph(r.i, 18)))));
      let timer;
      const b = h('button.w-mi', { role: 'menuitem', disabled: it.off, onclick: () => { if (it.sub) return openSub(); closeMenus(); it.run(); },
        onpointerenter: e => { if (e.pointerType === 'touch') return; clearTimeout(timer); timer = setTimeout(() => it.sub ? openSub() : closeMenus(depth + 1), 140); }, onpointerleave: () => clearTimeout(timer) },
      gutter && (it.on ? glyph('check', 16) : it.node || (it.i ? glyph(it.i, 16) : h('span.w-g', { style: { '--s': '16px' } }))),
      h('span', { text: it.t }), it.k && h('kbd', { text: it.k }), it.sub && glyph('right', 14));
      function openSub() { const r = b.getBoundingClientRect(); menu(r.right - 2, r.top - 5, it.sub, depth + 1, r); }
      m.append(b);
    });
    m.addEventListener('keydown', e => {
      const bs = [...m.querySelectorAll('button:not(:disabled)')], i = bs.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length].focus(); }
      if (e.key === 'ArrowRight' && document.activeElement.lastChild && document.activeElement.lastChild.classList.contains('w-g') && document.activeElement.querySelector('[href="#wg-right"]')) document.activeElement.click();
      if (e.key === 'ArrowLeft' && depth) closeMenus(depth);
    });
    root.append(m);
    menus.push(m);
    const w = m.offsetWidth, ht = m.offsetHeight, X = root.clientWidth, Y = root.clientHeight;
    m.style.left = clamp(x + w > X - 6 ? (anchor ? anchor.left - w + 4 : x - w) : x, 6, Math.max(6, X - w - 6)) + 'px';
    m.style.top = clamp(y + ht > Y - 6 ? (anchor ? Y - ht - 6 : y - ht) : y, 6, Math.max(6, Y - ht - 6)) + 'px';
    if (!depth) m.focus({ preventScroll: true });
    return m;
  }

  // Resolves with the index of the pressed button, or -1.
  function dialog(o) {
    return new Promise(ok => {
      const last = document.activeElement;
      const shade = h('div.w-shade'), end = v => { shade.remove(); if (last && last.focus) last.focus({ preventScroll: true }); ok(v); };
      const box = h('form.w-dialog', { role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title, onsubmit: e => { e.preventDefault(); end(0); } },
        h('div.w-dbody', {}, h('h2', { text: o.title }), o.text && h('p', { text: o.text }), o.node),
        h('div.w-dfoot', {}, (o.buttons || ['OK']).map((t, i) => h('button.w-btn' + (i ? '' : '.pri'), { text: t, onclick: () => end(i) }))));
      shade.append(box);
      shade.addEventListener('keydown', e => {
        e.stopPropagation();
        if (e.key === 'Escape') { e.preventDefault(); end(-1); }
        if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); end(0); }
        if (e.key === 'Tab') {
          const f = [...box.querySelectorAll('input,button,select,textarea')], i = f.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1);
          e.preventDefault(); f[(i + f.length) % f.length].focus();
        }
      });
      root.append(shade);
      (box.querySelector('input') || box.querySelector('.pri')).focus();
    });
  }
  const alertBox = (title, text) => { chime('error'); return dialog({ title, text }); };
  const confirmBox = (title, text, yes, no) => dialog({ title, text, buttons: [yes || 'OK', no || 'Cancel'] }).then(i => i === 0);
  async function promptBox(title, value, label) {
    const input = h('input.w-input', { type: 'text', value: value || '', 'aria-label': label || title });
    const i = await dialog({ title, text: label, node: input, buttons: ['OK', 'Cancel'] });
    return i === 0 ? input.value.trim() : null;
  }
  const goodName = n => n && !/[\\/:*?"<>|]/.test(n) && n !== '.' && n !== '..';

  // The open and save pickers.
  function pickFile(o) {
    return new Promise(done => {
      let dir = o.dir || '/Documents', chosen = null;
      const name = h('input.w-input', { type: 'text', value: o.name || '', 'aria-label': 'File name' });
      const listBox = h('div.w-picklist'), crumb = h('span.w-pickpath');
      const fits = n => n.d || !o.kinds || o.kinds.includes(kindOf(n));
      function draw() {
        crumb.textContent = dir === '/' ? 'This PC' : nameOf(dir);
        const rows = sortNodes(fs.list(dir).filter(n => !n.app && fits(n)));
        listBox.replaceChildren(...rows.map(n => {
          const b = h('button', { ondblclick: () => { if (n.d) { dir = n.p; draw(); } else { chosen = n.p; finish(); } }, onclick: () => {
            listBox.querySelectorAll('.on').forEach(x => x.classList.remove('on')); b.classList.add('on');
            if (!n.d) { chosen = n.p; name.value = nameOf(n.p); }
          } }, nodeIcon(n, 20), h('span', { text: nameOf(n.p) }), h('small', { text: n.d ? '' : bytes(fs.size(n)) }));
          return b;
        }));
        if (!rows.length) listBox.append(h('p.w-empty', { text: 'This folder is empty.' }));
      }
      const side = h('div.w-pickside', {}, ['/'].concat(HOME.map(n => '/' + n)).map(p => h('button', { onclick: () => { dir = p; draw(); } }, p === '/' ? art('pc', 18) : nodeIcon(fs.get(p), 18), nameOf(p))));
      const up = h('button.w-tool', { 'aria-label': 'Up', title: 'Up', onclick: () => { dir = dirOf(dir); draw(); } }, glyph('upto', 16));
      let shade;
      async function finish() {
        const n = name.value.trim();
        if (o.save) {
          if (!goodName(n)) return alertBox('Check the file name', 'A name can’t be empty or contain \\ / : * ? " < > |');
          let p = join(dir, extOf('/' + n) || !o.ext ? n : n + '.' + o.ext);
          if (dir === '/') return alertBox('Choose a folder', 'Pick a folder such as Documents to save in.');
          if (fs.get(p) && !await confirmBox('Replace the file?', nameOf(p) + ' already exists in this folder.', 'Replace')) return;
          shade.remove(); return done(p);
        }
        const p = chosen && nameOf(chosen) === n ? chosen : join(dir, n);
        if (!fs.get(p) || fs.get(p).d) return;
        shade.remove(); done(p);
      }
      const cancel = () => { shade.remove(); done(null); };
      shade = h('div.w-shade', { onkeydown: e => { e.stopPropagation(); if (e.key === 'Escape') cancel(); if (e.key === 'Enter' && e.target === name) finish(); } },
        h('div.w-dialog.w-pick', { role: 'dialog', 'aria-label': o.save ? 'Save as' : 'Open' },
          h('div.w-pickhead', {}, h('strong', { text: o.save ? 'Save as' : 'Open' }), up, crumb), h('div.w-pickmain', {}, side, listBox),
          h('div.w-pickname', {}, h('label', { text: 'File name:' }), name),
          h('div.w-dfoot', {}, h('button.w-btn.pri', { text: o.save ? 'Save' : 'Open', onclick: finish }), h('button.w-btn', { text: 'Cancel', onclick: cancel }))));
      root.append(shade);
      draw(); name.focus(); name.select();
    });
  }

  // ---------- Notifications ----------
  const notes = [];
  let toasts = null;
  function notify(o) {
    o.at = Date.now();
    notes.unshift(o); notes.length = Math.min(notes.length, 20);
    trayIcons();
    if (S.dnd || !toasts) return;
    chime('note');
    const t = noteCard(o, () => gone());
    toasts.append(t);
    let tm = setTimeout(gone, 5200);
    t.onpointerenter = () => clearTimeout(tm);
    t.onpointerleave = () => { tm = setTimeout(gone, 2200); };
    function gone() { clearTimeout(tm); t.classList.add('out'); setTimeout(() => t.remove(), 200); }
  }
  function noteCard(o, close) {
    return h('div.w-note', { onclick: () => { close(); if (o.run) { closePanels(); o.run(); } } }, h('div.w-noteh', {}, o.app ? appIcon(o.app, 16) : art(o.icon || 'noctis', 16), h('span', { text: o.from || 'Desktop' }),
      h('button', { 'aria-label': 'Dismiss', onclick: e => { e.stopPropagation(); const i = notes.indexOf(o); if (i >= 0) notes.splice(i, 1); trayIcons(); close(); } }, glyph('close', 14))),
    h('strong', { text: o.title }), h('p', { text: o.text || '' }));
  }

  // ---------- Windows ----------
  const wins = [];
  let uid = 0, top = 10, desk = 0, desks = ['Desktop 1'], front = null;
  const area = () => ({ w: stage.clientWidth, h: stage.clientHeight - BAR });
  const small = () => stage.clientWidth < 720;

  let tapX = 0, tapY = 0, tapAt = 0, lastInput = Date.now();
  function openWin(o) {
    const a = area(), w = Math.min(o.w || 820, a.w - 16), ht = Math.min(o.h || 560, a.h - 16), k = wins.filter(x => x.desk === desk && x.state === 'normal').length % 7;
    const win = { id: ++uid, app: o.app, desk, state: 'normal', title: '', minW: o.minW || 320, minH: o.minH || 220, onclose: o.onclose, icon: o.icon };
    win.head = h('div.w-head');
    win.label = h('span.w-name');
    win.head.append(o.icon || appIcon(o.app, 16), win.label);
    const cap = (cls, g, label, run) => h('button.' + cls, { 'aria-label': label, tabindex: '-1', onclick: run }, glyph(g, 16));
    win.maxBtn = cap('w-max', 'max', 'Maximize', () => { hideSnap(); toggleMax(win); });
    win.bar = h('header.w-title', { ondblclick: e => { if (!o.fixed && !e.target.closest('button,input')) toggleMax(win); }, onpointerdown: e => dragWin(e, win),
      oncontextmenu: e => { if (e.target.closest('input')) return; e.preventDefault(); menu(e.clientX, e.clientY, sysMenu(win)); } },
    win.head, h('div.w-caps', {}, cap('w-min', 'min', 'Minimize', () => minimize(win)), !o.fixed && win.maxBtn, cap('w-x', 'close', 'Close', () => close(win))));
    win.body = h('div.w-body');
    win.el = h('section.w-win', { role: 'dialog', tabindex: '-1', 'data-app': o.app }, win.bar, win.body, !o.fixed && ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map(d => h('i.w-rz.' + d, { onpointerdown: e => sizeWin(e, win, d) })));
    win.el.addEventListener('pointerdown', () => focus(win), true);
    win.maxBtn.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') snapTimer = setTimeout(() => showSnap(win), 420); });
    win.maxBtn.addEventListener('pointerleave', () => { clearTimeout(snapTimer); snapTimer = setTimeout(hideSnap, 260); });
    win.setTitle = t => { win.title = t; win.label.textContent = t; win.el.setAttribute('aria-label', t); renderBar(); };
    win.close = () => close(win);
    win.focus = () => focus(win);
    win.rect = { x: Math.round((a.w - w) / 2 + (k - 2) * 26), y: Math.round((a.h - ht) / 2 + (k - 2) * 22), w, h: ht };
    win.rect.x = clamp(win.rect.x, 0, Math.max(0, a.w - w)); win.rect.y = clamp(win.rect.y, 0, Math.max(0, a.h - ht));
    if (o.node) win.body.append(o.node);
    layer.append(win.el);
    wins.push(win);
    place(win, win.rect);
    win.setTitle(o.title || (info(o.app) || {}).name || '');
    if (o.max || (small() && !o.fixed)) setMax(win);
    focus(win);
    const from = Date.now() - tapAt < 900 ? [tapX - (win.now.x + win.now.w / 2), tapY - (win.now.y + win.now.h / 2)] : [0, 0];
    play(win.el, [{ opacity: 0, transform: `translate(${from[0] * .55}px,${from[1] * .55}px) scale(${from[0] || from[1] ? .45 : .92})` }, { opacity: 1, offset: .5 }, { opacity: 1, transform: 'none' }], 340, 'cubic-bezier(.16,1,.3,1)');
    return win;
  }
  function play(node, frames, ms, easing) {
    if (!S.motion || matchMedia('(prefers-reduced-motion:reduce)').matches) return { finished: Promise.resolve() };
    const a = node.animate(frames, { duration: ms, easing: easing || 'cubic-bezier(.1,.9,.2,1)' });
    // Browsers pause animations in background tabs, so never wait on one for longer than it should take.
    return { finished: Promise.race([a.finished.catch(() => {}), wait(ms + 60)]) };
  }
  function place(win, r, smooth) {
    if (smooth && S.motion) { win.el.classList.add('glide'); clearTimeout(win.gt); win.gt = setTimeout(() => win.el.classList.remove('glide'), 260); }
    Object.assign(win.el.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
    win.now = r;
  }
  function visible(w) { return w.desk === desk && w.state !== 'min'; }
  function focus(win, quiet) {
    if (win.desk !== desk) switchDesk(win.desk);
    if (win.state === 'min') return unminimize(win);
    if (front !== win) {
      front = win;
      win.el.style.zIndex = ++top;
      wins.forEach(w => w.el.classList.toggle('on', w === win));
      renderBar();
    }
    if (!quiet && !win.el.contains(document.activeElement)) win.el.focus({ preventScroll: true });
    if (win.onfocus) win.onfocus();
  }
  function frontNext() {
    const n = wins.filter(visible).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0];
    front = null;
    if (n) focus(n); else { wins.forEach(w => w.el.classList.remove('on')); renderBar(); }
  }
  async function close(win, force) {
    if (win.closing) return;
    if (!force && win.onclose) { const r = await win.onclose(); if (r === false) return; }
    if (win.closing) return;
    win.closing = true;
    if (win.dispose) win.dispose();
    win.el.style.pointerEvents = 'none';
    wins.splice(wins.indexOf(win), 1);
    if (front === win) frontNext(); else renderBar();
    await play(win.el, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.92)' }], 130, 'ease-in').finished;
    win.el.remove();
  }
  function barSpot(win) {
    const b = barBtns.get(win.app), r = b && b.getBoundingClientRect(), n = win.now, W0 = stage.clientWidth;
    const tx = (r ? r.left + r.width / 2 : W0 / 2) - (n.x + n.w / 2), ty = stage.clientHeight - 38 - (n.y + n.h / 2);
    return `translate(${tx}px,${ty}px) scale(${Math.min(.18, 120 / n.w)})`;
  }
  async function minimize(win) {
    if (win.state === 'min') return;
    win.was = win.state; win.state = 'min';
    if (front === win) frontNext(); else renderBar();
    await play(win.el, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: barSpot(win) }], 220, 'cubic-bezier(.4,0,.9,.4)').finished;
    if (win.state === 'min') win.el.classList.add('min');
  }
  function unminimize(win) {
    win.state = win.was || 'normal';
    win.el.classList.remove('min');
    focus(win);
    play(win.el, [{ opacity: 0, transform: barSpot(win) }, { opacity: 1, transform: 'none' }], 240);
  }
  function mark(win, state) {
    win.state = state;
    win.el.classList.toggle('max', state === 'max');
    win.maxBtn.replaceChildren(glyph(state === 'max' ? 'restore' : 'max', 16));
    win.maxBtn.setAttribute('aria-label', state === 'max' ? 'Restore' : 'Maximize');
  }
  function setMax(win) { const a = area(); mark(win, 'max'); place(win, { x: 0, y: 0, w: a.w, h: a.h }, true); }
  function toggleMax(win) {
    if (win.state === 'max' || win.state === 'snap') { mark(win, 'normal'); place(win, fitRect(win.rect), true); }
    else setMax(win);
  }
  function fitRect(r) { const a = area(), w = Math.min(r.w, a.w), ht = Math.min(r.h, a.h); return { x: clamp(r.x, 60 - w, a.w - 60), y: clamp(r.y, 0, Math.max(0, a.h - 40)), w, h: ht }; }
  const zone = f => { const a = area(), x = Math.round(f[0] * a.w), y = Math.round(f[1] * a.h); return { x, y, w: Math.round((f[0] + f[2]) * a.w) - x, h: Math.round((f[1] + f[3]) * a.h) - y }; };
  function snapTo(win, f, others) {
    mark(win, 'snap'); win.frac = f;
    place(win, zone(f), true);
    focus(win);
    if (others && others.length) assist(others, [win]);
  }
  function sysMenu(win) {
    return [{ t: 'Restore', i: 'restore', off: win.state === 'normal', run: () => toggleMax(win) }, { t: 'Minimize', i: 'min', run: () => minimize(win) }, { t: 'Maximize', i: 'max', off: win.state === 'max', run: () => setMax(win) },
      desks.length > 1 && { t: 'Move to', i: 'taskview', sub: desks.map((d, i) => ({ t: d, on: win.desk === i, run: () => { win.desk = i; showDesk(); frontNext(); } })) }, '-', { t: 'Close', i: 'close', k: 'Alt+Q', run: () => close(win) }];
  }

  // Dragging, with snapping at the screen edges.
  const HALF = { l: [0, 0, .5, 1], r: [.5, 0, .5, 1], tl: [0, 0, .5, .5], tr: [.5, 0, .5, .5], bl: [0, .5, .5, .5], br: [.5, .5, .5, .5] };
  const REST = { l: [HALF.r], r: [HALF.l] };
  function track(e, move, up) {
    const id = e.pointerId, t = e.currentTarget;
    try { t.setPointerCapture(id); } catch (x) {}
    root.classList.add('drag');
    const m = ev => { if (ev.pointerId === id) move(ev); };
    const u = ev => { if (ev.pointerId !== id) return; t.removeEventListener('pointermove', m); t.removeEventListener('pointerup', u); t.removeEventListener('pointercancel', u); root.classList.remove('drag'); up(ev); };
    t.addEventListener('pointermove', m); t.addEventListener('pointerup', u); t.addEventListener('pointercancel', u);
  }
  function dragWin(e, win) {
    if (e.button || e.target.closest('button,input,.w-tab')) return;
    const sx = e.clientX, sy = e.clientY;
    let r = Object.assign({}, win.now), live = false, target = null, others = null;
    track(e, ev => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy, a = area();
      if (!live) {
        if (Math.hypot(dx, dy) < 5) return;
        live = true;
        if (win.state !== 'normal') {
          const k = (sx - r.x) / r.w;
          r = { x: sx - k * win.rect.w, y: r.y, w: win.rect.w, h: win.rect.h };
          mark(win, 'normal');
        }
      }
      place(win, { x: r.x + dx, y: Math.max(0, r.y + dy), w: r.w, h: r.h });
      const x = ev.clientX, y = ev.clientY;
      target = null; others = null;
      if (y < 70 && !small()) showDrop(); else hideDrop();
      const z = document.elementsFromPoint(x, y).find(n => n.dataset && n.dataset.zone && dropBar && dropBar.contains(n));
      if (dropBar) dropBar.querySelectorAll('.on').forEach(n => n.classList.remove('on'));
      if (z) { const [i, j] = z.dataset.zone.split('.').map(Number); z.classList.add('on'); target = LAYOUTS[i][j]; others = LAYOUTS[i].filter((_, q) => q !== j); }
      else if (y <= 3) target = 'max';
      else if (x <= 3 || x >= a.w - 4) { const s = (y < a.h * .25 ? 't' : y > a.h * .75 ? 'b' : '') + (x <= 3 ? 'l' : 'r'); target = HALF[s]; others = REST[s]; }
      preview(target, win);
    }, () => {
      hideDrop(); preview(null);
      if (!live) return;
      if (target === 'max') setMax(win);
      else if (target) snapTo(win, target, others);
      else win.rect = Object.assign({}, win.now);
    });
  }
  function sizeWin(e, win, d) {
    if (e.button) return;
    e.stopPropagation();
    focus(win);
    const sx = e.clientX, sy = e.clientY, r = win.now;
    if (win.state === 'max') return;
    track(e, ev => {
      let dx = ev.clientX - sx, dy = ev.clientY - sy, { x, y, w, h: ht } = r;
      if (d.includes('e')) w = Math.max(win.minW, r.w + dx);
      if (d.includes('s')) ht = Math.max(win.minH, r.h + dy);
      if (d.includes('w')) { w = Math.max(win.minW, r.w - dx); x = r.x + r.w - w; }
      if (d.includes('n')) { dy = Math.max(dy, -r.y); ht = Math.max(win.minH, r.h - dy); y = r.y + r.h - ht; }
      place(win, { x, y, w, h: ht });
    }, () => { if (win.state === 'normal') win.rect = Object.assign({}, win.now); });
  }
  let ghost = null;
  function preview(f, win) {
    if (!f) { if (ghost) { ghost.remove(); ghost = null; } return; }
    const r = zone(f === 'max' ? [0, 0, 1, 1] : f);
    if (!ghost) { ghost = h('div.w-ghost'); layer.append(ghost); Object.assign(ghost.style, { left: win.now.x + 'px', top: win.now.y + 'px', width: win.now.w + 'px', height: win.now.h + 'px' }); ghost.offsetWidth; }
    ghost.style.zIndex = win.el.style.zIndex - 1;
    Object.assign(ghost.style, { left: r.x + 8 + 'px', top: r.y + 8 + 'px', width: r.w - 16 + 'px', height: r.h - 16 + 'px' });
  }

  // Snap layouts: the picker on the maximize button and at the top of the screen.
  const LAYOUTS = [[[0, 0, .5, 1], [.5, 0, .5, 1]], [[0, 0, .66, 1], [.66, 0, .34, 1]], [[0, 0, 1 / 3, 1], [1 / 3, 0, 1 / 3, 1], [2 / 3, 0, 1 / 3, 1]],
    [[0, 0, .5, 1], [.5, 0, .5, .5], [.5, .5, .5, .5]], [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]], [[0, 0, .25, 1], [.25, 0, .5, 1], [.75, 0, .25, 1]]];
  let snapTimer = 0, snapBox = null, dropBar = null;
  function layouts(pick) {
    return LAYOUTS.map((l, i) => h('div.w-lay', {}, l.map((f, j) => h('button', { 'data-zone': i + '.' + j, 'aria-label': 'Snap to layout ' + (i + 1) + ', area ' + (j + 1), onclick: pick && (() => pick(f, l.filter((_, q) => q !== j))),
      style: { left: f[0] * 100 + '%', top: f[1] * 100 + '%', width: f[2] * 100 + '%', height: f[3] * 100 + '%' } }))));
  }
  function showSnap(win) {
    if (small()) return;
    hideSnap();
    const r = win.maxBtn.getBoundingClientRect();
    snapBox = h('div.w-snap', { onpointerenter: () => clearTimeout(snapTimer), onpointerleave: () => { snapTimer = setTimeout(hideSnap, 200); } }, layouts((f, rest) => { hideSnap(); snapTo(win, f, rest); }));
    root.append(snapBox);
    snapBox.style.left = clamp(r.left + r.width / 2 - snapBox.offsetWidth / 2, 8, root.clientWidth - snapBox.offsetWidth - 8) + 'px';
    snapBox.style.top = r.bottom + 4 + 'px';
  }
  function hideSnap() { clearTimeout(snapTimer); if (snapBox) { snapBox.remove(); snapBox = null; } }
  function showDrop() { if (!dropBar) { dropBar = h('div.w-snap.w-drop', {}, layouts()); root.append(dropBar); } }
  function hideDrop() { if (dropBar) { dropBar.remove(); dropBar = null; } }

  // After a snap, offer the other open windows for the space that is left.
  let assistBox = null;
  function endAssist() { if (assistBox) { assistBox.remove(); assistBox = null; } }
  function assist(zones, used) {
    endAssist();
    const rest = wins.filter(w => w.desk === desk && !used.includes(w)).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex);
    if (!zones.length || !rest.length || small()) return;
    const r = zone(zones[0]);
    assistBox = h('div.w-assist', { style: { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px', zIndex: top + 1 }, onpointerdown: e => { if (!e.target.closest('button')) endAssist(); } },
      rest.slice(0, 8).map(w => h('button', { onclick: () => { endAssist(); if (w.state === 'min') { w.state = 'normal'; w.el.classList.remove('min'); } snapTo(w, zones[0]); assist(zones.slice(1), used.concat(w)); } },
        h('span', {}, appIcon(w.app, 16), h('b', { text: w.title })), thumb(w, 210, 130))));
    layer.append(assistBox);
  }

  // A small still copy of a window. Websites are shown as their icon, since a live page can't be copied.
  function thumb(win, mw, mh) {
    const n = win.now, k = Math.min(mw / n.w, mh / n.h, 1);
    const c = win.el.cloneNode(true);
    c.className = 'w-win on'; c.removeAttribute('role'); c.removeAttribute('tabindex'); c.inert = true;
    c.style.cssText = `left:0;top:0;width:${n.w}px;height:${n.h}px;transform:scale(${k});transform-origin:0 0;box-shadow:none`;
    const from = win.el.querySelectorAll('canvas,textarea,input,iframe,video'), to = c.querySelectorAll('canvas,textarea,input,iframe,video');
    to.forEach((x, i) => {
      if (x.tagName === 'CANVAS') { try { x.getContext('2d').drawImage(from[i], 0, 0); } catch (e) {} }
      else if (x.tagName === 'IFRAME' || x.tagName === 'VIDEO') x.replaceWith(h('div.w-still', {}, appIcon(win.app, 96)));
      else x.value = from[i].value;
    });
    return h('span.w-shot', { 'aria-hidden': 'true', style: { width: Math.round(n.w * k) + 'px', height: Math.round(n.h * k) + 'px' } }, c);
  }

  // ---------- Virtual desktops and Task View ----------
  let tv = null;
  function showDesk() { wins.forEach(w => w.el.classList.toggle('away', w.desk !== desk)); renderBar(); }
  function switchDesk(i) {
    if (i === desk || i < 0 || i >= desks.length) return;
    const dir = i > desk ? 1 : -1;
    desk = i; showDesk(); front = null; frontNext();
    play(layer, [{ transform: `translateX(${dir * 100}%)` }, { transform: 'none' }], 320);
  }
  function addDesk() { desks.push('Desktop ' + (desks.length + 1)); }
  function dropDesk(i) {
    if (desks.length === 1) return;
    desks.splice(i, 1); desks = desks.map((_, k) => 'Desktop ' + (k + 1));
    wins.forEach(w => { if (w.desk >= i && w.desk > 0) w.desk--; });
    if (desk >= i && desk > 0) desk--;
    showDesk();
  }
  function taskView(on) {
    if (on === undefined) on = !tv;
    if (tv) { tv.remove(); tv = null; root.classList.remove('tv'); wins.forEach(w => { w.el.style.transform = ''; if (w.state === 'min') w.el.classList.add('min'); }); }
    if (!on) return;
    closePanels(); endAssist();
    tv = h('div.w-tv', { onclick: e => { if (e.target === tv) taskView(false); } });
    const list = wins.filter(w => w.desk === desk), a = { x: 40, y: 40, w: stage.clientWidth - 80, h: stage.clientHeight - BAR - 215 };
    let best = null;
    for (let c = 1; c <= list.length; c++) {
      const r = Math.ceil(list.length / c), cw = a.w / c - 26, ch = a.h / r - 58, k = Math.min(...list.map(w => Math.min(cw / w.now.w, ch / w.now.h, .82)));
      if (!best || k > best.k) best = { c, r, k };
    }
    root.classList.add('tv');
    list.forEach((w, i) => {
      w.el.classList.remove('min');
      const row = Math.floor(i / best.c), inRow = Math.min(best.c, list.length - row * best.c), cw = a.w / inRow, ch = a.h / best.r;
      const tw = w.now.w * best.k, th = w.now.h * best.k, x = a.x + cw * (i - row * best.c) + (cw - tw) / 2, y = a.y + ch * row + (ch - th) / 2 + 14;
      w.el.style.transform = `translate(${x - w.now.x}px,${y - w.now.y}px) scale(${best.k})`;
      tv.append(h('div.w-tvcard', { style: { left: x + 'px', top: y - 34 + 'px', width: tw + 'px', height: th + 34 + 'px' } },
        h('button.w-tvgo', { 'aria-label': 'Switch to ' + w.title, onclick: () => { taskView(false); if (w.state === 'min') unminimize(w); else focus(w); }, oncontextmenu: e => { e.preventDefault(); menu(e.clientX, e.clientY, desks.map((d, q) => ({ t: 'Move to ' + d, off: q === desk, run: () => { w.desk = q; showDesk(); taskView(false); taskView(true); } }))); } },
          h('span', {}, appIcon(w.app, 16), h('b', { text: w.title }))),
        h('button.w-tvx', { 'aria-label': 'Close ' + w.title, onclick: async () => { await close(w); if (tv) { taskView(false); taskView(true); } } }, glyph('close', 14))));
    });
    if (!list.length) tv.append(h('p.w-tvnone', { text: 'No open windows on this desktop' }));
    const again = () => { taskView(false); taskView(true); };
    tv.append(h('div.w-desks', {}, desks.map((d, i) => h('div.w-deskc' + (i === desk ? '.on' : ''), {}, h('button', { onclick: () => { taskView(false); switchDesk(i); } }, h('b', { text: d }),
      h('span', {}, wins.filter(w => w.desk === i).map(w => h('i', { style: { left: w.now.x / stage.clientWidth * 100 + '%', top: w.now.y / stage.clientHeight * 100 + '%', width: w.now.w / stage.clientWidth * 100 + '%', height: w.now.h / stage.clientHeight * 100 + '%' } }, appIcon(w.app, 14))))),
    desks.length > 1 && h('button.w-tvx', { 'aria-label': 'Close ' + d, onclick: () => { dropDesk(i); again(); } }, glyph('close', 12)))),
    h('button.w-newdesk', { onclick: () => { addDesk(); again(); } }, glyph('plus', 20), 'New desktop')));
    root.append(tv);
  }
  function peekDesktop() {
    const open = wins.filter(visible);
    if (open.length) { peekDesktop.back = open; open.forEach(minimize); }
    else if (peekDesktop.back) { peekDesktop.back.filter(w => wins.includes(w) && w.state === 'min').forEach(unminimize); peekDesktop.back = null; }
  }

  // ---------- Taskbar ----------
  let taskbar, strip, tray, clockBtn, moonBtn;
  const barBtns = new Map();
  function renderBar() {
    if (!strip) return;
    const running = [...new Set(wins.filter(w => w.desk === desk).map(w => w.app))];
    const ids = S.bar.filter(info).concat(running.filter(a => !S.bar.includes(a)));
    ids.forEach(id => {
      let b = barBtns.get(id);
      if (!b) {
        b = h('button.w-tb', { 'aria-label': info(id) ? info(id).name : id, onclick: e => barClick(id, e), onauxclick: e => { if (e.button === 1) launch(id); }, oncontextmenu: e => { e.preventDefault(); hidePeek(); barMenu(id, b); },
          onpointerenter: e => { if (e.pointerType !== 'touch') peekLater(id, b); }, onpointerleave: () => peekLater(null) }, appIcon(id, 38), h('i'));
        barBtns.set(id, b);
      }
      const mine = wins.filter(w => w.app === id && w.desk === desk);
      b.classList.toggle('run', mine.length > 0);
      b.classList.toggle('many', mine.length > 1);
      b.classList.toggle('on', !!front && front.app === id && front.state !== 'min');
    });
    for (const id of [...barBtns.keys()]) if (!ids.includes(id)) barBtns.delete(id);
    const want = ids.map(id => barBtns.get(id));
    if (want.length !== strip.children.length || want.some((b, i) => strip.children[i] !== b)) strip.replaceChildren(...want);
  }
  function barClick(id, e) {
    hidePeek(); closePanels(); if (tv) taskView(false);
    const mine = wins.filter(w => w.app === id && w.desk === desk);
    if (!mine.length || e.shiftKey) return launch(id);
    if (mine.length > 1) return showPeek(id, barBtns.get(id));
    if (front === mine[0] && mine[0].state !== 'min') minimize(mine[0]); else focus(mine[0]);
  }
  function togglePin(where, id) { const l = S[where].slice(), i = l.indexOf(id); if (i < 0) l.push(id); else l.splice(i, 1); set({ [where]: l }); renderBar(); }
  function barMenu(id, b) {
    const r = b.getBoundingClientRect(), a = info(id), mine = wins.filter(w => w.app === id), kinds = { notepad: ['text', 'code'], photos: ['image'], media: ['audio', 'video'] }[id];
    const recent = kinds ? S.recent.filter(p => fs.get(p) && kinds.includes(kindOf(fs.get(p)))).slice(0, 5) : id === 'explorer' ? HOME.map(n => '/' + n) : [];
    const m = menu(r.left, r.top, [...recent.map(p => ({ t: nameOf(p), node: nodeIcon(fs.get(p), 16), run: () => id === 'explorer' ? apps.explorer.run(p) : openPath(p) })), recent.length && '-',
      { t: a.name, node: appIcon(id, 16), run: () => a.single ? launch(id) : a.web ? launch(id) : (closePanels(), a.run()) }, { t: S.bar.includes(id) ? 'Unpin from taskbar' : 'Pin to taskbar', i: S.bar.includes(id) ? 'unpin' : 'pin', run: () => togglePin('bar', id) },
      mine.length && { t: mine.length > 1 ? 'Close all windows' : 'Close window', i: 'close', run: () => mine.forEach(w => close(w)) }]);
    m.style.left = clamp(r.left + r.width / 2 - m.offsetWidth / 2, 6, root.clientWidth - m.offsetWidth - 6) + 'px';
    m.style.top = r.top - m.offsetHeight - 10 + 'px';
  }
  let peek = null, peekTm = 0;
  function peekLater(id, b) { clearTimeout(peekTm); peekTm = setTimeout(() => id && !menus.length && !panel ? showPeek(id, b) : hidePeek(), id ? (peek ? 80 : 420) : 220); }
  function hidePeek() { clearTimeout(peekTm); if (peek) { peek.remove(); peek = null; } }
  function showPeek(id, b) {
    hidePeek();
    const mine = wins.filter(w => w.app === id && w.desk === desk), r = b.getBoundingClientRect(), keep = { onpointerenter: () => clearTimeout(peekTm), onpointerleave: () => peekLater(null) };
    peek = mine.length ? h('div.w-peek', keep, mine.map(w => h('div', {}, h('button.w-peekgo', { 'aria-label': w.title, onclick: () => { hidePeek(); focus(w); } }, h('span', {}, appIcon(id, 16), h('b', { text: w.title })), thumb(w, 200, 124)),
      h('button.w-peekx', { 'aria-label': 'Close ' + w.title, onclick: () => { close(w); hidePeek(); } }, glyph('close', 14))))) : h('div.w-tip', { text: info(id).name });
    root.append(peek);
    peek.style.left = clamp(r.left + r.width / 2 - peek.offsetWidth / 2, 8, root.clientWidth - peek.offsetWidth - 8) + 'px';
    peek.style.bottom = BAR + 8 + 'px';
  }

  let battery = null;
  if (navigator.getBattery) navigator.getBattery().then(b => { battery = b; ['levelchange', 'chargingchange'].forEach(e => b.addEventListener(e, trayIcons)); trayIcons(); }, () => {});
  const proxyState = () => window.LumenScramjet ? LumenScramjet.status : { state: 'idle', ms: null };
  const PROXY = { idle: 'Not connected yet', connecting: 'Connecting', ready: 'Connected', offline: 'No server answering' };
  const volGlyph = () => S.vol === 0 ? 'mute' : S.vol < 50 ? 'vol1' : 'vol';
  function trayIcons() {
    if (!tray) return;
    const s = proxyState().state;
    const bat = battery && h('span.w-bat', { style: { '--l': Math.round(battery.level * 100) + '%' } }, glyph(battery.charging ? 'bolt' : 'battery', battery.charging ? 14 : 18), !battery.charging && h('i'));
    tray.replaceChildren(glyph(s === 'offline' ? 'nowifi' : 'wifi', 17), glyph(volGlyph(), 17), ...(bat ? [bat] : []));
    tray.title = 'Proxy: ' + PROXY[s] + '\nVolume: ' + S.vol + '%' + (battery ? '\nBattery: ' + Math.round(battery.level * 100) + '%' : '');
    clockBtn.classList.toggle('news', notes.length > 0 && !S.dnd);
    clockBtn.classList.toggle('dnd', S.dnd);
  }
  const timeStr = (d, sec) => d.toLocaleTimeString(undefined, Object.assign({ hour: 'numeric', minute: '2-digit' }, sec ? { second: '2-digit' } : {}, S.h24 === null ? {} : { hour12: !S.h24 }));
  function tickClock() {
    if (!clockBtn) return;
    const d = new Date(), t = timeStr(d);
    if (clockBtn.dataset.t !== t + d.getDate()) {
      clockBtn.dataset.t = t + d.getDate();
      clockBtn.replaceChildren(h('span', {}, h('b', { text: t }), h('b', { text: d.toLocaleDateString() })), glyph('bellz', 15), h('i'));
      clockBtn.title = d.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
      const p = host.moon.phase(d.getTime());
      if (S.wx && S.place && apps.weather) { const c = S.wx.c; moonBtn.replaceChildren(W.skyArt(c.weather_code, 36, !c.is_day), h('span', {}, h('b', { text: Math.round(c.temperature_2m) + '° ' + S.place.name }), h('small', { text: W.skyName(c.weather_code) }))); }
      else moonBtn.replaceChildren(h('span.w-moon', { html: host.moon.svg(p) }), h('span', {}, h('b', { text: host.moon.name(p) }), h('small', { text: Math.round((1 - Math.cos(2 * Math.PI * p)) * 50) + '% lit tonight' })));
      root.querySelectorAll('.w-bigtime').forEach(n => { n.textContent = bigTime(); });
    }
  }
  W.tick = () => { if (clockBtn) { clockBtn.dataset.t = ''; tickClock(); } };
  const bigTime = () => new Intl.DateTimeFormat(undefined, Object.assign({ hour: 'numeric', minute: '2-digit' }, S.h24 === null ? {} : { hour12: !S.h24 })).formatToParts(new Date()).filter(p => p.type !== 'dayPeriod').map(p => p.value).join('').trim();
  const longDate = () => new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  // ---------- Panels: Start, search, quick settings, notifications, widgets, run ----------
  let panel = null, panelName = '';
  function closePanels() {
    hidePeek(); closeMenus();
    if (!panel) return;
    const p = panel; panel = null; panelName = '';
    taskbar.querySelectorAll('[aria-expanded=true]').forEach(b => b.setAttribute('aria-expanded', 'false'));
    p.classList.add('out'); p.inert = true;
    setTimeout(() => p.remove(), S.motion ? 150 : 0);
  }
  const PANELS = {};
  function toggle(name, arg) {
    if (panelName === name && arg === undefined) return closePanels();
    if (tv) taskView(false);
    closePanels();
    panel = PANELS[name](arg); panelName = name;
    root.append(panel);
    const b = taskbar.querySelector('[data-p="' + name + '"]');
    if (b) b.setAttribute('aria-expanded', 'true');
    const f = panel.querySelector('[data-focus]') || panel;
    f.focus({ preventScroll: true });
  }
  const searchBox = (value, oninput) => h('label.w-search', {}, glyph('search', 16), h('input', { type: 'text', 'data-focus': true, placeholder: 'Search for apps, settings, and documents', 'aria-label': 'Search', value, autocomplete: 'off', spellcheck: 'false', oninput }));
  function pinHome(id) {
    if (fs.list('/Desktop').some(n => n.app === id)) return;
    fs.link(fs.unique('/Desktop', info(id).name + '.lnk'), id);
    set({ icons: true });
    if (deskView) deskView.draw();
  }
  function appMenuItems(id) {
    const a = info(id);
    return [{ t: 'Open', i: 'open', run: () => launch(id) }, { t: S.start.includes(id) ? 'Unpin from Start' : 'Pin to Start', i: S.start.includes(id) ? 'unpin' : 'pin', run: () => { togglePin('start', id); if (panelName === 'start') { closePanels(); toggle('start'); } } },
      { t: S.bar.includes(id) ? 'Unpin from taskbar' : 'Pin to taskbar', i: S.bar.includes(id) ? 'unpin' : 'pin', run: () => togglePin('bar', id) },
      { t: 'Pin to Home Screen', i: 'monitor', run: () => pinHome(id) }, a.web && '-',
      a.web && { t: 'Uninstall', i: 'trash', run: () => uninstall(a.name) }];
  }
  function uninstall(name) {
    const id = 'web:' + name;
    wins.filter(w => w.app === id).forEach(w => close(w));
    fs.all().filter(n => n.app === id).forEach(n => fs.remove(n.p));
    set({ web: S.web.filter(n => n !== name), bar: S.bar.filter(x => x !== id), start: S.start.filter(x => x !== id) });
    renderBar(); if (panelName) closePanels();
  }
  const ctx = id => e => { e.preventDefault(); menu(e.clientX, e.clientY, appMenuItems(id)); };

  PANELS.start = () => {
    const main = h('div.w-smain');
    function pinned() {
      const pins = S.start.filter(info), recent = S.recent.filter(p => fs.get(p)).concat(sortNodes(fs.all().filter(n => !n.d && !n.app), 'm', -1).map(n => n.p)).filter((p, i, l) => l.indexOf(p) === i).slice(0, 4);
      main.replaceChildren(h('div.w-shead', {}, h('h3', { text: 'Pinned' }), h('button.w-more', { onclick: all }, 'All apps', glyph('right', 12))),
        h('div.w-pins', {}, pins.map(id => h('button', { onclick: () => launch(id), oncontextmenu: ctx(id) }, appIcon(id, 46), h('span', { text: info(id).name })))),
        h('div.w-shead', {}, h('h3', { text: 'Recent files' }), h('button.w-more', { onclick: () => launch('explorer', '/Documents') }, 'Open Files', glyph('right', 12))),
        h('div.w-recs', {}, recent.map(p => { const n = fs.get(p); return h('button', { onclick: () => { closePanels(); openPath(p); } }, nodeIcon(n, 30), h('span', {}, h('b', { text: shownName(n) }), h('small', { text: ago(n.m) }))); })));
    }
    function all() {
      let letter = '';
      main.replaceChildren(h('div.w-shead', {}, h('h3', { text: 'All apps' }), h('button.w-more', { onclick: pinned }, glyph('left', 12), 'Back')),
        h('div.w-all', {}, installed().map(a => { const l = a.name[0].toUpperCase(), head = l !== letter && h('h4', { text: letter = l }); return [head, h('button', { onclick: () => launch(a.id), oncontextmenu: ctx(a.id) }, appIcon(a.id, 30), h('span', { text: a.name }))]; })));
      play(main, [{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], 200);
    }
    pinned();
    const power = h('button.w-pow', { 'aria-label': 'Power', title: 'Power', onclick: () => { const r = power.getBoundingClientRect(), m = menu(r.left, r.top, powerItems()); m.style.top = r.top - m.offsetHeight - 6 + 'px'; m.style.left = r.right - m.offsetWidth + 'px'; } }, glyph('power', 18));
    const sb = searchBox('', e => { const v = e.target.value; if (v) { toggle('search', v); } });
    const p = host.moon.phase(Date.now());
    return h('div.w-panel.w-start', { role: 'dialog', 'aria-label': 'Start' },
      h('div.w-tonight', {}, h('div', {}, h('div.w-bigtime', { text: bigTime() }), h('p', { text: longDate() }), h('p', { text: host.moon.name(p) })),
        h('div.w-me', {}, h('button.w-user', { onclick: () => launch('settings', 'accounts') }, avatar(32), h('span', { text: S.name })),
          h('button.w-pow', { 'aria-label': 'Lock', title: 'Lock', onclick: () => lock() }, glyph('lock', 18)), power)),
      h('div.w-sright', {}, sb, main));
  };
  function powerItems() {
    return [{ t: 'Back to Noctis', i: 'back', run: () => W.hide() }, '-', { t: 'Lock', i: 'lock', k: 'Alt+L', run: () => lock() }, { t: 'Sleep', i: 'moon', run: sleep }, { t: 'Restart', i: 'refresh', run: () => powerOff(true) }, { t: 'Shut down', i: 'power', run: () => powerOff(false) }];
  }
  const avatar = size => art('user', size);
  function ago(t) {
    const m = Math.round((Date.now() - t) / 60000);
    return m < 1 ? 'Just now' : m < 60 ? m + 'm ago' : m < 1440 ? Math.round(m / 60) + 'h ago' : new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  function find(q) {
    q = q.trim().toLowerCase();
    const rank = n => { n = n.toLowerCase(); return n === q ? 0 : n.startsWith(q) ? 1 : n.includes(' ' + q) ? 2 : n.includes(q) ? 3 : 9; };
    const take = (l, name, n) => l.map(x => [rank(name(x)), x]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
    return {
      apps: take(installed(), a => a.name + ' ' + (a.words || ''), 6).map(a => ({ name: a.name, kind: a.web ? 'Web app' : 'App', icon: s => appIcon(a.id, s), run: () => launch(a.id), id: a.id })),
      settings: take(W.settingsIndex || [], s => s.name + ' ' + s.words, 5).map(s => ({ name: s.name, kind: 'System settings', icon: x => art('settings', x), run: () => launch('settings', s.page) })),
      files: take(fs.all().filter(n => !n.app), n => nameOf(n.p), 6).map(n => ({ name: nameOf(n.p), kind: typeLabel(n), path: n.p, icon: s => nodeIcon(n, s), run: () => { closePanels(); openPath(n.p); } }))
    };
  }
  PANELS.search = first => {
    const list = h('div.w-sres'), side = h('div.w-sprev');
    let rows = [], at = 0;
    const input = searchBox(first || '', () => draw());
    const field = input.querySelector('input');
    function pick(i) {
      at = clamp(i, 0, rows.length - 1);
      rows.forEach((r, k) => r.b.classList.toggle('on', k === at));
      const r = rows[at];
      if (!r) return side.replaceChildren();
      r.b.scrollIntoView({ block: 'nearest' });
      fill(side, r.x.icon(72), h('h3', { text: r.x.name }), h('small', { text: r.x.kind }), h('hr'),
        h('button.w-mi', { onclick: r.x.run }, glyph('open', 16), h('span', { text: 'Open' })),
        r.x.path && h('button.w-mi', { onclick: () => launch('explorer', dirOf(r.x.path)) }, glyph('folder', 16), h('span', { text: 'Open file location' })),
        r.x.id && h('button.w-mi', { onclick: () => { togglePin('bar', r.x.id); pick(at); } }, glyph('pin', 16), h('span', { text: S.bar.includes(r.x.id) ? 'Unpin from taskbar' : 'Pin to taskbar' })),
        r.x.id && h('button.w-mi', { onclick: () => { togglePin('start', r.x.id); pick(at); } }, glyph('pin', 16), h('span', { text: S.start.includes(r.x.id) ? 'Unpin from Start' : 'Pin to Start' })));
    }
    function draw() {
      const q = field.value.trim();
      rows = [];
      const group = (title, items, big) => items.length ? [h('h4', { text: title }), items.map(x => { const i = rows.length, b = h('button' + (big ? '.big' : ''), { onclick: x.run, onpointermove: () => { if (at !== i) pick(i); } }, x.icon(big ? 32 : 20), h('span', {}, h('b', { text: x.name }), big && h('small', { text: x.kind }))); rows.push({ b, x }); return b; })] : null;
      if (!q) {
        side.hidden = true;
        list.replaceChildren(h('h4', { text: 'Top apps' }), h('div.w-top', {}, S.start.filter(info).slice(0, 6).map(id => h('button', { onclick: () => launch(id), oncontextmenu: ctx(id) }, appIcon(id, 42), h('span', { text: info(id).name })))),
          h('h4', { text: 'Recent' }), S.recent.filter(p => fs.get(p)).slice(0, 5).map(p => h('button', { onclick: () => { closePanels(); openPath(p); } }, nodeIcon(fs.get(p), 20), h('span', {}, h('b', { text: nameOf(p) })))),
          h('h4', { text: 'Quick searches' }), [['Games', 'https://www.crazygames.com'], ['Machines', null]].map(([t, u]) => h('button', { onclick: () => u ? launch('browser', { url: u }) : launch('machines') }, glyph('search', 16), h('span', {}, h('b', { text: t })))));
        return;
      }
      side.hidden = false;
      const r = find(q), web = { name: q, kind: 'Search the web', icon: s => glyph('globe', s * .8), run: () => launch('browser', { url: q }) };
      const best = r.apps[0] || r.settings[0] || r.files[0] || web, not = x => x !== best;
      list.replaceChildren(...[group('Best match', [best], true), group('Apps', r.apps.filter(not)), group('Settings', r.settings.filter(not)), group('Documents', r.files.filter(not)), best !== web && group('Search the web', [web])].flat(3).filter(Boolean));
      pick(0);
    }
    field.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); pick(at + (e.key === 'ArrowDown' ? 1 : -1)); }
      if (e.key === 'Enter' && rows[at]) { e.preventDefault(); rows[at].x.run(); }
    });
    draw();
    setTimeout(() => field.setSelectionRange(field.value.length, field.value.length));
    return h('div.w-panel.w-find', { role: 'dialog', 'aria-label': 'Search' }, input, h('div.w-scols', {}, list, side));
  };

  const range = (g, value, label, oninput) => { const i = h('input', { type: 'range', min: '0', max: '100', value, 'aria-label': label, oninput: () => { i.style.setProperty('--v', i.value + '%'); oninput(Number(i.value)); } }); i.style.setProperty('--v', value + '%'); return h('div.w-slide', {}, g, i); };
  PANELS.quick = () => {
    const box = h('div.w-tiles');
    const isFull = () => !!document.fullscreenElement;
    function draw() {
      const s = proxyState();
      const tile = (g, label, on, run, more) => h('div.w-tile', {}, h('button' + (on ? '.on' : ''), { 'aria-pressed': on, 'aria-label': label, onclick: () => { run(); setTimeout(draw, 60); } }, glyph(g, 18), more && h('i')), h('span', { text: label }));
      box.replaceChildren(tile(s.state === 'offline' ? 'nowifi' : 'wifi', s.state === 'ready' ? 'Proxy' + (s.ms !== null ? ' ' + s.ms + ' ms' : '') : s.state === 'connecting' ? 'Connecting' : 'Connect proxy', s.state === 'ready', () => { host.startEngine().then(a => a.status.state === 'ready' ? launch('settings', 'network') : a.reconnect()).catch(e => notify({ title: 'Proxy', text: e.message, app: 'settings' })); }),
        tile('moon', 'Dark mode', S.theme === 'dark', () => setTheme(S.theme === 'dark' ? 'light' : 'dark')), tile('night', 'Night light', S.night, () => set({ night: !S.night })),
        tile('bellz', 'Do not disturb', S.dnd, () => set({ dnd: !S.dnd })), tile('full', 'Full screen', isFull(), () => isFull() ? document.exitFullscreen() : goFull()), tile('access', 'Reduce motion', !S.motion, () => set({ motion: !S.motion })));
    }
    draw();
    const g = h('button', { 'aria-label': 'Mute', onclick: () => { set({ vol: S.vol ? 0 : 60 }); closePanels(); toggle('quick'); } }, glyph(volGlyph(), 18));
    return h('div.w-panel.w-quick', { role: 'dialog', 'aria-label': 'Quick settings', tabindex: '-1', ondraw: draw }, W.nowPlaying && W.nowPlaying(), box, range(glyph('sun', 18), S.bright, 'Brightness', v => set({ bright: Math.max(10, v) })), range(g, S.vol, 'Volume', v => { set({ vol: v }); g.replaceChildren(glyph(volGlyph(), 18)); }),
      h('div.w-qfoot', {}, h('span', {}, battery ? [glyph(battery.charging ? 'bolt' : 'battery', 16), Math.round(battery.level * 100) + '%'] : PROXY[proxyState().state]), h('button.w-pow', { 'aria-label': 'All settings', title: 'All settings', onclick: () => launch('settings') }, glyph('gear', 17))));
  };
  function setTheme(t) { const pair = { bloom: 'night', night: 'bloom' }; set({ theme: t, wall: pair[S.wall] && (S.wall === 'night') !== (t === 'dark') ? pair[S.wall] : S.wall }); }
  function goFull() {
    const d = document.documentElement;
    return d.requestFullscreen ? d.requestFullscreen().catch(() => {}) : Promise.resolve();
  }
  // In full screen Chrome and Edge can hand the Windows key to the page.
  document.addEventListener('fullscreenchange', () => { if (navigator.keyboard && navigator.keyboard.lock) { if (document.fullscreenElement && shown) navigator.keyboard.lock(['MetaLeft', 'MetaRight']).catch(() => {}); else navigator.keyboard.unlock(); } });

  function calendar() {
    let at = new Date(); at.setDate(1);
    const box = h('div.w-cal');
    function draw() {
      const now = new Date(), first = new Date(at), shift = first.getDay();
      first.setDate(1 - shift);
      const ref = new Date(2023, 0, 1);
      box.replaceChildren(h('div.w-calh', {}, h('b', { text: at.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) }), h('button', { 'aria-label': 'Previous month', onclick: () => { at.setMonth(at.getMonth() - 1); draw(); } }, glyph('up', 14)), h('button', { 'aria-label': 'Next month', onclick: () => { at.setMonth(at.getMonth() + 1); draw(); } }, glyph('down', 14))),
        h('div.w-days', {}, [...Array(7)].map((_, i) => h('small', { text: new Date(ref.getTime() + i * 864e5 + 432e5).toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2) })), [...Array(42)].map((_, i) => { const d = new Date(first); d.setDate(first.getDate() + i); return h('span' + (d.toDateString() === now.toDateString() ? '.now' : d.getMonth() !== at.getMonth() ? '.off' : ''), { text: d.getDate() }); })));
    }
    draw();
    return box;
  }
  PANELS.notes = () => {
    toasts.replaceChildren();
    const list = h('div.w-notes');
    function draw() {
      fill(list, h('div.w-nhead', {}, h('b', { text: 'Notifications' }), h('button.w-tool' + (S.dnd ? '.on' : ''), { 'aria-label': 'Do not disturb', title: 'Do not disturb', onclick: () => { set({ dnd: !S.dnd }); draw(); } }, glyph('bellz', 16)), notes.length > 0 && h('button.w-btn', { text: 'Clear all', onclick: () => { notes.length = 0; trayIcons(); draw(); } })),
        notes.length ? h('div.w-nlist', {}, notes.map(n => noteCard(n, draw))) : h('p.w-empty', { text: S.dnd ? 'Do not disturb is on' : 'No new notifications' }));
    }
    draw();
    return h('div.w-panel.w-side', { role: 'dialog', 'aria-label': 'Notifications', tabindex: '-1' }, list, h('div.w-calbox', {}, h('div.w-caltop', { text: longDate() }), calendar()));
  };
  PANELS.widgets = () => {
    const p = host.moon.phase(Date.now()), next = Math.ceil(((p < .5 ? .5 : 1.5) - p) * 29.530588), s = proxyState();
    const card = (g, title, cls, ...kids) => h('section.w-wid.' + cls, {}, h('header', {}, glyph(g, 15), title), kids);
    const disk = h('div', {}, h('p', { text: 'Measuring…' }));
    usage().then(u => disk.replaceChildren(h('b', { text: bytes(u.used) + ' used' }), h('div.w-meter', {}, h('i', { style: { width: Math.max(1, u.used / u.total * 100) + '%' } })), h('small', { text: bytes(u.total - u.used) + ' free in this browser' })));
    return h('div.w-panel.w-widgets', { role: 'dialog', 'aria-label': 'Widgets', tabindex: '-1' }, h('div.w-whead', {}, h('span.w-bigtime', { text: bigTime() }), h('span', { text: longDate() })),
      h('div.w-wgrid', {}, card('moon', 'Moon tonight', 'lunar', h('div.w-moonrow', {}, h('span.w-moon', { html: host.moon.svg(p) }), h('div', {}, h('b', { text: host.moon.name(p) }), h('small', { text: Math.round((1 - Math.cos(2 * Math.PI * p)) * 50) + '% lit. Full moon in ' + next + (next === 1 ? ' day.' : ' days.') })))),
        card('sun', 'Weather', 'wx', S.wx && S.place ? h('button.w-wxmini', { onclick: () => launch('weather') }, W.skyArt(S.wx.c.weather_code, 54, !S.wx.c.is_day), h('span', {}, h('b', { text: Math.round(S.wx.c.temperature_2m) + '° in ' + S.place.name }), h('small', { text: W.skyName(S.wx.c.weather_code) }))) : h('button.w-btn', { text: 'Choose a place', onclick: () => launch('weather') })), card('clock', 'Calendar', 'cal', calendar()), card('shield', 'Proxy', 'net', h('b', { text: PROXY[s.state] }), h('small', { text: s.ms !== null && s.state === 'ready' ? s.ms + ' ms, ' + s.blocked + ' requests blocked' : 'Connects when you open a website' })),
        card('disk', 'Storage', 'disk', disk), card('pencil', 'Quick note', 'jot', h('textarea', { placeholder: 'Write something to remember', 'aria-label': 'Quick note', value: S.note, oninput: e => { S.note = e.target.value; save(); } })),
        card('star', 'Jump back in', 'jump', h('div.w-top', {}, ['cards', 'mines', 'paint', 'machines'].map(id => h('button', { onclick: () => launch(id) }, appIcon(id, 40), h('span', { text: info(id).name })))))));
  };
  async function usage() { try { const e = await navigator.storage.estimate(); return { used: e.usage || 0, total: e.quota || 1 }; } catch (e) { return { used: 0, total: 1 }; } }
  PANELS.run = () => {
    const input = h('input.w-input', { type: 'text', 'data-focus': true, 'aria-label': 'Open', autocomplete: 'off', spellcheck: 'false' });
    return h('form.w-panel.w-run', { role: 'dialog', 'aria-label': 'Run', onsubmit: e => { e.preventDefault(); const v = input.value.trim(); if (v) { closePanels(); runCommand(v) || launch('browser', { url: v }); } } },
      h('div.w-runt', {}, art('run', 16), 'Run'), h('div.w-runb', {}, art('run', 36), h('p', { text: 'Type the name of a program, folder, or website, and it will open for you.' })), h('label', {}, 'Open:', input),
      h('div.w-dfoot', {}, h('button.w-btn.pri', { type: 'submit', text: 'OK', onclick: e => e.target.form.requestSubmit() }), h('button.w-btn', { text: 'Cancel', onclick: closePanels })));
  };
  const ALIAS = { cmd: 'terminal', powershell: 'terminal', wt: 'terminal', calc: 'calculator', mspaint: 'paint', control: 'settings', msedge: 'browser', edge: 'browser', files: 'explorer', winmine: 'mines', minesweeper: 'mines', sol: 'cards', solitaire: 'cards', taskmanager: 'taskmgr', winver: 'about', vm: 'machines' };
  function runCommand(v) {
    const k = v.toLowerCase().replace(/\.exe$/, ''), id = Object.hasOwn(ALIAS, k) ? ALIAS[k] : k;
    if (id === 'about') { launch('settings', 'about'); return true; }
    const a = info(id) || installed().find(x => x.name.toLowerCase() === k);
    if (a) { launch(a.id); return true; }
    const dir = HOME.find(n => n.toLowerCase() === k);
    if (dir) { launch('explorer', '/' + dir); return true; }
    return false;
  }

  // ---------- File lists: shared by the desktop and File Explorer ----------
  let clip = { op: '', paths: [] };
  function sortNodes(list, by, dir) {
    const key = { n: n => shownName(n).toLowerCase(), m: n => n.m, s: n => fs.size(n), t: n => typeLabel(n) }[by || 'n'];
    return list.slice().sort((a, b) => (!!b.d - !!a.d) || ((x, y) => typeof x === 'number' ? x - y : x.localeCompare(y, undefined, { numeric: true }))(key(a), key(b)) * (dir || 1));
  }
  const attempt = f => { try { return f(); } catch (e) { alertBox('That didn’t work', e.message); } };
  function moveInto(dir, paths) { paths.filter(p => dirOf(p) !== dir && p !== dir).forEach(p => attempt(() => fs.move(p, fs.unique(dir, nameOf(p))))); }
  function paste(dir) {
    clip.paths.filter(p => fs.get(p)).forEach(p => attempt(() => {
      if (clip.op === 'cut') { if (dirOf(p) !== dir) fs.move(p, fs.unique(dir, nameOf(p))); return; }
      let name = nameOf(p);
      if (fs.get(join(dir, name))) { const i = name.lastIndexOf('.'); name = i > 0 ? name.slice(0, i) + ' - Copy' + name.slice(i) : name + ' - Copy'; }
      fs.copy(p, fs.unique(dir, name));
    }));
    if (clip.op === 'cut') clip = { op: '', paths: [] };
  }
  async function trash(paths) {
    if (!paths.length) return;
    if (paths.some(p => p.startsWith(BIN))) { if (await confirmBox('Delete permanently?', paths.length === 1 ? '“' + shownName(fs.get(paths[0])) + '” can’t be recovered after this.' : 'These ' + paths.length + ' items can’t be recovered after this.', 'Delete')) paths.forEach(fs.remove); return; }
    if (paths.some(p => dirOf(p) === '/')) return alertBox('This folder is part of the desktop', 'Your personal folders can’t be deleted, but you can delete what is in them.');
    paths.forEach(fs.trash);
  }
  async function emptyBin() { const l = fs.list(BIN); if (l.length && await confirmBox('Empty the Recycle Bin?', l.length + (l.length === 1 ? ' item' : ' items') + ' will be deleted permanently.', 'Empty')) l.forEach(n => fs.remove(n.p)); }
  function properties(n) {
    const row = (a, b) => [h('dt', { text: a }), h('dd', { text: b })], d = t => t ? new Date(t).toLocaleString() : 'Unknown';
    dialog({ title: shownName(n) + ' properties', node: h('div.w-props', {}, nodeIcon(n, 48), h('dl', {}, row('Type', typeLabel(n)), row('Location', winPath(n.o ? dirOf(n.o) : dirOf(n.p))), n.app ? row('Opens', (info(n.app) || { name: 'Unknown' }).name) : row('Size', bytes(fs.size(n))), n.d && row('Contains', fs.list(n.p).length + ' items'), row('Created', d(n.c)), row(n.o ? 'Deleted' : 'Modified', d(n.m)))) });
  }
  const newItems = (dir, v) => [{ t: 'Folder', i: 'folder', run: () => v.rename(fs.mkdir(fs.unique(dir, 'New folder'))) }, { t: 'Text document', i: 'file', run: () => v.rename(fs.write(fs.unique(dir, 'New text document.txt'), '')) }, { t: 'Web page', i: 'globe', run: () => v.rename(fs.write(fs.unique(dir, 'New page.html'), '<!doctype html>\n<h1>Hello</h1>\n')) }];

  // o: { dir(), items(), desktop, open(path), mode(), onselect() }
  function fileView(box, o) {
    const v = { sel: new Set(), last: null };
    box.classList.add('w-files'); box.tabIndex = 0;
    const cell = p => [...box.querySelectorAll('.w-f')].find(e => e.dataset.p === p);
    const paths = () => [...v.sel].filter(p => p[0] === '/');
    v.paths = paths;
    v.paint = () => { box.querySelectorAll('.w-f').forEach(e => { e.classList.toggle('on', v.sel.has(e.dataset.p)); e.classList.toggle('cut', clip.op === 'cut' && clip.paths.includes(e.dataset.p)); }); if (o.onselect) o.onselect(v); };
    v.pick = (p, e) => {
      const list = [...box.querySelectorAll('.w-f')].map(x => x.dataset.p);
      if (e && e.shiftKey && v.last) { const a = list.indexOf(v.last), b = list.indexOf(p); v.sel = new Set(list.slice(Math.min(a, b), Math.max(a, b) + 1)); }
      else if (e && (e.ctrlKey || e.metaKey)) { v.sel.has(p) ? v.sel.delete(p) : v.sel.add(p); v.last = p; }
      else { v.sel = new Set([p]); v.last = p; }
      v.paint();
    };
    v.draw = () => {
      const items = o.items(), have = new Set(items.map(i => i.p)), mode = o.mode();
      v.sel.forEach(p => { if (!have.has(p)) v.sel.delete(p); });
      box.dataset.mode = mode;
      const size = o.desktop ? { s: 34, m: 46, l: 72 }[S.iconSize] : { list: 18, icons: 72, tiles: 44 }[mode];
      box.replaceChildren(...(mode === 'list' && o.head ? [o.head()] : []), ...items.map(it => {
        const n = it.n, c = h('div.w-f', { 'data-p': it.p, role: 'option', title: n && !o.desktop ? shownName(n) + '\n' + typeLabel(n) + (n.d ? '' : '\n' + bytes(fs.size(n))) : null }, it.icon ? it.icon(size) : nodeIcon(n, size), h('span.w-fn', { text: it.name || shownName(n) }),
          mode === 'list' && [h('span', { text: n.m ? new Date(n.m).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' }) : '' }), h('span', { text: typeLabel(n) }), h('span', { text: n.d ? '' : bytes(fs.size(n)) })], mode === 'tiles' && h('small', { text: n.d ? 'File folder' : bytes(fs.size(n)) }));
        if (n && n.d) c.dataset.drop = n.p;
        if (it.drop) c.dataset.drop = it.drop;
        if (it.at) Object.assign(c.style, { left: it.at[0] + 'px', top: it.at[1] + 'px' });
        return c;
      }));
      if (!items.length && !o.desktop) box.append(h('p.w-empty', { text: o.none || 'This folder is empty.' }));
      v.paint();
    };
    v.open = p => { const it = o.items().find(i => i.p === p); if (it && it.open) it.open(); else o.open(p); };
    v.rename = p => setTimeout(() => {
      const n = fs.get(p), c = cell(p);
      if (!n || !c || (dirOf(p) === '/')) return;
      v.sel = new Set([p]); v.paint();
      const lab = c.querySelector('.w-fn'), full = n.app ? shownName(n) : nameOf(p);
      const input = h('input.w-rename', { type: 'text', value: full, 'aria-label': 'Name', spellcheck: 'false' });
      let done = false;
      function end(ok) {
        if (done) return; done = true;
        const val = input.value.trim(), next = join(dirOf(p), val + (n.app ? '.lnk' : ''));
        input.replaceWith(lab);
        if (!ok || val === full) return;
        if (!goodName(val)) return alertBox('Check the name', 'A name can’t be empty or contain \\ / : * ? " < > |');
        if (fs.get(next)) return alertBox('That name is taken', 'There is already an item called “' + val + '” here.');
        if (S.spots[p]) { S.spots[next] = S.spots[p]; delete S.spots[p]; save(); }
        fs.move(p, next); v.sel = new Set([next]);
      }
      input.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); });
      input.addEventListener('blur', () => end(true));
      ['pointerdown', 'dblclick'].forEach(t => input.addEventListener(t, e => e.stopPropagation()));
      lab.replaceWith(input); input.focus();
      const dot = n.d || n.app ? -1 : full.lastIndexOf('.');
      input.setSelectionRange(0, dot > 0 ? dot : full.length);
    }, 30);
    v.act = { cut: () => { clip = { op: 'cut', paths: paths() }; v.paint(); }, copy: () => { clip = { op: 'copy', paths: paths() }; v.paint(); }, paste: () => paste(o.dir()), trash: () => trash(paths()), rename: () => paths()[0] && v.rename(paths()[0]), all: () => { v.sel = new Set(o.items().map(i => i.p)); v.paint(); } };
    v.itemMenu = (x, y) => {
      const ps = paths(), n = ps.length && fs.get(ps[0]), one = v.sel.size === 1;
      if (!ps.length) { const it = o.items().find(i => v.sel.has(i.p)); return menu(x, y, [{ t: 'Open', i: 'open', run: it.open }].concat(it.menu ? it.menu() : [])); }
      if (dirOf(ps[0]) === BIN) return menu(x, y, [{ t: 'Restore', i: 'undo', run: () => ps.forEach(fs.restore) }, { t: 'Delete permanently', i: 'trash', run: () => trash(ps) }, '-', { t: 'Properties', i: 'info', run: () => properties(n) }]);
      const k = kindOf(n);
      menu(x, y, [{ row: [{ i: 'cut', t: 'Cut', run: v.act.cut }, { i: 'copy', t: 'Copy', run: v.act.copy }, { i: 'rename', t: 'Rename', off: !one, run: v.act.rename }, { i: 'trash', t: 'Delete', run: v.act.trash }] }, '-', { t: 'Open', i: 'open', k: 'Enter', run: () => ps.forEach(v.open) },
        !n.d && !n.app && { t: 'Open with', i: 'apps', sub: ['notepad', 'photos', 'media', 'paint'].filter(id => ({ notepad: 1, photos: k === 'image', paint: k === 'image', media: k === 'audio' || k === 'video' })[id]).map(id => ({ t: apps[id].name, node: appIcon(id, 16), run: () => openPath(ps[0], id) })) },
        n.d && { t: 'Open in new window', i: 'window', run: () => apps.explorer.run(n.p) }, k === 'image' && { t: 'Set as desktop background', i: 'image', run: () => set({ wall: ps[0] }) },
        n.app && S.bar.indexOf(n.app) < 0 && { t: 'Pin to taskbar', i: 'pin', run: () => togglePin('bar', n.app) }, !n.app && { t: 'Save to your computer', i: 'download', run: () => ps.forEach(exportFile) },
        { t: 'Copy as path', i: 'copy', run: () => navigator.clipboard && navigator.clipboard.writeText(ps.map(winPath).join('\n')).catch(() => {}) }, '-', { t: 'Properties', i: 'info', run: () => properties(n) }]);
    };
    // A mouse opens with a double click, a finger with one tap.
    let tapped = 0;
    box.addEventListener('dblclick', e => { const c = e.target.closest('.w-f'); if (c && Date.now() - tapped > 900) v.open(c.dataset.p); });
    box.addEventListener('click', e => { const c = e.pointerType === 'touch' && e.target.closest('.w-f'); if (c && !e.target.closest('input')) { tapped = Date.now(); v.open(c.dataset.p); } });
    box.addEventListener('contextmenu', e => {
      if (e.target.closest('input')) return;
      e.preventDefault();
      const c = e.target.closest('.w-f');
      if (c) { if (!v.sel.has(c.dataset.p)) v.pick(c.dataset.p); return v.itemMenu(e.clientX, e.clientY); }
      v.sel.clear(); v.paint(); o.menu(e.clientX, e.clientY, v);
    });
    box.addEventListener('keydown', e => {
      if (e.target !== box) return;
      const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey, list = [...box.querySelectorAll('.w-f')], i = list.findIndex(x => x.dataset.p === v.last);
      const run = mod && k === 'c' ? v.act.copy : mod && k === 'x' ? v.act.cut : mod && k === 'v' ? v.act.paste : mod && k === 'a' ? v.act.all : k === 'delete' ? v.act.trash : k === 'f2' ? v.act.rename : k === 'enter' ? () => [...v.sel].forEach(v.open) : null;
      if (run) { e.preventDefault(); return run(); }
      if (e.altKey || mod) return;
      if (/^arrow/.test(k) && list.length) {
        e.preventDefault();
        if (i < 0) return v.pick(list[0].dataset.p);
        const a = list[i].getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2, dir = k.slice(5);
        let best = null, bd = 1e9;
        list.forEach(x => { const r = x.getBoundingClientRect(), dx = r.left + r.width / 2 - ax, dy = r.top + r.height / 2 - ay, f = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy, s = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx); if (f > 4 && f + s * 3 < bd) { bd = f + s * 3; best = x; } });
        if (best) { v.pick(best.dataset.p); best.scrollIntoView({ block: 'nearest' }); }
      } else if (k.length === 1) { const hit = list.slice(i + 1).concat(list.slice(0, i + 1)).find(x => x.querySelector('.w-fn').textContent.toLowerCase().startsWith(k)); if (hit) { v.pick(hit.dataset.p); hit.scrollIntoView({ block: 'nearest' }); } }
    });
    // One pointer handler does selecting, the selection box and moving items.
    box.addEventListener('pointerdown', e => {
      if (e.button || e.target.closest('input,button')) return;
      const c = e.target.closest('.w-f'), r0 = box.getBoundingClientRect();
      if (e.target === box && e.clientX > r0.left + box.clientWidth) return;      // the scrollbar
      box.focus({ preventScroll: true });
      const sx = e.clientX, sy = e.clientY, plain = !(e.ctrlKey || e.shiftKey || e.metaKey);
      if (c && (!v.sel.has(c.dataset.p) || !plain)) v.pick(c.dataset.p, e);
      if (!c && plain) { v.sel.clear(); v.paint(); }
      if (e.pointerType === 'touch') return;
      let g = null, over = null, base = new Set(v.sel);
      const move = ev => {
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (!g && Math.hypot(dx, dy) < 6) return;
        if (!g) {
          g = c ? h('div.w-carry', {}, [...v.sel].slice(0, 3).map(p => cell(p).querySelector('.w-i').cloneNode(true)), v.sel.size > 1 && h('b', { text: v.sel.size })) : h('div.w-lasso');
          root.append(g); root.classList.add('drag');
        }
        if (c) {
          g.style.transform = `translate(${ev.clientX - 24}px,${ev.clientY - 24}px)`;
          const t = document.elementFromPoint(ev.clientX, ev.clientY), d = t && t.closest('[data-drop]');
          if (over !== d) { if (over) over.classList.remove('over'); over = d; if (d && !v.sel.has(d.dataset.p)) d.classList.add('over'); }
        } else {
          const x = Math.min(sx, ev.clientX), y = Math.min(sy, ev.clientY), w = Math.abs(dx), ht = Math.abs(dy);
          Object.assign(g.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: ht + 'px' });
          v.sel = new Set(base);
          box.querySelectorAll('.w-f').forEach(f => { const q = f.getBoundingClientRect(); if (q.left < x + w && q.right > x && q.top < y + ht && q.bottom > y) v.sel.add(f.dataset.p); });
          v.paint();
        }
      };
      const up = ev => {
        removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
        root.classList.remove('drag');
        if (over) over.classList.remove('over');
        if (!g) { if (c && plain) v.pick(c.dataset.p); return; }
        g.remove();
        if (!c || ev.type === 'pointercancel') return;
        const to = over && over.dataset.drop, ps = paths();
        if (to === BIN) trash(ps);
        else if (to && !v.sel.has(to) && ps.some(p => dirOf(p) !== to)) moveInto(to, ps);
        else if (o.place && over === box) o.place(v, ev.clientX - sx, ev.clientY - sy);
      };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
    // Files dropped from the computer.
    box.addEventListener('dragover', e => { e.preventDefault(); box.classList.add('over'); });
    box.addEventListener('dragleave', () => box.classList.remove('over'));
    box.addEventListener('drop', e => { e.preventDefault(); box.classList.remove('over'); const d = o.dir(); if (d !== BIN && d !== '/' && e.dataTransfer.files.length) importFiles(d, e.dataTransfer.files); });
    return v;
  }

  // ---------- The desktop itself ----------
  let deskBox, deskView;
  function deskItems() {
    const [cw, ch] = { s: [90, 84], m: [96, 102], l: [116, 128] }[S.iconSize], rows = Math.max(1, Math.floor((stage.clientHeight - BAR - 8) / ch)), cols = Math.max(1, Math.floor(stage.clientWidth / cw));
    const list = [{ p: '::pc', name: 'This PC', icon: s => art('pc', s), open: () => launch('explorer', '/') }, { p: '::bin', name: 'Recycle Bin', icon: s => art(fs.list(BIN).length ? 'bin-full' : 'bin', s), drop: BIN, open: () => launch('explorer', BIN), menu: () => [{ t: 'Empty Recycle Bin', i: 'trash', off: !fs.list(BIN).length, run: emptyBin }] },
      { p: '::noctis', name: 'Original Noctis', icon: s => art('noctis', s), open: () => W.hide() }].concat(fs.list('/Desktop').sort((a, b) => a.c - b.c || !!b.app - !!a.app).map(n => ({ p: n.p, n })));
    const used = new Set(), key = (c, r) => c + ',' + r;
    list.forEach(i => { const s = S.spots[i.p]; if (s && s[0] < cols && s[1] < rows && !used.has(key(...s))) { used.add(key(...s)); i.spot = s; } });
    let c = 0, r = 0;
    list.forEach(i => { if (!i.spot) { while (used.has(key(c, r))) { if (++r >= rows) { r = 0; c++; } } used.add(key(c, r)); i.spot = [c, r]; } i.at = [4 + i.spot[0] * cw, 6 + i.spot[1] * ch]; });
    deskItems.grid = { cw, ch, rows, cols };
    return S.icons ? list : [];
  }
  function deskMenu(x, y, v) {
    menu(x, y, [{ t: 'View', i: 'view', sub: [...[['l', 'Large icons'], ['m', 'Medium icons'], ['s', 'Small icons']].map(([k, t]) => ({ t, on: S.iconSize === k, run: () => { set({ iconSize: k, spots: {} }); v.draw(); } })), '-', { t: 'Show desktop icons', on: S.icons, run: () => { set({ icons: !S.icons }); v.draw(); } }] },
      { t: 'Auto arrange', i: 'sort', run: () => { set({ spots: {} }); v.draw(); } }, { t: 'Refresh', i: 'refresh', run: () => { v.draw(); play(deskBox, [{ opacity: 0 }, { opacity: 1 }], 200); } }, '-',
      { t: 'Paste', i: 'paste', k: 'Ctrl+V', off: !clip.paths.length, run: () => paste('/Desktop') }, { t: 'Add files from your computer', i: 'upload', run: () => pickFromDevice('/Desktop') }, { t: 'New', i: 'plus', sub: newItems('/Desktop', v) }, '-',
      { t: 'Display settings', i: 'monitor', run: () => launch('settings', 'display') }, { t: 'Personalize', i: 'palette', run: () => launch('settings', 'personal') }, '-', { t: 'Open in Terminal', i: 'key', run: () => apps.terminal.run('/Desktop') }]);
  }

  // ---------- Lock, power ----------
  let lockBox = null;
  function lock(quiet) {
    closePanels(); if (tv) taskView(false);
    if (lockBox) return;
    const open = () => {
      if (!lockBox || lockBox.classList.contains('ask')) return;
      lockBox.classList.add('ask');
      setTimeout(() => lockBox && lockBox.querySelector('.w-signin').focus(), 50);
    };
    const enter = () => { const b = lockBox; lockBox = null; b.classList.add('gone'); if (!quiet) chime('start'); quiet = false; setTimeout(() => b.remove(), 420); layer.inert = false; if (front) front.el.focus({ preventScroll: true }); };
    lockBox = h('div.w-lock', { tabindex: '-1', onclick: open, onkeydown: e => { e.stopPropagation(); if (e.key === 'Escape' && lockBox) return lockBox.classList.remove('ask'); if (e.target === lockBox) { e.preventDefault(); open(); } } },
      sky(), h('div.w-lockt', {}, h('div.w-bigtime', { text: bigTime() }), h('div', { text: longDate() })), h('div.w-locku', {}, avatar(104), h('h2', { text: S.name }), h('button.w-signin', { text: 'Sign in', onclick: e => { e.stopPropagation(); enter(); } })),
      h('div.w-locks', {}, glyph('wifi', 20), battery && glyph('battery', 22), h('button', { 'aria-label': 'Back to Noctis', title: 'Back to Noctis', onclick: e => { e.stopPropagation(); W.hide(); } }, glyph('power', 20))));
    layer.inert = true;
    root.append(lockBox);
    lockBox.focus();
  }
  const ring = () => h('div.w-ring', { role: 'progressbar', 'aria-label': 'Loading' });   // a moon going through its phases
  async function boot() {
    const b = h('div.w-boot', {}, ring(), h('p.w-word', { text: 'noctis' }));
    root.append(b);
    await wait(S.motion ? 1500 : 300);
    if (firstRun && !S.setup) setup(); else if (S.lockOn) lock();
    b.classList.add('gone');
    setTimeout(() => b.remove(), 400);
    if (!S.lockOn) chime('start');
  }
  // ---------- First start ----------
  function setup() {
    let step = 0;
    const box = h('div.w-setup', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Set up Noctis OS' }), inner = h('div'), moon = sky();
    const name = h('input', { type: 'text', maxlength: '24', placeholder: 'Your name', 'aria-label': 'Your name', autocomplete: 'off', spellcheck: 'false', onkeydown: e => { e.stopPropagation(); if (e.key === 'Enter') next(); } });
    const steps = [
      () => [h('h1', { text: 'Hello.' }), h('p', { text: 'This is Noctis OS, a whole desktop inside your browser. What should it call you?' }), name],
      () => [h('h1', { text: 'Make it yours.' }), h('p', { text: 'Pick a sky. Windows and menus take their colors from it.' }), h('div.w-skies', {}, ['live-midnight', 'live-aurora', 'live-ember', 'scene-dusk', 'scene-pine', 'scene-silver'].map(id => { const w = WALLS.find(x => x.id === id); return h('button' + (S.wall === id ? '.on' : ''), { 'aria-label': w.name, title: w.name, onclick: () => { set({ wall: id }); draw(); } }, h('img', { src: w.small, alt: '' })); })),
        h('div.w-row', {}, [['dark', 'Dark'], ['light', 'Light']].map(([k, n]) => h('button.w-chip' + (S.theme === k ? '.on' : ''), { text: n, onclick: () => { set({ theme: k }); draw(); } })))],
      () => [h('h1', { text: 'All set' + (S.name !== 'User' ? ', ' + S.name : '') + '.' }), h('p', { text: 'The moon in the dock opens Start. Right-click almost anything for more. Your files and settings stay in this browser.' })]
    ];
    function draw() { fill(inner, steps[step](), h('div.w-row', {}, h('button.w-signin', { text: step === 2 ? 'Start using Noctis OS' : 'Next', onclick: next }), step === 0 && h('button.w-skip', { text: 'Skip setup', onclick: done }))); if (step === 0) setTimeout(() => name.focus()); }
    function next() { if (step === 0) { const v = name.value.trim().replace(/[\\/:*?"<>|]/g, ''); if (v) set({ name: v }); } if (step === 2) return done(); step++; draw(); play(inner, [{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }], 480); }
    function done() { set({ setup: true }); box.classList.add('gone'); chime('start'); layer.inert = false; setTimeout(() => box.remove(), 500); }
    layer.inert = true; box.append(moon || '', inner); draw(); root.append(box);
  }

  // ---------- Screen saver ----------
  let saver = null;
  function idleCheck() {
    const after = S.idle === undefined ? 10 : S.idle, a = document.activeElement;
    if (!after || !shown || saver || lockBox || document.hidden || document.fullscreenElement || Date.now() - lastInput < after * 60000) return;
    if (a && a.tagName === 'IFRAME' || wins.some(w => visible(w) && w.el.querySelector('iframe')) || [...media].some(m => !m.paused)) return;
    saverOn();
  }
  function saverOn() {
    const at = Date.now(), off = e => { if (e.type === 'pointermove' && Date.now() - at < 800) return; ['pointermove', 'pointerdown', 'keydown'].forEach(k => removeEventListener(k, off, true)); e.preventDefault(); e.stopPropagation(); const s = saver; saver = null; lastInput = Date.now(); if (S.lockOn) lock(true); s.classList.add('gone'); setTimeout(() => s.remove(), 600); };
    saver = h('div.w-saver', {}, h('div', {}, h('span', { html: host.moon.svg(host.moon.phase(Date.now())) }), h('div.w-bigtime', { text: bigTime() }))); root.append(saver);
    ['pointermove', 'pointerdown', 'keydown'].forEach(k => addEventListener(k, off, true));
  }

  W.uptime = () => { const m = Math.floor((Date.now() - startedAt) / 60000); return m < 1 ? 'less than a minute' : m < 60 ? m + (m === 1 ? ' minute' : ' minutes') : Math.floor(m / 60) + ' h ' + m % 60 + ' min'; };
  W.deviceName = () => { const u = navigator.userAgent, os = /Windows/.test(u) ? 'Windows' : /iPhone|iPad/.test(u) ? 'iOS' : /Mac/.test(u) ? 'a Mac' : /Android/.test(u) ? 'Android' : /CrOS/.test(u) ? 'a Chromebook' : /Linux/.test(u) ? 'Linux' : 'this device'; return (/Edg\//.test(u) ? 'Edge' : /Firefox/.test(u) ? 'Firefox' : /Chrome/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : 'a browser') + ' for ' + os; };
  W.gpu = () => { try { const g = document.createElement('canvas').getContext('webgl'), x = g.getExtension('WEBGL_debug_renderer_info'), r = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); return (r.match(/ANGLE \([^,]+, ([^,]+?)(?: \(0x[^)]*\))?(?: Direct3D.*)?,/) || [0, r])[1]; } catch (e) { return 'Not reported by this browser'; } };
  function sleep() {
    const b = h('div.w-boot', { tabindex: '0', onclick: wake, onkeydown: wake });
    function wake(e) { e.stopPropagation(); lock(); b.remove(); }
    closePanels(); root.append(b); b.focus();
  }
  async function powerOff(again) {
    closePanels();
    for (const w of wins.slice()) { await close(w); if (wins.includes(w)) return; }   // an app may ask to save first
    const b = h('div.w-boot.w-off', {}, ring(), h('p', { text: again ? 'Restarting' : 'Shutting down' }));
    root.append(b);
    await wait(S.motion ? 1300 : 300);
    desks = ['Desktop 1']; desk = 0;
    if (again) { boot(); setTimeout(() => b.remove(), 60); } else { b.remove(); W.hide(); W.fresh = true; host.choose(); }
  }

  // ---------- Keyboard ----------
  let metaAlone = false;
  function onKey(e) {
    if (!shown || lockBox) return;
    const k = e.key.toLowerCase();
    if (e.key === 'Meta') { metaAlone = true; return; }
    metaAlone = false;
    if (e.key === 'Escape') { if (menus.length) return closeMenus(); if (panel) return closePanels(); if (tv) return taskView(false); endAssist(); return; }
    if (e.ctrlKey && !e.altKey && e.code === 'Space') { e.preventDefault(); return toggle('start'); }
    if (e.ctrlKey && e.altKey && k === 'arrowdown') { e.preventDefault(); return taskView(); }
    if (e.ctrlKey && e.shiftKey && k === 'escape') { e.preventDefault(); return launch('taskmgr'); }
    if (!(e.altKey || e.metaKey) || e.ctrlKey) return;
    const f = front && front.state !== 'min' ? front : null;
    const run = { e: () => apps.explorer.run(), d: peekDesktop, l: () => lock(), i: () => launch('settings'), r: () => toggle('run'), s: () => toggle('search'), a: () => toggle('quick'), n: () => toggle('notes'), w: () => toggle('widgets'), x: quickLinks, m: () => wins.filter(visible).forEach(minimize), q: () => f && close(f), tab: () => taskView(),
      arrowleft: () => f && snapTo(f, HALF.l, REST.l), arrowright: () => f && snapTo(f, HALF.r, REST.r), arrowup: () => f && setMax(f), arrowdown: () => f && (f.state === 'max' || f.state === 'snap' ? toggleMax(f) : minimize(f)) }[k];
    if (run) { e.preventDefault(); e.stopPropagation(); run(); }
  }
  function onKeyUp(e) { if (e.key === 'Meta' && metaAlone && shown && !lockBox) { metaAlone = false; toggle('start'); } }
  function quickLinks() {
    const r = taskbar.querySelector('[data-p=start]').getBoundingClientRect(), go = (t, i, id, arg) => ({ t, i, run: () => launch(id, arg) });
    closePanels();
    const m = menu(r.left, r.top, [go('Installed apps', 'apps', 'settings', 'apps'), go('System', 'monitor', 'settings', 'about'), go('Network', 'wifi', 'settings', 'network'), go('Terminal', 'key', 'terminal'), '-', go('Task Manager', 'chart', 'taskmgr'), go('Settings', 'gear', 'settings'), go('File Explorer', 'folder', 'explorer'), { t: 'Search', i: 'search', run: () => toggle('search') }, { t: 'Run', i: 'open', run: () => toggle('run') }, '-', { t: 'Shut down or leave', i: 'power', sub: powerItems() }, { t: 'Desktop', i: 'window', run: peekDesktop }]);
    m.style.top = r.top - m.offsetHeight - 8 + 'px';
  }

  // ---------- Start up ----------
  const warmth = h('div.w-warm'), dimmer = h('div.w-dim');
  function build() {
    strip = h('div.w-strip', { onpointermove: e => { if (e.pointerType !== 'mouse' || !S.motion) return; strip.classList.add('wave'); for (const b of strip.children) { const r = b.getBoundingClientRect(), k = Math.max(0, 1 - Math.abs(e.clientX - r.left - r.width / 2) / 110), q = k * k * (3 - 2 * k); b.firstChild.style.transform = q ? `translateY(${-9 * q}px) scale(${1 + .3 * q})` : ''; } }, onpointerleave: () => { strip.classList.remove('wave'); for (const b of strip.children) b.firstChild.style.transform = ''; } });
    tray = h('button.w-trayb', { 'data-p': 'quick', 'aria-label': 'Quick settings', 'aria-expanded': 'false', onclick: () => toggle('quick') });
    clockBtn = h('button.w-clock', { 'data-p': 'notes', 'aria-label': 'Clock and notifications', 'aria-expanded': 'false', onclick: () => toggle('notes') });
    moonBtn = h('button.w-weather', { 'data-p': 'widgets', 'aria-label': 'Widgets', 'aria-expanded': 'false', onclick: () => toggle('widgets') });
    const startB = h('button.w-tb.w-go', { 'data-p': 'start', 'aria-label': 'Start', title: 'Start', 'aria-expanded': 'false', onclick: () => toggle('start'), oncontextmenu: e => { e.preventDefault(); quickLinks(); } }, art('start', 30));
    taskbar = h('nav.w-bar', { 'aria-label': 'Taskbar', oncontextmenu: e => { if (e.defaultPrevented) return; e.preventDefault(); const m = menu(e.clientX, e.clientY, [{ t: 'Task Manager', i: 'chart', run: () => launch('taskmgr') }, { t: 'Taskbar settings', i: 'gear', run: () => launch('settings', 'personal') }]); m.style.top = root.clientHeight - BAR - m.offsetHeight - 6 + 'px'; } },
      moonBtn, h('div.w-mid', {}, startB, h('button.w-tb.w-find1', { 'data-p': 'search', 'aria-label': 'Search', title: 'Search', 'aria-expanded': 'false', onclick: () => toggle('search') }, glyph('search', 20)),
        h('button.w-tb', { 'aria-label': 'Task view', title: 'Task view', onclick: () => taskView() }, h('span.w-tvicon', {}, glyph('taskview', 21))), h('hr'), strip),
      h('div.w-tray', {}, tray, clockBtn, h('button.w-peekd', { 'aria-label': 'Show desktop', title: 'Show desktop', onclick: peekDesktop })));
    layer = h('div.w-layer'); toasts = h('div.w-toasts', { 'aria-live': 'polite' });
    deskBox = h('div.w-desk', { 'data-drop': '/Desktop', role: 'listbox', 'aria-label': 'Desktop' });
    stage = h('div.w-stage', {}, h('div.w-wall', {}, videoWall(), liveWall()), deskBox, layer);
    root = h('div', { id: 'w11', hidden: true }, stage, taskbar, toasts, warmth, dimmer);
    root.addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea,iframe') && !e.defaultPrevented) e.preventDefault(); });
    document.body.append(root);
    deskView = fileView(deskBox, {
      desktop: true, dir: () => '/Desktop', items: deskItems, mode: () => 'desk', open: p => openPath(p), menu: deskMenu,
      place(v, dx, dy) {
        const g = deskItems.grid, items = deskItems(), moving = items.filter(i => v.sel.has(i.p)), taken = new Set(items.filter(i => !v.sel.has(i.p)).map(i => i.spot + ''));
        items.forEach(i => { S.spots[i.p] = i.spot; });
        moving.forEach(i => { const s = [clamp(Math.round((i.at[0] + dx - 4) / g.cw), 0, g.cols - 1), clamp(Math.round((i.at[1] + dy - 6) / g.ch), 0, g.rows - 1)]; if (!taken.has(s + '')) { S.spots[i.p] = s; taken.add(s + ''); } });
        save(); v.draw();
      }
    });
    fs.watch(() => deskView.draw());
    root.addEventListener('pointerdown', e => {
      const t = e.target; tapX = e.clientX; tapY = e.clientY; tapAt = Date.now();
      if (!t.closest('.w-menu')) closeMenus();
      if (panel && !panel.contains(t) && !t.closest('.w-menu,.w-bar,.w-shade')) closePanels();
      if (!t.closest('.w-peek,.w-tb')) hidePeek();
      if (assistBox && !assistBox.contains(t)) endAssist();
      if (t.closest('.w-desk') && front) { front = null; wins.forEach(w => w.el.classList.remove('on')); renderBar(); }
    }, true);
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('keyup', onKeyUp, true);
    // A click inside a website never reaches this page, so notice when a frame takes the focus.
    let was = null;
    setInterval(() => {
      if (!shown) return;
      const a = document.activeElement;
      if (a !== was && a && a.tagName === 'IFRAME') { const w = wins.find(x => x.el.contains(a)); if (w) { closePanels(); focus(w, true); } }
      was = a;
    }, 200);
    setInterval(() => { if (shown && !document.hidden) tickClock(); }, 1000);
    addEventListener('noctis-proxy', trayIcons);
    ['pointermove', 'pointerdown', 'keydown', 'wheel'].forEach(k => root.addEventListener(k, () => { lastInput = Date.now(); }, { capture: true, passive: true }));
    setInterval(idleCheck, 10000);
    addEventListener('resize', () => {
      if (!shown) return;
      const a = area();
      wins.forEach(w => { const s = w.state === 'min' ? w.was : w.state; if (s === 'max') place(w, { x: 0, y: 0, w: a.w, h: a.h }); else if (s === 'snap') place(w, zone(w.frac)); else place(w, fitRect(w.now)); });
      deskView.draw(); if (tv) taskView(false);
    });
  }
  let ready = null;
  W.show = async function (h0) {
    host = h0;
    if (!ready) { build(); ready = fs.start(); W.fresh = true; }
    shown = true;
    document.documentElement.dataset.desk = 'on';
    root.hidden = false;
    apply();
    if (W.fresh) { W.fresh = false; boot(); }
    await ready;
    apply(); renderBar(); deskView.draw();
    if (W.weather && S.place) { const go = () => { if (!document.hidden) W.weather().then(W.tick, () => {}); }; go(); clearInterval(W.wxTimer); W.wxTimer = setInterval(go, 9e5); }
  };
  W.hide = function () {
    closePanels(); if (lockBox) { lockBox.remove(); lockBox = null; layer.inert = false; }
    shown = false; root.hidden = true;
    delete document.documentElement.dataset.desk;
    host.closed();
  };
  Object.assign(W, { pinHome, h, fill, glyph, art, clamp, bytes, S, set, save, watchers, WALLS, ACCENTS, media, audio, chime, fs, dirOf, nameOf, extOf, join, HOME, BIN, KINDS, kindOf, typeLabel, shownName, nodeIcon, winPath, apps, app, info, appIcon, installed, uninstall, launch, openPath, exportFile, importFiles, pickFromDevice,
    menu, dialog, alertBox, confirmBox, promptBox, pickFile, notify, wins, openWin, focus, close, fileView, sortNodes, newItems, emptyBin, setTheme, goFull, usage, proxyState, PROXY, timeStr, longDate, avatar, play, onKey, runCommand, ago, togglePin, renderBar, range, closePanels, powerOff, lock, clipHas: () => clip.paths.length > 0, host: () => host });
})();
