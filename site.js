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
  const withLang = (href, l) => { try { const u = new URL(href, location.href); if (l === 'de') u.searchParams.set('lang', 'de'); else u.searchParams.delete('lang'); return u.pathname + u.search + u.hash; } catch (e) { return href; } };
  const setLang = (l, user) => {
    page.dataset.lang = l; page.lang = l;
    document.querySelectorAll('.lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === l)));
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
      <section class="view" data-view="${w.id}" id="w-${w.id}">
        <h2 class="view__title"><img class="st" data-src="assets/st/w-${w.id}.svg" alt="${w.name}"></h2>
        <div class="view__text"><p class="lede" lang="en" data-st="t-world-${w.id}-en">${COUNT.en[w.fx.length] || w.fx.length} effects live on ${w.name}.</p><p class="lede" lang="de" data-st="t-world-${w.id}-de">Auf ${w.name} leben ${COUNT.de[w.fx.length] || w.fx.length} Effekte.</p>${fxNames(w.fx)}</div>
      </section>`).join(''));
    // The same five for whoever cannot tap the sky: links that only show when the keyboard reaches them.
    home.querySelector('.top').insertAdjacentHTML('afterend', `<nav class="worlds" aria-label="Worlds">${SITE.worlds.map(w => `<a href="#w-${w.id}" data-view="${w.id}">${w.name}</a>`).join('')}</nav>`);
    setLang(page.dataset.lang, false);   // the links written above carry the language too

    let solar = null, wordmark = null, view = null, lastInput = 0, all = [...views.querySelectorAll('.view')];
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
        return `<section class="view" data-view="${key}" id="p-${key}"><h2 class="view__title">${title}</h2>
          <div class="view__text">${body}${p.effect && p.effect !== ti.en ? fxNames([p.effect]) : ''}</div></section>`;
      }).join(''));
      all = [...views.querySelectorAll('.view')];
      all.forEach(el => { if (!el.classList.contains('is-on')) el.inert = true; });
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
    const svgs = new Map();
    const R = Math.random;
    const fetchSvg = src => {
      if (!svgs.has(src)) svgs.set(src, fetch(new URL(src, document.baseURI).href).then(r => r.ok ? r.text() : Promise.reject()).catch(() => null));
      return svgs.get(src).then(txt => {
        const svg = txt && new DOMParser().parseFromString(txt, 'image/svg+xml').documentElement;
        return svg && svg.nodeName === 'svg' ? svg : null;
      });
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
      if (nodes.length) { void el.offsetWidth; nodes.forEach(run); }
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
            wd.appendChild(document.importNode(groups[i], true));
            ln.appendChild(wd);
          }
          if (li === lines.length - 1 && el.dataset.post) ln.insertAdjacentHTML('beforeend', mark(el.dataset.post, words.length));
        });
        el.classList.add('set');
        if (el.closest('.view.is-on')) run(el.querySelector('.stx'));
        checkScroll(el.closest('.view'));
      });
    };
    const checkScroll = el => {
      const tx = el && el.querySelector('.view__text');
      if (tx) tx.classList.toggle('is-scroll', getComputedStyle(tx).overflowY !== 'visible' && tx.scrollHeight > tx.clientHeight + 2);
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
      el.querySelectorAll('.view__title img.st').forEach(t => { if (!shown(t)) return; if (reducedMotion) { if (!t.getAttribute('src')) t.src = t.dataset.src; } else liven(t); });
      texts(el);
      el.querySelectorAll('.fxs').forEach(box => { if (!shown(box)) return; box.querySelectorAll('img').forEach(n => { if (!n.getAttribute('src')) n.setAttribute('src', n.dataset.src); }); });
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
    let want = null, opener = null, wmTimer = 0;   // the view a keyboard opened, and the link it came from
    let fxWake = () => {};
    const show = (v, push) => {
      const el = viewOf(v) || viewOf('home'); v = el.dataset.view;
      const enter = v !== view;
      view = v; home.dataset.view = v; home.dataset.mode = READ.includes(v) ? 'read' : '';
      if (enter) { stagger(el); titles(el); texts(el); constellation(el); replay(el); }
      all.forEach(x => { const on = x === el; x.classList.toggle('is-on', on); x.inert = !on; });
      checkScroll(el);
      home.querySelectorAll('.menu a,.worlds a').forEach(a => { if (a.dataset.view === v) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      // While running text is read the camera eases back a little.
      if (solar) { try { solar.setScroll(READ.includes(v) ? 1 : 0); } catch (e) {} }
      // Keep the live gyroscope turning smoothly while Home dissolves out, then pause it once hidden.
      clearTimeout(wmTimer);
      if (wordmark) {
        if (v === 'home') { try { wordmark.setVisible(true); } catch (e) {} }
        else wmTimer = setTimeout(() => { if (wordmark && view !== 'home') { try { wordmark.setVisible(false); } catch (e) {} } }, 360);
      }
      fxWake();
      remember(v, push);
      if (want === v) { want = null; el.tabIndex = -1; el.focus({ preventScroll: true }); }
      else if (v === 'home' && opener) { const o = opener; opener = null; if (!document.activeElement || document.activeElement === document.body || document.activeElement.closest('.view')) o.focus({ preventScroll: true }); }
    };
    const letGo = () => { if (solar) { try { solar.releaseFocus(); } catch (e) {} } };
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
    document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => { const el = viewOf(view); if (el) { stagger(el); titles(el); texts(el); constellation(el); replay(el); checkScroll(el); } prepareAll(); }));

    /* The model reports what it holds: a world or another place by its key when it takes it, null when it lets go.
       Its view shows for exactly as long as it is held. */
    const onFocus = key => {
      if (key) { show(viewOf(String(key)) ? String(key) : READ.includes(view) ? view : 'home'); return; }
      if (!READ.includes(view)) show('home');
    };

    /* The still is the first paint and the fallback. solarScale is the bundle's own framing rule (API.md, slot): the CSS
       px per model unit on a canvas w x h at setScroll(p); with centerX it is that of a canvas 2 x centerX x w wide. */
    const ZOOM = [[.5, .8], [.6, .95], [.739, 1.15], [.842, 1.28], [1, 1.22], [1.2, 1.1], [1.5, .92], [2, .7]];
    const solarScale = (w, h, p = 0) => {
      const a = w / h; let k = ZOOM.findIndex(z => z[0] >= a); k = k < 0 ? ZOOM.length - 1 : Math.max(k, 1);
      const [a0, z0] = ZOOM[k - 1], [a1, z1] = ZOOM[k];
      const zoom = Math.min(3.25, Math.max(.42, z0 + (z1 - z0) * (a - a0) / (a1 - a0)));
      const s = Math.min(w, h) / Math.max(w, h), blend = r => (1 + r ** 8) ** .125;
      return Math.min(w, h) * zoom * (1 - .18 * p) / (1.5 * 20 / 9 * s * blend(.45) / blend(s));
    };
    /* On a wide screen the engine draws the system about 62.5 % of the width (centerX), right of the text column. */
    const mqWide = matchMedia('(min-aspect-ratio:5/4)');
    const wide = () => mqWide.matches, CX = .625;
    let mountedWide = null;
    const insetTop = () => Math.round(home.querySelector('.top').getBoundingClientRect().bottom + 16);   // about 110
    /* The still is the one made for the screen's shape (index.html), on the canvas its name gives: the tall one on
       460 x 1000 at the centre, its file grown 5 %; the wide ones at centerX. It is laid with its model centre on the
       live one's at the slot scale and covers the sky (the engine's API.md, "Full-bleed stills"). */
    const sky = home.querySelector('.sky'), still = sky.querySelector('img');
    const placeStill = () => {
      const m = /bleed-(\w+)-(\d+)x(\d+)-2x/.exec(still.currentSrc || ''), W = sky.clientWidth, H = sky.clientHeight;
      if (!m || !W || !H) return;
      const grow = m[1] === 'tall' ? 1.05 : 1, cx = m[1] === 'tall' ? .5 : CX, sw = m[2] / grow, sh = m[3] / grow;
      const p = READ.includes(view) && !wide() ? 1 : 0;
      const k = solarScale(2 * cx * W, H, p) / solarScale(2 * cx * sw, sh);
      let w = grow * sw * k, h = grow * sh * k; const c = Math.max(1, W / w, H / h); w *= c; h *= c;
      [['--sl', cx * W - cx * w], ['--st', H / 2 - h / 2], ['--sw', w], ['--sh', h]].forEach(([n, v]) => sky.style.setProperty(n, v.toFixed(1) + 'px'));
    };
    still.addEventListener('load', placeStill);
    if ('ResizeObserver' in window) new ResizeObserver(placeStill).observe(sky);

    /* A tap on the sky behind a menu view (not a turn) closes it, as a tap lets go of a world. A tap that lands on a
       world reports it within a frame or two (onFocus), and that view wins. Without the sky a tap on the still closes
       any view. */
    let down = null;
    sky.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: e.timeStamp }; });
    sky.addEventListener('pointerup', e => {
      const d = down; down = null;
      if (!d || view === 'home' || (solar && !READ.includes(view)) || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || e.timeStamp - d.t > 400) return;
      const was = view; setTimeout(() => { if (view === was) show('home'); }, 120);
    });

    /* The engine is fetched after the page has loaded and mounted in a calm moment, because mounting holds the main
       thread for up to a second on a phone. Once it reports its first frame the sky fades in around the still and
       the still fades out. */
    ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(t => addEventListener(t, () => { lastInput = performance.now(); }, { passive: true, capture: true }));
    const mountSolar = () => {
      if (solar || !window.KchoalSolar) return;
      try {
        // startYaw: on a wide sky 0, the app's own angle, where Planet Six's disc opens to 21°; on a phone 24, so its
        // ring stands free under the wordmark, not on its O, with the disc at 13° (at 36 it was edge-on, an empty
        // ring). The stills are made at the same angles and centre, chosen by the same aspect as the <picture> in
        // index.html (assets/engine/SOURCE.txt), so the swap does not jump.
        // focusInsetTop: on a phone a world's view keeps every tap circle clear below the header and its menu.
        const w = wide(), startYaw = w ? 0 : 24, centerX = w ? CX : .5, focusInsetTop = w ? 0 : insetTop();
        mountedWide = w;
        solar = window.KchoalSolar.mount(canvas, { reducedMotion, freeTurn: true, startYaw, centerX, focusInsetTop, onReady: () => { root.classList.add('live'); root.classList.remove('still'); whenCalm(() => { prefetch(); prepareAll(); }); }, onFocus });
        if (READ.includes(view)) solar.setScroll(1);
      } catch (e) { solar = null; root.classList.remove('live'); stillOnly(); }   // no WebGL2: the still stays
    };
    /* The live word (KchoalSolar.wordmark, the intro's own drawing) is mounted first: about 30 ms on a desktop, 60 to
       200 ms on the FP6, where the sky's mount takes up to a second. With reduced motion the still stays: the live
       word's first frame is the still. */
    const wmBox = home.querySelector('#home .wm');
    let wmCanvas = wmBox && wmBox.querySelector('.wm__live');
    const mountWordmark = () => {
      if (wordmark || reducedMotion || !wmCanvas || !window.KchoalSolar || !window.KchoalSolar.wordmark) return;
      try {
        wordmark = window.KchoalSolar.wordmark(wmCanvas, { reducedMotion, onReady: () => wmBox.classList.add('is-live') });
        wordmark.setVisible(view === 'home');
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
      try { solar.dispose(); } catch (e) {}
      solar = null; root.classList.remove('live');
      const fresh = canvas.cloneNode(false); canvas.replaceWith(fresh); canvas = fresh;
      if (!READ.includes(view)) show('home');
    });
    addEventListener('pageshow', e => {
      if (!e.persisted || !window.KchoalSolar) return;
      if (!wordmark) whenCalm(mountWordmark);
      if (!solar) whenCalm(mountSolar);
    });
    // Crossing between upright and wide (turning a phone, unfolding a foldable) changes centerX and startYaw,
    // which are set at mount time: remount cleanly on a fresh canvas so the sky stays framed beside the text.
    const onShapeChange = () => {
      if (!solar || mountedWide === wide()) return;
      try { solar.dispose(); } catch (e) {}
      solar = null; mountedWide = null; root.classList.remove('live');
      const fresh = canvas.cloneNode(false); canvas.replaceWith(fresh); canvas = fresh;
      if (!READ.includes(view)) show('home');
      placeStill();
      whenCalm(mountSolar);
    };
    if (mqWide.addEventListener) mqWide.addEventListener('change', onShapeChange);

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
    // it is mounted only once the page has loaded, so the still is painted first.
    const loaded = new Promise(r => { if (document.readyState === 'complete') r(); else addEventListener('load', r, { once: true }); });
    const mount = () => { whenCalm(mountWordmark); whenCalm(mountSolar); };
    if (window.KchoalSolar) loaded.then(mount);
    else if (!engine || !('WebGL2RenderingContext' in window) || (navigator.connection && navigator.connection.saveData)) loaded.then(stillOnly);
    else import(new URL(engine, document.baseURI).href).then(() => loaded).then(mount).catch(stillOnly);

    /* Living light atmosphere (#kchoal-fx): delicate Kchoaleidoscope stardust follows cursor/finger movement and blooms
       softly on taps, tinted to the active view or planet. On Music mode (#music), silky additive aurora-prism light
       waves breathe gently to a calm pulse. Pauses completely (0 ms CPU) whenever idle or hidden; off for reduced motion. */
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
          const s = document.createElement('canvas'); s.width = s.height = 32;
          const c = s.getContext('2d'), g = c.createRadialGradient(16, 16, 0, 16, 16, 15);
          g.addColorStop(0, '#ffffff'); g.addColorStop(.11, '#ffffffcc'); g.addColorStop(.28, hex + '88'); g.addColorStop(.62, hex + '22'); g.addColorStop(1, hex + '00');
          c.fillStyle = g; c.fillRect(0, 0, 32, 32);
          // Delicate 4-point Kchoaleidoscope star glint matching ConstellationWordmark
          c.fillStyle = '#ffffffb8';
          c.beginPath();
          c.moveTo(16, 3); c.lineTo(17.1, 14.9); c.lineTo(29, 16); c.lineTo(17.1, 17.1);
          c.lineTo(16, 29); c.lineTo(14.9, 17.1); c.lineTo(3, 16); c.lineTo(14.9, 14.9);
          c.closePath(); c.fill();
          sprites.set(hex, s); return s;
        };
        let fw = 0, fh = 0, raf = 0, lastT = 0, musicAmt = 0, lx = -99, ly = -99;
        const pts = [];
        const resizeFx = () => { fw = home.clientWidth || innerWidth; fh = home.clientHeight || innerHeight; fxCanvas.width = fw; fxCanvas.height = fh; };
        resizeFx();
        if ('ResizeObserver' in window) new ResizeObserver(resizeFx).observe(home);
        const pickCol = () => { const p = PALETTES[view] || PALETTES.home; return p[(Math.random() * p.length) | 0]; };
        const spawn = (x, y, vx, vy, r, life, col) => {
          if (pts.length > 72) pts.shift();
          pts.push({ x, y, vx, vy, r, life, max: life, col: col || pickCol() });
          fxWake();
        };
        addEventListener('pointermove', e => {
          if (document.hidden) return;
          const x = e.clientX, y = e.clientY, d = Math.hypot(x - lx, y - ly);
          if (d < 10) return;
          const hand = view === 'hand';
          const vx = lx < 0 ? 0 : (x - lx) * .014, vy = ly < 0 ? 0 : (y - ly) * .014;
          lx = x; ly = y;
          const n = hand ? 2 : 1;
          for (let i = 0; i < n; i++) {
            spawn(x + (Math.random() - .5) * 8, y + (Math.random() - .5) * 8,
              vx + (Math.random() - .5) * .28, vy + (Math.random() - .5) * .28 - .1,
              (hand ? 4.5 : 3.5) + Math.random() * 4.5, .75 + Math.random() * .45);
          }
        }, { passive: true });
        addEventListener('pointerdown', e => {
          if (document.hidden) return;
          lx = e.clientX; ly = e.clientY;
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2 + Math.random() * .35, sp = .45 + Math.random() * .95;
            spawn(lx, ly, Math.cos(a) * sp, Math.sin(a) * sp, 3.8 + Math.random() * 4.6, .65 + Math.random() * .4);
          }
        }, { passive: true });
        const drawAurora = (t, a) => {
          const w = wide(), baseY = w ? fh * .76 : fh * .61;
          const bands = [
            { col: [46, 232, 255], amp: 26, f1: 2.1, f2: 4.3, sp: 1.15, ph: 0, off: -16 },
            { col: [198, 118, 255], amp: 32, f1: 1.7, f2: 3.6, sp: .92, ph: 1.9, off: 4 },
            { col: [255, 92, 188], amp: 22, f1: 2.6, f2: 5.1, sp: 1.38, ph: 3.7, off: 20 },
            { col: [255, 206, 108], amp: 16, f1: 3.1, f2: 6.2, sp: 1.62, ph: 5.1, off: -6 },
          ];
          // Calm rhythmic swell (~108 BPM breathing, smooth and non-strobing)
          const beat = .72 + .28 * Math.pow(.5 + .5 * Math.sin(t * 5.65), 2);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const steps = 44, x0 = 0, x1 = w ? fw * .62 : fw;
          for (const b of bands) {
            const grad = ctx.createLinearGradient(x0, baseY + b.off, x1, baseY + b.off);
            const c = `rgba(${b.col[0]},${b.col[1]},${b.col[2]},`;
            grad.addColorStop(0, c + '0)');
            grad.addColorStop(.18, c + (.26 * a * beat).toFixed(3) + ')');
            grad.addColorStop(.5, c + (.38 * a * beat).toFixed(3) + ')');
            grad.addColorStop(.82, c + (.22 * a * beat).toFixed(3) + ')');
            grad.addColorStop(1, c + '0)');
            ctx.strokeStyle = grad;
            for (let pass = 0; pass < 2; pass++) {
              ctx.lineWidth = pass === 0 ? 18 : 2.2;
              ctx.globalAlpha = pass === 0 ? .28 : .85;
              ctx.beginPath();
              for (let i = 0; i <= steps; i++) {
                const u = i / steps, x = x0 + (x1 - x0) * u;
                const env = Math.sin(u * Math.PI);
                const y = baseY + b.off
                  + (Math.sin(u * b.f1 * Math.PI + t * b.sp + b.ph) * b.amp
                  + Math.sin(u * b.f2 * Math.PI - t * b.sp * 1.4 + b.ph) * b.amp * .42) * env * beat;
                if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
              }
              ctx.stroke();
            }
          }
          ctx.restore();
        };
        const tick = now => {
          raf = 0;
          if (document.hidden) return;
          const dt = Math.min(.05, lastT ? (now - lastT) / 1000 : .016);
          lastT = now;
          const targetMusic = view === 'music' ? 1 : 0;
          musicAmt += (targetMusic - musicAmt) * Math.min(1, dt * 3.2);
          if (Math.abs(targetMusic - musicAmt) < .002) musicAmt = targetMusic;
          ctx.clearRect(0, 0, fw, fh);
          if (musicAmt > .002) drawAurora(now / 1000, musicAmt);
          if (pts.length) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (let i = pts.length - 1; i >= 0; i--) {
              const p = pts[i]; p.life -= dt;
              if (p.life <= 0) { pts.splice(i, 1); continue; }
              p.x += p.vx * dt * 60; p.y += p.vy * dt * 60;
              p.vx *= .96; p.vy *= .96;
              const k = p.life / p.max, s = p.r * (0.45 + 0.55 * k);
              ctx.globalAlpha = k * k * .82;
              ctx.drawImage(spriteFor(p.col), p.x - s, p.y - s, s * 2, s * 2);
            }
            ctx.restore();
          }
          if (pts.length || musicAmt > .002) raf = requestAnimationFrame(tick);
          else lastT = 0;
        };
        fxWake = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(tick); };
        document.addEventListener('visibilitychange', () => { if (!document.hidden && (pts.length || view === 'music')) fxWake(); });
      }
    }

    // The first view comes in like every other: the page starts with none shown.
    all.forEach(el => el.classList.remove('is-on')); void home.offsetWidth;
    show(READ.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home');
    placeStill();
  }

  /* preview only: links that lead out of the preview stay put */
  if (PREVIEW) document.querySelectorAll('a[href^="/"],a[data-open]').forEach(a => a.addEventListener('click', e => e.preventDefault()));
})();
