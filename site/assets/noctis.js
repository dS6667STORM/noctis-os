/* Noctis shell. Scramjet is the only proxy engine. */
(function () {
  'use strict';

  // ---------- Small helpers ----------
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var root = document.documentElement;
  var mem = Object.create(null);
  var store = {
    get: function (k) { try { var v = localStorage.getItem(k); if (v !== null) return v; } catch (e) {} return k in mem ? mem[k] : null; },
    set: function (k, v) { mem[k] = String(v); try { localStorage.setItem(k, v); } catch (e) {} },
    del: function (k) { delete mem[k]; try { localStorage.removeItem(k); } catch (e) {} }
  };
  function el(tag, props) {
    var n = document.createElement(tag);
    if (tag === 'button') n.type = 'button';
    for (var k in props) {
      if (k === 'class') n.className = props[k];
      else if (k === 'text') n.textContent = props[k];
      else if (k === 'html') n.innerHTML = props[k];          // only ever fixed markup from this file
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), props[k]);
      else n.setAttribute(k, props[k]);
    }
    for (var i = 2; i < arguments.length; i++) if (arguments[i]) n.append(arguments[i]);
    return n;
  }
  function icon(name) { return '<svg aria-hidden="true"><use href="#i-' + name + '"/></svg>'; }
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toast.tm);
    toast.tm = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }

  // ---------- Apps ----------
  // n: name, u: address, c: colour behind the letter until the logo arrives, d: domain to take the logo from
  var GROUPS = [
    { title: 'AI', items: [
      { n: 'ChatGPT', u: 'https://chatgpt.com', c: '#0f8f70' },
      { n: 'Grok', u: 'https://grok.com', c: '#222', dark: 1 },
      { n: 'Gemini', u: 'https://gemini.google.com', c: '#3f77e0' },
      { n: 'Claude', u: 'https://claude.ai', c: '#c96442' }
    ] },
    { title: 'Social', items: [
      { n: 'Discord', u: 'https://discord.com/app', c: '#5865f2' },
      { n: 'X', u: 'https://x.com', c: '#111', dark: 1 },
      { n: 'Reddit', u: 'https://reddit.com', c: '#e8450a' },
      { n: 'Instagram', u: 'https://instagram.com', c: '#cf3377' },
      { n: 'TikTok', u: 'https://tiktok.com', c: '#111', dark: 1 },
      { n: 'WhatsApp', u: 'https://web.whatsapp.com', c: '#1b9e50', d: 'whatsapp.com' },
      { n: 'Telegram', u: 'https://web.telegram.org', c: '#2488c4', d: 'telegram.org' }
    ] },
    { title: 'Watch and listen', items: [
      { n: 'YouTube', u: 'https://youtube.com', c: '#e3141c' },
      { n: 'Netflix', u: 'https://netflix.com', c: '#b20710' },
      { n: 'Twitch', u: 'https://twitch.tv', c: '#8344e8' },
      { n: 'Spotify', u: 'https://open.spotify.com', c: '#178a44', d: 'spotify.com' },
      { n: 'Crunchyroll', u: 'https://www.crunchyroll.com', c: '#dd6414' },
      { n: 'SoundCloud', u: 'https://soundcloud.com', c: '#e64a00' }
    ] },
    { title: 'Games', items: [
      { n: 'Roblox', u: 'https://roblox.com', c: '#33373d' },
      { n: 'GeForce Now', u: 'https://play.geforcenow.com', c: '#558500', d: 'nvidia.com' },
      { n: 'Xbox Cloud', u: 'https://www.xbox.com/play', c: '#107c10' },
      { n: 'PS5', u: 'https://www.playstation.com', c: '#0064b5' },
      { n: 'Krunker', u: 'https://krunker.io', c: '#a87400' },
      { n: '1v1.lol', u: 'https://1v1.lol', c: '#2d6fb8' },
      { n: 'CrazyGames', u: 'https://www.crazygames.com', c: '#6842ff' },
      { n: 'Poki', u: 'https://poki.com', c: '#0079b8' },
      { n: 'Steam', u: 'https://store.steampowered.com', c: '#1b3b59' }
    ] },
    { title: 'Tools', items: [
      { n: 'GitHub', u: 'https://github.com', c: '#24292f' },
      { n: 'VS Code', u: 'https://vscode.dev', c: '#0072b8' },
      { n: 'Notion', u: 'https://notion.so', c: '#333' },
      { n: 'Figma', u: 'https://figma.com', c: '#a04ae0' },
      { n: 'Photopea', u: 'https://photopea.com', c: '#138471' },
      { n: 'Google Drive', u: 'https://drive.google.com', c: '#1a73e8' },
      { n: 'Gmail', u: 'https://mail.google.com', c: '#c5372c' }
    ] },
    { title: 'Machines', items: window.NoctisVM.LIST.map(function (v) { return { n: v.name, u: 'app:vm/' + v.id, c: v.color, vm: 1 }; }) },
    { title: 'Noctis', items: [
      { n: 'Noctis OS', u: 'app:desktop', i: 'desk' },
      { n: 'All machines', u: 'app:machines', i: 'vm' },
      { n: 'Proxy', u: 'app:proxy', i: 'shield' },
      { n: 'Settings', u: 'app:settings', i: 'gear' },
      { n: 'Wallpapers', u: 'app:wallpapers', i: 'image' },
      { n: 'Wallpaper Engine', u: 'app:wallpaper-engine', i: 'image' },
      { n: 'Music', u: 'app:music', i: 'music' },
      { n: 'Noctis Games', u: 'app:games', i: 'cards' }
    ] }
  ];
  var APPS = [].concat.apply([], GROUPS.map(function (g) { return g.items; }));
  var INTERNAL = {
    'app:home': { title: 'Home', icon: 'home', build: buildHome },
    'app:desktop': { title: 'Noctis OS', icon: 'desk' },          // opens over Noctis instead of in a tab, see visit()
    'app:music': { title: 'Music', icon: 'music', desk: 'music' },                               // these three are Noctis OS apps
    'app:games': { title: 'Noctis Games', icon: 'cards', desk: 'games' },
    'app:wallpaper-engine': { title: 'Wallpaper Engine', icon: 'image', desk: 'wallpaper-engine' },
    'app:settings': { title: 'Settings', icon: 'gear', build: buildSettings },
    'app:wallpapers': { title: 'Wallpapers', icon: 'image', build: buildWallpapers },
    'app:machines': { title: 'Machines', icon: 'vm', build: function (t) { return NoctisVM.library(function (id) { go('app:vm/' + id, t); }, desktopCard()); } },
    'app:proxy': { title: 'Proxy', icon: 'shield', build: buildProxy }
  };
  window.NoctisVM.LIST.map(function (v) { return [v.id, v.name]; }).concat([['own', 'Your machine']]).forEach(function (v) {
    INTERNAL['app:vm/' + v[0]] = { title: v[1], icon: 'vm', build: function (t) {
      var m = NoctisVM.machine(v[0], function () { go('app:machines', t); });
      t.dispose = m.dispose;
      return m.node;
    } };
  });

  var pins;
  try { pins = JSON.parse(store.get('zc_pins')); } catch (e) {}
  if (!Array.isArray(pins)) pins = ['YouTube', 'Discord', 'ChatGPT', 'Spotify', 'TikTok', 'Reddit', 'Twitch', 'GitHub'];
  function pinnedApps() {
    return pins.map(function (n) { return APPS.find(function (a) { return a.n === n; }); }).filter(Boolean);
  }
  function togglePin(app) {
    var i = pins.indexOf(app.n);
    if (i < 0) pins.push(app.n); else pins.splice(i, 1);
    store.set('zc_pins', JSON.stringify(pins));
    renderPins();
    tabs.forEach(function (t) { if (t.url === 'app:home') fillQuick(t.page); });
  }

  function hostOf(url) { try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }

  // Which logo address worked for a domain, so later copies of an icon never repeat a failed lookup.
  var logoFor = Object.create(null);
  function tile(name, host, color) {
    var box = el('span', { class: 'tile', 'aria-hidden': 'true', text: (name || host || '?').charAt(0).toUpperCase() });
    if (color) box.style.setProperty('--c', color);
    if (!host || logoFor[host] === '') return box;
    var tries = logoFor[host] ? [logoFor[host]] : [
      'https://www.google.com/s2/favicons?sz=64&domain=' + encodeURIComponent(host),
      'https://icons.duckduckgo.com/ip3/' + encodeURIComponent(host) + '.ico'
    ];
    var img = el('img', { alt: '', decoding: 'async', referrerpolicy: 'no-referrer' });
    function next() {
      if (!tries.length) { logoFor[host] = ''; img.remove(); return; }
      img.src = tries.shift();
    }
    img.addEventListener('error', next);
    img.addEventListener('load', function () {
      if (img.naturalWidth <= 16 && tries.length) return next();   // Google's stand-in globe is 16px
      logoFor[host] = img.src; box.classList.add('ok');
    });
    next();
    box.append(img);
    return box;
  }
  function appTile(app) {
    if (app.i) return el('span', { class: 'tile', html: icon(app.i) });
    var box = tile(app.n, app.d || hostOf(app.u), app.c);
    if (app.vm) box.classList.add('os');
    if (app.dark) box.classList.add('dark');
    return box;
  }
  function appButton(app, onopen) {
    return el('button', {
      onpointerenter: function () { if (window.LumenScramjet && !app.i && !app.vm && !isExternal(app.u)) LumenScramjet.warm(app.u); },
      oncontextmenu: function (e) { appMenu(app, e, onopen); },
      onclick: function (e) { onopen && onopen(); openApp(app, e.ctrlKey || e.metaKey); },
      onauxclick: function (e) { if (e.button === 1) { e.preventDefault(); onopen && onopen(); openApp(app, true); } }
    }, appTile(app), el('span', { text: app.n }));
  }
  function appRow(app, onopen) {
    var on = pins.indexOf(app.n) >= 0;
    var pin = !app.i && el('button', {
      class: 'pin' + (on ? ' on' : ''), 'aria-label': 'Pin ' + app.n, 'aria-pressed': on, title: 'Pin to the side bar', html: icon('pin'),
      onclick: function () { togglePin(app); var o = pin.classList.toggle('on'); pin.setAttribute('aria-pressed', o); }
    });
    return el('div', { class: 'row' }, appButton(app, onopen), pin);
  }
  function openApp(app, newTab) {
    if (app.u === 'app:desktop') return openDesktop();
    var t = active();
    if (newTab) { if (isExternal(app.u)) return openExternal(app.u); t = createTab(); if (!t) return; }
    visit(t, app.u);
  }

  // ---------- Proxy engines ----------
  // An engine's files load only when that engine is needed. Scramjet is the default; the others are fallbacks.
  var ENGINES = { scramjet: { src: 'Scramjet/zc-scramjet.js?v=32', api: 'LumenScramjet', label: 'Scramjet' } };
  var scripts = Object.create(null);
  function loadEngine(id) {
    var en = ENGINES[id];
    if (window[en.api]) return Promise.resolve(window[en.api]);
    return scripts[id] || (scripts[id] = new Promise(function (ok, fail) {
      document.head.append(el('script', {
        src: en.src,
        onload: function () { window[en.api] ? ok(window[en.api]) : fail(new Error(en.label + ' did not start')); },
        onerror: function () { delete scripts[id]; fail(new Error(en.label + ' files are missing')); }
      }));
    }));
  }
  function startEngine(id) {
    // Pepe and Ultraviolet read the server list from Scramjet's loader.
    return (id === 'scramjet' ? Promise.resolve() : loadEngine('scramjet'))
      .then(function () { return loadEngine(id); })
      .then(function (api) { return api.ensure().then(function () { return api; }); });
  }
  function engineOrder() {
    return ['scramjet'];
  }
  async function openInEngine(id, frame, url, current) {
    var api = await startEngine(id);
    if (!current()) return;
    if (id === 'scramjet') await api.go(frame, url);
    else frame.src = api.encode(url);
  }
  function decode(src) {
    for (var id in ENGINES) {
      var api = window[ENGINES[id].api], real = api && api.decode && api.decode(src);
      if (real) return real;
    }
    return null;
  }

  // ---------- Addresses ----------
  function normalize(raw) {
    raw = (raw || '').trim();
    if (!raw || INTERNAL[raw]) return raw;
    if (/^https?:\/\//i.test(raw)) return raw;
    if (/\s/.test(raw) || !/\./.test(raw)) return (store.get('zc_search') || 'https://duckduckgo.com/?q=') + encodeURIComponent(raw);
    return 'https://' + raw.replace(/^\/\//, '');
  }
  function isExternal(url) { return /(^|\.)roblox\.com$/.test(hostOf(url)); }
  function openExternal(url) { window.open(url, '_blank', 'noopener,noreferrer'); toast('Opened in a separate browser tab'); }

  // ---------- Tabs ----------
  // Each tab owns one pane and, on a website, one iframe that stays loaded while other tabs are in front.
  var MAX_TABS = 8;
  var tabs = [], shown = [], activeId = null, split = 'off', uid = 0;
  var dragged = null, booting = true;
  var bar = $('#tabs'), work = $('#workspace'), omnibox = $('#omnibox');

  function active() { return tabs.find(function (t) { return t.id === activeId; }); }

  function createTab() {
    if (tabs.length >= MAX_TABS) { toast('You can have ' + MAX_TABS + ' tabs open'); return null; }
    var t = { id: ++uid, url: '', title: '', hist: [], at: -1, serial: 0, frame: null, page: null, cover: null };
    t.pane = el('section', { class: 'pane' });
    t.pane.addEventListener('pointerdown', function () { select(t.id); });
    t.icon = el('span');
    t.label = el('span');
    t.main = el('button', { class: 'tab-main', role: 'tab', onclick: function () { select(t.id); } }, t.icon, t.label);
    t.el = el('div', { class: 'tab', draggable: 'true',
      oncontextmenu: function (e) { tabMenu(t, e); },
      ondragstart: function (e) { dragged = t; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t.title); t.el.classList.add('drag'); },
      ondragend: function () { dragged = null; t.el.classList.remove('drag'); saveTabs(); },
      ondragover: function (e) {
        if (!dragged) return;
        e.preventDefault();
        if (dragged === t) return;
        var r = t.el.getBoundingClientRect(), after = e.clientX > r.left + r.width / 2;
        tabs.splice(tabs.indexOf(dragged), 1);
        tabs.splice(tabs.indexOf(t) + (after ? 1 : 0), 0, dragged);
        t.el[after ? 'after' : 'before'](dragged.el);
      },
      onauxclick: function (e) { if (e.button === 1) closeTab(t); } }, t.main,
      el('button', { class: 'close', 'aria-label': 'Close tab', title: 'Close (Alt+W)', html: icon('close'), onclick: function () { closeTab(t); } }));
    tabs.push(t);
    bar.append(t.el);
    work.append(t.pane);
    visit(t, 'app:home', true);
    select(t.id);
    return t;
  }

  function closeTab(t) {
    if (tabs.length === 1) { t.hist = []; t.at = -1; visit(t, 'app:home'); return; }
    var i = tabs.indexOf(t);
    dispose(t);
    t.serial++;
    clearInterval(t.watch);
    tabs.splice(i, 1);
    t.el.remove(); t.pane.remove();
    shown = shown.filter(function (id) { return id !== t.id; });
    if (activeId === t.id) activeId = shown[0] || tabs[Math.max(0, i - 1)].id;
    layout();
  }

  function select(id) {
    if (id === activeId && shown.indexOf(id) >= 0) return;
    if (shown.indexOf(id) < 0) {
      var slot = shown.indexOf(activeId);
      if (slot < 0) shown.unshift(id); else shown[slot] = id;
    }
    activeId = id;
    layout();
  }

  function setSplit(mode) {
    var need = mode === '3' ? 3 : mode === 'off' ? 1 : 2;
    var front = activeId;
    while (tabs.length < need) createTab();
    split = mode;
    activeId = front;
    shown = [front];
    layout();
  }

  // Shows the right panes. Nothing is rebuilt and no iframe is moved, so no page ever reloads here.
  function layout() {
    var want = Math.min(split === '3' ? 3 : split === 'off' ? 1 : 2, tabs.length);
    if (want === 1) split = 'off';
    if (shown.indexOf(activeId) < 0) shown.unshift(activeId);
    tabs.forEach(function (t) { if (shown.length < want && shown.indexOf(t.id) < 0) shown.push(t.id); });
    while (shown.length > want) shown.splice(shown[shown.length - 1] === activeId ? 0 : shown.length - 1, 1);
    work.dataset.n = split === 'h' ? 'rows' : want;
    tabs.forEach(function (t) {
      var pos = shown.indexOf(t.id), on = t.id === activeId;
      t.pane.style.order = pos;
      t.pane.classList.toggle('shown', pos >= 0);
      t.pane.classList.toggle('on', on);
      t.el.classList.toggle('shown', pos >= 0);
      t.el.classList.toggle('on', on);
      t.main.setAttribute('aria-selected', on);
      if (on && t.el.scrollIntoView) t.el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    if (!booting) tabs.forEach(function (t) {
      if (t.sleep && shown.indexOf(t.id) >= 0) { var url = t.sleep; t.sleep = null; visit(t, url); }
    });
    syncBar();
    focusSearch();
    saveTabs();
  }

  // On a computer, the home search box is ready to type in. Phones are left alone so no keyboard pops up.
  var hasMouse = matchMedia('(hover:hover) and (pointer:fine)').matches;
  function focusSearch() {
    var t = active();
    if (root.dataset.desk || root.dataset.choose) return;
    if (hasMouse && t && t.url === 'app:home') $('.find input', t.page).focus({ preventScroll: true });
  }

  function syncBar() {
    var t = active();
    if (!t) return;
    if (document.activeElement !== omnibox) omnibox.value = INTERNAL[t.url] ? '' : t.url;
    root.classList.toggle('on-home', shown.length === 1 && t.url === 'app:home');   // the home picture fills the whole window
    $('#btn-back').disabled = t.at <= 0;
    $('#btn-fwd').disabled = t.at >= t.hist.length - 1;
    $('#btn-home').classList.toggle('on', t.url === 'app:home');
    $('#btn-settings').classList.toggle('on', t.url === 'app:settings');
    $('#btn-wall').classList.toggle('on', t.url === 'app:wallpapers');
    $('#btn-vm').classList.toggle('on', /^app:(machines|vm\/)/.test(t.url));
    $('#btn-proxy').classList.toggle('on', t.url === 'app:proxy');
  }

  function saveTabs() {
    clearTimeout(saveTabs.tm);
    if (store.get('zc_reopen') !== '1') return;
    saveTabs.tm = setTimeout(function () {
      store.set('zc_tabs', JSON.stringify({ on: tabs.indexOf(active()), list: tabs.map(function (t) { return [t.sleep || t.url, t.title]; }) }));
    }, 300);
  }
  // Reopened tabs stay asleep until they are looked at, so starting up is just as quick.
  function reopenTabs() {
    var saved = null;
    if (store.get('zc_reopen') === '1') try { saved = JSON.parse(store.get('zc_tabs')); } catch (e) {}
    if (!saved || !Array.isArray(saved.list) || !saved.list.length) return void createTab();
    saved.list.slice(0, MAX_TABS).forEach(function (x) {
      var t = createTab(), url = normalize(String(x[0]));
      if (url === 'app:home' || isExternal(url)) return;
      t.sleep = t.url = url;
      setIcon(t);
      setTitle(t, String(x[1] || hostOf(url)));
    });
    booting = false;
    select((tabs[saved.on] || tabs[0]).id);
    layout();
  }

  function setTitle(t, title) {
    var changed = t.title !== title;
    t.title = title;
    if (changed) saveTabs();
    var shownTitle = store.get('zc_tab_cloak') === '1' ? 'New Tab' : title;
    t.label.textContent = shownTitle;
    t.main.title = shownTitle;
    if (t.frame) t.frame.title = title;
  }
  function setIcon(t) {
    var key = INTERNAL[t.url] ? t.url : hostOf(t.url);
    if (t.iconKey === key) return;
    t.iconKey = key;
    var app = APPS.find(function (a) { return INTERNAL[t.url] ? a.vm && a.u === key : hostOf(a.u) === key; });
    var node = store.get('zc_tab_cloak') === '1' ? el('span', { class: 'tile plain', text: 'N' })
      : INTERNAL[t.url] && !app ? el('span', { class: 'tile plain', html: icon(INTERNAL[t.url].icon) })
      : app ? appTile(app) : tile(key, key, '#4a5b78');
    t.icon.replaceWith(node);
    t.icon = node;
  }

  // A running machine is powered off when its tab moves on or closes.
  function dispose(t) { if (t.dispose) { var d = t.dispose; t.dispose = null; d(); } }

  // Go to an address in a tab. fromHistory: the history position is already set.
  function visit(t, raw, fromHistory) {
    var url = normalize(raw);
    if (!t || !url) return;
    if (url === 'app:desktop') return openDesktop();
    if (INTERNAL[url] && INTERNAL[url].desk) return openDesktop(INTERNAL[url].desk);
    if (isExternal(url)) return openExternal(url);
    if (!fromHistory || t.at < 0) {
      if (t.hist[t.at] !== url) { t.hist.length = t.at + 1; t.hist.push(url); t.at++; }
    }
    t.sleep = null;
    dispose(t);
    t.url = url;
    setIcon(t);
    var inside = INTERNAL[url];
    if (inside) {
      t.serial++;
      stopLoading(t);
      t.frame = t.cover = null;
      t.page = inside.build(t);
      t.pane.replaceChildren(t.page);
      setTitle(t, inside.title);
    } else {
      setTitle(t, hostOf(url) || url);
      loadPage(t);
    }
    if (t.id === activeId) { syncBar(); focusSearch(); }
  }

  function webFrame(title) {
    return el('iframe', {
      title: title, referrerpolicy: 'no-referrer',
      allow: 'autoplay; fullscreen; clipboard-read; clipboard-write', allowfullscreen: '',
      sandbox: 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads allow-presentation allow-pointer-lock allow-top-navigation-by-user-activation'
    });
  }
  // The proxy answers a site it can't reach with an empty 5xx page, which would otherwise show as plain white.
  function blankError(f) {
    try { var n = f.contentWindow.performance.getEntriesByType('navigation')[0], b = f.contentDocument.body; return !!n && n.responseStatus >= 500 && (!b || b.innerText.trim().length < 40 || /^Internal Service Worker Error/.test(b.innerText)); } catch (e) { return false; }
  }
  function newFrame(t) {
    var f = webFrame(t.title);
    f.addEventListener('load', function () {
      if (t.frame !== f || !realUrl(t)) return;
      stopLoading(t);
      if (blankError(f)) return showCover(t, new Error('The site didn’t answer. It may be down, or the address may be wrong.'));
      follow(t);
      try {   // clicks and shortcuts inside a page never reach this document on their own
        f.contentWindow.addEventListener('pointerdown', function () { select(t.id); closeMenu(); }, true);
        f.contentWindow.addEventListener('keydown', onKey, true);
      } catch (e) {}
    });
    return f;
  }

  // Opens an address in a frame, reconnecting once if the server dropped. Throws the first error.
  async function openPage(frame, url, current) {
    var failed = null, order = engineOrder();
    for (var i = 0; i < order.length; i++) {
      try { await openInEngine(order[i], frame, url, current); return; }
      catch (e) {
        if (!current()) return;
        console.warn('[Noctis] ' + order[i] + ' could not open the page:', e);
        failed = failed || e;
      }
    }
    if (window.LumenScramjet && LumenScramjet.getWisp()) {
      try {
        await LumenScramjet.reconnect();
        if (!current()) return;
        await openInEngine(order[0], frame, url, current);
        return;
      } catch (e) { if (!current()) return; }
    }
    throw failed;
  }

  async function loadPage(t) {
    var serial = ++t.serial;
    var current = function () { return serial === t.serial; };
    if (!t.frame) {
      t.page = null;
      t.frame = newFrame(t);
      t.pane.replaceChildren(t.frame);
      showCover(t);
    } else if (t.cover) showCover(t);
    startLoading(t);
    try { await openPage(t.frame, t.url, current); }
    catch (e) { stopLoading(t); showCover(t, e); }
  }

  function showCover(t, error) {
    if (t.cover) t.cover.remove();
    var app = APPS.find(function (a) { return a.u === t.url; });
    var host = hostOf(t.url);
    t.cover = error
      ? el('div', { class: 'cover', role: 'alert' }, el('h2', { text: 'Couldn’t open ' + host }),
        el('p', { text: String(error.message || error) }),
        el('button', { class: 'btn', text: 'Try again', onclick: function () { showCover(t); loadPage(t); } }))
      : el('div', { class: 'cover' }, app ? appTile(app) : tile(host, host, '#4a5b78'),
        el('h2', { text: app ? app.n : host }), el('div', { class: 'track' }));
    t.pane.append(t.cover);
  }

  // The address the iframe is really on, or null while it is blank.
  function realUrl(t) {
    try { return decode(t.frame.contentWindow.location.href); } catch (e) { return null; }
  }
  function startLoading(t) {
    clearInterval(t.watch);
    t.busy = true;
    t.el.classList.add('busy');
    var began = Date.now();
    // Uncover the page as soon as it has something to show instead of waiting for every image and advert.
    t.watch = setInterval(function () {
      if (t.cover && realUrl(t)) {
        try {
          var d = t.frame.contentDocument;
          if (d.readyState !== 'loading' && d.body && d.body.childElementCount) { t.cover.remove(); t.cover = null; }
        } catch (e) {}
      }
      if (Date.now() - began > 30000) stopLoading(t);
    }, 80);
  }
  function stopLoading(t) {
    clearInterval(t.watch);
    t.busy = false;
    t.el.classList.remove('busy');
    if (t.cover) { t.cover.remove(); t.cover = null; }
  }

  // Keeps the address, title and history right when someone follows links inside a page.
  function follow(t) {
    if (!t.frame || t.busy) return;
    var url = realUrl(t);
    if (!url) return;
    if (url !== t.url) {
      if (t.settled) { t.hist.length = t.at + 1; t.hist.push(url); t.at++; }
      else t.hist[t.at] = url;                       // a redirect replaces the address that was asked for
      t.url = url;
      setIcon(t);
      if (t.id === activeId) syncBar();
    }
    t.settled = true;
    try { setTitle(t, t.frame.contentDocument.title || hostOf(url)); } catch (e) {}
  }
  setInterval(function () { if (!document.hidden) shown.forEach(function (id) { var t = tabs.find(function (x) { return x.id === id; }); if (t) follow(t); }); }, 1000);

  function step(by) {
    var t = active(), to = t.at + by;
    if (to < 0 || to >= t.hist.length) return;
    t.at = to;
    t.settled = false;
    visit(t, t.hist[to], true);
  }
  function go(raw, t) { t = t || active(); t.settled = false; visit(t, raw); }

  // ---------- Home ----------
  var ids = 0;   // mask ids must be unique: ids inside a hidden tab do not apply elsewhere
  function scenePic(id, small) { return 'assets/scenes/' + id + (small ? '-small' : '') + '.webp'; }

  // Tonight's moon: days since a known new moon, over the length of a lunar month.
  function moonPhase(now) { var p = ((now - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588) % 1; return p < 0 ? p + 1 : p; }
  function moonName(p) { return ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'][Math.round(p * 8) % 8]; }
  function moonSvg(p) {
    var id = 'm' + (++ids), waning = p > .5, k = Math.cos(2 * Math.PI * p);
    var lit = 'M0-100A100 100 0 0 1 0 100A' + Math.abs(k * 100).toFixed(1) + ' 100 0 0 ' + (k > 0 ? 0 : 1) + ' 0-100z';
    return '<svg class="moon" viewBox="-100 -100 200 200" aria-hidden="true"><defs><filter id="' + id + 'b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3.5"/></filter>' +
      '<mask id="' + id + '" maskUnits="userSpaceOnUse" x="-110" y="-110" width="220" height="220"><path fill="#fff" filter="url(#' + id + 'b)" transform="' + (waning ? 'scale(-1 1)' : '') + '" d="' + lit + '"/></mask></defs>' +
      '<circle r="98" fill="var(--sky1)" opacity=".28"/><image href="assets/scenes/moon.webp" x="-100" y="-100" width="200" height="200" opacity=".1"/><image href="assets/scenes/moon.webp" x="-100" y="-100" width="200" height="200" mask="url(#' + id + ')"/></svg>';
  }

  function fillQuick(home) {
    $('.quick', home).replaceChildren.apply($('.quick', home), pinnedApps().map(function (a) { return appButton(a); }));
  }
  function buildHome(t) {
    var photo = photoUrl();
    var now = new Date(), phase = moonPhase(now.getTime());
    var home = el('div', { class: 'home', html:
      '<div class="hero">' + (photo ? '' : '<div class="scene"><img src="' + scenePic(root.dataset.scene) + '" alt="" decoding="sync" fetchpriority="high"/>' + moonSvg(phase) + '<i class="meteor"></i></div>') +
        '<div class="front"><p class="clock"></p><p class="date"></p>' +
          '<form class="find">' + icon('search') + '<input type="text" placeholder="Search the web or type an address" aria-label="Search the web or type an address" autocomplete="off" autocapitalize="off" spellcheck="false"/><button type="submit" class="btn">Search</button></form>' +
          '<div class="quick"></div></div></div>' +
      '<div class="all"><section class="shelf"><header><h2>Machines</h2><button type="button" class="link">See all ' + NoctisVM.LIST.length + '</button></header><div class="shelf-row"></div></section><div class="cols"></div></div>' });
    $('.shelf .link', home).addEventListener('click', function () { go('app:machines', t); });
    $('.shelf-row', home).append(desktopCard());
    NoctisVM.LIST.slice(0, 5).forEach(function (v) { $('.shelf-row', home).append(NoctisVM.card(v, function (id) { go('app:vm/' + id, t); })); });
    if (photo) {
      $('.hero', home).classList.add('photo');
      if (photo === ownUrl && ownKind === 'video') {
        var video = el('video', { class: 'wallpaper-video', autoplay: '', muted: '', loop: '', playsinline: '', preload: 'auto' });
        video.src = photo; video.muted = true; video.defaultMuted = true;
        $('.hero', home).prepend(video);
      } else {
        $('.hero', home).style.backgroundImage = 'url("' + photo.replace(/["\\\n]/g, '') + '")';
      }
    }
    $('.find', home).addEventListener('submit', function (e) { e.preventDefault(); go($('input', this).value, t); });
    fillQuick(home);
    // The full list sits below the first screen, so it is filled in once the first screen is up.
    setTimeout(function () { GROUPS.forEach(function (g) {
      if (g.title === 'Noctis' || g.title === 'Machines') return;
      var box = el('section', { class: 'group' }, el('h2', { text: g.title }));
      g.items.forEach(function (a) { box.append(appRow(a)); });
      $('.cols', home).append(box);
    }); }, 60);
    tick(home);
    return home;
  }
  var timeFmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
  var dateFmt = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  function tick(home) {
    var now = new Date();
    // The big clock drops AM/PM; everything else follows the visitor's locale.
    $('.clock', home).textContent = timeFmt.formatToParts(now).filter(function (p) { return p.type !== 'dayPeriod'; }).map(function (p) { return p.value; }).join('').trim();
    $('.date', home).textContent = dateFmt.format(now) + ' · ' + moonName(moonPhase(now.getTime()));
  }
  function tickAll() {
    tabs.forEach(function (t) { if (t.url === 'app:home') tick(t.page); });
    setTimeout(tickAll, 60000 - Date.now() % 60000 + 20);
  }

  // ---------- Saved custom themes ----------
  function customThemes() {
    try { return JSON.parse(store.get('noctis_custom_themes') || '[]').filter(function (x) {
      return x && typeof x.name === 'string' && /^#[0-9a-f]{6}$/i.test(x.bg) &&
        /^#[0-9a-f]{6}$/i.test(x.panel) && /^#[0-9a-f]{6}$/i.test(x.ink) &&
        /^#[0-9a-f]{6}$/i.test(x.accent);
    }); } catch (e) { return []; }
  }
  function setCustomVars(theme) {
    root.style.setProperty('--bg',theme.bg); root.style.setProperty('--panel',theme.panel);
    root.style.setProperty('--raise',theme.panel); root.style.setProperty('--line',theme.accent);
    root.style.setProperty('--ink',theme.ink); root.style.setProperty('--soft',theme.ink);
    root.style.setProperty('--hot',theme.accent); root.style.setProperty('--moon',theme.accent);
    root.style.setProperty('--on-moon',theme.bg);
  }
  function applyCustomTheme(theme) {
    root.dataset.scene='custom-'+theme.id; setCustomVars(theme);
    store.set('noctis_active_custom_theme',theme.id); store.del('zc_wallpaper');
    applyAppearance();
    themeColor(); refreshHomes();
  }
  function restoreCustomTheme() {
    var id=store.get('noctis_active_custom_theme');
    var theme=customThemes().find(function(x){return x.id===id;});
    if(theme){root.dataset.scene='custom-'+id;setCustomVars(theme);}
  }
  function renderSavedThemes() {
    var wrap=el('div',{class:'saved-theme-list'}), themes=customThemes();
    if(!themes.length) wrap.append(el('p',{text:'No custom themes saved yet.'}));
    themes.forEach(function(theme){
      wrap.append(el('div',{class:'saved-theme-row'},
        el('span',{class:'theme-swatch',style:'background:'+theme.bg+';border-color:'+theme.accent}),
        el('strong',{text:theme.name}),
        el('button',{class:'btn',text:'Use',onclick:function(){applyCustomTheme(theme);toast('Theme applied');}}),
        el('button',{class:'btn subtle',text:'Delete',onclick:function(){
          store.set('noctis_custom_themes',JSON.stringify(customThemes().filter(function(x){return x.id!==theme.id;})));
          if(store.get('noctis_active_custom_theme')===theme.id){store.del('noctis_active_custom_theme');root.removeAttribute('style');root.dataset.scene='midnight';applyAppearance();store.set('zc_scene','midnight');themeColor();refreshHomes();}
          var tab=active();if(tab&&tab.url==='app:settings'){tab.page=buildSettings(tab);tab.pane.replaceChildren(tab.page);}toast('Theme deleted');
        }})));
    }); return wrap;
  }
  function themeEditor() {
    var name=el('input',{type:'text',maxlength:'28',placeholder:'Theme name',class:'theme-name'});
    var fields=[['Background','bg','#080b12'],['Panels','panel','#141b29'],['Text','ink','#f2f5f9'],['Accent','accent','#8ab4ff']];
    var inputs={},grid=el('div',{class:'theme-colors'});
    fields.forEach(function(f){var input=el('input',{type:'color',value:f[2],'aria-label':f[0]});inputs[f[1]]=input;grid.append(el('label',{class:'theme-color'},el('span',{text:f[0]}),input));});
    return el('section',{class:'custom-theme-editor'},el('h2',{text:'Create a custom theme'}),
      el('p',{text:'Choose your own colours, then save the theme on this device.'}),name,grid,
      el('button',{class:'btn',text:'Save custom theme',onclick:function(){
        var n=name.value.trim();if(!n){toast('Enter a theme name');name.focus();return;}
        var theme={id:'theme-'+Date.now().toString(36),name:n,bg:inputs.bg.value,panel:inputs.panel.value,ink:inputs.ink.value,accent:inputs.accent.value};
        var themes=customThemes();themes.push(theme);store.set('noctis_custom_themes',JSON.stringify(themes));applyCustomTheme(theme);
        var tab=active();if(tab&&tab.url==='app:settings'){tab.page=buildSettings(tab);tab.pane.replaceChildren(tab.page);}toast('Theme saved');
      }}));
  }

  // ---------- Settings ----------
  function selectBox(id, options, value, onchange) {
    var s = el('select', { id: id, onchange: function () { onchange(s.value); toast('Saved'); } });
    options.forEach(function (o) { s.append(el('option', { value: o[0], text: o[1] })); });
    s.value = value;
    if (s.selectedIndex < 0) s.selectedIndex = 0;
    return s;
  }
  function setting(title, note, control) {
    return el('label', { class: 'set' }, el('span', { text: title }, el('small', { text: note })), control);
  }
  function applyAppearance() {
    var accent = store.get('noctis_accent') || '';
    if (accent && /^#[0-9a-f]{6}$/i.test(accent)) { root.style.setProperty('--moon', accent); root.style.setProperty('--hot', accent); }
    else if (root.dataset.scene.indexOf('custom-') !== 0) { root.style.removeProperty('--moon'); root.style.removeProperty('--hot'); }
    root.dataset.font = store.get('noctis_font') || 'system';
    root.dataset.corners = store.get('noctis_corners') || 'rounded';
    root.dataset.density = store.get('noctis_density') || 'comfortable';
    root.dataset.motion = store.get('noctis_motion') || 'full';
    var saved = store.get('noctis_blur'), blur = saved === null || saved === '' ? 16 : Number(saved);   // Number(null) is 0, not "unset"
    if (!Number.isFinite(blur)) blur = 16;
    root.style.setProperty('--user-blur', Math.max(0, Math.min(30, blur)) + 'px');
  }
  function appearanceSettings() {
    var accent = el('input', { type: 'color', value: store.get('noctis_accent') || '#f4ecd8', 'aria-label': 'Accent colour' });
    accent.addEventListener('input', function () { store.set('noctis_accent', accent.value); applyAppearance(); });
    var blur = el('input', { type: 'range', min: '0', max: '30', step: '1', value: store.get('noctis_blur') || '16', class: 'set-range', 'aria-label': 'Glass blur' });
    blur.addEventListener('input', function () { store.set('noctis_blur', blur.value); applyAppearance(); });
    var motion = el('input', { type: 'checkbox', 'aria-label': 'Enable interface animations', onchange: function () { store.set('noctis_motion', motion.checked ? 'full' : 'reduced'); applyAppearance(); } });
    motion.checked = store.get('noctis_motion') !== 'reduced';
    return el('section', { class: 'appearance-settings' }, el('h2', { text: 'More appearance options' }),
      setting('Accent colour', 'Change the highlight colour across Noctis.', accent),
      setting('Interface font', 'Choose the typeface used by the browser interface.', selectBox('set-font', [['system','System'],['rounded','Rounded'],['mono','Monospace']], store.get('noctis_font') || 'system', function (v) { store.set('noctis_font', v); applyAppearance(); })),
      setting('Corner shape', 'Choose softer or sharper interface corners.', selectBox('set-corners', [['rounded','Rounded'],['soft','Soft'],['square','Square']], store.get('noctis_corners') || 'rounded', function (v) { store.set('noctis_corners', v); applyAppearance(); })),
      setting('Layout density', 'Switch between roomy and compact spacing.', selectBox('set-density', [['comfortable','Comfortable'],['compact','Compact']], store.get('noctis_density') || 'comfortable', function (v) { store.set('noctis_density', v); applyAppearance(); })),
      setting('Glass blur', 'Adjust the blur behind translucent panels.', blur),
      setting('Interface animations', 'Turn off most UI transitions and motion.', motion));
  }
  function buildSettings(t) {
    var cloak = el('input', { type: 'checkbox', id: 'set-cloak-' + t.id, onchange: function () { store.set('zc_tab_cloak', cloak.checked ? '1' : '0'); tabs.forEach(function (x) { if (x.title) { setTitle(x, x.title); x.iconKey = null; setIcon(x); } }); } });
    cloak.checked = store.get('zc_tab_cloak') === '1';
    var full = el('input', { type: 'checkbox', id: 'set-full-' + t.id, onchange: function () { store.set('zc_autofull', full.checked ? '1' : '0'); } });
    full.checked = store.get('zc_autofull') !== '0';
    var reopen = el('input', { type: 'checkbox', id: 'set-reopen-' + t.id, onchange: function () {
      store.set('zc_reopen', reopen.checked ? '1' : '0');
      if (reopen.checked) saveTabs(); else store.del('zc_tabs');
    } });
    reopen.checked = store.get('zc_reopen') === '1';
    return el('div', { class: 'sheet' }, el('div', {},
      el('h1', { text: 'Settings' }), el('p', { text: 'Changes save by themselves and stay on this device.' }),
      setting('Colour theme', 'Choose a built-in look.', selectBox('set-theme-' + t.id,
        [['midnight','Midnight'],['oled','OLED Black'],['dusk','Dusk'],['pine','Pine'],['ember','Ember'],['aurora','Aurora'],['silver','Silver'],['ocean','Ocean'],['rose','Rose'],['light','Daylight']],
        root.dataset.scene.indexOf('custom-') === 0 ? 'midnight' : root.dataset.scene,
        function (v) { store.del('noctis_active_custom_theme'); root.removeAttribute('style'); root.dataset.scene=v; applyAppearance(); store.set('zc_scene',v); store.del('zc_wallpaper'); themeColor(); refreshHomes(); })),
      themeEditor(),
      appearanceSettings(),
      el('div', { class: 'saved-themes' }, el('h2', { text: 'Your saved themes' }), renderSavedThemes()),
      setting('Search engine', 'Used when you type words instead of an address.', selectBox('set-search-' + t.id, [
        ['https://duckduckgo.com/?q=', 'DuckDuckGo'], ['https://www.google.com/search?q=', 'Google'],
        ['https://www.bing.com/search?q=', 'Bing'], ['https://search.brave.com/search?q=', 'Brave']
      ], store.get('zc_search') || '', function (v) { store.set('zc_search', v); })),
      setting('Tab cloaking', 'Use a neutral tab title and icon in the Noctis tab strip.', cloak),
      setting('Full screen on first click', 'Noctis fills the screen the first time you click or type.', full),
      setting('When Noctis opens', 'Choose each time, or go straight in.', selectBox('set-desk-' + t.id, [['0', 'Ask me'], ['1', 'Noctis OS'], ['2', 'Original Noctis']], store.get('noctis_start_desktop') || '0', function (v) { store.set('noctis_start_desktop', v); })),
      setting('Reopen my tabs next time', 'Remembers your open tabs in this browser. Leave it off on a shared computer.', reopen),
      setting('Saved site files', 'Public files from sites are kept here so pages open faster. Clearing them reloads Noctis.', el('button', { class: 'btn', text: 'Clear', onclick: function () { if (window.LumenScramjet) LumenScramjet.forgetFiles(); } })),
      el('h2', { text: 'Shortcuts' }),
      el('p', { text: 'Right-click a tab or an app for more choices, and drag tabs to reorder them. Ctrl+K opens all apps. Alt+T opens a tab, Alt+W closes it, Alt+L jumps to the address bar, and Alt+1 to Alt+8 switch tabs.' })
    ));
  }

  // ---------- Proxy ----------
  var PROXY_WORDS = { idle: 'Proxy idle', connecting: 'Connecting', ready: 'Proxy ready', offline: 'Proxy offline' };
  function paintProxy(s) {
    var pill = $('#proxy-pill');
    pill.dataset.state = s.state;
    pill.lastElementChild.textContent = PROXY_WORDS[s.state] + (s.state === 'ready' && s.ms !== null ? ' ' + s.ms + ' ms' : '');
    tabs.forEach(function (t) { if (t.url === 'app:proxy' && t.page.paint) t.page.paint(); });
  }
  window.addEventListener('noctis-proxy', function (e) { paintProxy(e.detail); });
  $('#proxy-pill').onclick = function () { go('app:proxy'); };
  $('#btn-music').onclick = function () { openDesktop('music'); };
  $('#btn-games').onclick = function () { openDesktop('games'); };

  function buildProxy() {
    var page = el('div', { class: 'sheet' }), body = el('div');
    page.append(body);
    var head = el('h1', { text: 'Proxy' }), line = el('p', { text: 'Loading the proxy…' });
    var list = el('div', { class: 'servers' });
    body.append(head, line, list);
    loadEngine('scramjet').then(function (api) {
      var chosen = (store.get(api.OVERRIDE_KEY) || '').trim();
      function choose(url) {
        if (url) store.set(api.OVERRIDE_KEY, url); else store.del(api.OVERRIDE_KEY);
        store.del('lumen_sj_wisp_cache_v1');
        location.reload();
      }
      function server(name, url, note) {
        var time = el('span', { class: 'ping', text: url ? '…' : '' });
        var on = chosen === url;
        var row = el('button', { class: 'server', 'aria-pressed': on, onclick: function () { if (!on) choose(url); } },
          el('span', {}, el('strong', { text: name }), el('small', { text: note })), time);
        row.test = function () {
          if (!url) return;
          time.textContent = '…';
          api.ping(url).then(function (ms) { time.textContent = ms === null ? 'Down' : ms + ' ms'; time.classList.toggle('down', ms === null); });
        };
        return row;
      }
      var urls = api.servers();
      var rows = [server('Automatic', '', 'Picks a working server and switches if it drops.')]
        .concat(urls.map(function (u, i) { return server('Server ' + (i + 1), u, hostOf(u.replace(/^ws/, 'http'))); }));
      if (chosen && urls.indexOf(chosen) < 0) rows.push(server('Your server', chosen, chosen));
      list.replaceChildren.apply(list, rows);
      rows.forEach(function (r) { r.test(); });

      var custom = el('input', { type: 'text', class: 'field', placeholder: 'wss://example.com/wisp/', 'aria-label': 'Your own Wisp server address' });
      var form = el('form', { class: 'add-server', onsubmit: function (e) {
        e.preventDefault();
        var v = custom.value.trim();
        if (v && v.slice(-1) !== '/') v += '/';
        if (!/^wss?:\/\/.+\/$/.test(v)) return toast('Enter an address that starts with wss://');
        choose(v);
      } }, custom, el('button', { class: 'btn', type: 'submit', text: 'Use server' }));
      form.lastChild.type = 'submit';

      var block = el('input', { type: 'checkbox', onchange: function () { store.set(api.BLOCK_KEY, block.checked ? '1' : '0'); toast('Saved'); } });
      block.checked = store.get(api.BLOCK_KEY) !== '0';
      var net = el('input', { type: 'checkbox', onchange: function () { store.set('noctis_vm_net', net.checked ? '1' : '0'); toast('Applies the next time a machine starts'); } });
      net.checked = store.get('noctis_vm_net') !== '0';
      var blockedNote = el('small');
      var again = el('button', { class: 'btn', text: 'Reconnect', onclick: function () {
        again.disabled = true;
        api.reconnect().then(function () { toast('Connected'); }, function (e) { toast(e.message); }).then(function () { again.disabled = false; rows.forEach(function (r) { r.test(); }); });
      } });

      body.append(el('h2', { text: 'Use your own server' }), form,
        setting('Block ads and trackers', 'Skips requests to common advertising and tracking companies.', block),
        setting('Internet in machines', 'Lets virtual machines reach the network through the proxy server.', net),
        setting('Connection', 'Drop the current connection and make a new one.', again),
        setting('Saved site files', 'Kept so pages open faster. Clearing them reloads Noctis.', el('button', { class: 'btn', text: 'Clear', onclick: function () { api.forgetFiles(); } })),
        blockedNote);
      page.paint = function () {
        var s = api.status;
        line.textContent = s.state === 'ready' ? 'Connected to ' + hostOf(String(s.wisp).replace(/^ws/, 'http')) + (s.ms !== null ? ' in ' + s.ms + ' ms.' : '.')
          : s.state === 'connecting' ? 'Connecting…' : s.state === 'offline' ? 'No server is answering. Press Reconnect, or add your own server.' : 'Connects when you open a website.';
        blockedNote.textContent = s.blocked ? s.blocked + ' requests blocked since Noctis opened.' : '';
      };
      page.paint();
    }, function (e) { line.textContent = e.message; });
    return page;
  }

  // ---------- Desktop ----------
  // Noctis OS, the desktop, lives in assets/desktop/ and loads the first time it is opened.
  // It covers Noctis rather than sitting in a tab, so its windows stay open when you come back here.
  var DESK = '?v=32', deskJob = null;
  function loadDesktop() {
    return deskJob || (deskJob = new Promise(function (ok, fail) {
      function bad() { deskJob = null; fail(new Error('The desktop files are missing')); }
      var css = el('link', { rel: 'stylesheet', href: 'assets/desktop/desktop.css' + DESK, onerror: bad });
      var styled = new Promise(function (done) { css.addEventListener('load', done); });
      document.head.append(css);
      ['icons', 'shell', 'apps', 'music'].forEach(function (name) {
        var s = el('script', { src: 'assets/desktop/' + name + '.js' + DESK, onerror: bad });
        s.async = false;                             // keep them in order
        if (name === 'music') s.addEventListener('load', function () { styled.then(ok); });
        document.head.append(s);
      });
    }));
  }
  function openDesktop(app) {
    closeMenu();
    if (launcher.open) launcher.close();
    return loadDesktop().then(function () { var up = NoctisDesk.show(deskHost); if (typeof app === 'string') up.then(function () { NoctisDesk.launch(app); }); }, function (e) { toast(e.message); return new Promise(function () {}); });
  }
  // Everything the desktop needs from Noctis.
  var deskHost = {
    apps: APPS.filter(function (a) { return !a.i && !a.vm; }), groups: GROUPS,
    tile: appTile, site: function (url) { var h = hostOf(url); return tile(h, h, '#4a5b78'); },
    fetch: function (u, o) { return loadEngine('scramjet').then(function (api) { return api.wispFetch(u, o); }); },   // any address, through the proxy
    warm: function (u) { if (window.LumenScramjet && !isExternal(u)) LumenScramjet.warm(u); },
    // Search suggestions for the address bar, asked for through the proxy like everything else.
    suggest: function (q) { return window.LumenScramjet && LumenScramjet.started() ? LumenScramjet.wispFetch('https://duckduckgo.com/ac/?type=list&q=' + encodeURIComponent(q)).then(function (r) { return r.json(); }).then(function (j) { return Array.isArray(j[1]) ? j[1] : []; }).catch(function () { return []; }) : Promise.resolve([]); },
    normalize: normalize, isExternal: isExternal, openExternal: openExternal,
    frame: webFrame, openPage: openPage, blankError: blankError,
    realUrl: function (frame) { try { return decode(frame.contentWindow.location.href); } catch (e) { return null; } },
    loadEngine: function () { return loadEngine('scramjet'); }, startEngine: function () { return startEngine('scramjet'); },
    moon: { phase: moonPhase, name: moonName, svg: moonSvg },
    openTab: function (url) { NoctisDesk.hide(); var t = createTab(); if (t) go(url, t); },
    closed: function () { focusSearch(); }, choose: showChooser
  };
  function desktopCard() {
    return el('button', { class: 'vm-card desk-card', onclick: openDesktop },
      el('span', { class: 'crt', 'aria-hidden': 'true', html: '' }),
      el('span', { class: 'vm-name' }, el('strong', { text: 'Noctis OS' }), el('small', { text: 'Web desktop' })),
      el('span', { class: 'vm-note', text: 'A full desktop with apps, games, files and live wallpapers.' }), el('em', { text: 'Included' }));
  }

  // ---------- Wallpapers ----------
  var SCENES = [['midnight', 'Midnight'], ['oled', 'OLED Black'], ['dusk', 'Dusk'], ['pine', 'Pine'], ['ember', 'Ember'], ['aurora', 'Aurora'], ['silver', 'Silver'], ['ocean', 'Ocean'], ['rose', 'Rose'], ['light', 'Daylight']];
  // The visitor's own picture is kept in this browser's IndexedDB and never uploaded.
  var ownUrl = '';
  function ownStore(mode, run) {
    return new Promise(function (ok, fail) {
      var o = indexedDB.open('noctis', 1);
      o.onupgradeneeded = function () { o.result.createObjectStore('files'); };
      o.onerror = function () { fail(o.error); };
      o.onsuccess = function () {
        var tx = o.result.transaction('files', mode), r = run(tx.objectStore('files'));
        tx.oncomplete = function () { o.result.close(); ok(r.result); };
        tx.onerror = tx.onabort = function () { o.result.close(); fail(tx.error); };
      };
    });
  }
  function useOwn(blob) { if (ownUrl) URL.revokeObjectURL(ownUrl); ownUrl = blob ? URL.createObjectURL(blob) : ''; }
  var ownKind = 'image';
  async function saveOwn(file) {
    if (!file || !file.type) throw new Error('Unsupported file type');
    var blob = file, kind = file.type.indexOf('video/') === 0 ? 'video' : file.type.indexOf('image/') === 0 ? 'image' : '';
    if (!kind) throw new Error('Choose a browser-supported image or video file');
    if (kind === 'image') {
      var bmp = await createImageBitmap(file), k = Math.min(1, 2560 / Math.max(bmp.width, bmp.height));
      var c = el('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
      blob = await new Promise(function (ok) { c.toBlob(ok, 'image/webp', .86); });
      if (!blob) throw new Error('Image conversion failed');
    } else {
      // Keep the original video blob so supported codecs can play without transcoding.
      var probe = document.createElement('video');
      if (!probe.canPlayType(file.type)) throw new Error('This browser cannot play that video format');
    }
    await ownStore('readwrite', function (f) { return f.put({ blob: blob, kind: kind, name: file.name, type: file.type }, 'wallpaper'); });
    useOwn(blob); ownKind = kind;
    store.set('zc_own', '1'); store.set('zc_wallpaper', 'own');
  }
  function photoUrl() { var w = store.get('zc_wallpaper'); return w === 'own' ? ownUrl : w; }
  var PHOTOS = [['assets/zc-novix-wallpaper.jpeg', 'Novix'], ['assets/zc-lake-wallpaper.jpg', 'Lake']];
  function buildWallpapers() {
    var page = el('div', { class: 'sheet' });
    function draw() {
      var photo = store.get('zc_wallpaper'), scene = root.dataset.scene;
      function pick(view, name, on, choose) {
        return el('button', { 'aria-pressed': on, onclick: function () { choose(); draw(); refreshHomes(); } }, view, name);
      }
      var scenes = el('div', { class: 'walls' }), photos = el('div', { class: 'walls' });
      SCENES.forEach(function (s) {
        scenes.append(pick(el('span', { class: 'view', 'data-scene': s[0] }, el('img', { src: scenePic(s[0], true), alt: '', loading: 'lazy' })), s[1], !photo && scene === s[0], function () {
          store.del('noctis_active_custom_theme'); root.removeAttribute('style'); root.dataset.scene = s[0]; store.set('zc_scene', s[0]); store.del('zc_wallpaper'); applyAppearance(); themeColor();
        }));
      });
      PHOTOS.forEach(function (p) {
        photos.append(pick(el('span', { class: 'view' }, el('img', { src: p[0], alt: '', loading: 'lazy', decoding: 'async' })), p[1], photo === p[0], function () { store.set('zc_wallpaper', p[0]); }));
      });
      if (ownUrl) {
        var preview = ownKind === 'video' ? el('video', { src: ownUrl, muted: '', loop: '', playsinline: '', class: 'wallpaper-preview-video' }) : el('img', { src: ownUrl, alt: '' });
        photos.append(pick(el('span', { class: 'view' }, preview), ownKind === 'video' ? 'Your video' : 'Your picture', photo === 'own', function () { store.set('zc_wallpaper', 'own'); }));
      }
      var file = el('input', { type: 'file', accept: 'image/*,video/*', hidden: '', onchange: function () {
        if (!file.files[0]) return;
        saveOwn(file.files[0]).then(function () { draw(); refreshHomes(); toast('Wallpaper set'); }, function (err) { toast(err && err.message ? err.message : 'That file could not be used as a wallpaper'); });
      } });
      photos.append(el('button', { onclick: function () { file.click(); } }, el('span', { class: 'view add', html: icon('plus') }), ownUrl ? 'Change your picture' : 'Add your own', file));
      page.replaceChildren(el('div', {}, el('h1', { text: 'Wallpapers' }), el('p', { text: 'A scene also sets the colours of the rest of Noctis.' }),
        scenes, el('h2', { text: 'Photos & videos' }), el('p', { text: 'Choose an image or a video file. Playback depends on the video codec supported by your browser.' }), photos));
    }
    draw();
    return page;
  }
  function refreshHomes() {
    tabs.forEach(function (t) { if (t.url === 'app:home') { t.page = buildHome(t); t.pane.replaceChildren(t.page); } });
    focusSearch();
  }
  function themeColor() { $('meta[name=theme-color]').content = getComputedStyle(root).getPropertyValue('--bg').trim(); }

  // ---------- Rail ----------
  function renderPins() {
    $('#pins').replaceChildren.apply($('#pins'), pinnedApps().map(function (a) {
      var b = appButton(a);
      b.lastChild.remove();
      b.setAttribute('aria-label', a.n);
      b.dataset.tip = a.n;
      return b;
    }));
  }
  var tip = $('#tip'), rail = $('#rail');
  function showTip(e) {
    var b = e.target.closest('[data-tip]');
    if (!b || innerWidth <= 760 || b.querySelector('svg + span')) return tip.classList.remove('on');   // labelled buttons need no tip
    var r = b.getBoundingClientRect();
    tip.textContent = b.dataset.tip;
    tip.style.transform = 'translate(' + (r.right + 8) + 'px,' + (r.top + r.height / 2 - 16) + 'px)';
    tip.classList.add('on');
  }
  function hideTip() { tip.classList.remove('on'); }
  rail.addEventListener('pointerover', showTip);
  rail.addEventListener('focusin', showTip);
  rail.addEventListener('pointerleave', hideTip);
  rail.addEventListener('focusout', hideTip);
  rail.addEventListener('click', hideTip);

  // ---------- Launcher ----------
  var launcher = $('#launcher'), launchInput = $('#launch-input'), launchList = $('#launch-list');
  function openLauncher() {
    if (launcher.open) return launcher.close();
    launchInput.value = '';
    fillLauncher();
    launcher.showModal();
    launchInput.focus();
  }
  function closeLauncher() { launcher.close(); }
  function fillLauncher() {
    var q = launchInput.value.trim().toLowerCase();
    var cols = el('div', { class: q ? 'group' : 'cols' });
    function row(node, name, run) {
      return el('div', { class: 'row' }, el('button', { onclick: function () { closeLauncher(); run(); } }, node, el('span', { text: name })));
    }
    if (!q) {
      GROUPS.forEach(function (g) {
        var box = el('section', { class: 'group' }, el('h2', { text: g.title }));
        g.items.forEach(function (a) { box.append(appRow(a, closeLauncher)); });
        cols.append(box);
      });
    } else {
      APPS.filter(function (a) { return a.n.toLowerCase().indexOf(q) >= 0; })
        .sort(function (a, b) { return a.n.toLowerCase().indexOf(q) - b.n.toLowerCase().indexOf(q); })
        .forEach(function (a) { cols.append(appRow(a, closeLauncher)); });
      tabs.forEach(function (t) {
        if (t.title.toLowerCase().indexOf(q) >= 0) cols.append(row(t.icon.cloneNode(true), 'Switch to tab: ' + t.title, function () { select(t.id); }));
      });
      var raw = launchInput.value.trim(), isAddress = /^\S+\.\S+$/.test(raw);
      cols.append(row(el('span', { class: 'tile plain', html: icon('search') }), (isAddress ? 'Go to ' : 'Search the web for ') + raw, function () { go(raw); }));
      cols.firstChild.classList.add('sel');
    }
    launchList.replaceChildren(cols);
    launchList.scrollTop = 0;
  }
  launchInput.addEventListener('input', fillLauncher);
  launchInput.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    var rows = Array.from(launchList.querySelectorAll('.row')), i = rows.findIndex(function (r) { return r.classList.contains('sel'); });
    e.preventDefault();
    if (i >= 0) rows[i].classList.remove('sel');
    var n = rows[(i + (e.key === 'ArrowDown' ? 1 : i < 0 ? 0 : -1) + rows.length) % rows.length];
    n.classList.add('sel');
    n.scrollIntoView({ block: 'nearest' });
  });
  $('#launch-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var b = launchList.querySelector('.row.sel button');
    if (b) b.click();
  });
  launcher.addEventListener('click', function (e) { if (e.target === launcher) closeLauncher(); });

  // ---------- Bar and shortcuts ----------
  $('#tab-new').onclick = function () { createTab(); };
  $('#btn-home').onclick = function () { go('app:home'); };
  $('#btn-settings').onclick = function () { go('app:settings'); };
  $('#btn-wall').onclick = function () { go('app:wallpapers'); };
  $('#btn-apps').onclick = openLauncher;
  $('#btn-desk').onclick = openDesktop;
  $('#btn-vm').onclick = function () { go('app:machines'); };
  $('#btn-proxy').onclick = function () { go('app:proxy'); };
  $('#btn-back').onclick = function () { step(-1); };
  $('#btn-fwd').onclick = function () { step(1); };
  function reload(t) { t.settled = false; visit(t, t.url, true); }
  $('#btn-reload').onclick = function () { reload(active()); };
  $('#address').addEventListener('submit', function (e) { e.preventDefault(); var v = omnibox.value; omnibox.blur(); go(v); });
  omnibox.addEventListener('focus', function () { omnibox.select(); });
  omnibox.addEventListener('blur', syncBar);

  var splitBtn = $('#btn-split'), menuBox = $('#menu');
  function closeMenu() { menuBox.hidden = true; splitBtn.setAttribute('aria-expanded', 'false'); }
  // items: [icon, label, action, isCurrent] or null for nothing
  function openMenu(x, y, items) {
    menuBox.replaceChildren.apply(menuBox, items.filter(Boolean).map(function (i) {
      var b = el('button', { role: 'menuitem', html: icon(i[0]), onclick: function () { closeMenu(); i[2](); } }, i[1]);
      if (i[3]) b.classList.add('now');
      return b;
    }));
    (launcher.open ? launcher : document.body).append(menuBox);   // an open dialog makes everything outside it unclickable
    menuBox.hidden = false;
    menuBox.style.left = Math.max(8, Math.min(x, innerWidth - menuBox.offsetWidth - 8)) + 'px';
    menuBox.style.top = Math.max(8, Math.min(y, innerHeight - menuBox.offsetHeight - 8)) + 'px';
  }
  menuBox.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    var n = document.activeElement[e.key === 'ArrowDown' ? 'nextElementSibling' : 'previousElementSibling'];
    if (n) n.focus();
  });
  splitBtn.onclick = function (e) {
    e.stopPropagation();
    if (splitBtn.getAttribute('aria-expanded') === 'true') return closeMenu();
    var r = splitBtn.getBoundingClientRect();
    openMenu(r.right - 240, r.bottom + 6, [['one', 'Single view', 'off'], ['cols', 'Two columns', '2'], ['three', 'Three columns', '3'], ['rows', 'Two rows', 'h']].map(function (m) {
      return [m[0], m[1], function () { setSplit(m[2]); }, split === m[2]];
    }));
    splitBtn.setAttribute('aria-expanded', 'true');
    menuBox.firstChild.focus();
  };
  document.addEventListener('click', closeMenu);
  function tabMenu(t, e) {
    e.preventDefault();
    openMenu(e.clientX, e.clientY, [
      ['reload', 'Reload', function () { reload(t); }],
      ['plus', 'Duplicate', function () { var url = t.url, n = createTab(); if (n) go(url, n); }],
      tabs.length > 1 && ['cols', 'Show beside another tab', function () { select(t.id); setSplit('2'); }],
      tabs.length > 1 && ['close', 'Close other tabs', function () { select(t.id); tabs.slice().forEach(function (o) { if (o !== t) closeTab(o); }); }],
      ['close', 'Close tab', function () { closeTab(t); }]
    ]);
  }
  function appMenu(app, e, onopen) {
    e.preventDefault();
    var on = pins.indexOf(app.n) >= 0;
    openMenu(e.clientX, e.clientY, [
      ['plus', 'Open in a new tab', function () { onopen && onopen(); openApp(app, true); }],
      !app.i && !isExternal(app.u) && ['cols', 'Open beside this tab', function () {
        onopen && onopen();
        var here = active(), t = createTab();
        if (!t) return;
        visit(t, app.u);
        activeId = here.id; shown = [here.id, t.id]; split = '2';
        layout();
      }],
      !app.i && ['pin', on ? 'Unpin' : 'Pin', function () { togglePin(app); if (launcher.open) fillLauncher(); }]
    ]);
  }

  function isFull() { return document.fullscreenElement || document.webkitFullscreenElement; }
  function enterFull() {
    var ask = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!ask || isFull()) return;
    try { var r = ask.call(root); if (r && r.catch) r.catch(function () {}); } catch (e) {}
  }
  var autoFullDone = false;
  $('#btn-full').onclick = function () {
    if (isFull()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else enterFull();
  };
  function autoFull(e) {
    if (autoFullDone) return;
    autoFullDone = true;
    if (store.get('zc_autofull') !== '0' && !(e.target.closest && e.target.closest('#btn-full'))) enterFull();
  }
  document.addEventListener('pointerdown', autoFull, { once: true, passive: true });
  document.addEventListener('keydown', autoFull, { once: true });

  function onKey(e) {
    if (root.dataset.desk || root.dataset.choose) return;   // the desktop has its own shortcuts
    var k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (e.key === 'Escape') return closeMenu();
    if (e.altKey && mod) return;                       // AltGr types characters on many keyboards
    var run =
      mod && k === 'k' ? openLauncher :
      (mod || e.altKey) && k === 't' ? createTab :
      (mod || e.altKey) && k === 'w' ? function () { closeTab(active()); } :
      (mod || e.altKey) && k === 'l' ? function () { window.focus(); omnibox.focus(); } :
      e.altKey && /^[1-8]$/.test(k) ? function () { if (tabs[k - 1]) select(tabs[k - 1].id); } : null;
    if (run) { e.preventDefault(); run(); }
  }
  document.addEventListener('keydown', onKey);


  // ---------- Opening screen ----------
  // Two ways in: Noctis OS or the original browser. Settings can skip it.
  var chooser = null;
  function closeChooser() {
    if (!chooser) return;
    var c = chooser; chooser = null;
    $('#app').inert = false;
    delete root.dataset.choose;
    c.classList.add('gone'); c.inert = true;
    setTimeout(function () { c.remove(); }, 420);
    focusSearch();
  }
  function showChooser() {
    if (chooser) return;
    function card(name, note, shot, run) {
      return el('button', { class: 'pick-card', onclick: run },
        el('img', { src: 'assets/' + shot + '.webp', alt: '', width: 960, height: 573 }),
        el('span', { class: 'pick-foot' }, el('strong', { text: name }), el('span', { text: note })));
    }
    chooser = el('section', { class: 'pick', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pick-title' },
      el('div', { class: 'scene', 'aria-hidden': 'true', html: '<img src="' + scenePic('midnight') + '" alt=""/>' + moonSvg(moonPhase(Date.now())) + '<i class="meteor"></i>' }),
      el('div', { class: 'pick-in' }, el('h1', { id: 'pick-title', class: 'pick-logo', text: 'noctis' }), el('p', { class: 'pick-sub', text: 'A desktop and a browser that live in one tab.' }),
        el('div', { class: 'pick-cards' },
          card('Noctis OS', 'Windows, files, games and live wallpapers.', 'preview-os', function () { openDesktop().then(closeChooser); }),
          card('Original Noctis', 'Just the browser, straight to the web.', 'preview-web', closeChooser)),
        el('button', { class: 'pick-blank', text: 'Open in an about:blank tab', onclick: openBlank })));
    root.dataset.choose = 'on';
    $('#app').inert = true;
    document.body.append(chooser);
    $('.pick-card', chooser).focus({ preventScroll: true, focusVisible: false });
  }
  function openBlank() {
    var w = window.open('about:blank', '_blank');
    if (!w) return toast('Allow pop-ups to open a new tab');
    try { w.document.title = 'New Tab'; w.document.body.style.cssText = 'margin:0;background:#000'; var f = w.document.createElement('iframe'); f.allow = 'fullscreen; autoplay; clipboard-read; clipboard-write'; f.src = new URL('./', location.href).href; f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0'; w.document.body.append(f); } catch (e) {}
  }

  // ---------- Start ----------
  if (!SCENES.some(function (s) { return s[0] === root.dataset.scene; })) root.dataset.scene = 'midnight';
  NoctisVM.init({ el: el, icon: icon, toast: toast, store: store,
    wispFetch: function (url) { return loadEngine('scramjet').then(function (api) { return api.wispFetch(url); }); },
    wispUrl: function () { return (window.LumenScramjet && LumenScramjet.getWisp()) || (store.get('lumen_sj_wisp') || '').trim() || 'wss://wisp2.moderncentral.net/wisp/'; } });
  restoreCustomTheme();
  applyAppearance();
  themeColor();
  renderPins();
  reopenTabs();
  booting = false;
  tickAll();
  var startIn = location.hash === '#desktop' ? '1' : store.get('noctis_start_desktop');   // 1: Noctis OS, 2: original, otherwise ask
  if (startIn === '1') openDesktop(); else if (startIn !== '2') showChooser();
  if (store.get('zc_own')) ownStore('readonly', function (f) { return f.get('wallpaper'); }).then(function (b) { if (b) { var item = b.blob ? b : { blob: b, kind: 'image' }; ownKind = item.kind || 'image'; useOwn(item.blob); if (store.get('zc_wallpaper') === 'own') refreshHomes(); } }, function () {});

  // Noctis' own files are kept on this device too, so it opens from disk instead of the network.
  if ('serviceWorker' in navigator) window.addEventListener('load', function () { navigator.serviceWorker.register('noctis-sw.js').catch(function () {}); });

  // Once the home screen is painted, get the engine ready so the first page opens quickly.
  var idle = window.requestIdleCallback || function (f) { setTimeout(f, 200); };
  idle(function () {
    startEngine(engineOrder()[0]).then(function (api) { if (!document.hidden) pinnedApps().slice(0, 4).forEach(function (a) { if (!isExternal(a.u)) api.warm(a.u); }); return api; }).catch(function (e) { console.warn('[Noctis] The proxy is not ready yet:', e); });
  }, { timeout: 1500 });
})();
