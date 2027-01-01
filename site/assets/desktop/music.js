/* Noctis Music. The song lists and search are the ones from svg-main (Achroma) and the songs play in YouTube's own player,
 * with YouTube's ads. The player stays out of sight: people see album covers. Live radio comes from the Radio Browser directory, and Audius adds independent artists.
 * Everything is fetched through the Noctis proxy. */
(function () {
  'use strict';
  const W = window.NoctisDesk;
  const { h, fill, glyph, art, clamp, S, set, save, media, app, info, launch, menu, promptBox, confirmBox, notify, openWin, play } = W;
  const API = 'https://api.audius.co/v1', RADIO = 'https://de1.api.radio-browser.info/json/stations/search?hidebroken=true&is_https=true&codec=MP3&order=clickcount&reverse=true';
  const LISTS = 'https://static.bsfa.info/api/music/ytm/';     // svg-main's song lists and search
  const MOODS = [['Pop', 'pop hits', '#e05a9c', '#7a1b56'], ['Hip hop', 'hip hop hits', '#e0803f', '#7a2a1b'], ['R&B', 'r&b hits', '#c0485a', '#5e1830'], ['Rock', 'rock classics', '#9a5a3c', '#3f1f16'], ['Lo-fi', 'lofi beats', '#5f9a7c', '#1f4a42'], ['Dance', 'dance hits', '#3f6fe0', '#1b2a7a'], ['K-pop', 'kpop hits', '#7a5ae0', '#3a1b7a'], ['Latin', 'latin hits', '#e0a33f', '#8a3a1b'], ['Country', 'country hits', '#b08a4a', '#4a2f18'], ['Gaming', 'gaming music', '#4aa0b0', '#1a4560'], ['Workout', 'workout songs', '#5a9a3c', '#1d4a1f'], ['Sleep', 'sleep music', '#4a6b8f', '#1a2a44']];
  const GENRES = [['Electronic', '#3f6fe0', '#1b2a7a'], ['Hip-Hop/Rap', '#e0803f', '#7a2a1b'], ['Pop', '#e05a9c', '#7a1b56'], ['House', '#7a5ae0', '#3a1b7a'], ['R&B/Soul', '#c0485a', '#5e1830'], ['Rock', '#9a5a3c', '#3f1f16'], ['Lo-Fi', '#5f9a7c', '#1f4a42'], ['Techno', '#4a6b8f', '#1a2a44'], ['Latin', '#e0a33f', '#8a3a1b'], ['Ambient', '#4aa0b0', '#1a4560'], ['Drum & Bass', '#5a9a3c', '#1d4a1f'], ['Jazz', '#b08a4a', '#4a2f18']];
  const WAVES = [['Hits', 'pop', '#e05a9c', '#6b1b6a'], ['Hip hop', 'hip hop', '#e0803f', '#7a2a1b'], ['Rock', 'rock', '#b0483c', '#4a1616'], ['80s', '80s', '#7a5ae0', '#b0306b'], ['Dance', 'dance', '#3f8fe0', '#2a1b7a'], ['Chill', 'chillout', '#4aa0b0', '#1a3a60'], ['Jazz', 'jazz', '#b08a4a', '#4a2f18'], ['Classical', 'classical', '#8a9ab0', '#2f3a52'], ['News', 'news', '#5f7a9a', '#1f2f48']];
  const clock = s => !isFinite(s) ? 'Live' : Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const tool = (g, label, run, size) => h('button.w-tool', { 'aria-label': label, title: label, onclick: e => { e.stopPropagation(); run(e); } }, glyph(g, size || 18));

  // ---------- Fetching, always through the proxy ----------
  const nap = ms => new Promise(ok => setTimeout(ok, ms));
  async function far(url, o) { for (let n = 1; ; n++) { const r = await W.host().fetch(url, o); if (r.status !== 429 || n > 3) return r; await nap(900 * n); } }   // 429: asked too quickly, wait a little
  const kept = new Map();
  function ask(url) {
    const hit = kept.get(url); if (hit && Date.now() - hit.at < 6e5) return hit.job;
    const job = far(url).then(r => { if (!r.ok) throw new Error('The music service answered ' + r.status); return r.json(); });
    kept.set(url, { at: Date.now(), job }); job.catch(() => kept.delete(url)); return job;
  }
  const song = t => ({ id: t.id, t: t.title.trim(), a: t.user.name.trim(), by: t.user.id, d: t.duration, pic: t.artwork && t.artwork['480x480'], alt: (t.artwork && t.artwork.mirrors) || [], link: t.permalink });
  const songs = path => ask(API + path + (path.includes('?') ? '&' : '?') + 'app_name=Noctis').then(j => (j.data || []).filter(t => t.is_streamable !== false && !t.is_stream_gated && !t.is_delete && t.user).map(song));
  const tune = t => ({ id: 'y:' + t.id, yt: t.id, t: String(t.title || '').trim(), a: String(t.artist || '').trim(), al: t.album || '', d: Number(t.duration) || 0, pic: t.thumb ? t.thumb.replace(/=w\d+-h\d+.*$/, '=w480-h480-l90-rj') : 'https://i.ytimg.com/vi/' + t.id + '/hqdefault.jpg', alt: [] });
  const good = t => t && /^[\w-]{11}$/.test(t.id) && t.title;
  function lines(path) {      // the server answers in lines of "data: {...}"
    const url = LISTS + path, hit = kept.get(url); if (hit && Date.now() - hit.at < 6e5) return hit.job;
    const job = far(url).then(async r => { if (!r.ok) throw new Error('The song list answered ' + r.status); return (await r.text()).split('\n').filter(l => l.startsWith('data: {')).map(l => JSON.parse(l.slice(6))); });
    kept.set(url, { at: Date.now(), job }); job.then(l => l.length || kept.delete(url), () => kept.delete(url)); return job;
  }
  const hits = (q, n) => lines('search?q=' + encodeURIComponent(q) + '&limit=' + (n || 30)).then(l => { const seen = new Set(); return l.filter(good).filter(t => !seen.has(t.id) && seen.add(t.id)).map(tune); });
  const front = () => lines('home?limit=12').then(l => l.filter(x => x.section && Array.isArray(x.tracks)).map(x => ({ name: x.section, list: x.tracks.filter(good).map(tune) })).filter(x => x.list.length > 2));
  const station = s => ({ id: 'r:' + s.stationuuid, radio: true, t: s.name.trim().replace(/\s+/g, ' ').slice(0, 60), a: [s.country.replace(/^The /, '').replace('United States Of America', 'United States').replace(/United Kingdom.*/, 'United Kingdom'), s.bitrate > 0 && s.bitrate + ' kbps'].filter(Boolean).join(', '), d: Infinity, url: s.url_resolved });
  const stations = (q, n) => ask(RADIO + '&limit=' + (n || 40) + q).then(l => { const seen = new Set(); return l.filter(s => s.name.trim() && /^https:/.test(s.url_resolved) && !seen.has(s.name.trim().toLowerCase()) && seen.add(s.name.trim().toLowerCase())).map(station); });

  // Covers: shown from a local copy, so they are fetched once.
  const covers = new Map();
  function cover(x) {
    if (!x.pic) return Promise.resolve('');
    if (covers.has(x.pic)) return covers.get(x.pic);
    const tries = [x.pic].concat(x.alt.map(m => { try { return m + new URL(x.pic).pathname; } catch (e) { return ''; } }).filter(Boolean)).slice(0, 3);
    const job = (async () => {
      const box = window.caches && await caches.open('noctis-covers').catch(() => null), had = box && await box.match(x.pic);
      if (had) return URL.createObjectURL(await had.blob());
      for (const u of tries) try { const r = await far(u); if (!r.ok) continue; const b = await r.blob(); if (b.size < 200) continue; if (box) box.put(x.pic, new Response(b)).catch(() => {}); return URL.createObjectURL(b); } catch (e) {}
      return '';
    })();
    covers.set(x.pic, job); return job;
  }
  const see = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { see.unobserve(e.target); e.target.load(); } }), { rootMargin: '300px' });
  const hue = s => { let n = 0; for (const c of s) n = (n * 31 + c.charCodeAt(0)) % 360; return n; };
  function sleeve(x, cls) {
    const box = h('span.m-pic' + (cls || ''), { style: { '--h': hue(x.t + x.a) } }, glyph(x.radio ? 'radio' : 'music', 24));
    box.load = () => cover(x).then(u => { if (u) { const i = h('img', { src: u, alt: '' }); i.onload = () => i.classList.add('in'); box.append(i); } });
    if (x.pic) see.observe(box); return box;
  }
  const shades = new Map();
  async function shade(x) {     // the cover's strongest color, for the glow behind the player
    if (!x.pic) return 'hsl(' + hue(x.t + x.a) + ' 46% 42%)';
    if (shades.has(x.pic)) return shades.get(x.pic);
    const u = await cover(x); if (!u) return 'hsl(' + hue(x.t + x.a) + ' 40% 40%)';
    try {
      const i = new Image(); i.src = u; await i.decode(); const c = h('canvas'); c.width = c.height = 12; const g = c.getContext('2d'); g.drawImage(i, 0, 0, 12, 12);
      const d = g.getImageData(0, 0, 12, 12).data; let best = [70, 90, 130], top = -1;
      for (let k = 0; k < d.length; k += 4) { const M = Math.max(d[k], d[k + 1], d[k + 2]), m = Math.min(d[k], d[k + 1], d[k + 2]), v = (M - m) * (M > 60 && M < 245 ? 1 : .4); if (v > top) { top = v; best = [d[k], d[k + 1], d[k + 2]]; } }
      const col = `rgb(${best.join(' ')})`; shades.set(x.pic, col); return col;
    } catch (e) { return '#465a82'; }
  }

  // ---------- The player ----------
  // A song is read through the proxy as it downloads and handed to the audio element piece by piece, so it starts
  // in a moment. The next song is fetched ahead, so there is no wait between songs.
  class Grab {
    constructor(x) { this.x = x; this.bits = []; this.done = false; this.err = null; this.wake = []; this.held = 0; this.run(); }
    // A download that stops halfway carries on from the same byte. Long mixes are read only a bit ahead of the player.
    async run() {
      let got = 0, size = 0, fails = 0;
      while (!this.dead) {
        try {
          const r = await far(this.x.radio ? this.x.url : API + '/tracks/' + this.x.id + '/stream?app_name=Noctis', got && !this.x.radio ? { headers: { Range: 'bytes=' + got + '-' } } : {});
          if (!r.ok) throw Object.assign(new Error('This one isn’t available right now'), { final: r.status < 500 && r.status !== 429 });
          let drop = got && r.status !== 206 && !this.x.radio ? got : 0; if (!size) size = Number(r.headers.get('content-length')) || 0;
          this.reader = r.body.getReader();
          for (;;) {
            while (this.held > 16e6 && !this.dead) await new Promise(ok => { this.room = ok; });
            const { done, value } = await this.reader.read(); if (this.dead) return; if (done) break;
            let v = value; if (drop) { const cut = Math.min(drop, v.length); drop -= cut; v = v.subarray(cut); if (!v.length) continue; }
            got += v.length; this.held += v.length; fails = 0; this.bits.push(v); this.ring();
          }
          if (this.x.radio || !size || got >= size) break;
          throw new Error('The connection stopped');
        } catch (e) { if (this.dead) return; if (e.final || ++fails > 4) { this.err = e; break; } await nap(400 * fails); }
      }
      this.done = true; this.ring();
    }
    ring() { this.wake.splice(0).forEach(f => f()); }
    async piece(i) { while (i >= this.bits.length && !this.done && !this.dead) await new Promise(ok => this.wake.push(ok)); if (this.err && i >= this.bits.length) throw this.err; const b = this.bits[i]; if (b) { this.bits[i] = null; this.held -= b.length; if (this.room) { this.room(); this.room = null; } } return b; }
    stop() { this.dead = true; try { this.reader && this.reader.cancel(); } catch (e) {} this.bits = []; if (this.room) this.room(); this.ring(); }
  }
  const el = new Audio(), P = { q: [], at: -1, now: null, busy: false, error: '' }, fans = new Set();
  el.preload = 'auto'; media.add(el); el.volume = S.vol / 100;
  const M = () => { S.music = S.music || { liked: [], recent: [], lists: [], shuffle: false, repeat: 0 }; return S.music; };
  const tell = what => fans.forEach(f => f(what));
  const slim = x => x.radio ? { id: x.id, radio: true, t: x.t, a: x.a, url: x.url } : { id: x.id, yt: x.yt, t: x.t, a: x.a, by: x.by, d: x.d, pic: x.pic, alt: x.alt, link: x.link };
  const whole = x => Object.assign({ alt: [] }, x, x.radio ? { d: Infinity } : {});
  let grab = null, ahead = null, serial = 0;
  const canStream = window.MediaSource && MediaSource.isTypeSupported('audio/mpeg');

  // YouTube's normal video page, opened through the proxy and kept out of sight. Noctis presses its buttons;
  // ads, and whether a song may play, stay YouTube's business.
  const Y = { box: null, frame: null, want: '', hold: false, paused: true, ad: false, skip: false, t: 0, d: 0, asked: 0, begun: 0, tm: 0, serial: 0 };
  const LOOK = 'html{overflow:hidden!important;background:#000!important}#masthead,#masthead-container,ytd-masthead,#masthead-skeleton,#watch-page-skeleton,#home-page-skeleton{display:none!important}#movie_player{position:fixed!important;inset:0!important;z-index:2147483000!important;width:100vw!important;height:100vh!important;background:#000}#movie_player video{left:0!important;top:0!important;width:100%!important;height:100%!important;object-fit:contain}.ytp-skip-ad-button,.ytp-ad-skip-button,.ytp-ad-skip-button-modern{opacity:1!important;background:#2b3244!important;color:#fff!important;border-radius:12px!important}';
  const deck = () => { try { const d = Y.frame.contentDocument, p = d.querySelector('#movie_player'); return p && p.playVideo && p.getVideoData ? p : null; } catch (e) { return null; } };
  // When YouTube lets people skip an ad, its own Skip button shows above the bar. Nothing else of the player ever does.
  function offer(b) {
    const box = Y.box; if (!box || (!b && !Y.skip)) return; Y.skip = !!b; clearTimeout(box.tm);
    if (!b) {      // for a moment the empty place still catches clicks, so a late press doesn't land on the song underneath
      box.classList.replace('on', 'gone'); box.tm = setTimeout(() => { box.classList.remove('gone'); box.inert = true; box.style.cssText = ''; if (box.firstChild) box.firstChild.style.cssText = ''; }, 700); return;
    }
    const r = b.getBoundingClientRect(); box.inert = false; box.classList.remove('gone'); box.classList.add('on'); box.style.cssText = 'width:' + r.width + 'px;height:' + r.height + 'px'; Y.frame.style.left = -r.left + 'px'; Y.frame.style.top = -r.top + 'px';
  }
  const keys = () => { try { const m = Y.frame.contentWindow.navigator.mediaSession; m.setActionHandler('nexttrack', () => skip(1)); m.setActionHandler('previoustrack', () => skip(-1)); } catch (e) {} };   // the keyboard's music keys
  function tube(x) {
    if (!Y.box) { launch('music'); if (!Y.box) return; } offer(null);
    Y.want = x.yt; Y.hold = false; Y.paused = true; Y.ad = false; Y.t = 0; Y.d = x.d; Y.begun = Date.now(); Y.ended = Y.heard = false;
    const p = deck();
    if (p) { Y.asked = Date.now(); p.loadVideoById(x.yt); }
    else if (!Y.frame || Y.failed) {
      Y.failed = false; const mine = ++Y.serial, f = W.host().frame('YouTube player'); f.tabIndex = -1; Y.box.replaceChildren(f); Y.frame = f; Y.asked = Date.now();
      W.host().openPage(f, 'https://www.youtube.com/watch?v=' + x.yt, () => mine === Y.serial).catch(e => { if (mine === Y.serial) { Y.failed = true; sorry('YouTube didn’t open. Press play to try again.'); } });
    }
    clearInterval(Y.tm); Y.tm = setInterval(watch, 250);
  }
  const sorry = text => { P.busy = false; P.error = text; tell('state'); };
  function watch() {
    if (!P.now || !P.now.yt || !Y.frame) return clearInterval(Y.tm);
    const p = deck(), now = Date.now();
    if (!p) { if (now - Y.begun > 30000 && !P.error) { Y.failed = true; sorry('YouTube is taking too long. Press play to try again.'); } return; }
    const d = Y.frame.contentDocument, v = p.querySelector('video'), was = Y.paused + ' ' + Y.ad + ' ' + P.busy + P.error;
    if (!d.getElementById('noctis-look')) { const s = d.createElement('style'); s.id = 'noctis-look'; s.textContent = LOOK; (d.head || d.documentElement).append(s); }
    const id = (p.getVideoData() || {}).video_id, state = p.getPlayerState(); Y.ad = p.classList.contains('ad-showing');
    if (id !== Y.want) { if (Y.ended) { if (state !== 2) p.pauseVideo(); return; } if (now - Y.asked > 2500) { Y.asked = now; p.loadVideoById(Y.want); } return; }
    const ok = p.getPlayerResponse && (p.getPlayerResponse() || {}).playabilityStatus;
    if (ok && ok.status && ok.status !== 'OK' && now - Y.asked > 2000) { if (!P.error) sorry(/bot/i.test(ok.reason || '') ? 'YouTube wants a sign-in on this proxy server right now. Try again later, or play the radio.' : ok.reason || 'YouTube won’t play this one here.'); return; }
    const vol = Math.round(S.vol); if (Math.abs(p.getVolume() - vol) > 1) p.setVolume(vol); if (vol && p.isMuted()) p.unMute();
    if (Y.ad) { Y.paused = !v || v.paused; Y.t = v ? v.currentTime : 0; Y.d = v && isFinite(v.duration) ? v.duration : 0; }
    else { Y.paused = state !== 1 && state !== 3; Y.t = p.getCurrentTime() || 0; Y.d = p.getDuration() || P.now.d; }
    offer(Y.ad ? [...d.querySelectorAll('.ytp-skip-ad-button,.ytp-ad-skip-button,.ytp-ad-skip-button-modern')].find(q => q.offsetParent && q.getBoundingClientRect().width > 20) : null);
    if (!Y.ad && state === 1 && Y.t > .2 && !Y.heard) { Y.heard = true; keys(); setTimeout(keys, 3000); }
    if (!Y.ad && state === 0 && Y.heard) { if (Y.ended) return; Y.ended = true; Y.paused = true; if (M().repeat === 2) { Y.ended = false; Y.asked = now; p.seekTo(0, true); p.playVideo(); } else if (after(1) >= 0) skip(1); else { p.pauseVideo(); tell('state'); } return; }
    if (Y.paused && !Y.hold && !Y.ended && now - Y.asked > 1200) { Y.asked = now; p.playVideo(); }
    else if (!Y.ad && state === 2 && Y.hold === false && now - Y.asked > 1000) Y.hold = true;
    P.busy = !Y.hold && Y.paused; if (!Y.paused) P.error = '';
    if (was !== Y.paused + ' ' + Y.ad + ' ' + P.busy + P.error) tell('state'); tell('time');
  }
  const resting = () => P.now && P.now.yt ? Y.paused : el.paused, where = () => P.now && P.now.yt ? Y.t : el.currentTime, length = () => P.now && P.now.yt ? Y.d || P.now.d : P.now ? P.now.d : 0;
  media.add({ get paused() { return !(P.now && P.now.yt) || Y.paused; }, set volume(v) { const p = Y.frame && deck(); if (p) { p.setVolume(Math.round(v * 100)); if (v) p.unMute(); } } });
  function quiet() { clearInterval(Y.tm); Y.want = ''; const p = Y.frame && deck(); if (p) p.pauseVideo(); Y.paused = true; offer(null); }

  async function start(x, from) {
    const mine = ++serial; P.now = x; P.busy = true; P.error = '';
    if (grab) grab.stop();
    if (x.yt) {
      if (ahead) { ahead.stop(); ahead = null; } el.pause(); const m = M(); m.recent = [slim(x)].concat(m.recent.filter(r => r.id !== x.id)).slice(0, 50); save();
      tube(x); tell('song'); session(); return;
    }
    quiet();
    grab = ahead && ahead.x.id === x.id && !ahead.err && !from ? ahead : new Grab(x); if (ahead && ahead !== grab) ahead.stop(); ahead = null;
    const m = M(); m.recent = [slim(x)].concat(m.recent.filter(r => r.id !== x.id)).slice(0, 50); save();
    if (el.src) URL.revokeObjectURL(el.src);
    tell('song'); session();
    setTimeout(() => { if (mine === serial && P.busy && !el.currentTime) { grab.stop(); P.busy = false; P.error = x.radio ? 'This station isn’t answering. Try another one.' : 'This song is taking too long. Press play to try again.'; tell('state'); } }, x.radio ? 12000 : 25000);
    try {
      if (canStream) await feed(x, grab, mine, from); else {
        if (x.radio) { el.src = x.url; await el.play(); return; }
        const bits = []; for (let i = 0; ; i++) { const b = await grab.piece(i); if (mine !== serial) return; if (!b) break; bits.push(b); }
        el.src = URL.createObjectURL(new Blob(bits, { type: 'audio/mpeg' })); await el.play();
      }
    } catch (e) { if (mine !== serial || e.name === 'AbortError') return; P.busy = false; P.error = e.name === 'NotAllowedError' ? 'Press play to start' : 'This one didn’t play. ' + (x.radio ? 'The station may be off the air.' : 'Try another song.'); tell('state'); }
  }
  async function feed(x, g, mine, from) {
    const ms = new MediaSource(); el.src = URL.createObjectURL(ms);
    await new Promise(ok => ms.addEventListener('sourceopen', ok, { once: true })); if (mine !== serial) return;
    const sb = ms.addSourceBuffer('audio/mpeg'), idle = () => new Promise(ok => sb.updating ? sb.addEventListener('updateend', ok, { once: true }) : ok());
    if (!x.radio && x.d) ms.duration = x.d;
    if (from) el.currentTime = from;
    let going = false;
    for (let i = 0; ; i++) {
      const b = await g.piece(i); if (mine !== serial) return; if (!b) break;
      for (;;) {
        await idle(); if (mine !== serial || ms.readyState !== 'open') return;
        try { sb.appendBuffer(b); break; }
        catch (e) { if (e.name !== 'QuotaExceededError') throw e; if (el.currentTime > 25) { sb.remove(0, el.currentTime - 20); } else await new Promise(ok => setTimeout(ok, 1000)); }
      }
      if (!going && i >= 1) { going = true; el.play().catch(e => { if (mine === serial && e.name === 'NotAllowedError') { P.busy = false; P.error = 'Press play to start'; tell('state'); } }); }
    }
    await idle(); if (mine !== serial) return;
    if (ms.readyState === 'open') ms.endOfStream(); if (!going) await el.play();
    if (x.radio) throw new Error('ended');
    const n = P.q[after(1)]; if (n && n.id !== x.id && !n.radio && !n.yt) ahead = new Grab(n);
  }
  function after(by) { const m = M(), n = P.at + by; return n >= 0 && n < P.q.length ? n : m.repeat === 1 && P.q.length ? (n + P.q.length) % P.q.length : -1; }
  function playFrom(list, i) { P.q = list.slice(); P.at = i; if (M().shuffle && !list[i].radio) { const first = P.q.splice(i, 1)[0]; for (let k = P.q.length - 1; k > 0; k--) { const r = Math.floor(Math.random() * (k + 1)); [P.q[k], P.q[r]] = [P.q[r], P.q[k]]; } P.q.unshift(first); P.at = 0; } start(P.q[P.at]); }
  function skip(by) { if (by < 0 && where() > 4 && P.now && !P.now.radio) { jump(0); return; } const n = after(by); if (n < 0) return; P.at = n; start(P.q[n]); }
  function jump(to) {
    if (P.now.yt) { const p = deck(); if (p && !Y.ad) { Y.t = to; Y.ended = false; p.seekTo(to, true); if (!Y.hold) p.playVideo(); } return; }
    const b = el.buffered; if (b.length && to < b.start(0) - .1) start(P.now, to); else el.currentTime = to;
  }
  function toggle() { if (!P.now) return;
    if (P.now.yt) { const p = Y.frame && deck(); if (P.error || !Y.frame) return start(P.now); if (!p) return; if (Y.paused) { Y.hold = false; Y.asked = Date.now(); if (Y.ended) { Y.ended = false; p.seekTo(0, true); } p.playVideo(); } else { Y.hold = true; p.pauseVideo(); } setTimeout(watch, 40); return; }
    if (P.error || !el.src) return start(P.now); if (el.paused) { if (P.now.radio) start(P.now); else el.play(); } else { el.pause(); if (P.now.radio && grab) { serial++; grab.stop(); } } }
  const liked = x => M().liked.some(l => l.id === x.id);
  function like(x) { const m = M(), had = liked(x); m.liked = had ? m.liked.filter(l => l.id !== x.id) : [slim(x)].concat(m.liked); save(); tell('likes'); return !had; }
  el.addEventListener('ended', () => { if (!P.now || P.now.yt) return; if (M().repeat === 2 && P.now) { el.currentTime = 0; el.play(); } else skip(1); tell('state'); });
  el.addEventListener('playing', () => { if (!P.now || P.now.yt) return; P.busy = false; P.error = ''; tell('state'); }); el.addEventListener('waiting', () => { if (!P.now || P.now.yt) return; P.busy = true; tell('state'); }); el.addEventListener('pause', () => tell('state')); el.addEventListener('timeupdate', () => { if (P.now && !P.now.yt) tell('time'); });
  function session() {
    const s = navigator.mediaSession, x = P.now; if (!s || !window.MediaMetadata) return;
    s.metadata = new MediaMetadata({ title: x.t, artist: x.a, album: 'Noctis Music' }); cover(x).then(u => { if (u && P.now === x) s.metadata = new MediaMetadata({ title: x.t, artist: x.a, album: 'Noctis Music', artwork: [{ src: u, sizes: '480x480' }] }); });
    [['play', toggle], ['pause', toggle], ['nexttrack', () => skip(1)], ['previoustrack', () => skip(-1)]].forEach(([k, f]) => { try { s.setActionHandler(k, f); } catch (e) {} });
  }
  // The card in quick settings.
  W.nowPlaying = () => {
    if (!P.now) return null; const card = h('div.m-mini', { onclick: () => launch('music') }); let shown = false;
    const draw = what => {
      if (what === 'time') return; if (shown && !card.isConnected) return fans.delete(draw); shown = card.isConnected; const x = P.now;
      fill(card, sleeve(x), h('span', {}, h('b', { text: x.t }), h('small', { text: P.error || (x.yt && Y.ad ? 'YouTube ad, then your song' : x.a) })), tool('prev', 'Previous', () => skip(-1)), tool(resting() ? 'play' : 'pause', 'Play or pause', toggle), tool('next', 'Next', () => skip(1)));
    };
    draw(); fans.add(draw); return card;
  };

  // ---------- The window ----------
  app('music', { name: 'Music', single: true, words: 'songs spotify radio playlist listen audio', icon: 'music', run() {
    const win = openWin({ app: 'music', w: 1180, h: 760, minW: 360, minH: 420 }), side = h('nav.m-side'), main = h('div.m-main'), bar = h('div.m-bar'), full = h('div.m-full', { hidden: true });
    const ear = Y.box = h('div.m-ear'); ear.inert = true;
    let at = ['home'], shownAt = 0, seeking = false, raf = 0;
    const find = h('input', { type: 'text', placeholder: 'Songs, artists, radio', 'aria-label': 'Search music', autocomplete: 'off', spellcheck: 'false', oninput: () => { clearTimeout(find.tm); find.tm = setTimeout(() => find.value.trim() ? go('search', find.value.trim()) : go('home'), 350); }, onkeydown: e => { if (e.key === 'Enter') { clearTimeout(find.tm); if (find.value.trim()) go('search', find.value.trim()); } } });
    function nav() {
      const item = (key, name, g, arg, menuFor) => h('button' + (at[0] === key && at[1] === arg ? '.on' : ''), { onclick: () => { find.value = ''; go(key, arg); }, oncontextmenu: menuFor }, glyph(g, 18), h('span', { text: name }));
      fill(side, h('label.w-search', {}, glyph('search', 16), find), item('home', 'Listen now', 'home'), item('radio', 'Radio', 'radio'), item('indie', 'Independent', 'person'), item('liked', 'Liked', 'heart'), item('recent', 'Recently played', 'clock'),
        h('header', {}, h('h4', { text: 'Playlists' }), tool('plus', 'New playlist', () => make(), 15)), M().lists.map((l, i) => item('list', l.name, 'list', i, e => { e.preventDefault(); menu(e.clientX, e.clientY, [{ t: 'Rename', i: 'rename', run: async () => { const n = await promptBox('Rename playlist', l.name, 'Name'); if (n && n.trim()) { l.name = n.trim().slice(0, 50); save(); nav(); draw(); } } }, { t: 'Delete', i: 'trash', run: async () => { if (await confirmBox('Delete “' + l.name + '”?', 'The playlist goes away. Your liked songs stay.', 'Delete')) { M().lists.splice(i, 1); save(); go('home'); } } }]); })),
        h('small', { text: 'Songs from YouTube' }));
    }
    async function make(x) { const n = await promptBox('New playlist', '', 'Name'); if (!n || !n.trim()) return; M().lists.push({ name: n.trim().slice(0, 50), songs: x ? [slim(x)] : [] }); save(); nav(); if (x) notify({ title: 'Added to ' + n.trim(), text: x.t, app: 'music', from: 'Music' }); else go('list', M().lists.length - 1); }
    function go(...to) { at = to; nav(); draw(); if (to[0] === 'search') find.focus(); }
    const more = (e, x, list, i) => { e.preventDefault(); menu(e.clientX, e.clientY, [{ t: 'Play', i: 'play', run: () => playFrom(list, i) }, { t: 'Play next', i: 'next', off: !P.now, run: () => { P.q.splice(P.at + 1, 0, x); tell('queue'); } }, { t: 'Add to queue', i: 'list', off: !P.now, run: () => { P.q.push(x); tell('queue'); } }, '-', { t: liked(x) ? 'Remove from Liked' : 'Like', i: 'heart', run: () => like(x) }, { t: 'Add to playlist', i: 'plus', sub: [...M().lists.map(l => ({ t: l.name, i: 'list', run: () => { if (!l.songs.some(s => s.id === x.id)) l.songs.push(slim(x)); save(); } })), { t: 'New playlist', i: 'plus', run: () => make(x) }] },
      at[0] === 'list' && { t: 'Remove from this playlist', i: 'trash', run: () => { const l = M().lists[at[1]]; l.songs = l.songs.filter(s => s.id !== x.id); save(); draw(); } }, (x.by || x.yt) && '-', (x.by || x.yt) && { t: 'More by ' + x.a.slice(0, 24), i: 'person', run: () => x.yt ? go('mix', x.a.split(/ & |, /)[0], x.a.split(/ & |, /)[0]) : go('artist', x.by, x.a) }, x.yt && { t: 'Open on YouTube', i: 'globe', run: () => launch('browser', 'https://www.youtube.com/watch?v=' + x.yt) }]); };
    const mark = (n, x) => { n.dataset.id = x.id; if (P.now && P.now.id === x.id) n.classList.add('now'); return n; };
    function rows(list, o) {
      return h('div.m-rows', {}, list.map((x, i) => mark(h('div.m-row', { tabindex: '0', onclick: () => P.now && P.now.id === x.id ? toggle() : playFrom(list, i), onkeydown: e => { if (e.key === 'Enter') playFrom(list, i); }, oncontextmenu: e => more(e, x, list, i) }, h('span.m-n', {}, h('b', { text: i + 1 }), glyph('play', 15), h('i.m-eq', {}, h('i'), h('i'), h('i'))), sleeve(x), h('span.m-name', {}, h('b', { text: x.t }), h('small', { text: x.al ? x.a + ', ' + x.al : x.a })), (() => { const b = tool('heart', 'Like', () => b.classList.toggle('on', like(x))); b.classList.toggle('on', liked(x)); return b; })(), h('time', { text: clock(x.d) }), tool('more', 'More', e => more(e, x, list, i))), x)));
    }
    const chart = list => h('div.m-chart', {}, list.map((x, i) => mark(h('button', { onclick: () => P.now && P.now.id === x.id ? toggle() : playFrom(list, i), oncontextmenu: e => more(e, x, list, i) }, sleeve(x), h('em', { text: i + 1 }), h('span.m-name', {}, h('b', { text: x.t }), h('small', { text: x.a }))), x)));
    const section = (name, body, all) => h('section', {}, h('header', {}, h('h2', { text: name }), all && h('button', { text: 'See all', onclick: all })), body);
    const shelf = kids => h('div.m-shelf', {}, kids);
    const waves = () => WAVES.map(([n, tag, a, b]) => h('button.m-tile', { style: { '--a': a, '--b': b }, onclick: () => go('wave', tag, n) }, glyph('radio', 26), h('b', { text: n })));
    const genres = () => GENRES.map(([n, a, b]) => h('button.m-tile', { style: { '--a': a, '--b': b }, onclick: () => go('genre', n) }, h('b', { text: n.replace('/', ' / ') })));
    const bones = () => h('div.m-bones', {}, [...Array(8)].map(() => h('i')));
    const soon = (job, make1) => { const spot = h('div', {}, bones()); job.then(l => spot.replaceWith(make1(l)), e => fill(spot, h('p.w-empty', {}, h('span', { text: 'This didn’t load. ' + (/wisp|proxy/i.test(e.message) ? 'The proxy isn’t connected.' : 'Check your connection.') }), h('button.w-btn', { text: 'Try again', onclick: draw })))); return spot; };
    function head(name, note, list, c) { return h('div.m-head', { style: { '--c': c || 'var(--acc)' } }, h('div', {}, h('h1', { text: name }), h('p', { text: note }), list && list.length > 0 && h('div', {}, h('button.w-btn.pri', { onclick: () => playFrom(list, 0) }, glyph('play', 17), 'Play'), list.length > 2 && !list[0].radio && h('button.w-btn', { onclick: () => { M().shuffle = true; save(); playFrom(list, Math.floor(Math.random() * list.length)); paint(); } }, glyph('shuffle', 17), 'Shuffle')))); }
    function draw() {
      const mine = ++shownAt, [key, arg, name] = at; main.scrollTop = 0;
      const page = (title, job, c, none) => { fill(main, head(title, 'Loading…', null, c), bones()); job.then(l => { if (mine === shownAt) fill(main, head(title, l.length ? l.length + (l[0].radio ? ' stations' : l.length === 1 ? ' song' : ' songs') : none || 'Nothing here yet.', l, c), rows(l)); }, e => { if (mine === shownAt) fill(main, head(title, 'This didn’t load.', null, c), h('p.w-empty', {}, h('span', { text: e.message }), h('button.w-btn', { text: 'Try again', onclick: draw }))); }); };
      if (key === 'genre') { const g = GENRES.find(x => x[0] === arg); return page(arg.replace('/', ' / '), songs('/tracks/trending?time=month&limit=60&genre=' + encodeURIComponent(arg)), g[1]); }
      if (key === 'wave') return page(name + ' radio', stations('&tagExact=false&tag=' + encodeURIComponent(arg), 60), WAVES.find(x => x[1] === arg)[2]);
      if (key === 'artist') return page(name, songs('/users/' + arg + '/tracks?limit=60&sort=plays'));
      if (key === 'set') return page(name, songs('/playlists/' + arg + '/tracks'), '#5b62d6');
      if (key === 'liked') return page('Liked', Promise.resolve(M().liked.map(whole)), '#d04a7c', 'Press the heart on a song to keep it here.');
      if (key === 'recent') return page('Recently played', Promise.resolve(M().recent.map(whole)), '#3577d4', 'Songs you play show up here.');
      if (key === 'list') { const l = M().lists[arg]; return l ? page(l.name, Promise.resolve(l.songs.map(whole)), '#2f9468', 'Right-click any song and choose Add to playlist.') : go('home'); }
      if (key === 'mix') { const g = MOODS.find(x => x[1] === arg); return page(name, hits(arg, 40), g ? g[2] : '#5b62d6'); }
      if (key === 'part') return page(arg, front().then(l => (l.find(x => x.name === arg) || { list: [] }).list), '#dd7f2d');
      if (key === 'indie') return fill(main, head('Independent', 'Full songs artists share on Audius, without ads', null, '#2f9468'), section('Trending this week', soon(songs('/tracks/trending?time=week&limit=100'), l => chart(l.slice(0, 12))), () => go('top')), section('Playlists', lists()), section('By sound', h('div.m-tiles', {}, genres())));
      if (key === 'top') return page('Trending this week', songs('/tracks/trending?time=week&limit=100'), '#dd7f2d');
      if (key === 'radio') return fill(main, head('Radio', 'Live stations from around the world', null, '#3577d4'), section('Pick a wave', h('div.m-tiles', {}, waves())), section('Most played right now', soon(stations('', 30), rows)));
      if (key === 'search') {
        const q = encodeURIComponent(arg), none = what => h('p.w-empty', { text: 'No ' + what + ' match “' + arg + '”.' });
        return fill(main, section('Songs', soon(hits(arg, 30), l => l.length ? rows(l) : none('songs'))), section('Radio', soon(stations('&name=' + q, 8), l => l.length ? rows(l) : none('stations'))), section('Independent artists', soon(songs('/tracks/search?limit=10&query=' + q), l => l.length ? rows(l) : none('songs'))));
      }
      const hour = new Date().getHours(), hi = hour < 5 ? 'Up late' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening', again = M().recent.slice(0, 8).map(whole);
      const cards = l => shelf(l.map((x, i) => mark(h('button.m-card', { onclick: () => P.now && P.now.id === x.id ? toggle() : playFrom(l, i), oncontextmenu: e => more(e, x, l, i) }, sleeve(x), h('b', { text: x.t }), h('small', { text: x.a })), x)));
      const banner = l => { const x = l[new Date().getDate() % l.length], b = h('div.m-hero', {}, sleeve(x), h('div', {}, h('small', { text: 'Popular right now' }), h('h2', { text: x.t }), h('p', { text: x.a }), h('div', {}, h('button.w-btn.pri', { onclick: () => playFrom(l, l.indexOf(x)) }, glyph('play', 17), 'Play'), h('button.w-btn', { onclick: () => like(x) }, glyph('heart', 17), 'Like')))); shade(x).then(c => b.style.setProperty('--c', c)); return b; };
      const rest = [section('Live radio', shelf(waves()), () => go('radio')), section('Moods', h('div.m-tiles', {}, MOODS.map(([n, q, a, b]) => h('button.m-tile', { style: { '--a': a, '--b': b }, onclick: () => go('mix', q, n) }, h('b', { text: n })))))];
      const feed = h('div', {}, bones());
      fill(main, h('h1.m-hi', { text: hi + (S.name && S.name !== 'User' ? ', ' + S.name : '') }), feed);
      front().then(l => { if (!l.length) throw new Error('empty'); return l; }).then(l => { if (mine !== shownAt) return; const [top, ...more1] = l, look = x => section(x.name, cards(x.list), () => go('part', x.name));
        fill(feed, banner(top.list), again.length > 2 && section('Jump back in', cards(again), () => go('recent')), section(top.name, chart(top.list.slice(0, 9)), () => go('part', top.name)), more1.slice(0, 3).map(look), rest, more1.slice(3).map(look)); nowMarks(); },
      () => { if (mine !== shownAt) return;      // the song list is down: independent artists and radio still work
        fill(feed, h('div.m-else', {}, h('span', {}, h('b', { text: 'The main song list isn’t answering' }), h('small', { text: 'Radio and independent artists still play.' })), h('button.w-btn', { text: 'Try again', onclick: draw })), again.length > 2 && section('Jump back in', cards(again), () => go('recent')), section('Independent artists', soon(songs('/tracks/trending?time=week&limit=100'), x => chart(x.slice(0, 9))), () => go('indie')), rest[0]); });
    }
    const nowMarks = () => win.el.querySelectorAll('[data-id]').forEach(n => n.classList.toggle('now', !!P.now && n.dataset.id === P.now.id));
    const lists = () => soon(ask(API + '/playlists/trending?limit=12&app_name=Noctis').then(j => j.data.map(p => ({ id: p.id, t: p.playlist_name, a: p.user.name, n: p.track_count, pic: p.artwork && p.artwork['480x480'], alt: (p.artwork && p.artwork.mirrors) || [] }))), l => shelf(l.map(p => h('button.m-card', { onclick: () => go('set', p.id, p.t) }, sleeve(p), h('b', { text: p.t }), h('small', { text: p.n + ' songs by ' + p.a })))));

    // ----- Bar and full view -----
    const seek = () => { const i = h('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'Position', onpointerdown: () => { seeking = true; }, oninput: () => { i.style.setProperty('--v', i.value / 10 + '%'); }, onchange: () => { seeking = false; if (P.now && !P.now.radio) { jump(Math.min(i.value / 1000 * length(), length() - 1)); } } }); return i; };
    const parts = [];
    function controls(big) {
      const m = M(), p = { pos: seek(), a: h('time', { text: '0:00' }), b: h('time', { text: '' }), play: h('button.m-play', { 'aria-label': 'Play or pause', onclick: toggle }), sh: tool('shuffle', 'Shuffle', () => { m.shuffle = !m.shuffle; save(); paint(); }, big ? 20 : 17), re: tool('loop', 'Repeat', () => { m.repeat = (m.repeat + 1) % 3; save(); paint(); }, big ? 20 : 17) };
      parts.push(p); return h('div.m-ctl', {}, h('div', {}, p.sh, tool('prev', 'Previous', () => skip(-1), big ? 26 : 20), p.play, tool('next', 'Next', () => skip(1), big ? 26 : 20), p.re), h('div.m-seek', {}, p.a, p.pos, p.b));
    }
    function build() {
      parts.length = 0; const x = P.now; bar.hidden = !x; if (!x) return;
      const love = tool('heart', 'Like', () => like(x)), vol = h('input', { type: 'range', min: 0, max: 100, value: S.vol, 'aria-label': 'Volume', style: { '--v': S.vol + '%' }, oninput: () => { vol.style.setProperty('--v', vol.value + '%'); set({ vol: Number(vol.value) }); } }); love.classList.toggle('on', liked(x));
      fill(bar, h('div.m-now', { onclick: () => open(true) }, sleeve(x), h('span.m-name', {}, h('b', { text: x.t }), h('small', { text: x.a })), love), controls(), h('div.m-end', {}, tool('list', 'Queue', () => open(true)), glyph('vol', 17), vol, tool('full', 'Full view', () => open(true), 16)));
      if (!full.hidden) fillFull(); shade(x).then(c => { if (P.now === x) win.body.style.setProperty('--now', c); }); paint();
    }
    function fillFull() {
      const x = P.now, pic = sleeve(x, '.m-big'), wave = h('canvas.m-wave', { width: 640, height: 90 }), list = h('div.m-queue');
      const love = tool('heart', 'Like', () => like(x), 22); love.classList.toggle('on', liked(x));
      fill(list, h('h3', { text: 'Up next' }), P.q.slice(P.at + 1, P.at + 40).map((q, i) => h('button', { onclick: () => { P.at += i + 1; start(P.q[P.at]); } }, sleeve(q), h('span.m-name', {}, h('b', { text: q.t }), h('small', { text: q.a })))), P.at + 1 >= P.q.length && h('p', { text: x.radio ? 'Live radio keeps playing.' : 'This is the last song in the queue.' }));
      fill(full, h('div.m-back', {}, x.pic && (() => { const i = h('img', { alt: '' }); cover(x).then(u => { i.src = u; }); return i; })()), tool('down', 'Close full view', () => open(false), 22), h('div.m-stage', {}, pic, h('div.m-title', {}, h('span', {}, h('h1', { text: x.t }), h('p', { text: x.a })), love), !x.yt && wave, controls(true)), list);
      if (!x.yt) draw2(wave);
    }
    let nodes = null;
    function draw2(c) {           // bars that follow the sound
      cancelAnimationFrame(raf); const g = c.getContext('2d');
      try { if (!nodes && canStream) { const ac = W.audio(), src = ac.createMediaElementSource(el), an = ac.createAnalyser(); an.fftSize = 128; an.smoothingTimeConstant = .82; src.connect(an).connect(ac.destination); nodes = el.noctisNodes = an; } } catch (e) {}
      nodes = nodes || el.noctisNodes; const d = new Uint8Array(64);
      (function step() { if (!c.isConnected || full.hidden) return; raf = requestAnimationFrame(step); if (nodes) nodes.getByteFrequencyData(d); g.clearRect(0, 0, 640, 90); g.fillStyle = '#ffffffd9'; for (let i = 0; i < 48; i++) { const v = Math.max(3, d[i] / 255 * 86); g.beginPath(); g.roundRect(i * 13.4 + 2, 45 - v / 2, 7, v, 3.5); g.fill(); } })();
    }
    function open(on) { if (!P.now) return; full.hidden = !on; if (on) { build(); play(full, [{ opacity: 0 }, { opacity: 1 }], 260); } else { cancelAnimationFrame(raf); build(); } }
    function paint() {
      const m = M(), yt = P.now && P.now.yt, on = !resting() && !P.error; win.el.classList.toggle('playing', on && !P.busy);
      parts.forEach(p => { fill(p.play, P.busy && !P.error ? h('i.m-wait') : glyph(on ? 'pause' : 'play', 22)); p.sh.classList.toggle('on', m.shuffle); p.re.classList.toggle('on', m.repeat > 0); p.re.dataset.one = m.repeat === 2 ? '1' : ''; p.pos.disabled = !P.now || P.now.radio || (yt && Y.ad); });
      win.el.querySelectorAll('[data-id]').forEach(n => n.classList.toggle('now', !!P.now && n.dataset.id === P.now.id)); const e = bar.querySelector('.m-name small'); if (e && P.now) { e.textContent = P.error || (yt && Y.ad ? 'YouTube ad, then your song' : P.now.a); e.title = e.textContent; e.classList.toggle('bad', !!P.error); } time();
      win.setTitle(P.now && on ? P.now.t : 'Music');
    }
    function time() { const x = P.now; if (!x) return; parts.forEach(p => { if (!seeking) { const v = x.radio || !length() ? 0 : where() / length() * 1000; p.pos.value = v; p.pos.style.setProperty('--v', v / 10 + '%'); } p.a.textContent = clock(where()); p.b.textContent = clock(x.radio ? Infinity : length()); }); }
    const fan = w => w === 'time' ? time() : w === 'song' || w === 'queue' ? build() : w === 'likes' ? (build(), at[0] === 'liked' && draw()) : paint();
    fans.add(fan);
    win.dispose = () => { fans.delete(fan); cancelAnimationFrame(raf); clearInterval(Y.tm); Y.serial++; if (Y.frame) Y.frame.remove(); Y.frame = Y.box = null; Y.skip = false; Y.paused = true; if (!el.paused) { serial++; if (grab) grab.stop(); el.pause(); } };
    win.el.addEventListener('keydown', e => { if (e.target.closest('input,button,.m-row')) return; if (e.code === 'Space') { e.preventDefault(); toggle(); } });
    win.body.append(h('div.m-app', {}, side, main, bar, full, ear)); nav(); draw(); build(); W.host().warm('https://www.youtube.com/');
    return win;
  } });
})();
