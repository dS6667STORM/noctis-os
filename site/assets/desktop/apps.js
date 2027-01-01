/* Noctis desktop, part 2: the programs. Everything here works on the files and windows from shell.js. */
(function () {
  'use strict';
  const W = window.NoctisDesk;
  const { h, fill, glyph, art, clamp, bytes, S, set, save, media, fs, dirOf, nameOf, extOf, join, HOME, BIN, kindOf, typeLabel, shownName, nodeIcon, winPath, app, apps, info, appIcon, launch, openPath, menu, alertBox, confirmBox, dialog, promptBox, pickFile, notify, openWin, play, range } = W;
  const host = () => W.host();
  const tool = (g, label, run, o) => h('button.w-tool', Object.assign({ 'aria-label': label, title: label, onclick: run }, o), glyph(g, 17));
  const under = (b, items) => { const r = b.getBoundingClientRect(); menu(r.left, r.bottom + 4, items); };

  // Tabs in the title bar, as in File Explorer, Notepad, Terminal and the browser.
  function tabStrip(win, make) {
    const row = h('div.w-tabs', { role: 'tablist' }), list = [];
    win.head.replaceWith(h('div.w-tabhead', {}, row, h('button.w-tabadd', { 'aria-label': 'New tab', title: 'New tab', onclick: () => api.open() }, glyph('plus', 15))));
    win.bar.classList.add('tall');
    const api = {
      list, cur: null,
      open(arg) {
        const t = { strip: list };
        t.icon = h('span'); t.label = h('span.w-tabt');
        t.el = h('div.w-tab', { role: 'tab', onpointerdown: e => { if (!e.button && !e.target.closest('button')) { api.select(t); carry(t, e); } }, onauxclick: e => { if (e.button === 1) api.close(t); },
          oncontextmenu: e => { e.preventDefault(); e.stopPropagation(); menu(e.clientX, e.clientY, [{ t: 'New tab', i: 'plus', run: () => api.open() }, t.copy && { t: 'Duplicate', i: 'copy', run: () => t.copy() }, t.reload && { t: 'Reload', i: 'refresh', run: () => t.reload() }, '-', { t: 'Close tab', i: 'close', run: () => api.close(t) }, { t: 'Close other tabs', i: 'close', off: list.length < 2, run: async () => { for (const x of list.slice()) if (x !== t) await api.close(x); } }]); } }, t.icon, t.label, h('button', { 'aria-label': 'Close tab', onclick: () => api.close(t) }, glyph('close', 13)));
        t.set = (title, icon) => {
          t.title = title; t.label.textContent = title; t.el.title = title;
          if (icon) { t.icon.replaceWith(icon); t.icon = icon; }
          if (api.cur === t) win.setTitle(title);
        };
        list.push(t); row.append(t.el);
        t.node = make(t, arg);
        win.body.append(t.node);
        api.select(t);
        play(t.el, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 160);
        return t;
      },
      select(t) {
        api.cur = t;
        list.forEach(x => { x.el.classList.toggle('on', x === t); x.el.setAttribute('aria-selected', x === t); x.node.hidden = x !== t; });
        win.setTitle(t.title || '');
        t.el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        if (t.shown) t.shown();
      },
      async close(t) {
        if (t.leave && await t.leave() === false) return;
        const i = list.indexOf(t);
        if (i < 0) return;
        if (list.length === 1) { list.pop(); if (t.dispose) t.dispose(); return W.close(win, true); }
        list.splice(i, 1);
        if (t.dispose) t.dispose();
        t.el.remove(); t.node.remove();
        if (api.cur === t) api.select(list[Math.min(i, list.length - 1)]);
      }
    };
    win.onclose = async () => { for (const t of list.slice()) if (t.leave) { api.select(t); if (await t.leave() === false) return false; } };
    win.dispose = () => list.forEach(t => t.dispose && t.dispose());
    return api;
  }

  // Drag a tab sideways to move it.
  function carry(t, e) {
    const row = t.el.parentNode, x0 = e.clientX; let live = false;
    const move = ev => {
      if (!live && Math.abs(ev.clientX - x0) < 6) return; live = true; t.el.classList.add('carry');
      const over = [...row.children].find(n => { const r = n.getBoundingClientRect(); return n !== t.el && ev.clientX > r.left + r.width * .25 && ev.clientX < r.right - r.width * .25; });
      if (over) { const before = t.el.compareDocumentPosition(over) & 2, a = t.el.getBoundingClientRect().left; over[before ? 'before' : 'after'](t.el); play(t.el, [{ transform: 'translateX(' + (a - t.el.getBoundingClientRect().left) + 'px)' }, { transform: 'none' }], 200); }
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); t.el.classList.remove('carry'); const o = [...row.children]; t.strip.sort((a, b) => o.indexOf(a.el) - o.indexOf(b.el)); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }

  // ---------- File Explorer ----------
  app('explorer', { name: 'File Explorer', words: 'files folders documents', run(path) {
    const win = openWin({ app: 'explorer', w: 980, h: 620, minW: 420, minH: 300 });
    const tabs = tabStrip(win, (t, p) => explorer(t, p || 'home', tabs));
    tabs.open(path);
    win.receive = p => tabs.open(p);
    return win;
  } });
  function explorer(t, first, tabs) {
    const st = { path: '', hist: [], at: -1, q: '', by: 'n', dir: 1, modes: {} };
    const crumbs = h('div.w-crumbs'), main = h('div.w-exmain'), status = h('div.w-status'), bar = h('div.w-cmd'), side = h('nav.w-exside', { 'aria-label': 'Folders' });
    const search = h('input', { type: 'text', 'aria-label': 'Search this folder', spellcheck: 'false', oninput: () => { st.q = search.value.trim().toLowerCase(); draw(); } });
    const back = tool('back', 'Back', () => step(-1)), fwd = tool('fwd', 'Forward', () => step(1)), up = tool('upto', 'Up', () => go(st.path === '/' || st.path === BIN ? 'home' : dirOf(st.path)));
    let view = null, box = null;
    const label = p => p === 'home' ? 'Home' : p === BIN ? 'Recycle Bin' : nameOf(p);
    const iconOf = (p, s) => p === 'home' ? h('span.w-homeg', {}, glyph('home', s)) : p === '/' ? art('pc', s) : p === BIN ? art(fs.list(BIN).length ? 'bin-full' : 'bin', s) : nodeIcon(fs.get(p) || { p, d: true }, s);
    const mode = () => st.modes[st.path] || (st.path === '/Pictures' || st.path === '/Videos' ? 'icons' : st.path === '/' ? 'tiles' : 'list');

    function go(p, keep) {
      if (p !== 'home' && p !== BIN && !(fs.get(p) || {}).d) return alertBox('Location not available', winPath(p) + ' could not be found.');
      if (!keep) { st.hist.length = st.at + 1; st.hist.push(p); st.at++; }
      st.path = p; st.q = search.value = '';
      search.placeholder = 'Search ' + label(p);
      t.set(label(p), iconOf(p, 16));
      box = h('div.w-exlist');
      view = W.fileView(box, {
        dir: () => p, mode, open: x => { const n = fs.get(x); n && n.d && p !== BIN ? go(x) : openPath(x); }, onselect: tell, none: st.q ? 'Nothing matches your search.' : p === BIN ? 'The Recycle Bin is empty.' : undefined,
        items: () => list().map(n => ({ p: n.p, n })),
        head: () => h('div.w-cols', {}, [['n', 'Name'], ['m', p === BIN ? 'Date deleted' : 'Date modified'], ['t', 'Type'], ['s', 'Size']].map(([k, name]) => h('button', { text: name + (st.by === k ? st.dir > 0 ? '  ↑' : '  ↓' : ''), onclick: () => { st.dir = st.by === k ? -st.dir : 1; st.by = k; draw(); } }))),
        menu: (x, y, v) => menu(x, y, [{ t: 'View', i: 'view', sub: viewItems() }, { t: 'Sort by', i: 'sort', sub: sortItems() }, { t: 'Refresh', i: 'refresh', run: draw }, '-', ...(p === BIN ? [{ t: 'Empty Recycle Bin', i: 'trash', off: !fs.list(BIN).length, run: W.emptyBin }] : p === '/' ? [] : [{ t: 'Paste', i: 'paste', off: !W.clipHas(), run: v.act.paste }, { t: 'New', i: 'plus', sub: W.newItems(p, v) }, { t: 'Add files from your computer', i: 'upload', run: () => W.pickFromDevice(p) }, '-', { t: 'Open in Terminal', i: 'key', run: () => apps.terminal.run(p) }])])
      });
      if (p !== 'home') box.dataset.drop = p;
      draw();
    }
    const list = () => {
      if (st.path === 'home') return [];
      const src = st.q ? fs.all().filter(n => (st.path === '/' || n.p.startsWith(st.path + '/')) && nameOf(n.p).toLowerCase().includes(st.q)) : fs.list(st.path);
      return W.sortNodes(src, st.by, st.dir);
    };
    const step = by => { const to = st.at + by; if (st.hist[to]) { st.at = to; go(st.hist[to], true); } };
    const viewItems = () => [['icons', 'Large icons', 'view'], ['tiles', 'Tiles', 'apps'], ['list', 'Details', 'list']].map(([k, n, g]) => ({ t: n, i: g, on: mode() === k, run: () => { st.modes[st.path] = k; draw(); } }));
    const sortItems = () => [['n', 'Name'], ['m', 'Date modified'], ['t', 'Type'], ['s', 'Size']].map(([k, n]) => ({ t: n, on: st.by === k, run: () => { st.by = k; draw(); } })).concat('-', [[1, 'Ascending'], [-1, 'Descending']].map(([d, n]) => ({ t: n, on: st.dir === d, run: () => { st.dir = d; draw(); } })));

    function draw() {
      back.disabled = st.at <= 0; fwd.disabled = st.at >= st.hist.length - 1; up.disabled = st.path === 'home';
      const parts = st.path === 'home' || st.path === BIN ? [st.path] : st.path.split('/').reduce((a, x) => x ? a.concat((a.length > 1 ? a[a.length - 1] : '') + '/' + x) : a, ['/']);
      crumbs.replaceChildren(iconOf(st.path, 16), ...parts.flatMap(p => [glyph('right', 12), h('button', { text: label(p), 'data-drop': p === 'home' ? null : p, onclick: e => { e.stopPropagation(); go(p); } })]));
      if (st.path === 'home') main.replaceChildren(homePage());
      else {
        main.replaceChildren(box); view.draw();
        if (st.path === '/' && !st.q) {
          const meter = h('div.w-drive', {}, art('drive', 46), h('div', {}, h('b', { text: 'Local Disk (C:)' }), h('div.w-meter', {}, h('i')), h('small', { text: 'Measuring…' })));
          box.append(h('h4.w-exh', { text: 'Devices and drives' }), meter);
          W.usage().then(u => { meter.querySelector('i').style.width = Math.max(1, u.used / u.total * 100) + '%'; meter.querySelector('small').textContent = bytes(u.total - u.used) + ' free of ' + bytes(u.total); });
        }
      }
      drawSide(); tell();
    }
    function homePage() {
      const files = W.sortNodes(fs.all().filter(n => !n.d && !n.app), 'm', -1).slice(0, 12);
      return h('div.w-exhome', {}, h('h4.w-exh', { text: 'Quick access' }), h('div.w-quickf', {}, HOME.map(n => h('button', { 'data-drop': '/' + n, onclick: () => go('/' + n) }, nodeIcon(fs.get('/' + n), 44), h('span', {}, h('b', { text: n }), h('small', { text: fs.list('/' + n).length + ' items' }))))),
        h('h4.w-exh', { text: 'Recent files' }), h('div.w-recentf', {}, files.map(n => h('button', { onclick: () => openPath(n.p) }, nodeIcon(n, 22), h('span', { text: shownName(n) }), h('small', { text: new Date(n.m).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' }) }), h('small', { text: nameOf(dirOf(n.p)) })))));
    }
    function drawSide() {
      const item = p => h('button' + (st.path === p ? '.on' : ''), { 'data-drop': p === 'home' ? null : p, onclick: () => go(p), oncontextmenu: e => { if (p === BIN) { e.preventDefault(); menu(e.clientX, e.clientY, [{ t: 'Empty Recycle Bin', i: 'trash', off: !fs.list(BIN).length, run: W.emptyBin }]); } } }, iconOf(p, 18), h('span', { text: label(p) }));
      side.replaceChildren(item('home'), h('hr'), ...HOME.map(n => item('/' + n)), h('hr'), item('/'), item(BIN));
    }
    function tell() {
      if (!view) return;
      const n = st.path === 'home' ? 0 : list().length, ps = view.paths(), a = view.act, some = ps.length > 0, bin = st.path === BIN;
      fill(status, h('span', { text: st.path === 'home' ? '' : n + (n === 1 ? ' item' : ' items') }), some && h('span', { text: ps.length + ' selected' + (ps.every(p => fs.get(p) && !fs.get(p).d) ? '  ' + bytes(ps.reduce((s, p) => s + fs.size(fs.get(p)), 0)) : '') }),
        h('span.w-push'), tool('list', 'Details', () => { st.modes[st.path] = 'list'; draw(); }), tool('view', 'Large icons', () => { st.modes[st.path] = 'icons'; draw(); }));
      const newB = h('button.w-cmdb', { disabled: st.path === 'home' || st.path === '/' || bin, onclick: () => under(newB, W.newItems(st.path, view)) }, glyph('plus', 16), 'New', glyph('down', 11));
      const sortB = h('button.w-cmdb', { onclick: () => under(sortB, sortItems()) }, glyph('sort', 16), 'Sort', glyph('down', 11)), viewB = h('button.w-cmdb', { onclick: () => under(viewB, viewItems()) }, glyph('view', 16), 'View', glyph('down', 11));
      const moreB = tool('more', 'More', () => under(moreB, [{ t: 'Select all', i: 'check', run: a.all }, { t: 'Add files from your computer', i: 'upload', off: st.path[0] !== '/' || st.path === '/' || bin, run: () => W.pickFromDevice(st.path) }, { t: 'Save to your computer', i: 'download', off: !some, run: () => ps.forEach(W.exportFile) }, '-', { t: 'Show file name extensions', on: S.showExt, run: () => { set({ showExt: !S.showExt }); draw(); } }]));
      bar.replaceChildren(...(bin ? [h('button.w-cmdb', { disabled: !n, onclick: W.emptyBin }, glyph('trash', 16), 'Empty Recycle Bin'), h('button.w-cmdb', { disabled: !some, onclick: () => ps.forEach(fs.restore) }, glyph('undo', 16), 'Restore the selected items')] :
        [newB, h('hr'), tool('cut', 'Cut', a.cut, { disabled: !some }), tool('copy', 'Copy', a.copy, { disabled: !some }), tool('paste', 'Paste', a.paste, { disabled: !W.clipHas() || st.path === 'home' || st.path === '/' }), tool('rename', 'Rename', a.rename, { disabled: ps.length !== 1 }), tool('trash', 'Delete', a.trash, { disabled: !some })]), h('hr'), sortB, viewB, h('hr'), moreB);
    }
    crumbs.addEventListener('click', () => {
      const i = h('input.w-pathin', { type: 'text', value: st.path === 'home' ? 'Home' : winPath(st.path), 'aria-label': 'Address', spellcheck: 'false', onblur: () => draw(), onkeydown: e => {
        if (e.key === 'Escape') draw();
        if (e.key === 'Enter') { const p = resolve('/', i.value); if (!p) return alertBox('Location not available', i.value + ' could not be found.'); const n = fs.get(p); n.d ? go(p) : openPath(p); }
      } });
      crumbs.replaceChildren(i); i.focus(); i.select();
    });
    t.dispose = fs.watch(() => { if (st.path !== 'home' && st.path !== BIN && !fs.get(st.path)) go('home'); else draw(); });
    const node = h('div.w-ex', { onkeydown: e => { if (e.key === 'Backspace' && !e.target.closest('input')) step(-1); } }, h('div.w-nav', {}, back, fwd, up, tool('refresh', 'Refresh', () => draw()), crumbs, h('label.w-exsearch', {}, search, glyph('search', 15))), bar, h('div.w-exbody', {}, side, main), status);
    go(first);
    return node;
  }
  // Understands C:\Users\Name\Documents, /Documents, ~ and .. and ignores upper and lower case.
  function resolve(cwd, raw) {
    let s = raw.trim().replace(/^"|"$/g, '').replace(/\\/g, '/');
    if (/^(home|~)$/i.test(s)) return '/';
    if (/^recycle bin$/i.test(s)) return BIN;
    const pre = ('c:/users/' + S.name).toLowerCase();
    if (s.toLowerCase().startsWith(pre)) s = s.slice(pre.length) || '/';
    else if (/^c:\/?$/i.test(s)) s = '/';
    s = s.replace(/^~/, '');
    let at = s[0] === '/' ? '/' : cwd;
    for (const x of s.split('/')) {
      if (!x || x === '.') continue;
      if (x === '..') { at = dirOf(at); continue; }
      const n = fs.list(at).find(q => nameOf(q.p).toLowerCase() === x.toLowerCase());
      if (!n) return null;
      at = n.p;
    }
    return at;
  }

  // ---------- Browser (through the Noctis proxy) ----------
  const FAVS = [['YouTube', 'https://youtube.com'], ['Reddit', 'https://reddit.com'], ['GitHub', 'https://github.com'], ['CrazyGames', 'https://www.crazygames.com']];
  app('browser', { name: 'Browser', words: 'web internet edge', run(arg) {
    arg = typeof arg === 'string' ? { url: arg } : arg || {};
    const own = arg.app && info(arg.app), win = openWin({ app: arg.app || 'browser', w: own ? 1120 : 1220, h: own ? 740 : 760, minW: 380, minH: 300 });
    if (own || arg.blob) {
      const t = { set: (title) => win.setTitle(title || (own ? own.name : arg.title)) };
      win.body.append(page(t, arg, win, true));
      win.dispose = () => t.dispose();
      if (own) win.head.prepend(tool('back', 'Back', () => t.step(-1)), tool('refresh', 'Reload', () => t.reload()));
      win.setTitle(own ? own.name : arg.title);
      return win;
    }
    const tabs = tabStrip(win, (t, a) => page(t, a || {}, win, false, a2 => tabs.open(a2)));
    win.el.classList.add('w-browser');
    tabs.open(arg);
    win.receive = a => tabs.open(a);
    win.el.addEventListener('keydown', e => {
      const k = e.key.toLowerCase(), c = tabs.cur, on = (e.ctrlKey || e.metaKey) && !e.altKey;
      const run = on && k === 'f' ? () => c.find() : on && k === 'l' ? () => c.address() : on && k === 'h' ? () => tabs.open({ url: 'noctis:history' }) : on && k === 'd' ? () => c.fav() : on && k === 'r' ? () => c.reload()
        : on && (k === '=' || k === '+') ? () => c.zoom(10) : on && k === '-' ? () => c.zoom(-10) : on && k === '0' ? () => c.zoom(0) : null;
      if (run) { e.preventDefault(); e.stopPropagation(); run(); }
    });
    return win;
  } });
  const siteOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
  const siteIcon = (u, s) => { const t = host().site(u); t.style.setProperty('--s', s + 'px'); return h('span.w-i.w-web', { style: { '--s': s + 'px' } }, t); };
  const siteColor = u => { const a = host().apps.find(x => siteOf(x.u) === siteOf(u)); return (a && a.c) || '#5a7397'; };
  const favs = () => (S.favs || FAVS).slice();

  // Where you have been, newest first, kept only in this browser.
  function visited(u, title) {
    if (!/^https?:/.test(u)) return;
    const list = (S.history || []).filter(x => x[0] !== u); list.unshift([u, title || siteOf(u), Date.now()]);
    S.history = list.slice(0, 300); save();
  }
  function page(t, arg, win, bare, openTab) {
    const st = { url: '', hist: [], at: -1, serial: 0, frame: null, busy: null, dead: false, zoom: 100 };
    const view = h('div.w-web1'), prog = h('i.w-prog');
    const omni = h('input', { type: 'text', placeholder: 'Search or type a site', 'aria-label': 'Address', autocomplete: 'off', spellcheck: 'false', onfocus: () => { box.classList.add('typing'); omni.value = st.url && !st.url.startsWith('noctis:') ? st.url : ''; omni.select(); hints(omni, box); }, onblur: () => { box.classList.remove('typing'); setTimeout(closeHints, 120); }, oninput: () => hints(omni, box), onkeydown: e => hintKeys(e, omni) });
    const where = h('span.w-where', { onpointerdown: e => { e.preventDefault(); omni.focus(); } });
    const shield = h('button.w-shield', { type: 'button', 'aria-label': 'Connection', onclick: () => site() });
    const back = tool('back', 'Back', () => t.step(-1)), fwd = tool('fwd', 'Forward', () => t.step(1)), reload = tool('refresh', 'Reload', () => st.busy ? stop() : t.reload()), star = tool('star', 'Add to favorites', () => t.fav());
    const box = h('label.w-omni', {}, shield, omni, where, star), favbar = h('div.w-favs');
    const more = tool('more', 'More', () => { const r = more.getBoundingClientRect(), m = menu(r.right - 264, r.bottom + 6, [{ t: 'New tab', i: 'plus', run: () => openTab({}) }, { t: 'New window', i: 'window', run: () => apps.browser.run() }, '-', { t: 'History', i: 'clock', k: 'Ctrl+H', run: () => openTab({ url: 'noctis:history' }) }, { t: 'Favorites bar', i: 'star', on: !!S.favbar, run: () => { set({ favbar: !S.favbar }); sync(); } }, { t: 'Find on page', i: 'search', k: 'Ctrl+F', off: !st.frame, run: () => t.find() }, '-',
      { t: 'Zoom in', i: 'plus', k: st.zoom + '%', off: !st.frame, run: () => t.zoom(10) }, { t: 'Zoom out', i: 'minus', off: !st.frame, run: () => t.zoom(-10) }, { t: 'Full screen', i: 'full', run: () => W.goFull() }, '-', { t: 'Open in a Noctis tab', i: 'open', off: !web(), run: () => host().openTab(st.url) }, { t: 'Proxy settings', i: 'shield', run: () => launch('settings', 'network') }]); m.style.width = '264px'; });
    const web = () => /^https?:/.test(st.url);
    function site() {
      const r = shield.getBoundingClientRect(), s = W.proxyState();
      if (!web()) return omni.focus();
      menu(r.left - 6, r.bottom + 10, [{ t: siteOf(st.url), i: 'globe', off: true }, { t: st.url.startsWith('https') ? 'Secure connection' : 'Not encrypted by the site', i: st.url.startsWith('https') ? 'lock' : 'info', off: true }, { t: 'Proxy: ' + W.PROXY[s.state] + (s.ms ? ', ' + s.ms + ' ms' : ''), i: 'shield', off: true }, { t: (s.blocked || 0) + ' ads and trackers blocked', i: 'check', off: true }, '-', { t: 'Copy address', i: 'copy', run: () => navigator.clipboard && navigator.clipboard.writeText(st.url) }]);
    }
    function sync() {
      if (bare) return;
      back.disabled = st.at <= 0; fwd.disabled = st.at >= st.hist.length - 1; star.hidden = !web(); reload.disabled = !web();
      star.classList.toggle('on', favs().some(x => x[1] === st.url));
      let path = ''; try { const u = new URL(st.url); path = decodeURI(u.pathname + u.search).replace(/^\/$/, ''); } catch (e) {}
      fill(where, web() ? [h('b', { text: siteOf(st.url) }), h('span', { text: path })] : [h('span', { text: st.url === 'noctis:history' ? 'History' : 'Search or type a site' })]);
      const s = W.proxyState(); shield.dataset.s = s.state; shield.title = web() ? 'About this site' : 'Proxy: ' + W.PROXY[s.state]; fill(shield, glyph(web() ? (st.url.startsWith('https') ? 'lock' : 'info') : 'search', 15));
      favbar.hidden = !(S.favbar && favs().length);
      if (!favbar.hidden) fill(favbar, favs().map(([n, u]) => h('button', { title: u, onclick: () => visit(u), onpointerenter: () => host().warm(u), oncontextmenu: e => favMenu(e, u) }, siteIcon(u, 16), h('span', { text: n }))));
    }
    function favMenu(e, u) { e.preventDefault(); menu(e.clientX, e.clientY, [{ t: 'Open', i: 'open', run: () => visit(u) }, { t: 'Open in new tab', i: 'plus', run: () => openTab({ url: u }) }, '-', { t: 'Remove', i: 'trash', run: () => { set({ favs: favs().filter(x => x[1] !== u) }); sync(); if (!st.url) home(); } }]); }

    // ----- Suggestions under the address -----
    let list = null, picks = [], pickAt = -1, asked = 0;
    function closeHints() { if (list) { list.remove(); list = null; } picks = []; pickAt = -1; }
    function hints(input, near) {
      const q = input.value.trim(), low = q.toLowerCase(), typed = q && q !== st.url;
      const known = favs().map(([n, u]) => [u, n]).concat((S.history || []).map(x => [x[0], x[1]]), host().apps.map(a => [a.u, a.n]));
      const seen = new Set(), hits = known.filter(([u, n]) => { const s = siteOf(u), key = u.replace(/\/$/, ''); if (seen.has(key)) return false; const ok = typed ? s.startsWith(low) || n.toLowerCase().includes(low) || u.toLowerCase().includes(low) : (S.history || []).some(x => x[0] === u); if (ok) seen.add(key); return ok; })
        .map(x => [x, typed && siteOf(x[0]).startsWith(low) ? 0 : 1]).sort((a, b) => a[1] - b[1]).slice(0, typed ? 5 : 6).map(x => x[0]);
      draw(input, near, typed ? [{ q }] : [], hits.map(([u, n]) => ({ u, n })), []);
      if (hits[0] && typed) host().warm(hits[0][0]);
      if (!typed || /^https?:|^\S+\.\S{2,}$/.test(q)) return;
      const mine = ++asked;
      setTimeout(() => { if (mine !== asked || !list) return; host().suggest(q).then(words => { if (mine === asked && list && input.value.trim() === q) draw(input, near, [{ q }], hits.slice(0, 3).map(([u, n]) => ({ u, n })), words.filter(w => w.toLowerCase() !== low).slice(0, 5).map(w => ({ q: w }))); }); }, 140);
    }
    function draw(input, near, first, sites, words) {
      const all = first.concat(sites, words); if (!all.length) return closeHints();
      const keep = pickAt; if (!list) { list = h('div.w-hints', { onpointerdown: e => e.preventDefault() }); node.append(list); }
      const a = near.getBoundingClientRect(), b = node.getBoundingClientRect(), z = b.width / node.offsetWidth || 1;
      Object.assign(list.style, { left: (a.left - b.left) / z + 'px', top: (a.bottom - b.top) / z + 6 + 'px', width: a.width / z + 'px' });
      picks = all; pickAt = Math.min(keep, all.length - 1);
      fill(list, all.map((x, i) => h('button' + (i === pickAt ? '.on' : ''), { type: 'button', onclick: () => { input.blur(); closeHints(); visit(x.u || x.q); } }, x.u ? siteIcon(x.u, 18) : glyph('search', 16), h('b', { text: x.n || x.q }), x.u ? h('small', { text: siteOf(x.u) }) : i === 0 && first.length ? h('small', { text: 'Search or open' }) : null)));
    }
    function hintKeys(e, input) {
      if (e.key === 'Escape') { if (list) closeHints(); else input.blur(); return e.stopPropagation(); }
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && picks.length) { e.preventDefault(); pickAt = (pickAt + (e.key === 'ArrowDown' ? 1 : -1) + picks.length + (pickAt < 0 && e.key === 'ArrowUp' ? 1 : 0)) % picks.length; [...list.children].forEach((n, i) => n.classList.toggle('on', i === pickAt)); input.value = picks[pickAt].u || picks[pickAt].q; }
    }

    // ----- Going places -----
    function visit(raw, keep) {
      const inside = raw === 'noctis:history', url = inside ? raw : raw ? host().normalize(raw) : '';
      if (url.startsWith('app:')) return;
      if (url && host().isExternal(url)) return host().openExternal(url);
      if (!keep && st.hist[st.at] !== url) { st.hist.length = st.at + 1; st.hist.push(url); st.at++; }
      closeHints(); closeFind();
      st.url = url; st.settled = false;
      if (!url || inside) { st.serial++; idle(); st.frame = st.cover = null; if (inside) { history(); t.set('History', glyph('clock', 16)); } else { home(); t.set('New tab', appIcon('browser', 16)); } }
      else { t.set(bare && arg.app ? info(arg.app).name : siteOf(url), siteIcon(url, 16)); load(); }
      sync();
    }
    async function load() {
      const serial = ++st.serial, cur = () => serial === st.serial && !st.dead, first = !st.frame;
      if (first) {
        st.frame = host().frame('Web page');
        st.frame.addEventListener('load', () => {
          if (!real()) return;
          idle(); if (host().blankError(st.frame)) return cover(new Error('No answer from ' + siteOf(st.url)));
          follow(true);
          try { st.frame.contentWindow.addEventListener('pointerdown', () => { W.closePanels(); win.focus(); closeHints(); }, true); st.frame.contentWindow.addEventListener('keydown', e => { W.onKey(e); if (!e.defaultPrevented && (e.ctrlKey || e.metaKey) && /^[flhd]$/i.test(e.key)) { e.preventDefault(); win.el.dispatchEvent(new KeyboardEvent('keydown', { key: e.key, ctrlKey: true, bubbles: true })); } }, true); } catch (e) {}
          if (st.zoom !== 100) applyZoom();
        });
        view.replaceChildren(st.frame);
      }
      // A page that is already open stays on screen until the next one is ready, as in any browser.
      if (first || st.cover) cover(); busy();
      try { await host().openPage(st.frame, st.url, cur); }
      catch (e) { if (cur()) { idle(); cover(e); } }
    }
    function stop() { st.serial++; idle(); try { st.frame.contentWindow.stop(); } catch (e) {} }
    const real = () => st.frame && host().realUrl(st.frame);
    function cover(err) {
      if (st.cover) st.cover.remove();
      const own = bare && arg.app, name = own ? info(arg.app).name : siteOf(st.url), pic = s => own ? appIcon(arg.app, s) : siteIcon(st.url, s);
      st.cover = err ? h('div.w-cover.w-oops', { role: 'alert' }, pic(56), h('h3', { text: name + ' didn’t open' }), h('p', { text: 'The site may be down, or it may not allow proxies. Trying again often works.' }), h('div', {}, h('button.w-btn.pri', { text: 'Try again', onclick: load }), h('button.w-btn', { text: 'Open outside Noctis', onclick: () => host().openExternal(st.url) })), h('small', { text: String(err.message || err) }))
        : h('div.w-cover', {}, h('div.w-coming', {}, pic(own ? 84 : 60)));
      view.append(st.cover);
    }
    function busy() {
      clearInterval(st.busy); const began = Date.now(); let bar = 0;
      if (t.el) t.el.classList.add('busy');
      fill(reload, glyph('close', 17)); reload.title = 'Stop';
      prog.className = 'w-prog'; prog.style.transform = 'scaleX(0)'; void prog.offsetWidth; prog.classList.add('on');
      st.busy = setInterval(() => {
        const s = (Date.now() - began) / 1000; bar = Math.max(bar, 1 - Math.exp(-s / 1.6)) * .999; prog.style.transform = 'scaleX(' + Math.min(.92, bar) + ')';
        const there = real();
        if (there && st.cover) try { const d = st.frame.contentDocument; if (d.readyState !== 'loading' && d.body && d.body.childElementCount) { st.cover.remove(); st.cover = null; } } catch (e) {}
        if (there && there !== st.url && !st.cover) follow(true);
        if (s > 30) idle();
      }, 40);
    }
    function idle() {
      const was = st.busy; clearInterval(st.busy); st.busy = null; if (t.el) t.el.classList.remove('busy');
      if (st.cover) { st.cover.remove(); st.cover = null; }
      fill(reload, glyph('refresh', 17)); reload.title = 'Reload';
      if (was) { prog.style.transform = 'scaleX(1)'; prog.classList.add('done'); }
    }
    function follow(now) {
      if (!st.frame || (st.busy && !now) || arg.blob) return;
      const u = real(); if (!u) return;
      if (u !== st.url) {
        if (st.settled) { st.hist.length = st.at + 1; st.hist.push(u); st.at++; } else st.hist[st.at] = u;
        st.url = u; if (!bare) t.set(t.title, siteIcon(u, 16)); sync();
      }
      st.settled = true;
      try { const title = st.frame.contentDocument.title || siteOf(u); if (title !== t.title) { if (bare) t.title = title; t.set(title); } if (st.noted !== u + title && st.frame.contentDocument.title) { st.noted = u + title; visited(u, title); } } catch (e) {}
    }
    const poll = setInterval(() => { if (!document.hidden) follow(); }, 1000);

    // ----- New tab and history -----
    function home() {
      const hour = new Date().getHours(), hi = (hour < 5 ? 'Good night' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening') + (S.name && S.name !== 'User' ? ', ' + S.name : '');
      const q = h('input', { type: 'text', placeholder: 'Search or type a site', 'aria-label': 'Search the web', autocomplete: 'off', spellcheck: 'false', oninput: () => hints(q, form), onkeydown: e => hintKeys(e, q), onblur: () => setTimeout(closeHints, 120) });
      const form = h('form', { onsubmit: e => { e.preventDefault(); if (q.value.trim()) visit(q.value); } }, glyph('search', 20), q);
      const mine = favs(), sites = mine.concat(S.web.map(n => host().apps.find(a => a.n === n)).filter(Boolean).map(a => [a.n, a.u])).filter((x, i, l) => l.findIndex(y => siteOf(y[1]) === siteOf(x[1])) === i).slice(0, 11);
      const recent = (S.history || []).filter((x, i, l) => l.findIndex(y => siteOf(y[0]) === siteOf(x[0])) === i).slice(0, 6);
      fill(view, h('div.w-newtab', {}, h('div.w-ntin', {}, h('h1', { text: hi }), form,
        h('div.w-sites', {}, sites.map(([n, u]) => h('button', { onclick: () => visit(u), onpointerenter: () => host().warm(u), onauxclick: e => { if (e.button === 1) openTab({ url: u }); }, oncontextmenu: e => mine.some(x => x[1] === u) ? favMenu(e, u) : e.preventDefault() }, h('span', { style: { '--c': siteColor(u) } }, siteIcon(u, 34)), h('b', { text: n }))),
          h('button', { onclick: async () => { const v = await promptBox('Add a shortcut', 'https://', 'Address of the site'); const u = v && host().normalize(v.trim()); if (u && /^https?:\/\/.+\./.test(u)) { set({ favs: favs().concat([[siteOf(u).split('.')[0].replace(/^./, c => c.toUpperCase()), u]]) }); home(); sync(); } } }, h('span.add', {}, glyph('plus', 24)), h('b', { text: 'Add' }))),
        recent.length > 1 && h('section', {}, h('header', {}, h('h2', { text: 'Recent' }), h('button', { text: 'See all', onclick: () => visit('noctis:history') })), h('div.w-recent', {}, recent.map(([u, n, at]) => h('button', { onclick: () => visit(u), onpointerenter: () => host().warm(u) }, siteIcon(u, 30), h('span', {}, h('b', { text: n }), h('small', { text: siteOf(u) + ', ' + W.ago(at).toLowerCase() })))))))));
      st.q = q;
      // Say hello to the first few sites now, so the slow part is over if one of them is opened.
      const mark = st.serial; setTimeout(() => { if (mark === st.serial && !st.dead) recent.map(x => x[0]).concat(sites.map(x => x[1])).slice(0, 5).forEach(u => host().warm(u)); }, 500);
    }
    function history() {
      const rows = h('div'), q = h('input', { type: 'text', placeholder: 'Search history', 'aria-label': 'Search history', oninput: () => show() });
      function show() {
        const low = q.value.trim().toLowerCase(), l = (S.history || []).filter(x => !low || (x[0] + x[1]).toLowerCase().includes(low)); let day = '';
        fill(rows, l.length ? l.map(([u, n, at]) => { const d = new Date(at).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }), head = d !== day && h('h3', { text: day = d }); return [head, h('div.w-hrow', {}, h('time', { text: W.timeStr(new Date(at)) }), siteIcon(u, 20), h('button', { onclick: () => visit(u), title: u }, h('b', { text: n }), h('small', { text: siteOf(u) })), tool('close', 'Remove', () => { S.history = S.history.filter(x => x[0] !== u); save(); show(); }))]; }) : h('p.w-empty', { text: low ? 'Nothing matches that.' : 'Sites you visit show up here. The list never leaves this browser.' }));
      }
      fill(view, h('div.w-hist', {}, h('div', {}, h('header', {}, h('h1', { text: 'History' }), h('label.w-search', {}, glyph('search', 16), q), h('button.w-btn', { text: 'Clear all', onclick: async () => { if (await confirmBox('Clear your history?', 'The list of sites you visited will be removed from this browser.', 'Clear')) { S.history = []; save(); show(); } } })), rows)));
      show();
    }

    // ----- Find and zoom -----
    let finder = null;
    function closeFind() { if (finder) { finder.remove(); finder = null; } }
    t.find = () => {
      if (!st.frame) return; if (finder) return finder.querySelector('input').select();
      const look = back => { try { st.frame.contentWindow.find(q.value, false, back, true); q.focus(); } catch (e) {} };
      const q = h('input', { type: 'text', placeholder: 'Find on page', 'aria-label': 'Find on page', onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); look(e.shiftKey); } if (e.key === 'Escape') { e.stopPropagation(); closeFind(); } } });
      finder = h('div.w-finder', {}, q, tool('up', 'Previous', () => look(true)), tool('down', 'Next', () => look(false)), tool('close', 'Close', closeFind)); view.append(finder); q.focus();
    };
    const applyZoom = () => { try { st.frame.contentDocument.documentElement.style.zoom = st.zoom / 100; } catch (e) {} };
    t.zoom = by => { st.zoom = by ? clamp(st.zoom + by, 30, 300) : 100; applyZoom(); };
    t.fav = () => { if (!web()) return; const f = favs(), i = f.findIndex(x => x[1] === st.url); if (i < 0) f.push([(t.title || siteOf(st.url)).slice(0, 40), st.url]); else f.splice(i, 1); set({ favs: f }); sync(); };
    t.address = () => omni.focus();
    t.copy = () => openTab({ url: st.url });
    t.step = by => { const to = st.at + by; if (to < 0 || to >= st.hist.length) return; st.at = to; visit(st.hist[to], true); };
    t.reload = () => { if (web()) { st.settled = false; load(); } };
    t.shown = () => { sync(); if (!st.url && st.q && matchMedia('(hover:hover)').matches) setTimeout(() => st.q.focus({ preventScroll: true })); };
    const onProxy = () => sync();
    addEventListener('noctis-proxy', onProxy);
    t.dispose = () => { st.dead = true; clearInterval(poll); clearInterval(st.busy); removeEventListener('noctis-proxy', onProxy); };
    const node = h('div.w-br', {}, !bare && h('form.w-nav', { onsubmit: e => { e.preventDefault(); const v = omni.value; omni.blur(); closeHints(); if (v.trim()) visit(v); } }, h('div.w-navl', {}, back, fwd, reload), box, h('div.w-navr', {}, tool('home', 'New tab page', () => visit('')), more)), !bare && favbar, prog, view);
    if (arg.blob) { view.append(h('iframe', { src: arg.blob, title: arg.title })); return node; }
    setTimeout(() => { visit(arg.url || ''); if (t.shown) t.shown(); });
    return node;
  }

  // ---------- Store: turns Noctis' app list into installable web apps ----------
  app('store', { name: 'Store', single: true, words: 'install apps games download', run() {
    const win = openWin({ app: 'store', w: 980, h: 660, minW: 460 }), main = h('div.w-page'), side = h('nav.w-stside');
    const groups = host().groups.filter(g => !['Machines', 'Noctis'].includes(g.title));
    let at = 'Home', q = '';
    const search = h('label.w-search', {}, glyph('search', 15), h('input', { type: 'text', placeholder: 'Search apps and games', 'aria-label': 'Search the Store', oninput: e => { q = e.target.value.trim().toLowerCase(); draw(); } }));
    function card(a, cat) {
      const have = S.web.includes(a.n), id = 'web:' + a.n;
      const b = h('button.w-btn' + (have ? '' : '.pri'), { text: have ? 'Open' : 'Get', onclick: async () => {
        if (have) return launch(id);
        b.disabled = true; b.textContent = 'Adding';
        await new Promise(r => setTimeout(r, 450));
        set({ web: S.web.concat(a.n), start: S.start.includes(id) ? S.start : S.start.concat(id) });
        W.pinHome(id); W.chime('done'); notify({ title: a.n + ' is ready', text: 'It is on your Home Screen.', app: 'store', from: 'Store', run: () => launch(id) }); draw();
      } });
      return h('div.w-stcard', { oncontextmenu: e => { if (have) { e.preventDefault(); menu(e.clientX, e.clientY, [{ t: 'Uninstall', i: 'trash', run: () => { W.uninstall(a.n); draw(); } }]); } } }, h('span.w-stic', {}, bigTile(a, 52)), h('b', { text: a.n }), h('small', { text: cat }), h('small', { text: host().isExternal(a.u) ? 'Opens outside Noctis' : siteOf(a.u) }), b);
    }
    const bigTile = (a, s) => { const t = host().tile(a); t.style.setProperty('--s', s + 'px'); return t; };
    function draw() {
      side.replaceChildren(...[['Home', 'home'], ...groups.map(g => [g.title, { AI: 'star', Social: 'person', 'Watch and listen': 'video', Games: 'flag', Tools: 'pencil' }[g.title] || 'apps']), ['Library', 'list']].map(([n, g]) => h('button' + (at === n ? '.on' : ''), { onclick: () => { at = n; q = search.lastChild.value = ''; draw(); } }, glyph(g, 20), h('span', { text: n === 'Watch and listen' ? 'Media' : n }))));
      const sect = (title, items) => items.length ? [h('h3', { text: title }), h('div.w-stgrid', {}, items.map(([a, c]) => card(a, c)))] : [];
      const all = groups.flatMap(g => g.items.map(a => [a, g.title]));
      if (q) { const hit = all.filter(([a]) => a.n.toLowerCase().includes(q)); return main.replaceChildren(...(hit.length ? sect('Results', hit) : [h('p.w-empty', { text: 'No apps match “' + q + '”.' })])); }
      if (at === 'Library') return main.replaceChildren(...sect('Installed', all.filter(([a]) => S.web.includes(a.n))));
      if (at !== 'Home') return main.replaceChildren(...sect(at, all.filter(([, c]) => c === at)));
      const pick = n => host().apps.find(a => a.n === n);
      main.replaceChildren(h('div.w-hero', {}, h('div', {}, h('h2', { text: 'Whole operating systems, in a window' }), h('p', { text: 'Boot Linux, FreeDOS, KolibriOS and more without leaving your desktop.' }), h('button.w-btn.pri', { text: 'Open Machines', onclick: () => launch('machines') })), art('machines', 150)),
        h('h3', { text: 'Popular' }), h('div.w-stgrid', {}, ['YouTube', 'GeForce Now', 'Figma', 'Photopea', 'Krunker', 'Twitch'].map(pick).filter(Boolean).map(a => card(a, all.find(x => x[0] === a)[1]))), ...groups.flatMap(g => sect(g.title, g.items.slice(0, 6).map(a => [a, g.title]))));
    }
    draw();
    win.body.append(h('div.w-store', {}, side, h('div.w-stmain', {}, h('div.w-sttop', {}, search), main)));
    return win;
  } });

  // ---------- Notepad ----------
  app('notepad', { name: 'Notepad', words: 'text editor write', run(path) {
    const win = openWin({ app: 'notepad', w: 760, h: 520, minW: 340, minH: 240 });
    const tabs = tabStrip(win, (t, p) => note(t, p, tabs));
    tabs.open(path); win.receive = p => tabs.open(p);
    return win;
  } });
  function note(t, path, tabs) {
    let file = null, saved = '', zoom = 100;
    const ta = h('textarea.w-note1', { 'aria-label': 'Text', spellcheck: 'false', wrap: S.wrap === false ? 'off' : 'soft' }), status = h('div.w-status'), findBar = h('div.w-findb', { hidden: true });
    const dirty = () => ta.value !== saved, name = () => file ? nameOf(file) : (ta.value.trim().split('\n')[0] || 'Untitled').slice(0, 30);
    function sync() {
      t.set((dirty() ? '• ' : '') + name());
      const before = ta.value.slice(0, ta.selectionStart).split('\n'), sel = Math.abs(ta.selectionEnd - ta.selectionStart), n = ta.value.length;
      status.replaceChildren(h('span', { text: `Ln ${before.length}, Col ${before[before.length - 1].length + 1}` }), h('span', { text: sel ? `${sel} of ${n} characters` : n + (n === 1 ? ' character' : ' characters') }), h('span.w-push'), h('span', { text: zoom + '%' }), h('span', { text: /\r\n/.test(saved) ? 'Windows (CRLF)' : 'Unix (LF)' }), h('span', { text: 'UTF-8' }));
    }
    async function load(p) { file = p; ta.value = saved = (await fs.text(p)).replace(/\r\n/g, '\n'); ta.setSelectionRange(0, 0); sync(); }
    async function write(as) {
      let p = file;
      if (as || !p) p = await pickFile({ save: true, dir: file ? dirOf(file) : '/Documents', name: file ? nameOf(file) : name().replace(/[\\/:*?"<>|]/g, '').trim() + '.txt', ext: 'txt' });
      if (!p) return false;
      const type = { html: 'text/html', htm: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json', svg: 'image/svg+xml' }[extOf(p)] || 'text/plain';
      fs.write(p, ta.value, type); file = p; saved = ta.value; sync(); return true;
    }
    const insert = s => { ta.focus(); if (!document.execCommand('insertText', false, s)) ta.setRangeText(s, ta.selectionStart, ta.selectionEnd, 'end'); sync(); };
    const cmd = c => () => { ta.focus(); document.execCommand(c); };
    const setZoom = z => { zoom = clamp(z, 50, 300); ta.style.fontSize = 14 * zoom / 100 + 'px'; sync(); };
    function openFind(rep) {
      const f = h('input.w-input', { type: 'text', placeholder: 'Find', 'aria-label': 'Find' }), r = h('input.w-input', { type: 'text', placeholder: 'Replace', 'aria-label': 'Replace with' });
      const next = back => { const q = f.value.toLowerCase(), s = ta.value.toLowerCase(); if (!q) return; let i = back ? s.lastIndexOf(q, Math.max(0, ta.selectionStart - 1)) : s.indexOf(q, ta.selectionEnd); if (i < 0) i = back ? s.lastIndexOf(q) : s.indexOf(q); f.classList.toggle('bad', i < 0); if (i >= 0) { ta.focus(); ta.setSelectionRange(i, i + q.length); f.focus(); sync(); } };
      const one = () => { if (ta.value.slice(ta.selectionStart, ta.selectionEnd).toLowerCase() === f.value.toLowerCase() && f.value) insert(r.value); next(); };
      f.onkeydown = e => { if (e.key === 'Enter') next(e.shiftKey); };
      fill(findBar, f, tool('down', 'Next', () => next()), tool('up', 'Previous', () => next(true)), rep && r, rep && h('button.w-btn', { text: 'Replace', onclick: one }), rep && h('button.w-btn', { text: 'All', onclick: () => { if (!f.value) return; const parts = ta.value.split(new RegExp(f.value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')); ta.value = parts.join(r.value); sync(); } }), tool('close', 'Close', () => { findBar.hidden = true; ta.focus(); }));
      findBar.hidden = false; f.value = ta.value.slice(ta.selectionStart, ta.selectionEnd).slice(0, 80); f.focus();
    }
    const mb = (label, items) => { const b = h('button.w-cmdb', { text: label, onclick: () => under(b, items()) }); return b; };
    const open = async () => { const p = await pickFile({ kinds: ['text', 'code', 'file'] }); if (p) { if (!file && !ta.value) load(p); else tabs.open(p); } };
    const bar = h('div.w-cmd.thin', {}, mb('File', () => [{ t: 'New tab', i: 'plus', run: () => tabs.open() }, { t: 'New window', i: 'window', run: () => apps.notepad.run() }, { t: 'Open', i: 'folder', k: 'Ctrl+O', run: open }, { t: 'Save', i: 'save', k: 'Ctrl+S', run: () => write() }, { t: 'Save as', i: 'save', k: 'Ctrl+Shift+S', run: () => write(true) }, { t: 'Save to your computer', i: 'download', run: () => h('a', { href: URL.createObjectURL(new Blob([ta.value], { type: 'text/plain' })), download: file ? nameOf(file) : name() + '.txt' }).click() }, '-', { t: 'Close tab', i: 'close', run: () => tabs.close(t) }]),
      mb('Edit', () => [{ t: 'Undo', i: 'undo', k: 'Ctrl+Z', run: cmd('undo') }, { t: 'Redo', i: 'redo', k: 'Ctrl+Y', run: cmd('redo') }, '-', { t: 'Cut', i: 'cut', k: 'Ctrl+X', run: cmd('cut') }, { t: 'Copy', i: 'copy', k: 'Ctrl+C', run: cmd('copy') }, '-', { t: 'Find', i: 'search', k: 'Ctrl+F', run: () => openFind() }, { t: 'Replace', i: 'rename', k: 'Ctrl+H', run: () => openFind(true) }, '-', { t: 'Select all', k: 'Ctrl+A', run: () => { ta.focus(); ta.select(); } }, { t: 'Time and date', i: 'clock', k: 'F5', run: () => insert(new Date().toLocaleString()) }]),
      mb('View', () => [{ t: 'Zoom in', i: 'zoomin', run: () => setZoom(zoom + 10) }, { t: 'Zoom out', i: 'zoomout', run: () => setZoom(zoom - 10) }, { t: 'Restore zoom', run: () => setZoom(100) }, '-', { t: 'Word wrap', on: ta.wrap !== 'off', run: () => { ta.wrap = ta.wrap === 'off' ? 'soft' : 'off'; set({ wrap: ta.wrap !== 'off' }); } }]), h('span.w-push'), tool('gear', 'Text size', () => launch('settings', 'access')));
    ta.addEventListener('input', sync);
    ['keyup', 'click', 'select'].forEach(e => ta.addEventListener(e, sync));
    const node = h('div.w-np', { onkeydown: e => {
      const k = e.key.toLowerCase(), m = e.ctrlKey || e.metaKey;
      const run = m && k === 's' ? () => write(e.shiftKey) : m && k === 'o' ? open : m && k === 'f' ? () => openFind() : m && k === 'h' ? () => openFind(true) : k === 'f5' ? () => insert(new Date().toLocaleString()) : m && (k === '=' || k === '+') ? () => setZoom(zoom + 10) : m && k === '-' ? () => setZoom(zoom - 10) : k === 'tab' && e.target === ta && !e.shiftKey ? () => insert('\t') : null;
      if (run) { e.preventDefault(); run(); }
    } }, bar, findBar, ta, status);
    t.leave = async () => { if (!dirty()) return true; const i = await dialog({ title: 'Notepad', text: 'Do you want to save changes to ' + name() + '?', buttons: ['Save', 'Don’t save', 'Cancel'] }); return i === 0 ? write() : i === 1; };
    t.shown = () => setTimeout(() => ta.focus({ preventScroll: true }));
    t.set('Untitled', appIcon('notepad', 16));
    if (path) load(path); else sync();
    return node;
  }

  // ---------- Calculator ----------
  const PREC = { '+': 1, '−': 1, '×': 2, '÷': 2, mod: 2, '^': 3 };
  const OP = { '+': (a, b) => a + b, '−': (a, b) => a - b, '×': (a, b) => a * b, '÷': (a, b) => a / b, mod: (a, b) => a % b, '^': (a, b) => a ** b };
  function evaluate(toks, order) {
    const out = [], ops = [], pop = () => { const o = ops.pop(), b = out.pop(), a = out.pop(); out.push(OP[o](a, b)); };
    toks.forEach(x => {
      if (typeof x === 'number') out.push(x);
      else if (x === '(') ops.push(x);
      else if (x === ')') { while (ops.length && ops[ops.length - 1] !== '(') pop(); ops.pop(); }
      else { while (ops.length && ops[ops.length - 1] !== '(' && (!order || (x === '^' ? PREC[ops[ops.length - 1]] > 3 : PREC[ops[ops.length - 1]] >= PREC[x]))) pop(); ops.push(x); }
    });
    while (ops.length) { if (ops[ops.length - 1] === '(') ops.pop(); else pop(); }
    return parseFloat(Number(out[0]).toPrecision(15));
  }
  app('calculator', { name: 'Calculator', words: 'math sum', run() {
    const win = openWin({ app: 'calculator', w: 336, h: 540, minW: 300, minH: 460 });
    let sci = false, cur = '0', toks = [], fresh = true, last = null, mem = null, err = '', hist = [], deg = true;
    const top = h('div.w-cexp'), out = h('div.w-cout', { 'aria-live': 'polite' }), keys = h('div.w-keys'), side = h('div.w-chist'), title = h('b', { text: 'Standard' });
    const show = n => typeof n !== 'number' ? n : !isFinite(n) ? 'Cannot divide by zero' : Math.abs(n) >= 1e16 || (n && Math.abs(n) < 1e-9) ? n.toExponential(8).replace(/\.?0+e/, 'e') : n.toLocaleString('en-US', { maximumFractionDigits: 12 });
    const typed = () => { const [a, b] = cur.replace('-', '').split('.'); return cur.includes('e') ? show(Number(cur)) : (cur[0] === '-' ? '-' : '') + Number(a).toLocaleString('en-US') + (b !== undefined ? '.' + b : ''); };
    function draw() {
      top.textContent = toks.map(show).join(' ') || '\u00a0';
      out.textContent = err || (fresh ? show(Number(cur)) : typed());
      out.style.fontSize = clamp(560 / out.textContent.length * (win.now.w / 336), 18, 46) + 'px';
      side.replaceChildren(h('h4', { text: 'History' }), ...(hist.length ? hist.map(([e, r]) => h('button', { onclick: () => { cur = String(r); toks = []; fresh = true; draw(); } }, h('small', { text: e }), h('b', { text: show(r) }))) : [h('p', { text: 'There’s no history yet.' })]));
    }
    const num = () => Number(cur), put = (n, note) => { if (Number.isNaN(n)) { err = 'Invalid input'; toks = []; cur = '0'; } else cur = String(parseFloat(n.toPrecision(15))); fresh = true; if (note) last = null; };
    const fact = n => { if (n < 0 || n % 1 || n > 170) return NaN; let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };
    const ang = x => deg ? x * Math.PI / 180 : x, round = x => parseFloat(x.toFixed(14));
    const UN = { '√': Math.sqrt, 'x²': x => x * x, '¹⁄ₓ': x => 1 / x, sin: x => round(Math.sin(ang(x))), cos: x => round(Math.cos(ang(x))), tan: x => round(Math.tan(ang(x))), ln: Math.log, log: Math.log10, 'n!': fact, 'eˣ': Math.exp, '|x|': Math.abs };
    function press(k) {
      if (err) { err = ''; cur = '0'; toks = []; fresh = true; }
      const end = toks[toks.length - 1], closed = end === ')';
      if (/^\d$/.test(k)) { if (last && fresh) { toks = []; last = null; } if (fresh || cur === '0') cur = k; else if (cur.replace(/\D/g, '').length < 16) cur += k; fresh = false; }
      else if (k === '.') { if (fresh) { cur = '0.'; fresh = false; if (last) { toks = []; last = null; } } else if (!cur.includes('.')) cur += '.'; }
      else if (k === '⌫') { if (!fresh) cur = cur.length > 1 && !(cur.length === 2 && cur[0] === '-') ? cur.slice(0, -1) : '0'; else if (last) toks = []; }
      else if (k === 'C') { cur = '0'; toks = []; fresh = true; last = null; }
      else if (k === 'CE') { cur = '0'; fresh = true; if (last) toks = []; }
      else if (k === '±') { if (Number(cur)) cur = cur[0] === '-' ? cur.slice(1) : '-' + cur; }
      else if (k === '%') { const base = toks.length > 1 && (end === '+' || end === '−') ? evaluate(toks.slice(0, -1), sci) : 1; put(num() * base / 100); }
      else if (k === 'π' || k === 'e') { put(k === 'π' ? Math.PI : Math.E); }
      else if (k === '(') { if (last) { toks = []; last = null; } if (!closed) toks.push('('); }
      else if (k === ')') { if (toks.filter(x => x === '(').length > toks.filter(x => x === ')').length) { if (!closed) toks.push(num()); toks.push(')'); put(evaluate(toks, sci)); } }
      else if (UN[k]) { const r = UN[k](num()); if (last) toks = []; if (k === '¹⁄ₓ' && !num()) err = 'Cannot divide by zero'; else put(r, true); }
      else if (OP[k]) {
        if (last) { toks = []; last = null; }
        if (closed) toks.push(k);
        else if (fresh && OP[end]) toks[toks.length - 1] = k;
        else { toks.push(num()); if (!sci) { const r = evaluate(toks, false); toks = [r]; cur = String(r); } toks.push(k); }
        fresh = true;
      } else if (k === '=') {
        let list;
        if (last) list = [num(), ...last]; else { list = closed ? toks.slice() : toks.concat(num()); if (list.length < 3 && !list.includes('(')) { fresh = true; return draw(); } }
        const r = evaluate(list, sci); if (!isFinite(r)) { err = 'Cannot divide by zero'; toks = []; return draw(); }
        last = !list.includes('(') && list.length >= 3 ? list.slice(-2) : []; if (!last.length) last = null;
        toks = list.concat('='); hist.unshift([toks.map(show).join(' '), r]); hist.length = Math.min(hist.length, 30);
        cur = String(r); fresh = true; last = last || ['+', 0];
      } else if (k[0] === 'M') { if (k === 'MC') mem = null; if (k === 'MR' && mem !== null) put(mem); if (k === 'M+') mem = (mem || 0) + num(); if (k === 'M−') mem = (mem || 0) - num(); if (k === 'MS') mem = num(); fresh = true; layout(); }
      draw();
    }
    function layout() {
      const std = ['%', 'CE', 'C', '⌫', '¹⁄ₓ', 'x²', '√', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '±', '0', '.', '='];
      const adv = ['deg', 'π', 'e', 'C', '⌫', 'x²', '¹⁄ₓ', '|x|', 'mod', '√', 'sin', 'cos', 'tan', '(', ')', 'ln', 'log', 'n!', '^', '÷', 'eˣ', '7', '8', '9', '×', '%', '4', '5', '6', '−', 'CE', '1', '2', '3', '+', '±', '0', '.', '='];
      keys.style.setProperty('--c', sci ? 5 : 4);
      keys.replaceChildren(h('div.w-mem', {}, ['MC', 'MR', 'M+', 'M−', 'MS'].map(k => h('button', { text: k, disabled: mem === null && (k === 'MC' || k === 'MR'), onclick: () => press(k) }))), ...(sci ? adv : std).map(k => h('button' + (/^[\d.±]$/.test(k) ? '.num' : k === '=' ? '.eq' + (sci ? '.wide' : '') : ''), { text: k === 'deg' ? (deg ? 'DEG' : 'RAD') : k === '^' ? 'xʸ' : k, 'aria-label': { '⌫': 'Backspace', '√': 'Square root', '÷': 'Divide by', '×': 'Multiply by', '−': 'Minus', '±': 'Change sign' }[k] || null, onclick: () => { if (k === 'deg') { deg = !deg; layout(); } else press(k); } })));
    }
    const mode = h('button.w-tool', { 'aria-label': 'Change mode', onclick: () => under(mode, [['Standard', false], ['Scientific', true]].map(([n, v]) => ({ t: n, on: sci === v, run: () => { sci = v; title.textContent = n; press('C'); layout(); } }))) }, glyph('menu', 17));
    const node = h('div.w-calc', { tabindex: '-1' }, h('div.w-cmain', {}, h('div.w-chead', {}, mode, title), top, out, keys), side);
    win.el.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey) { if (e.key === 'c' && navigator.clipboard) navigator.clipboard.writeText(String(num())).catch(() => {}); return; }
      if (e.altKey) return;
      const k = { '*': '×', '/': '÷', '-': '−', Enter: '=', Backspace: '⌫', Escape: 'C', Delete: 'CE', ',': '.' }[e.key] || e.key;
      if (/^[\d.+×÷−=%()^⌫C]$|^CE$/.test(k)) { e.preventDefault(); press(k); }
    });
    layout(); win.body.append(node); draw();
    const ro = new ResizeObserver(draw); ro.observe(node); win.dispose = () => ro.disconnect();
    setTimeout(() => win.el.focus());
    return win;
  } });

  // ---------- Paint ----------
  app('paint', { name: 'Paint', words: 'draw picture art', run(path) {
    const win = openWin({ app: 'paint', w: 1020, h: 680, minW: 520, minH: 380 });
    const cv = h('canvas'), over = h('canvas'), x = cv.getContext('2d', { willReadFrequently: true }), ox = over.getContext('2d');
    let tl = 'brush', color = '#1a1a1a', color2 = '#ffffff', size = 6, zoom = 1, file = null, dirty = false, undo = [], redo = [];
    const COLORS = ['#000000', '#7f7f7f', '#880015', '#ed1c24', '#ff7f27', '#fff200', '#22b14c', '#00a2e8', '#3f48cc', '#a349a4', '#ffffff', '#c3c3c3', '#b97a57', '#ffaec9', '#ffc90e', '#efe4b0', '#b5e61d', '#99d9ea', '#7092be', '#c8bfe7'];
    const TOOLS = [['pencil', 'Pencil'], ['brush', 'Brush'], ['eraser', 'Eraser'], ['bucket', 'Fill'], ['dropper', 'Color picker'], ['line', 'Line'], ['arrow', 'Arrow'], ['rect', 'Rectangle'], ['oval', 'Oval']];
    const paper = h('div.w-paper', {}, cv, over), stage = h('div.w-pstage', {}, paper), bar = h('div.w-ptools'), status = h('div.w-status');
    function resize(w, ht, keep) { const old = keep && x.getImageData(0, 0, cv.width, cv.height); cv.width = over.width = w; cv.height = over.height = ht; x.fillStyle = '#fff'; x.fillRect(0, 0, w, ht); if (old) x.putImageData(old, 0, 0); fit(); }
    function fit() { [cv, over].forEach(c => { c.style.width = cv.width * zoom + 'px'; c.style.height = cv.height * zoom + 'px'; }); tell(); }
    const snap = () => { undo.push(x.getImageData(0, 0, cv.width, cv.height)); if (undo.length > 25) undo.shift(); redo = []; dirty = true; };
    const swap = (a, b) => { if (!a.length) return; b.push(x.getImageData(0, 0, cv.width, cv.height)); const d = a.pop(); if (d.width !== cv.width || d.height !== cv.height) { cv.width = over.width = d.width; cv.height = over.height = d.height; fit(); } x.putImageData(d, 0, 0); draw(); };
    const name = () => file ? nameOf(file) : 'Untitled';
    const tell = pt => { status.replaceChildren(h('span', { text: pt ? pt.map(Math.round).join(', ') + ' px' : '' }), h('span', { text: cv.width + ' × ' + cv.height + ' px' }), h('span.w-push'), tool('zoomout', 'Zoom out', () => { zoom = Math.max(.25, zoom - .25); fit(); }), h('span', { text: Math.round(zoom * 100) + '%' }), tool('zoomin', 'Zoom in', () => { zoom = Math.min(4, zoom + .25); fit(); })); win.setTitle((dirty ? '• ' : '') + name() + ' - Paint'); };
    function draw() {
      const colorIn = h('input', { type: 'color', value: color, 'aria-label': 'Edit colors', oninput: e => { color = e.target.value; bar.querySelector('.w-c1').style.background = color; } });
      const slider = h('input', { type: 'range', min: '1', max: '60', value: size, 'aria-label': 'Size', oninput: e => { size = Number(e.target.value); bar.querySelector('.w-psize b').textContent = size + ' px'; } });
      const fileB = h('button.w-cmdb', { text: 'File', onclick: () => under(fileB, [{ t: 'New', i: 'file', run: async () => { if (await leave()) { file = null; undo = []; redo = []; resize(900, 540); dirty = false; draw(); } } }, { t: 'Open', i: 'folder', run: async () => { if (await leave()) { const p = await pickFile({ dir: '/Pictures', kinds: ['image'] }); if (p) load(p); } } }, { t: 'Save', i: 'save', k: 'Ctrl+S', run: () => write() }, { t: 'Save as', i: 'save', run: () => write(true) }, { t: 'Save to your computer', i: 'download', run: () => cv.toBlob(b => h('a', { href: URL.createObjectURL(b), download: name().replace(/\.\w+$/, '') + '.png' }).click()) }, '-', { t: 'Canvas size', i: 'rect', run: canvasSize }, { t: 'Clear canvas', i: 'trash', run: () => { snap(); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); tell(); } }, '-', { t: 'Set as desktop background', i: 'image', run: async () => { if (await write()) set({ wall: file }); } }]) });
      bar.replaceChildren(h('div.w-pgroup', {}, fileB, tool('undo', 'Undo', () => swap(undo, redo), { disabled: !undo.length }), tool('redo', 'Redo', () => swap(redo, undo), { disabled: !redo.length })), h('hr'),
        h('div.w-pgroup', {}, TOOLS.map(([k, n]) => tool(k, n, () => { tl = k; draw(); }, { class: 'w-tool' + (tl === k ? ' on' : ''), 'aria-pressed': tl === k }))), h('hr'), h('div.w-pgroup.w-psize', {}, slider, h('b', { text: size + ' px' })), h('hr'),
        h('div.w-pgroup', {}, h('span.w-c1', { title: 'Color 1 (left button)', style: { background: color } }), h('span.w-c1.two', { title: 'Color 2 (right button)', style: { background: color2 } }), h('div.w-pal', {}, COLORS.map(c => h('button', { 'aria-label': c, style: { background: c }, onclick: () => { color = c; draw(); }, oncontextmenu: e => { e.preventDefault(); color2 = c; draw(); } }))), h('label.w-wheel', { title: 'Edit colors' }, colorIn)));
    }
    async function canvasSize() {
      const a = h('input.w-input', { type: 'number', value: cv.width, min: '16', max: '4000', 'aria-label': 'Width' }), b = h('input.w-input', { type: 'number', value: cv.height, min: '16', max: '4000', 'aria-label': 'Height' });
      if (await dialog({ title: 'Canvas size', node: h('div.w-two', {}, h('label', {}, 'Width', a), h('label', {}, 'Height', b)), buttons: ['OK', 'Cancel'] }) === 0) { snap(); resize(clamp(Number(a.value) || 900, 16, 4000), clamp(Number(b.value) || 540, 16, 4000), true); }
    }
    function fill(px, py, c) {
      const d = x.getImageData(0, 0, cv.width, cv.height), a = new Uint32Array(d.data.buffer), w = cv.width, n = parseInt(c.slice(1), 16), v = (255 << 24 | (n & 255) << 16 | (n >> 8 & 255) << 8 | n >> 16) >>> 0, from = a[py * w + px];
      if (from === v) return;
      const near = q => { const e = a[q]; if (e === v) return false; return e === from || Math.abs((e & 255) - (from & 255)) + Math.abs((e >> 8 & 255) - (from >> 8 & 255)) + Math.abs((e >> 16 & 255) - (from >> 16 & 255)) < 48; }, st = [py * w + px];
      while (st.length) { let q = st.pop(); const row = Math.floor(q / w) * w; while (q > row && near(q - 1)) q--; let u = false, l = false; for (; q < row + w && near(q); q++) { a[q] = v; if (q >= w) { const m = near(q - w); if (m && !u) st.push(q - w); u = m; } if (q + w < a.length) { const m = near(q + w); if (m && !l) st.push(q + w); l = m; } } }
      x.putImageData(d, 0, 0);
    }
    const at = e => { const r = over.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height]; };
    function shape(c, k, a, b, col) {
      c.strokeStyle = col; c.lineWidth = size; c.lineCap = c.lineJoin = 'round'; c.beginPath();
      if (k === 'rect') c.rect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
      else if (k === 'oval') c.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2, Math.abs(b[1] - a[1]) / 2, 0, 0, 7);
      else { c.moveTo(...a); c.lineTo(...b); if (k === 'arrow') { const t = Math.atan2(b[1] - a[1], b[0] - a[0]), l = 8 + size * 2.5; [-.5, .5].forEach(d => { c.moveTo(...b); c.lineTo(b[0] - l * Math.cos(t + d), b[1] - l * Math.sin(t + d)); }); } }
      c.stroke();
    }
    over.addEventListener('contextmenu', e => e.preventDefault());
    over.addEventListener('pointermove', e => tell(at(e)));
    over.addEventListener('pointerdown', e => {
      if (e.button > 2 || e.button === 1) return;
      e.preventDefault();
      const c = tl === 'eraser' ? '#ffffff' : e.button === 2 ? color2 : color, a = at(e), k = tl;
      if (k === 'dropper') { const d = x.getImageData(clamp(a[0] | 0, 0, cv.width - 1), clamp(a[1] | 0, 0, cv.height - 1), 1, 1).data, v = '#' + [d[0], d[1], d[2]].map(n => n.toString(16).padStart(2, '0')).join(''); if (e.button === 2) color2 = v; else color = v; return draw(); }
      snap();
      if (k === 'bucket') { fill(clamp(a[0] | 0, 0, cv.width - 1), clamp(a[1] | 0, 0, cv.height - 1), c); return draw(); }
      over.setPointerCapture(e.pointerId);
      const free = k === 'pencil' || k === 'brush' || k === 'eraser', w = k === 'pencil' ? Math.max(1, size / 4) : k === 'eraser' ? size * 2 : size;
      let p = a, m = a;
      if (free) { x.fillStyle = c; x.beginPath(); x.arc(a[0], a[1], w / 2, 0, 7); x.fill(); }
      const move = ev => {
        (free && ev.getCoalescedEvents && ev.getCoalescedEvents().length ? ev.getCoalescedEvents() : [ev]).forEach(q => {
          const b = at(q);
          if (free) { const n = [(p[0] + b[0]) / 2, (p[1] + b[1]) / 2]; x.strokeStyle = c; x.lineCap = x.lineJoin = 'round'; x.lineWidth = w; x.beginPath(); x.moveTo(...m); x.quadraticCurveTo(...p, ...n); x.stroke(); p = b; m = n; }
          else { if (ev.shiftKey) { if (k === 'rect' || k === 'oval') { const l = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); b[0] = a[0] + l * Math.sign(b[0] - a[0]); b[1] = a[1] + l * Math.sign(b[1] - a[1]); } } ox.clearRect(0, 0, over.width, over.height); shape(ox, k, a, b, c); p = b; }
        });
      };
      const up = () => { over.removeEventListener('pointermove', move); over.removeEventListener('pointerup', up); over.removeEventListener('pointercancel', up); if (!free) { ox.clearRect(0, 0, over.width, over.height); shape(x, k, a, p, c); } draw(); };
      over.addEventListener('pointermove', move); over.addEventListener('pointerup', up); over.addEventListener('pointercancel', up);
    });
    async function load(p) { const b = await createImageBitmap(await fs.blob(p)), k = Math.min(1, 2400 / Math.max(b.width, b.height)); undo = []; redo = []; resize(Math.round(b.width * k), Math.round(b.height * k)); x.drawImage(b, 0, 0, cv.width, cv.height); file = /\.png$/i.test(p) ? p : null; dirty = false; zoom = Math.min(1, Math.max(.25, Math.floor((stage.clientWidth - 40) / cv.width * 4) / 4)); fit(); draw(); }
    async function write(as) {
      let p = file;
      if (as || !p) p = await pickFile({ save: true, dir: '/Pictures', name: file ? nameOf(file) : 'Untitled.png', ext: 'png' });
      if (!p) return false;
      fs.write(p, await new Promise(r => cv.toBlob(r, 'image/png')), 'image/png'); file = p; dirty = false; tell(); return true;
    }
    const leave = async () => { if (!dirty) return true; const i = await dialog({ title: 'Paint', text: 'Do you want to save changes to ' + name() + '?', buttons: ['Save', 'Don’t save', 'Cancel'] }); return i === 0 ? write() : i === 1; };
    win.onclose = leave;
    win.receive = async p => { if (await leave()) load(p); };
    win.el.addEventListener('keydown', e => { if (!(e.ctrlKey || e.metaKey)) return; const k = e.key.toLowerCase(), run = k === 'z' ? () => swap(undo, redo) : k === 'y' ? () => swap(redo, undo) : k === 's' ? () => write(e.shiftKey) : null; if (run) { e.preventDefault(); run(); } });
    win.body.append(h('div.w-pt', {}, bar, stage, status));
    draw(); resize(900, 540); dirty = false; tell();
    if (path) load(path);
    return win;
  } });

  // ---------- Photos ----------
  app('photos', { name: 'Photos', words: 'pictures images gallery', run(path) {
    const win = openWin({ app: 'photos', w: 960, h: 640, minW: 420, minH: 320 }), root = h('div.w-ph');
    let cur = null, zoom = 1, rot = 0, off = [0, 0];
    const all = () => W.sortNodes(fs.all().filter(n => kindOf(n) === 'image'), 'm', -1);
    function gallery() {
      cur = null; win.setTitle('Photos');
      const list = all();
      root.replaceChildren(h('div.w-cmd', {}, h('b.w-pht', { text: 'Gallery' }), h('small', { text: list.length + (list.length === 1 ? ' photo' : ' photos') }), h('span.w-push'), h('button.w-btn.pri', { onclick: () => W.pickFromDevice('/Pictures', 'image/*') }, 'Import')),
        list.length ? h('div.w-gal', {}, list.map(n => { const i = h('img', { alt: shownName(n), loading: 'lazy' }); fs.url(n.p).then(u => { i.src = u; }); return h('button', { title: nameOf(n.p), onclick: () => show(n.p) }, i); })) : h('p.w-empty', { text: 'No photos yet. Import some, or drop them on the desktop.' }));
    }
    async function show(p) {
      cur = p; zoom = 1; rot = 0; off = [0, 0]; win.setTitle(nameOf(p));
      const list = all(), i = list.findIndex(n => n.p === p), n = fs.get(p), img = h('img.w-photo', { alt: shownName(n), draggable: 'false' }), pane = h('div.w-phpane', {}, img), label = h('span', { text: '100%' });
      const put = () => { img.style.transform = `translate(${off[0]}px,${off[1]}px) scale(${zoom}) rotate(${rot}deg)`; label.textContent = Math.round(zoom * 100) + '%'; };
      const by = k => { zoom = clamp(zoom * k, .2, 8); if (zoom <= 1) off = [0, 0]; put(); };
      const step = d => { const q = list[(i + d + list.length) % list.length]; if (q) show(q.p); };
      pane.addEventListener('wheel', e => { e.preventDefault(); by(e.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
      pane.addEventListener('dblclick', () => { zoom = zoom > 1 ? 1 : 2.5; off = [0, 0]; put(); });
      pane.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; const s = [e.clientX - off[0], e.clientY - off[1]]; pane.setPointerCapture(e.pointerId); pane.onpointermove = ev => { if (zoom > 1) { off = [ev.clientX - s[0], ev.clientY - s[1]]; img.style.transition = 'none'; put(); } }; pane.onpointerup = () => { pane.onpointermove = null; img.style.transition = ''; }; });
      if (list.length > 1) pane.append(h('button.w-phn.l', { 'aria-label': 'Previous', onclick: () => step(-1) }, glyph('left', 20)), h('button.w-phn.r', { 'aria-label': 'Next', onclick: () => step(1) }, glyph('right', 20)));
      root.replaceChildren(h('div.w-cmd', {}, tool('view', 'All photos', gallery), h('hr'), tool('pencil', 'Edit in Paint', () => launch('paint', p)), tool('rotate', 'Rotate', () => { rot -= 90; put(); }), tool('trash', 'Delete', async () => { fs.trash(p); const q = list[i + 1] || list[i - 1]; q ? show(q.p) : gallery(); }), tool('image', 'Set as desktop background', () => { set({ wall: p }); notify({ title: 'Background changed', text: nameOf(p), app: 'photos', from: 'Photos' }); }), tool('download', 'Save to your computer', () => W.exportFile(p)), h('span.w-push'), tool('zoomout', 'Zoom out', () => by(1 / 1.25)), label, tool('zoomin', 'Zoom in', () => by(1.25)), tool('full', 'Full screen', () => root.requestFullscreen && root.requestFullscreen())),
        pane, h('div.w-status', {}, h('span', { text: typeLabel(n) }), h('span', { text: bytes(fs.size(n)) })));
      root._step = step;
      img.onload = () => { const s = root.querySelector('.w-status'); if (s && cur === p) s.prepend(h('span', { text: img.naturalWidth + ' × ' + img.naturalHeight })); };
      img.src = await fs.url(p);
    }
    win.el.addEventListener('keydown', e => { if (!cur || e.altKey) return; if (e.key === 'ArrowLeft') root._step(-1); if (e.key === 'ArrowRight') root._step(1); if (e.key === 'Escape') gallery(); });
    win.dispose = fs.watch(() => { if (!cur) gallery(); });
    win.receive = show;
    win.body.append(root);
    path ? show(path) : gallery();
    return win;
  } });

  // ---------- Media Player ----------
  // A short original piece, rendered on request so there is something to play before anyone adds music.
  async function compose() {
    const rate = 32000, len = 34, a = new OfflineAudioContext(1, rate * len, rate), out = a.createGain(), low = a.createBiquadFilter(), echo = a.createDelay(1), wet = a.createGain();
    low.type = 'lowpass'; low.frequency.value = 2600; echo.delayTime.value = .42; wet.gain.value = .38;
    out.connect(low); low.connect(a.destination); low.connect(echo); echo.connect(wet); wet.connect(echo); wet.connect(a.destination);
    const f = n => 440 * 2 ** ((n - 69) / 12), chords = [[45, 52, 57, 60, 64], [41, 48, 53, 57, 60], [48, 55, 60, 64, 67], [43, 50, 55, 59, 62]];
    const tone = (n, t, d, v, type) => { const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f(n); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.6, d * .1)); g.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .05); };
    for (let b = 0; b < 8; b++) { const c = chords[b % 4], t = b * 4; c.slice(0, 3).forEach(n => tone(n, t, 4.4, .09, 'triangle')); [0, 1, 2, 3, 4, 3, 2, 1].forEach((k, i) => tone(c[k] + 12 + (b > 3 && i === 4 ? 12 : 0), t + i * .5, 1.5, .10, 'sine')); }
    const pcm = (await a.startRendering()).getChannelData(0), v = new DataView(new ArrayBuffer(44 + pcm.length * 2)), s = (o, x) => [...x].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    s(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, pcm.length * 2, true);
    pcm.forEach((q, i) => v.setInt16(44 + i * 2, clamp(q, -1, 1) * 32000, true));
    return fs.write(fs.unique('/Music', 'Nocturne.wav'), new Blob([v], { type: 'audio/wav' }));
  }
  app('media', { name: 'Media Player', single: true, words: 'music video audio song', run(path) {
    const win = openWin({ app: 'media', w: 900, h: 600, minW: 460, minH: 360 });
    const el = h('video.w-vid', { playsinline: true }), cv = h('canvas'), list = h('div.w-tracks'), art1 = h('div.w-mart', {}, el, cv), name = h('b', { text: 'Nothing playing' }), sub = h('small'), seek = h('input', { type: 'range', min: '0', max: '1000', value: '0', 'aria-label': 'Seek' }), a = h('span', { text: '0:00' }), b = h('span', { text: '0:00' });
    const t = s => isFinite(s) ? Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') : '0:00', files = () => W.sortNodes(fs.all().filter(n => ['audio', 'video'].includes(kindOf(n))));
    let cur = null, loop = false, node = null, raf = 0;
    media.add(el); el.volume = S.vol / 100;
    const pp = h('button.w-pp', { 'aria-label': 'Play or pause', onclick: () => { if (!cur) { const f = files()[0]; if (f) start(f.p); } else el.paused ? el.play() : el.pause(); } }, glyph('play', 20));
    const step = d => { const l = files(), i = l.findIndex(n => n.p === cur); if (l.length) start(l[(i + d + l.length) % l.length].p); };
    async function start(p) {
      cur = p; const n = fs.get(p), vid = kindOf(n) === 'video';
      name.textContent = shownName(n); sub.textContent = typeLabel(n); win.setTitle(shownName(n));
      art1.classList.toggle('video', vid); el.src = await fs.url(p);
      if (!node) try { const x = W.audio(), s = x.createMediaElementSource(el); node = x.createAnalyser(); node.fftSize = 4096; node.smoothingTimeConstant = .82; s.connect(node); node.connect(x.destination); } catch (e) {}
      el.play().catch(e => { if (e.name !== 'AbortError') alertBox('Can’t play this file', 'This browser doesn’t support the format of ' + nameOf(p) + '.'); });
      draw(); bars();
    }
    function bars() {
      cancelAnimationFrame(raf);
      const x = cv.getContext('2d'), d = new Uint8Array(node ? node.frequencyBinCount : 0);
      (function f() {
        raf = requestAnimationFrame(f);
        if (cv.offsetParent === null) return;
        const w = cv.width = cv.clientWidth, ht = cv.height = cv.clientHeight, n = 48, c = getComputedStyle(cv).color;
        if (node) node.getByteFrequencyData(d);
        x.fillStyle = c;
        // Low notes sit in the middle and rise towards both edges.
        for (let i = 0; i < n; i++) { const hz = 70 * 60 ** (Math.abs(i - (n - 1) / 2) / (n / 2)), v = Math.max(4, ((node ? d[Math.round(hz * 4096 / node.context.sampleRate)] : 0) / 255) ** 1.7 * ht), bw = w / n; x.globalAlpha = .35 + .65 * v / ht; x.beginPath(); x.roundRect(i * bw + bw * .2, (ht - v) / 2, bw * .6, v, bw * .3); x.fill(); }
      })();
    }
    function draw() {
      const l = files();
      list.replaceChildren(h('div.w-mhead', {}, h('h3', { text: 'Library' }), h('button.w-btn', { text: 'Add files', onclick: () => W.pickFromDevice('/Music', 'audio/*,video/*') })), ...(l.length ? l.map(n => h('button' + (n.p === cur ? '.on' : ''), { ondblclick: () => {}, onclick: () => start(n.p) }, nodeIcon(n, 24), h('span', {}, h('b', { text: shownName(n) }), h('small', { text: typeLabel(n) + ', ' + bytes(fs.size(n)) })))) :
        [h('div.w-empty', {}, h('p', { text: 'Your library is empty. Add your own files, or try the sample tune.' }), h('button.w-btn.pri', { text: 'Play the sample tune', onclick: async e => { e.target.disabled = true; e.target.textContent = 'Preparing'; start(await compose()); } }))]));
    }
    el.ontimeupdate = () => { if (!seek.matches(':active')) seek.value = el.currentTime / el.duration * 1000 || 0; seek.style.setProperty('--v', seek.value / 10 + '%'); a.textContent = t(el.currentTime); b.textContent = t(el.duration); };
    seek.oninput = () => { if (el.duration) el.currentTime = seek.value / 1000 * el.duration; };
    el.onplay = el.onpause = () => pp.replaceChildren(glyph(el.paused ? 'play' : 'pause', 20));
    el.onended = () => loop ? (el.currentTime = 0, el.play()) : step(1);
    const lp = tool('loop', 'Repeat', () => { loop = !loop; lp.classList.toggle('on', loop); });
    const off = fs.watch(draw);
    win.dispose = () => { off(); cancelAnimationFrame(raf); el.pause(); el.removeAttribute('src'); media.delete(el); };
    win.receive = start;
    win.body.append(h('div.w-mp', {}, h('div.w-mmain', {}, list, art1), h('div.w-mbar', {}, h('div.w-mseek', {}, a, seek, b), h('div.w-mctl', {}, h('div.w-mnow', {}, name, sub), h('div', {}, tool('prev', 'Previous', () => step(-1)), pp, tool('next', 'Next', () => step(1)), lp), h('div.w-mvol', {}, range(glyph('vol', 17), S.vol, 'Volume', v => set({ vol: v })), tool('full', 'Full screen', () => art1.requestFullscreen && art1.requestFullscreen()))))));
    draw(); bars();
    if (path) start(path);
    return win;
  } });

  // ---------- Machines ----------
  app('machines', { name: 'Machines', words: 'virtual linux dos vm emulator', run(id) {
    if (typeof id === 'string') {
      const vm = window.NoctisVM.find(id), win = openWin({ app: 'machines', w: 900, h: 640, minW: 480, minH: 360, title: vm ? vm.name : 'Your machine' }), m = window.NoctisVM.machine(id, () => { W.close(win); launch('machines'); });
      win.dispose = m.dispose;
      win.body.append(h('div.w-vm', {}, m.node));
      return win;
    }
    const win = openWin({ app: 'machines', w: 1000, h: 660, minW: 420, title: 'Machines' });
    win.body.append(h('div.w-vm', {}, window.NoctisVM.library(x => apps.machines.run(x))));
    return win;
  } });

  // ---------- Terminal ----------
  app('terminal', { name: 'Terminal', words: 'cmd powershell command prompt shell', run(dir) {
    const win = openWin({ app: 'terminal', w: 800, h: 480, minW: 360, minH: 220 });
    win.el.classList.add('w-termw');
    const tabs = tabStrip(win, (t, d) => term(t, d, tabs));
    tabs.open(dir);
    return win;
  } });
  function term(t, dir, tabs) {
    let cwd = dir || '/', hist = [], hi = 0;
    const out = h('div.w-tout'), input = h('input', { type: 'text', 'aria-label': 'Command', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' }), ps = h('span'), line = h('label.w-tline', {}, ps, input), box = h('div.w-term', { onclick: () => { if (!String(getSelection())) input.focus(); } }, out, line);
    const say = (s, c) => { out.append(h('div' + (c ? '.' + c : ''), { text: s })); box.scrollTop = box.scrollHeight; };
    const prompt = () => 'PS ' + winPath(cwd) + '> ';
    const need = (a, what) => { if (!a) throw new Error('This command needs ' + what + '.'); return a; };
    const found = a => { const p = resolve(cwd, need(a, 'a name')); if (!p) throw new Error('Cannot find path "' + a + '" because it does not exist.'); return p; };
    const target = a => { const s = need(a, 'a name').replace(/\\/g, '/'), i = s.lastIndexOf('/'), d = i < 0 ? cwd : resolve(cwd, s.slice(0, i) || '/'), n = s.slice(i + 1); if (!d) throw new Error('Cannot find that folder.'); if (!n || /[:*?"<>|]/.test(n)) throw new Error('That name is not allowed.'); return join(d, n); };
    const writable = p => { if (dirOf(p) === '/' || p === '/') throw new Error('Access to "' + winPath(p) + '" is denied.'); return p; };
    const C = {
      help: () => { say('Files    dir  cd  type  echo  mkdir  del  copy  move  tree  touch'); say('System   start  winfetch  date  whoami  ver  ping  history  tasklist  taskkill'); say('Other    calc  cls  exit'); say('Use > or >> after echo to write to a file. Tab completes names.', 'dim'); },
      dir: a => { const p = a[0] ? found(a[0]) : cwd, l = W.sortNodes(fs.get(p).d || p === BIN ? fs.list(p) : [fs.get(p)]); say(''); say('    Directory: ' + winPath(p)); say(''); say('Mode    LastWriteTime            Length  Name', 'dim'); l.forEach(n => say((n.d ? 'd----' : '-a---') + '   ' + new Date(n.m).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' }).padEnd(20) + String(n.d ? '' : fs.size(n)).padStart(11) + '  ' + nameOf(n.p), n.d ? 'blue' : '')); say(''); },
      cd: a => { if (!a[0]) return say(winPath(cwd)); const p = found(a.join(' ')); if (!fs.get(p).d) throw new Error('"' + a[0] + '" is not a folder.'); cwd = p; },
      type: async a => { const p = found(a[0]); if (fs.get(p).d) throw new Error('"' + a[0] + '" is a folder.'); if (!['text', 'code', 'file'].includes(kindOf(fs.get(p)))) throw new Error('That is not a text file.'); say((await fs.text(p)).slice(0, 60000)); },
      echo: async (a, raw) => { const m = raw.match(/^(.*?)\s*(>>?)\s*(\S.*)$/); if (!m) return say(raw.replace(/^"(.*)"$/, '$1')); const p = writable(target(m[3].replace(/^"|"$/g, ''))), old = m[2] === '>>' && fs.get(p) ? await fs.text(p) : ''; fs.write(p, old + m[1].replace(/^"(.*)"$/, '$1') + '\n'); },
      mkdir: a => { const p = target(a[0]); if (fs.get(p)) throw new Error('"' + a[0] + '" already exists.'); fs.mkdir(p); }, touch: a => { const p = writable(target(a[0])); if (!fs.get(p)) fs.write(p, ''); },
      del: a => { a.filter(x => x[0] !== '-').forEach(x => fs.trash(writable(found(x)))); }, copy: a => { const p = found(a[0]), q = resolve(cwd, need(a[1], 'a destination')); fs.copy(p, q && fs.get(q).d ? fs.unique(q, nameOf(p)) : target(a[1])); },
      move: a => { const p = writable(found(a[0])), q = resolve(cwd, need(a[1], 'a destination')); fs.move(p, q && fs.get(q).d ? fs.unique(q, nameOf(p)) : fs.unique(dirOf(target(a[1])), nameOf(target(a[1])))); },
      tree: a => { const p = a[0] ? found(a[0]) : cwd; say(winPath(p)); (function walk(d, pre) { const l = W.sortNodes(fs.list(d)); l.forEach((n, i) => { const end = i === l.length - 1; say(pre + (end ? '└── ' : '├── ') + nameOf(n.p), n.d ? 'blue' : ''); if (n.d) walk(n.p, pre + (end ? '    ' : '│   ')); }); })(p, ''); },
      start: a => { const s = need(a.join(' '), 'an app, file or address'), p = resolve(cwd, s); if (p) return openPath(p); if (!W.runCommand(s)) launch('browser', { url: s }); },
      winfetch: async () => {
        const u = await W.usage(), b = navigator.userAgentData && navigator.userAgentData.brands.find(x => !/not/i.test(x.brand)), rows = [S.name + '@noctis', '--------------', 'OS        Noctis OS', 'Browser   ' + (b ? b.brand + ' ' + b.version : 'Unknown'), 'Screen    ' + screen.width + ' × ' + screen.height, 'Windows   ' + W.wins.length + ' open', 'CPU       ' + (navigator.hardwareConcurrency || '?') + ' threads', 'Memory    ' + (navigator.deviceMemory ? navigator.deviceMemory + ' GB or more' : 'Unknown'), 'Storage   ' + bytes(u.used) + ' of ' + bytes(u.total), 'Theme     ' + S.theme];
        out.append(h('div.w-fetch', {}, art('start', 130), h('pre', { text: rows.join('\n') })));
      },
      date: () => say(new Date().toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'medium' })), whoami: () => say('noctis\\' + S.name.toLowerCase()), ver: () => say('Noctis OS'), history: () => hist.forEach((x, i) => say(String(i + 1).padStart(4) + '  ' + x)), cls: () => out.replaceChildren(), exit: () => { tabs.close(t); },
      tasklist: () => { say('  PID  Name', 'dim'); W.wins.forEach(w => say(String(w.id).padStart(5) + '  ' + w.title)); }, taskkill: a => { const w = W.wins.find(x => String(x.id) === a[0]); if (!w) throw new Error('No task has that PID. Use tasklist to see them.'); W.close(w, true); },
      ping: async () => { const api = await host().loadEngine(); say('Proxy servers:'); for (const s of api.servers()) { const ms = await api.ping(s); say('  ' + siteOf(s.replace(/^ws/, 'http')) + '  ' + (ms === null ? 'no answer' : 'time=' + ms + 'ms'), ms === null ? 'red' : 'green'); } },
      calc: (a, raw) => { const k = raw.replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−').match(/\d+\.?\d*|\.\d+|[+−×÷^()]/g); if (!k) return launch('calculator'); const l = []; k.forEach((x, i) => { const n = !isNaN(x); if (n && k[i - 1] === '−' && (i === 1 || /[+×÷^(]/.test(k[i - 2]))) { l.pop(); l.push(-Number(x)); } else l.push(n ? Number(x) : x); }); const r = evaluate(l, true); if (Number.isNaN(r)) throw new Error('That sum could not be read.'); say(String(r)); }
    };
    Object.entries({ ls: 'dir', cat: 'type', gc: 'type', md: 'mkdir', rm: 'del', rmdir: 'del', erase: 'del', cp: 'copy', mv: 'move', ren: 'move', clear: 'cls', open: 'start', neofetch: 'winfetch', '?': 'help', pwd: 'cd', chdir: 'cd', ps: 'tasklist', kill: 'taskkill' }).forEach(([a, b]) => { C[a] = a === 'pwd' ? () => say(winPath(cwd)) : C[b]; });
    async function run(s) {
      out.append(h('div', {}, h('span.dim', { text: prompt() }), s));
      s = s.trim();
      if (s) {
        hist.push(s); hi = hist.length;
        const cmd = s.split(/\s+/)[0], raw = s.slice(cmd.length).trim(), args = (raw.match(/"[^"]*"|\S+/g) || []).map(x => x.replace(/^"|"$/g, '')), f = Object.prototype.hasOwnProperty.call(C, cmd.toLowerCase()) && C[cmd.toLowerCase()];
        line.hidden = true;
        try { if (f) await f(args, raw); else if (!W.runCommand(s)) say(cmd + ': That command is not recognized. Type help for a list.', 'red'); } catch (e) { say(e.message, 'red'); }
        line.hidden = false;
      }
      ps.textContent = prompt(); t.set(cwd === '/' ? 'Terminal' : nameOf(cwd)); box.scrollTop = box.scrollHeight;
      if (box.contains(document.activeElement) || document.activeElement === document.body) input.focus();
    }
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') { const v = input.value; input.value = ''; run(v).then(() => { if (box.isConnected && t.el.classList.contains('on') && !document.querySelector('.w-shade')) input.focus({ preventScroll: true }); }); }
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { if (e.altKey) return; e.preventDefault(); hi = clamp(hi + (e.key === 'ArrowUp' ? -1 : 1), 0, hist.length); input.value = hist[hi] || ''; }
      if (e.key === 'Tab') { e.preventDefault(); const m = input.value.match(/^(.*?)("?)([^\s"]*)$/), hit = m && fs.list(cwd).map(n => nameOf(n.p)).find(n => n.toLowerCase().startsWith(m[3].toLowerCase())); if (hit) input.value = m[1] + (/\s/.test(hit) ? '"' + hit + '"' : hit); else if (m && !m[1]) { const c = Object.keys(C).find(k => k.startsWith(m[3])); if (c) input.value = c + ' '; } }
      if (e.ctrlKey && e.key === 'l') { e.preventDefault(); out.replaceChildren(); }
    });
    t.shown = () => setTimeout(() => input.focus({ preventScroll: true }));
    t.set('Terminal', art('terminal', 16));
    ps.textContent = prompt();
    say('Noctis OS Terminal'); say('Type help to see what you can do.', 'dim'); say('');
    return box;
  }

  // ---------- Task Manager ----------
  app('taskmgr', { name: 'Task Manager', single: true, words: 'processes performance memory', run() {
    const win = openWin({ app: 'taskmgr', w: 780, h: 540, minW: 440, minH: 320 }), side = h('nav.w-tmside'), main = h('div.w-page.w-tm');
    let at = 'p', sel = null, frames = 0, fps = 0, raf = 0;
    const F = [], M = [], heap = () => performance.memory ? performance.memory.usedJSHeapSize : 0;
    (function loop() { frames++; raf = requestAnimationFrame(loop); })();
    function graph(data, max, color) {
      const pts = data.map((v, i) => (i + 60 - data.length) / 59 * 300 + ',' + (100 - clamp(v / max, 0, 1) * 96)), s = h('div.w-graph', { style: { '--k': color } });
      s.innerHTML = '<svg viewBox="0 0 300 100" preserveAspectRatio="none"><path class="grid" d="M0 25H300M0 50H300M0 75H300M50 0V100M100 0V100M150 0V100M200 0V100M250 0V100"/>' + (pts.length > 1 ? '<polygon points="' + pts[0].split(',')[0] + ',100 ' + pts.join(' ') + ' 300,100"/><polyline points="' + pts.join(' ') + '"/>' : '') + '</svg>';
      return s;
    }
    function draw() {
      side.replaceChildren(...[['p', 'Processes', 'list'], ['g', 'Performance', 'chart']].map(([k, n, g]) => h('button' + (at === k ? '.on' : ''), { onclick: () => { at = k; draw(); } }, glyph(g, 18), h('span', { text: n }))));
      if (at === 'p') {
        const rows = W.wins.map(w => h('button.w-prow' + (sel === w ? '.on' : ''), { onclick: () => { sel = w; draw(); }, ondblclick: () => w.focus() }, h('span', {}, appIcon(w.app, 18), w.title || info(w.app).name), h('span', { text: w.state === 'min' ? 'Minimized' : w.desk !== win.desk ? 'On another desktop' : 'Running' }), h('span', { text: String(w.id) }), h('span', { text: w.el.querySelectorAll('*').length.toLocaleString() })));
        main.replaceChildren(h('div.w-tmh', {}, h('h3', { text: 'Processes' }), h('button.w-btn', { disabled: !sel || !W.wins.includes(sel), text: 'End task', onclick: () => { W.close(sel, true); sel = null; setTimeout(draw, 180); } })), h('div.w-prow.head', {}, ['Name', 'Status', 'PID', 'Elements'].map(x => h('span', { text: x }))), h('div', {}, rows));
      } else {
        const stat = (a, b) => h('div', {}, h('small', { text: a }), h('b', { text: b }));
        main.replaceChildren(h('h3', { text: 'Performance' }), h('div.w-gcard', {}, h('header', {}, h('b', { text: 'Frame rate' }), h('span', { text: fps + ' fps' })), graph(F, Math.max(60, ...F), '#4cc2ff')),
          heap() ? h('div.w-gcard', {}, h('header', {}, h('b', { text: 'Script memory' }), h('span', { text: bytes(heap()) })), graph(M, Math.max(...M) * 1.4 || 1, '#b48cff')) : '', h('div.w-stats', {}, stat('Open windows', String(W.wins.length)), stat('Processor threads', String(navigator.hardwareConcurrency || '?')), stat('Page elements', document.querySelectorAll('*').length.toLocaleString()), stat('Up time', new Date(performance.now()).toISOString().slice(11, 19))));
      }
    }
    const tm = setInterval(() => { fps = frames; frames = 0; F.push(fps); M.push(heap()); if (F.length > 60) { F.shift(); M.shift(); } if (win.state !== 'min' && !document.hidden) draw(); }, 1000);
    win.dispose = () => { clearInterval(tm); cancelAnimationFrame(raf); };
    win.body.append(h('div.w-split', {}, side, main)); draw();
    return win;
  } });

  // ---------- Clock ----------
  app('clock', { name: 'Clock', single: true, words: 'timer stopwatch alarm world time', run() {
    const win = openWin({ app: 'clock', w: 720, h: 500, minW: 420, minH: 360 }), side = h('nav.w-tmside'), main = h('div.w-page.w-ck');
    let at = 'timer', left = 300, total = 300, ends = 0, sw = 0, swAt = 0, laps = [];
    const CITIES = [['Los Angeles', 'America/Los_Angeles'], ['New York', 'America/New_York'], ['London', 'Europe/London'], ['Paris', 'Europe/Paris'], ['Dubai', 'Asia/Dubai'], ['Delhi', 'Asia/Kolkata'], ['Tokyo', 'Asia/Tokyo'], ['Sydney', 'Australia/Sydney']];
    const two = n => String(n).padStart(2, '0'), hms = s => (s >= 3600 ? two(Math.floor(s / 3600)) + ':' : '') + two(Math.floor(s / 60) % 60) + ':' + two(Math.floor(s % 60)), ms = t => hms(t / 1000) + '.' + two(Math.floor(t / 10) % 100);
    const swNow = () => sw + (swAt ? performance.now() - swAt : 0);
    let tickFn = null;
    function draw() {
      side.replaceChildren(...[['timer', 'Timer', 'history'], ['watch', 'Stopwatch', 'clock'], ['world', 'World clock', 'globe']].map(([k, n, g]) => h('button' + (at === k ? '.on' : ''), { onclick: () => { at = k; draw(); } }, glyph(g, 18), h('span', { text: n }))));
      if (at === 'timer') {
        const num = h('b'), dial = h('div.w-dial', {}, num);
        tickFn = () => { const s = ends ? Math.max(0, (ends - Date.now()) / 1000) : left; num.textContent = hms(Math.ceil(s)); dial.style.setProperty('--p', total ? s / total * 360 + 'deg' : '0deg'); };
        const setT = s => { ends = 0; left = total = s; draw(); };
        main.replaceChildren(dial, h('div.w-row', {}, h('button.w-btn.pri', { text: ends ? 'Pause' : 'Start', onclick: () => { if (ends) { left = Math.max(0, (ends - Date.now()) / 1000); ends = 0; } else if (left > 0) ends = Date.now() + left * 1000; draw(); } }), h('button.w-btn', { text: 'Reset', onclick: () => setT(total) })), h('div.w-row', {}, [1, 5, 10, 25, 45].map(m => h('button.w-chip' + (total === m * 60 ? '.on' : ''), { text: m + ' min', onclick: () => setT(m * 60) })), h('button.w-chip', { text: 'Custom', onclick: async () => { const v = await promptBox('Set a timer', '15', 'Minutes'); if (Number(v) > 0) setT(Math.min(5999, Math.round(Number(v) * 60))); } })));
      } else if (at === 'watch') {
        const num = h('div.w-swnum'); tickFn = () => { num.textContent = ms(swNow()); };
        main.replaceChildren(num, h('div.w-row', {}, h('button.w-btn.pri', { text: swAt ? 'Pause' : 'Start', onclick: () => { if (swAt) { sw = swNow(); swAt = 0; } else swAt = performance.now(); draw(); } }), h('button.w-btn', { text: 'Lap', disabled: !swAt, onclick: () => { laps.unshift(swNow()); draw(); } }), h('button.w-btn', { text: 'Reset', onclick: () => { sw = 0; swAt = 0; laps = []; draw(); } })), h('div.w-laps', {}, laps.map((l, i) => h('div', {}, h('span', { text: 'Lap ' + (laps.length - i) }), h('span', { text: '+' + ms(l - (laps[i + 1] || 0)) }), h('b', { text: ms(l) })))));
      } else {
        const rows = CITIES.map(([n, z]) => { const b = h('b'), s = h('small'); return { z, b, s, e: h('div', {}, h('span', {}, h('strong', { text: n }), s), b) }; });
        tickFn = () => rows.forEach(r => { const d = new Date(); r.b.textContent = d.toLocaleTimeString(undefined, Object.assign({ timeZone: r.z, hour: 'numeric', minute: '2-digit' }, S.h24 === null ? {} : { hour12: !S.h24 })); r.s.textContent = d.toLocaleDateString(undefined, { timeZone: r.z, weekday: 'long' }); });
        main.replaceChildren(h('div.w-world', {}, rows.map(r => r.e)));
      }
      tickFn();
    }
    const tm = setInterval(() => { if (ends && Date.now() >= ends) { ends = 0; left = total; W.chime('done'); notify({ title: 'Time’s up', text: hms(total) + ' timer finished.', app: 'clock', from: 'Clock', run: () => win.focus() }); draw(); } if (win.state !== 'min') tickFn(); }, 50);
    win.dispose = () => clearInterval(tm);
    win.body.append(h('div.w-split', {}, side, main)); draw();
    return win;
  } });

  // ---------- Minesweeper ----------
  app('mines', { name: 'Minesweeper', words: 'game', run() {
    const LV = { Beginner: [9, 9, 10], Intermediate: [16, 16, 40], Expert: [30, 16, 99] };
    let lv = 'Beginner', c, r, n, cells, left, began, over, flags;
    const win = openWin({ app: 'mines', w: 360, h: 470, minW: 330, minH: 360 }), grid = h('div.w-mgrid'), count = h('b'), clock = h('b'), face = h('button.w-face', { 'aria-label': 'New game', onclick: () => fresh() }), pickB = h('button.w-cmdb', { onclick: () => under(pickB, Object.keys(LV).map(k => ({ t: k + (S.best[k] ? '   best ' + S.best[k] + 's' : ''), on: lv === k, run: () => { lv = k; const [w0, h0] = LV[k]; if (win.state === 'normal') { win.rect.w = Math.min(w0 * 30 + 60, innerWidth - 20); win.rect.h = Math.min(h0 * 30 + 160, innerHeight - 70); Object.assign(win.el.style, { width: win.rect.w + 'px', height: win.rect.h + 'px' }); win.now = Object.assign({}, win.rect); } fresh(); } }))) });
    const near = i => { const x = i % c, y = Math.floor(i / c), l = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if ((a || b) && x + a >= 0 && x + a < c && y + b >= 0 && y + b < r) l.push(i + a + b * c); return l; };
    function fresh() { [c, r, n] = LV[lv]; began = 0; over = ''; flags = 0; left = c * r - n; cells = Array.from({ length: c * r }, () => ({ m: 0, k: 0, open: 0, f: 0 })); pickB.replaceChildren(lv, glyph('down', 11)); grid.style.setProperty('--c', c); grid.replaceChildren(...cells.map((q, i) => { q.e = h('button', { 'data-i': i, 'aria-label': 'Hidden' }); return q.e; })); clock.textContent = '0'; tell(); }
    function tell() { count.textContent = n - flags; face.textContent = over === 'won' ? '😎' : over ? '😵' : '🙂'; }
    function lay(safe) { const no = new Set([safe, ...near(safe)]); for (let k = 0; k < n;) { const i = Math.floor(Math.random() * cells.length); if (!cells[i].m && !no.has(i)) { cells[i].m = 1; k++; } } cells.forEach((q, i) => { q.k = near(i).filter(j => cells[j].m).length; }); began = Date.now(); }
    function open(i) {
      if (over || cells[i].f) return;
      if (!began) lay(i);
      if (cells[i].open) { const l = near(i); if (l.filter(j => cells[j].f).length === cells[i].k) l.filter(j => !cells[j].open && !cells[j].f).forEach(j => { if (!cells[j].open) reveal(j); }); return tell(); }
      reveal(i); tell();
    }
    function reveal(i) {
      const st = [i];
      while (st.length && !over) {
        const j = st.pop(), q = cells[j]; if (q.open || q.f) continue;
        q.open = 1; q.e.className = 'o n' + q.k; q.e.textContent = q.k || ''; q.e.setAttribute('aria-label', q.k ? q.k + ' nearby' : 'Empty');
        if (q.m) { over = 'lost'; cells.forEach(z => { if (z.m && !z.f) { z.e.className = 'o mine'; z.e.textContent = ''; z.e.append(art('mines', 20)); } if (!z.m && z.f) z.e.classList.add('wrong'); }); q.e.classList.add('hit'); W.chime('error'); return; }
        left--; if (!q.k) st.push(...near(j));
      }
      if (!left && !over) { over = 'won'; const s = Math.round((Date.now() - began) / 1000); clock.textContent = s; cells.forEach(z => { if (z.m && !z.f) { z.f = 1; flags++; z.e.className = 'f'; z.e.replaceChildren(glyph('flag', 16)); } }); const best = !S.best[lv] || s < S.best[lv]; if (best) { S.best[lv] = s; save(); } W.chime('done'); notify({ title: 'You cleared the field', text: lv + ' in ' + s + ' seconds' + (best ? '. A new best time!' : '.'), app: 'mines', from: 'Minesweeper' }); }
    }
    function flag(i) { const q = cells[i]; if (over || q.open) return; q.f ^= 1; flags += q.f ? 1 : -1; q.e.className = q.f ? 'f' : ''; q.e.replaceChildren(q.f ? glyph('flag', 16) : ''); q.e.setAttribute('aria-label', q.f ? 'Flagged' : 'Hidden'); tell(); }
    let hold = 0, held = false;
    grid.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b && !held) open(Number(b.dataset.i)); held = false; });
    grid.addEventListener('contextmenu', e => { e.preventDefault(); const b = e.target.closest('[data-i]'); if (b && !held) flag(Number(b.dataset.i)); });
    grid.addEventListener('pointerdown', e => { const b = e.target.closest('[data-i]'); held = false; if (b && e.pointerType === 'touch') hold = setTimeout(() => { held = true; flag(Number(b.dataset.i)); }, 380); });
    grid.addEventListener('pointerup', () => clearTimeout(hold));
    const tm = setInterval(() => { if (began && !over) clock.textContent = Math.floor((Date.now() - began) / 1000); }, 250);
    win.dispose = () => clearInterval(tm);
    win.body.append(h('div.w-mines', {}, h('div.w-mtop', {}, h('span', {}, glyph('flag', 15), count), face, h('span', {}, glyph('clock', 15), clock)), h('div.w-mwrap', {}, grid), h('div.w-mfoot', {}, pickB, h('small', { text: 'Right-click to flag' }))));
    fresh();
    return win;
  } });

  // ---------- Solitaire ----------
  app('cards', { name: 'Solitaire', words: 'game klondike', run() {
    const win = openWin({ app: 'cards', w: 860, h: 640, minW: 460, minH: 420 }), table = h('div.w-table'), score = h('span'), time = h('span'), SU = ['♠', '♥', '♣', '♦'], RA = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    let P, past, moves, began, won, cw = 90, ch = 126, gap = 14;
    const red = k => k.s % 2 === 1, isT = i => i >= 6, end = a => a[a.length - 1];
    // piles: 0 stock, 1 waste, 2-5 foundations, 6-12 tableau
    function deal() {
      const d = []; for (let s = 0; s < 4; s++) for (let r = 0; r < 13; r++) d.push({ s, r, up: false });
      for (let i = 51; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
      P = Array.from({ length: 13 }, () => []); past = []; moves = 0; began = 0; won = false;
      d.forEach(k => { k.e = h('div.w-card1' + (red(k) ? '.red' : ''), {}, h('div.w-cf', {}, h('b', {}, RA[k.r], h('i', { text: SU[k.s] + '\ufe0e' })), h('span' + (k.r > 9 ? '.court' : ''), { text: k.r > 9 ? RA[k.r] : SU[k.s] + '\ufe0e' }), h('b.lo', {}, RA[k.r], h('i', { text: SU[k.s] + '\ufe0e' }))), h('div.w-cb')); k.e._k = k; });
      for (let i = 0; i < 7; i++) for (let j = 0; j <= i; j++) { const k = d.pop(); k.up = j === i; P[6 + i].push(k); }
      P[0] = d;
      table.replaceChildren(...slots, ...P.flat().map(k => k.e)); draw(true);
    }
    const slots = Array.from({ length: 13 }, (_, i) => h('div.w-slot', { 'data-i': i, text: i > 1 && i < 6 ? 'A' : i === 0 ? '↻' : '' }));
    const colOf = i => i === 0 ? 0 : i === 1 ? 1 : i < 6 ? i + 1 : i - 6;
    function pos(i, j) {
      const x = gap + colOf(i) * (cw + gap), y = isT(i) ? gap * 2 + ch : gap;
      if (!isT(i)) return [x + (i === 1 ? Math.max(0, j - Math.max(0, P[1].length - 3)) * cw * .2 : 0), y];
      const room = table.clientHeight - y - ch - 8, step = P[i].map((k, q) => q < P[i].length - 1 ? (k.up ? ch * .27 : ch * .12) : 0), sum = step.reduce((a, b) => a + b, 0), f = sum > room ? room / sum : 1;
      return [x, y + step.slice(0, j).reduce((a, b) => a + b, 0) * f];
    }
    function draw(quick) {
      const w = table.clientWidth; cw = Math.min(118, (w - gap * 8) / 7); ch = cw * 1.42; gap = clamp(w * .016, 6, 16);
      const pad = Math.max(0, (w - (cw + gap) * 7 - gap) / 2);
      table.style.setProperty('--cw', cw + 'px'); table.classList.toggle('still', !!quick);
      slots.forEach((s, i) => { const [x, y] = pos(i, 0); s.style.transform = `translate(${x + pad}px,${y}px)`; });
      P.forEach((p, i) => p.forEach((k, j) => { const [x, y] = pos(i, j); k.pile = i; k.at = [x + pad, y]; k.e.style.transform = `translate(${x + pad}px,${y}px)`; k.e.style.zIndex = j + 1; k.e.classList.toggle('up', k.up); }));
      score.textContent = 'Moves ' + moves;
      if (!won && P.slice(2, 6).every(p => p.length === 13)) { won = true; W.chime('done'); notify({ title: 'You won!', text: 'Solitaire finished in ' + moves + ' moves.', app: 'cards', from: 'Solitaire' }); P.slice(2, 6).flat().forEach((k, i) => k.e.animate([{}, { transform: `translate(${Math.random() * w}px,${table.clientHeight + 200}px) rotate(${Math.random() * 720 - 360}deg)` }], { duration: 1300 + Math.random() * 900, delay: i * 30, easing: 'cubic-bezier(.3,-.4,.7,1)' })); }
    }
    const keep = () => { past.push(P.map(p => p.map(k => [k, k.up]))); if (past.length > 200) past.shift(); moves++; if (!began) began = Date.now(); };
    const undo = () => { const o = past.pop(); if (!o || won) return; P = o.map(p => p.map(([k, up]) => { k.up = up; return k; })); moves++; draw(); };
    function fits(k, n, i) { const t = end(P[i]); if (i > 1 && i < 6) return n === 1 && (t ? t.s === k.s && t.r === k.r - 1 : k.r === 0); if (isT(i)) return t ? t.up && red(t) !== red(k) && t.r === k.r + 1 : k.r === 12; return false; }
    function move(from, j, to) { keep(); P[to].push(...P[from].splice(j)); const t = end(P[from]); if (isT(from) && t) t.up = true; draw(); }
    function stock() { if (won || (!P[0].length && !P[1].length)) return; keep(); if (P[0].length) { const k = P[0].pop(); k.up = true; P[1].push(k); } else { P[0] = P[1].reverse(); P[0].forEach(k => { k.up = false; }); P[1] = []; } draw(); }
    function auto(k) { const i = k.pile, j = P[i].indexOf(k), n = P[i].length - j; const to = [2, 3, 4, 5].find(q => fits(k, n, q)) || [6, 7, 8, 9, 10, 11, 12].find(q => q !== i && fits(k, n, q) && !(k.r === 12 && j === 0)); if (to !== undefined && to !== i) move(i, j, to); }
    table.addEventListener('pointerdown', e => {
      if (e.button || won) return;
      const c = e.target.closest('.w-card1'), s = e.target.closest('.w-slot');
      if ((s && s.dataset.i === '0') || (c && c._k.pile === 0)) return stock();
      if (!c || !c._k.up) return;
      const k = c._k, i = k.pile, j = P[i].indexOf(k); if (!isT(i) && j !== P[i].length - 1) return;
      const run = P[i].slice(j), sx = e.clientX, sy = e.clientY; let live = false;
      table.setPointerCapture(e.pointerId);
      const mv = ev => { const dx = ev.clientX - sx, dy = ev.clientY - sy; if (!live && Math.hypot(dx, dy) < 5) return; live = true; run.forEach((q, n) => { q.e.classList.add('hold'); q.e.style.zIndex = 100 + n; q.e.style.transform = `translate(${q.at[0] + dx}px,${q.at[1] + dy}px)`; }); };
      const up = ev => {
        table.removeEventListener('pointermove', mv); table.removeEventListener('pointerup', up); table.removeEventListener('pointercancel', up); run.forEach(q => q.e.classList.remove('hold'));
        if (!live) return auto(k);
        const x = k.at[0] + ev.clientX - sx, y = k.at[1] + ev.clientY - sy; let best = -1, bd = cw * .85;
        for (let q = 2; q < 13; q++) { if (q === i || !fits(k, run.length, q)) continue; const t = end(P[q]), a = t ? t.at : slots[q].style.transform.match(/-?[\d.]+/g).map(Number), d = Math.hypot(a[0] - x, (a[1] - y) * .6); if (d < bd) { bd = d; best = q; } }
        if (best >= 0) move(i, j, best); else draw();
      };
      table.addEventListener('pointermove', mv); table.addEventListener('pointerup', up); table.addEventListener('pointercancel', up);
    });
    const tm = setInterval(() => { if (began && !won) time.textContent = 'Time ' + new Date(Date.now() - began).toISOString().slice(14, 19); }, 500);
    const ro = new ResizeObserver(() => P && draw(true)); win.dispose = () => { clearInterval(tm); ro.disconnect(); };
    win.el.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); } });
    win.body.append(h('div.w-soli', {}, table, h('div.w-solib', {}, h('button.w-cmdb', { onclick: deal }, glyph('plus', 16), 'New game'), h('button.w-cmdb', { onclick: undo }, glyph('undo', 16), 'Undo'), h('span.w-push'), score, time)));
    deal(); ro.observe(table);
    return win;
  } });

  // ---------- Settings ----------
  const PAGES = [['display', 'Display', 'monitor'], ['sound', 'Sound', 'vol'], ['notify', 'Notifications', 'bell'], ['storage', 'Storage', 'disk'], ['network', 'Network & internet', 'wifi'], ['personal', 'Personalization', 'palette'], ['apps', 'Apps', 'apps'], ['accounts', 'Accounts', 'person'], ['time', 'Time & language', 'globe'], ['access', 'Accessibility', 'access'], ['update', 'Noctis Update', 'refresh'], ['about', 'About', 'info']];
  W.settingsIndex = [['Background', 'personal', 'wallpaper picture'], ['Dark mode', 'personal', 'theme light color'], ['Accent color', 'personal', 'theme colour'], ['Taskbar alignment', 'personal', 'left center'], ['Brightness', 'display', 'screen dim'], ['Night light', 'display', 'warm blue sleep'], ['Volume', 'sound', 'mute audio'], ['Do not disturb', 'notify', 'focus quiet'], ['Storage', 'storage', 'disk space reset'], ['Proxy server', 'network', 'wifi internet connection vpn'], ['Block ads', 'network', 'trackers'], ['Installed apps', 'apps', 'uninstall remove'], ['Your name', 'accounts', 'user profile sign in lock'], ['24-hour clock', 'time', 'date format'], ['Text size', 'access', 'zoom bigger'], ['Animations', 'access', 'motion transparency effects'], ['Keyboard shortcuts', 'access', 'keys'], ['Check for updates', 'update', 'version new'], ['Screen saver', 'display', 'idle sleep lock'], ['About this desktop', 'about', 'version system specs']].map(([name, page, words]) => ({ name, page, words }));
  app('settings', { name: 'Settings', single: true, words: 'control panel options preferences', run(page) {
    const win = openWin({ app: 'settings', w: 960, h: 640, minW: 460, minH: 360 }), side = h('nav.w-setside'), main = h('div.w-page.w-set');
    let at = PAGES.some(p => p[0] === page) ? page : 'personal';
    const card = (g, title, note, ctl) => h('div.w-setc', {}, glyph(g, 20), h('span', {}, h('b', { text: title }), note && h('small', { text: note })), ctl);
    const sw = (on, f, label) => { const i = h('input.w-sw', { type: 'checkbox', role: 'switch', checked: on, 'aria-label': label, onchange: () => { f(i.checked); s.textContent = i.checked ? 'On' : 'Off'; } }), s = h('small', { text: on ? 'On' : 'Off' }); return h('label.w-swl', {}, s, i); };
    const pick = (opts, v, f, label) => { const s = h('select.w-select', { 'aria-label': label, onchange: () => f(s.value) }, opts.map(([k, n]) => h('option', { value: k, text: n }))); s.value = v; return s; };
    const slide = (v, f, label, min, max) => { const out = h('small', { text: v + '%' }), i = h('input', { type: 'range', min: min || 0, max: max || 100, value: v, 'aria-label': label, oninput: () => { put(); f(Number(i.value)); } }), put = () => { out.textContent = i.value + '%'; i.style.setProperty('--v', (i.value - i.min) / (i.max - i.min) * 100 + '%'); }; put(); return h('span.w-slide.fit', {}, out, i); };
    const H = t => h('h4', { text: t });
    const B = {
      display: () => [card('sun', 'Brightness', 'Dims everything on this desktop', slide(S.bright, v => set({ bright: v }), 'Brightness', 10)), card('night', 'Night light', 'Warmer colors that are easier on your eyes', sw(S.night, v => { set({ night: v }); draw(); }, 'Night light')), S.night && card('moon', 'Strength', null, slide(S.warm, v => set({ warm: v }), 'Night light strength', 10)), card('moon', 'Screen saver', 'A drifting moon when you step away. Never during games, videos or websites.', pick([[0, 'Never'], [3, 'After 3 minutes'], [10, 'After 10 minutes'], [30, 'After 30 minutes']], S.idle === undefined ? 10 : S.idle, v => set({ idle: Number(v) }), 'Screen saver')), card('zoomin', 'Scale', 'Changes the size of text and apps in windows', pick([[100, '100%'], [110, '110%'], [125, '125%'], [150, '150%']], S.zoom, v => set({ zoom: Number(v) }), 'Scale')), card('full', 'Full screen', 'Hides the browser and lets the Windows key work here', h('button.w-btn', { text: 'Turn on', onclick: () => W.goFull() })), card('monitor', 'Display resolution', null, h('span', { text: innerWidth + ' × ' + innerHeight }))],
      sound: () => [card('vol', 'Volume', 'For system sounds and Media Player', slide(S.vol, v => set({ vol: v }), 'Volume')), card('music', 'Test sound', null, h('button.w-btn', { text: 'Play', onclick: () => W.chime('start') }))],
      notify: () => [card('bellz', 'Do not disturb', 'Notifications go straight to the notification center', sw(S.dnd, v => set({ dnd: v }), 'Do not disturb')), card('bell', 'Test notification', null, h('button.w-btn', { text: 'Send', onclick: () => notify({ title: 'It works', text: 'This is what a notification looks like.', app: 'settings', from: 'Settings' }) }))],
      storage: () => {
        const box = h('div.w-setbig', {}, art('drive', 56), h('div', {}, h('b', { text: 'Local Disk (C:)' }), h('div.w-meter', {}, h('i')), h('small', { text: 'Measuring…' })));
        W.usage().then(u => { box.querySelector('i').style.width = Math.max(1, u.used / u.total * 100) + '%'; box.querySelector('small').textContent = bytes(u.used) + ' used by Noctis, ' + bytes(u.total - u.used) + ' free'; });
        return [box, H('Your files'), ...HOME.map(n => card('folder', n, fs.list('/' + n).length + ' items', h('span', { text: bytes(fs.size(fs.get('/' + n))) }))), H('Clean up'), card('trash', 'Recycle Bin', fs.list(BIN).length + ' items', h('button.w-btn', { text: 'Empty', disabled: !fs.list(BIN).length, onclick: async () => { await W.emptyBin(); draw(); } })), card('refresh', 'Reset this desktop', 'Deletes every file and setting on the desktop. The rest of Noctis is not touched.', h('button.w-btn.bad', { text: 'Reset', onclick: async () => { if (await confirmBox('Reset this desktop?', 'All files you saved here will be deleted. This can’t be undone.', 'Reset')) { fs.reset(); localStorage.removeItem('noctis_desk'); setTimeout(() => location.reload(), 500); } } }))];
      },
      network: () => {
        const s = W.proxyState(), line = h('div.w-setbig', {}, h('span.w-net.' + s.state, {}, glyph(s.state === 'offline' ? 'nowifi' : 'wifi', 30)), h('div', {}, h('b', { text: W.PROXY[s.state] }), h('small', { text: s.state === 'ready' ? siteOf(String(s.wisp).replace(/^ws/, 'http')) + (s.ms !== null ? ', ' + s.ms + ' ms' : '') : 'Noctis connects when you open a website' })), h('button.w-btn', { text: s.state === 'ready' ? 'Reconnect' : 'Connect', onclick: e => { e.target.disabled = true; host().startEngine().then(a => s.state === 'ready' ? a.reconnect() : a).catch(x => notify({ title: 'Proxy', text: x.message, app: 'settings', from: 'Settings' })).then(() => at === 'network' && draw()); } }));
        const list = h('div');
        host().loadEngine().then(api => {
          const now = (localStorage.getItem(api.OVERRIDE_KEY) || '').trim();
          const row = (name, url) => { const ms = h('small', { text: url ? '…' : '' }); if (url) api.ping(url).then(v => { ms.textContent = v === null ? 'Down' : v + ' ms'; }); return card(now === url ? 'check' : 'globe', name, url ? siteOf(url.replace(/^ws/, 'http')) : 'Picks a working server and switches if it drops', h('span.w-row', {}, ms, h('button.w-btn', { text: now === url ? 'In use' : 'Use', disabled: now === url, onclick: () => { if (url) localStorage.setItem(api.OVERRIDE_KEY, url); else localStorage.removeItem(api.OVERRIDE_KEY); localStorage.removeItem('lumen_sj_wisp_cache_v1'); confirmBox('Reload to switch servers?', 'The new server is used after Noctis reloads. Unsaved work in open windows will be lost.', 'Reload', 'Later').then(ok => ok ? location.reload() : draw()); } }))); };
          list.replaceChildren(H('Servers'), row('Automatic', ''), ...api.servers().map((u, i) => row('Server ' + (i + 1), u)), H('Privacy'), card('shield', 'Block ads and trackers', s.blocked ? s.blocked + ' requests blocked so far' : 'Skips common advertising and tracking companies', sw(localStorage.getItem(api.BLOCK_KEY) !== '0', v => localStorage.setItem(api.BLOCK_KEY, v ? '1' : '0'), 'Block ads and trackers')));
        }, e => list.replaceChildren(card('info', 'The proxy files did not load', e.message)));
        return [line, list];
      },
      personal: () => {
        const walls = W.WALLS.map(w => h('button' + (S.wall === w.id ? '.on' : ''), { title: w.name, 'aria-label': w.name, onclick: () => { set({ wall: w.id }); draw(); } }, h('img', { src: w.small, alt: '', loading: 'lazy' })));
        const mine = fs.all().filter(n => kindOf(n) === 'image' && n.b).slice(0, 8).map(n => { const i = h('img', { alt: '' }); fs.url(n.p).then(u => { i.src = u; }); return h('button' + (S.wall === n.p ? '.on' : ''), { title: nameOf(n.p), 'aria-label': nameOf(n.p), onclick: () => { set({ wall: n.p }); draw(); } }, i); });
        const cust = h('input', { type: 'color', value: S.accent, 'aria-label': 'Custom accent color', onchange: () => { set({ accent: cust.value }); draw(); } });
        return [h('div.w-setpre', {}, h('div.w-mini', {}, h('i'), h('b')), h('div.w-themes', {}, [['light', 'Light'], ['dark', 'Dark']].map(([k, n]) => h('button.' + k + (S.theme === k ? '.on' : ''), { onclick: () => { W.setTheme(k); draw(); } }, h('i'), n)))),
          H('Background'), h('div.w-walls', {}, walls, mine, h('button.add', { 'aria-label': 'Add a picture', title: 'Add a picture', onclick: () => W.pickFromDevice('/Pictures', 'image/*') }, glyph('plus', 22))),
          H('Colors'), h('div.w-setc.col', {}, h('span', {}, h('b', { text: 'Accent color' })), h('div.w-acc', {}, W.ACCENTS.map(c => h('button' + (S.accent === c ? '.on' : ''), { 'aria-label': c, style: { background: c }, onclick: () => { set({ accent: c }); draw(); } }, S.accent === c && glyph('check', 16))), h('label.w-wheel', { title: 'Custom' }, cust))), card('palette', 'Transparency effects', 'Blurs what is behind Start, menus and the taskbar', sw(S.trans, v => set({ trans: v }), 'Transparency effects')),
          H('Taskbar and desktop'), card('list', 'Taskbar alignment', null, pick([['center', 'Center'], ['left', 'Left']], S.align, v => set({ align: v }), 'Taskbar alignment')), card('moon', 'Widgets button', 'Shows tonight’s moon on the taskbar', sw(S.widgets, v => set({ widgets: v }), 'Widgets button')), card('lock', 'Lock screen at start', null, sw(S.lockOn, v => set({ lockOn: v }), 'Lock screen at start')), card('home', 'Open Noctis OS when Noctis starts', 'Skips the opening screen', sw(localStorage.getItem('noctis_start_desktop') === '1', v => localStorage.setItem('noctis_start_desktop', v ? '1' : '0'), 'Open Noctis OS when Noctis starts'))];
      },
      apps: () => [H(W.installed().length + ' apps'), ...W.installed().map(a => h('div.w-setc', {}, appIcon(a.id, 28), h('span', {}, h('b', { text: a.name }), h('small', { text: a.web ? siteOf(a.web.u) : 'Built in' })), a.web ? h('button.w-btn', { text: 'Uninstall', onclick: () => { W.uninstall(a.name); draw(); } }) : h('button.w-btn', { text: 'Open', onclick: () => launch(a.id) })))],
      accounts: () => { const i = h('input.w-input', { type: 'text', value: S.name, maxlength: '24', 'aria-label': 'Your name', onchange: () => { const v = i.value.trim().replace(/[\\/:*?"<>|]/g, ''); if (v) { set({ name: v }); draw(); } else i.value = S.name; } }); return [h('div.w-setbig', {}, W.avatar(76), h('div', {}, h('b.lg', { text: S.name }), h('small', { text: 'Local account. It exists only in this browser.' }))), card('person', 'Your name', 'Shown on the lock screen, in Start and in file paths', i), card('lock', 'Lock now', null, h('button.w-btn', { text: 'Lock', onclick: () => W.lock() }))]; },
      time: () => [h('div.w-setbig', {}, h('span.w-bigtime', { text: '' }), h('div', {}, h('small', { text: W.longDate() }), h('small', { text: Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/_/g, ' ') }))), card('clock', 'Clock format', null, pick([['', 'Match this device'], ['12', '12-hour'], ['24', '24-hour']], S.h24 === null ? '' : S.h24 ? '24' : '12', v => set({ h24: v === '' ? null : v === '24' }), 'Clock format')), card('globe', 'Language', 'Dates and times follow your browser', h('span', { text: navigator.language }))],
      access: () => [card('zoomin', 'Text and app size', null, pick([[100, '100%'], [110, '110%'], [125, '125%'], [150, '150%']], S.zoom, v => set({ zoom: Number(v) }), 'Text and app size')), card('play', 'Animation effects', 'Windows and menus move when they open and close', sw(S.motion, v => set({ motion: v }), 'Animation effects')), card('palette', 'Transparency effects', null, sw(S.trans, v => set({ trans: v }), 'Transparency effects')), card('key', 'Keyboard shortcuts', 'Opens the full list in Notepad', h('button.w-btn', { text: 'Show', onclick: () => fs.get('/Documents/Keyboard shortcuts.txt') ? launch('notepad', '/Documents/Keyboard shortcuts.txt') : alertBox('Keyboard shortcuts', 'That file was deleted. Look for it in the Recycle Bin.') }))],
      update: () => {
        const line = h('b.lg', { text: 'You’re up to date' }), sub = h('small', { text: S.checked ? 'Last checked ' + W.ago(S.checked).toLowerCase() : 'Not checked yet' }), notes = h('div'), btn = h('button.w-btn.pri', { text: 'Check now', onclick: () => check() });
        async function check() {
          btn.disabled = true; btn.textContent = 'Checking…';
          try {
            const v = await (await fetch('version.json?' + Date.now(), { cache: 'no-store' })).json(); set({ checked: Date.now() });
            const newer = v.version !== W.VERSION; line.textContent = newer ? 'Version ' + v.version + ' is ready' : 'You’re up to date'; sub.textContent = 'Last checked just now';
            btn.textContent = newer ? 'Restart to update' : 'Check now'; if (newer) btn.onclick = async () => { try { for (const k of await caches.keys()) if (k.startsWith('noctis-shell')) await caches.delete(k); } catch (e) {} location.reload(); };
            fill(notes, H('What’s new in ' + v.version), (v.notes || []).map(n => card('check', n)));
          } catch (e) { line.textContent = 'Couldn’t check'; sub.textContent = 'The server isn’t answering. Try again in a moment.'; btn.textContent = 'Try again'; }
          btn.disabled = false;
        }
        setTimeout(check); return [h('div.w-setbig', {}, art('noctis', 64), h('div', {}, line, sub), btn), card('info', 'Installed version', 'Noctis OS ' + W.VERSION), notes];
      },
      about: () => [h('div.w-setbig', {}, art('noctis', 72), h('div', {}, h('b.lg', { text: 'Noctis OS ' + W.VERSION }), h('small', { text: 'Running for ' + W.uptime() + ' on ' + W.deviceName() + '.' })), h('button.w-btn', { text: 'Check for updates', onclick: () => go('update') })), H('Device specifications'), ...[['Processor', (navigator.hardwareConcurrency || 'Unknown') + ' threads'], ['Installed memory', navigator.deviceMemory ? navigator.deviceMemory + ' GB or more' : 'Not reported by this browser'], ['Graphics', W.gpu()], ['Display', screen.width + ' × ' + screen.height + ' at ' + devicePixelRatio + 'x'], ['Touch', navigator.maxTouchPoints ? navigator.maxTouchPoints + ' touch points' : 'No touch input'], ['Platform', (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform]].map(([a, b]) => h('div.w-spec', {}, h('span', { text: a }), h('b', { text: b })))]
    };
    function draw() {
      const [, name] = PAGES.find(p => p[0] === at), y = main.dataset.at === at ? main.scrollTop : 0;
      side.replaceChildren(h('button.w-setuser', { onclick: () => go('accounts') }, W.avatar(48), h('span', {}, h('b', { text: S.name }), h('small', { text: 'Local account' }))), find, ...PAGES.map(([k, n, g]) => h('button' + (at === k ? '.on' : ''), { onclick: () => go(k) }, glyph(g, 18), h('span', { text: n }))));
      main.dataset.at = at;
      main.replaceChildren(h('h2', { text: name }), ...B[at]().filter(Boolean));
      main.scrollTop = y;
      const big = main.querySelector('.w-bigtime'); if (big) big.textContent = W.timeStr(new Date());
      win.setTitle('Settings');
    }
    function go(k) { at = k; draw(); play(main, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], 220); }
    const find = h('label.w-search', {}, h('input', { type: 'text', placeholder: 'Find a setting', 'aria-label': 'Find a setting', oninput: e => {
      const q = e.target.value.trim().toLowerCase(), r = find.getBoundingClientRect(); if (!q) return;
      const hit = W.settingsIndex.filter(s => (s.name + ' ' + s.words).toLowerCase().includes(q)).slice(0, 7);
      menu(r.left, r.bottom + 4, hit.length ? hit.map(s => ({ t: s.name, i: 'gear', run: () => { e.target.value = ''; go(s.page); } })) : [{ t: 'No results', off: true }]); e.target.focus();
    } }), glyph('search', 15));
    const off = fs.watch(() => { if (at === 'personal' || at === 'storage') draw(); }), net = () => { if (at === 'network' && !main.contains(document.activeElement)) draw(); };
    addEventListener('noctis-proxy', net);
    win.dispose = () => { off(); removeEventListener('noctis-proxy', net); };
    win.receive = p => { if (PAGES.some(x => x[0] === p)) go(p); };
    win.body.append(h('div.w-split', {}, side, main)); draw();
    return win;
  } });

  app('noctis', { name: 'Back to Noctis', words: 'exit leave', run: () => W.hide() });

  // ---------- Noctis Manga ----------
  const MANGA_DOC = new TextDecoder().decode(Uint8Array.from(atob('PCFET0NUWVBFIGh0bWw+CjxodG1sIGxhbmc9ImVuIj4KPGhlYWQ+CjxtZXRhIGNoYXJzZXQ9IlVURi04Ij4KPG1ldGEgbmFtZT0idmlld3BvcnQiIGNvbnRlbnQ9IndpZHRoPWRldmljZS13aWR0aCwgaW5pdGlhbC1zY2FsZT0xLCB2aWV3cG9ydC1maXQ9Y292ZXIiPgo8bWV0YSBuYW1lPSJyZWZlcnJlciIgY29udGVudD0ibm8tcmVmZXJyZXIiPgo8dGl0bGU+Tm9jdGlzIE1hbmdhPC90aXRsZT4KPGxpbmsgaHJlZj0iaHR0cHM6Ly9mb250cy5nb29nbGVhcGlzLmNvbS9jc3MyP2ZhbWlseT1TaGlwcG9yaStNaW5jaG8rQjE6d2dodEA4MDAmZmFtaWx5PVplbitLYWt1K0dvdGhpYytOZXc6d2dodEA0MDA7NzAwJmRpc3BsYXk9c3dhcCIgcmVsPSJzdHlsZXNoZWV0Ij4KPHN0eWxlPgo6cm9vdHstLWJnOiMwZDBmMWY7LS1iZzI6IzE0MTczMDstLWNhcmQ6IzE4MWIzNjstLWNhcmQyOiMyMDI0NGE7LS1pbms6I2VkZWFmNzstLW11dGU6IzliOWRjMjstLWxpbmU6IzJiMmY1ODstLW1vb246I2Y0ZTNhMTstLWlyaXM6IzhmOGNmZjsKLS1kaXNwOiJTaGlwcG9yaSBNaW5jaG8gQjEiLEdlb3JnaWEsc2VyaWY7LS1mb250OiJaZW4gS2FrdSBHb3RoaWMgTmV3IixzeXN0ZW0tdWksc2Fucy1zZXJpZn0KKntib3gtc2l6aW5nOmJvcmRlci1ib3g7bWFyZ2luOjA7cGFkZGluZzowfQpib2R5e2ZvbnQ6MTRweC8xLjUgdmFyKC0tZm9udCk7Y29sb3I6dmFyKC0taW5rKTtiYWNrZ3JvdW5kOnZhcigtLWJnKTttaW4taGVpZ2h0OjEwMHZofQpidXR0b24saW5wdXR7Zm9udC1mYW1pbHk6dmFyKC0tZm9udCl9Cjpmb2N1cy12aXNpYmxle291dGxpbmU6MnB4IHNvbGlkIHZhcigtLW1vb24pO291dGxpbmUtb2Zmc2V0OjJweH0KLnRvcHtwb3NpdGlvbjpzdGlja3k7dG9wOjA7ei1pbmRleDo0MDtkaXNwbGF5OmZsZXg7ZmxleC13cmFwOndyYXA7YWxpZ24taXRlbXM6Y2VudGVyO2dhcDoxMnB4O3BhZGRpbmc6Y2FsYygxMnB4ICsgZW52KHNhZmUtYXJlYS1pbnNldC10b3AsMHB4KSkgbWF4KDE2cHgsY2FsYygoMTAwJSAtIDExNDhweCkvMikpIDEycHg7YmFja2dyb3VuZDpyZ2JhKDEzLDE1LDMxLC45KTtiYWNrZHJvcC1maWx0ZXI6Ymx1cigxNHB4KTtib3JkZXItYm90dG9tOjFweCBzb2xpZCB2YXIoLS1saW5lKX0KLmxvZ297ZGlzcGxheTpmbGV4O2FsaWduLWl0ZW1zOmNlbnRlcjtnYXA6OXB4O2ZvbnQ6ODAwIDIwcHggdmFyKC0tZGlzcCk7d2hpdGUtc3BhY2U6bm93cmFwfQoubG9nbyBpe3dpZHRoOjIycHg7aGVpZ2h0OjIycHg7Ym9yZGVyLXJhZGl1czo1MCU7Ym94LXNoYWRvdzppbnNldCAtN3B4IDRweCAwIHZhcigtLW1vb24pO3RyYW5zZm9ybTpyb3RhdGUoLTEyZGVnKX0KLnNlYXJjaHtmbGV4OjE7bWF4LXdpZHRoOjQyMHB4fQouc2VhcmNoIGlucHV0LC5idG4sLmNoaXBzIGJ1dHRvbntib3JkZXI6MXB4IHNvbGlkIHZhcigtLWxpbmUpO2JhY2tncm91bmQ6dmFyKC0tYmcyKTtjb2xvcjp2YXIoLS1pbmspO2JvcmRlci1yYWRpdXM6OHB4fQouc2VhcmNoIGlucHV0e3dpZHRoOjEwMCU7cGFkZGluZzo5cHggMTRweDtmb250LXNpemU6MTZweH0KLnRvcC1idG5ze2Rpc3BsYXk6ZmxleDtnYXA6OHB4O21hcmdpbi1sZWZ0OmF1dG99Ci5idG57cGFkZGluZzo5cHggMTZweDtmb250LXdlaWdodDo3MDA7Zm9udC1zaXplOjEzcHg7Y3Vyc29yOnBvaW50ZXJ9Ci5idG46aG92ZXJ7YmFja2dyb3VuZDp2YXIoLS1jYXJkMil9Ci5idG4uZ29sZHtiYWNrZ3JvdW5kOnZhcigtLW1vb24pO2JvcmRlci1jb2xvcjp2YXIoLS1tb29uKTtjb2xvcjojMWIxODMzfQptYWlue21heC13aWR0aDoxMTgwcHg7bWFyZ2luOjAgYXV0bztwYWRkaW5nOjIwcHggMTZweCA2NHB4fQouaGVyb3twb3NpdGlvbjpyZWxhdGl2ZTtpc29sYXRpb246aXNvbGF0ZTtvdmVyZmxvdzpoaWRkZW47ZGlzcGxheTpmbGV4O2dhcDoyOHB4O2FsaWduLWl0ZW1zOmZsZXgtZW5kO3BhZGRpbmc6MjhweDttYXJnaW4tYm90dG9tOjI0cHg7Ym9yZGVyLXJhZGl1czo2cHg7Ym9yZGVyOjJweCBzb2xpZCB2YXIoLS1pbmspfQouaGVybzo6YmVmb3Jle2NvbnRlbnQ6IiI7cG9zaXRpb246YWJzb2x1dGU7aW5zZXQ6LTMwcHg7ei1pbmRleDotMjtiYWNrZ3JvdW5kOnZhcigtLWFydCxub25lKSBjZW50ZXIvY292ZXI7ZmlsdGVyOmJsdXIoMjZweCkgYnJpZ2h0bmVzcyguNDUpfQouaGVybzo6YWZ0ZXJ7Y29udGVudDoiIjtwb3NpdGlvbjphYnNvbHV0ZTtpbnNldDowO3otaW5kZXg6LTE7YmFja2dyb3VuZDpyYWRpYWwtZ3JhZGllbnQodmFyKC0taXJpcykgMS4ycHgsdHJhbnNwYXJlbnQgMS42cHgpIDAgMC84cHggOHB4Oy13ZWJraXQtbWFzazpsaW5lYXItZ3JhZGllbnQoMjM1ZGVnLCMwMDAsdHJhbnNwYXJlbnQgNTUlKTttYXNrOmxpbmVhci1ncmFkaWVudCgyMzVkZWcsIzAwMCx0cmFuc3BhcmVudCA1NSUpfQouaGVyby1hcnR7ZmxleDpub25lO3dpZHRoOjE3MHB4O2FzcGVjdC1yYXRpbzoyLzM7YmFja2dyb3VuZDp2YXIoLS1iZzIpIGNlbnRlci9jb3Zlcjtib3JkZXI6MnB4IHNvbGlkIHZhcigtLWluayk7Ym94LXNoYWRvdzo4cHggOHB4IDAgcmdiYSgwLDAsMCwuNSl9Ci5oZXJvIGgxe2ZvbnQ6ODAwIGNsYW1wKDI0cHgsNC41dncsNDRweCkvMS4xNSB2YXIoLS1kaXNwKTttYXJnaW4tYm90dG9tOjEwcHh9Ci5oZXJvIHB7bWF4LXdpZHRoOjYwY2g7bWFyZ2luLWJvdHRvbToxNnB4O2NvbG9yOiNkNGQyZWE7ZGlzcGxheTotd2Via2l0LWJveDstd2Via2l0LWxpbmUtY2xhbXA6Mzstd2Via2l0LWJveC1vcmllbnQ6dmVydGljYWw7b3ZlcmZsb3c6aGlkZGVufQouaGVyby1hY3Rpb25ze2Rpc3BsYXk6ZmxleDtnYXA6OHB4fQouY2hpcHN7ZGlzcGxheTpmbGV4O2dhcDo4cHg7b3ZlcmZsb3cteDphdXRvO3BhZGRpbmc6M3B4IDAgMTRweH0KLmNoaXBzIGJ1dHRvbntmbGV4Om5vbmU7cGFkZGluZzo2cHggMTRweDtmb250LXNpemU6MTNweDtjb2xvcjp2YXIoLS1tdXRlKTtjdXJzb3I6cG9pbnRlcn0KLmNoaXBzIGJ1dHRvbi5vbntiYWNrZ3JvdW5kOnZhcigtLWluayk7Ym9yZGVyLWNvbG9yOnZhcigtLWluayk7Y29sb3I6dmFyKC0tYmcpO2ZvbnQtd2VpZ2h0OjcwMH0KLnNlYy1oe2Rpc3BsYXk6ZmxleDthbGlnbi1pdGVtczpiYXNlbGluZTtqdXN0aWZ5LWNvbnRlbnQ6c3BhY2UtYmV0d2VlbjttYXJnaW46NnB4IDAgMTRweH0KLnNlYy1oIGgye2ZvbnQ6ODAwIDIycHggdmFyKC0tZGlzcCl9Ci5zZWMtaCBzcGFue2NvbG9yOnZhcigtLW11dGUpO2ZvbnQtc2l6ZToxMnB4fQouZ3JpZHtkaXNwbGF5OmdyaWQ7Z3JpZC10ZW1wbGF0ZS1jb2x1bW5zOnJlcGVhdChhdXRvLWZpbGwsbWlubWF4KDE0MHB4LDFmcikpO2dhcDoyNHB4IDE0cHh9Ci5jYXJke2N1cnNvcjpwb2ludGVyO21pbi13aWR0aDowfQouY292ZXJ7cG9zaXRpb246cmVsYXRpdmU7YXNwZWN0LXJhdGlvOjIvMztiYWNrZ3JvdW5kOnZhcigtLWNhcmQpIGNlbnRlci9jb3Zlcjtib3JkZXItcmFkaXVzOjRweDt0cmFuc2l0aW9uOnRyYW5zZm9ybSAuMTVzLGJveC1zaGFkb3cgLjE1c30KLmNhcmQ6aG92ZXIgLmNvdmVyLC5jYXJkOmZvY3VzLXZpc2libGUgLmNvdmVye3RyYW5zZm9ybTp0cmFuc2xhdGUoLTNweCwtM3B4KTtib3gtc2hhZG93OjVweCA1cHggMCB2YXIoLS1pcmlzKX0KLnRhZ3twb3NpdGlvbjphYnNvbHV0ZTt0b3A6MDtyaWdodDowO2JhY2tncm91bmQ6dmFyKC0tYmcpO2NvbG9yOnZhcigtLW1vb24pO2ZvbnQtc2l6ZToxMXB4O2ZvbnQtd2VpZ2h0OjcwMDtwYWRkaW5nOjNweCA4cHg7Ym9yZGVyLXJhZGl1czowIDRweCAwIDZweH0KLm1ldGF7cGFkZGluZy10b3A6OXB4fQoubWV0YSBzdHJvbmd7ZGlzcGxheTotd2Via2l0LWJveDstd2Via2l0LWxpbmUtY2xhbXA6Mjstd2Via2l0LWJveC1vcmllbnQ6dmVydGljYWw7b3ZlcmZsb3c6aGlkZGVuO2xpbmUtaGVpZ2h0OjEuMzV9Ci5tZXRhIHNtYWxsLC5kcmF3ZXItaGVhZCBwe2NvbG9yOnZhcigtLW11dGUpO2ZvbnQtc2l6ZToxMnB4fQoubW9yZS13cmFwe3RleHQtYWxpZ246Y2VudGVyO21hcmdpbi10b3A6MjhweH0KLmN1cnRhaW57cG9zaXRpb246Zml4ZWQ7aW5zZXQ6MDt6LWluZGV4OjUwO2JhY2tncm91bmQ6cmdiYSg1LDYsMTUsLjcpO29wYWNpdHk6MDtwb2ludGVyLWV2ZW50czpub25lO3RyYW5zaXRpb246b3BhY2l0eSAuMnN9Ci5jdXJ0YWluLm9wZW57b3BhY2l0eToxO3BvaW50ZXItZXZlbnRzOmF1dG99Ci5kcmF3ZXJ7cG9zaXRpb246Zml4ZWQ7dG9wOjA7Ym90dG9tOjA7cmlnaHQ6MDt3aWR0aDptaW4oNDIwcHgsMTAwJSk7ei1pbmRleDo2MDtkaXNwbGF5OmZsZXg7ZmxleC1kaXJlY3Rpb246Y29sdW1uO2JhY2tncm91bmQ6dmFyKC0tYmcyKTtib3JkZXItbGVmdDoxcHggc29saWQgdmFyKC0tbGluZSk7dHJhbnNmb3JtOnRyYW5zbGF0ZVgoMTAwJSk7dmlzaWJpbGl0eTpoaWRkZW47dHJhbnNpdGlvbjouMjVzfQouZHJhd2VyLm9wZW57dHJhbnNmb3JtOm5vbmU7dmlzaWJpbGl0eTp2aXNpYmxlfQouZHJhd2VyLWhlYWR7ZGlzcGxheTpmbGV4O2dhcDoxNHB4O3BhZGRpbmc6Y2FsYygxOHB4ICsgZW52KHNhZmUtYXJlYS1pbnNldC10b3AsMHB4KSkgMThweCAxOHB4O2JvcmRlci1ib3R0b206MXB4IHNvbGlkIHZhcigtLWxpbmUpfQouZHJhd2VyLWhlYWQgaW1ne3dpZHRoOjkwcHg7aGVpZ2h0OjEzMnB4O29iamVjdC1maXQ6Y292ZXI7Ym9yZGVyLXJhZGl1czo0cHh9Ci5kcmF3ZXItaGVhZCBoM3tmb250OjgwMCAxOXB4LzEuMjUgdmFyKC0tZGlzcCk7bWFyZ2luLWJvdHRvbTo0cHh9Ci5kcmF3ZXItaGVhZCBwe21hcmdpbi1ib3R0b206MTBweH0KLmRyYXdlci1ib2R5e2ZsZXg6MTtvdmVyZmxvdzphdXRvO3BhZGRpbmc6MTRweCAxOHB4IDI4cHh9Ci5jaHtkaXNwbGF5OmZsZXg7anVzdGlmeS1jb250ZW50OnNwYWNlLWJldHdlZW47Z2FwOjEwcHg7cGFkZGluZzoxM3B4IDRweDtib3JkZXItYm90dG9tOjFweCBzb2xpZCB2YXIoLS1saW5lKTtjdXJzb3I6cG9pbnRlcn0KLmNoOmhvdmVye2NvbG9yOnZhcigtLW1vb24pfQouY2ggc3BhbjpsYXN0LWNoaWxke2NvbG9yOnZhcigtLW11dGUpO2ZvbnQtc2l6ZToxMnB4fQoubXV0ZWQtYm94e3RleHQtYWxpZ246Y2VudGVyO2NvbG9yOnZhcigtLW11dGUpO3BhZGRpbmc6MzZweCAxMnB4fQoucmVhZGVye3Bvc2l0aW9uOmZpeGVkO2luc2V0OjA7ei1pbmRleDo4MDtiYWNrZ3JvdW5kOiMwMDA7ZGlzcGxheTpub25lO2ZsZXgtZGlyZWN0aW9uOmNvbHVtbn0KLnJlYWRlci5vcGVue2Rpc3BsYXk6ZmxleH0KLnJlYWRlci1iYXIsLnJlYWRlci1uYXZ7ZGlzcGxheTpmbGV4O2FsaWduLWl0ZW1zOmNlbnRlcjtnYXA6MTBweDtwYWRkaW5nOjEwcHggMTRweDtiYWNrZ3JvdW5kOnZhcigtLWJnKX0KLnJlYWRlci1iYXJ7cGFkZGluZy10b3A6Y2FsYygxMHB4ICsgZW52KHNhZmUtYXJlYS1pbnNldC10b3AsMHB4KSl9Ci5ydHtmbGV4OjE7bWluLXdpZHRoOjA7d2hpdGUtc3BhY2U6bm93cmFwO292ZXJmbG93OmhpZGRlbjt0ZXh0LW92ZXJmbG93OmVsbGlwc2lzfQoucmVhZGVyLXN0YWdle2ZsZXg6MTtvdmVyZmxvdzphdXRvfQoucmVhZGVyLXN0YWdlIGltZ3tkaXNwbGF5OmJsb2NrO3dpZHRoOjEwMCU7bWF4LXdpZHRoOjg2MHB4O21hcmdpbjowIGF1dG99Ci5yZWFkZXItbmF2e2p1c3RpZnktY29udGVudDpjZW50ZXI7cGFkZGluZy1ib3R0b206Y2FsYygxMHB4ICsgZW52KHNhZmUtYXJlYS1pbnNldC1ib3R0b20sMHB4KSl9Ci5yZWFkZXItbmF2IGJ1dHRvbnttaW4td2lkdGg6MTIwcHg7cGFkZGluZzoxMXB4O2JvcmRlcjoxcHggc29saWQgdmFyKC0tbGluZSk7Ym9yZGVyLXJhZGl1czo4cHg7YmFja2dyb3VuZDp2YXIoLS1jYXJkKTtjb2xvcjp2YXIoLS1pbmspO2N1cnNvcjpwb2ludGVyfQoucmVhZGVyLW5hdiBidXR0b246ZGlzYWJsZWR7b3BhY2l0eTouMzV9Ci50b2FzdHtwb3NpdGlvbjpmaXhlZDtib3R0b206MjRweDtsZWZ0OjUwJTt0cmFuc2Zvcm06dHJhbnNsYXRlWCgtNTAlKTt6LWluZGV4OjIwMDtiYWNrZ3JvdW5kOnZhcigtLWluayk7Y29sb3I6dmFyKC0tYmcpO3BhZGRpbmc6OXB4IDE4cHg7Ym9yZGVyLXJhZGl1czo4cHg7Zm9udC13ZWlnaHQ6NzAwO29wYWNpdHk6MDtwb2ludGVyLWV2ZW50czpub25lO3RyYW5zaXRpb246b3BhY2l0eSAuMnN9Ci50b2FzdC5zaG93e29wYWNpdHk6MX0KQG1lZGlhKG1heC13aWR0aDo2MDBweCl7LnNlYXJjaHtvcmRlcjozO2ZsZXgtYmFzaXM6MTAwJTttYXgtd2lkdGg6bm9uZX0uaGVyb3twYWRkaW5nOjE2cHg7Z2FwOjE2cHh9Lmhlcm8tYXJ0e3dpZHRoOjEwNXB4fS5oZXJvIHB7ZGlzcGxheTpub25lfS5oZXJvIGgxe2ZvbnQtc2l6ZToyMnB4fS5ncmlke2dyaWQtdGVtcGxhdGUtY29sdW1uczpyZXBlYXQoYXV0by1maWxsLG1pbm1heCgxMDVweCwxZnIpKX19CkBtZWRpYShwcmVmZXJzLXJlZHVjZWQtbW90aW9uOnJlZHVjZSl7Knt0cmFuc2l0aW9uOm5vbmUhaW1wb3J0YW50fX0KPC9zdHlsZT4KPC9oZWFkPgo8Ym9keT4KCjwhLS0gQVBQIC0tPgo8ZGl2IGlkPSJhcHAiPgogIDxoZWFkZXIgY2xhc3M9InRvcCI+CiAgICA8ZGl2IGNsYXNzPSJsb2dvIj48aT48L2k+Tm9jdGlzIE1hbmdhPC9kaXY+CiAgICA8ZGl2IGNsYXNzPSJzZWFyY2giPjxpbnB1dCBpZD0icSIgdHlwZT0ic2VhcmNoIiBwbGFjZWhvbGRlcj0iU2VhcmNoIG1hbmdh4oCmIiBhdXRvY29tcGxldGU9Im9mZiIgc3BlbGxjaGVjaz0iZmFsc2UiPjwvZGl2PgogICAgPGRpdiBjbGFzcz0idG9wLWJ0bnMiPgogICAgICA8YnV0dG9uIGNsYXNzPSJidG4iIGlkPSJidG5TYXZlZCI+U2F2ZWQ8L2J1dHRvbj4KICAgICAgPGJ1dHRvbiBjbGFzcz0iYnRuIGdvbGQiIGlkPSJidG5SZWxvYWQiPlJlZnJlc2g8L2J1dHRvbj4KICAgIDwvZGl2PgogIDwvaGVhZGVyPgoKICA8bWFpbj4KICAgIDxzZWN0aW9uIGNsYXNzPSJoZXJvIiBpZD0iaGVybyI+CiAgICAgIDxkaXYgY2xhc3M9Imhlcm8tYXJ0IiBpZD0iaGVyb0FydCI+PC9kaXY+CiAgICAgIDxkaXY+CiAgICAgICAgPGgxIGlkPSJoZXJvVGl0bGUiPkxvYWRpbmcgY2F0YWxvZ+KApjwvaDE+CiAgICAgICAgPHAgaWQ9Imhlcm9EZXNjIj5Db25uZWN0aW5nIHRvIG1hbmdhIEFQSSBhbmQgcHVibGljIGNhdGFsb2dzLjwvcD4KICAgICAgICA8ZGl2IGNsYXNzPSJoZXJvLWFjdGlvbnMiPgogICAgICAgICAgPGJ1dHRvbiBjbGFzcz0iYnRuIGdvbGQiIGlkPSJoZXJvT3BlbiI+T3BlbjwvYnV0dG9uPgogICAgICAgICAgPGJ1dHRvbiBjbGFzcz0iYnRuIiBpZD0iaGVyb1NhdmUiPlNhdmU8L2J1dHRvbj4KICAgICAgICA8L2Rpdj4KICAgICAgPC9kaXY+CiAgICA8L3NlY3Rpb24+CgogICAgPGRpdiBjbGFzcz0iY2hpcHMiIGlkPSJjaGlwcyI+PC9kaXY+CgogICAgPGRpdiBjbGFzcz0ic2VjLWgiPgogICAgICA8aDIgaWQ9ImdyaWRUaXRsZSI+VHJlbmRpbmc8L2gyPgogICAgICA8c3BhbiBpZD0iZ3JpZE1ldGEiPuKAlDwvc3Bhbj4KICAgIDwvZGl2PgogICAgPGRpdiBjbGFzcz0iZ3JpZCIgaWQ9ImdyaWQiPjwvZGl2PgogICAgPGRpdiBjbGFzcz0ibW9yZS13cmFwIj48YnV0dG9uIGNsYXNzPSJidG4iIGlkPSJidG5Nb3JlIj5Mb2FkIG1vcmU8L2J1dHRvbj48L2Rpdj4KICA8L21haW4+CjwvZGl2PgoKPGRpdiBjbGFzcz0iY3VydGFpbiIgaWQ9ImN1cnRhaW4iPjwvZGl2Pgo8YXNpZGUgY2xhc3M9ImRyYXdlciIgaWQ9ImRyYXdlciI+CiAgPGRpdiBjbGFzcz0iZHJhd2VyLWhlYWQiPgogICAgPGltZyBpZD0iZENvdmVyIiBhbHQ9IiI+CiAgICA8ZGl2IHN0eWxlPSJmbGV4OjE7bWluLXdpZHRoOjAiPgogICAgICA8aDMgaWQ9ImRUaXRsZSI+4oCUPC9oMz4KICAgICAgPHAgaWQ9ImRNZXRhIj7igJQ8L3A+CiAgICAgIDxkaXYgc3R5bGU9ImRpc3BsYXk6ZmxleDtnYXA6OHB4O2ZsZXgtd3JhcDp3cmFwIj4KICAgICAgICA8YnV0dG9uIGNsYXNzPSJidG4gZ29sZCIgaWQ9ImRTYXZlIj5TYXZlPC9idXR0b24+CiAgICAgICAgPGJ1dHRvbiBjbGFzcz0iYnRuIiBpZD0iZENsb3NlIj5DbG9zZTwvYnV0dG9uPgogICAgICA8L2Rpdj4KICAgIDwvZGl2PgogIDwvZGl2PgogIDxkaXYgY2xhc3M9ImRyYXdlci1ib2R5Ij4KICAgIDxkaXYgY2xhc3M9InNlYy1oIiBzdHlsZT0ibWFyZ2luLXRvcDowIj48aDIgc3R5bGU9ImZvbnQtc2l6ZToxNHB4Ij5DaGFwdGVyczwvaDI+PC9kaXY+CiAgICA8ZGl2IGlkPSJkQ2hhcHRlcnMiIGNsYXNzPSJtdXRlZC1ib3giPlNlbGVjdCBhIHRpdGxl4oCmPC9kaXY+CiAgPC9kaXY+CjwvYXNpZGU+Cgo8ZGl2IGNsYXNzPSJyZWFkZXIiIGlkPSJyZWFkZXIiPgogIDxkaXYgY2xhc3M9InJlYWRlci1iYXIiPgogICAgPGJ1dHRvbiBjbGFzcz0iYnRuIiBpZD0ickNsb3NlIj5DbG9zZTwvYnV0dG9uPgogICAgPGRpdiBjbGFzcz0icnQiIGlkPSJyVGl0bGUiPlJlYWRlcjwvZGl2PgogICAgPHNwYW4gaWQ9InJQYWdlIiBzdHlsZT0iZm9udC1zaXplOjEycHg7Y29sb3I6Izg4OCI+4oCUPC9zcGFuPgogIDwvZGl2PgogIDxkaXYgY2xhc3M9InJlYWRlci1zdGFnZSIgaWQ9InJTdGFnZSI+PC9kaXY+CiAgPGRpdiBjbGFzcz0icmVhZGVyLW5hdiI+CiAgICA8YnV0dG9uIGlkPSJyUHJldiI+4oaQIFByZXY8L2J1dHRvbj4KICAgIDxidXR0b24gaWQ9InJOZXh0Ij5OZXh0IOKGkjwvYnV0dG9uPgogIDwvZGl2Pgo8L2Rpdj4KCjxkaXYgY2xhc3M9InRvYXN0IiBpZD0idG9hc3QiPjwvZGl2PgoKPHNjcmlwdD4KY29uc3QgQVBJX0JBU0UgPSAiaHR0cHM6Ly9sZW1hbmdhYXBpLndvcmtlcmxvLndvcmtlcnMuZGV2IjsKY29uc3QgR0VOUkVTID0gWyJBY3Rpb24iLCJBZHZlbnR1cmUiLCJDb21lZHkiLCJEcmFtYSIsIkZhbnRhc3kiLCJIb3Jyb3IiLCJNeXN0ZXJ5IiwiUm9tYW5jZSIsIlNjaS1GaSIsIlNsaWNlIG9mIExpZmUiLCJTcG9ydHMiLCJTdXBlcm5hdHVyYWwiXTsKCmNvbnN0ICQgPSBzID0+IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3Iocyk7CmNvbnN0IGVzYyA9IHMgPT4gU3RyaW5nKHMgPz8gIiIpLnJlcGxhY2UoL1smPD4iJ10vZywgYyA9PiAoeyImIjoiJmFtcDsiLCI8IjoiJmx0OyIsIj4iOiImZ3Q7IiwiXCIiOiImcXVvdDsiLCInIjoiJiMzOTsifVtjXSkpOwpjb25zdCB0b2FzdCA9IG0gPT4gewogIGNvbnN0IHQgPSAkKCIjdG9hc3QiKTsgdC50ZXh0Q29udGVudCA9IG07IHQuY2xhc3NMaXN0LmFkZCgic2hvdyIpOwogIGNsZWFyVGltZW91dCh0b2FzdC5fdCk7IHRvYXN0Ll90ID0gc2V0VGltZW91dCgoKSA9PiB0LmNsYXNzTGlzdC5yZW1vdmUoInNob3ciKSwgMTgwMCk7Cn07CmNvbnN0IHN0b3JlID0gewogIGdldChrLCBkKSB7IHRyeSB7IHJldHVybiBKU09OLnBhcnNlKGxvY2FsU3RvcmFnZS5nZXRJdGVtKCJub2N0aXMtIiArIGspID8/IGxvY2FsU3RvcmFnZS5nZXRJdGVtKCJmaWdtLSIgKyBrKSkgPz8gZDsgfSBjYXRjaCB7IHJldHVybiBkOyB9IH0sCiAgc2V0KGssIHYpIHsgdHJ5IHsgbG9jYWxTdG9yYWdlLnNldEl0ZW0oIm5vY3Rpcy0iICsgaywgSlNPTi5zdHJpbmdpZnkodikpOyB9IGNhdGNoIHt9IH0KfTsKCi8qIC0tLS0tLS0tLS0gQVBQIC0tLS0tLS0tLS0gKi8KbGV0IHBhZ2UgPSAwLCBnZW5yZSA9ICIiLCBxdWVyeSA9ICIiOwpsZXQgbGlzdCA9IFtdLCBhY3RpdmUgPSBudWxsLCBjaGFwdGVycyA9IFtdLCBjaEluZGV4ID0gLTE7Cgpjb25zdCBHRU5SRV9CT1ggPSAkKCIjY2hpcHMiKTsKZnVuY3Rpb24gYnVpbGRDaGlwcygpIHsKICBHRU5SRV9CT1guaW5uZXJIVE1MID0gIiI7CiAgY29uc3QgYWxsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgiYnV0dG9uIik7CiAgYWxsLnRleHRDb250ZW50ID0gIkFsbCI7IGFsbC5jbGFzc05hbWUgPSAib24iOwogIGFsbC5vbmNsaWNrID0gKCkgPT4gcGlja0dlbnJlKCIiKTsKICBHRU5SRV9CT1guYXBwZW5kKGFsbCk7CiAgR0VOUkVTLmZvckVhY2goZyA9PiB7CiAgICBjb25zdCBiID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgiYnV0dG9uIik7CiAgICBiLnRleHRDb250ZW50ID0gZzsKICAgIGIub25jbGljayA9ICgpID0+IHBpY2tHZW5yZShnKTsKICAgIEdFTlJFX0JPWC5hcHBlbmQoYik7CiAgfSk7Cn0KZnVuY3Rpb24gcGlja0dlbnJlKGcpIHsKICBnZW5yZSA9IGc7IHF1ZXJ5ID0gIiI7IHBhZ2UgPSAwOyBsaXN0ID0gW107CiAgJCgiI3EiKS52YWx1ZSA9ICIiOwogIFsuLi5HRU5SRV9CT1guY2hpbGRyZW5dLmZvckVhY2goYiA9PiBiLmNsYXNzTGlzdC50b2dnbGUoIm9uIiwgKGcgPT09ICIiICYmIGIudGV4dENvbnRlbnQgPT09ICJBbGwiKSB8fCBiLnRleHRDb250ZW50ID09PSBnKSk7CiAgJCgiI2dyaWRUaXRsZSIpLnRleHRDb250ZW50ID0gZyB8fCAiVHJlbmRpbmciOwogIGxvYWRHcmlkKGZhbHNlKTsKfQoKZnVuY3Rpb24gZnJvbUtpdHN1KGl0ZW0pIHsKICBjb25zdCBhID0gaXRlbS5hdHRyaWJ1dGVzIHx8IHt9OwogIC8vIEtlZXAgdGhlIGludGVncmF0ZWQgY2F0YWxvZyBzdWl0YWJsZSBmb3IgYSBnZW5lcmFsLWF1ZGllbmNlIE9TIHByb2ZpbGUuCiAgaWYgKC9eKFJ8UjE4fFIxOFwrfFJ4KSQvaS50ZXN0KFN0cmluZyhhLmFnZVJhdGluZyB8fCAiIikpKSByZXR1cm4gbnVsbDsKICByZXR1cm4gewogICAgaWQ6ICJraXRzdS0iICsgaXRlbS5pZCwKICAgIHRpdGxlOiBhLmNhbm9uaWNhbFRpdGxlIHx8IGEudGl0bGVzPy5lbiB8fCBhLnRpdGxlcz8uZW5fanAgfHwgIlVudGl0bGVkIiwKICAgIHN5bm9wc2lzOiBhLnN5bm9wc2lzIHx8ICIiLAogICAgY292ZXI6IGEucG9zdGVySW1hZ2U/LmxhcmdlIHx8IGEucG9zdGVySW1hZ2U/Lm1lZGl1bSB8fCAiIiwKICAgIHJhdGluZzogYS5hdmVyYWdlUmF0aW5nID8gKHBhcnNlRmxvYXQoYS5hdmVyYWdlUmF0aW5nKSAvIDIwKS50b0ZpeGVkKDIpIDogIuKAlCIsCiAgICBzdGF0dXM6IGEuc3RhdHVzIHx8ICIiLAogICAgY2hhcHRlcjogYS5jaGFwdGVyQ291bnQgPyAiQ2guICIgKyBhLmNoYXB0ZXJDb3VudCA6ICIiLAogICAgYXV0aG9yOiBhLnNlcmlhbGl6YXRpb24gfHwgIlVua25vd24iCiAgfTsKfQpmdW5jdGlvbiBmcm9tSmlrYW4oaXRlbSkgewogIGlmICgvXihSXCt8UngpL2kudGVzdChTdHJpbmcoaXRlbS5yYXRpbmcgfHwgIiIpKSkgcmV0dXJuIG51bGw7CiAgY29uc3QgZ2VucmVOYW1lcyA9IChpdGVtLmdlbnJlcyB8fCBbXSkubWFwKGcgPT4gZy5uYW1lIHx8ICIiKTsKICBpZiAoZ2VucmVOYW1lcy5zb21lKGcgPT4gL2hlbnRhaXxlcm90aWNhL2kudGVzdChnKSkpIHJldHVybiBudWxsOwogIHJldHVybiB7CiAgICBpZDogIm1hbC0iICsgaXRlbS5tYWxfaWQsCiAgICB0aXRsZTogaXRlbS50aXRsZSB8fCBpdGVtLnRpdGxlX2VuZ2xpc2ggfHwgIlVudGl0bGVkIiwKICAgIHN5bm9wc2lzOiBpdGVtLnN5bm9wc2lzIHx8ICIiLAogICAgY292ZXI6IGl0ZW0uaW1hZ2VzPy5qcGc/LmxhcmdlX2ltYWdlX3VybCB8fCBpdGVtLmltYWdlcz8uanBnPy5pbWFnZV91cmwgfHwgIiIsCiAgICByYXRpbmc6IGl0ZW0uc2NvcmUgIT0gbnVsbCA/IFN0cmluZyhpdGVtLnNjb3JlKSA6ICLigJQiLAogICAgc3RhdHVzOiBpdGVtLnN0YXR1cyB8fCAiIiwKICAgIGNoYXB0ZXI6IGl0ZW0uY2hhcHRlcnMgPyAiQ2guICIgKyBpdGVtLmNoYXB0ZXJzIDogIiIsCiAgICBhdXRob3I6IGl0ZW0uYXV0aG9ycz8uWzBdPy5uYW1lIHx8ICJVbmtub3duIgogIH07Cn0KCmFzeW5jIGZ1bmN0aW9uIGZldGNoQ2F0YWxvZyh7IHF1ZXJ5ID0gIiIsIGdlbnJlID0gIiIsIHBhZ2UgPSAwIH0pIHsKICBjb25zdCBvZmZzZXQgPSBwYWdlICogMTg7CiAgdHJ5IHsKICAgIGxldCB1cmwgPSBgaHR0cHM6Ly9raXRzdS5pby9hcGkvZWRnZS9tYW5nYT9wYWdlW2xpbWl0XT0xOCZwYWdlW29mZnNldF09JHtvZmZzZXR9JnNvcnQ9LXVzZXJDb3VudGA7CiAgICBpZiAocXVlcnkpIHVybCA9IGBodHRwczovL2tpdHN1LmlvL2FwaS9lZGdlL21hbmdhP2ZpbHRlclt0ZXh0XT0ke2VuY29kZVVSSUNvbXBvbmVudChxdWVyeSl9JnBhZ2VbbGltaXRdPTE4JnBhZ2Vbb2Zmc2V0XT0ke29mZnNldH1gOwogICAgZWxzZSBpZiAoZ2VucmUpIHVybCA9IGBodHRwczovL2tpdHN1LmlvL2FwaS9lZGdlL21hbmdhP2ZpbHRlcltjYXRlZ29yaWVzXT0ke2VuY29kZVVSSUNvbXBvbmVudChnZW5yZS50b0xvd2VyQ2FzZSgpKX0mcGFnZVtsaW1pdF09MTgmcGFnZVtvZmZzZXRdPSR7b2Zmc2V0fSZzb3J0PS11c2VyQ291bnRgOwogICAgY29uc3QgcmVzID0gYXdhaXQgZmV0Y2godXJsLCB7IGhlYWRlcnM6IHsgQWNjZXB0OiAiYXBwbGljYXRpb24vdm5kLmFwaStqc29uIiB9IH0pOwogICAgaWYgKCFyZXMub2spIHRocm93IG5ldyBFcnJvcigia2l0c3UgIiArIHJlcy5zdGF0dXMpOwogICAgY29uc3QgZGF0YSA9IGF3YWl0IHJlcy5qc29uKCk7CiAgICByZXR1cm4gKGRhdGEuZGF0YSB8fCBbXSkubWFwKGZyb21LaXRzdSkuZmlsdGVyKEJvb2xlYW4pOwogIH0gY2F0Y2ggewogICAgY29uc3QgalVybCA9IHF1ZXJ5CiAgICAgID8gYGh0dHBzOi8vYXBpLmppa2FuLm1vZS92NC9tYW5nYT9xPSR7ZW5jb2RlVVJJQ29tcG9uZW50KHF1ZXJ5KX0mbGltaXQ9MTgmcGFnZT0ke3BhZ2UgKyAxfWAKICAgICAgOiBgaHR0cHM6Ly9hcGkuamlrYW4ubW9lL3Y0L3RvcC9tYW5nYT9saW1pdD0xOCZwYWdlPSR7cGFnZSArIDF9YDsKICAgIGNvbnN0IHJlcyA9IGF3YWl0IGZldGNoKGpVcmwpOwogICAgaWYgKCFyZXMub2spIHRocm93IG5ldyBFcnJvcigiamlrYW4gIiArIHJlcy5zdGF0dXMpOwogICAgY29uc3QgZGF0YSA9IGF3YWl0IHJlcy5qc29uKCk7CiAgICByZXR1cm4gKGRhdGEuZGF0YSB8fCBbXSkubWFwKGZyb21KaWthbikuZmlsdGVyKEJvb2xlYW4pOwogIH0KfQoKZnVuY3Rpb24gcmVuZGVyQ2FyZHMoaXRlbXMsIGFwcGVuZCkgewogIGNvbnN0IGdyaWQgPSAkKCIjZ3JpZCIpOwogIGlmICghYXBwZW5kKSBncmlkLmlubmVySFRNTCA9ICIiOwogIGlmICghaXRlbXMubGVuZ3RoICYmICFhcHBlbmQpIHsKICAgIGdyaWQuaW5uZXJIVE1MID0gYDxkaXYgY2xhc3M9Im11dGVkLWJveCIgc3R5bGU9ImdyaWQtY29sdW1uOjEvLTEiPiR7JCgiI2dyaWRUaXRsZSIpLnRleHRDb250ZW50ID09PSAiU2F2ZWQiID8gIk5vdGhpbmcgc2F2ZWQgeWV0LiBDaG9vc2UgU2F2ZSBvbiBhbnkgdGl0bGUgdG8ga2VlcCBpdCBoZXJlLiIgOiAiTm8gcmVzdWx0cy4gVHJ5IGFub3RoZXIgdGl0bGUgb3IgZ2VucmUuIn08L2Rpdj5gOwogICAgcmV0dXJuOwogIH0KICBpdGVtcy5mb3JFYWNoKChtLCBpKSA9PiB7CiAgICBjb25zdCBlbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoImFydGljbGUiKTsKICAgIGVsLmNsYXNzTmFtZSA9ICJjYXJkIjsKICAgIGVsLnN0eWxlLmFuaW1hdGlvbkRlbGF5ID0gKE1hdGgubWluKGksIDEyKSAqIDAuMDQpICsgInMiOwogICAgZWwuaW5uZXJIVE1MID0gYAogICAgICA8ZGl2IGNsYXNzPSJjb3ZlciIgc3R5bGU9ImJhY2tncm91bmQtaW1hZ2U6dXJsKCckeyhtLmNvdmVyIHx8ICIiKS5yZXBsYWNlKC8nL2csICIlMjciKX0nKSI+CiAgICAgICAgPHNwYW4gY2xhc3M9InRhZyI+JHttLnJhdGluZyAhPT0gIuKAlCIgPyAi4piFICIgKyBtLnJhdGluZyA6IChtLnN0YXR1cyB8fCAibWFuZ2EiKX08L3NwYW4+CiAgICAgIDwvZGl2PgogICAgICA8ZGl2IGNsYXNzPSJtZXRhIj4KICAgICAgICA8c3Ryb25nPiR7ZXNjKG0udGl0bGUpfTwvc3Ryb25nPgogICAgICAgIDxzbWFsbD4ke2VzYyhtLmNoYXB0ZXIgfHwgbS5hdXRob3IgfHwgIiIpfTwvc21hbGw+CiAgICAgIDwvZGl2PmA7CiAgICBlbC5vbmNsaWNrID0gKCkgPT4gb3BlbkRyYXdlcihtKTsKICAgIGVsLnRhYkluZGV4ID0gMDsKICAgIGVsLm9ua2V5ZG93biA9IGUgPT4geyBpZiAoZS5rZXkgPT09ICJFbnRlciIpIG9wZW5EcmF3ZXIobSk7IH07CiAgICBncmlkLmFwcGVuZChlbCk7CiAgfSk7Cn0KCmZ1bmN0aW9uIHNldEhlcm8obSkgewogIGFjdGl2ZSA9IG07CiAgJCgiI2hlcm8iKS5zdHlsZS5zZXRQcm9wZXJ0eSgiLS1hcnQiLCBtLmNvdmVyID8gYHVybCgiJHttLmNvdmVyfSIpYCA6ICJub25lIik7CiAgJCgiI2hlcm9BcnQiKS5zdHlsZS5iYWNrZ3JvdW5kSW1hZ2UgPSBtLmNvdmVyID8gYHVybCgiJHttLmNvdmVyfSIpYCA6ICIiOwogICQoIiNoZXJvVGl0bGUiKS50ZXh0Q29udGVudCA9IG0udGl0bGU7CiAgJCgiI2hlcm9EZXNjIikudGV4dENvbnRlbnQgPSAobS5zeW5vcHNpcyB8fCAiTm8gc3lub3BzaXMgYXZhaWxhYmxlLiIpLnNsaWNlKDAsIDI0MCk7CiAgJCgiI2hlcm9PcGVuIikub25jbGljayA9ICgpID0+IG9wZW5EcmF3ZXIobSk7CiAgJCgiI2hlcm9TYXZlIikub25jbGljayA9ICgpID0+IHRvZ2dsZVNhdmUobSk7Cn0KCmxldCBsb2FkSWQgPSAwOwphc3luYyBmdW5jdGlvbiBsb2FkR3JpZChhcHBlbmQpIHsKICBjb25zdCBpZCA9ICsrbG9hZElkOwogICQoIiNidG5Nb3JlIikuaGlkZGVuID0gZmFsc2U7CiAgJCgiI2dyaWRNZXRhIikudGV4dENvbnRlbnQgPSAiTG9hZGluZ+KApiI7CiAgdHJ5IHsKICAgIGNvbnN0IGJhdGNoID0gYXdhaXQgZmV0Y2hDYXRhbG9nKHsgcXVlcnksIGdlbnJlLCBwYWdlIH0pOwogICAgaWYgKGlkICE9PSBsb2FkSWQpIHJldHVybjsKICAgIGlmIChhcHBlbmQpIGxpc3QgPSBsaXN0LmNvbmNhdChiYXRjaCk7IGVsc2UgbGlzdCA9IGJhdGNoOwogICAgcmVuZGVyQ2FyZHMoYmF0Y2gsIGFwcGVuZCk7CiAgICBpZiAoIWFwcGVuZCAmJiBsaXN0WzBdKSBzZXRIZXJvKGxpc3RbMF0pOwogICAgJCgiI2dyaWRNZXRhIikudGV4dENvbnRlbnQgPSBsaXN0Lmxlbmd0aCArICIgdGl0bGVzIjsKICB9IGNhdGNoIChlKSB7CiAgICAkKCIjZ3JpZE1ldGEiKS50ZXh0Q29udGVudCA9ICJFcnJvciI7CiAgICB0b2FzdCgiQ2F0YWxvZyBmYWlsZWQ6ICIgKyBlLm1lc3NhZ2UpOwogIH0KfQoKLyogc2F2ZXMgKi8KZnVuY3Rpb24gc2F2ZXMoKSB7IHJldHVybiBzdG9yZS5nZXQoInNhdmVzIiwgW10pOyB9CmZ1bmN0aW9uIGlzU2F2ZWQoaWQpIHsgcmV0dXJuIHNhdmVzKCkuc29tZSh4ID0+IHguaWQgPT09IGlkKTsgfQpmdW5jdGlvbiB0b2dnbGVTYXZlKG0pIHsKICBsZXQgcyA9IHNhdmVzKCk7CiAgaWYgKGlzU2F2ZWQobS5pZCkpIHMgPSBzLmZpbHRlcih4ID0+IHguaWQgIT09IG0uaWQpOwogIGVsc2Ugcy51bnNoaWZ0KHsgaWQ6IG0uaWQsIHRpdGxlOiBtLnRpdGxlLCBjb3ZlcjogbS5jb3ZlciwgYXV0aG9yOiBtLmF1dGhvciwgcmF0aW5nOiBtLnJhdGluZywgc3lub3BzaXM6IG0uc3lub3BzaXMsIGNoYXB0ZXI6IG0uY2hhcHRlciwgc3RhdHVzOiBtLnN0YXR1cyB9KTsKICBzdG9yZS5zZXQoInNhdmVzIiwgcy5zbGljZSgwLCAyMDApKTsKICB0b2FzdChpc1NhdmVkKG0uaWQpID8gIlNhdmVkIiA6ICJSZW1vdmVkIik7CiAgJCgiI2RTYXZlIikudGV4dENvbnRlbnQgPSBpc1NhdmVkKG0uaWQpID8gIlNhdmVkIOKckyIgOiAiU2F2ZSI7Cn0KCi8qIGRyYXdlciArIGNoYXB0ZXJzIHZpYSBMZW1hbmdhIEFQSSAqLwpmdW5jdGlvbiBvcGVuRHJhd2VyKG0pIHsKICBhY3RpdmUgPSBtOwogICQoIiNkQ292ZXIiKS5zcmMgPSBtLmNvdmVyIHx8ICIiOwogICQoIiNkVGl0bGUiKS50ZXh0Q29udGVudCA9IG0udGl0bGU7CiAgJCgiI2RNZXRhIikudGV4dENvbnRlbnQgPSBgJHttLmF1dGhvciB8fCAiVW5rbm93biJ9IMK3IOKYhSAke20ucmF0aW5nfSDCtyAke20uc3RhdHVzIHx8ICIifWA7CiAgJCgiI2RTYXZlIikudGV4dENvbnRlbnQgPSBpc1NhdmVkKG0uaWQpID8gIlNhdmVkIOKckyIgOiAiU2F2ZSI7CiAgJCgiI2RTYXZlIikub25jbGljayA9ICgpID0+IHRvZ2dsZVNhdmUobSk7CiAgJCgiI2RDaGFwdGVycyIpLmlubmVySFRNTCA9IGA8ZGl2IGNsYXNzPSJtdXRlZC1ib3giPkxvb2tpbmcgdXAgY2hhcHRlcnPigKY8L2Rpdj5gOwogICQoIiNkcmF3ZXIiKS5jbGFzc0xpc3QuYWRkKCJvcGVuIik7CiAgJCgiI2N1cnRhaW4iKS5jbGFzc0xpc3QuYWRkKCJvcGVuIik7CiAgbG9hZENoYXB0ZXJzKG0pOwp9CmZ1bmN0aW9uIGNsb3NlRHJhd2VyKCkgewogICQoIiNkcmF3ZXIiKS5jbGFzc0xpc3QucmVtb3ZlKCJvcGVuIik7CiAgJCgiI2N1cnRhaW4iKS5jbGFzc0xpc3QucmVtb3ZlKCJvcGVuIik7Cn0KJCgiI2RDbG9zZSIpLm9uY2xpY2sgPSBjbG9zZURyYXdlcjsKJCgiI2N1cnRhaW4iKS5vbmNsaWNrID0gY2xvc2VEcmF3ZXI7Cgphc3luYyBmdW5jdGlvbiBsb2FkQ2hhcHRlcnMobSkgewogIGNoYXB0ZXJzID0gW107IGNoSW5kZXggPSAtMTsKICB0cnkgewogICAgY29uc3QgY2xlYW4gPSBtLnRpdGxlLnJlcGxhY2UoL1s6IT9dL2csICIiKS50cmltKCk7CiAgICBjb25zdCBzZWFyY2hSZXMgPSBhd2FpdCBmZXRjaChgJHtBUElfQkFTRX0vYXBpL3NlYXJjaD9xPSR7ZW5jb2RlVVJJQ29tcG9uZW50KGNsZWFuKX1gKTsKICAgIGlmICghc2VhcmNoUmVzLm9rKSB0aHJvdyBuZXcgRXJyb3IoInNlYXJjaCAiICsgc2VhcmNoUmVzLnN0YXR1cyk7CiAgICBjb25zdCBzZWFyY2hEYXRhID0gYXdhaXQgc2VhcmNoUmVzLmpzb24oKTsKICAgIGNvbnN0IHJlc3VsdHMgPSBzZWFyY2hEYXRhLnJlc3VsdHMgfHwgW107CiAgICBpZiAoIXJlc3VsdHMubGVuZ3RoKSB7CiAgICAgICQoIiNkQ2hhcHRlcnMiKS5pbm5lckhUTUwgPSBgPGRpdiBjbGFzcz0ibXV0ZWQtYm94Ij5ObyBjaGFwdGVyIHNvdXJjZSBmb3VuZC48YnI+Q2F0YWxvZyBtZXRhZGF0YSBvbmx5LjwvZGl2PmA7CiAgICAgIHJldHVybjsKICAgIH0KICAgIGNvbnN0IHEgPSBjbGVhbi50b0xvd2VyQ2FzZSgpOwogICAgbGV0IGJlc3QgPSByZXN1bHRzLmZpbmQociA9PiAoci50aXRsZSB8fCAiIikudG9Mb3dlckNhc2UoKSA9PT0gcSkKICAgICAgfHwgcmVzdWx0cy5maW5kKHIgPT4gewogICAgICAgICAgY29uc3QgdCA9IChyLnRpdGxlIHx8ICIiKS50b0xvd2VyQ2FzZSgpOwogICAgICAgICAgcmV0dXJuIHQuc3RhcnRzV2l0aChxKSAmJiAhL2NvbG9yZWR8c3BlY2lhbHxub3ZlbHxwYXJ0eS9pLnRlc3QodCk7CiAgICAgICAgfSkKICAgICAgfHwgcmVzdWx0c1swXTsKICAgIGNvbnN0IGluZm9SZXMgPSBhd2FpdCBmZXRjaChgJHtBUElfQkFTRX0vYXBpL21hbmdhLyR7YmVzdC5pZH0vJHtiZXN0LnNsdWcgfHwgIiJ9YCk7CiAgICBpZiAoIWluZm9SZXMub2spIHRocm93IG5ldyBFcnJvcigiaW5mbyAiICsgaW5mb1Jlcy5zdGF0dXMpOwogICAgY29uc3QgaW5mbyA9IGF3YWl0IGluZm9SZXMuanNvbigpOwogICAgY29uc3QgY2ggPSBbLi4uKGluZm8uY2hhcHRlcnMgfHwgW10pXTsKICAgIGNoLnNvcnQoKGEsIGIpID0+IHsKICAgICAgY29uc3QgbmEgPSBwYXJzZUZsb2F0KGEuY2hhcHRlck51bWJlcikgfHwgcGFyc2VGbG9hdChTdHJpbmcoYS50aXRsZSkucmVwbGFjZSgvW15cZC5dL2csICIiKSkgfHwgMDsKICAgICAgY29uc3QgbmIgPSBwYXJzZUZsb2F0KGIuY2hhcHRlck51bWJlcikgfHwgcGFyc2VGbG9hdChTdHJpbmcoYi50aXRsZSkucmVwbGFjZSgvW15cZC5dL2csICIiKSkgfHwgMDsKICAgICAgcmV0dXJuIG5hIC0gbmI7CiAgICB9KTsKICAgIGNoYXB0ZXJzID0gY2g7CiAgICBpZiAoIWNoLmxlbmd0aCkgewogICAgICAkKCIjZENoYXB0ZXJzIikuaW5uZXJIVE1MID0gYDxkaXYgY2xhc3M9Im11dGVkLWJveCI+Tm8gY2hhcHRlcnMgbGlzdGVkLjwvZGl2PmA7CiAgICAgIHJldHVybjsKICAgIH0KICAgIGNvbnN0IGJveCA9ICQoIiNkQ2hhcHRlcnMiKTsKICAgIGJveC5pbm5lckhUTUwgPSAiIjsKICAgIGNoLmZvckVhY2goKGMsIGkpID0+IHsKICAgICAgY29uc3Qgcm93ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgiZGl2Iik7CiAgICAgIHJvdy5jbGFzc05hbWUgPSAiY2giOwogICAgICByb3cuaW5uZXJIVE1MID0gYDxzcGFuPiR7ZXNjKGMudGl0bGUgfHwgKCJDaGFwdGVyICIgKyAoYy5jaGFwdGVyTnVtYmVyIHx8IGkgKyAxKSkpfTwvc3Bhbj48c3Bhbj5SZWFkPC9zcGFuPmA7CiAgICAgIHJvdy5vbmNsaWNrID0gKCkgPT4gb3BlblJlYWRlcihtLCBpKTsKICAgICAgYm94LmFwcGVuZChyb3cpOwogICAgfSk7CiAgfSBjYXRjaCAoZSkgewogICAgJCgiI2RDaGFwdGVycyIpLmlubmVySFRNTCA9IGA8ZGl2IGNsYXNzPSJtdXRlZC1ib3giPkNoYXB0ZXIgQVBJIHVuYXZhaWxhYmxlLjxicj4ke2VzYyhlLm1lc3NhZ2UpfTwvZGl2PmA7CiAgfQp9Cgphc3luYyBmdW5jdGlvbiBvcGVuUmVhZGVyKG1hbmdhLCBpZHgpIHsKICBjaEluZGV4ID0gaWR4OwogIGNvbnN0IGNoID0gY2hhcHRlcnNbaWR4XTsKICBpZiAoIWNoKSByZXR1cm47CiAgY2xvc2VEcmF3ZXIoKTsKICAkKCIjcmVhZGVyIikuY2xhc3NMaXN0LmFkZCgib3BlbiIpOwogICQoIiNyVGl0bGUiKS50ZXh0Q29udGVudCA9IGAke21hbmdhLnRpdGxlfSDigJQgJHtjaC50aXRsZSB8fCAiQ2hhcHRlciJ9YDsKICAkKCIjclN0YWdlIikuaW5uZXJIVE1MID0gYDxkaXYgY2xhc3M9Im11dGVkLWJveCIgc3R5bGU9ImNvbG9yOiM2NjY7cGFkZGluZzo0OHB4Ij5Mb2FkaW5nIHBhZ2Vz4oCmPC9kaXY+YDsKICAkKCIjclBhZ2UiKS50ZXh0Q29udGVudCA9IGAke2lkeCArIDF9IC8gJHtjaGFwdGVycy5sZW5ndGh9YDsKICAkKCIjclByZXYiKS5kaXNhYmxlZCA9IGlkeCA8PSAwOwogICQoIiNyTmV4dCIpLmRpc2FibGVkID0gaWR4ID49IGNoYXB0ZXJzLmxlbmd0aCAtIDE7CgogIHRyeSB7CiAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChgJHtBUElfQkFTRX0vYXBpL2NoYXB0ZXIvJHtjaC5jaGFwdGVySWR9YCk7CiAgICBpZiAoIXJlcy5vaykgdGhyb3cgbmV3IEVycm9yKCJjaGFwdGVyICIgKyByZXMuc3RhdHVzKTsKICAgIGNvbnN0IGRhdGEgPSBhd2FpdCByZXMuanNvbigpOwogICAgY29uc3QgcGFnZXMgPSBkYXRhLnBhZ2VzIHx8IGRhdGEuaW1hZ2VzIHx8IFtdOwogICAgY29uc3Qgc3RhZ2UgPSAkKCIjclN0YWdlIik7CiAgICBzdGFnZS5pbm5lckhUTUwgPSAiIjsKICAgIGlmICghcGFnZXMubGVuZ3RoKSB7CiAgICAgIHN0YWdlLmlubmVySFRNTCA9IGA8ZGl2IGNsYXNzPSJtdXRlZC1ib3giIHN0eWxlPSJjb2xvcjojNjY2O3BhZGRpbmc6NDhweCI+Tm8gcGFnZXMgcmV0dXJuZWQuPC9kaXY+YDsKICAgICAgcmV0dXJuOwogICAgfQogICAgcGFnZXMuZm9yRWFjaCgocCwgaSkgPT4gewogICAgICBjb25zdCBpbWcgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCJpbWciKTsKICAgICAgaW1nLmxvYWRpbmcgPSBpIDwgMyA/ICJlYWdlciIgOiAibGF6eSI7CiAgICAgIGltZy5hbHQgPSAiUGFnZSAiICsgKGkgKyAxKTsKICAgICAgaW1nLnNyYyA9IHAucHJveHlVcmwgfHwgcC51cmwgfHwgKHAub3JpZ2luYWxVcmwgPyBgJHtBUElfQkFTRX0vYXBpL2ltYWdlP3VybD0ke2VuY29kZVVSSUNvbXBvbmVudChwLm9yaWdpbmFsVXJsKX1gIDogIiIpOwogICAgICBzdGFnZS5hcHBlbmQoaW1nKTsKICAgIH0pOwogICAgc3RhZ2Uuc2Nyb2xsVG9wID0gMDsKICB9IGNhdGNoIChlKSB7CiAgICAkKCIjclN0YWdlIikuaW5uZXJIVE1MID0gYDxkaXYgY2xhc3M9Im11dGVkLWJveCIgc3R5bGU9ImNvbG9yOiM2NjY7cGFkZGluZzo0OHB4Ij5GYWlsZWQ6ICR7ZXNjKGUubWVzc2FnZSl9PC9kaXY+YDsKICB9Cn0KJCgiI3JDbG9zZSIpLm9uY2xpY2sgPSAoKSA9PiAkKCIjcmVhZGVyIikuY2xhc3NMaXN0LnJlbW92ZSgib3BlbiIpOwokKCIjclByZXYiKS5vbmNsaWNrID0gKCkgPT4gYWN0aXZlICYmIGNoSW5kZXggPiAwICYmIG9wZW5SZWFkZXIoYWN0aXZlLCBjaEluZGV4IC0gMSk7CiQoIiNyTmV4dCIpLm9uY2xpY2sgPSAoKSA9PiBhY3RpdmUgJiYgY2hJbmRleCA8IGNoYXB0ZXJzLmxlbmd0aCAtIDEgJiYgb3BlblJlYWRlcihhY3RpdmUsIGNoSW5kZXggKyAxKTsKCmFkZEV2ZW50TGlzdGVuZXIoImtleWRvd24iLCBlID0+IHsKICBjb25zdCByZWFkaW5nID0gJCgiI3JlYWRlciIpLmNsYXNzTGlzdC5jb250YWlucygib3BlbiIpOwogIGlmIChlLmtleSA9PT0gIkVzY2FwZSIpIHJlYWRpbmcgPyAkKCIjckNsb3NlIikuY2xpY2soKSA6IGNsb3NlRHJhd2VyKCk7CiAgaWYgKHJlYWRpbmcgJiYgZS5rZXkgPT09ICJBcnJvd0xlZnQiKSAkKCIjclByZXYiKS5jbGljaygpOwogIGlmIChyZWFkaW5nICYmIGUua2V5ID09PSAiQXJyb3dSaWdodCIpICQoIiNyTmV4dCIpLmNsaWNrKCk7Cn0pOwoKLyogc2VhcmNoICovCmxldCBzZWFyY2hUaW1lcjsKJCgiI3EiKS5hZGRFdmVudExpc3RlbmVyKCJpbnB1dCIsIGUgPT4gewogIGNsZWFyVGltZW91dChzZWFyY2hUaW1lcik7CiAgc2VhcmNoVGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHsKICAgIHF1ZXJ5ID0gZS50YXJnZXQudmFsdWUudHJpbSgpOwogICAgZ2VucmUgPSAiIjsgcGFnZSA9IDA7IGxpc3QgPSBbXTsKICAgIFsuLi5HRU5SRV9CT1guY2hpbGRyZW5dLmZvckVhY2goYiA9PiBiLmNsYXNzTGlzdC50b2dnbGUoIm9uIiwgYi50ZXh0Q29udGVudCA9PT0gIkFsbCIpKTsKICAgICQoIiNncmlkVGl0bGUiKS50ZXh0Q29udGVudCA9IHF1ZXJ5ID8gYFNlYXJjaDogJHtxdWVyeX1gIDogIlRyZW5kaW5nIjsKICAgIGxvYWRHcmlkKGZhbHNlKTsKICB9LCA0MDApOwp9KTsKJCgiI2J0bk1vcmUiKS5vbmNsaWNrID0gKCkgPT4geyBwYWdlICs9IDE7IGxvYWRHcmlkKHRydWUpOyB9OwokKCIjYnRuUmVsb2FkIikub25jbGljayA9ICgpID0+IHsgcGFnZSA9IDA7IGxpc3QgPSBbXTsgbG9hZEdyaWQoZmFsc2UpOyB0b2FzdCgiUmVmcmVzaGVkIik7IH07CiQoIiNidG5TYXZlZCIpLm9uY2xpY2sgPSAoKSA9PiB7CiAgcXVlcnkgPSAiIjsgZ2VucmUgPSAiIjsgcGFnZSA9IDA7CiAgY29uc3QgcyA9IHNhdmVzKCk7CiAgbGlzdCA9IHM7CiAgbG9hZElkKys7CiAgJCgiI2J0bk1vcmUiKS5oaWRkZW4gPSB0cnVlOwogICQoIiNncmlkVGl0bGUiKS50ZXh0Q29udGVudCA9ICJTYXZlZCI7CiAgcmVuZGVyQ2FyZHMocywgZmFsc2UpOwogICQoIiNncmlkVGl0bGUiKS50ZXh0Q29udGVudCA9ICJTYXZlZCI7CiAgJCgiI2dyaWRNZXRhIikudGV4dENvbnRlbnQgPSBzLmxlbmd0aCArICIgdGl0bGVzIjsKICBpZiAoc1swXSkgc2V0SGVybyhzWzBdKTsKfTsKCmJ1aWxkQ2hpcHMoKTsKbG9hZEdyaWQoZmFsc2UpOwo8L3NjcmlwdD4KPC9ib2R5Pgo8L2h0bWw+Cg=='), c => c.charCodeAt(0)));
  app('manga', {
    name: 'Noctis Manga',
    single: true,
    words: 'manga comics reader chapters library',
    icon: 'manga',
    run() {
      const win = openWin({ app: 'manga', w: 1040, h: 720, minW: 360, minH: 300 });
      const frame = h('iframe.w-integrated-frame', {
        title: 'Noctis Manga',
        allow: 'fullscreen',
        referrerpolicy: 'no-referrer'
      });
      frame.style.cssText = 'display:block;width:100%;height:100%;border:0;background:#0d0f1f;';
      frame.srcdoc = MANGA_DOC;
      win.body.append(frame);
      return win;
    }
  });

  // ---------- Noctis Games ----------
  const mk = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props || {}); e.append(...kids); return e; };
  const box = win => { const d = mk('div'); d.style.cssText = 'padding:16px;display:flex;flex-direction:column;gap:10px;height:100%;overflow:auto;box-sizing:border-box'; win.body.append(d); return d; };

  app('wall-studio', { name: 'Wallpaper Studio', single: true, words: 'wallpaper gradient custom upload accent color customize', icon: 'wall-studio', run() {
    const win = openWin({ app: 'wall-studio', w: 460, h: 520, minW: 320, minH: 360 }), d = box(win);
    const color = v => mk('input', { type: 'color', value: v });
    const a = color('#1b1f5e'), b = color('#8a2be2'), c = color('#00c2a8'), acc = color(S.accent);
    const cv = mk('canvas', { width: 1280, height: 720 }); cv.style.cssText = 'width:100%;border-radius:12px';
    const paint = () => { const x = cv.getContext('2d'), g = x.createLinearGradient(0, 0, 1280, 720); [a, b, c].forEach((i, n) => g.addColorStop(n / 2, i.value)); x.fillStyle = g; x.fillRect(0, 0, 1280, 720); };
    [a, b, c].forEach(i => i.oninput = paint); paint();
    acc.oninput = () => set({ accent: acc.value });
    const file = mk('input', { type: 'file', accept: 'image/*' });
    file.onchange = () => { const f = file.files[0]; if (!f) return; const img = new Image(), u = URL.createObjectURL(f); img.onload = () => { const x = cv.getContext('2d'), k = Math.max(1280 / img.width, 720 / img.height); x.drawImage(img, (1280 - img.width * k) / 2, (720 - img.height * k) / 2, img.width * k, img.height * k); URL.revokeObjectURL(u); }; img.src = u; };
    d.append(cv, mk('label', {}, 'Gradient ', a, b, c), mk('label', {}, 'Your own pic ', file), mk('button', { textContent: 'Set as wallpaper', onclick: () => set({ wall: cv.toDataURL('image/jpeg', .85) }) }), mk('label', {}, 'Accent color ', acc));
    return win;
  } });

  // ---------- Focus Timer ----------
  app('focus-timer', { name: 'Focus Timer', single: true, words: 'timer stopwatch pomodoro study clock', icon: 'focus-timer', run() {
    const win = openWin({ app: 'focus-timer', w: 380, h: 500, minW: 300, minH: 420 });
    let total = 1500, left = 1500, end = 0, id = 0, rest = false;
    const num = h('b'), what = h('small'), dial = h('div.w-dial', {}, h('div', {}, num, what)), go = h('button.w-btn.pri', { onclick: () => id ? pause() : run() });
    const chips = h('div.w-row'), dots = h('p.w-fdots');
    const today = () => { const d = new Date().toDateString(); if (!S.focus || S.focus.d !== d) S.focus = { d, n: 0 }; return S.focus; };
    function show() { num.textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'); what.textContent = rest ? 'Break' : 'Focus'; dial.style.setProperty('--p', left / total * 360 + 'deg'); go.textContent = id ? 'Pause' : left === total ? 'Start' : left ? 'Resume' : 'Start'; win.setTitle(id ? num.textContent + ' ' + what.textContent : 'Focus Timer'); const n = today().n; dots.textContent = n ? n + (n === 1 ? ' session' : ' sessions') + ' finished today' : 'No sessions finished today yet'; }
    function set1(m, r) { pause(); total = left = m * 60; rest = !!r; [...chips.children].forEach(c => c.classList.toggle('on', c.textContent === m + ' min' && !r)); show(); }
    function pause() { clearInterval(id); id = 0; show(); }
    function run() { if (!left) left = total; end = Date.now() + left * 1000; id = setInterval(tick, 250); W.audio(); show(); }
    function tick() { left = Math.max(0, Math.round((end - Date.now()) / 1000)); if (left) return show(); pause(); W.chime('done'); const was = rest; if (!was) { today().n++; save(); } notify({ title: was ? 'Break is over' : 'Nice work', text: was ? 'Ready for the next one?' : 'Time for a five minute break.', app: 'focus-timer', from: 'Focus Timer', run: () => win.focus() }); set1(was ? 25 : 5, !was); }
    chips.append(...[15, 25, 50].map(m => h('button.w-chip', { text: m + ' min', onclick: () => set1(m) })));
    win.dispose = () => clearInterval(id);
    win.body.append(h('div.w-focus', {}, dial, chips, h('div.w-row', {}, go, h('button.w-btn', { text: 'Reset', onclick: () => set1(rest ? 5 : total / 60, rest) })), dots)); set1(25);
    return win;
  } });

  // ---------- To-Do ----------
  app('todo', { name: 'To-Do', single: true, words: 'todo tasks list homework checklist', icon: 'todo', run() {
    const win = openWin({ app: 'todo', w: 460, h: 600, minW: 300, minH: 320 });
    let items = []; try { items = JSON.parse(localStorage.getItem('noctis_todo')) || []; } catch (e) {}
    const list = h('div.w-tasks'), count = h('p'), inp = h('input', { type: 'text', placeholder: 'Add a task', 'aria-label': 'Add a task', maxlength: '200' });
    const keep = () => { try { localStorage.setItem('noctis_todo', JSON.stringify(items)); } catch (e) {} draw(); };
    const row = t => h('div.w-task' + (t.done ? '.done' : ''), {}, h('input', { type: 'checkbox', checked: t.done, 'aria-label': t.text, onchange: () => { t.done = !t.done; if (t.done) W.chime('note'); keep(); } }), h('span', { text: t.text }), tool('star', 'Important', () => { t.star = !t.star; keep(); }, { class: 'w-tool' + (t.star ? ' on' : '') }), tool('trash', 'Delete', () => { items = items.filter(x => x !== t); keep(); }));
    function draw() {
      const open = items.filter(t => !t.done).sort((a, b) => !!b.star - !!a.star), done = items.filter(t => t.done);
      count.textContent = items.length ? open.length ? open.length + ' to do' : 'All done' : W.longDate();
      fill(list, open.map(row), !items.length && h('div.w-empty', {}, art('todo', 72), h('p', { text: 'Nothing to do. Add your first task below.' })), done.length > 0 && h('header', {}, h('h4', { text: 'Done' }), h('button.w-more', { text: 'Clear', onclick: () => { items = items.filter(t => !t.done); keep(); } })), done.map(row));
    }
    win.body.append(h('div.w-todo', {}, h('h1', { text: 'My tasks' }), count, list, h('form', { onsubmit: e => { e.preventDefault(); const v = inp.value.trim(); if (!v) return; items.unshift({ text: v, done: false }); inp.value = ''; keep(); } }, glyph('plus', 18), inp))); draw(); setTimeout(() => inp.focus());
    return win;
  } });

  // ---------- Weather (Open-Meteo, for a place you type) ----------
  const SKY = [[0, 'Clear', 'sun'], [2, 'Partly cloudy', 'cloud'], [3, 'Cloudy', 'gray'], [48, 'Fog', 'gray'], [57, 'Drizzle', 'rain'], [67, 'Rain', 'rain'], [77, 'Snow', 'snow'], [82, 'Showers', 'rain'], [86, 'Snow showers', 'snow'], [99, 'Thunderstorm', 'storm']];
  const sky = c => SKY.find(x => c <= x[0]) || SKY[0], skyArt = (c, size, night) => art('w-' + ({ sun: night && 'moon', cloud: night && 'cloudmoon' }[sky(c)[2]] || sky(c)[2]), size);
  W.skyArt = skyArt; W.skyName = c => sky(c)[1];
  let wxJob = null;
  W.weather = function (fresh) {
    if (!S.place) return Promise.resolve(null);
    if (!fresh && S.wx && S.wx.for === S.place.name && Date.now() - S.wx.at < 18e5) return Promise.resolve(S.wx);
    const p = S.place, f = S.tempF === undefined ? /US|LR|MM/.test((navigator.language.split('-')[1] || '')) : S.tempF;
    return wxJob = wxJob || fetch('https://api.open-meteo.com/v1/forecast?latitude=' + p.lat + '&longitude=' + p.lon + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day&hourly=temperature_2m,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=7&timezone=auto' + (f ? '&temperature_unit=fahrenheit&wind_speed_unit=mph' : ''))
      .then(r => { if (!r.ok) throw new Error('The weather service did not answer'); return r.json(); }).then(j => { S.wx = { for: p.name, at: Date.now(), f, c: j.current, h: j.hourly, d: j.daily }; save(); return S.wx; }).finally(() => { wxJob = null; });
  };
  app('weather', { name: 'Weather', single: true, words: 'forecast temperature rain sun', icon: 'weather', run() {
    const win = openWin({ app: 'weather', w: 820, h: 620, minW: 340, minH: 380 }), box = h('div.w-wx');
    function ask(msg) {
      const q = h('input.w-input', { type: 'text', placeholder: 'City or town', 'aria-label': 'City or town' }), out = h('div.w-wxfound');
      fill(box, h('div.w-wxask', {}, skyArt(2, 110), h('h1', { text: 'Where are you?' }), h('p', { text: msg || 'Type a place to see its weather. It is saved only in this browser.' }), h('form', { onsubmit: async e => { e.preventDefault(); if (!q.value.trim()) return; fill(out, h('div.w-ring.sm')); try { const j = await (await fetch('https://geocoding-api.open-meteo.com/v1/search?count=5&name=' + encodeURIComponent(q.value.trim()))).json(); fill(out, (j.results || []).length ? j.results.map(r => h('button', { onclick: () => { set({ place: { name: r.name, lat: r.latitude, lon: r.longitude }, wx: null }); draw(true); } }, h('b', { text: r.name }), h('small', { text: [r.admin1, r.country].filter(Boolean).join(', ') }))) : h('p', { text: 'No place found with that name.' })); } catch (x) { fill(out, h('p', { text: 'The place search isn’t answering. Check your connection and try again.' })); } } }, q, h('button.w-btn.pri', { type: 'submit', text: 'Search' })), out));
      box.querySelector('form .w-btn').type = 'submit'; box.dataset.sky = 'none'; setTimeout(() => q.focus());
    }
    async function draw(fresh) {
      if (!S.place) return ask();
      if (!S.wx) fill(box, h('div.w-cover', {}, h('div.w-ring.sm')));
      let x; try { x = await W.weather(fresh); } catch (e) { return fill(box, h('div.w-cover', { role: 'alert' }, h('h3', { text: 'No weather right now' }), h('p', { text: e.message }), h('div', {}, h('button.w-btn.pri', { text: 'Try again', onclick: () => draw(true) })))); }
      const c = x.c, deg = n => Math.round(n) + '°', now = x.h.time.findIndex(t => new Date(t) > Date.now() - 36e5), lo = Math.min(...x.d.temperature_2m_min), hi = Math.max(...x.d.temperature_2m_max);
      box.dataset.sky = c.is_day ? sky(c.weather_code)[2].replace('gray', 'cloud') : 'night';
      fill(box, h('header', {}, h('div', {}, h('h2', { text: S.place.name }), h('b', { text: deg(c.temperature_2m) }), h('p', { text: sky(c.weather_code)[1] + '. Feels like ' + deg(c.apparent_temperature) + '.' })), skyArt(c.weather_code, 150, !c.is_day)),
        h('section.w-wxh', {}, x.h.time.slice(now, now + 24).map((t, i) => h('div', {}, h('small', { text: i ? new Date(t).toLocaleTimeString(undefined, { hour: 'numeric' }) : 'Now' }), skyArt(x.h.weather_code[now + i], 30, !x.h.is_day[now + i]), h('b', { text: deg(x.h.temperature_2m[now + i]) })))),
        h('section.w-wxd', {}, x.d.time.map((t, i) => h('div', {}, h('b', { text: i ? new Date(t + 'T12:00').toLocaleDateString(undefined, { weekday: 'long' }) : 'Today' }), skyArt(x.d.weather_code[i], 28), h('small', { text: x.d.precipitation_probability_max[i] >= 20 ? x.d.precipitation_probability_max[i] + '%' : '' }), h('span', { text: deg(x.d.temperature_2m_min[i]) }), h('i', { style: { '--a': (x.d.temperature_2m_min[i] - lo) / (hi - lo || 1) * 100 + '%', '--b': (hi - x.d.temperature_2m_max[i]) / (hi - lo || 1) * 100 + '%' } }), h('span', { text: deg(x.d.temperature_2m_max[i]) })))),
        h('footer', {}, h('span', { text: 'Humidity ' + c.relative_humidity_2m + '%, wind ' + Math.round(c.wind_speed_10m) + (x.f ? ' mph' : ' km/h') }), h('span.w-push'), h('button.w-more', { text: x.f ? 'Use °C' : 'Use °F', onclick: () => { set({ tempF: !x.f, wx: null }); draw(true); } }), h('button.w-more', { text: 'Change place', onclick: () => ask() }), h('small', { text: 'Data: Open-Meteo' })));
      W.tick();
    }
    win.body.append(box); draw();
    return win;
  } });

  // ---------- Noctis Games ----------
  // The list is games.json, made by tools/update-games.js from GamePix, whose games are meant to be embedded.
  const GROUPED = { Racing: 'racing driving car drifting truck parking bike dirt-bike offroad flight airplane', Action: 'action battle fighting war tanks zombie ninja sword stickman robots survival monster boxing wrestling knight dragons dinosaur pirates naval sharks police ninja-turtle rpg horror scary granny halloween',
    Shooters: 'shooter first-person-shooter sniper gun battle-royale gangster archery hunting', Puzzle: 'puzzle 2048 match-3 brain block tetris jigsaw-puzzles hidden-object word bubble-shooter bejeweled jewel memory math trivia educational skill', Sports: 'sports soccer basketball golf cricket bowling baseball pool skateboard world-cup ball fishing horse',
    'With friends': 'two-player io multiplayer snake worm', Platformers: 'platformer runner jumping parkour adventure escape mario', 'Cards and board': 'board chess card solitaire checkers mahjong', 'Build and manage': 'simulation strategy building farming tycoon management cooking restaurant mining money minecraft',
    'Dress up and create': 'dress-up fashion makeup hair-salon coloring drawing games-for-girls music surgery', 'Quick and casual': '' };
  const GROUP_ICON = { Racing: 'flag', Action: 'bolt', Shooters: 'max', Puzzle: 'apps', Sports: 'star', 'With friends': 'person', Platformers: 'up', 'Cards and board': 'copy', 'Build and manage': 'bucket', 'Dress up and create': 'brush', 'Quick and casual': 'play' };
  let gameData = null;
  function gameList() {
    return gameData = gameData || fetch('assets/desktop/games.json?v=1').then(r => { if (!r.ok) throw new Error('The games list did not load'); return r.json(); }).then(j => {
      const of = {}; Object.entries(GROUPED).forEach(([g, c]) => c.split(' ').forEach(x => { of[x] = g; }));
      const all = j.games.map(([t, id, c, tall]) => ({ t, id, tall, g: of[j.cats[c]] || 'Quick and casual' }));
      return { all, by: new Map(all.map(g => [g.id, g])) };
    }).catch(e => { gameData = null; throw e; });
  }
  const gamePic = (g, w) => 'https://img.gamepix.com/games/' + g.id + '/cover/' + g.id + '.png?w=' + w;
  app('games', { name: 'Noctis Games', single: true, words: 'games library arcade puzzle racing play', icon: 'games', run(want) {
    const win = openWin({ app: 'games', w: 1180, h: 760, minW: 360, minH: 340 }), main = h('div.w-gmain'), side = h('nav.w-gside');
    let D = null, at = 'Home', watch = null;
    const mine = () => { S.games = S.games || { fav: [], recent: [] }; return S.games; };
    const find = h('input', { type: 'text', placeholder: 'Find a game', 'aria-label': 'Find a game', autocomplete: 'off', spellcheck: 'false', oninput: () => { at = find.value.trim() ? 'Search' : 'Home'; draw(); } });
    function card(g) {
      const pic = h('img', { src: gamePic(g, 320), alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' }); pic.onerror = () => pic.remove();
      return h('button.w-gcard2', { onclick: () => start(g), title: g.t, oncontextmenu: e => { e.preventDefault(); const on = mine().fav.includes(g.id); menu(e.clientX, e.clientY, [{ t: 'Play', i: 'play', run: () => start(g) }, { t: on ? 'Remove from favorites' : 'Add to favorites', i: 'star', run: () => { like(g); draw(); } }]); } },
        h('span', {}, h('i', { text: g.t[0] }), pic, mine().fav.includes(g.id) && glyph('star', 15)), h('b', { text: g.t }));
    }
    function like(g) { const m = mine(), i = m.fav.indexOf(g.id); if (i < 0) m.fav.unshift(g.id); else m.fav.splice(i, 1); save(); return i < 0; }
    const known = ids => ids.map(id => D.by.get(id)).filter(Boolean);
    function nav() {
      const item = (name, g) => h('button' + (at === name ? '.on' : ''), { onclick: () => { find.value = ''; at = name; draw(); } }, glyph(g, 18), h('span', { text: name }));
      fill(side, h('label.w-search', {}, glyph('search', 16), find), item('Home', 'home'), item('Favorites', 'star'), item('Played', 'clock'), h('hr'), ...Object.keys(GROUPED).map(g => item(g, GROUP_ICON[g])));
    }
    function row(name, games, more) {
      if (!games.length) return null;
      const r = h('div.w-grow', {}, games.slice(0, 14).map(card)), by = d => r.scrollBy({ left: d * r.clientWidth * .85, behavior: S.motion ? 'smooth' : 'auto' });
      return h('section', {}, h('header', {}, h('h2', { text: name }), more && h('button', { text: 'See all', onclick: () => { at = more; draw(); } }), h('span.w-push'), tool('left', 'Back', () => by(-1)), tool('right', 'More', () => by(1))), r);
    }
    function grid(name, games, none) {
      const g = h('div.w-ggrid'), end = h('div'); let n = 0;
      const add = () => { games.slice(n, n += 48).forEach(x => g.append(card(x))); if (n >= games.length && watch) watch.disconnect(); };
      fill(main, h('h1', { text: name }), h('p', { text: games.length ? games.length.toLocaleString() + (games.length === 1 ? ' game' : ' games') : none }), g, end);
      if (watch) watch.disconnect(); watch = new IntersectionObserver(e => { if (e[0].isIntersecting) add(); }, { root: main, rootMargin: '600px' }); add(); if (n < games.length) watch.observe(end);
    }
    function draw() {
      if (!side.contains(find)) nav(); else [...side.querySelectorAll('button')].forEach(b => b.classList.toggle('on', b.textContent === at));
      if (!D) return fill(main, h('div.w-cover', {}, h('div.w-ring.sm')));
      main.scrollTop = 0;
      if (at === 'Search') { const q = find.value.trim().toLowerCase(), hit = D.all.filter(g => g.t.toLowerCase().includes(q)).sort((a, b) => b.t.toLowerCase().startsWith(q) - a.t.toLowerCase().startsWith(q)); return grid('“' + find.value.trim() + '”', hit, 'No game has that in its name.'); }
      if (at === 'Favorites') return grid('Favorites', known(mine().fav), 'Right-click a game, or press the star while playing, to keep it here.');
      if (at === 'Played') return grid('Played', known(mine().recent), 'Games you play show up here.');
      if (at !== 'Home') return grid(at === 'Top games' ? 'Top games' : at, at === 'Top games' ? D.all.slice(0, 300) : D.all.filter(g => g.g === at));
      if (watch) watch.disconnect();
      const wide = D.all.filter(g => !g.tall), star = wide[Math.floor(Date.now() / 864e5) % 24], big = h('img', { src: gamePic(star, 960), alt: '', referrerpolicy: 'no-referrer' });
      const friends = ['Racing', 'Action', 'With friends', 'Puzzle', 'Sports', 'Shooters', 'Platformers', 'Build and manage', 'Cards and board'];
      fill(main, h('div.w-ghero', {}, big, h('div', {}, h('small', { text: 'Today’s pick' }), h('h1', { text: star.t }), h('div', {}, h('button.w-btn.pri', { onclick: () => start(star) }, glyph('play', 17), 'Play'), h('button.w-btn', { onclick: () => start(D.all[Math.floor(Math.random() * 600)]) }, 'Surprise me')))),
        row('Keep playing', known(mine().recent), 'Played'), row('Top games', D.all.filter(g => g !== star).slice(0, 14), 'Top games'), friends.map(g => row(g, D.all.filter(x => x.g === g), g)));
    }
    // ----- Playing -----
    let player = null;
    function stop() { if (!player) return; if (document.fullscreenElement === player) document.exitFullscreen(); player.remove(); player = null; win.setTitle('Noctis Games'); draw(); }
    function start(g) {
      const m = mine(); m.recent = [g.id].concat(m.recent.filter(x => x !== g.id)).slice(0, 60); save();
      const url = 'https://play.gamepix.com/' + g.id + '/embed?sid=1'; let frame, timer;
      const heart = tool('star', 'Favorite', () => heart.classList.toggle('on', like(g))); heart.classList.toggle('on', m.fav.includes(g.id));
      const stage = h('div.w-gstage'), wait = () => h('div.w-gwait', { style: { backgroundImage: 'url("' + gamePic(g, 320) + '")' } }, h('div', {}, h('img', { src: gamePic(g, 320), alt: '', referrerpolicy: 'no-referrer' }), h('h2', { text: g.t }), h('div.w-ring.sm')));
      function put(proxy) {
        clearTimeout(timer); const w = wait(); let seen = false;
        const up = () => { if (seen) return; seen = true; clearTimeout(timer); w.classList.add('gone'); setTimeout(() => w.remove(), 400); try { frame.focus(); } catch (e) {} };
        frame = proxy ? host().frame(g.t) : h('iframe', { title: g.t, allow: 'autoplay; fullscreen; gamepad; accelerometer; gyroscope; clipboard-write', allowfullscreen: true, src: url });
        frame.addEventListener('load', () => { if (!proxy || host().realUrl(frame)) up(); }); fill(stage, frame, w);
        if (proxy) host().openPage(frame, url, () => !!player).catch(fail); timer = setTimeout(fail, proxy ? 25000 : 14000);
        function fail() { if (seen) return; fill(w, h('div', {}, h('h2', { text: 'This is taking a while' }), h('p', { text: proxy ? 'The game still isn’t answering. It may be down right now.' : 'Your network may be blocking the game. Noctis can load it through the proxy instead.' }), h('div', {}, h('button.w-btn.pri', { text: proxy ? 'Try again' : 'Play through the proxy', onclick: () => put(true) }), h('button.w-btn', { text: 'Back to games', onclick: stop })))); }
      }
      if (player) player.remove();
      player = h('div.w-gplay', {}, h('div.w-gbar', {}, tool('back', 'Back to games', stop), h('b', { text: g.t }), h('span.w-push'), heart, tool('refresh', 'Restart the game', () => put(false)), tool('full', 'Full screen', () => document.fullscreenElement ? document.exitFullscreen() : player.requestFullscreen && player.requestFullscreen())), stage);
      win.body.append(player); win.setTitle(g.t); put(false);
    }
    win.dispose = () => { if (watch) watch.disconnect(); };
    win.body.append(h('div.w-games', {}, side, main)); draw();
    gameList().then(d => { D = d; draw(); if (want && d.by.get(want)) start(d.by.get(want)); }, e => fill(main, h('div.w-cover', { role: 'alert' }, h('h3', { text: 'The games list didn’t load' }), h('p', { text: e.message }), h('div', {}, h('button.w-btn.pri', { text: 'Try again', onclick: () => { win.close(); launch('games'); } })))));
    return win;
  } });

  app('wallpaper-engine', {
    name: 'Wallpaper Engine',
    words: 'wallpaper backgrounds live wallpaper gallery customize',
    icon: 'wallpaper-engine',
    run() {
      const win = openWin({ app: 'wallpaper-engine', w: 1080, h: 720, minW: 380, minH: 320 });
      const frame = h('iframe.w-integrated-frame', {
        title: 'Wallpaper Engine',
        allow: 'fullscreen; autoplay',
        referrerpolicy: 'no-referrer'
      });
      frame.style.cssText = 'display:block;width:100%;height:100%;border:0;background:#0e1013;';
      frame.src = 'apps/wallpaper-engine/Wallpaper-Engine.html';
      win.body.append(frame);
      return win;
    }
  });

})();
