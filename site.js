(() => {
  'use strict';

  /* Solar settings.
     engine  URL of the engine bundle: the app's own Solar renderer compiled for the browser, an ES module that
             defines KchoalSolar. Empty: the still stays.
     worlds  Five planets with three example effects shown per world. */
  const SITE = {
    engine: 'assets/engine/kchoalweb.mjs',
    worlds: [
      { id: 'earth', name: 'Verda', free: true, count: 10, fx: ['Fire', 'Blossom', 'Ocean'] },
      { id: 'pandora', name: 'Pandora', free: false, count: 11, fx: ['Fireflies', 'Jelly', 'Snow'] },
      { id: 'voltara', name: 'Voltara', free: false, count: 10, fx: ['Lightning', 'Plume', 'Gravity'] },
      { id: 'inkari', name: 'Inkari', free: false, count: 11, fx: ['Watercolor', 'Ink', 'Silk'] },
      { id: 'jolla', name: 'Jolla', free: false, count: 8, fx: ['Confetti', 'Pixel', 'Gold'] },
    ],
  };

  /* Static preview mode keeps the still image and leaves links in place. */
  const PREVIEW = !!window.KM_PREVIEW;

  const page = document.querySelector('.page'); if (!page) return;
  const root = document.documentElement;
  const mqReduced = matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = mqReduced.matches;

  /* Language: English first, German on request. The choice travels in the address (?lang=de), nothing is stored. */
  const sndBtn = document.getElementById('sound-toggle');
  const langListeners = [];
  const withLang = (href, l) => { try { const u = new URL(href, location.href); if (l === 'de') u.searchParams.set('lang', 'de'); else u.searchParams.delete('lang'); return u.pathname + u.search + u.hash; } catch (e) { return href; } };
  const setLang = (l, user) => {
    const changed = page.dataset.lang !== l;
    const keepRootLang = page.classList.contains('legal-document') && document.querySelector('main')?.lang === 'de';
    if (!keepRootLang) root.lang = l;
    page.dataset.lang = page.lang = l;
    document.querySelectorAll('.lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === l)));
    if (sndBtn) sndBtn.setAttribute('aria-label', l === 'de' ? 'Ton' : 'Sound');
    document.querySelectorAll('a[data-keep-lang],a[href^="/impressum"]').forEach(a => a.setAttribute('href', withLang(a.getAttribute('href'), l)));
    document.querySelectorAll('a[href^="/privacy"]').forEach(a => {
      if (!a.dataset.origHref) a.dataset.origHref = a.getAttribute('href');
      if (a.dataset.origHref === '/privacy') a.setAttribute('href', l === 'de' ? '/privacy#deutsch' : '/privacy');
    });
    if (user && !PREVIEW) { try { history.replaceState(history.state, '', withLang(location.href, l)); } catch (e) {} }
    if (user && changed) langListeners.forEach(fn => fn(l));
    if (user && page.classList.contains('legal-document') && document.getElementById('deutsch')) {
      const section = l === 'de' ? '#deutsch' : '';
      try {history.replaceState(history.state,'',location.href.split('#')[0] + section);} catch (e) {}
      if (section) document.getElementById('deutsch').scrollIntoView();
      else window.scrollTo(0,0);
    }
  };
  /* English-only while the EN/DE switcher is hidden (privacy.html and impressum.html keep German inline). */
  setLang('en', false);

  /* Start page. The sky is the page and nothing scrolls. One view shows at a time: `home`, one of the five worlds or
     another place the model can hold (shown while the model holds it), or one of the three views of text from the
     menu. */
  const home = document.querySelector('.home'), views = document.getElementById('views');
  let canvas = document.getElementById('kchoal-solar');
  const sections = page.querySelector('.menu, .chapter-nav');
  let setMenu, menuToggle;
  if (sections) {
    sections.id = 'sections';
    sections.insertAdjacentHTML('beforebegin', `<button class="menu-toggle" type="button" aria-controls="sections" aria-expanded="false">
      <span class="sr" lang="en">Menu</span><span class="sr" lang="de">Menü</span>
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
        <path d="M3 5.5h18M3 12h18M3 18.5h18"/><path d="M5 5l14 14M5 19 19 5"/>
      </svg>
    </button>`);
    menuToggle = page.querySelector('.menu-toggle');
    const compact = matchMedia('(max-width:959px)');
    setMenu = function(open) {
      page.classList.toggle('menu-open', open);
      menuToggle.setAttribute('aria-expanded', String(open));
      for (const layer of [views, page.querySelector('.worlds'), page.querySelector('.sky')]) {
        if (layer) layer.inert = open;
      }
    };
    menuToggle.addEventListener('click', () => setMenu(!page.classList.contains('menu-open')));
    compact.addEventListener('change', () => setMenu(false));
    page.addEventListener('click', e => {
      if (page.classList.contains('menu-open') && e.target.closest('a')) {
        setMenu(false);
        if (!e.detail) menuToggle.focus();
      }
    }, true);
    addEventListener('popstate', () => setMenu(false));
    if (!home) page.addEventListener('keydown', e => {
      if (e.key === 'Escape' && page.classList.contains('menu-open')) {
        setMenu(false);
        menuToggle.focus();
      }
    });
  }
  if (home && views && canvas) {
    const READ = ['app', 'music', 'hand', 'studio'];
    const demo = home.querySelector('#lab') ? window.createWorkshop(home, mqReduced) : null;
    if (demo) READ.push('lab', 'my-sun');
    const workshop = v => v === 'lab' || v === 'my-sun';
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    /* A world's effects are written into the sky as the app names an effect on the globe: each name in the effect's
       own color (assets/st/e-*.svg). They come in one after the other when the view opens. The plain list is for
       screen readers. */
    const effectSlug = name => 'e-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const nameImg = (n, alt) => `<img class="st" data-src="assets/st/${effectSlug(n)}.svg" alt="${alt ? esc(n) : ''}">`;
    /* Effect sample recordings from window.KCHOAL_SAMPLES (assets/preview/effects/catalog.js). Only a name with a
       recording becomes a button; every other name stays text. */
    const SAMPLES = (() => {
      const list = window.KCHOAL_SAMPLES, ok = Object.create(null);
      if (!list || typeof list !== 'object') return null;
      for (const [name, rel] of Object.entries(list)) {
        if (typeof rel === 'string' && /^assets\/[\w./-]+\.(?:mp4|webm)$/.test(rel) && !rel.includes('..')) ok[name] = rel;
      }
      return Object.keys(ok).length ? ok : null;
    })();
    const sampleSrc = rel => typeof window.localAsset === 'function' ? window.localAsset(rel) : new URL(rel, document.baseURI).href;
    const fxNames = (list, total = list.length) => {
      const remaining = total - list.length;
      const count = remaining > 0 ? `<span class="fx-more">+${remaining}</span>` : '';
      const intro = remaining > 0 ? '<span lang="en">Examples: </span><span lang="de">Beispiele: </span>' : '';
      if (SAMPLES && list.some(n => SAMPLES[n])) {
        const more = remaining > 0 ? `<span class="sr"><span lang="en"> and ${remaining} more</span><span lang="de"> und ${remaining} weitere</span></span>` : '';
        const item = n => SAMPLES[n]
          ? `<button type="button" class="fx-pick" data-fx="${esc(n)}" aria-pressed="false"><svg class="fx-mark" viewBox="0 0 10 10" aria-hidden="true"><path d="M2.6 1.5 8.7 5 2.6 8.5Z" fill="currentColor"/></svg>${nameImg(n)}<span class="sr"><span lang="en">${esc(n)}, play the app recording</span><span lang="de">${esc(n)}, App-Aufnahme abspielen</span></span></button>`
          : `<span class="fx-name">${nameImg(n, true)}</span>`;
        return `<p class="fxs fxs--play"><span class="sr">${intro}</span>${list.map(item).join(' ')}${count.replace('class="fx-more"', 'class="fx-more" aria-hidden="true"')}${more}</p>`;
      }
      return `<p class="fxs" aria-hidden="true">${list.map(n => nameImg(n)).join(' ')}${count}</p><p class="sr">${intro}${list.map(esc).join(', ')}</p>`;
    };
    views.insertAdjacentHTML('beforeend', SITE.worlds.map(w => `
      <section class="view view--sub is-off" data-view="${w.id}" id="w-${w.id}">
        <h2 class="view__title"><img class="st" data-src="assets/st/w-${w.id}.svg" alt="${w.name}"></h2>
        <div class="view__text"><p class="lede" lang="en" data-st="t-world-${w.id}-en">${w.free ? 'On Verda, all ten effects are free.' : w.count + ' effects to discover in the full version.'}</p><p class="lede" lang="de" data-st="t-world-${w.id}-de">${w.free ? 'Alle zehn Effekte auf Verda sind kostenlos.' : w.count + ' Effekte zum Entdecken in der Vollversion.'}</p>${fxNames(w.fx, w.count)}</div>
      </section>`).join(''));
    // The same five for whoever cannot tap the sky: links that only show when the keyboard reaches them.
    home.querySelector('.top').insertAdjacentHTML('afterend', `<nav class="worlds" aria-label="Worlds">${SITE.worlds.map(w => `<a href="#w-${w.id}" data-view="${w.id}">${w.name}</a>`).join('')}</nav>`);
    setLang(page.dataset.lang, false);   // the links written above carry the language too

    let solar = null, wordmark = null, view = null, lastInput = 0, lastBodies = null, onSolarFrame = () => {}, clearFg = () => {}, hideFgNow = () => {}, getActiveBoxes = () => null, refreshPendingTitle = () => {}, all = [...views.querySelectorAll('.view')];
    const viewOf = v => all.find(el => el.dataset.view === v);
    const shown = el => { const l = el.getAttribute('lang'); return !l || l === page.dataset.lang; };

    /* Descriptions for each effect and non-planet Solar place (the Sun, Planet Six, asteroid belt, etc.). */
    const REPORTED = ['sun', 'planet_six', 'asteroid_belt', 'kuiper_archipelago'];
    fetch(new URL('assets/app-texts.json', document.baseURI).href).then(r => r.ok ? r.json() : null).catch(() => null).then(t => {
      if (!t) return;
      // A place says the app's sentence about it: the Sun and Planet Six their tour line, a Solar biome the line of the
      // effect it leads to. A biome whose effect has another name than the place shows that name under it.
      const said = (text, slug) => ['en', 'de'].map(l => `<p class="lede" lang="${l}" data-st="${slug}-${l}">${esc(text[l])}</p>`).join('');
      views.insertAdjacentHTML('beforeend', Object.keys(t.places).filter(key => REPORTED.includes(key)).map(key => {
        const p = t.places[key], ti = p.title, fx = p.effect && t.effects[p.effect];
        const title = ti.en === ti.de ? `<img class="st" data-src="assets/st/p-${key}.svg" alt="${esc(ti.en)}">`
          : `<img class="st" lang="en" data-src="assets/st/p-${key}-en.svg" alt="${esc(ti.en)}"><img class="st" lang="de" data-src="assets/st/p-${key}-de.svg" alt="${esc(ti.de)}">`;
        // the app's effect line has no full stop (it stands under a name there); here it is the view's sentence
        const stop = s => /[.!?]$/.test(s) ? s : s + '.';
        const body = p.body ? said(p.body, `t-p-${key}`) : fx ? said({ en: stop(fx.line.en), de: stop(fx.line.de) }, `t-${effectSlug(p.effect)}`) : '';
        return `<section class="view view--sub is-off" data-view="${key}" id="p-${key}"><h2 class="view__title">${title}</h2>
          <div class="view__text">${body}${p.effect && p.effect !== ti.en ? fxNames([p.effect]) : ''}</div></section>`;
      }).join(''));
      const sun = views.querySelector('#p-sun .view__text');
      if (sun && demo) sun.append(document.getElementById('sun-actions').content.cloneNode(true));
      all = [...views.querySelectorAll('.view')];
      all.forEach(el => { if (!el.classList.contains('is-on')) { el.inert = true; el.classList.add('is-off'); } });
      // the keyboard reaches the places as it reaches the worlds
      home.querySelector('.worlds').insertAdjacentHTML('beforeend', REPORTED.filter(k => t.places[k]).map(k => {
        const ti = t.places[k].title;
        return `<a href="#p-${k}" data-view="${k}"><span lang="en">${esc(ti.en)}</span><span lang="de">${esc(ti.de)}</span></a>`;
      }).join(''));
      if (root.matches('.live, .still')) { prefetch(); prepareAll(); }
    });


    /* Star-written titles come alive as the app's launch intro writes its name (onboarding/IntroParticleView.kt):
       each star flies in from somewhere on the screen and lands in 0.7 s (easeInOutCubic, from half size), the
       letters land left to right over 1.4 s with up to 0.24 s of scatter, a letter's lines fade in over 0.4 s once it
       has landed, and every star twinkles once between full and 40 % brightness, 0.4 + 0.6 |sin(t · f + phase)|, with
       f 0.75 to 2.25 per second, then rests. The title is the same SVG the app's ConstellationWordmark painted, now
       inline. Nothing on the page moves for ever: every frame of an SVG animation is painted on the main thread next to
       the live sky, so stars settle cleanly after opening a view to keep mobile frame pacing smooth. */
    const svgTexts = new Map(), parsedSvgs = new Map(), parsedSentences = new Map();
    const R = Math.random;
    // Separate raw HTTP text fetch (0 ms main-thread XML cost) from parsing so prefetch() never stalls boot!
    const prefetchSvg = src => {
      if (!svgTexts.has(src)) svgTexts.set(src, fetch(new URL(src, document.baseURI).href).then(r => r.ok ? r.text() : null).catch(() => null));
      return svgTexts.get(src);
    };
    const fetchSvg = src => {
      if (parsedSvgs.has(src)) return Promise.resolve(parsedSvgs.get(src)?.cloneNode(true) || null);
      return prefetchSvg(src).then(txt => {
        if (!parsedSvgs.has(src)) {
          const doc = txt && new DOMParser().parseFromString(txt, 'image/svg+xml').documentElement;
          parsedSvgs.set(src, doc && doc.nodeName === 'svg' ? doc : null);
        }
        const ok = parsedSvgs.get(src);
        return ok ? ok.cloneNode(true) : null;
      });
    };
    // Lightweight regex extractor for packed sentence SVGs (assets/st/t-*.svg): 0 DOMParser overhead, <0.05 ms.
    const fetchSentence = src => {
      if (parsedSentences.has(src)) return Promise.resolve(parsedSentences.get(src));
      return prefetchSvg(src).then(txt => {
        if (parsedSentences.has(src)) return parsedSentences.get(src);
        if (!txt) { parsedSentences.set(src, null); return null; }
        const mVb = /viewBox="([^"]+)"/.exec(txt);
        const mSp = /data-sp="([^"]+)"/.exec(txt);
        const mWd = /data-words="([^"]+)"/.exec(txt);
        if (!mVb || !mSp || !mWd) { parsedSentences.set(src, null); return null; }
        const H = +mVb[1].split(/\s+/)[3];
        const sp = +mSp[1];
        const words = mWd[1].split(';').map(p => p.split(',').map(Number));
        const groups = [];
        const re = /<g class="w">([\s\S]*?)<\/g>/g;
        let m;
        while ((m = re.exec(txt))) groups.push(m[1]);
        const data = groups.length === words.length ? { H, sp, words, groups } : null;
        parsedSentences.set(src, data);
        return data;
      });
    };
    const liven = img => {
      if (img.dataset.living) return; img.dataset.living = 1;
      const src = img.getAttribute('src') || img.dataset.src;
      return fetchSvg(src).then(svg => {
        if (!img.isConnected) return;
        if (!svg) { img.src = src; img.classList.add('set'); return; }
        const [, , W, H] = svg.getAttribute('viewBox').split(/\s+/).map(Number);
        // Controlled left-to-right star assembly: stays focused near the title box and lands briskly.
        const delay = x => x / W * .30 + R() * .055;
        const stars = new Map();
        // a star is its halo, body, hot centre and glint (<use data-c>), all on one centre
        [...svg.querySelectorAll('circle, use[data-c]')].forEach(c => {
          const k = c.getAttribute('data-c') || c.getAttribute('cx') + ',' + c.getAttribute('cy');
          if (!stars.has(k)) {
            const s = svg.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'g'), tw = s.cloneNode();
            const [x, y] = k.split(',').map(Number), t = 4 * Math.PI / (6 + R() * 12);
            // about one star in three twinkles (each twinkling star is painted again every frame it does, next to the sky)
            s.setAttribute('class', 's'); tw.setAttribute('class', R() < .3 ? 'tw' : 'tw0'); s.appendChild(tw);
            s.setAttribute('style', `--d:${delay(x).toFixed(3)}s;--fx:${(W / 2 + (R() - .5) * 1.55 * W - x).toFixed(1)}px;--fy:${(H / 2 + (R() - .5) * 4 * H - y).toFixed(1)}px`);
            tw.setAttribute('style', `--t:${t.toFixed(3)}s;--p:${(R() * .6 * t).toFixed(3)}s`);
            c.before(s); stars.set(k, tw);
          }
          stars.get(k).appendChild(c);
        });
        // A letter's lines come in smoothly left-to-right at 25 ms wave granularity as each letter's stars land.
        const groups = new Map();
        svg.querySelectorAll(':scope > path').forEach(p => {
          const xs = (p.getAttribute('d').match(/-?[\d.]+/g) || []).filter((_, i) => i % 2 === 0).map(Number);
          const d = (Math.round((.22 + Math.max(...xs) / W * .32) * 40) / 40).toFixed(3);
          if (!groups.has(d)) {
            const g = svg.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'g');
            g.setAttribute('class', 'e'); g.setAttribute('style', `--d:${d}s`); p.before(g); groups.set(d, g);
          }
          groups.get(d).appendChild(p);
        });
        svg.removeAttribute('width'); svg.removeAttribute('height');
        svg.setAttribute('class', img.className);
        if (img.alt) { svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', img.alt); } else svg.setAttribute('aria-hidden', 'true');
        if (img.hasAttribute('lang')) svg.setAttribute('lang', img.getAttribute('lang'));
        if (img.style.cssText) svg.style.cssText = img.style.cssText;
        const live = document.importNode(svg, true);
        live.dataset.src = src;
        const hostView = img.closest('.view');
        if (hostView && hostView.classList.contains('is-on')) {
          live.classList.add('run');
          hostView.dataset.titleAt = String(performance.now());
        }
        img.replaceWith(live);
        if (hostView && hostView.classList.contains('is-on')) {
          refreshPendingTitle(hostView);
          invalidateLayout(true);
        }
      });
    };
    /* Entrance animations are bound to .run (with `backwards` fill-mode so finished animations auto-GC). Closed views
       strip .run once dissolved out (offTimer), so re-opening a view starts .run immediately with ZERO 2-frame flash
       and ZERO leaked animations across views. After a view's words land (~1.5 s), .stx/.fxs release .run so
       temporary will-change layers return to zero VRAM overhead. */
    const run = el => el.classList.add('run');
    const clearRun = el => el.querySelectorAll('.run, .st-wait').forEach(n => n.classList.remove('run', 'st-wait'));
    let settleRunTimer = 0;
    const scheduleSettleRun = el => {
      clearTimeout(settleRunTimer);
      settleRunTimer = setTimeout(() => {
        if (el.classList.contains('is-on')) el.querySelectorAll('.stx.run, .fxs.run').forEach(n => n.classList.remove('run'));
      }, 1650);
    };
    const replay = (el, forceReset) => {
      const nodes = [...el.querySelectorAll('.view__title svg.st, .stx, .fxs')].filter(n => shown(n) && (!n.closest('[lang]') || shown(n.closest('[lang]'))));
      if (!nodes.length) return;
      if (forceReset) {
        nodes.forEach(n => { n.classList.add('st-wait'); n.classList.remove('run'); });
        requestAnimationFrame(() => {
          nodes.forEach(n => n.classList.remove('st-wait'));
          if (el.classList.contains('is-on')) { nodes.forEach(run); scheduleSettleRun(el); }
        });
      } else {
        nodes.forEach(run);
        scheduleSettleRun(el);
      }
    };
    const titles = el => el.querySelectorAll('.view__title .st').forEach(t => {
      if (t.tagName !== 'IMG' || !shown(t)) return;
      if (reducedMotion) { if (!t.getAttribute('src')) t.src = t.dataset.src; t.classList.add('set'); }
      else liven(t);
    });
    // The lines of a view flow in briskly top to bottom inside ~0.85 s; timings match CSS .stx.run/.small exactly.
    const stagger = el => {
      let t = .12, maxEnd = 0;
      [...el.querySelectorAll('.view__text > *')].filter(c => shown(c) && !c.matches('.sr')).forEach(c => {
        c.style.setProperty('--t', t.toFixed(2) + 's');
        if (c.matches('.fxs')) {
          const n = c.querySelectorAll('img.st').length;
          maxEnd = Math.max(maxEnd, t + .06 + .030 * Math.max(0, n - 1) + .40);
          t += .05 + Math.min(.28, .024 * n);
        } else {
          // Count only active-language words (important for .act wrappers that contain both EN and DE spans).
          const langNodes = [...c.querySelectorAll('[lang]')];
          const scope = langNodes.length ? langNodes.find(shown) : c;
          const wds = scope ? scope.querySelectorAll('.wd').length : 0;
          const wCount = wds || (scope ? scope.textContent.trim().split(/\s+/).filter(Boolean).length : 0);
          const ws = c.matches('.small') ? .010 : .018;
          maxEnd = Math.max(maxEnd, t + Math.max(0, wCount - 1) * ws + .40);
          t += .05 + Math.min(.30, .52 * wCount * ws);
        }
      });
      el.dataset.textDur = String(Math.round(Math.min(1150, Math.max(540, maxEnd * 1000))));
    };

    /* A world's effect names come in one after the other on their own layers. */
    const constellation = el => el.querySelectorAll('.fxs').forEach(box => {
      if (!shown(box)) return;
      const base = .06 + (parseFloat((box.closest('.view__text > *') || box).style.getPropertyValue('--t')) || .34);
      box.querySelectorAll('img.st').forEach((n, k) => {
        n.style.setProperty('--b', (base + k * .030).toFixed(2) + 's');
        if (!n.getAttribute('src')) n.setAttribute('src', n.dataset.src);
      });
      run(box);
    });

    /* Sentences in star-writing, set the way the app's ConstellationTextView sets running text: the words wrap where
       the line is full, the lines are then evened out so the last one is not a lone word, and lines stand 1.6 letter
       heights apart. The words are the app's own drawing (assets/st/t-*.svg: every word in its <g class="w">, where
       the one-line text puts it). The letter height is the one the plain text would have: its font is cut so that
       capitals are 0.72 of the font size. When a view opens its words come in one after the other, left to right; each
       word is its own small picture on its own layer, so that entrance is composed, not painted. */
    const CAP = .72, BALANCE_STEPS = 16;
    const layout = (words, limit) => {
      const lines = []; let first = -1;
      words.forEach(([x, w], i) => {
        if (first < 0) { first = i; return; }
        if (x + w - words[first][0] > limit) { lines.push([first, i - 1]); first = i; }
      });
      if (first >= 0) lines.push([first, words.length - 1]);
      return lines;
    };
    const wrapWords = (words, limit) => {
      let lines = layout(words, limit);
      const target = lines.length;
      if (target < 2) return lines;
      let low = Math.max(...words.map(w => w[1])), high = limit;
      for (let k = 0; k < BALANCE_STEPS; k++) { const mid = (low + high) / 2; if (layout(words, mid).length <= target) high = mid; else low = mid; }
      return layout(words, high);
    };
    // the alphabet has no asterisk: a note is marked with one star of the same light (assets/st/mark.svg, build.sh)
    const mark = (s, o) => s ? `<img class="mark" src="assets/st/mark.svg" alt="" style="--o:${o}">` : '';
    // Render each wrapped line via ONE exact-1:1 native-DPR SVG raster blit into lightweight <canvas class="wd"> tiles:
    // uses Math.ceil + preserveAspectRatio="none" so DPR-1 pixels never shrink/shift, builds off-DOM so a decode failure
    // never blanks visible text, cancels its fallback timer on completion, and returns the full Promise for prepare().
    const setText = (el, now) => {
      const name = el.dataset.st;
      const fbTimer = setTimeout(() => el.classList.add('set'), 2500);
      return fetchSentence(`assets/st/${name}.svg`).then(data => {
        if (!data || !el.isConnected) { clearTimeout(fbTimer); el.classList.add('set'); return; }
        const L = parseFloat(getComputedStyle(el).fontSize) * CAP, width = (el.matches('p') ? el : el.closest('p') || el).clientWidth;
        if (!L || !width) { clearTimeout(fbTimer); return; }
        const dpr = Math.min(window.devicePixelRatio || 1, 2.6);
        const key = L.toFixed(2) + '/' + width + '/' + dpr.toFixed(2);
        if (el.dataset.laid === key) { clearTimeout(fbTimer); return; }
        el.dataset.laid = key;
        const { H, sp, words, groups } = data, unit = 100;   // build.sh draws one letter height as 100
        const lines = wrapWords(words, Math.max(1, width / L - (el.dataset.post ? .75 : 0)));
        if (!el.dataset.text) el.dataset.text = el.textContent.trim();
        const box = document.createElement('span');
        box.className = 'stx' + (now ? ' now' : '');
        box.setAttribute('aria-hidden', 'true');
        box.style.cssText = `--L:${L.toFixed(2)}px;--sp:${(sp * L).toFixed(2)}px`;
        const u2px = (L / unit) * dpr;
        const hCss = H / unit * L;
        const ph = Math.max(1, Math.ceil(hCss * dpr));
        const hDrawCss = ph / dpr;
        const lineJobs = [];
        let allOk = true;
        lines.forEach(([a, b], li) => {
          const ln = box.appendChild(document.createElement('span')); ln.className = 'ln';
          if (li === 0 && el.dataset.pre) ln.insertAdjacentHTML('beforeend', mark(el.dataset.pre, 0));
          const slots = [];
          const parts = [];
          let curPx = 0;
          for (let i = a; i <= b; i++) {
            const wU = words[i][1] * unit + unit;
            const wCss = wU / unit * L;
            const wPx = Math.max(1, Math.ceil(wCss * dpr));
            const wd = document.createElement('canvas');
            wd.className = 'wd';
            wd.width = wPx; wd.height = ph;
            wd.style.cssText = `width:${(wPx / dpr).toFixed(2)}px;height:${hDrawCss.toFixed(2)}px;--o:${i}`;
            wd._ready = false;
            ln.appendChild(wd);
            slots.push({ wd, x: curPx, w: wPx });
            parts.push(`<g transform="translate(${(curPx / u2px - words[i][0] * unit).toFixed(4)} 0)">${groups[i]}</g>`);
            curPx += wPx + 2;
          }
          if (li === lines.length - 1 && el.dataset.post) ln.insertAdjacentHTML('beforeend', mark(el.dataset.post, words.length));
          if (slots.length) {
            const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" width="${curPx}" height="${ph}" viewBox="0 0 ${(curPx / u2px).toFixed(4)} ${(ph / u2px).toFixed(4)}" preserveAspectRatio="none" stroke-linecap="round" fill="none">${parts.join('')}</svg>`;
            lineJobs.push(new Promise(resolve => {
              const url = URL.createObjectURL(new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' }));
              const img = new Image();
              img.decoding = 'async';
              img.onload = () => {
                URL.revokeObjectURL(url);
                if (el.dataset.laid === key && el.isConnected) {
                  for (let k = 0; k < slots.length; k++) {
                    const sl = slots[k], c2 = sl.wd.getContext('2d');
                    if (c2) c2.drawImage(img, sl.x, 0, sl.w, ph, 0, 0, sl.w, ph);
                    sl.wd._ready = true;
                  }
                }
                resolve();
              };
              img.onerror = () => { URL.revokeObjectURL(url); allOk = false; resolve(); };
              img.src = url;
            }));
          }
        });
        const hostView = el.closest('.view');
        return Promise.all(lineJobs).then(() => {
          clearTimeout(fbTimer);
          if (el.dataset.laid !== key || !el.isConnected) return;
          if (!allOk) { delete el.dataset.laid; el.classList.add('set'); return; }
          const sr = document.createElement('span');
          sr.className = 'sr';
          sr.textContent = el.dataset.text;
          el.replaceChildren(sr, box);
          el.classList.add('set');
          const isActive = !!(hostView && hostView.classList.contains('is-on'));
          if (isActive) { stagger(hostView); hostView.dataset.textAt = String(performance.now() + (+(hostView.dataset.textDur || 850))); run(box); scheduleSettleRun(hostView); invalidateLayout(true); }
          if (hostView) scheduleCheckScroll(hostView);
        });
      });
    };
    const pendingScroll = new Set();
    let scrollRaf = 0;
    const checkScroll = el => {
      const tx = el && el.querySelector('.view__text');
      if (tx && !el.classList.contains('is-off')) {
        tx.classList.toggle('is-scroll', getComputedStyle(tx).overflowY !== 'visible' && tx.scrollHeight > tx.clientHeight + 18);
        if (el.classList.contains('is-on')) {
          const height = tx.offsetHeight;
          if (height && height !== el._copyHeight) {
            el._copyHeight = height;
            el.style.setProperty('--copy-height', `${height}px`);
          }
        }
      }
    };
    const scheduleCheckScroll = el => {
      pendingScroll.add(el);
      if (!scrollRaf) scrollRaf = requestAnimationFrame(() => { scrollRaf = 0; pendingScroll.forEach(checkScroll); pendingScroll.clear(); });
    };
    const shownTexts = el => [...el.querySelectorAll('[data-st]')].filter(t => shown(t) && (!t.parentElement.closest('[lang]') || shown(t.parentElement.closest('[lang]'))));
    // a line set once is not measured again when its view opens; a changed width sets it again (below)
    const texts = el => shownTexts(el).forEach(t => { if (!t.dataset.laid || t.dataset.stale) { delete t.dataset.stale; setText(t); } });

    /* Every view is built ahead, one at a time in calm moments after the page has landed: its title alive, its lines
       set, its effect names loaded (three per planet), so the first world tap opens smoothly on mobile. With the data
       saver on nothing is built ahead and a world loads its names when it opens. */
    const saveData = !!(navigator.connection && navigator.connection.saveData);
    const prepare = el => {
      const wasOff = el.classList.contains('is-off') && !el.classList.contains('is-on');
      if (wasOff) el.classList.remove('is-off');
      el.querySelectorAll('.view__title img.st').forEach(t => { if (!shown(t)) return; if (reducedMotion) { if (!t.getAttribute('src')) t.src = t.dataset.src; t.classList.add('set'); } else liven(t); });
      const ps = shownTexts(el).map(t => (!t.dataset.laid || t.dataset.stale) ? (delete t.dataset.stale, setText(t)) : null).filter(Boolean);
      el.querySelectorAll('.fxs').forEach(box => { if (!shown(box)) return; box.querySelectorAll('img').forEach(n => { if (!n.getAttribute('src')) n.setAttribute('src', n.dataset.src); }); });
      if (wasOff) Promise.all(ps).then(() => { if (!el.classList.contains('is-on')) el.classList.add('is-off'); });
    };
    let prepGen = 0;
    const prepareAll = () => {
      if (saveData || !root.matches('.live, .still')) return;   // not while the sky is still being mounted
      const myGen = ++prepGen;
      const rest = all.filter(x => x !== viewOf(view));
      // Menu views first so tapping The app / Music mode / Hand mode / Studio never replaces a title mid-fade.
      const queue = [...rest.filter(x => READ.includes(x.dataset.view)), ...rest.filter(x => !READ.includes(x.dataset.view))];
      // Space DOM preparation calmly (>= 260 ms apart and never during active input) so live 60-165 Hz frames stay drop-free.
      const next = () => {
        if (myGen !== prepGen) return;
        const el = queue.shift(); if (!el) return;
        prepare(el);
        setTimeout(() => { if (myGen === prepGen) whenCalm(next, 900); }, 260);
      };
      setTimeout(() => { if (myGen === prepGen) whenCalm(next, 900); }, 350);
    };
    // A resize marks every line to be measured again (a turned phone, a resized window): the open view's at once, the
    // rest ahead in calm moments, a hidden language's when it is shown. A line whose room did not change stays as it is.
    let relay = 0;
    if ('ResizeObserver' in window) new ResizeObserver(() => { clearTimeout(relay); relay = setTimeout(() => {
      all.forEach(x => x.querySelectorAll('[data-st]').forEach(t => { t.dataset.stale = 1; }));
      const el = viewOf(view); if (el) { texts(el); checkScroll(el); }
      invalidateLayout();
      prepareAll();
    }, 120); }).observe(views);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        const el = viewOf(view);
        if (el) { texts(el); scheduleCheckScroll(el); invalidateLayout(true); }
      });
    }

    /* A menu view opened by a click gets its own entry in the history, so the phone's Back closes it; closing it any
       other way goes back over that entry. Every other change only rewrites the address. */
    let pushed = !!(history.state && history.state.km);   // a reload of a pushed menu view keeps its entry
    const address = v => location.pathname + location.search + (READ.includes(v) ? '#' + v : '');
    const remember = (v, push, from) => {
      if (PREVIEW) return;
      try {
        if (push && READ.includes(v) && !pushed) {
          history.pushState({ km: 1, fromWorkshop: workshop(from) }, '', address(v));
          pushed = true;
        } else if (pushed && v === 'home') {
          pushed = false;
          // On a direct Lab link Back from My Sun returns to Lab, but the brand and × open Home.
          if (history.state?.fromWorkshop) history.replaceState(null, '', address(v));
          else history.back();
        } else history.replaceState(pushed ? history.state : null, '', address(v));
      } catch (e) {}
    };
    let want = null, opener = null, wmTimer = 0, offTimer = 0, viewEnteredAt = 0, lastTurn = -Infinity;   // the view a keyboard opened, and the link it came from
    let fxWake = () => {};
    let invalidateLayout = () => {};
    let wmHiddenByFg = false;
    const syncWordmarkVis = () => {
      if (!wordmark) return;
      try { wordmark.setVisible(view === 'home' && !wmHiddenByFg); } catch (e) {}
    };
    if (demo) langListeners.push(demo.translate);
    /* Real app recordings. Each recording shows on its own and only on black: the sky fades out before it and comes back
       when it ends or is closed, and the world in focus stays held. A tap on the black, a key or the wheel ends a lead-in
       at once; nothing here holds input. With reduced motion a recording waits on its first frame for its play button. */
    const SKY_FADE = 360;   // .sample-fade and .showing-fx in site.css
    const quietMotion = () => mqReduced.matches || reducedMotion;
    const skyEl = home.querySelector('.sky');
    // Where the Sun stands on screen: the live sky reports it with every frame; the still keeps it near the centre.
    const sunPoint = () => {
      const s = lastBodies && lastBodies.sun;
      if (s && Number.isFinite(s.x) && Number.isFinite(s.y)) return [s.x, s.y];
      return [(matchMedia('(min-aspect-ratio:5/4)').matches ? .625 : .5) * (skyEl.clientWidth || innerWidth), .5 * (skyEl.clientHeight || innerHeight)];
    };
    // The room a recording takes: between a view's title and its text, or right of the text on a wide screen.
    const filmRoom = el => {
      const title = el.querySelector('.view__title').getBoundingClientRect();
      const text = el.querySelector('.view__text').getBoundingClientRect();
      const side = matchMedia('(min-aspect-ratio:5/4)').matches;
      let top = side ? 58 : title.bottom + 4;
      let bottom = side ? innerHeight - 48 : text.top - 4;
      // without WebGL the worlds' names stay readable: under the title on a phone, along the bottom of a wide screen
      const names = document.documentElement.classList.contains('still') && home.querySelector('.worlds');
      const nr = names && names.getBoundingClientRect();
      if (nr && nr.height && nr.top > innerHeight / 2) bottom = Math.min(bottom, nr.top - 4);
      else if (nr && nr.height && nr.bottom > top && nr.bottom < bottom) top = nr.bottom + 4;
      return { side, top, bottom, width: innerWidth * (side ? .58 : .98) };
    };
    let fxRing = null;   // rings of stars for the Music lead-in, drawn on the fx canvas (set below where it lives)
    function bindSamples(stage) {
      const byView = new Map([...stage.querySelectorAll('video')].map(v => [v.dataset.for, v]));
      let film = null, controls = null, button = null, playedIntro = false, leading = false, timers = [], meltTimer = 0;
      const later = (fn, ms) => { timers.push(setTimeout(fn, ms)); };
      const calm = () => { timers.forEach(clearTimeout); timers = []; clearTimeout(meltTimer); meltTimer = 0; leading = false; };
      const resize = () => {
        if (!film) return;
        const r = filmRoom(viewOf(film.dataset.for));
        stage.style.width = Math.max(0, Math.min(r.width, r.bottom - r.top)) + 'px';
        stage.style.top = (r.top + r.bottom) / 2 + 'px';
      };
      const observer = 'ResizeObserver' in window ? new ResizeObserver(resize) : null;
      addEventListener('resize', resize);
      const syncButton = () => {
        if (!button) return;
        const v = film, playing = !!v && !leading && !v.paused && !v.ended;
        const de = page.dataset.lang === 'de';
        controls.classList.toggle('playing', playing);
        button.classList.toggle('paused', !playing);
        button.classList.toggle('replayable', !!v && v.ended);
        button.setAttribute('aria-label', playing ? (de ? 'Demo anhalten' : 'Pause demo') : (de ? 'Demo abspielen' : 'Play demo'));
      };
      // keep: the view stays and its play button can bring the recording back (a tap on the sky, the wheel)
      const clear = keep => {
        calm();
        observer?.disconnect();
        if (film) { film.pause(); film.classList.remove('show'); }
        home.classList.remove('showing-sample', 'sample-fade', 'sample-dim');
        film = null;
        if (controls) {
          controls.classList.remove('lead');
          if (keep) syncButton();
          else { controls.hidden = true; controls.classList.remove('playing'); controls = button = null; }
        }
      };
      function play(v) {
        v.muted = true;
        if (!v.hasAttribute('src')) v.src = v.dataset.clip;
        if (v.ended) v.currentTime = 0;
        v.play().catch(() => {
          if (v !== film || !v.paused) return;
          if (!controls) clear(); else syncButton();
        });
      }
      // The flower gathers at the Sun's position before the sky returns.
      const melt = fast => {
        const v = film;
        if (!v || v.dataset.for !== 'home') return;
        calm();
        observer?.disconnect();
        const r = v.getBoundingClientRect(), [sx, sy] = sunPoint();
        v.style.setProperty('--mx', (sx - r.left - r.width / 2).toFixed(1) + 'px');
        v.style.setProperty('--my', (sy - r.top - r.height / 2).toFixed(1) + 'px');
        const how = fast ? 'melt-fast' : 'melt';
        v.classList.add(how); v.classList.remove('show');
        home.classList.add(fast ? 'sky-back-fast' : 'sky-back');
        home.classList.remove('showing-sample');
        film = null;
        setTimeout(() => { if (film !== v) v.pause(); v.classList.remove(how); home.classList.remove('sky-back', 'sky-back-fast'); }, fast ? 360 : 860);
      };
      // Music and Hand open on the sky: the sky fades out first, then the recording runs on the black.
      const fadeSky = () => { hideFgNow(); home.classList.add('showing-sample', 'sample-fade'); };
      const roll = v => {
        if (film !== v) return;
        leading = false;
        home.classList.remove('sample-fade');
        controls?.classList.remove('lead');
        if (!home.classList.contains('showing-sample')) { hideFgNow(); home.classList.add('showing-sample'); }
        if (v.readyState >= 1 && !v.ended) v.currentTime = 0;
        play(v);
        syncButton();
      };
      const begin = (name, lead) => {
        const v = byView.get(name);
        if (!v || document.hidden) return;
        clear(true);
        film = v;
        const el = viewOf(name);
        if (!controls) {
          controls = el.querySelector('.sample-controls');
          if (controls) { button = controls.querySelector('button'); controls.hidden = button.hidden = false; }
        }
        if (observer) { observer.observe(el.querySelector('.view__text')); observer.observe(el.querySelector('.view__title')); observer.observe(home); }
        resize();
        const quiet = quietMotion() || saveData;
        if (name === 'home') {
          hideFgNow();
          home.classList.add('showing-sample');
          // A slow connection must not keep the sky behind an empty stage.
          later(() => { if (film === v && !v.classList.contains('show')) clear(); }, 2600);
          later(() => melt(true), 6500);
          if (v.readyState >= 1) v.currentTime = 0;
          play(v);
          return;
        }
        if (quiet) {
          hideFgNow();
          home.classList.add('showing-sample');
          if (v.dataset.still) { v.poster = v.dataset.still; v.classList.add('show'); }
          syncButton();
          return;
        }
        // The recording loads while the lead-in runs.
        v.preload = 'auto';
        if (!v.hasAttribute('src')) v.src = v.dataset.clip;
        if (!lead) { fadeSky(); later(() => roll(v), SKY_FADE + 40); syncButton(); return; }
        leading = true;
        controls?.classList.add('lead');
        if (name === 'music') {
          // Three rings of stars beat out of the spot where Silk will play, on the soundtrack's beat when it plays
          // (Quiet Horizon, 54 BPM, here in double time); then the sky gives way to the recording.
          const beat = 60 / 108, t = sound.time();
          const first = t == null ? .06 : beat - (t % beat);
          const at = () => { const r = stage.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; };
          home.classList.add('sample-dim');
          for (let k = 0; k < 3; k++) later(() => { if (film === v && fxRing) { const [x, y, w] = at(); fxRing(x, y, w, k); } }, (first + k * beat) * 1000);
          const end = (first + 2 * beat + .28) * 1000;
          later(fadeSky, end);
          later(() => roll(v), end + SKY_FADE + 40);
        } else {
          // Hand: the sky fades while the hand's landmarks settle beside the label, then the app's recording starts
          // from its own dark first frame.
          fadeSky();
          later(() => roll(v), SKY_FADE + 420);
        }
        syncButton();
      };
      for (const [name, v] of byView) {
        const control = viewOf(name)?.querySelector('.sample-play');
        control?.addEventListener('click', () => {
          if (v !== film) { begin(name, false); return; }
          if (leading) { calm(); roll(v); return; }
          if (v.paused) play(v); else v.pause();
        });
        v.addEventListener('playing', () => {
          if (v !== film) { v.pause(); return; }
          v.classList.add('show');
          syncButton();
          if (name === 'home' && !meltTimer) {
            // gather into the Sun just before the recording ends
            const left = (v.duration - v.currentTime) * 1000;
            if (Number.isFinite(left)) meltTimer = setTimeout(() => melt(false), Math.max(0, left - 620));
          }
        });
        v.addEventListener('pause', () => { if (v === film) syncButton(); });
        v.addEventListener('ended', () => {
          if (v !== film) return;
          if (name === 'home') melt(false); else syncButton();
        });
        v.addEventListener('error', () => {
          byView.delete(name);
          if (v === film) clear(true);
        });
      }
      function enter(name) {
        clear(false);
        if (!byView.has(name)) return;
        if (name === 'home') {
          if (playedIntro || quietMotion() || saveData) return;
          playedIntro = true;
        }
        begin(name, true);
      }
      const surface = home.querySelector('.sky');
      surface.addEventListener('pointerdown', e => {
        if (!film) return;
        e.stopImmediatePropagation();
        if (film.dataset.for === 'home') melt(true); else clear(true);
      }, {capture:true, passive:true});
      surface.addEventListener('wheel', () => { if (film) { if (film.dataset.for === 'home') melt(true); else clear(true); } }, {passive:true});
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden || !film) return;
        if (film.dataset.for === 'home') melt(true);
        else if (leading) clear(true);
        else film.pause();
      });
      mqReduced.addEventListener('change', () => {
        if (!mqReduced.matches || !film) return;
        if (film.dataset.for === 'home') melt(true);
        else if (leading) clear(true);
        else film.pause();
      });
      langListeners.push(syncButton);
      return {
        enter,
        // a key or a touch anywhere ends the opening flower at once
        skip: () => { if (film && film.dataset.for === 'home') melt(true); },
      };
    }
    const sampleStage = home.querySelector('.samples');
    const samples = sampleStage ? bindSamples(sampleStage) : null;
    const showSample = samples && samples.enter;

    /* A world's effect names play the app's own recording of that effect (SAMPLES above). One recording at a time, only
       on black, with pause and close beneath it; the world stays in focus behind it and comes back as it was. Switching
       keeps the running recording on screen until the next one runs, so nothing flashes between them. The phone's Back
       closes a recording before it leaves the world. */
    const films = SAMPLES ? (() => {
      const box = document.createElement('div');
      box.className = 'fx-film';
      const vid = '<video muted playsinline disablepictureinpicture disableremoteplayback preload="none" aria-hidden="true"></video>';
      box.innerHTML = vid + vid + `<div class="fx-ctl"><button type="button" class="fx-toggle"><svg width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path class="start" d="M7 4 20 12 7 20 Z"/><path class="again" d="M20 9a8 8 0 1 0-1.6 8.3M20 4v5h-5"/><path class="hold" d="M9 5v14M15 5v14"/></svg></button><button type="button" class="fx-close"><svg width="21" height="21" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3l14 14M17 3L3 17" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button></div>`;
      box.hidden = true;
      views.after(box);   // after the names in reading order; site.css stacks it under the text
      const [a, b] = box.querySelectorAll('video'), toggle = box.querySelector('.fx-toggle'), closer = box.querySelector('.fx-close');
      let cur = null, next = null, host = null, opened = 0, pushedFx = false, ignorePop = 0, layer = 1;
      const ro = 'ResizeObserver' in window ? new ResizeObserver(() => place()) : null;
      const place = () => {
        if (!host) return;
        const r = filmRoom(host);
        let left = (innerWidth - r.width) / 2, width = r.width;
        if (r.side) {
          // right of the world's text column, clear of every word
          const edge = Math.max(host.querySelector('.view__text').getBoundingClientRect().right, host.querySelector('.view__title').getBoundingClientRect().right);
          left = Math.min(innerWidth * .5, edge + 28); width = innerWidth - left - 28;
        }
        box.style.left = (left + width / 2).toFixed(1) + 'px';
        box.style.width = Math.max(0, width).toFixed(1) + 'px';
        box.style.height = Math.max(0, r.bottom - r.top).toFixed(1) + 'px';
        box.style.top = ((r.top + r.bottom) / 2).toFixed(1) + 'px';
        lift();
      };
      // the controls sit right under the picture of the recording on top, not under its empty letterbox
      const lift = () => {
        const v = cur;
        if (!v || !v.videoWidth || !v.videoHeight) return;
        const w = v.clientWidth, h = v.clientHeight;
        const shown = Math.min(h, w * v.videoHeight / v.videoWidth);
        box.style.setProperty('--lift', Math.max(0, (h - shown) / 2).toFixed(1) + 'px');
      };
      addEventListener('resize', place);
      const de = () => page.dataset.lang === 'de';
      const sync = () => {
        const v = next || cur, playing = !!v && !v.paused && !v.ended;
        box.classList.toggle('playing', playing);
        toggle.classList.toggle('paused', !playing);
        toggle.classList.toggle('replayable', !!v && v.ended);
        toggle.setAttribute('aria-label', playing ? (de() ? 'Aufnahme anhalten' : 'Pause recording') : (de() ? 'Aufnahme abspielen' : 'Play recording'));
        closer.setAttribute('aria-label', de() ? 'Aufnahme schließen' : 'Close recording');
        box.setAttribute('aria-label', (v && v.dataset.fx) || '');
      };
      const press = name => host?.querySelectorAll('.fx-pick').forEach(p => p.setAttribute('aria-pressed', String(p.dataset.fx === name)));
      const unload = v => {
        if (v === cur || v === next) return;
        v.classList.remove('show'); v.pause(); v.removeAttribute('src'); delete v.dataset.fx;
        try { v.load(); } catch (e) {}
      };
      // shows a recording once it runs (or, with reduced motion, once its first frame is there) and the sky is gone
      const reveal = (v, gen) => {
        if (v !== next || v._gen !== gen) return;
        const wait = SKY_FADE - (performance.now() - opened);
        if (wait > 0) { setTimeout(() => reveal(v, gen), wait); return; }
        const old = cur;
        cur = v; next = null;
        // the new recording fades in above the running one, which only then fades out: no dip, no flash
        v.style.zIndex = String(++layer);
        v.classList.add('show');
        lift();
        if (old && old !== v) setTimeout(() => { if (old !== cur) { old.classList.remove('show'); setTimeout(() => unload(old), 320); } }, 300);
        sync();
      };
      for (const v of [a, b]) {
        v.addEventListener('playing', () => { reveal(v, v._gen); sync(); });
        v.addEventListener('loadeddata', () => { if (v.paused && quietMotion()) reveal(v, v._gen); });
        v.addEventListener('pause', sync);
        v.addEventListener('ended', sync);
        v.addEventListener('error', () => {
          if (!v.getAttribute('src')) return;
          if (v === next) { next = null; unload(v); if (cur) { press(cur.dataset.fx); sync(); } else close(true); }
          else if (v === cur) close(true);
        });
      }
      const open = name => {
        const rel = SAMPLES[name], el = viewOf(view);
        if (!rel || !el || !el.querySelector('.fx-pick')) return;
        if (host && host !== el) close(false);
        const shown = next || cur;
        if (shown && shown.dataset.fx === name) {   // the same name again: pause or play
          if (shown.paused || shown.ended) { if (shown.ended) shown.currentTime = 0; shown.play().catch(sync); } else shown.pause();
          sync();   // the icon follows the tap at once, not when a busy page gets round to the media event
          return;
        }
        if (!shown) {
          host = el;
          opened = performance.now();
          hideFgNow();
          home.classList.add('showing-fx');
          box.hidden = false;
          if (ro) { ro.observe(el.querySelector('.view__text')); ro.observe(el.querySelector('.view__title')); }
          place();
          if (!PREVIEW) { try { history.pushState({ ...(history.state || {}), fx: 1 }, '', location.href); pushedFx = true; } catch (e) {} }
        }
        press(name);
        // the one not on screen loads the next recording; one still loading is let go
        const v = next || (cur === a ? b : a);
        next = v;
        v._gen = (v._gen || 0) + 1;
        v.classList.remove('show');
        v.dataset.fx = name;
        v.preload = 'auto';
        v.src = sampleSrc(rel);
        if (quietMotion()) v.load(); else v.play().catch(() => {});
        sync();
      };
      // how: true from a close button, Escape or a tap on the black (goes back over its history entry);
      // false when Back already did, or when the visitor leaves the world for another view
      const close = how => {
        if (!host) return;
        const was = next || cur, focusIn = box.contains(document.activeElement);
        home.classList.remove('showing-fx');
        [a, b].forEach(v => { v._gen = (v._gen || 0) + 1; v.classList.remove('show'); });
        cur = next = null;
        setTimeout(() => { if (!host) { unload(a); unload(b); box.hidden = true; } }, 340);
        const opener = was && host.querySelector(`.fx-pick[data-fx="${CSS.escape(was.dataset.fx || '')}"]`);
        press('');
        ro?.disconnect();
        if (pushedFx) {
          pushedFx = false;
          if (how === true) { ignorePop++; try { history.back(); } catch (e) { ignorePop--; } }
          else if (how === 'leave') { try { const s = { ...(history.state || {}) }; delete s.fx; history.replaceState(Object.keys(s).length ? s : null, '', location.href); } catch (e) {} }
        }
        host = null;
        box.classList.remove('playing');
        if (focusIn && opener) opener.focus({ preventScroll: true });
      };
      views.addEventListener('click', e => {
        const p = e.target.closest('.fx-pick');
        if (p && views.contains(p)) open(p.dataset.fx);
      });
      toggle.addEventListener('click', () => {
        const v = next || cur; if (!v) return;
        if (v.paused || v.ended) { if (v.ended) v.currentTime = 0; v.play().catch(sync); } else v.pause();
        sync();
      });
      closer.addEventListener('click', () => close(true));
      // a tap on the recording pauses or plays it
      box.addEventListener('click', e => { if (!e.target.closest('.fx-ctl')) toggle.click(); });
      // a tap on the black around it closes it; the world behind keeps its focus
      skyEl.addEventListener('pointerdown', e => { if (!host) return; e.stopImmediatePropagation(); close(true); }, { capture: true, passive: true });
      skyEl.addEventListener('wheel', () => { if (host) close(true); }, { passive: true });
      document.addEventListener('visibilitychange', () => { if (document.hidden) [a, b].forEach(v => v.pause()); });
      langListeners.push(sync);
      menuToggle?.addEventListener('click', () => { if (page.classList.contains('menu-open')) close(true); });
      return {
        open, close,
        isOpen: () => !!host,
        host: () => host,
        // Back closes the recording and stays on the world
        onPop: () => {
          if (ignorePop) { ignorePop--; return true; }
          if (host) { pushedFx = false; close(false); return true; }
          return false;
        },
      };
    })() : null;

    /* Spatial transitions. Lab opens inside the Sun: the sky grows out of the Sun's point on screen while its light
       opens, and the Lab comes up behind it. Leaving the workshop the sky settles back out of that point. Lab and My
       Sun keep the workshop's own transition between them. Each is short, takes no input away and ends at once on any
       touch, key or wheel; with reduced motion the views simply change. */
    const warp = document.createElement('div');
    warp.className = 'warp'; warp.setAttribute('aria-hidden', 'true');
    skyEl.after(warp);
    let zoomTimer = 0, skyRestTimer = 0;
    const endZoom = () => { clearTimeout(zoomTimer); zoomTimer = 0; home.classList.remove('zoom-in', 'zoom-out'); };
    const zoom = dir => {
      endZoom();
      if (quietMotion() || document.hidden) return;
      const [x, y] = sunPoint();
      home.style.setProperty('--zx', x.toFixed(1) + 'px');
      home.style.setProperty('--zy', y.toFixed(1) + 'px');
      requestAnimationFrame(() => {
        home.classList.add(dir);
        zoomTimer = setTimeout(endZoom, dir === 'zoom-in' ? 660 : 860);
      });
    };
    // While the sky dives into the Sun it keeps drawing; it rests once the dive is over.
    let skyMountPending = false;
    const skyLive = on => {
      clearTimeout(skyRestTimer);
      if (!solar) {
        if (on && skyMountPending) {
          skyMountPending = false;
          setTimeout(mountSolar, quietMotion() ? 0 : 860);
        }
        return;
      }
      if (on) { solar.setVisible(true); return; }
      if (quietMotion()) { solar.setVisible(false); return; }
      skyRestTimer = setTimeout(() => { if (solar && workshop(view)) solar.setVisible(false); }, 720);
    };
    ['pointerdown', 'keydown', 'wheel'].forEach(t => addEventListener(t, e => {
      if (zoomTimer) endZoom();
      // a touch on the sky itself is the sky's own listener's (it must not reach a world the visitor cannot see)
      if (t === 'pointerdown' ? !skyEl.contains(e.target) : t === 'wheel' || !['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) samples?.skip();
    }, { capture: true, passive: true }));

    const show = (v, push) => {
      const el = viewOf(v) || viewOf('home'); v = el.dataset.view;
      const enter = v !== view, was = view;
      if (enter && films && films.isOpen()) films.close('leave');
      view = v; home.dataset.at = v; home.dataset.mode = READ.includes(v) ? 'read' : '';
      if (enter) {
        hideFgNow();
        // into the Sun for Lab, calmly back out of it; Lab <-> My Sun is the workshop's own
        if (was && v === 'lab' && !workshop(was)) zoom('zoom-in');
        else if (was && workshop(was) && !workshop(v)) zoom('zoom-out');
        else endZoom();
        demo?.enter(v);
        skyLive(!workshop(v));
        viewEnteredAt = performance.now();
        el.dataset.titleAt = String(viewEnteredAt);
        el.dataset.textAt = '0';
      }
      el.classList.remove('is-off');
      if (enter) {
        const hadRun = !!el.querySelector('.view__title svg.st.run');
        stagger(el); titles(el); texts(el); constellation(el); replay(el, hadRun);
        refreshPendingTitle(el);
      }
      all.forEach(x => { const on = x === el; x.classList.toggle('is-on', on); x.inert = !on; });
      if (enter && root.classList.contains('still')) placeStill();
      if (enter && showSample) showSample(v);
      clearTimeout(offTimer);
      offTimer = setTimeout(() => {
        all.forEach(x => { if (!x.classList.contains('is-on')) { clearRun(x); x.classList.add('is-off'); } });
      }, 300);
      scheduleCheckScroll(el);
      invalidateLayout(false);
      const brandLink = home.querySelector('.brand');
      if (brandLink) { if (v === 'home') brandLink.setAttribute('aria-current', 'page'); else brandLink.removeAttribute('aria-current'); }
      home.querySelectorAll('.menu a,.worlds a').forEach(a => { if (a.dataset.view === v) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      // While running text is read the camera eases back a little.
      if (solar) { try { solar.setScroll(READ.includes(v) ? 1 : 0); } catch (e) {} }
      // Keep the live gyroscope turning smoothly while Home dissolves out, then pause it once hidden.
      clearTimeout(wmTimer);
      if (wordmark) {
        if (v === 'home') syncWordmarkVis();
        else wmTimer = setTimeout(() => { if (wordmark && view !== 'home') { try { wordmark.setVisible(false); } catch (e) {} } }, 300);
      }
      fxWake();
      remember(v, push, was);
      if (want === v) {
        const focusTarget = el;
        want = null;
        requestAnimationFrame(() => { if (focusTarget.classList.contains('is-on')) { focusTarget.tabIndex = -1; focusTarget.focus({ preventScroll: true }); } });
      } else if (v === 'home' && opener) {
        const o = opener; opener = null;
        requestAnimationFrame(() => { if (!document.activeElement || document.activeElement === document.body || document.activeElement.closest('.view')) o.focus({ preventScroll: true }); });
      }
    };
    const letGo = () => { if (solar) { try { solar.releaseFocus(); } catch (e) {} } };
    /* Authentic app soundtrack (Quiet Horizon + Solar ambient bed) and A-minor UI chimes (assets/audio/).
       Sound only ever starts from the sound button, softly at BG_VOL; nothing plays on its own, on a first touch or with
       a recording. Cues follow deliberate actions only. The Lab transition uses the same passage synth as My Sun. When
       active, a pre-gain Web Audio AnalyserNode taps Quiet Horizon's full live spectrum for audio-reactive type and Music
       mode's kaleidoscope star-spectrum regardless of playback volume. */
    const sound = (() => {
      const BG_VOL = .25;
      let on = false;
      let bg = null, fadeRaf = 0, sfxExt = '', focusedPrev = null;
      let aCtx = null, gainNode = null, analyser = null, freqBuf = null, curGain = 0;
      const sfxBank = new Map();
      const pickExt = () => {
        if (sfxExt) return sfxExt;
        try {
          const probe = document.createElement('audio');
          sfxExt = probe.canPlayType('audio/ogg; codecs="opus"') ? 'ogg' : 'mp3';
        } catch (e) { sfxExt = 'mp3'; }
        return sfxExt;
      };
      const audioUrl = name => new URL(`assets/audio/${name}.${pickExt()}`, document.baseURI).href;
      const ensureBg = () => {
        if (bg) return bg;
        bg = new Audio();
        bg.loop = true;
        bg.preload = 'none';
        bg.src = audioUrl('theme');
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (AC) {
            aCtx = new AC();
            const src = aCtx.createMediaElementSource(bg);
            analyser = aCtx.createAnalyser();
            analyser.fftSize = 128;
            analyser.smoothingTimeConstant = .80;
            gainNode = aCtx.createGain();
            gainNode.gain.value = 0;
            src.connect(analyser);
            analyser.connect(gainNode);
            gainNode.connect(aCtx.destination);
            freqBuf = new Uint8Array(analyser.frequencyBinCount);
            bg.volume = 1;
          } else {
            bg.volume = 0;
          }
        } catch (e) {
          aCtx = null; gainNode = null; analyser = null; freqBuf = null;
          bg.volume = 0;
        }
        return bg;
      };
      const setLevel = v => {
        curGain = Math.max(0, Math.min(1, v));
        if (gainNode && aCtx) gainNode.gain.setTargetAtTime(curGain, aCtx.currentTime, .015);
        else if (bg) bg.volume = curGain;
      };
      const ramp = (target, ms, done) => {
        if (fadeRaf) { cancelAnimationFrame(fadeRaf); fadeRaf = 0; }
        if (!bg) { if (done) done(); return; }
        const start = curGain, t0 = performance.now();
        const step = now => {
          const u = Math.min(1, (now - t0) / ms);
          const ease = target > start ? 1 - Math.pow(1 - u, 3) : u * u;
          setLevel(start + (target - start) * ease);
          if (u < 1) fadeRaf = requestAnimationFrame(step);
          else { fadeRaf = 0; if (done) done(); }
        };
        fadeRaf = requestAnimationFrame(step);
      };
      const stopSfx = name => {
        for (const [id, pool] of sfxBank) {
          if (!name || name === id) pool.forEach(voice => voice.pause());
        }
      };
      let lastCue = -Infinity;
      const playSfx = (name, vol) => {
        if (!on || document.hidden || PREVIEW) return;
        const now = performance.now();
        if (name !== 'sfx-passage' && now - lastCue < 140) return;
        lastCue = now;
        try {
          let pool = sfxBank.get(name);
          if (!pool) { pool = []; sfxBank.set(name, pool); }
          let a = pool.find(x => x.paused || x.ended);
          if (!a && pool.length < 3) { a = new Audio(audioUrl(name)); a.preload = 'auto'; pool.push(a); }
          if (!a) a = pool[0];
          a.volume = vol;
          a.currentTime = 0;
          const p = a.play(); if (p && p.catch) p.catch(() => {});
        } catch (e) {}
      };
      const setBtn = v => { if (sndBtn) sndBtn.setAttribute('aria-pressed', String(v)); };
      const startBg = (ms = 1100) => {
        if (PREVIEW || document.hidden) return;
        const a = ensureBg();
        if (aCtx && aCtx.state === 'suspended') { try { aCtx.resume(); } catch (e) {} }
        const p = a.play();
        if (p && p.then) {
          p.then(() => {
            if (on && !document.hidden) { ramp(BG_VOL, ms); fxWake(); } else a.pause();
          }).catch(() => { on = false; setBtn(false); });
        } else {
          ramp(BG_VOL, ms); fxWake();
        }
      };
      const stopBg = (ms = 420) => {
        if (!bg) return;
        if (ms <= 0) { if (fadeRaf) { cancelAnimationFrame(fadeRaf); fadeRaf = 0; } setLevel(0); bg.pause(); return; }
        ramp(0, ms, () => { if (!on || document.hidden) bg.pause(); });
      };
      if (sndBtn) {
        sndBtn.addEventListener('click', () => {
          on = !on;
          setBtn(on);
          if (on) { startBg(1100); playSfx('sfx-tap', .1); fxWake(); }
          else { stopSfx(); stopBg(160); }
        });
      }
      document.addEventListener('visibilitychange', () => {
        if (!on) return;
        if (document.hidden) { stopSfx(); stopBg(0); }
        else startBg(700);
      });
      addEventListener('pagehide', () => { stopSfx(); stopBg(0); });
      // The drawer can skip or cancel its flight. Its synthetic navigation click
      // must not play it twice. Drawing, scrolling and wheel inertia stay quiet.
      home.addEventListener('labpassage', e => {
        if (e.detail) playSfx('sfx-passage', .43);
        else stopSfx('sfx-passage');
      });
      home.addEventListener('click', e => {
        if (e.target.closest('.fx-pick, .axes button:enabled, .prev-shot, .next-shot')) playSfx('sfx-tap', .085);
        else if (e.target.closest('a.go[data-view="lab"], .brush-home')) playSfx('sfx-focus', .105);
        else if (e.target.closest('.feature-close, .fx-close')) playSfx('sfx-release', .095);
      }, true);
      // 8 logarithmic frequency slices across Quiet Horizon's warm harmonic range (~40 Hz .. 7 kHz)
      const BIN_RANGES = [[1, 2], [2, 4], [4, 6], [6, 9], [9, 13], [13, 19], [19, 28], [28, 42]];
      const sampleRes = { bass: 0, mid: 0, high: 0, live: true };
      const sample = out => {
        if (!on || !analyser || !freqBuf || !bg || bg.paused || curGain < .01) return null;
        analyser.getByteFrequencyData(freqBuf);
        let bass = 0, mid = 0, high = 0;
        for (let b = 0; b < 8; b++) {
          const [lo, hi] = BIN_RANGES[b];
          let sum = 0;
          for (let i = lo; i < hi && i < freqBuf.length; i++) sum += freqBuf[i];
          const avg = sum / Math.max(1, hi - lo) / 255;
          // Gentle perceptual lift so warm acoustic chords read clearly in visuals
          const v = Math.min(1, Math.pow(avg * 1.45, .82));
          out[b] = v;
          if (b < 2) bass += v;
          else if (b < 5) mid += v;
          else high += v;
        }
        sampleRes.bass = bass * .5; sampleRes.mid = mid / 3; sampleRes.high = high / 3;
        return sampleRes;
      };
      return {
        isOn: () => on && !!bg && !bg.paused,
        time: () => (on && bg && !bg.paused && Number.isFinite(bg.currentTime) ? bg.currentTime : null),
        sample,
        focus: key => {
          if (key && key !== focusedPrev) playSfx('sfx-focus', .12);
          else if (!key && focusedPrev) playSfx('sfx-release', .1);
          focusedPrev = key || null;
        },
      };
    })();

    // Menu, brand and the keyboard's world links. The entry that is open closes again; a world link flies there.
    home.addEventListener('click', e => {
      const a = e.target.closest('a[data-view]'); if (!a || !home.contains(a)) return;
      e.preventDefault();
      const v = a.dataset.view === view ? 'home' : a.dataset.view;
      if (e.detail === 0 && v !== 'home') { want = v; opener = a; }   // Enter, not a tap
      // the sky flies there and reports it; a place it cannot fly to (Planet Six) opens its view directly
      if (solar && (SITE.worlds.some(w => w.id === v) || REPORTED.includes(v)) && solar.focus) { try { if (solar.focus(v) !== false) return; } catch (e) {} }
      letGo(); show(v, true);
    });
    addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (home.classList.contains('menu-open')) { setMenu(false); menuToggle.focus(); }
      else if (films && films.isOpen()) films.close(true);   // a recording closes before its world
      else if (view !== 'home') { letGo(); show('home'); }
    });
    // Back, Forward and an address typed with #app, #hand or #studio
    addEventListener('popstate', () => {
      pushed = !!(history.state && history.state.km);
      if (films && films.onPop()) return;   // Back closed a recording; the world stays
      // the language shown stays; the address says it (an entry from before a language switch does not)
      if (!PREVIEW) { try { history.replaceState(history.state, '', withLang(location.href, page.dataset.lang)); } catch (e) {} }
      const h = location.hash.slice(1), v = READ.includes(h) ? h : 'home';
      if (v !== view) { letGo(); show(v); }
    });
    // Language: single deduplicated listener (ignores clicking the active language).
    langListeners.push(() => {
      hideFgNow();
      const el = viewOf(view);
      if (el) {
        viewEnteredAt = performance.now();
        el.dataset.titleAt = String(viewEnteredAt);
        el.dataset.textAt = '0';
        stagger(el); titles(el); texts(el); constellation(el); replay(el, true);
        refreshPendingTitle(el);
        scheduleCheckScroll(el);
      }
      invalidateLayout(true);
      fxWake();
      prepareAll();
    });

    /* The model reports what it holds: a world or another place by its key when it takes it, null when it lets go.
       Its view shows for exactly as long as it is held. */
    const onFocus = key => {
      if (workshop(view)) return;
      sound.focus(key);
      if (key) { show(viewOf(String(key)) ? String(key) : READ.includes(view) ? view : 'home'); return; }
      if (!READ.includes(view)) show('home');
    };

    /* The still is the first paint and the fallback. solarScale is the bundle's own framing rule (API.md, slot): the CSS
       px per model unit on a canvas w x h at setScroll(p); with centerX it is that of a canvas 2 x centerX x w wide. */
    const ZOOM = [[.46, 1.05], [.52, 1.15], [.65, 1.40], [.80, 1.62], [1.05, 1.68], [1.30, 1.56], [1.67, 1.48], [2.00, 1.43], [2.54, 1.33]];
    const sourceZoom = a => {
      let k = ZOOM.findIndex(z => z[0] >= a); k = k < 0 ? ZOOM.length - 1 : Math.max(k, 1);
      const [a0, z0] = ZOOM[k - 1], [a1, z1] = ZOOM[k];
      return Math.min(3.25, Math.max(.42, z0 + (z1 - z0) * (a - a0) / (a1 - a0)));
    };
    // A band-shaped phone puts the lead beneath the orbit instead of next to it.
    // Leave room above it even when the browser toolbar is expanded.
    const restZoom = a => sourceZoom(a) * (a < 1.25 ? 1 - .18 * Math.min(1, Math.max(0, (a - .67) / .31)) : 1);
    const solarScale = (w, h, p = 0, source = false) => {
      const zoom = (source ? sourceZoom : restZoom)(w / h);
      const s = Math.min(w, h) / Math.max(w, h), blend = r => (1 + r ** 8) ** .125;
      return Math.min(w, h) * zoom * (1 - .18 * p) / (1.5 * 20 / 9 * s * blend(.45) / blend(s));
    };
    const sunShiftY = (w, h, offY, p = 0) => offY ? -(offY / restZoom(w / h)) * (h / (2 * Math.min(w, h))) * solarScale(w, h, p) : 0;
    /* On a wide screen the engine draws the system about 62.5 % of the width (centerX), right of the text column.
       On square-ish upright screens (unfolded Fold, iPad portrait: aspect 0.62..1.24), restOffsetY shifts the
       Solar system gently downward so KCHOALEIDOSCOPE and the bottom copy both stay completely clear at start. */
    const mqWide = matchMedia('(min-aspect-ratio:5/4)');
    const mqBand = matchMedia('(min-aspect-ratio:7/10)');
    const wide = () => mqWide.matches, band = () => !wide() && mqBand.matches, CX = .625;
    const shapeKey = () => wide() ? 'wide' : (band() ? 'band' : 'tall');
    const restOffsetYFor = (w, h) => {
      if (!w || !h || w / h >= 1.25) return 0;
      const a = w / h;
      if (a <= .54) return 0;
      const t = Math.min(1, (a - .54) / .18);
      return -(.14 * t);
    };
    const desktop = matchMedia('(pointer:fine) and (hover:hover)').matches;
    let mountedShape = null;
    const insetTop = () => Math.round(home.querySelector('.top').getBoundingClientRect().bottom + 16);   // about 110
    /* The still is the one made for the screen's shape (index.html), on the canvas its name gives: the tall one on
       460 x 1000 at the centre (grown 5 %), the band one on 900 x 900 at the centre with restOffsetY, and the wide
       ones at centerX. It is laid with its model centre on the live one's at the slot scale and covers the sky. */
    const sky = home.querySelector('.sky'), still = sky.querySelector('img');
    const worldNav = home.querySelector('.worlds');
    // Centre and radius in the two original Android stills, in reference pixels.
    // No-WebGL world links can focus a real planet without another asset or animation.
    const stillBodies = {
      band: { size:[360,360], earth:[179,230,21], pandora:[248,125,14], voltara:[231,192,21], inkari:[73,119,18], jolla:[239,261,24] },
      tall: { size:[322,700], earth:[166,390,19], pandora:[236,301,13], voltara:[226,359,17], inkari:[66,251,18], jolla:[243,396,14] }
    };
    const placeStill = () => {
      const m = /bleed-(\w+)-(\d+)x(\d+)-2x/.exec(still.currentSrc || ''), W = sky.clientWidth, H = sky.clientHeight;
      if (!m || !W || !H) return;
      const isUpright = m[1] === 'tall' || m[1] === 'band';
      const grow = m[1] === 'tall' ? 1.05 : 1, cx = isUpright ? .5 : CX, sw = m[2] / grow, sh = m[3] / grow;
      const p = READ.includes(view) && !wide() ? 1 : 0;
      const k = solarScale(2 * cx * W, H, p) / solarScale(2 * cx * sw, sh, 0, true);
      let w = grow * sw * k, h = grow * sh * k; const c = Math.max(1, W / w, H / h); w *= c; h *= c;
      const dy = m[1] === 'band' ? sunShiftY(W, H, restOffsetYFor(W, H), p) - sunShiftY(sw, sh, -.14) * (h / (grow * sh)) : 0;
      let st = Math.max(H - h, Math.min(0, H / 2 - h / 2 + dy));
      const reading = READ.includes(view);
      const fallback = root.classList.contains('still');
      const fit = fallback && isUpright && !workshop(view);
      const target = stillBodies[m[1]];
      const planet = fit && target?.[view];
      let left = cx * W - cx * w;
      still.toggleAttribute('data-fitted', fit);
      still.toggleAttribute('data-planet', !!planet);
      if (fit) {
        const active = viewOf(view) || viewOf('home');
        const top = (reading ? active.querySelector('.view__title') : worldNav).getBoundingClientRect().bottom + 8;
        const bottom = active.querySelector('.view__text').getBoundingClientRect().top - 6;
        const room = Math.max(1, bottom - top);
        if (planet) {
          const [x,y,r] = planet, [iw,ih] = target.size;
          const radius = Math.max(1, Math.min(96, .21 * W, room * .29));
          const scale = radius / r;
          w = iw * scale; h = ih * scale;
          left = W / 2 - x * scale;
          st = top + room / 2 - y * scale;
          still.style.setProperty('--disc', radius + 'px at ' + x * scale + 'px ' + y * scale + 'px');
        } else {
          // Original bounds of the body silhouettes on each poster.
          const [north,south] = m[1] === 'band' ? [.27, .80] : [.32, .61];
          h = Math.min(h, room / (south - north));
          w = h * sw / sh;
          left = (W - w) / 2;
          st = top + room / 2 - h * (north + south) / 2;
        }
      } else if (isUpright && m[1] === 'band' && w > 0) {
        // Match the live framing until the engine is ready, without stretching
        // the first frame back out to the viewport width.
        w = grow * sw * k; h = grow * sh * k;
        left = (W - w) / 2;
        st = (H - h) / 2 + sunShiftY(W,H,restOffsetYFor(W,H),p) - sunShiftY(sw,sh,-.14) * k;
      }
      // smaller than the sky: its edges fade out instead of standing there as a square until the sky is live (site.css)
      still.toggleAttribute('data-soft', !fit && (w < W - 1 || h < H - 1));
      [['--sl', left], ['--st', st], ['--sw', w], ['--sh', h]].forEach(([n, v]) => sky.style.setProperty(n, v.toFixed(1) + 'px'));
    };
    still.addEventListener('load', placeStill);
    if ('ResizeObserver' in window) new ResizeObserver(placeStill).observe(sky);

    /* A tap on the sky behind a menu view (not a turn) closes it, as a tap lets go of a world. A tap that lands on a
       world reports it within a frame or two (onFocus), and that view wins. Without the sky a tap on the still closes
       any view. */
    let down = null;
    const skyIds = new Set();
    const clearSkyTap = () => { skyIds.clear(); down = null; };
    const dropSkyPtr = e => { skyIds.delete(e.pointerId); if (down && down.id === e.pointerId) down = null; };
    sky.addEventListener('pointermove', e => {
      if (down && e.pointerId === down.id && Math.hypot(e.clientX-down.x,e.clientY-down.y)>14) {
        home.classList.add('turned');
        lastTurn = performance.now();
      }
    }, {passive:true});
    sky.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') skyIds.clear();
      skyIds.add(e.pointerId);
      down = skyIds.size === 1 && e.isPrimary ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
    });
    sky.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && (e.buttons & 1) === 0) dropSkyPtr(e); });
    sky.addEventListener('pointercancel', dropSkyPtr);
    sky.addEventListener('lostpointercapture', dropSkyPtr);
    addEventListener('pointercancel', dropSkyPtr);
    addEventListener('pointerup', e => { if (!sky.contains(e.target)) dropSkyPtr(e); });
    addEventListener('blur', clearSkyTap);
    document.addEventListener('visibilitychange', () => { if (document.hidden) clearSkyTap(); });
    sky.addEventListener('pointerup', e => {
      const had = skyIds.size;
      skyIds.delete(e.pointerId);
      const d = down; down = null;
      if (!d || had !== 1 || d.id !== e.pointerId || view === 'home' || (solar && !READ.includes(view)) || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || e.timeStamp - d.t > 400) return;
      const was = view; setTimeout(() => { if (view === was) show('home'); }, 120);
    });

    /* The engine is fetched after the page has loaded and mounted in a calm moment, because mounting holds the main
       thread for up to a second on a phone. Once it reports its first frame the sky fades in around the still and
       the still fades out. */
    ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(t => addEventListener(t, () => { lastInput = performance.now(); }, { passive: true, capture: true }));
    const mountSolar = () => {
      if (solar || !window.KchoalSolar) return;
      // On direct Lab links avoid compiling a hidden sky in the middle of the first stroke.
      if (workshop(view)) { skyMountPending = true; return; }
      try {
        // Cinematic 3D start framing: closer camera inside the outer orbits so foreground worlds sweep dramatically
        // past the lens while the text corridor stays completely clear (wide/band: -16°/34°; tall phone: +4°/34°).
        // The boot stills in assets/solar-bleed-* are captured with the exact same angles and restZoom curve.
        const w = wide(), b = band(), startYaw = (w || b) ? -16 : 4, startPitch = 34, centerX = w ? CX : .5, focusInsetTop = w ? 0 : insetTop();
        const cw = sky.clientWidth || innerWidth, ch = sky.clientHeight || innerHeight;
        const restOffsetY = restOffsetYFor(cw, ch);
        const isFirefox = /Firefox/i.test(navigator.userAgent);
        const maxPixels = desktop ? 4_800_000 : 2_400_000;
        const drawAhead = !(desktop || isFirefox);
        const qs = new URLSearchParams(location.search);
        const forcedPacing = Math.max(0, Math.min(8, Number(qs.get('pacing')) | 0));
        const statsOn = qs.has('stats');
        mountedShape = shapeKey();
        solar = window.KchoalSolar.mount(canvas, { reducedMotion, freeTurn: true, focusClose: true, wheelZoom: true, highPerf: desktop, fences: statsOn, maxPixels, restZoom, restOffsetY, drawAhead, startFast: true, ...(forcedPacing ? { pacing: forcedPacing } : {}), ...(desktop ? { mouseSmooth: true } : {}), startYaw, startPitch, centerX, focusInsetTop, onReady: () => { root.classList.add('live'); root.classList.remove('still'); invalidateLayout(); whenCalm(mountWordmark); setTimeout(() => whenCalm(() => { prefetch(); prepareAll(); }, 700), 450); }, onFocus, onFrame: (info, gl) => { lastBodies = info; return onSolarFrame(info, gl); } });
        if (READ.includes(view)) solar.setScroll(1);
      } catch (e) { solar = null; root.classList.remove('live'); stillOnly(); }   // no WebGL2: the still stays
    };
    /* Optional live performance HUD when ?stats=1 is in the URL. */
    if (new URLSearchParams(location.search).has('stats')) {
      const hud = document.createElement('pre');
      hud.style.cssText = 'position:fixed;left:8px;bottom:52px;z-index:99;margin:0;padding:6px 8px;background:rgba(0,0,0,.72);color:#9ef;font:11px/1.35 monospace;pointer-events:none;border-radius:4px';
      home.appendChild(hud);
      setInterval(() => {
        if (!solar || !solar.stats) { hud.textContent = 'mounting...'; return; }
        const s = solar.stats();
        const fps = s.rafAvgMs > 0 ? Math.round(1000 / s.rafAvgMs) : 0;
        const scr = s.vsyncMs > 0 ? Math.round(1000 / s.vsyncMs) : 0;
        hud.textContent = `${s.width}x${s.height} dyn=${(s.dynScale||1).toFixed(2)} pace=${s.pacing}Hz L${s.level}/${s.maxLevel} (${fps}/${scr}fps)\ncpu=${s.cpuAvgMs.toFixed(1)}/${s.cpuP95Ms.toFixed(1)}ms late=${Math.round((s.late||0)*100)}% gpu=${(s.gpuP90Vsyncs||0).toFixed(0)}v`;
      }, 500);
    }
    /* The live word (KchoalSolar.wordmark, the intro's own drawing) mounts right after Solar is ready so its fade-in
       never freezes behind the sky's initial settle. With reduced motion the still stays. */
    const wmBox = home.querySelector('#home .wm');
    let wmCanvas = wmBox && wmBox.querySelector('.wm__live');
    const mountWordmark = () => {
      if (wordmark || reducedMotion || !wmCanvas || !window.KchoalSolar || !window.KchoalSolar.wordmark) return;
      try {
        wordmark = window.KchoalSolar.wordmark(wmCanvas, { reducedMotion, startFast: true, highPerf: desktop, maxDpr: desktop ? 2 : 1.5, onReady: () => { wmBox.classList.add('is-live'); invalidateLayout(); } });
        syncWordmarkVis();
      } catch (e) { wordmark = null; wmBox.classList.remove('is-live'); }   // no WebGL2: the still stays
    };
    const whenCalm = (fn, minQuiet = 500) => {
      const go = () => { if (performance.now() - lastInput < minQuiet) setTimeout(go, 320); else fn(); };
      if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 2200 }); else setTimeout(go, 220);
    };
    // Leaving the page releases the GL context. Coming back from the browser's page cache starts on the still again
    // and mounts on a fresh canvas, since a disposed one cannot be reused.
    addEventListener('pagehide', () => {
      if (wordmark) {
        try { wordmark.dispose(); } catch (e) {}
        wordmark = null; wmBox.classList.remove('is-live');
        const f = wmCanvas.cloneNode(false); wmCanvas.replaceWith(f); wmCanvas = f;
      }
      if (!solar) return;
      clearFg();
      try { solar.dispose(); } catch (e) {}
      solar = null; lastBodies = null; root.classList.remove('live');
      const fresh = canvas.cloneNode(false); canvas.replaceWith(fresh); canvas = fresh;
      if (!READ.includes(view)) show('home');
    });
    addEventListener('pageshow', e => {
      if (!e.persisted || !window.KchoalSolar) return;
      if (!solar) whenCalm(mountSolar);
      else if (!wordmark) whenCalm(mountWordmark);
    });
    // Crossing between tall, band (unfolded Fold / tablet) and wide changes centerX, startYaw and restOffsetY:
    // remount cleanly on a fresh canvas so the sky stays framed cleanly clear of KCHOALEIDOSCOPE.
    const onShapeChange = () => {
      if (!solar || mountedShape === shapeKey()) return;
      clearFg();
      try { solar.dispose(); } catch (e) {}
      solar = null; lastBodies = null; mountedShape = null; root.classList.remove('live');
      const fresh = canvas.cloneNode(false); canvas.replaceWith(fresh); canvas = fresh;
      if (!READ.includes(view)) show('home');
      placeStill();
      whenCalm(mountSolar);
    };
    if (mqWide.addEventListener) mqWide.addEventListener('change', onShapeChange);
    if (mqBand.addEventListener) mqBand.addEventListener('change', onShapeChange);

    /* Once the sky runs, the five worlds' titles and sentences are fetched in a calm moment, so a tap answers at
       once. Without the sky (no WebGL2, data saver, a failed load) the still cannot be tapped: the five
       worlds then show as links instead of the hint. */
    // The five worlds' titles and sentences first, in the language shown; their effect names follow with prepareAll.
    const prefetch = () => {
      const l = page.dataset.lang || 'en';
      // Warm raw SVG text in RAM for menu views, worlds & Solar places (Sun, Planet Six...) with ZERO DOMParser stalls.
      [...READ, ...REPORTED].forEach(v => {
        const el = viewOf(v);
        if (!el) return;
        el.querySelectorAll('.view__title img.st').forEach(t => { if (shown(t)) { const s = t.getAttribute('src') || t.dataset.src; if (s) prefetchSvg(s); } });
        shownTexts(el).forEach(t => prefetchSvg(`assets/st/${t.dataset.st}.svg`));
      });
      SITE.worlds.forEach(w => {
        prefetchSvg(`assets/st/w-${w.id}.svg`); prefetchSvg(`assets/st/t-world-${w.id}-${l}.svg`);
      });
    };
    let posterObserver;
    const stillOnly = () => {
      root.classList.add('still');
      if (!posterObserver && 'ResizeObserver' in window) {
        posterObserver = new ResizeObserver(placeStill);
        posterObserver.observe(worldNav);
        views.querySelectorAll('.view__title,.view__text').forEach(el => posterObserver.observe(el));
      }
      placeStill();
      prepareAll();
    };
    const engine = PREVIEW ? '' : SITE.engine;
    // The bundle is fetched at once, beside the page's images, so the sky does not wait for them and then for itself;
    // Solar mounts first (sliced async settle) and mounts Wordmark once live, so nothing freezes mid-fade.
    const loaded = new Promise(r => { if (document.readyState === 'complete') r(); else addEventListener('load', r, { once: true }); });
    const mount = () => { requestAnimationFrame(() => setTimeout(mountSolar, 0)); };
    if (window.KchoalSolar) loaded.then(mount);
    else if (!engine || !('WebGL2RenderingContext' in window) || (navigator.connection && navigator.connection.saveData)) loaded.then(stillOnly);
    else import(new URL(engine, document.baseURI).href).then(() => loaded).then(mount).catch(stillOnly);

    /* Shared live audio-dance state so onSolarFrame reads title/line wave offsets in O(1) with 0 getComputedStyle calls. */
    const danceState = { titleY: 0, titleScale: 1, lineAvgY: 0 };

    /* Living light atmosphere (#kchoal-fx & audio-reactive Sternenschrift):
       1) When Quiet Horizon plays (or on #music), the Sternenschrift titles and words themselves softly breathe, glow
          and ripple to the live frequency bands at full native display refresh rate (60-240 Hz) with continuous subpixel
          GPU transforms (zero 30 Hz throttle, zero 0.5 px stepping, zero extra bars or canvas clutter).
       2) On fine-pointer desktops (hover only — never during drag or on touch), zero-lag Sternenschrift star particles
          sparkle right from the live cursor tip and fade out organically with fleeting constellation threads, while
          hovering any clickable planet/Sun/Planet Six smoothly switches the cursor to cur-pointer.svg.
       #kchoal-fx stays display:none on touch devices and after 1.5 s idle (dirty-rect cleared while active). */
    const fxCanvas = document.getElementById('kchoal-fx');
    if (fxCanvas && !reducedMotion) {
      const ctx = fxCanvas.getContext('2d', { alpha: true });
      if (ctx) {
        const PALETTES = {
          home: ['#8cecff', '#cbb0ff', '#ffe2a8', '#ffaad8'],
          app: ['#9ce4ff', '#d4b8ff', '#ffe2a8'],
          music: ['#3ceeff', '#d07aff', '#ff62b8', '#ffcf66'],
          hand: ['#72ffda', '#88e2ff', '#c8fff0'],
          studio: ['#ffe6b8', '#ffcaa8', '#d4e8ff'],
          earth: ['#40ffa0', '#8ef8ff', '#ffe08a'],
          pandora: ['#1fffda', '#a6d8ff', '#ff9ae0'],
          voltara: ['#ff8a3d', '#ffd466', '#ccaaff'],
          inkari: ['#ce68ff', '#72e4ff', '#ff80c4'],
          jolla: ['#ffd448', '#ff70a8', '#78ffc8'],
          sun: ['#ffcf70', '#ff9a52', '#fff0c8'],
          planet_six: ['#ffe2b4', '#a8b8ff', '#ff9e66'],
        };
        const hexRgb = hex => {
          const n = parseInt(hex.slice(1), 16);
          return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
        };
        const PALETTES_RGB = Object.fromEntries(Object.entries(PALETTES).map(([k, list]) => [k, list.map(hex => ({ hex, rgb: hexRgb(hex) }))]));
        const sprites = new Map();
        const spriteFor = hex => {
          if (sprites.has(hex)) return sprites.get(hex);
          const s = document.createElement('canvas'); s.width = s.height = 48;
          const c = s.getContext('2d'), g = c.createRadialGradient(24, 24, 0, 24, 24, 22);
          g.addColorStop(0, '#ffffff'); g.addColorStop(.16, '#ffffffef'); g.addColorStop(.34, hex + 'bb'); g.addColorStop(.64, hex + '36'); g.addColorStop(1, hex + '00');
          c.fillStyle = g; c.fillRect(0, 0, 48, 48);
          c.fillStyle = '#ffffff';
          c.beginPath();
          c.moveTo(24, 2); c.lineTo(25.8, 22.2); c.lineTo(46, 24); c.lineTo(25.8, 25.8);
          c.lineTo(24, 46); c.lineTo(22.2, 25.8); c.lineTo(2, 24); c.lineTo(22.2, 22.2);
          c.closePath(); c.fill();
          sprites.set(hex, s); return s;
        };
        let fxScale = 1, fxSized = false;
        let fw = 0, fh = 0, raf = 0, lastT = 0, musicAmt = 0, liveAmt = 0, shownFx = false, idleHideAt = 0, tapStart = null;
        let lx = -999, ly = -999, stepCarry = 0, spawnSeq = 0, hoverBody = false;
        let dirtyMinX = 0, dirtyMinY = 0, dirtyMaxX = 0, dirtyMaxY = 0, hasDirty = false;
        const pts = [], activePtrs = new Set();
        const rawBands = new Float32Array(8), midBands = new Float32Array(8), smoothBands = new Float32Array(8);
        let dancedNodes = [], dancedTitle = null, dancedView = '', dancedLang = '', dancedDirty = true;
        let invalidateDance = () => { dancedDirty = true; };
        const resetDance = () => {
          if (dancedTitle) { dancedTitle.style.translate = ''; dancedTitle.style.scale = ''; dancedTitle = null; }
          if (dancedNodes.length) { for (let i = 0; i < dancedNodes.length; i++) dancedNodes[i].style.translate = ''; dancedNodes = []; }
          danceState.titleY = 0; danceState.titleScale = 1; danceState.lineAvgY = 0;
          dancedView = ''; dancedLang = ''; dancedDirty = true;
        };
        const setFxShown = on => {
          if (shownFx === on) return;
          shownFx = on;
          fxCanvas.style.display = on ? 'block' : 'none';
        };
        const clearDirtyFx = () => {
          if (!hasDirty || !fw || !fh) return;
          const x0 = Math.max(0, Math.floor(dirtyMinX)), y0 = Math.max(0, Math.floor(dirtyMinY));
          const x1 = Math.min(fw, Math.ceil(dirtyMaxX)), y1 = Math.min(fh, Math.ceil(dirtyMaxY));
          if (x1 > x0 && y1 > y0) ctx.clearRect(x0, y0, x1 - x0, y1 - y0);
          hasDirty = false;
        };
        const setHoverBody = on => {
          if (hoverBody === on) return;
          hoverBody = on;
          sky.classList.toggle('is-hover-body', on);
        };
        const resetCursorEmit = () => { lx = -999; ly = -999; stepCarry = 0; };
        const stopAllFx = () => {
          if (raf) { cancelAnimationFrame(raf); raf = 0; }
          pts.length = 0; resetCursorEmit(); resetDance(); setHoverBody(false); lastT = 0; idleHideAt = 0;
          if (fw && fh) ctx.clearRect(0, 0, fw, fh);
          hasDirty = false;
          setFxShown(false);
        };
        const resizeFx = () => {
          if (!fxSized) return;
          fw = home.clientWidth || innerWidth; fh = home.clientHeight || innerHeight;
          // True 2 MP ceiling (no .75 floor that would push 4K to 4.7 MP).
          fxScale = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(2_000_000 / Math.max(1, fw * fh)));
          fxCanvas.width = Math.max(1, Math.round(fw * fxScale));
          fxCanvas.height = Math.max(1, Math.round(fh * fxScale));
          ctx.setTransform(fxScale, 0, 0, fxScale, 0, 0);
          hasDirty = false;
        };
        const ensureFxSized = () => {
          if (fxSized) return;
          fxSized = true;
          resizeFx();
        };
        if (desktop && 'ResizeObserver' in window) new ResizeObserver(resizeFx).observe(home);
        if (mqReduced.addEventListener) mqReduced.addEventListener('change', e => {
          reducedMotion = e.matches;
          if (reducedMotion) stopAllFx();
        });
        const isOverTextUi = (x, y) => {
          const boxes = getActiveBoxes();
          if (!boxes) return false;
          for (let i = 0; i < boxes.length; i++) {
            const b = boxes[i].b;
            if (x >= b[0] - 10 && x <= b[2] + 10 && y >= b[1] - 10 && y <= b[3] + 10) return true;
          }
          return false;
        };
        const pickCol = () => { const p = PALETTES_RGB[view] || PALETTES_RGB.home; return p[(Math.random() * p.length) | 0]; };
        // App effect rule: never ring-buffer cut off living tail particles ("snake eating its tail").
        // Always spawn smoothly at the live tip and let every star naturally fade out (ausklingen).
        const spawnStar = (x, y, vx, vy, r, life, anchor, colObj) => {
          if (reducedMotion) return;
          ensureFxSized();
          const c = colObj || pickCol();
          pts.push({
            x, y, vx, vy, r, life, max: life,
            anchor: !!anchor, col: c.hex, rgb: c.rgb,
            twF: 7 + Math.random() * 10, twP: Math.random() * Math.PI * 2,
          });
          idleHideAt = 0;
          fxWake();
        };
        // Music's lead-in: one ring of stars per beat, beating outward from the spot where the recording will play.
        // Every other star is an anchor, so the ring is drawn as a constellation that opens and fades.
        fxRing = (x, y, size, k) => {
          if (reducedMotion || document.hidden) return;
          // each star drifts about a tenth of the stage outward (the particles' drag carries it ~17x its speed)
          const n = 18, r0 = size * (.17 + .05 * k), sp = size * .0058, pal = PALETTES_RGB.music;
          for (let i = 0; i < n; i++) {
            const a = (i + (k % 2) * .5) / n * Math.PI * 2;
            spawnStar(x + Math.cos(a) * r0, y + Math.sin(a) * r0, Math.cos(a) * sp, Math.sin(a) * sp,
              i % 3 ? 6 : 8.6, .9 + .06 * k, true, pal[(i + 2 * k) % pal.length]);
          }
        };
        // On press/drag: stop spawning new hover particles and let existing stars gently fade out (ausklingen),
        // while keeping Music mode's aurora waves smoothly alive without ever blinking out.
        addEventListener('pointerdown', e => {
          activePtrs.add(e.pointerId);
          tapStart = (e.pointerType === 'mouse' && e.target === canvas) ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
          setHoverBody(false);
          resetCursorEmit();
        }, { passive: true, capture: true });
        const releaseSky = e => {
          if (e && e.pointerId != null) activePtrs.delete(e.pointerId); else activePtrs.clear();
          const ts = tapStart; tapStart = null;
          if (desktop && !reducedMotion && !document.hidden && e && e.type === 'pointerup' && e.target === canvas && ts && !isOverTextUi(e.clientX, e.clientY) && Math.hypot(e.clientX - ts.x, e.clientY - ts.y) <= 8 && e.timeStamp - ts.t <= 400) {
            for (let i = 0; i < 5; i++) {
              const a = (i / 5) * Math.PI * 2 + Math.random() * .34, sp = .50 + Math.random() * .75;
              spawnStar(e.clientX, e.clientY, Math.cos(a) * sp, Math.sin(a) * sp, (i % 2 === 0 ? 5.8 : 3.8) + Math.random() * 2.4, .58 + Math.random() * .28, i % 2 === 0);
            }
          }
          if (view === 'music' || musicAmt > .002 || pts.length) fxWake();
        };
        addEventListener('pointerup', releaseSky, { passive: true, capture: true });
        addEventListener('pointercancel', releaseSky, { passive: true, capture: true });
        addEventListener('blur', () => { activePtrs.clear(); tapStart = null; resetCursorEmit(); if (view !== 'music' && musicAmt <= .002 && !pts.length) stopAllFx(); });
        if (desktop) {
          const isOverSkyBody = (x, y) => {
            const b = lastBodies;
            if (!b || b.armed) return false;
            if (b.planets) {
              for (let i = 0; i < b.planets.length; i++) {
                const p = b.planets[i];
                if (!p || p.r < 2) continue;
                const rr = Math.max(p.r + 14, 24);
                const dx = x - p.x, dy = y - p.y;
                if (dx * dx + dy * dy <= rr * rr) return true;
              }
            }
            if (b.sun && b.sun.r >= 2) {
              const rr = Math.max(b.sun.r * 1.35, 24);
              const dx = x - b.sun.x, dy = y - b.sun.y;
              if (dx * dx + dy * dy <= rr * rr) return true;
            }
            if (b.planetSix && b.planetSix.shadowR >= 3) {
              const rr = Math.max(b.planetSix.shadowR * 2.6, 22);
              const dx = x - b.planetSix.x, dy = y - b.planetSix.y;
              if (dx * dx + dy * dy <= rr * rr) return true;
            }
            return false;
          };
          const emitAlong = (x, y) => {
            if (isOverTextUi(x, y)) { resetCursorEmit(); return; }
            if (lx < -500) { lx = x; ly = y; return; }
            const dx = x - lx, dy = y - ly, d = Math.hypot(dx, dy);
            if (d < 1.5) return;
            // Sub-sample along the live cursor path with finer, quieter spacing; keep last 6 stars on fast sweeps.
            const step = Math.min(32, 19 + d * .055), ux = dx / d, uy = dy / d;
            let pos = step - Math.min(stepCarry, step), spawned = 0;
            if (d - pos >= 6 * step) pos += (Math.floor((d - pos) / step) - 5) * step;
            while (pos <= d && spawned < 6) {
              const sx = lx + ux * pos, sy = ly + uy * pos;
              if (!isOverTextUi(sx, sy)) {
                const isAnchor = (++spawnSeq % 3) === 0;
                const spread = isAnchor ? 7 : 11;
                const drift = isAnchor ? .24 : .42;
                spawnStar(
                  sx + (Math.random() - .5) * spread,
                  sy + (Math.random() - .5) * spread,
                  ux * .13 + (Math.random() - .5) * drift,
                  uy * .13 + (Math.random() - .5) * drift - .05,
                  isAnchor ? (5.8 + Math.random() * 3.0) : (3.0 + Math.random() * 2.0),
                  isAnchor ? (.70 + Math.random() * .28) : (.46 + Math.random() * .24),
                  isAnchor,
                );
              }
              pos += step;
              spawned++;
            }
            stepCarry = Math.max(0, d - (pos - step)) % step;
            lx = x; ly = y;
          };
          addEventListener('pointermove', e => {
            if (e.pointerType === 'mouse' && !(e.buttons & 1) && activePtrs.size) activePtrs.clear();
            if (reducedMotion || document.hidden || activePtrs.size || e.pointerType !== 'mouse' || e.buttons !== 0 || e.target !== canvas) {
              setHoverBody(false);
              resetCursorEmit(); return;
            }
            setHoverBody(isOverSkyBody(e.clientX, e.clientY));
            const list = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
            if (list && list.length) { for (let i = 0; i < list.length; i++) emitAlong(list[i].clientX, list[i].clientY); }
            else emitAlong(e.clientX, e.clientY);
          }, { passive: true });
          document.addEventListener('mouseleave', () => { setHoverBody(false); resetCursorEmit(); });
        }
        /* Audio-reactive Sternenschrift typography: focuses motion on Music mode and gently breathes the wordmark
           so readable editorial paragraphs stay pixel-sharp outside #music. */
        const prevInvalidate = invalidateLayout;
        invalidateLayout = () => { prevInvalidate(); invalidateDance(); };
        const updateMusicalType = (t, bass, mid, strength) => {
          const active = viewOf(view);
          if (!active || strength <= .005 || reducedMotion) { resetDance(); return; }
          const lang = page.dataset.lang || 'en';
          if (dancedDirty || dancedView !== view || dancedLang !== lang) {
            const nextTitle = active.querySelector('.view__title');
            if (nextTitle !== dancedTitle) {
              if (dancedTitle) { dancedTitle.style.translate = ''; dancedTitle.style.scale = ''; }
              dancedTitle = nextTitle;
            }
            const nextLines = view === 'music'
              ? [...active.querySelectorAll('.lede .ln')].filter(ln => {
                  const p = ln.closest('[lang]'); return !p || p.getAttribute('lang') === lang;
                })
              : [];
            if (dancedNodes.length && dancedNodes[0] !== nextLines[0]) {
              for (let i = 0; i < dancedNodes.length; i++) dancedNodes[i].style.translate = '';
            }
            dancedNodes = nextLines;
            dancedView = view;
            dancedLang = lang;
            dancedDirty = view === 'music' && nextLines.length === 0;
          }
          const isMusicView = view === 'music';
          const ampTitle = (isMusicView ? .78 : view === 'home' ? .28 : .12) * strength;
          if (dancedTitle) {
            const lift = -(bass * 3.8 + mid * 1.7) * ampTitle;
            const sc = 1 + (bass * .038 + mid * .014) * ampTitle;
            danceState.titleY = lift;
            danceState.titleScale = sc;
            dancedTitle.style.translate = `0 ${lift.toFixed(3)}px`;
            dancedTitle.style.scale = sc.toFixed(5);
          } else {
            danceState.titleY = 0;
            danceState.titleScale = 1;
          }
          const ampLine = (isMusicView ? 1.15 : 0) * strength;
          let sumDy = 0;
          if (ampLine > 0) {
            for (let i = 0; i < dancedNodes.length; i++) {
              const band = smoothBands[(i * 2) % 8];
              const wave = Math.sin(t * 2.4 - i * .72);
              const dy = (-band * 1.15 + wave * .48) * ampLine;
              sumDy += dy;
              dancedNodes[i].style.translate = `0 ${dy.toFixed(3)}px`;
            }
          }
          danceState.lineAvgY = (ampLine > 0 && dancedNodes.length) ? sumDy / dancedNodes.length : 0;
        };
        const drawConstellationParticles = (t, dt) => {
          if (!pts.length) return;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const anchors = [];
          const n = pts.length;
          const p6 = lastBodies && lastBodies.planetSix && lastBodies.planetSix.shadowR >= 4 ? lastBodies.planetSix : null;
          const sr = p6 ? Math.max(11, p6.shadowR) : 0;
          const infl = sr * 8.5, infl2 = infl * infl;
          // Smooth pressure decay (instead of abrupt ring-buffer cuts) + graceful fade-out while dragging
          const dragFade = activePtrs.size ? 2.4 : 1;
          const pressure = n > 140 ? 1 + (n - 140) * .014 : 1;
          const step60 = dt * 60;
          for (let i = n - 1; i >= 0; i--) {
            const p = pts[i];
            const ageBias = n > 140 ? 1 + (1 - i / n) * (pressure - 1) : 1;
            p.heat = 0;
            let inWell = false;
            if (p6 && !p.flash) {
              const gx = p6.x - p.x, gy = p6.y - p.y, gd2 = gx * gx + gy * gy;
              if (gd2 < infl2) {
                const gd = Math.sqrt(gd2);
                // Event horizon capture: star disappears into Planet Six with a fleeting golden photon-ring flare
                if (gd < sr * 1.03) {
                  if (p.anchor && pts.length < 185) {
                    const inv = 1 / Math.max(1, gd), rx = -gx * inv, ry = -gy * inv;
                    pts.push({
                      x: p6.x + rx * sr * 1.07, y: p6.y + ry * sr * 1.07,
                      vx: -ry * 1.15, vy: rx * 1.15,
                      r: p.r * 1.18, life: .22, max: .22,
                      anchor: false, flash: true, heat: 1, col: '#ffe8ba', rgb: [255, 232, 186],
                      twF: 18, twP: 0,
                    });
                  }
                  pts.splice(i, 1);
                  continue;
                }
                // Gravitational slingshot + subtle frame-dragging swirl around Planet Six's photon sphere
                const inv = 1 / Math.max(1, gd), nx = gx * inv, ny = gy * inv;
                const edge = 1 - Math.max(0, (gd - sr * 2.4) / Math.max(1, infl - sr * 2.4));
                const taper = edge * edge * (3 - 2 * edge);
                const accel = (sr * sr * .46) / Math.max(gd2, sr * sr * 1.12) * taper * step60;
                p.vx += nx * accel - ny * accel * .24;
                p.vy += ny * accel + nx * accel * .24;
                const sp = Math.hypot(p.vx, p.vy);
                if (sp > 9.5) { const sc = 9.5 / sp; p.vx *= sc; p.vy *= sc; }
                inWell = true;
                if (gd < sr * 2.5) {
                  p.heat = Math.max(0, 1 - (gd - sr) / (sr * 1.5));
                  // Let closely orbiting stars linger a fraction longer as they whip past the photon ring
                  p.life = Math.min(p.max, p.life + dt * .42 * p.heat);
                }
              }
            }
            p.life -= dt * dragFade * ageBias;
            if (p.life <= 0) { pts.splice(i, 1); continue; }
            p.x += p.vx * step60;
            p.y += p.vy * step60;
            const drag = Math.pow(inWell ? .975 : .94, step60);
            p.vx *= drag; p.vy *= drag;
            if (p.anchor) anchors.push(p);
          }
          // Delicate fleeting Sternenschrift constellation filaments linking nearby anchor stars
          if (anchors.length > 1) {
            ctx.lineWidth = .75;
            ctx.lineCap = 'round';
            const maxD = 72, maxD2 = maxD * maxD;
            const holeBlock2 = sr > 0 ? (sr * 1.06) * (sr * 1.06) : 0;
            for (let i = 0; i < anchors.length; i++) {
              const a = anchors[i], ka = a.life / a.max;
              let links = 0;
              for (let j = i + 1; j < anchors.length && links < 2; j++) {
                const b = anchors[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
                if (d2 < 160 || d2 > maxD2) continue;
                const mx0 = (a.x + b.x) * .5, my0 = (a.y + b.y) * .5;
                if (p6 && (mx0 - p6.x) * (mx0 - p6.x) + (my0 - p6.y) * (my0 - p6.y) < holeBlock2) continue;
                const d = Math.sqrt(d2), kb = b.life / b.max;
                const alpha = (1 - d / maxD) * ka * kb * .34;
                if (alpha <= .02) continue;
                links++;
                const r = (a.rgb[0] + b.rgb[0]) >> 1;
                const g = (a.rgb[1] + b.rgb[1]) >> 1;
                const bl = (a.rgb[2] + b.rgb[2]) >> 1;
                // Gentle Sternenschrift outward bow (matches ConstellationWordmark edge curvature)
                const mx = mx0 - dy * .08, my = my0 + dx * .08;
                ctx.strokeStyle = `rgba(${r},${g},${bl},${alpha.toFixed(3)})`;
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.quadraticCurveTo(mx, my, b.x, b.y);
                ctx.stroke();
              }
            }
          }
          // Twinkling 4-point Sternenschrift star particles (with warm relativistic flare near Planet Six's photon ring)
          let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i], k = p.life / p.max;
            const twinkle = .72 + .28 * Math.sin(t * p.twF + p.twP);
            const heat = p.heat || 0;
            const s = p.r * (.48 + .52 * k) * (1 + heat * .32);
            const pad = (heat > .08 ? s * 1.18 : s) + 4;
            if (p.x - pad < bx0) bx0 = p.x - pad;
            if (p.y - pad < by0) by0 = p.y - pad;
            if (p.x + pad > bx1) bx1 = p.x + pad;
            if (p.y + pad > by1) by1 = p.y + pad;
            ctx.globalAlpha = Math.pow(k, 1.35) * twinkle * (p.anchor ? .96 : .82);
            ctx.drawImage(spriteFor(p.col), p.x - s, p.y - s, s * 2, s * 2);
            if (heat > .08) {
              ctx.globalAlpha = Math.min(1, Math.pow(k, 1.1) * heat * .72);
              const gs = s * 1.18;
              ctx.drawImage(spriteFor('#ffe8ba'), p.x - gs, p.y - gs, gs * 2, gs * 2);
            }
          }
          if (Number.isFinite(bx0)) {
            // Add bow padding for constellation filaments between anchor stars
            dirtyMinX = bx0 - 12; dirtyMinY = by0 - 12; dirtyMaxX = bx1 + 12; dirtyMaxY = by1 + 12; hasDirty = true;
          }
          ctx.restore();
        };
        const tick = now => {
          raf = 0;
          if (document.hidden) { setFxShown(false); resetDance(); lastT = 0; return; }
          const dt = Math.min(.05, lastT ? (now - lastT) / 1000 : .016);
          lastT = now;
          const tSec = now / 1000;
          const targetMusic = view === 'music' ? 1 : 0;
          musicAmt += (targetMusic - musicAmt) * Math.min(1, dt * 3.8);
          if (Math.abs(targetMusic - musicAmt) < .002) musicAmt = targetMusic;

          // Sample real live theme audio spectrum if playing, else calm 54 BPM harmonic pulse on #music
          const live = sound.sample(rawBands);
          const targetLive = live ? 1 : 0;
          liveAmt += (targetLive - liveAmt) * Math.min(1, dt * 3.5);
          if (Math.abs(targetLive - liveAmt) < .002) liveAmt = targetLive;

          const activeStrength = Math.max(musicAmt, liveAmt);
          let bass = 0, mid = 0;
          if (activeStrength > .002) {
            // Dual-stage exponential filter gives liquid-smooth, zero-chatter motion at 60-240 Hz
            const e1 = 1 - Math.exp(-dt * 14);
            const e2 = 1 - Math.exp(-dt * 9.5);
            for (let b = 0; b < 8; b++) {
              // 54 BPM = 0.90 Hz beat (exact tempo of Quiet Horizon Track 0)
              const synth = .26 + .34 * Math.pow(.5 + .5 * Math.sin(tSec * 2.827 - b * .48), 2)
                + .18 * (.5 + .5 * Math.sin(tSec * 1.414 + b * .92));
              const target = live ? rawBands[b] : synth;
              midBands[b] += (target - midBands[b]) * e1;
              smoothBands[b] += (midBands[b] - smoothBands[b]) * e2;
            }
            bass = (smoothBands[0] + smoothBands[1]) * .5;
            mid = (smoothBands[2] + smoothBands[3] + smoothBands[4]) / 3;
          }
          updateMusicalType(tSec, bass, mid, activeStrength);

          if (pts.length > 0) {
            idleHideAt = 0;
            setFxShown(true);
            clearDirtyFx();
            drawConstellationParticles(tSec, dt);
          } else if (shownFx) {
            clearDirtyFx();
            if (!idleHideAt) idleHideAt = now + 1500;
            else if (now >= idleHideAt) { setFxShown(false); idleHideAt = 0; }
          }

          if (pts.length > 0 || activeStrength > .002 || (shownFx && idleHideAt > 0)) raf = requestAnimationFrame(tick);
          else lastT = 0;
        };
        fxWake = () => {
          if (!raf && !document.hidden && (pts.length || view === 'music' || musicAmt > .002 || sound.isOn() || liveAmt > .002))
            raf = requestAnimationFrame(tick);
        };
        document.addEventListener('visibilitychange', () => { if (document.hidden) stopAllFx(); else if (view === 'music' || sound.isOn()) fxWake(); });
      }
    }

    /* Foreground cosmic depth (same-context inside #kchoal-solar) & music-synced "O-Finsternis" choreography:
       - Whenever any zoomed/rotated planet, the Sun, or Planet Six overlaps the active view's Sternenschrift text
         (#views — while Header & Footer stay always unobstructed), we composite DIRECTLY inside #kchoal-solar's own
         WebGL2 context via same-context gl.copyTexSubImage2D (pure VRAM-to-VRAM of only the small overlap rect —
         zero second WebGL context, zero cross-context Firefox GPU->CPU readback, <0.1 ms even at 4K/Retina!):
          1) Planets & Sun stand cleanly in front of text (solid core occludes letters, outer rings/corona shimmer over).
          2) Planet Six bends all Sternenschrift text & live animated KCHOALEIDOSCOPE through the exact Schwarzschild
             gravitational lens (SolarPlanetSixLensPass: Einstein ring, inverted secondary arc, 3-tap radial AA, and
             pitch-black event-horizon occlusion with front golden rings shining over the bent letters).
        - KCHOALEIDOSCOPE renders live into a same-context WebGL2 FBO during overlap so its gyroscope O, twinkling stars
          and float stay continuously animated while planets pass in front of it or Planet Six bends it.
        - All layout boxes & static text snapshots are cached per (view, lang, size) -> ZERO per-frame layout reads. */
    if ('WebGL2RenderingContext' in window) {
      const FG_VS = `#version 300 es
precision highp float;
void main() {
  vec2 clip = gl_VertexID == 1 ? vec2(3.0, -1.0) : (gl_VertexID == 2 ? vec2(-1.0, 3.0) : vec2(-1.0, -1.0));
  gl_Position = vec4(clip, 0.0, 1.0);
}`;
      const FG_FS = `#version 300 es
precision highp float;
uniform sampler2D uSolarTex;
uniform sampler2D uTextTex;
uniform vec2 uCopyOrigin;
uniform vec2 uCopyTexSize;
uniform float uBufH;
uniform float uDpr;
uniform vec4 uTextRect;
uniform vec4 uClip;
uniform vec4 uP6Center;
uniform vec4 uP6Params;
uniform int uBodyCount;
uniform vec4 uBodies[6];
uniform float uFront;
out vec4 fragColor;

vec4 fetchText(vec2 cssPx) {
  if (cssPx.x < uClip.x || cssPx.x > uClip.z || cssPx.y < uClip.y || cssPx.y > uClip.w) return vec4(0.0);
  float th = abs(uTextRect.w);
  vec2 sz = vec2(uTextRect.z, th);
  vec2 p = cssPx - uTextRect.xy;
  vec2 inB = smoothstep(vec2(-1.5), vec2(0.0), p) * smoothstep(vec2(-1.5), vec2(0.0), sz - p);
  float v = inB.x * inB.y;
  if (v <= 0.001) return vec4(0.0);
  vec2 uv = clamp(p, vec2(0.5), sz - vec2(0.5)) / sz;
  if (uTextRect.w < 0.0) uv.y = 1.0 - uv.y;
  return texture(uTextTex, uv) * v;
}

void main() {
  vec2 vCss = vec2(gl_FragCoord.x / uDpr, (uBufH - gl_FragCoord.y) / uDpr);

  vec4 tc = vec4(0.0);
  float p6CoreA = 0.0;
  bool lensed = false;
  float r = 999.0;

  if (uP6Center.w > 0.5 && uP6Center.z > 0.5) {
    vec2 delta = vCss - uP6Center.xy;
    float dist = length(delta);
    float shadowR = uP6Center.z;
    r = dist / shadowR;
    float einsteinK = uP6Params.x;
    float reach = uP6Params.y;
    float strength = uP6Params.z;

    if (r < 1.08) {
      p6CoreA = (1.0 - smoothstep(0.95, 1.04, r)) * uFront;
    }
    if (uP6Center.w > 1.5 && r < reach && dist > 1e-3) {
      lensed = true;
      vec2 dir = delta / dist;
      float t = clamp((r - 1.55) / max(reach - 1.55, 0.01), 0.0, 1.0);
      float taper = 1.0 - t * t * (3.0 - 2.0 * t);
      float kE2 = einsteinK * einsteinK * strength;
      float beta = r - (kE2 / max(r, 0.15)) * taper;
      vec2 srcCss = uP6Center.xy + dir * (beta * shadowR);
      float dBetaDr = 1.0 + (kE2 / max(r * r, 0.04)) * taper;
      if (r < einsteinK * 1.32 && dBetaDr > 1.35) {
        vec2 radStep = dir * (0.38 * dBetaDr);
        tc = fetchText(srcCss) * 0.50 + (fetchText(srcCss + radStep) + fetchText(srcCss - radStep)) * 0.25;
      } else {
        tc = fetchText(srcCss);
      }
      float secondaryFade = mix(0.68, 1.0, smoothstep(0.98, max(einsteinK, 1.05), r));
      tc *= mix(1.0, secondaryFade, strength);
      tc *= mix(1.0, smoothstep(0.96, 1.05, r), uFront);
    }
  }

  if (!lensed) {
    tc = fetchText(vCss);
  }
  if (tc.a <= 0.001) discard;

  // Non-lensed path: pure premultiplied alpha blend behind planet/Sun discs (ZERO copyTexSubImage2D / ZERO GMEM flush!).
  if (!lensed) {
    float bodyA = 0.0;
    for (int i = 0; i < 6; i++) {
      if (i >= uBodyCount) break;
      vec4 b = uBodies[i];
      float d = length(vCss - b.xy);
      float br = b.z;
      if (b.w > 0.5) {
        if (d < br * 1.45) bodyA = max(bodyA, 1.0 - smoothstep(br * 0.78, br * 1.35, d));
      } else if (d < br * 1.08) {
        bodyA = max(bodyA, 1.0 - smoothstep(br * 0.94, br * 1.04, d));
      }
    }
    float keep = 1.0 - max(p6CoreA, bodyA * uFront);
    if (keep <= 0.001) discard;
    fragColor = tc * keep;
    return;
  }

  // Lensed path (strictly inside Planet Six's tight lens circle): blends lensed text with Einstein photon ring in front.
  vec2 copyUv = (gl_FragCoord.xy - uCopyOrigin) / uCopyTexSize;
  vec3 solarRgb = texture(uSolarTex, copyUv).rgb;
  float solarLuma = max(solarRgb.r, max(solarRgb.g, solarRgb.b));
  float ringFront = (1.0 - smoothstep(1.12, 2.75, r)) * smoothstep(0.05, 0.32, solarLuma) * uFront;

  float bodyA = 0.0;
  for (int i = 0; i < 6; i++) {
    if (i >= uBodyCount) break;
    vec4 b = uBodies[i];
    float d = length(vCss - b.xy);
    float br = b.z;
    if (b.w > 0.5) {
      if (d < br * 2.60) {
        float core = 1.0 - smoothstep(br * 0.78, br * 1.08, d);
        float corona = (1.0 - smoothstep(br * 0.82, br * 2.55, d)) * smoothstep(0.06, 0.42, solarLuma);
        bodyA = max(bodyA, clamp(max(core, corona), 0.0, 1.0));
      }
    } else if (d < br * 1.72) {
      float disc = 1.0 - smoothstep(br * 0.95, br * 1.05, d);
      float aura = (1.0 - smoothstep(br * 0.95, br * 1.68, d)) * smoothstep(0.08, 0.36, solarLuma) * 0.92;
      bodyA = max(bodyA, clamp(max(disc, aura), 0.0, 1.0));
    }
  }

  vec3 comp = tc.rgb + solarRgb * (1.0 - tc.a);
  if (ringFront > 0.001) {
    comp = min(comp + solarRgb * (ringFront * 0.94 * tc.a), vec3(1.0));
  }
  float occl = max(p6CoreA, bodyA * uFront);
  if (occl > 0.001) {
    comp = mix(comp, solarRgb, occl);
  }
  fragColor = vec4(comp, 1.0);
}`;

      // Same-context GL state bound lazily to #kchoal-solar's own WebGL2RenderingContext (0 second context).
      // Two independent cached layer textures (title + text) + pre-allocated 512x512 lens copy texture -> 0 mid-drag uploads!
      let boundGl = null, fgFailed = false, copyFmt = 0;
      let prog = null, vao = null, solarCopyTex = null;
      let copyTexW = 0, copyTexH = 0;
      let wmFbo = null, wmFboTex = null, wmFboW = 0, wmFboH = 0;
      let uSolarTex = null, uTextTex = null, uCopyOrigin = null, uCopyTexSize = null;
      let uBufH = null, uDpr = null, uTextRect = null, uClip = null;
      let uP6Center = null, uP6Params = null, uBodyCount = null, uBodies = null, uFront = null;
      const makeLayer = kind => {
        const c = document.createElement('canvas');
        return { kind, canvas: c, ctx: c.getContext('2d', { alpha: true }), tex: null, snap: null, dirty: true, uploaded: false, gen: 0, pendingGen: 0, recheckAt: 0 };
      };
      const titleLayer = makeLayer(0), textLayer = makeLayer(1);
      const veil = { canvas: document.createElement('canvas'), tex: null, key: '', some: false };

      const resetGlHandles = () => {
        boundGl = null; fgFailed = false;
        prog = null; vao = null; solarCopyTex = null;
        copyTexW = 0; copyTexH = 0;
        wmFbo = null; wmFboTex = null; wmFboW = 0; wmFboH = 0;
        veil.tex = null; veil.key = '';
        titleLayer.tex = null; titleLayer.uploaded = false;
        textLayer.tex = null; textLayer.uploaded = false;
      };
      const ensureWmFbo = (gl, w, h) => {
        const tw = Math.max(2, w | 0), th = Math.max(2, h | 0);
        if (wmFbo && wmFboTex && wmFboW === tw && wmFboH === th) return true;
        if (!wmFbo) wmFbo = gl.createFramebuffer();
        if (!wmFboTex) {
          wmFboTex = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, wmFboTex);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        }
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, wmFboTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, tw, th, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, wmFbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, wmFboTex, 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.activeTexture(gl.TEXTURE0);
        wmFboW = tw; wmFboH = th;
        return true;
      };
      const allocCopyTex = (gl, w, h) => {
        copyTexW = w; copyTexH = h;
        const bpp = copyFmt === gl.RGBA ? 4 : 3;
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, solarCopyTex);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, copyFmt, copyTexW, copyTexH, 0, copyFmt, gl.UNSIGNED_BYTE, new Uint8Array(copyTexW * copyTexH * bpp));
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
        gl.bindTexture(gl.TEXTURE_2D, null);
      };
      const ensureSameGl = gl => {
        if (!gl || (gl.isContextLost && gl.isContextLost())) return false;
        if (gl === boundGl) return !fgFailed && !!prog;
        resetGlHandles();
        boundGl = gl;
        const compileSh = (type, src) => {
          const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
          if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { gl.deleteShader(s); return null; }
          return s;
        };
        const vs = compileSh(gl.VERTEX_SHADER, FG_VS), fs = compileSh(gl.FRAGMENT_SHADER, FG_FS);
        const p = vs && fs ? gl.createProgram() : null;
        if (p) {
          gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p);
          gl.deleteShader(vs); gl.deleteShader(fs);
        }
        if (!p || !gl.getProgramParameter(p, gl.LINK_STATUS)) { if (p) gl.deleteProgram(p); fgFailed = true; return false; }
        prog = p;
        vao = gl.createVertexArray();
        const makeTex = () => {
          const t = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, t);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          return t;
        };
        solarCopyTex = makeTex();
        titleLayer.tex = makeTex();
        textLayer.tex = makeTex();
        veil.tex = makeTex();
        copyFmt = (gl.getContextAttributes && gl.getContextAttributes().alpha) ? gl.RGBA : gl.RGB;
        // Pre-allocate tight lens patch buffer ONCE (512x512 -> 0 reallocations mid-drag!).
        allocCopyTex(gl, 512, 512);
        uSolarTex = gl.getUniformLocation(prog, 'uSolarTex');
        uTextTex = gl.getUniformLocation(prog, 'uTextTex');
        uCopyOrigin = gl.getUniformLocation(prog, 'uCopyOrigin');
        uCopyTexSize = gl.getUniformLocation(prog, 'uCopyTexSize');
        uBufH = gl.getUniformLocation(prog, 'uBufH');
        uDpr = gl.getUniformLocation(prog, 'uDpr');
        uTextRect = gl.getUniformLocation(prog, 'uTextRect');
        uClip = gl.getUniformLocation(prog, 'uClip');
        uP6Center = gl.getUniformLocation(prog, 'uP6Center');
        uP6Params = gl.getUniformLocation(prog, 'uP6Params');
        uBodyCount = gl.getUniformLocation(prog, 'uBodyCount');
        uBodies = gl.getUniformLocation(prog, 'uBodies');
        uFront = gl.getUniformLocation(prog, 'uFront');
        gl.useProgram(prog);
        gl.uniform1i(uSolarTex, 0);
        gl.uniform1i(uTextTex, 1);
        gl.useProgram(null);
        return true;
      };

      // Cached tight resting text boxes per (view, lang, W, H): refreshed post-paint (never forcing synchronous
      // layout on frame 0 of a view switch inside onSolarFrame!) and retained across view switches.
      const boxCache = new Map();
      let boxesPending = false;
      let boxesDirty = true;
      const markLayerDirty = (layer, keepSnap) => { layer.dirty = true; layer.gen++; layer.pendingGen = 0; layer.recheckAt = 0; if (!keepSnap) { layer.snap = null; layer.uploaded = false; } };
      const markFgLayoutDirty = clearCache => {
        if (clearCache) boxCache.clear();
        boxesDirty = true;
        markLayerDirty(titleLayer); markLayerDirty(textLayer);
      };
      const prevInv2 = invalidateLayout;
      invalidateLayout = clearCache => { prevInv2(); markFgLayoutDirty(clearCache !== false); };
      views.addEventListener('scroll', () => markFgLayoutDirty(true), { passive: true, capture: true });

      // Cached SVG Image objects for full-Retina 3-arg vector drawing (titles) + composite SVG blob baking (text blocks).
      const svgImgCache = new Map();
      const getSvgImg = url => {
        if (!url) return null;
        const hit = svgImgCache.get(url);
        if (hit) return hit.ready ? hit.img : (hit.failed ? false : null);
        const entry = { ready: false, failed: false, img: null };
        svgImgCache.set(url, entry);
        const img = new Image();
        img.decoding = 'async';
        img.onerror = () => { entry.failed = true; markLayerDirty(titleLayer); };
        img.onload = () => {
          if ((img.naturalWidth || 0) <= 0 || (img.naturalHeight || 0) <= 0) { entry.failed = true; return; }
          entry.img = img; entry.ready = true;
          markLayerDirty(titleLayer);
        };
        img.src = new URL(url, document.baseURI).href;
        return null;
      };
      const warmViewBmps = el => {
        if (!el) return;
        el.querySelectorAll('.view__title .st').forEach(t => {
          if (!shown(t)) return;
          const src = t.dataset.src || t.getAttribute('src');
          if (src) getSvgImg(src);
        });
      };
      whenCalm(() => warmViewBmps(viewOf(view)));

      const bodyArr = new Float32Array(24);
      let hiddenTitle = null, hiddenText = null, fgVeilTextOff = false;
      let holdTitleUntil = 0, holdTextUntil = 0, textInAt = 0;
      const TEXT_FRONT_AFTER = 1600;
      let pendingTitleFlag = false, pendingTitleView = null, pendingTitleLang = '';
      refreshPendingTitle = el => {
        const target = el || viewOf(view);
        pendingTitleView = target || null;
        pendingTitleLang = page.dataset.lang || 'en';
        pendingTitleFlag = !!(target && [...target.querySelectorAll('.view__title img.st:not(.set)')].some(shown));
      };
      const hasPendingTitle = active => {
        const l = page.dataset.lang || 'en';
        if (pendingTitleView !== active || pendingTitleLang !== l) refreshPendingTitle(active);
        return pendingTitleFlag;
      };

      // Zero-CSS-mask DOM handoff: toggle opacity:0 ONCE on enter and '' ONCE on exit (0 DOM mutations/frame,
      // keeps links clickable, pauses hidden Wordmark WebGL loop, and drops text veil ONLY when text overlaps).
      const setHiddenEls = (tEl, xEl) => {
        if (hiddenTitle && hiddenTitle !== tEl) { hiddenTitle.style.opacity = ''; hiddenTitle = null; }
        if (hiddenText && hiddenText !== xEl) { hiddenText.classList.remove('in-sky'); hiddenText = null; }
        if (tEl && hiddenTitle !== tEl) { tEl.style.opacity = '0'; hiddenTitle = tEl; }
        if (xEl && hiddenText !== xEl) { xEl.classList.add('in-sky'); hiddenText = xEl; }
        const hideWm = !!(tEl && view === 'home');
        if (hideWm !== wmHiddenByFg) { wmHiddenByFg = hideWm; syncWordmarkVis(); }
        const hideVeil = !!xEl;
        if (hideVeil !== fgVeilTextOff) { views.classList.toggle('is-fg-text', hideVeil); fgVeilTextOff = hideVeil; }
      };
      const hideFg = () => { holdTitleUntil = 0; holdTextUntil = 0; setHiddenEls(null, null); };
      hideFgNow = hideFg;
      clearFg = () => { hideFg(); resetGlHandles(); markFgLayoutDirty(); };

      // Recover cleanly from WebGL context loss (returns text immediately to DOM, resets GL handles on restore).
      sky.addEventListener('webglcontextlost', () => { hideFg(); resetGlHandles(); }, true);
      sky.addEventListener('webglcontextrestored', () => { resetGlHandles(); markFgLayoutDirty(true); }, true);

      const elTranslate = el => {
        if (!el) return [0, 0];
        const cs = getComputedStyle(el);
        let x = 0, y = 0;
        const tr = cs.transform;
        if (tr && tr !== 'none') {
          const m = tr.startsWith('matrix3d(') ? tr.slice(9, -1).split(',') : tr.startsWith('matrix(') ? tr.slice(7, -1).split(',') : null;
          if (m) {
            x += m.length === 16 ? (+m[12] || 0) : (+m[4] || 0);
            y += m.length === 16 ? (+m[13] || 0) : (+m[5] || 0);
          }
        }
        const tl = cs.translate;
        if (tl && tl !== 'none') {
          const p = tl.trim().split(/\s+/);
          x += parseFloat(p[0]) || 0;
          if (p.length > 1) y += parseFloat(p[1]) || 0;
        }
        return [x, y];
      };
      const entryOffset = entry => {
        if (entry.kind === 0) {
          // On home with live Wordmark, WordmarkScene already floats itself -> 0 getComputedStyle() calls per frame!
          if (!entry.animEl) return [0, danceState.titleY, danceState.titleScale];
          const [ax, ay] = elTranslate(entry.animEl);
          return [ax, ay + danceState.titleY, danceState.titleScale];
        }
        // Body paragraphs rest pixel-sharp (no continuous CSS hover-copy) -> 0 getComputedStyle() calls per frame!
        return [0, danceState.lineAvgY, 1];
      };

      // All type of a view goes behind the worlds while the sky is turned, only the safety note always stays in front.
      const starTexts = active => shownTexts(active).filter(el => el.offsetWidth && el.closest('.view__text'));   // not the links a view keeps hidden
      const plainTexts = active => [...active.querySelectorAll('.view__text :is(.availability-ios,.detail,.small,.film-btn)')]
        .filter(el => el.offsetWidth && !el.dataset.st && !(active.id === 'app' && el.matches('.small')));

      const measureActiveTextBoxes = (active, vKey, lang, W, H) => {
        const boxes = [];
        const title = active.querySelector('.view__title');
        if (title) {
          const animEl = active.dataset.view === 'home'
            ? (wmBox && !wmBox.classList.contains('is-live') ? wmBox.querySelector('.wm__still') : null)
            : (Array.from(title.children).find(shown) || title.firstElementChild);
          const target = active.dataset.view === 'home' && wmBox ? wmBox : (animEl || title);
          const r = target.getBoundingClientRect();
          const [ox, oy, sc] = entryOffset({ kind: 0, el: title, animEl });
          if (r.width > 1 && r.height > 1) {
            // Unscale cached title rect back to resting 1.0x geometry so layerRect() never double-scales.
            const inv = sc > .01 ? 1 / sc : 1;
            const uw = r.width * inv, uh = r.height * inv;
            const cx = r.left + r.width * .5 - ox, cy = r.top + r.height * .5 - oy;
            const ul = cx - uw * .5, ut = cy - uh * .5;
            const wmRect = active.dataset.view === 'home' && wmBox ? [ul, ut, uw, uh] : null;
            boxes.push({ kind: 0, el: title, animEl, wmRect, b: [ul - 6, ut - 6, ul + uw + 6, ut + uh + 6] });
          }
        }
        const tx = active.querySelector('.view__text');
        if (tx) {
          const [ox, oy] = elTranslate(tx);
          let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
          const addRect = (r, dx, dy) => {
            if (r.width < 1 || r.height < 1) return;
            const l = r.left - ox - dx, t = r.top - oy - dy;
            if (l < x0) x0 = l; if (t < y0) y0 = t;
            if (l + r.width > x1) x1 = l + r.width;
            if (t + r.height > y1) y1 = t + r.height;
          };
          const musicLns = [];
          starTexts(active).forEach(el => {
            const lns = el.querySelectorAll('.ln');
            if (lns.length) {
              const isLede = el.matches('.lede');
              lns.forEach(ln => {
                const [lx, ly] = elTranslate(ln);
                addRect(ln.getBoundingClientRect(), lx, ly);
                if (isLede) musicLns.push(ln);
              });
            } else {
              addRect(el.getBoundingClientRect(), 0, 0);
            }
          });
          plainTexts(active).forEach(el => addRect(el.getBoundingClientRect(), 0, 0));
          if (!Number.isFinite(x0)) {
            const r = tx.getBoundingClientRect();
            if (r.width > 1 && r.height > 1) { x0 = r.left - ox; y0 = r.top - oy; x1 = r.right - ox; y1 = r.bottom - oy; }
          }
          if (Number.isFinite(x0) && x1 - x0 > 1 && y1 - y0 > 1) {
            boxes.push({ kind: 1, el: tx, animEl: tx, musicLns, b: [x0 - 6, y0 - 6, x1 + 6, y1 + 6] });
          }
        }
        if (boxes.length) boxCache.set(`${vKey}|${lang}|${Math.round(W)}x${Math.round(H)}`, boxes);
        boxesDirty = false;
        markLayerDirty(titleLayer); markLayerDirty(textLayer);
        return boxes;
      };
      // Returns cached resting text boxes in O(1) without forcing synchronous layout inside onSolarFrame.
      // On an uncached view, schedules measurement cleanly post-paint (36 ms, still inside the 50 ms enter delay!).
      const getActiveTextBoxes = (active, W, H) => {
        const lang = page.dataset.lang || 'en';
        const key = `${view}|${lang}|${Math.round(W)}x${Math.round(H)}`;
        const hit = boxCache.get(key);
        if (hit) { boxesDirty = false; return hit; }
        if (!boxesPending) {
          boxesPending = true;
          const vSnap = view, lSnap = lang, wSnap = W, hSnap = H;
          setTimeout(() => {
            boxesPending = false;
            const cur = viewOf(view);
            if (cur && cur.classList.contains('is-on') && view === vSnap && (page.dataset.lang || 'en') === lSnap) {
              measureActiveTextBoxes(cur, vSnap, lSnap, wSnap, hSnap);
            }
          }, 36);
        }
        return null;
      };
      getActiveBoxes = () => {
        const lang = page.dataset.lang || 'en';
        const W = sky.clientWidth || innerWidth, H = sky.clientHeight || innerHeight;
        return boxCache.get(`${view}|${lang}|${Math.round(W)}x${Math.round(H)}`) || null;
      };
      const circleHitsRect = (cx, cy, rad, b) => {
        const nx = Math.max(b[0], Math.min(cx, b[2])), ny = Math.max(b[1], Math.min(cy, b[3]));
        const dx = cx - nx, dy = cy - ny;
        return dx * dx + dy * dy <= rad * rad;
      };

      // Independent full-Retina Sternenschrift snapshot per layer (titleLayer / textLayer):
      // baked once in resting coordinates at native DPR (up to 2.6x) as true vector SVG -> pixel-identical to DOM!
      const ensureLayer = (layer, active, W, H, entry) => {
        if (!layer.ctx || !entry) return null;
        if (!layer.dirty && layer.snap && layer.snap.ready) return layer.snap;
        if (layer.pendingGen === layer.gen && layer.pendingGen > 0) return (layer.snap && layer.snap.ready) ? layer.snap : null;

        const b = entry.b;
        const x0 = Math.max(0, Math.floor(b[0] - 18)), y0 = Math.max(0, Math.floor(b[1] - 18));
        const x1 = Math.min(W, Math.ceil(b[2] + 18)), y1 = Math.min(H, Math.ceil(b[3] + 18));
        const vw = x1 - x0, vh = y1 - y0;
        if (vw < 4 || vh < 4) return null;

        const dpr = Math.min(window.devicePixelRatio || 1, 2.6);
        const pw = Math.max(2, Math.round(vw * dpr)), ph = Math.max(2, Math.round(vh * dpr));
        const [ox, oy, scVal] = entryOffset(entry);
        const scInv = scVal > .01 ? 1 / scVal : 1;

        if (layer.kind === 0) {
          if (layer.canvas.width !== pw || layer.canvas.height !== ph) { layer.canvas.width = pw; layer.canvas.height = ph; }
          const sc = layer.ctx;
          // Use identity transform with physical-pixel dest rects so Firefox Gecko rasterizes SVG Images at full dpr (2.6x) instead of 1x CSS size!
          sc.setTransform(1, 0, 0, 1, 0, 0);
          sc.clearRect(0, 0, pw, ph);
          sc.globalAlpha = 1;
          let allReady = true;
          if (active.dataset.view === 'home' && wmBox) {
            const wmImg = wmBox.querySelector('.wordmark');
            if (wmImg && wmImg.complete && wmImg.naturalWidth > 0) {
              const r = wmBox.getBoundingClientRect();
              if (r.width > 1 && r.height > 1) sc.drawImage(wmImg, (r.left - ox - x0) * dpr, (r.top - oy - y0) * dpr, r.width * dpr, r.height * dpr);
            } else {
              allReady = false;
              if (wmImg) wmImg.addEventListener('load', markFgLayoutDirty, { once: true });
            }
          } else {
            active.querySelectorAll('.view__title .st').forEach(t => {
              if (!shown(t)) return;
              const src = t.dataset.src || t.getAttribute('src');
              const img = getSvgImg(src);
              if (img === null || img === false) { allReady = false; return; }
              const r = t.getBoundingClientRect();
              const uw = r.width * scInv, uh = r.height * scInv;
              const ul = r.left + r.width * .5 - ox - uw * .5, ut = r.top + r.height * .5 - oy - uh * .5;
              if (uw > 1 && uh > 1) sc.drawImage(img, (ul - x0) * dpr, (ut - y0) * dpr, uw * dpr, uh * dpr);
            });
          }
          layer.snap = { x: x0, y: y0, w: vw, h: vh, tx: 0, ty: 0, ready: allReady };
          layer.dirty = !allReady;
          layer.uploaded = false;
          return layer.snap;
        }

        // textLayer: blit each already-Retina <canvas class="wd"> tile directly onto textLayer.canvas (<0.3 ms sync,
        // zero SVG Blob serialization or async decode, pixel-identical to DOM!).
        let allReady = true, needsSettle = false;
        const wordDraws = [], marks = [], underlines = [];
        starTexts(active).forEach(el => {
          const stx = el.querySelector('.stx');
          if (!stx) { allReady = false; return; }
          const csOp = Number.parseFloat(getComputedStyle(stx).opacity);
          const pOp = Number.isFinite(csOp) ? csOp : 1;
          const lns = stx.querySelectorAll('.ln');
          for (let li = 0; li < lns.length; li++) {
            const ln = lns[li];
            const [lnTx, lnTy] = elTranslate(ln);
            const wds = ln.querySelectorAll('canvas.wd');
            for (let i = 0; i < wds.length; i++) {
              const wd = wds[i];
              if (!wd._ready) { allReady = false; continue; }
              const r = wd.getBoundingClientRect();
              if (r.width < 1 || r.height < 1) continue;
              const [wdTx, wdTy] = elTranslate(wd);
              if (wdTx || wdTy) needsSettle = true;
              wordDraws.push({ wd, x: r.left - ox - lnTx - wdTx - x0, y: r.top - oy - lnTy - wdTy - y0, w: r.width, h: r.height, op: pOp });
            }
            ln.querySelectorAll('img.mark').forEach(m => {
              if (!m.complete || !m.naturalWidth) { allReady = false; m.addEventListener('load', () => markLayerDirty(textLayer), { once: true }); return; }
              const r = m.getBoundingClientRect();
              if (r.width < 1 || r.height < 1) return;
              const [mTx, mTy] = elTranslate(m);
              marks.push({ img: m, x: r.left - ox - lnTx - mTx - x0, y: r.top - oy - lnTy - mTy - y0, w: r.width, h: r.height, op: pOp });
            });
            if (el.closest('a.go')) {
              const r = ln.getBoundingClientRect();
              if (r.width >= 4) underlines.push({ x: r.left - ox - lnTx - x0, y: r.bottom - oy - lnTy - y0 - 1, w: r.width, op: pOp });
            }
          }
        });
        if (!allReady) return (layer.snap && layer.snap.ready) ? layer.snap : null;

        if (layer.canvas.width !== pw || layer.canvas.height !== ph) { layer.canvas.width = pw; layer.canvas.height = ph; }
        const sc = layer.ctx;
        sc.setTransform(1, 0, 0, 1, 0, 0);
        sc.clearRect(0, 0, pw, ph);
        for (let i = 0; i < wordDraws.length; i++) {
          const w = wordDraws[i]; sc.globalAlpha = w.op;
          sc.drawImage(w.wd, w.x * dpr, w.y * dpr, w.w * dpr, w.h * dpr);
        }
        for (let i = 0; i < marks.length; i++) {
          const m = marks[i]; sc.globalAlpha = m.op; sc.drawImage(m.img, m.x * dpr, m.y * dpr, m.w * dpr, m.h * dpr);
        }
        for (let i = 0; i < underlines.length; i++) {
          const u = underlines[i]; sc.globalAlpha = u.op;
          const ux = u.x * dpr, uy = u.y * dpr, uw = u.w * dpr;
          // the same line and diamond as a.go .ln::after and ::before in site.css
          const grd = sc.createLinearGradient(ux, 0, ux + uw, 0);
          [[0, 'rgba(255,197,139,0)'], [.38, '#ffc58b'], [.5, '#ffecd3'], [.62, '#ffc58b'], [1, 'rgba(255,197,139,0)']].forEach(([at, c]) => grd.addColorStop(at, c));
          sc.fillStyle = grd;
          sc.fillRect(ux, uy, uw, Math.max(1, dpr));
          sc.save();
          sc.translate(ux + uw / 2 + .5 * dpr, uy + .5 * dpr); sc.rotate(Math.PI / 4);
          sc.fillStyle = '#ffdfaa'; sc.shadowColor = '#ffae50'; sc.shadowBlur = 7 * dpr;
          sc.fillRect(-2.5 * dpr, -2.5 * dpr, 5 * dpr, 5 * dpr);
          sc.restore();
        }
        sc.globalAlpha = 1;
        const plain = plainTexts(active);
        plain.forEach(el => paintPlain(sc, el, x0 + ox, y0 + oy, dpr));
        [...starTexts(active), ...plain].forEach(el => el.classList.add('sky-type'));   // hidden by .in-sky, and only what is painted here
        layer.snap = { x: x0, y: y0, w: vw, h: vh, tx: 0, ty: 0, ready: true };
        layer.dirty = false;
        layer.uploaded = false;
        layer.recheckAt = needsSettle ? performance.now() + 750 : 0;
        return layer.snap;
      };
      // Flat type and the film button, painted where the page has them: letter by letter, so spacing and breaks are the page's.
      const paintPlain = (sc, el, x0, y0, dpr) => {
        if (el.matches('.film-btn')) {
          const r = el.getBoundingClientRect(), cs = getComputedStyle(el), lw = (parseFloat(cs.borderTopWidth) || 1) * dpr;
          const x = (r.left - x0) * dpr + lw / 2, y = (r.top - y0) * dpr + lw / 2, w = r.width * dpr - lw, h = r.height * dpr - lw;
          sc.beginPath();
          sc.arc(x + h / 2, y + h / 2, h / 2, Math.PI / 2, Math.PI * 1.5); sc.arc(x + w - h / 2, y + h / 2, h / 2, -Math.PI / 2, Math.PI / 2); sc.closePath();
          sc.fillStyle = cs.backgroundColor; sc.fill();
          sc.strokeStyle = cs.borderTopColor; sc.lineWidth = lw; sc.stroke();
          const svg = el.querySelector('svg'), path = svg && svg.querySelector('path');
          if (path) {
            const i = svg.getBoundingClientRect(), k = i.width * dpr / 24;
            sc.save(); sc.translate((i.left - x0) * dpr, (i.top - y0) * dpr); sc.scale(k, k);
            sc.fillStyle = getComputedStyle(svg).color; sc.fill(new Path2D(path.getAttribute('d'))); sc.restore();
          }
        }
        const nodes = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange();
        sc.save(); sc.textBaseline = 'alphabetic'; sc.textAlign = 'left';
        for (let n = nodes.nextNode(); n; n = nodes.nextNode()) {
          const cs = getComputedStyle(n.parentElement);
          sc.font = `${cs.fontStyle} ${cs.fontWeight} ${parseFloat(cs.fontSize) * dpr}px ${cs.fontFamily}`;
          sc.fillStyle = cs.color;
          const ascent = sc.measureText('x').fontBoundingBoxAscent;
          for (let i = 0; i < n.length; i++) {
            if (!n.data[i].trim()) continue;
            range.setStart(n, i); range.setEnd(n, i + 1);
            const r = range.getBoundingClientRect();
            if (r.width > 0) sc.fillText(n.data[i], (r.left - x0) * dpr, (r.top - y0) * dpr + ascent);
          }
        }
        sc.restore();
      };

      /* The dark veils behind the type are the ::before gradients in site.css. They lie over the sky, so type drawn into the
         sky would be dimmed by them, and dropping them makes the whole sky jump brighter. While type is in the sky the very
         same gradients are painted under it instead and the CSS ones are hidden. */
      const veilOf = (el, W) => {
        const cs = el && getComputedStyle(el, '::before');
        const g = cs && cs.content !== 'none' && cs.display !== 'none' && /^(linear|radial)-gradient\((.*)\)$/.exec(cs.backgroundImage);
        if (!g) return null;
        const parts = g[2].split(/,(?![^(]*\))/).map(t => t.trim()), isStop = t => /^(rgb|transparent)/.test(t);
        const stops = parts.filter(isStop).map((t, i, all) => {
          const at = /([\d.]+)%$/.exec(t), a = /rgba\([^)]*[,/]\s*([\d.]+)\)/.exec(t);
          return [at ? at[1] / 100 : i / (all.length - 1), t.startsWith('transparent') ? 0 : a ? +a[1] : 1];
        });
        const fixed = cs.position === 'fixed', r = fixed ? { left: 0, top: 0 } : el.getBoundingClientRect(), [tx, ty] = elTranslate2d(cs.transform);
        const w = parseFloat(cs.width), h = parseFloat(cs.height), x = r.left + parseFloat(cs.left) + tx, y = r.top + parseFloat(cs.top) + ty;
        if (stops.length < 2 || ![x, y, w, h].every(Number.isFinite) || w < 1 || h < 1) return null;
        return { kind: g[1], shape: isStop(parts[0]) ? '' : parts[0], stops, x, y, w, h };
      };
      const elTranslate2d = tr => { const m = /^matrix\(([^)]*)\)$/.exec(tr || ''), v = m ? m[1].split(',') : []; return [+v[4] || 0, +v[5] || 0]; };
      const paintVeil = (gl, active, W, H, title, text) => {
        const key = `${view}|${page.dataset.lang}|${W}x${H}|${+title}${+text}|${textLayer.gen}`;
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, veil.tex);
        if (key !== veil.key) {
          const tx = active.querySelector('.view__text'), K = 4;
          const list = [...(text ? [active, tx, ...[...tx.querySelectorAll('.small')].filter(el => el.offsetWidth)] : []), ...(title ? [active.querySelector('.view__title')] : [])].map(el => veilOf(el, W)).filter(Boolean);
          const c = veil.canvas, cw = Math.ceil(W / K), ch = Math.ceil(H / K);
          if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
          const x = c.getContext('2d');
          x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cw, ch);
          list.forEach(v => {
            x.setTransform(cw / W, 0, 0, ch / H, 0, 0);
            let g;
            if (v.kind === 'linear') {
              const up = v.shape === 'to top' || v.shape === '0deg';
              g = x.createLinearGradient(0, up ? v.y + v.h : v.y, 0, up ? v.y : v.y + v.h);
            } else {
              const [size, at] = v.shape.split(/(?:^| )at /), sz = /([\d.]+)% ([\d.]+)%/.exec(size || ''), ct = /([\d.]+)% ([\d.]+)%/.exec(at || '');
              const rx = sz ? v.w * sz[1] / 100 : v.w / 2, ry = sz ? v.h * sz[2] / 100 : v.h / 2;
              const cx = v.x + v.w * (ct ? ct[1] / 100 : .5), cy = v.y + v.h * (ct ? ct[2] / 100 : .5);
              x.translate(cx, cy); x.scale(rx, ry);
              g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
              v = { ...v, x: (v.x - cx) / rx, y: (v.y - cy) / ry, w: v.w / rx, h: v.h / ry };
            }
            v.stops.forEach(([at, a]) => g.addColorStop(Math.min(1, at), `rgba(0,0,0,${a})`));
            x.fillStyle = g; x.fillRect(v.x, v.y, v.w, v.h);
          });
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
          veil.key = key; veil.some = list.length > 0;
        }
        if (!veil.some) return;
        gl.uniform1i(uBodyCount, 0);
        gl.uniform4f(uP6Center, 0, 0, 0, 0);
        gl.uniform1f(uFront, 1);
        gl.uniform4f(uTextRect, 0, 0, W, H);
        gl.uniform4f(uClip, 0, 0, W, H);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };

      const uploadLayer = (gl, layer) => {
        if (layer.uploaded || !layer.tex || !layer.snap || !layer.snap.ready) return false;
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, layer.tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, layer.canvas);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.activeTexture(gl.TEXTURE0);
        layer.uploaded = true;
        return true;
      };

      // Synchronous per-frame hook inside #kchoal-solar's own WebGL2 context (0-frame lag, 0 CSS masks, 0 readback).
      // Returns true when it drew WebGL so Main.kt resyncs its shadow-cached GL bindings.
      onSolarFrame = (info, gl) => {
        // A paused sky can retain its last frame across page changes. Leave type in the DOM
        // for the static accessibility mode. Keep the full lens in the moving scene.
        if (!info || reducedMotion || document.hidden || workshop(view) ||
            home.classList.contains('showing-sample') || home.classList.contains('showing-fx') || (view === 'home' && !home.classList.contains('turned'))) { hideFg(); return false; }
        const active = viewOf(view);
        if (!active || !active.classList.contains('is-on')) { hideFg(); return false; }
        const W = info.w, H = info.h;
        const boxes = getActiveTextBoxes(active, W, H);
        if (!boxes || !boxes.length) { hideFg(); return false; }

        let hitTitle = false, hitText = false;
        let nearTitle = false, nearText = false;
        let titleEntry = null, textEntry = null;
        for (let i = 0; i < boxes.length; i++) {
          if (boxes[i].kind === 0) titleEntry = boxes[i];
          else textEntry = boxes[i];
        }
        const now = performance.now();
        const padT = hiddenTitle ? 6 : 0, padX = hiddenText ? 6 : 0;
        const testHit = (cx, cy, rad) => {
          let hit = false;
          if (titleEntry) {
            if (circleHitsRect(cx, cy, rad + padT, titleEntry.b)) { hitTitle = true; hit = true; }
            else if (!nearTitle && circleHitsRect(cx, cy, rad + 150, titleEntry.b)) nearTitle = true;
          }
          if (textEntry) {
            if (circleHitsRect(cx, cy, rad + padX, textEntry.b)) { hitText = true; hit = true; }
            else if (!nearText && circleHitsRect(cx, cy, rad + 150, textEntry.b)) nearText = true;
          }
          return hit;
        };

        // 1) Check Planet Six overlap with cached tight resting text boxes (3.85x trigger avoids distant empty-sky swaps)
        const p6 = info.planetSix;
        const p6Reach = p6 && p6.shadowR >= 3 ? p6.shadowR * (p6.reach || 4.8) : 0;
        const p6HitReach = p6 && p6.shadowR >= 3 ? p6.shadowR * Math.min(p6.reach || 4.8, 3.85) : 0;
        const p6Hit = !!(p6 && p6HitReach > 6 && testHit(p6.x, p6.y, p6HitReach));

        // 2) Check all 5 planets & the Sun for overlap with cached active text boxes
        let bCount = 0;
        if (info.planets) {
          for (let i = 0; i < info.planets.length && bCount < 5; i++) {
            const p = info.planets[i];
            if (!p || p.r < 2) continue;
            if (testHit(p.x, p.y, p.r * 1.72)) {
              bodyArr[bCount * 4] = p.x; bodyArr[bCount * 4 + 1] = p.y;
              bodyArr[bCount * 4 + 2] = p.r; bodyArr[bCount * 4 + 3] = 0;
              bCount++;
            }
          }
        }
        if (info.sun && info.sun.r >= 2 && bCount < 6) {
          const s = info.sun;
          if (testHit(s.x, s.y, s.r * 2.60)) {
            bodyArr[bCount * 4] = s.x; bodyArr[bCount * 4 + 1] = s.y;
            bodyArr[bCount * 4 + 2] = s.r; bodyArr[bCount * 4 + 3] = 1;
            bCount++;
          }
        }

        // Never swap an actively assembling sub-view title or cascading text block to a static WebGL snapshot mid-entrance
        // (e.g. tapping the Sun while Planet Six passes near the top title would flash finished "YOUR SUN" on canvas and
        // then reveal the star-assembly animation once the planet moves past!). Home keeps live Wordmark FBO from frame 0.
        // Check only VISIBLE-language pending title images so hidden other-language <img> never blocks overlap!
        const titleAge = now - Math.max(viewEnteredAt, +(active.dataset.titleAt || 0));
        const titleEntering = view !== 'home' && !reducedMotion && (titleAge < 920 || hasPendingTitle(active));
        const textEndAt = Math.max(viewEnteredAt + (+(active.dataset.textDur || 850)), +(active.dataset.textAt || 0));
        const textEntering = !reducedMotion && now < textEndAt;
        if (titleEntering) { hitTitle = false; holdTitleUntil = 0; }
        // All type can pass behind a planet during a turn. At rest the text has to remain readable and its links
        // usable even when the orbit crosses them, so it fades back to the front.
        const back = 1 - Math.min(1, Math.max(0, now - lastTurn - TEXT_FRONT_AFTER) / 350);
        if (textEntering || lastTurn < viewEnteredAt || back <= 0) { hitText = false; holdTextUntil = 0; }

        // Hysteresis hold prevents near-boundary flapping without latching on resting framing.
        if (hitTitle) holdTitleUntil = now + 180;
        else if (hiddenTitle && now < holdTitleUntil && titleEntry) hitTitle = true;
        if (hitText) holdTextUntil = now + 180;
        else if (hiddenText && now < holdTextUntil && textEntry) hitText = true;

        if (!hitTitle && !hitText) {
          hideFg();
          // Defer SVG layer baking outside onSolarFrame (never stall view switches with 56x gbcr + 9ms 2d.drawImage!).
          // Pre-warm only when a body approaches within 150 px OR well after view entrance settles (>1.8 s).
          const calmEnough = info.pressed === 0 && now - lastInput > 650 && now - viewEnteredAt > 1800;
          if (nearTitle || nearText || calmEnough) {
            if (textLayer.recheckAt && now >= textLayer.recheckAt) markLayerDirty(textLayer, true);
            const glInit = boundGl !== gl;
            if (ensureSameGl(gl)) {
              const liveWmHome = !!(titleEntry && titleEntry.wmRect && view === 'home' && wordmark && wordmark.renderInto && wmBox && wmBox.classList.contains('is-live'));
              if (liveWmHome && !wmFbo && (nearTitle || calmEnough)) {
                const wmDpr = Math.min(window.devicePixelRatio || 1, desktop ? 2 : 2.6);
                ensureWmFbo(gl, Math.round(titleEntry.wmRect[2] * wmDpr), Math.round(titleEntry.wmRect[3] * wmDpr));
                wordmark.renderInto(gl, wmFbo, wmFboW, wmFboH);
                gl.viewport(0, 0, info.bufW || canvas.width, info.bufH || canvas.height);
                return true;
              } else if (!liveWmHome && titleEntry && (nearTitle || calmEnough) && (titleLayer.dirty || !titleLayer.uploaded)) {
                if (titleLayer.dirty && !titleLayer.pendingGen) {
                  const gen0 = titleLayer.gen, v0 = view, l0 = page.dataset.lang || 'en';
                  titleLayer.pendingGen = gen0 || -1;
                  const a0 = active, e0 = titleEntry, w0 = W, h0 = H;
                  setTimeout(() => {
                    if (titleLayer.pendingGen === (gen0 || -1)) titleLayer.pendingGen = 0;
                    if (titleLayer.gen === gen0 && view === v0 && (page.dataset.lang || 'en') === l0 && a0.classList.contains('is-on')) {
                      ensureLayer(titleLayer, a0, w0, h0, e0);
                    }
                  }, 0);
                } else if (!titleLayer.dirty && uploadLayer(gl, titleLayer)) return true;
              } else if (textEntry && (nearText || calmEnough) && (textLayer.dirty || !textLayer.uploaded)) {
                if (textLayer.dirty && !textLayer.pendingGen) {
                  const gen0 = textLayer.gen, v0 = view, l0 = page.dataset.lang || 'en';
                  textLayer.pendingGen = gen0 || -1;
                  const a0 = active, e0 = textEntry, w0 = W, h0 = H;
                  setTimeout(() => {
                    if (textLayer.pendingGen === (gen0 || -1)) textLayer.pendingGen = 0;
                    if (textLayer.gen === gen0 && view === v0 && (page.dataset.lang || 'en') === l0 && a0.classList.contains('is-on')) {
                      ensureLayer(textLayer, a0, w0, h0, e0);
                    }
                  }, 0);
                } else if (!textLayer.dirty && uploadLayer(gl, textLayer)) return true;
              }
              if (glInit) return true;
            }
          }
          return false;
        }
        if (!ensureSameGl(gl)) { hideFg(); return false; }

        // 3) Live GPU FBO path for home KCHOALEIDOSCOPE (keeps gyro O, twinkling stars & float 100% live during overlap!),
        //    and cached Retina vector snapshots for sub-view titles & text blocks.
        const liveWm = !!(hitTitle && titleEntry && titleEntry.wmRect && view === 'home' && wordmark && wordmark.renderInto && wmBox && wmBox.classList.contains('is-live'));
        const tSnap = liveWm
          ? { x: titleEntry.wmRect[0], y: titleEntry.wmRect[1], w: titleEntry.wmRect[2], h: titleEntry.wmRect[3], tx: 0, ty: 0, ready: true, flipY: true }
          : ((hitTitle && titleEntry) ? ensureLayer(titleLayer, active, W, H, titleEntry) : null);
        const xSnap = (hitText && textEntry) ? ensureLayer(textLayer, active, W, H, textEntry) : null;
        const drawT = !!(tSnap && tSnap.ready);
        const drawX = !!(xSnap && xSnap.ready);
        if (!drawT && !drawX) { hideFg(); return false; }
        const lensReady = !!(p6Hit && p6.strength > .01);

        // 4) Read live hover & music-animation offsets BEFORE mutating DOM opacity/classes (zero sync style recalc in Firefox!).
        const layerRect = (s, tex, entry) => {
          const b = entry.b;
          const [curTx, curTy, sc] = entryOffset(entry);
          const ox = curTx - (s.tx || 0), oy = curTy - (s.ty || 0);
          const padS = sc > 1 ? Math.ceil((sc - 1) * Math.max(b[2] - b[0], b[3] - b[1]) * .6) : 0;
          const c0 = b[0] - 8 - padS + ox, c1 = b[1] - 8 - padS + oy, c2 = b[2] + 8 + padS + ox, c3 = b[3] + 8 + padS + oy;
          let minX = c0, minY = c1, maxX = c2, maxY = c3;
          if (lensReady && circleHitsRect(p6.x, p6.y, p6Reach, b)) {
            const pad = Math.min(p6Reach, 140);
            minX = Math.min(minX, Math.max(c0 - pad, p6.x - p6Reach - 4));
            minY = Math.min(minY, Math.max(c1 - pad, p6.y - p6Reach - 4));
            maxX = Math.max(maxX, Math.min(c2 + pad, p6.x + p6Reach + 4));
            maxY = Math.max(maxY, Math.min(c3 + pad, p6.y + p6Reach + 4));
          }
          return { s, tex, ox, oy, sc, c0, c1, c2, c3, minX, minY, maxX, maxY };
        };
        const bufW = info.bufW || canvas.width, bufH = info.bufH || canvas.height, dpr = info.dpr || (bufW / Math.max(1, W));
        let wmTexReady = false;
        if (liveWm) {
          const wmDpr = Math.min(window.devicePixelRatio || 1, desktop ? 2 : 2.6);
          ensureWmFbo(gl, Math.round(tSnap.w * wmDpr), Math.round(tSnap.h * wmDpr));
          wmTexReady = !!wordmark.renderInto(gl, wmFbo, wmFboW, wmFboH);
        }
        const rT = (drawT && (!liveWm || wmTexReady)) ? layerRect(tSnap, wmTexReady ? wmFboTex : titleLayer.tex, titleEntry) : null;
        const rX = drawX ? layerRect(xSnap, textLayer.tex, textEntry) : null;
        if (!rT && !rX) { hideFg(); return false; }

        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        if (rT && !wmTexReady) uploadLayer(gl, titleLayer);
        if (rX) uploadLayer(gl, textLayer);

        gl.viewport(0, 0, bufW, bufH);
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.SCISSOR_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(prog);
        gl.bindVertexArray(vao);
        gl.uniform1f(uBufH, bufH);
        gl.uniform1f(uDpr, dpr);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, solarCopyTex);
        paintVeil(gl, active, W, H, !!rT, !!rX);

        // 5) Always bind solarCopyTex on unit 0 so uSolarTex is valid on both lensed and non-lensed paths;
        //    copy ONLY the tight Planet Six lens intersection (0 copyTexSubImage2D for normal planets!).
        let copyOriginX = 0, copyOriginY = 0;
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, solarCopyTex);
        if (lensReady) {
          let ux0 = W, uy0 = H, ux1 = 0, uy1 = 0;
          if (rT) { ux0 = Math.min(ux0, rT.minX); uy0 = Math.min(uy0, rT.minY); ux1 = Math.max(ux1, rT.maxX); uy1 = Math.max(uy1, rT.maxY); }
          if (rX) { ux0 = Math.min(ux0, rX.minX); uy0 = Math.min(uy0, rX.minY); ux1 = Math.max(ux1, rX.maxX); uy1 = Math.max(uy1, rX.maxY); }
          const lx0 = Math.max(0, Math.floor(Math.max(ux0, p6.x - p6Reach - 4) * dpr));
          const lx1 = Math.min(bufW, Math.ceil(Math.min(ux1, p6.x + p6Reach + 4) * dpr));
          const lyTop = Math.max(0, Math.floor(Math.max(uy0, p6.y - p6Reach - 4) * dpr));
          const lyBot = Math.min(bufH, Math.ceil(Math.min(uy1, p6.y + p6Reach + 4) * dpr));
          const lw = lx1 - lx0, lh = lyBot - lyTop;
          if (lw > 0 && lh > 0) {
            const lyGl = bufH - lyBot;
            if (lw > copyTexW || lh > copyTexH) {
              allocCopyTex(gl, Math.max(copyTexW, Math.ceil(lw / 256) * 256), Math.max(copyTexH, Math.ceil(lh / 256) * 256));
              gl.activeTexture(gl.TEXTURE0);
              gl.bindTexture(gl.TEXTURE_2D, solarCopyTex);
            }
            gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, lx0, lyGl, lw, lh);
            copyOriginX = lx0; copyOriginY = lyGl;
          }
        }

        // 6) Composite each overlapped block in its own tight scissor strip via premultiplied alpha blending.
        gl.uniform2f(uCopyOrigin, copyOriginX, copyOriginY);
        gl.uniform2f(uCopyTexSize, Math.max(1, copyTexW), Math.max(1, copyTexH));
        gl.uniform4f(uP6Center, p6Hit ? p6.x : 0, p6Hit ? p6.y : 0, p6Hit ? p6.shadowR : 0, lensReady ? 2 : (p6Hit ? 1 : 0));
        gl.uniform1i(uBodyCount, bCount);
        if (bCount > 0) gl.uniform4fv(uBodies, bodyArr);
        gl.enable(gl.SCISSOR_TEST);

        const drawOne = (r, front) => {
          gl.uniform1f(uFront, front);
          gl.uniform4f(uP6Params, p6Hit ? (p6.einsteinK || 1.38) : 1.38, p6Hit ? (p6.reach || 4.8) : 4.8, p6Hit ? (p6.strength || 0) * front : 0, 0);
          const sx0 = Math.max(0, Math.floor(r.minX * dpr)), sx1 = Math.min(bufW, Math.ceil(r.maxX * dpr));
          const syTop = Math.max(0, Math.floor(r.minY * dpr)), syBot = Math.min(bufH, Math.ceil(r.maxY * dpr));
          const sw = sx1 - sx0, sh = syBot - syTop;
          if (sw < 1 || sh < 1) return false;
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, r.tex);
          const sc = r.sc || 1;
          const rw = r.s.w * sc, rh = r.s.h * sc;
          const rx = r.s.x + r.ox - (rw - r.s.w) * .5, ry = r.s.y + r.oy - (rh - r.s.h) * .5;
          gl.uniform4f(uTextRect, rx, ry, rw, r.s.flipY ? -rh : rh);
          gl.uniform4f(uClip, r.c0, r.c1, r.c2, r.c3);
          gl.scissor(sx0, bufH - syBot, sw, sh);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          return true;
        };
        if (rX && !hiddenText) textInAt = now;
        const drewT = !!(rT && drawOne(rT, 1));
        const drewX = !!(rX && drawOne(rX, Math.min(back, (now - textInAt) / 140)));

        // 7) Hide ONLY the DOM block(s) that were actually drawn to WebGL (empty scissor never hides DOM text!).
        setHiddenEls(drewT ? titleEntry.el : null, drewX ? textEntry.el : null);

        gl.disable(gl.SCISSOR_TEST);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.disable(gl.BLEND);
        gl.bindVertexArray(null);
        gl.useProgram(null);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, null);
        return true;
      };

      document.addEventListener('visibilitychange', () => { if (document.hidden) hideFg(); });
      home.addEventListener('click', () => whenCalm(() => warmViewBmps(viewOf(view))), { passive: true });
      langListeners.push(() => whenCalm(() => warmViewBmps(viewOf(view))));
    }

    // The first view comes in like every other: the page starts with none shown.
    all.forEach(el => el.classList.remove('is-on')); void home.offsetWidth;
    show(READ.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home');
    placeStill();
  }

  /* Cinematic trailer modal on the start page (lazy-loads MP4 only when clicked) */
  const trailerModal = document.getElementById('trailer-modal');
  const trailerVideo = document.getElementById('trailer-video');
  const trailerClose = document.getElementById('trailer-close');
  if (trailerModal && trailerVideo && typeof trailerModal.showModal === 'function') {
    const closeTrailer = () => {
      trailerVideo.pause();
      try { trailerVideo.currentTime = 0; } catch (_) {}
      if (trailerModal.open) trailerModal.close();
    };
    document.querySelectorAll('[data-open-trailer]').forEach(trigger => {
      trigger.addEventListener('click', e => {
        e.preventDefault();
        if (!trailerVideo.getAttribute('src') && trailerVideo.dataset.src) {
          trailerVideo.setAttribute('src', trailerVideo.dataset.src);
        }
        if (sndBtn && sndBtn.getAttribute('aria-pressed') === 'true') sndBtn.click();
        trailerModal.showModal();
        trailerVideo.play().catch(() => {});
      });
    });
    if (trailerClose) trailerClose.addEventListener('click', closeTrailer);
    trailerModal.addEventListener('cancel', e => { e.preventDefault(); closeTrailer(); });
    trailerModal.addEventListener('click', e => { if (e.target === trailerModal) closeTrailer(); });
  }

  /* preview only: links that lead out of the preview stay put */
  if (PREVIEW) document.querySelectorAll('a[href^="/"]').forEach(a => a.addEventListener('click', e => e.preventDefault()));
})();
