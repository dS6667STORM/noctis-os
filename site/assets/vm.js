/* Noctis Machines: whole operating systems running in the page with the v86 x86 emulator.
 * Small open-source images ship in vm/images/. The rest are downloaded once from the v86 project's
 * image host and kept on this device. */
(function () {
  'use strict';
  var HOST = 'https://i.copy.sh/';
  var CACHE = 'noctis-vm-v1';
  var MB = 1048576;
  var MAX_RUNNING = 2;
  var running = 0;

  // drive: which emulated drive the image goes in. file: shipped with Noctis. remote: downloaded once.
  var LIST = [
    { id: 'linux', name: 'Linux', kind: 'Linux', note: 'A tiny Buildroot system with a root shell.', color: '#e9b949',
      drive: 'cdrom', file: 'linux.iso', size: 5666816, ram: 128, boot: ['Booting Linux…', '/root% uname -a', 'Linux (none) i686', '/root% _'] },
    { id: 'arch32', name: 'Arch Linux 32', kind: 'Linux · i686', note: 'Arch Linux 32 installer. Legacy 32-bit build for the browser x86 emulator.', color: '#83b7ff',
      drive: 'cdrom', remote: 'https://mirror.archlinux32.org/archisos/archlinux32-2021.12.01-i686.iso', size: 700 * MB, ram: 512,
      boot: ['Arch Linux 32', 'i686 live environment', 'Starting installer…', 'root@archiso ~ # _'] },
    { id: 'freedos', name: 'FreeDOS', kind: 'DOS', note: 'DOS commands and classic DOS programs.', color: '#c8d3e0',
      drive: 'fda', file: 'freedos722.img', size: 737280, ram: 32, boot: ['FreeDOS kernel', '', 'A:\\> dir', 'A:\\> _'] },
    { id: 'kolibrios', name: 'KolibriOS', kind: 'Desktop', note: 'A full desktop with games, on one floppy.', color: '#6fd3ff',
      drive: 'fda', file: 'kolibri.img', size: 1474560, ram: 128, boot: ['KolibriOS', '', 'Loading desktop…', '[████████░░]'] },
    { id: 'openbsd', name: 'OpenBSD', kind: 'BSD', note: 'The OpenBSD install floppy and its shell.', color: '#ffd84d',
      drive: 'fda', file: 'openbsd-floppy.img', size: 1474560, ram: 128, boot: ['OpenBSD/i386', '(I)nstall, (U)pgrade', 'or (S)hell? s', '# _'] },
    { id: 'buildroot', name: 'Linux 6.8', kind: 'Linux', note: 'A recent kernel with networking tools.', color: '#8ee6a0',
      drive: 'bzimage', remote: 'buildroot-bzimage68.bin', size: 10068480, ram: 128, fs: true,
      cmdline: 'tsc=reliable mitigations=off random.trust_cpu=on', boot: ['[0.000000] Linux 6.8', '[0.41] virtio-net', 'Welcome to Buildroot', '~% _'] },
    { id: 'dsl', name: 'Damn Small Linux', kind: 'Linux', note: 'A desktop Linux with a browser and apps.', color: '#ff9d6b',
      drive: 'cdrom', remote: 'dsl-4.11.rc2.iso', size: 52824064, ram: 256, boot: ['boot: dsl', 'Scanning hardware', 'Starting X server', 'dsl@box:~$ _'] },
    { id: 'xwoaf', name: 'xwoaf', kind: 'Linux', note: 'An X desktop squeezed into 2 MB.', color: '#d9a6ff',
      drive: 'cdrom', remote: 'xwoaf_rebuild4.iso', size: 2205696, ram: 256, boot: ['xwinflpy', 'loading ramdisk', 'startx', '_'] },
    { id: 'helenos', name: 'HelenOS', kind: 'Desktop', note: 'A microkernel system with its own desktop.', color: '#7ee0d2',
      drive: 'cdrom', remote: 'HelenOS-0.14.1-ia32.iso', size: 25792512, ram: 256, boot: ['HelenOS 0.14.1', 'kernel: ia32', 'compositor up', '_'] },
    { id: 'elks', name: 'ELKS', kind: 'Linux', note: 'Linux for 16-bit PCs.', color: '#b6f36a',
      drive: 'hda', remote: 'elks-hd32-fat.img', size: 32514048, ram: 32, boot: ['ELKS setup', 'VGA console', 'login: root', '# _'] },
    { id: 'sortix', name: 'Sortix', kind: 'Unix', note: 'A small self-hosting Unix-like system.', color: '#ff8fb1',
      drive: 'cdrom', remote: 'sortix-1.0-i686.iso', size: 71075840, ram: 512, boot: ['Sortix 1.0', 'initrd ok', 'root@sortix:~#', '_'] },
    { id: 'oberon', name: 'Oberon', kind: 'Desktop', note: 'Niklaus Wirth’s text-driven system.', color: '#f4f1de',
      drive: 'hda', remote: 'oberon.img', size: 24 * MB, ram: 64, boot: ['Native Oberon', 'System.Log', 'Edit.Open', '_'] },
    { id: 'gentleos', name: 'GentleOS', kind: 'Desktop', note: 'A small hobby system with a retro look.', color: '#9fb4ff',
      drive: 'hda', remote: 'gentleos32-disk.img', size: 8 * MB, ram: 64, boot: ['GentleOS/32', 'memory ok', 'starting GUI', '_'] }
  ];

  var h;   // helpers from the shell: el, icon, toast, store, wispFetch, wispUrl
  function init(helpers) { h = helpers; }
  function find(id) { return LIST.find(function (v) { return v.id === id; }); }
  function mb(n) { return n < MB ? Math.round(n / 1024) + ' KB' : (n / MB).toFixed(n < 10 * MB ? 1 : 0) + ' MB'; }
  function host() {
    var c = (h.store.get('noctis_vm_host') || '').trim();
    return /^https?:\/\/.+\/$/.test(c) ? c : HOST;
  }
  function urlOf(vm) { return vm.file ? 'vm/images/' + vm.file : host() + vm.remote; }

  async function cached(vm) {
    if (vm.file) return true;
    if (!window.caches) return false;
    try { return !!(await (await caches.open(CACHE)).match(urlOf(vm))); } catch (e) { return false; }
  }

  async function readAll(res, total, progress, signal) {
    if (!res.body || !res.body.getReader) return res.arrayBuffer();
    var reader = res.body.getReader(), parts = [], got = 0;
    for (;;) {
      var x = await reader.read();
      if (signal.aborted) { reader.cancel().catch(function () {}); throw new DOMException('Cancelled', 'AbortError'); }
      if (x.done) break;
      parts.push(x.value); got += x.value.length;
      progress(Math.min(1, got / total), got);
    }
    return new Blob(parts).arrayBuffer();
  }
  function usable(res) { return res.ok && !/^text\/html/i.test(res.headers.get('content-type') || ''); }

  // Saved copy, then a direct download, then the same file through the Wisp server (for blocked hosts).
  async function image(vm, progress, say, signal) {
    var url = urlOf(vm), store = null;
    if (!vm.file && window.caches) {
      try {
        store = await caches.open(CACHE);
        var hit = await store.match(url);
        if (hit) { say('Reading the saved copy'); return hit.arrayBuffer(); }
      } catch (e) { store = null; }
    }
    say(vm.file ? 'Loading ' + vm.name : 'Downloading ' + vm.name + ', ' + mb(vm.size));
    var buf = null;
    try {
      var res = await fetch(url, { signal: signal });
      if (!usable(res)) throw new Error('HTTP ' + res.status);
      buf = await readAll(res, vm.size, progress, signal);
    } catch (e) {
      if (signal.aborted || vm.file) throw e;
      say('Direct download blocked. Trying through the proxy');
      var via = await h.wispFetch(url);
      if (!usable(via)) throw new Error('The image server answered ' + via.status);
      buf = await readAll(via, vm.size, progress, signal);
    }
    if (buf.byteLength < 1024 && vm.size > 1024) throw new Error('The download came back empty');
    if (store) store.put(url, new Response(buf.slice(0), { headers: { 'content-type': 'application/octet-stream' } })).catch(function () {});
    return buf;
  }

  var scriptJob = null;
  function emulatorScript() {
    if (window.V86) return Promise.resolve();
    return scriptJob || (scriptJob = new Promise(function (ok, fail) {
      var s = document.createElement('script');
      s.src = 'vm/libv86.js';
      s.onload = ok;
      s.onerror = function () { scriptJob = null; s.remove(); fail(new Error('The emulator files in vm/ are missing')); };
      document.head.append(s);
    }));
  }

  // Saved machine states, one per machine, in IndexedDB.
  function states(mode, run) {
    return new Promise(function (ok, fail) {
      var o = indexedDB.open('noctis-vm', 1);
      o.onupgradeneeded = function () { o.result.createObjectStore('states'); };
      o.onerror = function () { fail(o.error); };
      o.onsuccess = function () {
        var tx = o.result.transaction('states', mode), r = run(tx.objectStore('states'));
        tx.oncomplete = function () { o.result.close(); ok(r.result); };
        tx.onerror = tx.onabort = function () { o.result.close(); fail(tx.error); };
      };
    });
  }

  function ownVm(file) {
    var name = file.name.toLowerCase();
    var drive = /\.iso$/.test(name) ? 'cdrom' : file.size <= 2949120 ? 'fda' : 'hda';
    return { id: 'own', name: pendingName || file.name, kind: 'Your image', note: 'Loaded from a disk image selected on this device.', drive: drive, ram: 512, size: file.size, blob: file, color: '#ffffff' };
  }
  var pending = null;   // the file picked in the library, handed to the next "own" machine
  var pendingName = '';

  // The library of machines. open(id) switches the tab to that machine. first: an extra card to lead with.
  function library(open, first) {
    var el = h.el;
    var page = el('div', { class: 'sheet machines' });
    var grid = el('div', { class: 'vm-grid' });
    if (first) grid.append(first);
    LIST.forEach(function (vm) { grid.append(card(vm, open)); });
    var pick = el('input', { type: 'file', accept: '.iso,.img,.bin,.dsk,.ima', hidden: '', onchange: function () {
      if (pick.files[0]) { pending = pick.files[0]; pendingName = ''; open('own'); }
    } });
    var fedoraPick = el('input', { type: 'file', accept: '.iso,.img,.bin,.dsk,.ima', hidden: '', onchange: function () {
      if (fedoraPick.files[0]) { pending = fedoraPick.files[0]; pendingName = 'Fedora Linux (user image)'; open('own'); }
    } });
    var fedora = el('button', { class: 'vm-drop', onclick: function () { fedoraPick.click(); } },
      el('strong', { text: 'Boot Fedora Linux' }),
      el('span', { text: 'Select a compatible 32-bit Fedora .iso or .img. Modern x86_64 Fedora images cannot run in this x86 emulator.' }));
    var drop = el('button', { class: 'vm-drop', onclick: function () { pick.click(); } },
      el('strong', { text: 'Boot your own disk image' }),
      el('span', { text: 'Choose or drop an .iso or .img file. It stays on this device.' }));
    drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', function () { drop.classList.remove('over'); });
    drop.addEventListener('drop', function (e) {
      e.preventDefault(); drop.classList.remove('over');
      if (e.dataTransfer.files[0]) { pending = e.dataTransfer.files[0]; open('own'); }
    });
    page.append(el('div', {}, el('h1', { text: 'Machines' }),
      el('p', { text: 'Real operating systems that run inside this tab. Click one to power it on.' }), grid, fedora, fedoraPick, drop, pick));
    return page;
  }

  // A machine drawn as a small monitor showing what it looks like when it starts.
  function card(vm, open) {
    var el = h.el;
    var where = el('em', { text: vm.file ? 'Included' : mb(vm.size) + ' download' });
    if (!vm.file) cached(vm).then(function (yes) { if (yes) where.textContent = 'Saved on this device'; });
    var screen = el('span', { class: 'crt', 'aria-hidden': 'true', text: vm.boot.join('\n') });
    var b = el('button', { class: 'vm-card', onclick: function () { open(vm.id); } }, screen,
      el('span', { class: 'vm-name' }, el('strong', { text: vm.name }), el('small', { text: vm.kind })),
      el('span', { class: 'vm-note', text: vm.note }), where);
    b.style.setProperty('--phos', vm.color);
    return b;
  }

  // One running machine. Returns { node, dispose }.
  function machine(id, back) {
    var el = h.el, vm = id === 'own' ? (pending && ownVm(pending)) : find(id);
    if (id === 'own') pendingName = '';
    var node = el('div', { class: 'vm' });
    if (!vm) {
      node.append(el('div', { class: 'vm-wait' }, el('h2', { text: 'Choose your disk image again' }),
        el('p', { text: 'Your own images are not kept between visits.' }), el('button', { class: 'btn', text: 'Back to machines', onclick: back })));
      return { node: node, dispose: function () {} };
    }
    node.style.setProperty('--phos', vm.color);
    var emu = null, dead = false, counted = false, abort = null, watcher = null, sizer = null;

    var status = el('span', { class: 'vm-status', text: 'Off' });
    var text = el('div', { class: 'vm-text' }), canvas = el('canvas');
    canvas.style.display = 'none';
    var screen = el('div', { class: 'vm-screen', tabindex: '0', 'aria-label': vm.name + ' screen' }, text, canvas);
    var stage = el('div', { class: 'vm-stage' }, screen);
    var wait = el('div', { class: 'vm-wait' });
    stage.append(wait);

    function tool(label, run) { var b = el('button', { class: 'vm-tool', text: label, onclick: function () { if (emu) run(b); screen.focus({ preventScroll: true }); } }); b.disabled = true; return b; }
    var tools = [
      tool('Pause', function (b) {
        if (emu.is_running()) { emu.stop(); b.textContent = 'Resume'; status.textContent = 'Paused'; }
        else { emu.run(); b.textContent = 'Pause'; status.textContent = 'Running'; }
      }),
      tool('Restart', function () { emu.restart(); }),
      tool('Ctrl+Alt+Del', function () { emu.keyboard_send_scancodes([0x1D, 0x38, 0x53, 0x9D, 0xB8, 0xD3]); }),
      tool('Paste text', function () {
        if (!navigator.clipboard) return h.toast('This browser does not allow pasting here');
        navigator.clipboard.readText().then(function (t) { if (emu) emu.keyboard_send_text(t); }, function () { h.toast('Allow clipboard access to paste'); });
      }),
      tool('Capture mouse', function () { emu.lock_mouse(); h.toast('Press Esc to release the mouse'); }),
      tool('Save state', function () {
        emu.save_state().then(function (s) { return states('readwrite', function (st) { return st.put(s, vm.id); }); })
          .then(function () { h.toast('State saved on this device'); }, function () { h.toast('Could not save. The device may be out of space'); });
      }),
      tool('Load state', function () {
        states('readonly', function (st) { return st.get(vm.id); }).then(function (s) {
          if (!s) return h.toast('No saved state for ' + vm.name + ' yet');
          return emu.restore_state(s).then(function () { h.toast('State restored'); });
        }).catch(function () { h.toast('That saved state could not be loaded'); });
      }),
      tool('Screenshot', function () {
        var img = emu.screen_make_screenshot();
        if (img && img.src) el('a', { href: img.src, download: vm.id + '.png' }).click();
      })
    ];
    if (vm.id === 'own') tools.splice(5, 2);
    var full = el('button', { class: 'vm-tool', text: 'Full screen', onclick: function () {
      var ask = stage.requestFullscreen || stage.webkitRequestFullscreen;
      if (ask) ask.call(stage);
      screen.focus({ preventScroll: true });
    } });
    var power = el('button', { class: 'vm-tool power', text: 'Power off', onclick: function () { if (emu || abort) off(); else on(); } });
    var bar = el('div', { class: 'vm-bar' },
      el('button', { class: 'vm-tool', text: 'All machines', onclick: back }),
      el('span', { class: 'vm-title' }, el('strong', { text: vm.name }), status));
    tools.forEach(function (t) { bar.append(t); });
    bar.append(full, power);
    node.append(bar, stage);

    // Scale the emulated screen to fill the space without changing its shape.
    function fit() {
      var w = screen.offsetWidth, ht = screen.offsetHeight;
      if (!w || !ht || !stage.clientWidth) return;
      var k = Math.min((stage.clientWidth - 24) / w, (stage.clientHeight - 24) / ht);
      screen.style.transform = 'translate(-50%,-50%) scale(' + Math.max(.2, Math.min(3, k)) + ')';
    }
    // The emulator listens to the whole window, so it only gets the keyboard while its screen has focus.
    function keys(on) { if (emu) { try { emu.keyboard_set_enabled(on); } catch (e) {} } }
    screen.addEventListener('focus', function () { keys(true); });
    screen.addEventListener('blur', function () { keys(false); });
    screen.addEventListener('pointerdown', function () { screen.focus({ preventScroll: true }); });

    function message(title, detail, actions) {
      wait.hidden = false;
      wait.replaceChildren(el('h2', { text: title }), el('p', { text: detail || '' }));
      (actions || []).forEach(function (a) { wait.append(a); });
    }

    async function on() {
      if (running >= MAX_RUNNING) return message('Two machines are already on', 'Power one off, then start this one.',
        [el('button', { class: 'btn', text: 'Start ' + vm.name, onclick: on })]);
      running++; counted = true;
      var mine = abort = new AbortController();
      power.textContent = 'Power off';
      status.textContent = 'Starting';
      var meter = el('div', { class: 'meter', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100' }, el('i'));
      var title = el('h2', { text: 'Starting ' + vm.name }), detail = el('p', { text: '' });
      wait.hidden = false;
      wait.replaceChildren(title, meter, detail);
      try {
        var results = await Promise.all([
          vm.blob ? vm.blob.arrayBuffer() : image(vm, function (f, got) {
            meter.firstChild.style.width = (f * 100).toFixed(1) + '%';
            meter.setAttribute('aria-valuenow', Math.round(f * 100));
            detail.textContent = mb(got) + ' of ' + mb(vm.size);
          }, function (s) { title.textContent = s; }, mine.signal),
          emulatorScript()
        ]);
        if (dead || mine !== abort) return;
        var opts = {
          wasm_path: 'vm/v86.wasm',
          bios: { url: 'vm/seabios.bin' }, vga_bios: { url: 'vm/vgabios.bin' },
          screen_container: screen, autostart: true,
          memory_size: vm.ram * MB, vga_memory_size: 8 * MB
        };
        opts[vm.drive] = { buffer: results[0] };
        if (vm.cmdline) opts.cmdline = vm.cmdline;
        if (vm.fs) opts.filesystem = {};
        var wisp = h.store.get('noctis_vm_net') !== '0' && h.wispUrl();
        if (wisp) opts.net_device = { type: 'ne2k', relay_url: wisp.replace(/^ws/, 'wisp') };
        emu = new window.V86(opts);
        abort = null;
        emu.add_listener('emulator-loaded', function () {
          if (dead) return;
          wait.hidden = true;
          status.textContent = 'Running';
          tools.forEach(function (t) { t.disabled = false; });
          keys(document.activeElement === screen);
          if (screen.offsetParent) screen.focus({ preventScroll: true });
        });
        emu.add_listener('screen-set-size', function () { setTimeout(fit, 30); });
        sizer = new ResizeObserver(fit); sizer.observe(stage); sizer.observe(screen);
        watcher = new IntersectionObserver(function (seen) { if (!seen[0].isIntersecting) screen.blur(); });
        watcher.observe(screen);
      } catch (err) {
        if (dead || mine.signal.aborted) return;
        console.warn('[Noctis] machine failed to start:', err);
        off();
        message(vm.name + ' did not start', (vm.remote ? 'The disk image could not be downloaded (' + (err.message || err) + ')' : String(err.message || err)) + (vm.remote ? '. You can also download ' + vm.remote + ' yourself and use “Boot your own disk image”.' : ''),
          [el('button', { class: 'btn', text: 'Try again', onclick: on })]);
      }
    }
    function off() {
      if (abort) { abort.abort(); abort = null; }
      if (sizer) sizer.disconnect();
      if (watcher) watcher.disconnect();
      if (emu) {
        var old = emu; emu = null;
        try { old.keyboard_set_enabled(false); } catch (e) {}
        Promise.resolve(old.destroy()).catch(function () {});
      }
      if (counted) { counted = false; running--; }
      tools.forEach(function (t) { t.disabled = true; });
      tools[0].textContent = 'Pause';
      canvas.style.display = 'none'; text.textContent = '';
      status.textContent = 'Off';
      power.textContent = 'Power on';
      if (!dead) message(vm.name + ' is off', '', [el('button', { class: 'btn', text: 'Power on', onclick: on })]);
    }

    setTimeout(function () { if (!dead) on(); }, 30);
    return { node: node, dispose: function () { dead = true; off(); } };
  }

  window.NoctisVM = { LIST: LIST, init: init, find: find, library: library, card: card, machine: machine };
})();
