(() => {
  'use strict';

  /* Everything that changes before or after launch lives in this block.
     engine  URL of the engine bundle: the app's own Solar renderer compiled for the browser, an ES module that
             defines KchoalSolar (contract: API.md beside the bundle's build, provenance in assets/engine/SOURCE.txt).
             Empty: the still stays.
     play    The app's Play Store page. Empty: the page says "Coming soon to Google Play". When it is set, also change
             the Availability row on app.html (EN and DE) by hand.
     worlds  Names, tiers and effect lists are the app's own, as of release 2569 (28.11.2026): SolarSystemModel,
             EffectType.NAMES and the planet label, sent by the app's lead session and checked against that release.
             `id` is the key the engine reports in onWorld and never changes: the free world keeps the id `earth`
             and is shown as Verda. The lists may still change before launch. clip and poster are not shown yet;
             they wait for the recordings. `free` is kept as data but not shown: by the owner's decision of
             27.11.2026 the start page does not mention price, free or full version at all. */
  const SITE = {
    engine: 'assets/engine/kchoalweb.mjs',
    play: '',
    worlds: [
      { id: 'earth', name: 'Verda', free: true, clip: '', poster: '', fx: ['Fire', 'Ember', 'Firework', 'Leaf', 'Blossom', 'Spore', 'Flower', 'Ocean', 'Bubbles', 'Poison'] },
      { id: 'pandora', name: 'Pandora', free: false, clip: '', poster: '', fx: ['Fireflies', 'Butterfly', 'Soap', 'Jelly', 'Lava', 'Ice', 'Snow', 'Sculpture', 'Neurons', 'Pixie', 'Flock'] },
      { id: 'voltara', name: 'Voltara', free: false, clip: '', poster: '', fx: ['Lightning', 'Metal', 'Sprinkles', 'Plasma', 'Chaos Bloom', 'Particle', 'Gravity', 'Zeus', 'Sparkler', 'Molecule'] },
      { id: 'inkari', name: 'Inkari', free: false, clip: '', poster: '', fx: ['Paint', 'Energy', 'Iron', 'Wave', 'Prism', 'Watercolor', 'Marble', 'Ink', 'Wisp', 'Rift', 'Silk'] },
      { id: 'jolla', name: 'Jolla', free: false, clip: '', poster: '', fx: ['Confetti', 'Pixel', 'Love', 'Harp', 'Gold', 'Nymph', 'Shards'] },
    ],
  };

  /* The owner's preview is hosted elsewhere: it keeps the still and its links stay put. */
  const PREVIEW = !!window.KM_PREVIEW;

  const page = document.querySelector('.page'); if (!page) return;
  const root = document.documentElement;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Language: English first, German on request. The choice travels in the address (?lang=de), nothing is stored. */
  const sndBtn = document.getElementById('sound-toggle');
  const withLang = (href, l) => { try { const u = new URL(href, location.href); if (l === 'de') u.searchParams.set('lang', 'de'); else u.searchParams.delete('lang'); return u.pathname + u.search + u.hash; } catch (e) { return href; } };
  const setLang = (l, user) => {
    page.dataset.lang = l; page.lang = l;
    document.querySelectorAll('.lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === l)));
    if (sndBtn) sndBtn.setAttribute('aria-label', l === 'de' ? 'Ton' : 'Sound');
    document.querySelectorAll('a[data-keep-lang]').forEach(a => a.setAttribute('href', withLang(a.getAttribute('href'), l)));
    document.querySelectorAll('a[href^="/privacy"]').forEach(a => a.setAttribute('href', l === 'de' ? '/privacy#deutsch' : '/privacy'));
    if (user && !PREVIEW) { try { history.replaceState(history.state, '', withLang(location.href, l)); } catch (e) {} }
  };
  let lang = 'en'; try { if (new URLSearchParams(location.search).get('lang') === 'de') lang = 'de'; } catch (e) {}
  setLang(lang, false);
  document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.l, true)));

  /* store link */
  const play = document.getElementById('play');
  if (play && (SITE.play || PREVIEW)) {
    play.outerHTML = `<a class="go" id="play" href="${SITE.play || '#'}"${SITE.play ? ' rel="noopener"' : ' data-open'}><span lang="en" data-st="t-prereg-en">› Pre-register on Google Play</span><span lang="de" data-st="t-prereg-de">› Bei Google Play vorregistrieren</span></a>`;
  }

  /* Start page. The sky is the page and nothing scrolls. One view shows at a time: `home`, one of the five worlds or
     another place the model can hold (shown while the model holds it), or one of the three views of text from the
     menu. */
  const home = document.querySelector('.home'), views = document.getElementById('views');
  let canvas = document.getElementById('kchoal-solar');
  if (home && views && canvas) {
    const READ = ['app', 'music', 'hand', 'studio'];
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    /* A world's effects are written into the sky as the app names an effect on the globe: each name in the effect's
       own colour (PLANET_LABEL, assets/st/e-*.svg, made by tools/sync_app_texts.py and build.sh). They come in one
       after the other when the view opens. The sentence above them only counts them: what each one does is the app's
       to show (owner, 29.11.2026: "der Rest soll man entdecken"). The plain list is for screen readers. */
    const effectSlug = name => 'e-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const nameImg = (n, alt) => `<img class="st" data-src="assets/st/${effectSlug(n)}.svg" alt="${alt ? esc(n) : ''}">`;
    const fxNames = list => `<p class="fxs" aria-hidden="true">${list.map(n => nameImg(n)).join(' ')}</p><p class="sr">${list.map(esc).join(', ')}</p>`;
    const COUNT = { en: ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'],
                    de: ['', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'] };
    views.insertAdjacentHTML('beforeend', SITE.worlds.map(w => `
      <section class="view view--sub is-off" data-view="${w.id}" id="w-${w.id}">
        <h2 class="view__title"><img class="st" data-src="assets/st/w-${w.id}.svg" alt="${w.name}"></h2>
        <div class="view__text"><p class="lede" lang="en" data-st="t-world-${w.id}-en">${COUNT.en[w.fx.length] || w.fx.length} effects live on ${w.name}.</p><p class="lede" lang="de" data-st="t-world-${w.id}-de">Auf ${w.name} leben ${COUNT.de[w.fx.length] || w.fx.length} Effekte.</p>${fxNames(w.fx)}</div>
      </section>`).join(''));
    // The same five for whoever cannot tap the sky: links that only show when the keyboard reaches them.
    home.querySelector('.top').insertAdjacentHTML('afterend', `<nav class="worlds" aria-label="Worlds">${SITE.worlds.map(w => `<a href="#w-${w.id}" data-view="${w.id}">${w.name}</a>`).join('')}</nav>`);
    setLang(page.dataset.lang, false);   // the links written above carry the language too

    let solar = null, wordmark = null, view = null, lastInput = 0, lastBodies = null, onSolarFrame = () => {}, clearFg = () => {}, all = [...views.querySelectorAll('.view')];
    const viewOf = v => all.find(el => el.dataset.view === v);
    const shown = el => { const l = el.getAttribute('lang'); return !l || l === page.dataset.lang; };

    /* The app's own words for every effect and for the Solar places that are not planets (the Sun, Planet Six, the
       asteroid belt …), copied from the app by tools/sync_app_texts.py. Until they are here a world lists its effects
       in one line; a place gets its view once they are. */
    // The places the sky reports (API.md of bundle 3; the biomes of the app's outer world never are). Keep in step with
    // REPORTED in tools/sync_app_texts.py.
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
      all = [...views.querySelectorAll('.view')];
      all.forEach(el => { if (!el.classList.contains('is-on')) { el.inert = true; el.classList.add('is-off'); } });
      // the keyboard reaches the places as it reaches the worlds
      home.querySelector('.worlds').insertAdjacentHTML('beforeend', REPORTED.filter(k => t.places[k]).map(k => {
        const ti = t.places[k].title;
        return `<a href="#p-${k}" data-view="${k}"><span lang="en">${esc(ti.en)}</span><span lang="de">${esc(ti.de)}</span></a>`;
      }).join(''));
    });


    /* Star-written titles come alive as the app's launch intro writes its name (onboarding/IntroParticleView.kt):
       each star flies in from somewhere on the screen and lands in 0.7 s (easeInOutCubic, from half size), the
       letters land left to right over 1.4 s with up to 0.24 s of scatter, a letter's lines fade in over 0.4 s once it
       has landed, and every star twinkles once between full and 40 % brightness, 0.4 + 0.6 |sin(t · f + phase)|, with
       f 0.75 to 2.25 per second, then rests. The title is the same SVG the app's ConstellationWordmark painted, now
       inline. Nothing on the page moves for ever: every frame of an SVG animation is painted on the main thread next to
       the live sky, and on the FP6 a never-ending twinkle made opening a view stutter (lead's measurement, 28.11.). */
    const svgs = new Map(), parsedSvgs = new Map();
    const R = Math.random;
    const fetchSvg = src => {
      if (parsedSvgs.has(src)) return Promise.resolve(parsedSvgs.get(src)?.cloneNode(true) || null);
      if (!svgs.has(src)) svgs.set(src, fetch(new URL(src, document.baseURI).href).then(r => r.ok ? r.text() : Promise.reject()).then(txt => {
        const doc = txt && new DOMParser().parseFromString(txt, 'image/svg+xml').documentElement;
        const ok = doc && doc.nodeName === 'svg' ? doc : null;
        parsedSvgs.set(src, ok);
        return ok;
      }).catch(() => { parsedSvgs.set(src, null); return null; }));
      return svgs.get(src).then(svg => svg ? svg.cloneNode(true) : null);
    };
    const liven = img => {
      if (img.dataset.living) return; img.dataset.living = 1;
      const src = img.getAttribute('src') || img.dataset.src;
      return fetchSvg(src).then(svg => {
        if (!img.isConnected) return;
        if (!svg) { img.src = src; return; }
        const [, , W, H] = svg.getAttribute('viewBox').split(/\s+/).map(Number);
        // the launch intro spreads its letters over 1.41 s; a view has to answer a tap at once, so it writes faster:
        // the name stands readable in under a second, before the view's lines come in
        const delay = x => x / W * .4 + R() * .08;
        const stars = new Map();
        // a star is its halo, body, hot centre and glint (<use data-c>), all on one centre
        [...svg.querySelectorAll('circle, use[data-c]')].forEach(c => {
          const k = c.getAttribute('data-c') || c.getAttribute('cx') + ',' + c.getAttribute('cy');
          if (!stars.has(k)) {
            const s = svg.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'g'), tw = s.cloneNode();
            const [x, y] = k.split(',').map(Number), t = 4 * Math.PI / (6 + R() * 12);
            // about one star in three twinkles (each twinkling star is painted again every frame it does, next to the sky)
            s.setAttribute('class', 's'); tw.setAttribute('class', R() < .3 ? 'tw' : 'tw0'); s.appendChild(tw);
            s.setAttribute('style', `--d:${delay(x).toFixed(3)}s;--fx:${(W / 2 + (R() - .5) * 2.2 * W - x).toFixed(1)}px;--fy:${(H / 2 + (R() - .5) * 6 * H - y).toFixed(1)}px`);
            tw.setAttribute('style', `--t:${t.toFixed(3)}s;--p:${(R() * .6 * t).toFixed(3)}s`);
            c.before(s); stars.set(k, tw);
          }
          stars.get(k).appendChild(c);
        });
        // A letter's lines come in as its stars arrive (stars: delay(x) + 0.5 s, up to 0.08 s scatter), so the name
        // reads while the last ones land. Lines that
        // come in within the same tenth of a second fade as one group: a long title has over a hundred lines, and every
        // line fading on its own was work in every frame of the opening (FP6, Studio, 28.11.).
        const groups = new Map();
        svg.querySelectorAll(':scope > path').forEach(p => {
          const xs = (p.getAttribute('d').match(/-?[\d.]+/g) || []).filter((_, i) => i % 2 === 0).map(Number);
          const d = (Math.round((.35 + Math.max(...xs) / W * .4) * 10) / 10).toFixed(1);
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
        if (img.closest('.view.is-on')) live.classList.add('run');
        img.replaceWith(live);
      });
    };
    /* Entrance animations are bound to .run (not .is-on .run), so leaving a view never snaps unfinished words or stars
       while .view dissolves smoothly out over 320 ms. Opening a view replays .run only on the entering view. */
    const run = el => el.classList.add('run');
    const replay = el => {
      const nodes = [...el.querySelectorAll('.view__title svg.st, .stx, .fxs')].filter(n => shown(n) && (!n.closest('[lang]') || shown(n.closest('[lang]'))));
      nodes.forEach(n => n.classList.remove('run'));
      if (nodes.length) requestAnimationFrame(() => requestAnimationFrame(() => { if (el.classList.contains('is-on')) nodes.forEach(run); }));
    };
    const titles = el => el.querySelectorAll('.view__title .st').forEach(t => {
      if (reducedMotion || t.tagName !== 'IMG') { if (t.tagName === 'IMG' && !t.getAttribute('src')) t.src = t.dataset.src; else if (shown(t)) run(t); return; }
      if (shown(t)) liven(t);
    });
    // The lines of a view come in one after the other, top to bottom, cleanly inside ~1.4 s.
    const stagger = el => {
      let t = .32;
      [...el.querySelectorAll('.view__text > *')].filter(c => shown(c) && !c.matches('.sr')).forEach(c => {
        c.style.setProperty('--t', t.toFixed(2) + 's');
        t += c.matches('.fxs') ? .08 + .035 * c.querySelectorAll('img.st').length
          : .08 + .65 * c.querySelectorAll('.wd').length * (c.matches('.small') ? .020 : .034);
      });
    };

    /* A world's effect names (and Music mode's visualizers) come in one after the other. Each name is the app's picture
       of it and comes in whole, on its own layer, so the browser composes the entrance without painting anything. */
    const constellation = el => el.querySelectorAll('.fxs').forEach(box => {
      if (!shown(box)) return;
      const base = .08 + (parseFloat((box.closest('.view__text > *') || box).style.getPropertyValue('--t')) || .6);
      box.querySelectorAll('img.st').forEach((n, k) => {
        n.style.setProperty('--b', (base + k * .045).toFixed(2) + 's');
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
    const setText = (el, now) => {
      const name = el.dataset.st;
      setTimeout(() => el.classList.add('set'), 2500);   // a slow line shows in plain type meanwhile
      return fetchSvg(`assets/st/${name}.svg`).then(svg => {
        if (!svg || !svg.dataset.words || !el.isConnected) { el.classList.add('set'); return; }
        // the room is the paragraph's, also for a line inside a link
        const L = parseFloat(getComputedStyle(el).fontSize) * CAP, width = (el.matches('p') ? el : el.closest('p') || el).clientWidth;
        if (!L || !width) return;
        const key = L.toFixed(2) + '/' + width;
        if (el.dataset.laid === key) return;
        el.dataset.laid = key;
        const H = +svg.getAttribute('viewBox').split(/\s+/)[3], unit = 100;   // build.sh draws one letter height as 100
        const words = svg.dataset.words.split(';').map(p => p.split(',').map(Number));
        const groups = svg.querySelectorAll('g.w');
        const lines = wrapWords(words, Math.max(1, width / L - (el.dataset.post ? .75 : 0)));
        // Word i stands where the one-line text puts it, so between two words there is always the app's space.
        if (!el.dataset.text) el.dataset.text = el.textContent.trim();
        el.innerHTML = `<span class="sr">${esc(el.dataset.text)}</span><span class="stx${now ? ' now' : ''}" aria-hidden="true" style="--L:${L.toFixed(2)}px;--sp:${(+svg.dataset.sp * L).toFixed(2)}px"></span>`;
        const box = el.lastChild;
        lines.forEach(([a, b], li) => {
          const ln = box.appendChild(document.createElement('span')); ln.className = 'ln';
          if (li === 0 && el.dataset.pre) ln.insertAdjacentHTML('beforeend', mark(el.dataset.pre, 0));
          for (let i = a; i <= b; i++) {
            const wd = document.importNode(svg.cloneNode(false), false), w = words[i][1] * unit + unit;
            wd.setAttribute('viewBox', `${(words[i][0] * unit).toFixed(1)} 0 ${w.toFixed(1)} ${H}`);
            ['width', 'height', 'data-words', 'data-sp'].forEach(k => wd.removeAttribute(k));
            wd.setAttribute('class', 'wd');
            wd.setAttribute('style', `width:${(w / unit * L).toFixed(1)}px;height:${(H / unit * L).toFixed(1)}px;--o:${i}`);
            wd._vb = [words[i][0] * unit, 0, w, H];
            wd.appendChild(document.importNode(groups[i], true));
            ln.appendChild(wd);
          }
          if (li === lines.length - 1 && el.dataset.post) ln.insertAdjacentHTML('beforeend', mark(el.dataset.post, words.length));
        });
        el.classList.add('set');
        const hostView = el.closest('.view');
        const isActive = !!(hostView && hostView.classList.contains('is-on'));
        if (isActive) { run(el.querySelector('.stx')); invalidateLayout(); }
        if (hostView) scheduleCheckScroll(hostView);
      });
    };
    const pendingScroll = new Set();
    let scrollRaf = 0;
    const checkScroll = el => {
      const tx = el && el.querySelector('.view__text');
      if (tx && !el.classList.contains('is-off')) tx.classList.toggle('is-scroll', getComputedStyle(tx).overflowY !== 'visible' && tx.scrollHeight > tx.clientHeight + 2);
    };
    const scheduleCheckScroll = el => {
      pendingScroll.add(el);
      if (!scrollRaf) scrollRaf = requestAnimationFrame(() => { scrollRaf = 0; pendingScroll.forEach(checkScroll); pendingScroll.clear(); });
    };
    const shownTexts = el => [...el.querySelectorAll('[data-st]')].filter(t => shown(t) && (!t.parentElement.closest('[lang]') || shown(t.parentElement.closest('[lang]'))));
    // a line set once is not measured again when its view opens; a changed width sets it again (below)
    const texts = el => shownTexts(el).forEach(t => { if (!t.dataset.laid || t.dataset.stale) { delete t.dataset.stale; setText(t); } });

    /* Every view is built ahead, one at a time in calm moments after the page has landed: its title alive, its lines
       set, its effect names loaded (all 51 are about 170 KB). A tap then finds it ready: loading the names in the tap
       made the first world tap stutter on the FP6 (lead's measurement fp6-lag-6, 28.11.: a 100 ms frame of layout and
       paint). With the data saver on nothing is built ahead and a world loads its names when it opens. */
    const saveData = !!(navigator.connection && navigator.connection.saveData);
    const prepare = el => {
      const wasOff = el.classList.contains('is-off') && !el.classList.contains('is-on');
      if (wasOff) el.classList.remove('is-off');
      el.querySelectorAll('.view__title img.st').forEach(t => { if (!shown(t)) return; if (reducedMotion) { if (!t.getAttribute('src')) t.src = t.dataset.src; } else liven(t); });
      const ps = shownTexts(el).map(t => (!t.dataset.laid || t.dataset.stale) ? (delete t.dataset.stale, setText(t)) : null).filter(Boolean);
      el.querySelectorAll('.fxs').forEach(box => { if (!shown(box)) return; box.querySelectorAll('img').forEach(n => { if (!n.getAttribute('src')) n.setAttribute('src', n.dataset.src); }); });
      if (wasOff) Promise.all(ps).then(() => { if (!el.classList.contains('is-on')) el.classList.add('is-off'); });
    };
    const prepareAll = () => {
      if (saveData || !root.matches('.live, .still')) return;   // not while the sky is still being mounted
      const rest = all.filter(x => x !== viewOf(view));
      // Menu views first so tapping The app / Music mode / Hand mode / Studio never replaces a title mid-fade.
      const queue = [...rest.filter(x => READ.includes(x.dataset.view)), ...rest.filter(x => !READ.includes(x.dataset.view))];
      const next = () => { const el = queue.shift(); if (!el) return; prepare(el); whenCalm(next); };
      whenCalm(next);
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

    /* A menu view opened by a click gets its own entry in the history, so the phone's Back closes it; closing it any
       other way goes back over that entry. Every other change only rewrites the address. */
    let pushed = !!(history.state && history.state.km);   // a reload of a pushed menu view keeps its entry
    const address = v => location.pathname + location.search + (READ.includes(v) ? '#' + v : '');
    const remember = (v, push) => {
      if (PREVIEW) return;
      try {
        if (push && READ.includes(v) && !pushed) { history.pushState({ km: 1 }, '', address(v)); pushed = true; }
        else if (pushed && v === 'home') { pushed = false; history.back(); }
        else history.replaceState(pushed ? { km: 1 } : null, '', address(v));
      } catch (e) {}
    };
    let want = null, opener = null, wmTimer = 0, offTimer = 0;   // the view a keyboard opened, and the link it came from
    let fxWake = () => {};
    let invalidateLayout = () => {};
    let wmHiddenByFg = false;
    const syncWordmarkVis = () => {
      if (!wordmark) return;
      try { wordmark.setVisible(view === 'home' && !wmHiddenByFg); } catch (e) {}
    };
    const show = (v, push) => {
      const el = viewOf(v) || viewOf('home'); v = el.dataset.view;
      const enter = v !== view;
      view = v; home.dataset.at = v; home.dataset.mode = READ.includes(v) ? 'read' : '';
      el.classList.remove('is-off');
      if (enter) { stagger(el); titles(el); texts(el); constellation(el); replay(el); }
      all.forEach(x => { const on = x === el; x.classList.toggle('is-on', on); x.inert = !on; });
      clearTimeout(offTimer);
      offTimer = setTimeout(() => { all.forEach(x => { if (!x.classList.contains('is-on')) x.classList.add('is-off'); }); }, 360);
      scheduleCheckScroll(el);
      invalidateLayout();
      home.querySelectorAll('.menu a,.worlds a').forEach(a => { if (a.dataset.view === v) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      // While running text is read the camera eases back a little.
      if (solar) { try { solar.setScroll(READ.includes(v) ? 1 : 0); } catch (e) {} }
      // Keep the live gyroscope turning smoothly while Home dissolves out, then pause it once hidden.
      clearTimeout(wmTimer);
      if (wordmark) {
        if (v === 'home') syncWordmarkVis();
        else wmTimer = setTimeout(() => { if (wordmark && view !== 'home') { try { wordmark.setVisible(false); } catch (e) {} } }, 360);
      }
      fxWake();
      remember(v, push);
      if (want === v) { want = null; el.tabIndex = -1; el.focus({ preventScroll: true }); }
      else if (v === 'home' && opener) { const o = opener; opener = null; if (!document.activeElement || document.activeElement === document.body || document.activeElement.closest('.view')) o.focus({ preventScroll: true }); }
    };
    const letGo = () => { if (solar) { try { solar.releaseFocus(); } catch (e) {} } };
    /* Authentic app soundtrack (Quiet Horizon + Solar ambient bed) and A-minor UI chimes, rendered directly from the
       app's own pure-Kotlin DSP synths (assets/audio/, tools/audio/build.sh).
       Starts softly ON by default at a cozy ~50 % level (BG_VOL = 0.25) so nobody's ears get startled; if the browser
       blocks autoplay before interaction, the first touch/click/key smoothly fades it in (and muting stays muted).
       When active, a pre-gain Web Audio AnalyserNode taps Quiet Horizon's full live spectrum for audio-reactive type
       and Music mode's kaleidoscope star-spectrum regardless of playback volume. */
    const sound = (() => {
      const BG_VOL = .25;
      let on = false, wantAuto = !PREVIEW && !reducedMotion && !saveData;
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
      const playSfx = (name, vol) => {
        if (!on || document.hidden || PREVIEW) return;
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
      const disarmAuto = () => {
        wantAuto = false;
        removeEventListener('pointerdown', onFirstGesture, true);
        removeEventListener('keydown', onFirstGesture, true);
      };
      const startBg = (ms = 1100, isAuto = false) => {
        if (PREVIEW || document.hidden) return;
        const a = ensureBg();
        if (aCtx && aCtx.state === 'suspended') { try { aCtx.resume(); } catch (e) {} }
        const p = a.play();
        if (p && p.then) {
          p.then(() => {
            if (isAuto) { if (!wantAuto && !on) { a.pause(); return; } on = true; disarmAuto(); setBtn(true); }
            if (on && !document.hidden) { ramp(BG_VOL, ms); fxWake(); }
          }).catch(() => {
            if (!isAuto) { on = false; setBtn(false); }
          });
        } else {
          if (isAuto) { on = true; disarmAuto(); setBtn(true); }
          ramp(BG_VOL, ms); fxWake();
        }
      };
      const stopBg = (ms = 420) => {
        if (!bg) return;
        if (ms <= 0) { if (fadeRaf) { cancelAnimationFrame(fadeRaf); fadeRaf = 0; } setLevel(0); bg.pause(); return; }
        ramp(0, ms, () => { if (!on || document.hidden) bg.pause(); });
      };
      const onFirstGesture = e => {
        if (!wantAuto) { disarmAuto(); return; }
        if (sndBtn && e && e.target && sndBtn.contains(e.target)) { disarmAuto(); return; }
        disarmAuto();
        on = true;
        setBtn(true);
        startBg(1600, false);
      };
      if (wantAuto) {
        addEventListener('pointerdown', onFirstGesture, { passive: true, capture: true });
        addEventListener('keydown', onFirstGesture, { passive: true, capture: true });
        const bootAuto = () => setTimeout(() => { if (wantAuto && !on && !document.hidden) startBg(1800, true); }, 350);
        if (document.readyState === 'complete') bootAuto();
        else addEventListener('load', bootAuto, { once: true });
      }
      if (sndBtn) {
        sndBtn.addEventListener('click', () => {
          disarmAuto();
          on = !on;
          setBtn(on);
          if (on) { startBg(1100, false); playSfx('sfx-tap', .16); fxWake(); }
          else stopBg(420);
        });
      }
      document.addEventListener('visibilitychange', () => {
        if (!on) return;
        if (document.hidden) stopBg(180);
        else startBg(700, false);
      });
      addEventListener('pagehide', () => stopBg(0));
      // 8 logarithmic frequency slices across Quiet Horizon's warm harmonic range (~40 Hz .. 7 kHz)
      const BIN_RANGES = [[1, 2], [2, 4], [4, 6], [6, 9], [9, 13], [13, 19], [19, 28], [28, 42]];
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
        return { bass: bass * .5, mid: mid / 3, high: high / 3, live: true };
      };
      return {
        isOn: () => on && !!bg && !bg.paused,
        time: () => (on && bg && !bg.paused && Number.isFinite(bg.currentTime) ? bg.currentTime : null),
        sample,
        tap: () => playSfx('sfx-tap', .15),
        focus: key => {
          if (key && key !== focusedPrev) playSfx('sfx-focus', .20);
          else if (!key && focusedPrev) playSfx('sfx-release', .18);
          focusedPrev = key || null;
        },
      };
    })();

    // Menu, brand and the keyboard's world links. The entry that is open closes again; a world link flies there.
    home.addEventListener('click', e => {
      const a = e.target.closest('a[data-view]'); if (!a || !home.contains(a)) return;
      e.preventDefault();
      sound.tap();
      const v = a.dataset.view === view ? 'home' : a.dataset.view;
      if (e.detail === 0 && v !== 'home') { want = v; opener = a; }   // Enter, not a tap
      // the sky flies there and reports it; a place it cannot fly to (Planet Six) opens its view directly
      if (solar && (SITE.worlds.some(w => w.id === v) || REPORTED.includes(v)) && solar.focus) { try { if (solar.focus(v) !== false) return; } catch (e) {} }
      letGo(); show(v, true);
    });
    addEventListener('keydown', e => { if (e.key === 'Escape' && view !== 'home') { letGo(); show('home'); } });
    // Back, Forward and an address typed with #app, #hand or #studio
    addEventListener('popstate', () => {
      pushed = !!(history.state && history.state.km);
      // the language shown stays; the address says it (an entry from before a language switch does not)
      if (!PREVIEW) { try { history.replaceState(history.state, '', withLang(location.href, page.dataset.lang)); } catch (e) {} }
      const h = location.hash.slice(1), v = READ.includes(h) ? h : 'home';
      if (v !== view) { letGo(); show(v); }
    });
    // Language: a title in the other language comes alive cleanly when switched.
    document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => { sound.tap(); const el = viewOf(view); if (el) { stagger(el); titles(el); texts(el); constellation(el); replay(el); checkScroll(el); } invalidateLayout(); fxWake(); prepareAll(); }));

    /* The model reports what it holds: a world or another place by its key when it takes it, null when it lets go.
       Its view shows for exactly as long as it is held. */
    const onFocus = key => {
      sound.focus(key);
      if (key) { show(viewOf(String(key)) ? String(key) : READ.includes(view) ? view : 'home'); return; }
      if (!READ.includes(view)) show('home');
    };

    /* The still is the first paint and the fallback. solarScale is the bundle's own framing rule (API.md, slot): the CSS
       px per model unit on a canvas w x h at setScroll(p); with centerX it is that of a canvas 2 x centerX x w wide. */
    const ZOOM = [[.46, 1.05], [.52, 1.15], [.65, 1.40], [.80, 1.62], [1.05, 1.68], [1.30, 1.56], [1.67, 1.48], [2.00, 1.43], [2.54, 1.33]];
    const restZoom = a => {
      let k = ZOOM.findIndex(z => z[0] >= a); k = k < 0 ? ZOOM.length - 1 : Math.max(k, 1);
      const [a0, z0] = ZOOM[k - 1], [a1, z1] = ZOOM[k];
      return Math.min(3.25, Math.max(.42, z0 + (z1 - z0) * (a - a0) / (a1 - a0)));
    };
    const solarScale = (w, h, p = 0) => {
      const zoom = restZoom(w / h);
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
    const placeStill = () => {
      const m = /bleed-(\w+)-(\d+)x(\d+)-2x/.exec(still.currentSrc || ''), W = sky.clientWidth, H = sky.clientHeight;
      if (!m || !W || !H) return;
      const isUpright = m[1] === 'tall' || m[1] === 'band';
      const grow = m[1] === 'tall' ? 1.05 : 1, cx = isUpright ? .5 : CX, sw = m[2] / grow, sh = m[3] / grow;
      const p = READ.includes(view) && !wide() ? 1 : 0;
      const k = solarScale(2 * cx * W, H, p) / solarScale(2 * cx * sw, sh);
      let w = grow * sw * k, h = grow * sh * k; const c = Math.max(1, W / w, H / h); w *= c; h *= c;
      const dy = m[1] === 'band' ? sunShiftY(W, H, restOffsetYFor(W, H), p) - sunShiftY(sw, sh, -.14) * (h / (grow * sh)) : 0;
      const st = Math.max(H - h, Math.min(0, H / 2 - h / 2 + dy));
      [['--sl', cx * W - cx * w], ['--st', st], ['--sw', w], ['--sh', h]].forEach(([n, v]) => sky.style.setProperty(n, v.toFixed(1) + 'px'));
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
        const forcedPacing = Math.max(0, Math.min(8, Number(new URLSearchParams(location.search).get('pacing')) | 0));
        mountedShape = shapeKey();
        solar = window.KchoalSolar.mount(canvas, { reducedMotion, freeTurn: true, focusClose: true, wheelZoom: true, maxPixels, restZoom, restOffsetY, drawAhead, startFast: true, ...(forcedPacing ? { pacing: forcedPacing } : {}), ...(desktop ? { mouseSmooth: true } : {}), startYaw, startPitch, centerX, focusInsetTop, onReady: () => { root.classList.add('live'); root.classList.remove('still'); invalidateLayout(); whenCalm(mountWordmark); whenCalm(() => { prefetch(); prepareAll(); }); }, onFocus, onFrame: (info, gl) => { lastBodies = info; return onSolarFrame(info, gl); } });
        if (READ.includes(view)) solar.setScroll(1);
      } catch (e) { solar = null; root.classList.remove('live'); stillOnly(); }   // no WebGL2: the still stays
    };
    /* Optional live performance HUD when ?stats=1 is in the URL (for real device checks on Fold / FP6 / desktop). */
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
        wordmark = window.KchoalSolar.wordmark(wmCanvas, { reducedMotion, maxDpr: desktop ? 2 : 1.5, onReady: () => { wmBox.classList.add('is-live'); invalidateLayout(); } });
        syncWordmarkVis();
      } catch (e) { wordmark = null; wmBox.classList.remove('is-live'); }   // no WebGL2: the still stays
    };
    const whenCalm = fn => {
      const go = () => { if (performance.now() - lastInput < 500) setTimeout(go, 300); else fn(); };
      if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 1500 }); else setTimeout(go, 200);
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
    const prefetch = () => SITE.worlds.forEach(w => {
      fetchSvg(`assets/st/w-${w.id}.svg`); fetchSvg(`assets/st/t-world-${w.id}-${page.dataset.lang}.svg`);
    });
    const stillOnly = () => { root.classList.add('still'); prepareAll(); };
    const engine = PREVIEW ? '' : SITE.engine;
    // The bundle is fetched at once, beside the page's images, so the sky does not wait for them and then for itself;
    // Solar mounts first (sliced async settle) and mounts Wordmark once live, so nothing freezes mid-fade.
    const loaded = new Promise(r => { if (document.readyState === 'complete') r(); else addEventListener('load', r, { once: true }); });
    const mount = () => { whenCalm(mountSolar); };
    if (window.KchoalSolar) loaded.then(mount);
    else if (!engine || !('WebGL2RenderingContext' in window) || (navigator.connection && navigator.connection.saveData)) loaded.then(stillOnly);
    else import(new URL(engine, document.baseURI).href).then(() => loaded).then(mount).catch(stillOnly);

    /* Living light atmosphere (#kchoal-fx & audio-reactive Sternenschrift):
       1) When Quiet Horizon plays (or on #music), the Sternenschrift titles and words themselves softly breathe, glow
          and ripple to the live frequency bands via GPU-only CSS transforms (zero extra bars or canvas clutter).
       2) On fine-pointer desktops (hover only — never during drag or on touch), zero-lag Sternenschrift star particles
          sparkle right from the live cursor tip and fade out organically with fleeting constellation threads.
       #kchoal-fx stays display:none (zero compositor layer, 0 ms CPU) on touch devices and whenever idle. */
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
        const hexRgb = hex => {
          const n = parseInt(hex.slice(1), 16);
          return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
        };
        let fxScale = 1;
        let fw = 0, fh = 0, raf = 0, lastT = 0, lastDanceT = 0, musicAmt = 0, liveAmt = 0, shownFx = false, tapStart = null;
        let lx = -999, ly = -999, stepCarry = 0, spawnSeq = 0;
        const pts = [], activePtrs = new Set();
        const rawBands = new Float32Array(8), smoothBands = new Float32Array(8);
        let dancedNodes = [], dancedTitle = null, dancedView = '', dancedLang = '', dancedDirty = true;
        let invalidateDance = () => { dancedDirty = true; };
        const resetDance = () => {
          if (dancedTitle) { dancedTitle.style.translate = ''; dancedTitle.style.scale = ''; dancedTitle = null; }
          if (dancedNodes.length) { for (let i = 0; i < dancedNodes.length; i++) dancedNodes[i].style.translate = ''; dancedNodes = []; }
          dancedView = ''; dancedLang = ''; dancedDirty = true; lastDanceT = 0;
        };
        const setFxShown = on => {
          if (shownFx === on) return;
          shownFx = on;
          fxCanvas.style.display = on ? 'block' : 'none';
        };
        const resetCursorEmit = () => { lx = -999; ly = -999; stepCarry = 0; };
        const stopAllFx = () => {
          if (raf) { cancelAnimationFrame(raf); raf = 0; }
          pts.length = 0; resetCursorEmit(); resetDance(); lastT = 0;
          if (fw && fh) ctx.clearRect(0, 0, fw, fh);
          setFxShown(false);
        };
        const resizeFx = () => {
          fw = home.clientWidth || innerWidth; fh = home.clientHeight || innerHeight;
          // Cap 2D cursor-star canvas at ~2 MP so 1440p/4K desktops never clear an 8 MP canvas on mouse move.
          fxScale = Math.max(.75, Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(2_000_000 / Math.max(1, fw * fh))));
          fxCanvas.width = Math.max(1, Math.round(fw * fxScale));
          fxCanvas.height = Math.max(1, Math.round(fh * fxScale));
          ctx.setTransform(fxScale, 0, 0, fxScale, 0, 0);
        };
        if (desktop) {
          resizeFx();
          if ('ResizeObserver' in window) new ResizeObserver(resizeFx).observe(home);
        }
        const curPalette = () => PALETTES[view] || PALETTES.home;
        const pickCol = () => { const p = curPalette(); return p[(Math.random() * p.length) | 0]; };
        // App effect rule: never ring-buffer cut off living tail particles ("snake eating its tail").
        // Always spawn smoothly at the live tip and let every star naturally fade out (ausklingen).
        const spawnStar = (x, y, vx, vy, r, life, anchor, col) => {
          const c = col || pickCol();
          pts.push({
            x, y, vx, vy, r, life, max: life,
            anchor: !!anchor, col: c, rgb: hexRgb(c),
            twF: 7 + Math.random() * 10, twP: Math.random() * Math.PI * 2,
          });
          fxWake();
        };
        // On press/drag: stop spawning new hover particles and let existing stars gently fade out (ausklingen),
        // while keeping Music mode's aurora waves smoothly alive without ever blinking out.
        addEventListener('pointerdown', e => {
          activePtrs.add(e.pointerId);
          tapStart = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
          resetCursorEmit();
        }, { passive: true, capture: true });
        const releaseSky = e => {
          if (e && e.pointerId != null) activePtrs.delete(e.pointerId); else activePtrs.clear();
          const ts = tapStart; tapStart = null;
          if (desktop && !document.hidden && e && e.type === 'pointerup' && ts && Math.hypot(e.clientX - ts.x, e.clientY - ts.y) <= 8 && e.timeStamp - ts.t <= 400) {
            for (let i = 0; i < 8; i++) {
              const a = (i / 8) * Math.PI * 2 + Math.random() * .28, sp = .55 + Math.random() * .85;
              spawnStar(e.clientX, e.clientY, Math.cos(a) * sp, Math.sin(a) * sp, (i % 2 === 0 ? 7.5 : 4.8) + Math.random() * 3.5, .62 + Math.random() * .32, i % 2 === 0);
            }
          }
          if (view === 'music' || musicAmt > .002 || pts.length) fxWake();
        };
        addEventListener('pointerup', releaseSky, { passive: true, capture: true });
        addEventListener('pointercancel', releaseSky, { passive: true, capture: true });
        addEventListener('blur', () => { activePtrs.clear(); tapStart = null; resetCursorEmit(); if (view !== 'music' && musicAmt <= .002 && !pts.length) stopAllFx(); });
        if (desktop) {
          const emitAlong = (x, y) => {
            if (lx < -500) { lx = x; ly = y; return; }
            const dx = x - lx, dy = y - ly, d = Math.hypot(dx, dy);
            if (d < 1.5) return;
            // Sub-sample along the live cursor path with gentle speed-adaptive spacing -> 0 ms lag, never stops spawning
            const step = Math.min(28, 15 + d * .06), ux = dx / d, uy = dy / d;
            let pos = step - stepCarry;
            while (pos <= d) {
              const sx = lx + ux * pos, sy = ly + uy * pos;
              const isAnchor = (++spawnSeq % 3) === 0;
              const spread = isAnchor ? 9 : 14;
              const drift = isAnchor ? .28 : .48;
              spawnStar(
                sx + (Math.random() - .5) * spread,
                sy + (Math.random() - .5) * spread,
                ux * .15 + (Math.random() - .5) * drift,
                uy * .15 + (Math.random() - .5) * drift - .06,
                isAnchor ? (7.6 + Math.random() * 3.8) : (4.0 + Math.random() * 2.8),
                isAnchor ? (.76 + Math.random() * .32) : (.52 + Math.random() * .28),
                isAnchor,
              );
              pos += step;
            }
            stepCarry = Math.max(0, d - (pos - step));
            lx = x; ly = y;
          };
          addEventListener('pointermove', e => {
            if (e.pointerType === 'mouse' && !(e.buttons & 1) && activePtrs.size) activePtrs.clear();
            if (document.hidden || activePtrs.size || e.pointerType !== 'mouse' || (e.buttons & 1)) {
              resetCursorEmit(); return;
            }
            const list = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
            if (list && list.length) { for (let i = 0; i < list.length; i++) emitAlong(list[i].clientX, list[i].clientY); }
            else emitAlong(e.clientX, e.clientY);
          }, { passive: true });
          document.addEventListener('mouseleave', resetCursorEmit);
        }
        /* Audio-reactive Sternenschrift typography: moves whole lines (.lede .ln, 1-4 layers instead of 25-45 SVG
           words) at 30 Hz rounded to 0.5 px — slashes compositor layers on #music from ~113 to ~12 and cuts style recalc. */
        const prevInvalidate = invalidateLayout;
        invalidateLayout = () => { prevInvalidate(); invalidateDance(); };
        const updateMusicalType = (t, bass, mid, strength) => {
          const active = viewOf(view);
          if (!active || strength <= .01) { resetDance(); return; }
          if (t - lastDanceT < .032 && !dancedDirty && dancedView === view) return;
          lastDanceT = t;
          const lang = page.dataset.lang || 'en';
          if (dancedDirty || dancedView !== view || dancedLang !== lang) {
            const nextTitle = active.querySelector('.view__title');
            if (nextTitle !== dancedTitle) {
              if (dancedTitle) { dancedTitle.style.translate = ''; dancedTitle.style.scale = ''; }
              dancedTitle = nextTitle;
            }
            const nextLines = [...active.querySelectorAll('.lede .ln')].filter(ln => {
              const p = ln.closest('[lang]'); return !p || p.getAttribute('lang') === lang;
            });
            if (dancedNodes.length && dancedNodes[0] !== nextLines[0]) {
              for (let i = 0; i < dancedNodes.length; i++) dancedNodes[i].style.translate = '';
            }
            dancedNodes = nextLines;
            dancedView = view;
            dancedLang = lang;
            dancedDirty = nextLines.length === 0;
          }
          const isMusicView = view === 'music';
          const ampTitle = (isMusicView ? 1.15 : .58) * strength;
          if (dancedTitle) {
            const lift = Math.round(-(bass * 3.6 + mid * 1.6) * ampTitle * 2) / 2;
            const sc = 1 + (bass * .038 + mid * .014) * ampTitle;
            dancedTitle.style.translate = `0 ${lift}px`;
            dancedTitle.style.scale = sc.toFixed(3);
          }
          const ampLine = (isMusicView ? 3.0 : 1.8) * strength;
          for (let i = 0; i < dancedNodes.length; i++) {
            const band = smoothBands[(i * 2) % 8];
            const wave = Math.sin(t * 2.4 - i * .72);
            const dy = Math.round((-band * 1.15 + wave * .45) * ampLine * 2) / 2;
            dancedNodes[i].style.translate = `0 ${dy}px`;
          }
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
            ctx.lineWidth = .95;
            ctx.lineCap = 'round';
            const maxD = 82, maxD2 = maxD * maxD;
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
                const alpha = (1 - d / maxD) * ka * kb * .52;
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
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i], k = p.life / p.max;
            const twinkle = .72 + .28 * Math.sin(t * p.twF + p.twP);
            const heat = p.heat || 0;
            const s = p.r * (.48 + .52 * k) * (1 + heat * .32);
            ctx.globalAlpha = Math.pow(k, 1.35) * twinkle * (p.anchor ? .96 : .82);
            ctx.drawImage(spriteFor(p.col), p.x - s, p.y - s, s * 2, s * 2);
            if (heat > .08) {
              ctx.globalAlpha = Math.min(1, Math.pow(k, 1.1) * heat * .72);
              const gs = s * 1.18;
              ctx.drawImage(spriteFor('#ffe8ba'), p.x - gs, p.y - gs, gs * 2, gs * 2);
            }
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
            const ease = 1 - Math.exp(-dt * 12);
            for (let b = 0; b < 8; b++) {
              // 54 BPM = 0.90 Hz beat (exact tempo of Quiet Horizon Track 0)
              const synth = .26 + .34 * Math.pow(.5 + .5 * Math.sin(tSec * 2.827 - b * .48), 2)
                + .18 * (.5 + .5 * Math.sin(tSec * 1.414 + b * .92));
              const target = live ? rawBands[b] : synth;
              smoothBands[b] += (target - smoothBands[b]) * ease;
            }
            bass = (smoothBands[0] + smoothBands[1]) * .5;
            mid = (smoothBands[2] + smoothBands[3] + smoothBands[4]) / 3;
          }
          updateMusicalType(tSec, bass, mid, activeStrength);

          if (pts.length > 0) {
            setFxShown(true);
            ctx.clearRect(0, 0, fw, fh);
            drawConstellationParticles(tSec, dt);
          } else {
            if (shownFx) { ctx.clearRect(0, 0, fw, fh); setFxShown(false); }
          }

          if (pts.length > 0 || activeStrength > .002) raf = requestAnimationFrame(tick);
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
      p6CoreA = 1.0 - smoothstep(0.95, 1.04, r);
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
      tc *= smoothstep(0.96, 1.05, r);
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
    float keep = 1.0 - max(p6CoreA, bodyA);
    if (keep <= 0.001) discard;
    fragColor = tc * keep;
    return;
  }

  // Lensed path (strictly inside Planet Six's tight lens circle): blends lensed text with Einstein photon ring in front.
  vec2 copyUv = (gl_FragCoord.xy - uCopyOrigin) / uCopyTexSize;
  vec3 solarRgb = texture(uSolarTex, copyUv).rgb;
  float solarLuma = max(solarRgb.r, max(solarRgb.g, solarRgb.b));
  float ringFront = (1.0 - smoothstep(1.12, 2.75, r)) * smoothstep(0.05, 0.32, solarLuma);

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
  float occl = max(p6CoreA, bodyA);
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
      let uP6Center = null, uP6Params = null, uBodyCount = null, uBodies = null;
      const makeLayer = kind => {
        const c = document.createElement('canvas');
        return { kind, canvas: c, ctx: c.getContext('2d', { alpha: true }), tex: null, snap: null, dirty: true, uploaded: false, gen: 0, pendingGen: 0, recheckAt: 0 };
      };
      const titleLayer = makeLayer(0), textLayer = makeLayer(1);

      const resetGlHandles = () => {
        boundGl = null; fgFailed = false;
        prog = null; vao = null; solarCopyTex = null;
        copyTexW = 0; copyTexH = 0;
        wmFbo = null; wmFboTex = null; wmFboW = 0; wmFboH = 0;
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
        gl.useProgram(prog);
        gl.uniform1i(uSolarTex, 0);
        gl.uniform1i(uTextTex, 1);
        gl.useProgram(null);
        return true;
      };

      // Cached SVG Image objects for full-Retina 3-arg vector drawing (titles) + composite SVG blob baking (text blocks).
      const svgImgCache = new Map();
      let boxesDirty = true;
      let cachedBoxesView = '', cachedBoxesLang = '', cachedBoxesW = 0, cachedBoxesH = 0;
      let cachedBoxes = [];
      const markLayerDirty = (layer, keepSnap) => { layer.dirty = true; layer.gen++; layer.pendingGen = 0; layer.recheckAt = 0; if (!keepSnap) { layer.snap = null; layer.uploaded = false; } };
      const markFgLayoutDirty = () => { boxesDirty = true; markLayerDirty(titleLayer); markLayerDirty(textLayer); };
      const prevInv2 = invalidateLayout;
      invalidateLayout = () => { prevInv2(); markFgLayoutDirty(); };
      views.addEventListener('scroll', markFgLayoutDirty, { passive: true, capture: true });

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
      let holdTitleUntil = 0, holdTextUntil = 0;

      // Zero-CSS-mask DOM handoff: toggle opacity:0 ONCE on enter and '' ONCE on exit (0 DOM mutations/frame,
      // keeps links clickable, pauses hidden Wordmark WebGL loop, and drops .views::before instantly on enter).
      const setHiddenEls = (tEl, xEl) => {
        if (hiddenTitle && hiddenTitle !== tEl) { hiddenTitle.style.opacity = ''; hiddenTitle = null; }
        if (hiddenText && hiddenText !== xEl) { hiddenText.style.opacity = ''; hiddenText = null; }
        if (tEl && hiddenTitle !== tEl) { tEl.style.opacity = '0'; hiddenTitle = tEl; }
        if (xEl && hiddenText !== xEl) { xEl.style.opacity = '0'; hiddenText = xEl; }
        const hideWm = !!(tEl && view === 'home');
        if (hideWm !== wmHiddenByFg) { wmHiddenByFg = hideWm; syncWordmarkVis(); }
        const hideVeil = wide() ? !!(tEl || xEl) : !!xEl;
        if (hideVeil !== fgVeilTextOff) { views.classList.toggle('is-fg-text', hideVeil); fgVeilTextOff = hideVeil; }
      };
      const hideFg = () => { holdTitleUntil = 0; holdTextUntil = 0; setHiddenEls(null, null); };
      clearFg = () => { hideFg(); resetGlHandles(); markFgLayoutDirty(); };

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
        const [ax, ay] = elTranslate(entry.animEl);
        if (entry.kind === 0) {
          const [ex, ey] = entry.animEl === entry.el ? [0, 0] : elTranslate(entry.el);
          const sc = entry.el && entry.el.style.scale ? (parseFloat(entry.el.style.scale) || 1) : 1;
          return [ax + ex, ay + ey, sc];
        }
        // Keep subtle audio-reactive line wave alive during overlap when Quiet Horizon / Music mode is animating .lede .ln.
        let mdy = 0;
        if (entry.musicLns && entry.musicLns.length) {
          let sum = 0, cnt = 0;
          for (let i = 0; i < entry.musicLns.length; i++) {
            const tl = entry.musicLns[i].style.translate;
            if (tl) { const p = tl.trim().split(/\s+/); sum += parseFloat(p[1] || 0) || 0; cnt++; }
          }
          if (cnt > 0) mdy = sum / cnt;
        }
        return [ax, ay + mdy, 1];
      };

      // Cached tight resting text boxes: refreshed ONLY when view, language, viewport or text layout changes.
      // Measures actual rendered lines/titles (never empty container padding) so distant planets never cause false swaps.
      const getActiveTextBoxes = (active, W, H) => {
        const lang = page.dataset.lang || 'en';
        if (!boxesDirty && cachedBoxesView === view && cachedBoxesLang === lang && cachedBoxesW === W && cachedBoxesH === H) {
          return cachedBoxes;
        }
        const boxes = [];
        const title = active.querySelector('.view__title');
        if (title) {
          const animEl = active.dataset.view === 'home'
            ? (wmBox && !wmBox.classList.contains('is-live') ? wmBox.querySelector('.wm__still') : null)
            : (Array.from(title.children).find(shown) || title.firstElementChild);
          const target = active.dataset.view === 'home' && wmBox ? wmBox : (animEl || title);
          const r = target.getBoundingClientRect();
          const [ox, oy] = entryOffset({ kind: 0, el: title, animEl });
          if (r.width > 1 && r.height > 1) {
            const wmRect = active.dataset.view === 'home' && wmBox ? [r.left - ox, r.top - oy, r.width, r.height] : null;
            boxes.push({ kind: 0, el: title, animEl, wmRect, b: [r.left - ox - 6, r.top - oy - 6, r.right - ox + 6, r.bottom - oy + 6] });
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
          shownTexts(active).forEach(el => {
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
          active.querySelectorAll('.fxs').forEach(box => { if (shown(box)) addRect(box.getBoundingClientRect(), 0, 0); });
          if (!Number.isFinite(x0)) {
            const r = tx.getBoundingClientRect();
            if (r.width > 1 && r.height > 1) { x0 = r.left - ox; y0 = r.top - oy; x1 = r.right - ox; y1 = r.bottom - oy; }
          }
          if (Number.isFinite(x0) && x1 - x0 > 1 && y1 - y0 > 1) {
            boxes.push({ kind: 1, el: tx, animEl: tx, musicLns, b: [x0 - 6, y0 - 6, x1 + 6, y1 + 6] });
          }
        }
        cachedBoxes = boxes;
        cachedBoxesView = view; cachedBoxesLang = lang;
        cachedBoxesW = W; cachedBoxesH = H;
        boxesDirty = false;
        markLayerDirty(titleLayer); markLayerDirty(textLayer);
        return boxes;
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
        const [ox, oy] = entryOffset(entry);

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
              if (img === null) { allReady = false; return; }
              if (img === false) return;
              const r = t.getBoundingClientRect();
              if (r.width > 1 && r.height > 1) sc.drawImage(img, (r.left - ox - x0) * dpr, (r.top - oy - y0) * dpr, r.width * dpr, r.height * dpr);
            });
          }
          layer.snap = { x: x0, y: y0, w: vw, h: vh, tx: 0, ty: 0, ready: allReady };
          layer.dirty = !allReady;
          layer.uploaded = false;
          return layer.snap;
        }

        // textLayer: compose all inline <svg class="wd"> words into ONE tight view-sized vector SVG (never crushed by
        // 2048 px strip caps!) at exact resting positions (cancelling hover-copy, audio dance & st-word entrance offsets).
        let allReady = true, needsSettle = false;
        const svgParts = [], marks = [], underlines = [], fxImgs = [];
        shownTexts(active).forEach(el => {
          const stx = el.querySelector('.stx');
          if (!stx) { allReady = false; return; }
          const pOp = el.matches('.small') ? (wide() ? .82 : .66) : (el.matches('.hint') ? .76 : 1);
          const lns = stx.querySelectorAll('.ln');
          for (let li = 0; li < lns.length; li++) {
            const ln = lns[li];
            const [lnTx, lnTy] = elTranslate(ln);
            const wds = ln.querySelectorAll('svg.wd');
            for (let i = 0; i < wds.length; i++) {
              const wd = wds[i], vb = wd._vb, g = wd.firstElementChild;
              if (!vb || !g) continue;
              const r = wd.getBoundingClientRect();
              if (r.width < 1 || r.height < 1) continue;
              const [wdTx, wdTy] = elTranslate(wd);
              const wx = r.left - ox - lnTx - wdTx - x0;
              const wy = r.top - oy - lnTy - wdTy - y0;
              const sx = r.width / vb[2], sy = r.height / vb[3];
              svgParts.push(`<g opacity="${pOp}" transform="translate(${wx.toFixed(2)} ${wy.toFixed(2)}) scale(${sx.toFixed(6)} ${sy.toFixed(6)}) translate(${(-vb[0]).toFixed(2)} 0)">${g.innerHTML}</g>`);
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
        active.querySelectorAll('.fxs').forEach(box => {
          if (!shown(box)) return;
          box.querySelectorAll('img.st').forEach(img => {
            if (!img.complete || !img.naturalWidth) { allReady = false; img.addEventListener('load', () => markLayerDirty(textLayer), { once: true }); return; }
            const cs = getComputedStyle(img);
            if (cs.transform && cs.transform !== 'none') needsSettle = true;
            const r = img.getBoundingClientRect();
            if (r.width > 1 && r.height > 1) fxImgs.push({ img, x: r.left - ox - x0, y: r.top - oy - y0, w: r.width, h: r.height });
          });
        });

        if (!allReady) return (layer.snap && layer.snap.ready) ? layer.snap : null;

        const finishBake = svgImg => {
          if (layer.canvas.width !== pw || layer.canvas.height !== ph) { layer.canvas.width = pw; layer.canvas.height = ph; }
          const sc = layer.ctx;
          // Identity transform + physical pixels guarantees full-Retina SVG rasterization in Firefox Gecko (no 1x upscale blur).
          sc.setTransform(1, 0, 0, 1, 0, 0);
          sc.clearRect(0, 0, pw, ph);
          sc.globalAlpha = 1;
          if (svgImg) sc.drawImage(svgImg, 0, 0, pw, ph);
          for (let i = 0; i < marks.length; i++) {
            const m = marks[i]; sc.globalAlpha = m.op; sc.drawImage(m.img, m.x * dpr, m.y * dpr, m.w * dpr, m.h * dpr);
          }
          for (let i = 0; i < underlines.length; i++) {
            const u = underlines[i]; sc.globalAlpha = u.op;
            const ux = u.x * dpr, uy = u.y * dpr, uw = u.w * dpr;
            const grd = sc.createLinearGradient(ux, 0, ux + uw, 0);
            grd.addColorStop(0, 'rgba(255,224,168,0.18)');
            grd.addColorStop(.5, 'rgba(255,224,168,0.88)');
            grd.addColorStop(1, 'rgba(255,191,168,0.18)');
            sc.fillStyle = grd;
            sc.fillRect(ux, uy, uw, Math.max(1, dpr));
          }
          sc.globalAlpha = 1;
          for (let i = 0; i < fxImgs.length; i++) {
            const f = fxImgs[i]; sc.drawImage(f.img, f.x * dpr, f.y * dpr, f.w * dpr, f.h * dpr);
          }
          layer.snap = { x: x0, y: y0, w: vw, h: vh, tx: 0, ty: 0, ready: true };
          layer.dirty = false;
          layer.uploaded = false;
          layer.recheckAt = needsSettle ? performance.now() + 750 : 0;
        };

        if (!svgParts.length) {
          finishBake(null);
          return layer.snap;
        }

        const gen = ++layer.gen;
        layer.pendingGen = gen;
        const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" width="${pw}" height="${ph}" viewBox="0 0 ${vw} ${vh}" stroke-linecap="round" fill="none">${svgParts.join('')}</svg>`;
        const blobUrl = URL.createObjectURL(new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' }));
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          URL.revokeObjectURL(blobUrl);
          if (layer.gen !== gen) return;
          layer.pendingGen = 0;
          finishBake(img);
        };
        img.onerror = () => {
          URL.revokeObjectURL(blobUrl);
          if (layer.gen === gen) layer.pendingGen = 0;
        };
        img.src = blobUrl;
        return (layer.snap && layer.snap.ready) ? layer.snap : null;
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
        if (!info || document.hidden) { hideFg(); return false; }
        const active = viewOf(view);
        if (!active || !active.classList.contains('is-on')) { hideFg(); return false; }
        const W = info.w, H = info.h;
        const boxes = getActiveTextBoxes(active, W, H);
        if (!boxes.length) { hideFg(); return false; }

        let hitTitle = false, hitText = false;
        let titleEntry = null, textEntry = null;
        for (let i = 0; i < boxes.length; i++) {
          if (boxes[i].kind === 0) titleEntry = boxes[i];
          else textEntry = boxes[i];
        }
        const now = performance.now();
        const padT = hiddenTitle ? 6 : 0, padX = hiddenText ? 6 : 0;
        const testHit = (cx, cy, rad) => {
          let hit = false;
          if (titleEntry && circleHitsRect(cx, cy, rad + padT, titleEntry.b)) { hitTitle = true; hit = true; }
          if (textEntry && circleHitsRect(cx, cy, rad + padX, textEntry.b)) { hitText = true; hit = true; }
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

        // Hysteresis hold prevents near-boundary flapping without latching on resting framing.
        if (hitTitle) holdTitleUntil = now + 180;
        else if (hiddenTitle && now < holdTitleUntil && titleEntry) hitTitle = true;
        if (hitText) holdTextUntil = now + 180;
        else if (hiddenText && now < holdTextUntil && textEntry) hitText = true;

        if (!hitTitle && !hitText) {
          hideFg();
          // Pre-warm at most one cached text layer per calm idle frame so dragging onto text never bakes or uploads!
          if (info.pressed === 0 && now - lastInput > 450) {
            if (textLayer.recheckAt && now >= textLayer.recheckAt) markLayerDirty(textLayer, true);
            const glInit = boundGl !== gl;
            if (ensureSameGl(gl)) {
              const liveWmHome = !!(titleEntry && titleEntry.wmRect && view === 'home' && wordmark && wordmark.renderInto && wmBox && wmBox.classList.contains('is-live'));
              if (liveWmHome && !wmFbo) {
                const wmDpr = Math.min(window.devicePixelRatio || 1, desktop ? 2 : 2.6);
                ensureWmFbo(gl, Math.round(titleEntry.wmRect[2] * wmDpr), Math.round(titleEntry.wmRect[3] * wmDpr));
                wordmark.renderInto(gl, wmFbo, wmFboW, wmFboH);
                return true;
              } else if (!liveWmHome && titleEntry && (titleLayer.dirty || !titleLayer.uploaded)) {
                ensureLayer(titleLayer, active, W, H, titleEntry);
                if (uploadLayer(gl, titleLayer)) return true;
              } else if (textEntry && (textLayer.dirty || !textLayer.uploaded)) {
                ensureLayer(textLayer, active, W, H, textEntry);
                if (uploadLayer(gl, textLayer)) return true;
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

        // 5) Hide ONLY the overlapped DOM block(s) with static opacity:0 (0 per-frame DOM mutations, links stay live!).
        setHiddenEls(rT ? titleEntry.el : null, rX ? textEntry.el : null);

        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        if (rT && !wmTexReady) uploadLayer(gl, titleLayer);
        if (rX) uploadLayer(gl, textLayer);

        // 6) Copy ONLY the intersection of Planet Six's lens circle with those strips (0 copyTexSubImage2D for all other planets!).

        let copyOriginX = 0, copyOriginY = 0;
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
            }
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, solarCopyTex);
            gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, lx0, lyGl, lw, lh);
            copyOriginX = lx0; copyOriginY = lyGl;
          }
        }

        // 6) Composite each overlapped block in its own tight scissor strip via premultiplied alpha blending.
        gl.viewport(0, 0, bufW, bufH);
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(prog);
        gl.bindVertexArray(vao);
        gl.uniform2f(uCopyOrigin, copyOriginX, copyOriginY);
        gl.uniform2f(uCopyTexSize, Math.max(1, copyTexW), Math.max(1, copyTexH));
        gl.uniform1f(uBufH, bufH);
        gl.uniform1f(uDpr, dpr);
        gl.uniform4f(uP6Center, p6Hit ? p6.x : 0, p6Hit ? p6.y : 0, p6Hit ? p6.shadowR : 0, lensReady ? 2 : (p6Hit ? 1 : 0));
        gl.uniform4f(uP6Params, p6Hit ? (p6.einsteinK || 1.38) : 1.38, p6Hit ? (p6.reach || 4.8) : 4.8, p6Hit ? (p6.strength || 0) : 0, 0);
        gl.uniform1i(uBodyCount, bCount);
        if (bCount > 0) gl.uniform4fv(uBodies, bodyArr);
        gl.enable(gl.SCISSOR_TEST);

        const drawOne = r => {
          const sx0 = Math.max(0, Math.floor(r.minX * dpr)), sx1 = Math.min(bufW, Math.ceil(r.maxX * dpr));
          const syTop = Math.max(0, Math.floor(r.minY * dpr)), syBot = Math.min(bufH, Math.ceil(r.maxY * dpr));
          const sw = sx1 - sx0, sh = syBot - syTop;
          if (sw < 1 || sh < 1) return;
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, r.tex);
          const sc = r.sc || 1;
          const rw = r.s.w * sc, rh = r.s.h * sc;
          const rx = r.s.x + r.ox - (rw - r.s.w) * .5, ry = r.s.y + r.oy - (rh - r.s.h) * .5;
          gl.uniform4f(uTextRect, rx, ry, rw, r.s.flipY ? -rh : rh);
          gl.uniform4f(uClip, r.c0, r.c1, r.c2, r.c3);
          gl.scissor(sx0, bufH - syBot, sw, sh);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        };
        if (rT) drawOne(rT);
        if (rX) drawOne(rX);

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
      document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => whenCalm(() => warmViewBmps(viewOf(view)))));
    }

    // The first view comes in like every other: the page starts with none shown.
    all.forEach(el => el.classList.remove('is-on')); void home.offsetWidth;
    show(READ.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home');
    placeStill();
  }

  /* preview only: links that lead out of the preview stay put */
  if (PREVIEW) document.querySelectorAll('a[href^="/"],a[data-open]').forEach(a => a.addEventListener('click', e => e.preventDefault()));
})();
