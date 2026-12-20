'use strict';

// Interactive browser demo for the Lab. The eight photographs in My Sun show a saved Android creation.
window.createWorkshop = function createWorkshop(home, motion) {
  const paper = home.querySelector('#brush'), ctx = paper.getContext('2d');
  const replay = home.querySelector('.replay');
  const axes = [...home.querySelectorAll('[data-axis]')];
  const album = home.querySelector('.album');
  const marker = album.querySelector('.brush-home');
  const captures = album.querySelector('.captures');
  const shots = [...captures.querySelectorAll('img')];
  const zoom = album.querySelector('.shot-zoom'), large = zoom.querySelector('img');
  const previous = album.querySelector('.prev-shot'), next = album.querySelector('.next-shot');
  const tabs = shots.map((_, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.addEventListener('click', () => photo(i));
    album.querySelector('.wheels').append(button);
    return button;
  });

  // The three rows and five cuts come from tools/lab_tiles.sh. Each engine
  // remembers its own pair. Motion and Material are Classic on all twelve brushes.
  const engines = {
    Particles: {
      row: 0, shapes: {Classic:null, Sparks:0},
      palettes: {Classic:['#865be8','#42dbf4','#ffdc7e'], Candy:['#7028af','#ff418d','#fff274']},
      freeShapes: ['Classic']
    },
    Fluid: {
      row: 1, shapes: {Braid:1, Ribbon:2},
      palettes: {Lagoon:['#1833be','#07a5e8','#adff57'], Campfire:['#962138','#ff7634','#ffe795']},
      freeShapes: []
    },
    Fire: {
      row: 2, shapes: {Classic:3, Flame:4},
      palettes: {Classic:['#c92204','#ff790b','#fff19f'], Glacier:['#1b327e','#16dadd','#e2f8ff']},
      freeShapes: ['Classic','Flame']
    }
  };
  const presets = Object.fromEntries(Object.entries(engines).map(([name, spec]) =>
    [name, {shape:Object.keys(spec.shapes)[0], palette:Object.keys(spec.palettes)[0]}]));
  const selected = {engine:'Fluid', ...presets.Fluid};
  const choices = {
    engine:Object.keys(engines),
    get shape() { return Object.keys(engines[selected.engine].shapes); },
    get palette() { return Object.keys(engines[selected.engine].palettes); }
  };
  const swatchFor = name => engines[selected.engine].palettes[name];
  const drawer = home.querySelector('#lab .drawer'), wheel = drawer.querySelector('.wheel');
  const mirror = drawer.querySelector('#mirror'), save = drawer.querySelector('.save');
  let axis = 'engine', copies = [], roll = null, drag = null, thumbFrame = 0, thumbStart = 0;

  const tau = 2 * Math.PI;
  const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const littleEndian = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
  const packRgba = littleEndian
    ? (r, g, b, a) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0
    : (r, g, b, a) => ((r << 24) | (g << 16) | (b << 8) | a) >>> 0;

  function hexRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function paletteRgb01() {
    return swatchFor(selected.palette).map(h => {
      const [r, g, b] = hexRgb(h);
      return [r / 255, g / 255, b / 255];
    });
  }
  // A mirrored pair shares an axis through the canvas centre. The source remains in place.
  function reflect() {
    const pairs = +mirror.value;
    copies = [];
    const n = Math.max(1, pairs * 2);
    for (let i = 0; i < n; i++) {
      const a = i * tau / n, c = Math.cos(a), s = Math.sin(a);
      copies.push(i % 2 ? [c, s, s, -c] : [c, s, -s, c]);
    }
    drawer.style.setProperty('--amount', pairs * 12.5 + '%');
    mirror.classList.toggle('off', !pairs);
    mirrorLabel();
  }
  function mirrorLabel() {
    const de = home.dataset.lang === 'de';
    const text = +mirror.value ? 'X' + 2 * mirror.value : (de ? 'AUS' : 'OFF');
    mirror.setAttribute('aria-label', de ? 'Spiegelung' : 'Mirrors');
    mirror.setAttribute('aria-valuetext', text);
    drawer.querySelector('output').value = text;
  }
  mirror.addEventListener('input', () => {
    reflect();
    if (!manual && size) initSampleStroke();
    play();
  });

  // The points and paths are from CreatorAxisGlyph, in the app's local units.
  const glyphs = {
    shape:[[-10,6],[-6,-3],[-2,-6],[2,6],[6,3],[10,-6]],
    engine:[[0,-9],[6,-6],[9,0],[6,6],[0,9],[-6,6],[-9,0],[-6,-6]],
    palette:[[-6,4],[0,-6],[6,4]]
  };
  function updateAxes() {
    const swatch = swatchFor(selected.palette);
    const free = selected.palette === 'Classic' && engines[selected.engine].freeShapes.includes(selected.shape);
    const title = home.querySelector('#lab .view__title');
    title.dataset.access = free ? 'free' : 'full';
    title.querySelector('[lang="en"]').textContent = free ? 'Web demo · Free brush in app' : 'Web demo · Full-version brush';
    title.querySelector('[lang="de"]').textContent = free ? 'Web-Demo · Kostenloser Pinsel' : 'Web-Demo · Vollversions-Pinsel';
    drawer.style.setProperty('--accent', selected.palette === 'Lagoon' ? '#ffe68c' : swatch[2]);
    for (const button of axes) {
      const key = button.dataset.axis, points = glyphs[key];
      const name = key[0].toUpperCase() + key.slice(1);
      button.title = name;
      button.dataset.choice = selected[key];
      button.setAttribute('aria-label', name + ' · ' + selected[key]);
      button.setAttribute('aria-pressed', String(axis === key));
      const path = 'M' + points.join(' ') + (key === 'shape' ? '' : 'Z');
      button.innerHTML = '<svg aria-hidden="true" viewBox="-16 -16 32 32" fill="currentColor">' +
        '<path opacity=".72" fill="none" stroke="currentColor" stroke-linejoin="round" d="' + path + '"/>' +
        points.map(([x, y], i) => '<circle cx="' + x + '" cy="' + y + '" ' +
          (key === 'palette' ? 'fill="' + swatch[i] + '" r="3.7"' : 'r="1.38"') + '/>').join('') +
        (key === 'engine' ? '<circle r="4" fill="none" stroke="currentColor"/><circle r="1.55"/>' : '') + '</svg>';
    }
    wheel.setAttribute('aria-label', axis[0].toUpperCase() + axis.slice(1));
    drawer.querySelector('.choice').textContent = selected[axis];
  }

  // CreatorWheelArt plays the selected engine at 15 Hz. Neighbours, swipes
  // and reduced motion use frame 20. The last five ticks dissolve into frame 0.
  let engineSheet, shapeSheet;
  function sheet(name) {
    const key = 'assets/preview/lab/lab_' + name + '.webp';
    const img = new Image();
    img.onload = img.onerror = refreshTiles;
    img.src = window.localAsset ? window.localAsset(key) : key;
    return img;
  }
  function tile(button, tick = 20) {
    const canvas = button.firstChild, c = canvas.getContext('2d'), name = button.dataset.part;
    c.clearRect(0, 0, 112, 112);
    if (axis === 'palette') {
      swatchFor(name).forEach((colour, i) => {
        c.fillStyle = colour; c.beginPath(); c.arc(24 + 32 * i, 65 - 18 * (i % 2), 19, 0, tau); c.fill();
      });
      return;
    }
    const engine = engines[axis === 'engine' ? name : selected.engine];
    const cut = axis === 'shape' ? engine.shapes[name] : null;
    const img = cut === null ? engineSheet : shapeSheet;
    if (!img.naturalWidth) {
      if (img.complete) {
        c.font = '24px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#d1ebfa';
        c.fillText(name, 56, 64, 108);
      }
      return;
    }
    if (cut !== null) {
      c.drawImage(img, cut * 112, 0, 112, 112, 0, 0, 112, 112);
      return;
    }
    const blend = Math.max(0, tick - 25) / 5;
    c.globalAlpha = 1 - blend;
    c.drawImage(img, Math.min(23, tick) * 64, engine.row * 64, 64, 64, 0, 0, 112, 112);
    if (blend) {
      c.globalAlpha = blend;
      c.globalCompositeOperation = 'lighter';
      c.drawImage(img, 0, engine.row * 64, 64, 64, 0, 0, 112, 112);
      c.globalCompositeOperation = 'source-over';
    }
    c.globalAlpha = 1;
  }
  function refreshTiles() {
    if (active) for (const b of wheel.children) tile(b);
  }
  function placeTiles(offset) {
    const step = Math.min(82, wheel.clientWidth * .19);
    for (let i = 0; i < wheel.children.length; i++) {
      const d = i - offset, el = wheel.children[i];
      const weight = Math.max(0, 1 - Math.abs(d));
      el.style.transform = 'translateX(' + (d * step) + 'px)';
      el.style.opacity = String(.58 + .42 * weight);
      el.firstChild.style.transform = 'scale(' + (.69 + .31 * weight) + ')';
    }
    wheelPosition = offset;
  }
  function runWheel(now) {
    thumbFrame = 0;
    if (!active || document.hidden || drag) return;
    if (roll) {
      const t = clamp((now - roll.start) / roll.ms, 0, 1);
      const u = t * t * (3 - 2 * t) + roll.slope * t * (1 - t) * (1 - t);
      placeTiles(roll.from + (roll.to - roll.from) * u);
      if (t === 1) roll = null;
    } else if (!motion.matches && axis === 'engine') {
      const tick = (20 + Math.floor((now - thumbStart) * .015)) % 30;
      if (tick !== lastTick) {
        tile(wheel.children[choices[axis].indexOf(selected[axis])], tick);
        lastTick = tick;
      }
    } else return;
    thumbFrame = requestAnimationFrame(runWheel);
  }
  let wheelPosition = 0, lastTick = -1;
  function center(index, immediate = false, speed = 0) {
    cancelAnimationFrame(thumbFrame);
    const n = clamp(index, 0, choices[axis].length - 1);
    const changed = selected[axis] !== choices[axis][n];
    selected[axis] = choices[axis][n];
    if (changed && axis === 'engine') {
      Object.assign(selected, presets[selected.engine]);
      sim.reset();
      sim = simulations[selected.engine];
      if (!manual && size) initSampleStroke();
    } else if (axis !== 'engine') {
      presets[selected.engine][axis] = selected[axis];
    }
    updateAxes();
    Array.from(wheel.children).forEach((b, i) => {
      b.tabIndex = i === n ? 0 : -1;
      b.setAttribute('aria-pressed', String(i === n));
    });
    const distance = n - wheelPosition, ms = 170 + 40 * Math.abs(distance);
    thumbStart = performance.now(); lastTick = -1;
    if (immediate || motion.matches || Math.abs(distance) < .001) {
      roll = null; placeTiles(n);
    } else {
      roll = {from:wheelPosition, to:n, start:thumbStart, ms, slope:clamp(speed * ms / distance, 0, 3)};
    }
    refreshTiles();
    runWheel(thumbStart);
    if (changed) {
      if (contacts.size) {
        // A second finger can switch brushes while the first is drawing.
        sim.reset();
        for (const tip of contacts.values()) sim.down(tip.pointer, tip.x, tip.y);
        schedule();
      } else play();
    }
  }
  function openAxis(key) {
    axis = key;
    drag = null;
    wheel.replaceChildren(...choices[axis].map((part, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.title = b.dataset.part = part;
      b.setAttribute('aria-label', part);
      b.innerHTML = '<canvas width="112" height="112" aria-hidden="true"></canvas>';
      b.addEventListener('click', e => { if (!e.detail) center(i); });
      return b;
    }));
    center(choices[axis].indexOf(selected[axis]), true);
  }
  axes.forEach(b => b.addEventListener('click', () => openAxis(b.dataset.axis)));
  wheel.addEventListener('keydown', e => {
    const i = choices[axis].indexOf(selected[axis]);
    const dest = {ArrowRight:i + 1, ArrowLeft:i - 1, Home:0, End:wheel.children.length - 1}[e.key];
    if (dest == null) return;
    e.preventDefault(); center(dest); wheel.querySelector('[tabindex="0"]').focus({preventScroll:true});
  });
  wheel.addEventListener('pointerdown', e => {
    if (drag || e.button !== 0) return;
    cancelAnimationFrame(thumbFrame);
    wheel.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId, x:e.clientX, from:wheelPosition, last:e.clientX, time:e.timeStamp, speed:0,
            step:Math.min(82, wheel.clientWidth * .19), item:e.target.closest('button')};
  });
  wheel.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    const x = drag.from + (drag.x - e.clientX) / drag.step;
    placeTiles(clamp(x, -.2, wheel.children.length - .8));
    const dt = e.timeStamp - drag.time;
    if (dt > 0) drag.speed = .42 * drag.speed + .58 * (drag.last - e.clientX) / (dt * drag.step);
    drag.last = e.clientX; drag.time = e.timeStamp;
  });
  function settle(e) {
    if (drag?.id !== e.pointerId) return;
    const d = drag; drag = null;
    const speed = e.timeStamp - d.time > 80 ? 0 : d.speed;
    if (e.type !== 'pointerup') center(choices[axis].indexOf(selected[axis]));
    else if (Math.abs(e.clientX - d.x) < 6 && d.item) center(choices[axis].indexOf(d.item.dataset.part));
    else center(Math.round(wheelPosition + clamp(speed * 90, -1.3, 1.3)), false, speed);
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) wheel.addEventListener(type, settle);

  // Album & zoom for the eight Lagoon Braid app captures in #my-sun.
  let current = 0, requested = 0, active = false;
  function translate() {
    const de = home.dataset.lang === 'de';
    mirrorLabel();
    save.title = de ? 'Vorschau deiner Sonne' : 'Preview your sun';
    save.setAttribute('aria-label', save.title);
    home.querySelectorAll('.feature-close').forEach(a => a.setAttribute('aria-label', de ? 'Schließen' : 'Close'));
    replay.setAttribute('aria-label', de ? 'Strich wiederholen' : 'Replay stroke');
    paper.setAttribute('aria-label', de ? 'Zeichenfläche für die Webvorschau' : 'Brush preview canvas');
    previous.setAttribute('aria-label', de ? 'Voriges Bild' : 'Previous image');
    next.setAttribute('aria-label', de ? 'Nächstes Bild' : 'Next image');
    zoom.querySelector('button').setAttribute('aria-label', de ? 'Schließen' : 'Close');
    shots.forEach((s, i) => {
      s.alt = s.dataset[de ? 'de' : 'en'];
      tabs[i].setAttribute('aria-label', (i + 1) + ' · ' + s.alt);
    });
    const caption = shots[current].alt;
    captures.setAttribute('aria-label', (de ? 'Vergrößern' : 'Enlarge') + ' · ' + caption);
    large.alt = caption;
    marker.setAttribute('aria-label', (de ? 'Mit deinem Pinsel weiterzeichnen' : 'Draw with your brush again') + ', ' + selected.engine + ', ' + selected.shape + ', ' + selected.palette);
    const tip = de ? 'Deine Kreation kreist hier. Tipp auf den Ring, um ins Lab zurückzukehren.' :
      'Your creation orbits here. Tap the ring to return to the Lab.';
    album.querySelector('figcaption').textContent = marker.hidden ? caption : tip;
  }
  function loadShot(i) {
    const shot = shots[i];
    if (!shot.hasAttribute('src')) shot.src = shot.dataset.image;
    return shot;
  }
  async function photo(index) {
    const i = (index + shots.length) % shots.length;
    requested = i;
    const shot = loadShot(i);
    try { await shot.decode(); } catch { /* show the translated alt text */ }
    if (requested !== i || home.dataset.at !== 'my-sun') return;
    current = i;
    shots.forEach((s, n) => {
      s.hidden = n !== i;
      tabs[n].setAttribute('aria-pressed', String(n === i));
    });
    if (zoom.open) large.src = shot.src;
    marker.hidden = !shot.hasAttribute('data-orbit') || !stroke.length;
    if (!marker.hidden) landBrush();
    translate();
    if (i + 1 < shots.length) loadShot(i + 1);
  }
  previous.addEventListener('click', () => photo(requested - 1));
  next.addEventListener('click', () => photo(requested + 1));
  captures.addEventListener('click', () => {
    if (shots[current].hidden) return;
    large.src = shots[current].src;
    zoom.showModal();
  });
  zoom.addEventListener('click', () => zoom.close());
  home.addEventListener('keydown', e => {
    if (home.dataset.at !== 'my-sun') return;
    if (zoom.open && e.key === 'Escape') e.stopPropagation();
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      photo(requested + (e.key === 'ArrowRight' ? 1 : -1));
    }
  });
  let touch;
  album.addEventListener('touchstart', e => {
    touch = e.touches.length === 1 ? e.touches[0] : null;
  }, {passive: true});
  album.addEventListener('touchmove', e => {
    if (!touch || !e.cancelable) return;
    const dx = e.touches[0].clientX - touch.clientX;
    const dy = e.touches[0].clientY - touch.clientY;
    if (Math.abs(dx) > 1.5 * Math.abs(dy)) e.preventDefault();
  }, {passive: false});
  album.addEventListener('touchend', e => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.clientX;
    const dy = e.changedTouches[0].clientY - touch.clientY;
    touch = null;
    if (Math.abs(dx) > Math.max(36, 1.5 * Math.abs(dy))) {
      if (e.cancelable) e.preventDefault();
      photo(requested + (dx < 0 ? 1 : -1));
    }
  });

  // Ring on the fixed Lagoon Braid photograph. It returns to the web stroke.
  const petal = new Path2D('M-24 0 C-7 -12 12 -16 25 0 C12 16 -7 12 -24 0Z');
  const vein = new Path2D('M-19 0 Q4 1.5 19 -1 M2 -6 Q12 -9 20 -1');
  function landBrush() {
    marker.style.left = 677 / 1116 * 100 + '%';
    marker.style.top = 1302 / 2484 * 100 + '%';
    const c = marker.querySelector('canvas').getContext('2d');
    const pal = swatchFor(selected.palette);
    c.clearRect(0, 0, 320, 320);
    c.globalCompositeOperation = 'source-over';
    c.lineCap = c.lineJoin = 'round';
    for (let i = 0; i < 64; i++) {
      const angle = tau * i / 64;
      const r = 112 + 10 * Math.sin(i * 2.4);
      const s = 9.5 + 9 * Math.cos(i * 1.7) ** 2;
      const col = pal[i % 3], acc = pal[(i + 2) % 3];
      c.save();
      c.translate(160 + r * Math.cos(angle), 160 + r * Math.sin(angle));
      c.rotate(angle + 1.57);
      c.scale(s / 30, s / 30);
      c.fillStyle = c.strokeStyle = col;
      c.globalAlpha = .84 * .11;
      c.lineWidth = 8.5;
      c.stroke(petal);
      c.globalAlpha = .84 * .78;
      c.fill(petal);
      c.lineWidth = 2;
      c.globalAlpha = .84 * .92;
      c.stroke(petal);
      c.strokeStyle = acc;
      c.lineWidth = 1.7;
      c.globalAlpha = .84 * .52;
      c.stroke(vein);
      c.restore();
    }
    c.globalAlpha = 1;
  }

  let width = 0, height = 0, size = 0, centreY = .5, raf = 0, lastFrameTime = 0;
  let manual = false, playing = false;
  let gesture = [], stroke = [], gestureStart = 0;
  const contacts = new Map();
  let nextPointer = 1;
  reflect();
  translate();

  // Flowing curved path matching Lagoon Braid in X8 (complete 8-fold symmetric crown)
  // and a graceful flowing ribbon curl in Solo.
  const demoPeriod = () => selected.engine === 'Fire' ? 1.85 : 2.45;
  function sampleNormPos(u, solo) {
    const a = u * tau;
    if (solo) {
      const r = .265 + .115 * Math.cos(5 * a);
      const theta = 2 * a - .4;
      return [
        .5 + size * r * Math.cos(theta) / Math.max(1, width),
        .5 + size * r * Math.sin(theta) / Math.max(1, height),
      ];
    }
    // Sweep cleanly across one full 45° X8 fundamental wedge [π/8 .. 3π/8] with two
    // balanced outer crests so all 8 mirror reflections interweave into a complete crown.
    const r = .245 + .098 * Math.cos(2 * a) + .018 * Math.sin(a);
    const theta = Math.PI * .25 + .385 * Math.sin(a) + .042 * Math.sin(2 * a);
    return [
      .5 + size * r * Math.cos(theta) / Math.max(1, width),
      .5 + size * r * Math.sin(theta) / Math.max(1, height),
    ];
  }
  function initSampleStroke() {
    // Place only the idle example between the title and the tools. Keep the
    // entire viewport as the simulation surface so flow can pass behind either.
    const top = drawer.parentElement.getBoundingClientRect().top;
    const bottom = drawer.getBoundingClientRect().top;
    centreY = (top + bottom) / (2 * height);
    size = Math.max(1, Math.min(width, bottom - top) * .94);
    const solo = copies.length === 1;
    const n = solo ? 180 : 120;
    stroke = [];
    gesture = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const [x, y] = sampleNormPos(u, solo);
      const t = u * demoPeriod() * 1000;
      gesture.push({type: i === 0 ? 'down' : i === n ? 'up' : 'move', x, y, t, pointer: 0});
      stroke.push({x, y, t, pointer: 0, colour: i % 3});
    }
  }
  function recordStrokePoint(x, y, t, pointer) {
    const last = stroke[stroke.length - 1];
    if (last && last.pointer === pointer && Math.hypot((x - last.x) * width, (y - last.y) * height) < 3.5 && (t - last.t) < 28) {
      return;
    }
    stroke.push({x, y, t, pointer, colour: stroke.length % 3});
    if (stroke.length > 720) {
      // Preserve spatial coverage evenly across the gesture rather than dropping the start.
      const nextStroke = [];
      for (let i = 0; i < stroke.length; i += 2) nextStroke.push(stroke[i]);
      if (nextStroke[nextStroke.length - 1] !== stroke[stroke.length - 1]) {
        nextStroke.push(stroke[stroke.length - 1]);
      }
      stroke = nextStroke;
    }
  }

  // ============================================================================
  // FLUID — 2D Incompressible Velocity + Vorticity Confinement +
  // Two-Channel Pigment Advection + Meniscus Surface-Normal Shading
  // ============================================================================
  const fluid = (() => {
    let gpu, surfaceW, surfaceH;
    let vw = 0, vh = 0, dw = 0, dh = 0;
    let vx, vy, vx0, vy0, curl, absCurl, div, pres;
    let p0, p1, conc, p0t, p1t, conct, p0b, p1b, concb;
    let dyeCanvas = null, dyeCtx = null, dyeImg = null, dyeU32 = null;
    let hasDye = false, idleS = 0, simClock = 0, physAcc = 0;
    let bx0 = 0, by0 = 0, bx1 = 0, by1 = 0;
    const guides = new Map();
    const MAX_IDLE_S = 2.15;
    const FIXED_DT = 1 / 60;

    function ensureGrids() {
      if (!width || !height) return false;
      const short = Math.min(width, height);
      const long = Math.max(width, height);
      const vShort = 68;
      const vLong = Math.min(160, Math.round(vShort * long / short));
      const dShort = short >= 460 ? 256 : 232;
      const dLong = Math.min(544, Math.round(dShort * long / short));
      const nvw = width <= height ? vShort : vLong;
      const nvh = width <= height ? vLong : vShort;
      const ndw = width <= height ? dShort : dLong;
      const ndh = width <= height ? dLong : dShort;
      if (gpu === undefined) gpu = window.createLabInk?.() || null;
      if (gpu && gpu.isLost()) {
        gpu = null;
        surfaceW = 0;
      }
      if (surfaceW === paper.width && surfaceH === paper.height &&
          nvw === vw && nvh === vh && ndw === dw && ndh === dh) return true;
      surfaceW = paper.width; surfaceH = paper.height;
      vw = nvw; vh = nvh; dw = ndw; dh = ndh;
      const vn = vw * vh, dn = dw * dh;
      vx = new Float32Array(vn); vy = new Float32Array(vn);
      vx0 = new Float32Array(vn); vy0 = new Float32Array(vn);
      curl = new Float32Array(vn); absCurl = new Float32Array(vn);
      div = new Float32Array(vn); pres = new Float32Array(vn);
      if (gpu && gpu.resize(surfaceW,surfaceH,vw,vh)) {
        reset();
        return true;
      }
      gpu = null;
      p0 = new Float32Array(dn); p1 = new Float32Array(dn); conc = new Float32Array(dn);
      p0t = new Float32Array(dn); p1t = new Float32Array(dn); conct = new Float32Array(dn);
      p0b = new Float32Array(dn); p1b = new Float32Array(dn); concb = new Float32Array(dn);
      dyeCanvas = document.createElement('canvas');
      dyeCanvas.width = dw; dyeCanvas.height = dh;
      dyeCtx = dyeCanvas.getContext('2d');
      dyeImg = dyeCtx.createImageData(dw, dh);
      dyeU32 = new Uint32Array(dyeImg.data.buffer);
      reset();
      return true;
    }

    function reset() {
      if (vx) {
        vx.fill(0); vy.fill(0); vx0.fill(0); vy0.fill(0);
        pres.fill(0);
        if (gpu) gpu.reset();
        else {
          p0.fill(0); p1.fill(0); conc.fill(0);
          dyeU32.fill(0);
        }
      }
      guides.clear();
      hasDye = false;
      idleS = MAX_IDLE_S;
      simClock = 0;
      physAcc = 0;
      bx0 = dw; by0 = dh; bx1 = 0; by1 = 0;
    }

    function expandBox(gx, gy, r) {
      const pad = Math.ceil(r) + 3;
      const x0 = Math.max(1, Math.floor(gx) - pad);
      const y0 = Math.max(1, Math.floor(gy) - pad);
      const x1 = Math.min(dw - 2, Math.ceil(gx) + pad);
      const y1 = Math.min(dh - 2, Math.ceil(gy) + pad);
      if (x0 < bx0) bx0 = x0;
      if (y0 < by0) by0 = y0;
      if (x1 > bx1) bx1 = x1;
      if (y1 > by1) by1 = y1;
    }

    function splatDye(cx, cy, radiusCss, amt, inkX, inkY) {
      if (gpu) {
        gpu.add(.5+cx/width,centreY+cy/height,radiusCss/width,radiusCss/height,amt,inkX,inkY);
        hasDye = true;
        idleS = 0;
        return;
      }
      const gx = (cx + width * .5) * dw / width;
      const gy = (cy + height * centreY) * dh / height;
      const gr = Math.max(1.35, radiusCss * dw / width);
      const r2 = gr * gr;
      const minX = Math.max(1, Math.floor(gx - gr));
      const maxX = Math.min(dw - 2, Math.ceil(gx + gr));
      const minY = Math.max(1, Math.floor(gy - gr));
      const maxY = Math.min(dh - 2, Math.ceil(gy + gr));
      if (minX > maxX || minY > maxY) return;
      expandBox(gx, gy, gr);
      const ix = clamp(inkX, 0, 1), iy = clamp(inkY, 0, 1);
      for (let y = minY; y <= maxY; y++) {
        const dy = y - gy, dy2 = dy * dy;
        const row = y * dw;
        for (let x = minX; x <= maxX; x++) {
          const dx = x - gx;
          const d2 = dx * dx + dy2;
          if (d2 >= r2) continue;
          const k = 1 - d2 / r2;
          const w = k * k * amt;
          const idx = row + x;
          const cur = conc[idx];
          // Smooth saturation keeps deep sculptural marbling even under heavy X16 strokes.
          const eff = w * (1.2 - .45 * Math.min(1, cur));
          const nextC = Math.min(1.38, cur + eff);
          const blend = eff / Math.max(.0001, cur + eff);
          const curIx = cur > .0001 ? p0[idx] / cur : ix;
          const curIy = cur > .0001 ? p1[idx] / cur : iy;
          conc[idx] = nextC;
          p0[idx] = (curIx + (ix - curIx) * blend) * nextC;
          p1[idx] = (curIy + (iy - curIy) * blend) * nextC;
        }
      }
      hasDye = true;
      idleS = 0;
    }

    function splatVel(cx, cy, radiusCss, fx, fy, blend = .38) {
      const gx = (cx + width * .5) * vw / width;
      const gy = (cy + height * centreY) * vh / height;
      const gr = Math.max(1.5, radiusCss * vw / width);
      const r2 = gr * gr;
      const minX = Math.max(1, Math.floor(gx - gr));
      const maxX = Math.min(vw - 2, Math.ceil(gx + gr));
      const minY = Math.max(1, Math.floor(gy - gr));
      const maxY = Math.min(vh - 2, Math.ceil(gy + gr));
      const scaleV = vw / Math.max(1, width);
      const tvx = clamp(fx * scaleV, -38, 38);
      const tvy = clamp(fy * scaleV, -38, 38);
      const mixCap = clamp(blend, .04, .75);
      for (let y = minY; y <= maxY; y++) {
        const dy = y - gy, dy2 = dy * dy;
        const row = y * vw;
        for (let x = minX; x <= maxX; x++) {
          const dx = x - gx;
          const d2 = dx * dx + dy2;
          if (d2 >= r2) continue;
          const k = 1 - d2 / r2;
          const w = k * k * mixCap;
          const idx = row + x;
          vx[idx] = clamp(vx[idx] + (tvx - vx[idx]) * w, -48, 48);
          vy[idx] = clamp(vy[idx] + (tvy - vy[idx]) * w, -48, 48);
        }
      }
    }

    function splatSwirl(cx, cy, radiusCss, spin) {
      const gx = (cx + width * .5) * vw / width;
      const gy = (cy + height * centreY) * vh / height;
      const gr = Math.max(2.1, radiusCss * vw / width);
      const r2 = gr * gr;
      const minX = Math.max(1, Math.floor(gx - gr));
      const maxX = Math.min(vw - 2, Math.ceil(gx + gr));
      const minY = Math.max(1, Math.floor(gy - gr));
      const maxY = Math.min(vh - 2, Math.ceil(gy + gr));
      for (let y = minY; y <= maxY; y++) {
        const dy = y - gy;
        const row = y * vw;
        for (let x = minX; x <= maxX; x++) {
          const dx = x - gx;
          const d2 = dx * dx + dy * dy;
          if (d2 >= r2 || d2 < .01) continue;
          const k = 1 - d2 / r2;
          const w = k * k * spin / Math.sqrt(d2);
          const idx = row + x;
          vx[idx] = clamp(vx[idx] - dy * w, -48, 48);
          vy[idx] = clamp(vy[idx] + dx * w, -48, 48);
        }
      }
    }

    function depositBurst(xCss, yCss, g) {
      const baseR = size * .0175;
      const spin = 3.2 * (g.seed % 2 ? 1 : -1);
      for (let m = 0; m < copies.length; m++) {
        const [a, b, c, d] = copies[m];
        const mx = a * xCss + c * yCss;
        const my = b * xCss + d * yCss;
        const det = a * d - b * c;
        const off = size * .0095;
        const ox = a * off, oy = b * off;
        // Organic concentric/curled bloom instead of an explosive kick on tap
        splatDye(mx, my, baseR * 1.12, .44, .48, .72);
        splatDye(mx - ox, my - oy, baseR * .88, .46, .12, .45);
        splatDye(mx + ox * .75, my + oy * .75, baseR * .82, .46, .88, .55);
        splatSwirl(mx, my, baseR * 2.2, spin * (det < 0 ? -1 : 1));
        splatVel(mx - ox, my - oy, baseR * 1.6, -oy * 3.0, ox * 3.0, .28);
        splatVel(mx + ox, my + oy, baseR * 1.6, oy * 3.0, -ox * 3.0, .28);
      }
    }

    function depositHoldBloom(xCss, yCss, g) {
      const baseR = size * .0145;
      const ang = simClock * 1.9 + g.seed * 4;
      const ox = Math.cos(ang) * size * .0065;
      const oy = Math.sin(ang) * size * .0065;
      const pig = .5 + .45 * Math.sin(g.seed * 1.9 + simClock * 1.3);
      const spin = 1.6 * (g.seed % 2 ? 1 : -1);
      for (let m = 0; m < copies.length; m++) {
        const [a, b, c, d] = copies[m];
        const mx = a * xCss + c * yCss;
        const my = b * xCss + d * yCss;
        const mox = a * ox + c * oy;
        const moy = b * ox + d * oy;
        const det = a * d - b * c;
        splatDye(mx - mox, my - moy, baseR, .19, .18 * pig, .52 * pig);
        splatDye(mx + mox, my + moy, baseR * .94, .19, .82 + .18 * pig, .52 * pig);
        splatSwirl(mx, my, baseR * 2.2, spin * (det < 0 ? -1 : 1));
        splatVel(mx - mox, my - moy, baseR * 1.5, -moy * 1.4, mox * 1.4, .18);
        splatVel(mx + mox, my + moy, baseR * 1.5, moy * 1.4, -mox * 1.4, .18);
      }
    }

    function depositSegment(ax, ay, bx, by, g, dtS) {
      const dx = bx - ax, dy = by - ay;
      const len = Math.hypot(dx, dy);
      if (len < .5) return;
      const shape = selected.shape;
      const period = size * .215;
      const startPhase = g.phase;
      const startNx = g.nx, startNy = g.ny;
      // Smooth normal follow like CreatorFluidStrands.kt (no erratic flipping on reversals).
      let tnx = -dy / len, tny = dx / len;
      if (!g.hasDir) {
        g.nx = tnx; g.ny = tny; g.hasDir = true;
      } else {
        if (tnx * g.nx + tny * g.ny < 0) { tnx = -tnx; tny = -tny; }
        const follow = 1 - Math.exp(-len / Math.max(4, size * .016));
        const nx = g.nx + follow * (tnx - g.nx);
        const ny = g.ny + follow * (tny - g.ny);
        const inv = 1 / Math.hypot(nx, ny);
        g.nx = nx * inv; g.ny = ny * inv;
      }
      g.phase = (g.phase + len) % period;
      const endNx = g.nx, endNy = g.ny;

      // Smooth velocity across pointer-event jitter so 60 Hz, 144 Hz and 1000 Hz mice match.
      const effDt = Math.max(.010, dtS);
      const rawSpeed = Math.min(size * 1.15, len / effDt);
      const rawVx = (dx / len) * rawSpeed, rawVy = (dy / len) * rawSpeed;
      const sm = 1 - Math.exp(-effDt / .042);
      g.svx += (rawVx - g.svx) * sm;
      g.svy += (rawVy - g.svy) * sm;
      const ribbon = shape === 'Ribbon';
      const transfer = ribbon ? .42 : .26;
      const vxBase = g.svx * transfer;
      const vyBase = g.svy * transfer;

      // Arc-length stamp accumulator: identical pigment & momentum per cm at any polling rate.
      const ribbonRadius = size * (31 / 1116);
      const pitch = Math.max(2.5, size * (ribbon ? .012 : .0065));
      const pigBase = .5 + .46 * Math.sin(g.seed * 1.9 + simClock * 1.5);
      const swirlSpacing = size * .030;
      let distAt = pitch - g.stampCarry;
      let stamped = 0;

      while (distAt <= len && stamped < 160) {
        const u = distAt / len;
        const px = ax + dx * u, py = ay + dy * u;
        const curPhase = (startPhase + distAt) * tau / period;
        const nx = startNx + (endNx - startNx) * u;
        const ny = startNy + (endNy - startNy) * u;
        g.swirlCarry += pitch;
        const doSwirl = g.swirlCarry >= swirlSpacing;
        if (doSwirl) g.swirlCarry -= swirlSpacing;

        for (let m = 0; m < copies.length; m++) {
          const [a, b, c, d] = copies[m];
          const mx = a * px + c * py, my = b * px + d * py;
          const mnx = a * nx + c * ny, mny = b * nx + d * ny;
          const mvx = a * vxBase + c * vyBase, mvy = b * vxBase + d * vyBase;
          const det = a * d - b * c;

          const sep = ribbon ? ribbonRadius * .74 : size * .025 * Math.sin(curPhase);
          const depth = ribbon ? 0 : Math.cos(curPhase);
          const curlKick = depth * size * .14;
          for (let bank = 0; bank < 2; bank++) {
            const side = bank === 0 ? -1 : 1;
            const front = depth * side;
            const sx = mx + mnx * sep * side;
            const sy = my + mny * sep * side;
            const r = ribbon ? ribbonRadius : size * (.0096 + .0028 * front);
            const amt = ribbon ? .24 : (.22 + .06 * Math.max(0, front));
            const ix = ribbon ? .26 * pigBase + .74 * bank
                              : (bank === 0 ? .18 * pigBase : .82 + .18 * pigBase);
            const iy = (ribbon ? .56 : .54) * pigBase;
            splatDye(sx, sy, r, amt, ix, iy);
            splatVel(sx, sy, r * (ribbon ? 1.35 : 2.1), mvx + mnx * curlKick * side, mvy + mny * curlKick * side, ribbon ? .32 : .24);
          }
          if (doSwirl) {
            splatSwirl(mx, my, size * .028, 2.2 * Math.sin(curPhase * 1.5) * (det < 0 ? -1 : 1));
          }
        }
        distAt += pitch;
        stamped++;
      }
      g.stampCarry = stamped ? Math.max(0, len - (distAt - pitch)) : g.stampCarry + len;
    }

    function down(id, nx, ny) {
      if (!ensureGrids()) return;
      const x = (nx - .5) * width, y = (ny - .5) * height;
      const g = {x, y, nx: 0, ny: 1, hasDir: false, phase: 0, seed: id * 1.618, holdT: 0, swirlCarry: 0, stampCarry: 0, svx: 0, svy: 0};
      guides.set(id, g);
      depositBurst(x, y, g);
    }
    function move(id, nx, ny, dtS) {
      if (!ensureGrids()) return;
      const g = guides.get(id);
      if (!g) { down(id, nx, ny); return; }
      const x = (nx - .5) * width, y = (ny - .5) * height;
      if (Math.hypot(x - g.x, y - g.y) < .6) return;
      depositSegment(g.x, g.y, x, y, g, dtS);
      g.x = x; g.y = y; g.holdT = 0;
    }
    function up(id) {
      guides.delete(id);
    }

    function step(dtS, liveCount, demoRunning, elapsed = dtS) {
      if (!ensureGrids()) return;
      simClock += dtS;
      // Resting contact gentle breathing bloom so holding still stays alive without jetting.
      for (const g of guides.values()) {
        g.holdT += dtS;
        if (g.holdT >= .12) {
          depositHoldBloom(g.x, g.y, g);
          g.holdT -= .095;
        }
      }
      if (!hasDye) return;

      if (liveCount === 0 && !demoRunning) {
        idleS += elapsed;
        if (idleS >= MAX_IDLE_S) {
          reset();
          return;
        }
      }

      // Run fluid advection & pressure at a fixed 60 Hz cadence (like Android CreatorFluidRenderer)
      // so 120/144/240 Hz displays never over-diffuse dye or alter flow speed.
      physAcc = Math.min(physAcc + dtS, FIXED_DT * 2.5);
      if (physAcc < FIXED_DT - .0002) {
        if (gpu) gpu.flush();
        return;
      }
      while (physAcc >= FIXED_DT - .0002) {
        physAcc = Math.max(0, physAcc - FIXED_DT);
        stepFluidTick(FIXED_DT, liveCount, demoRunning);
        if (!hasDye) return;
      }
    }

    function stepFluidTick(dtS, liveCount, demoRunning) {
      // 1. Curl & Vorticity Confinement (creates real organic curling hooks & eddies)
      for (let y = 1; y < vh - 1; y++) {
        const row = y * vw;
        for (let x = 1; x < vw - 1; x++) {
          const i = row + x;
          const w = .5 * ((vy[i + 1] - vy[i - 1]) - (vx[i + vw] - vx[i - vw]));
          curl[i] = w;
          absCurl[i] = Math.abs(w);
        }
      }
      const vortEps = (demoRunning ? 10.5 : 11.5) * dtS;
      for (let y = 2; y < vh - 2; y++) {
        const row = y * vw;
        for (let x = 2; x < vw - 2; x++) {
          const i = row + x;
          const gx = absCurl[i + 1] - absCurl[i - 1];
          const gy = absCurl[i + vw] - absCurl[i - vw];
          const len = Math.hypot(gx, gy) + 1e-5;
          const w = curl[i] * vortEps / len;
          vx[i] = clamp(vx[i] + gy * w, -48, 48);
          vy[i] = clamp(vy[i] - gx * w, -48, 48);
        }
      }

      // 2. Semi-Lagrangian Velocity Advection + Viscous Drag
      const drag = Math.exp(-.95 * dtS);
      const maxX = vw - 1.001, maxY = vh - 1.001;
      for (let y = 1; y < vh - 1; y++) {
        const row = y * vw;
        for (let x = 1; x < vw - 1; x++) {
          const i = row + x;
          const sx = clamp(x - vx[i] * dtS, 1, maxX);
          const sy = clamp(y - vy[i] * dtS, 1, maxY);
          const ix = sx | 0, iy = sy | 0;
          const fx = sx - ix, fy = sy - iy;
          const j = iy * vw + ix;
          const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy);
          const w01 = (1 - fx) * fy, w11 = fx * fy;
          vx0[i] = (vx[j] * w00 + vx[j + 1] * w10 + vx[j + vw] * w01 + vx[j + vw + 1] * w11) * drag;
          vy0[i] = (vy[j] * w00 + vy[j + 1] * w10 + vy[j + vw] * w01 + vy[j + vw + 1] * w11) * drag;
        }
      }
      // Swap velocity references into vx/vy
      for (let i = 0; i < vx.length; i++) { vx[i] = vx0[i]; vy[i] = vy0[i]; }

      // 3. Incompressible Pressure Projection (10 Gauss-Seidel iterations)
      for (let y = 1; y < vh - 1; y++) {
        const row = y * vw;
        for (let x = 1; x < vw - 1; x++) {
          const i = row + x;
          div[i] = -.5 * ((vx[i + 1] - vx[i - 1]) + (vy[i + vw] - vy[i - vw]));
          pres[i] *= .65;
        }
      }
      for (let it = 0; it < 10; it++) {
        for (let y = 1; y < vh - 1; y++) {
          const row = y * vw;
          for (let x = 1; x < vw - 1; x++) {
            const i = row + x;
            pres[i] = .25 * (div[i] + pres[i - 1] + pres[i + 1] + pres[i - vw] + pres[i + vw]);
          }
        }
      }
      for (let y = 1; y < vh - 1; y++) {
        const row = y * vw;
        for (let x = 1; x < vw - 1; x++) {
          const i = row + x;
          vx[i] -= .5 * (pres[i + 1] - pres[i - 1]);
          vy[i] -= .5 * (pres[i + vw] - pres[i - vw]);
        }
      }
      // Zero border velocity
      for (let x = 0; x < vw; x++) {
        vx[x] = vy[x] = vx[(vh - 1) * vw + x] = vy[(vh - 1) * vw + x] = 0;
      }
      for (let y = 0; y < vh; y++) {
        vx[y * vw] = vy[y * vw] = vx[y * vw + vw - 1] = vy[y * vw + vw - 1] = 0;
      }

      // 4. Dye Decay & Active Bounding-Box MacCormack Advection
      const fadeRate = demoRunning ? 1.06
        : liveCount > 0 ? .76
        : idleS < .95 ? .92 : .92 + 3.4 * ((idleS - .95) / (MAX_IDLE_S - .95)) ** 2;
      const tailCut = (!demoRunning && liveCount === 0 && idleS > MAX_IDLE_S - .36)
        ? clamp((MAX_IDLE_S - idleS) / .36, 0, 1) : 1;
      const dyeDecay = Math.exp(-fadeRate * dtS) * (tailCut < 1 ? .82 + .18 * tailCut : 1);

      if (gpu) {
        gpu.step(vx,vy,dtS,dyeDecay);
        return;
      }
      const x0 = Math.max(1, bx0 - 5), y0 = Math.max(1, by0 - 5);
      const x1 = Math.min(dw - 2, bx1 + 5), y1 = Math.min(dh - 2, by1 + 5);
      const vScaleX = (vw - 1) / (dw - 1), vScaleY = (vh - 1) / (dh - 1);
      const stepX = dtS * (dw / vw), stepY = dtS * (dh / vh);
      const dMaxX = dw - 1.001, dMaxY = dh - 1.001;

      // Clear temporary advection buffers cleanly across the active halo to avoid stale edge blocks.
      const cx0 = Math.max(0, x0 - 2), cy0 = Math.max(0, y0 - 2);
      const cx1 = Math.min(dw - 1, x1 + 2), cy1 = Math.min(dh - 1, y1 + 2);
      for (let y = cy0; y <= cy1; y++) {
        const start = y * dw + cx0, end = y * dw + cx1 + 1;
        conct.fill(0, start, end);
        p0t.fill(0, start, end);
        p1t.fill(0, start, end);
      }

      // Forward semi-Lagrangian pass on active region
      for (let y = y0; y <= y1; y++) {
        const vyPos = y * vScaleY, viy = vyPos | 0, vfy = vyPos - viy;
        const vRow0 = viy * vw, vRow1 = Math.min(vh - 1, viy + 1) * vw;
        const row = y * dw;
        for (let x = x0; x <= x1; x++) {
          const vxPos = x * vScaleX, vix = vxPos | 0, vfx = vxPos - vix;
          const vix1 = Math.min(vw - 1, vix + 1);
          const u00 = (1 - vfx) * (1 - vfy), u10 = vfx * (1 - vfy);
          const u01 = (1 - vfx) * vfy, u11 = vfx * vfy;
          const ux = vx[vRow0 + vix] * u00 + vx[vRow0 + vix1] * u10 + vx[vRow1 + vix] * u01 + vx[vRow1 + vix1] * u11;
          const uy = vy[vRow0 + vix] * u00 + vy[vRow0 + vix1] * u10 + vy[vRow1 + vix] * u01 + vy[vRow1 + vix1] * u11;
          const sx = clamp(x - ux * stepX, 1, dMaxX);
          const sy = clamp(y - uy * stepY, 1, dMaxY);
          const ix = sx | 0, iy = sy | 0;
          const fx = sx - ix, fy = sy - iy;
          const j = iy * dw + ix;
          const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy);
          const w01 = (1 - fx) * fy, w11 = fx * fy;
          const i = row + x;
          conct[i] = conc[j] * w00 + conc[j + 1] * w10 + conc[j + dw] * w01 + conc[j + dw + 1] * w11;
          p0t[i] = p0[j] * w00 + p0[j + 1] * w10 + p0[j + dw] * w01 + p0[j + dw + 1] * w11;
          p1t[i] = p1[j] * w00 + p1[j + 1] * w10 + p1[j + dw] * w01 + p1[j + dw + 1] * w11;
        }
      }

      // Backward MacCormack correction pass (preserves razor-sharp braided filaments!)
      const bMaxX = Math.max(x0, x1 - .001), bMaxY = Math.max(y0, y1 - .001);
      let nbx0 = dw, nby0 = dh, nbx1 = 0, nby1 = 0, anyLive = false;
      for (let y = y0; y <= y1; y++) {
        const vyPos = y * vScaleY, viy = vyPos | 0, vfy = vyPos - viy;
        const vRow0 = viy * vw, vRow1 = Math.min(vh - 1, viy + 1) * vw;
        const row = y * dw;
        for (let x = x0; x <= x1; x++) {
          const i = row + x;
          const ct = conct[i];
          if (ct < .003) {
            concb[i] = p0b[i] = p1b[i] = 0;
            continue;
          }
          const vxPos = x * vScaleX, vix = vxPos | 0, vfx = vxPos - vix;
          const vix1 = Math.min(vw - 1, vix + 1);
          const u00 = (1 - vfx) * (1 - vfy), u10 = vfx * (1 - vfy);
          const u01 = (1 - vfx) * vfy, u11 = vfx * vfy;
          const ux = vx[vRow0 + vix] * u00 + vx[vRow0 + vix1] * u10 + vx[vRow1 + vix] * u01 + vx[vRow1 + vix1] * u11;
          const uy = vy[vRow0 + vix] * u00 + vy[vRow0 + vix1] * u10 + vy[vRow1 + vix] * u01 + vy[vRow1 + vix1] * u11;
          // Backward lookup clamped inside the freshly computed [x0..x1, y0..y1] region
          const fxPos = clamp(x + ux * stepX, x0, bMaxX);
          const fyPos = clamp(y + uy * stepY, y0, bMaxY);
          const fix = fxPos | 0, fiy = fyPos | 0;
          const ffx = fxPos - fix, ffy = fyPos - fiy;
          const fj = fiy * dw + fix;
          const fw00 = (1 - ffx) * (1 - ffy), fw10 = ffx * (1 - ffy);
          const fw01 = (1 - ffx) * ffy, fw11 = ffx * ffy;
          const revC = conct[fj] * fw00 + conct[fj + 1] * fw10 + conct[fj + dw] * fw01 + conct[fj + dw + 1] * fw11;
          const rev0 = p0t[fj] * fw00 + p0t[fj + 1] * fw10 + p0t[fj + dw] * fw01 + p0t[fj + dw + 1] * fw11;
          const rev1 = p1t[fj] * fw00 + p1t[fj + 1] * fw10 + p1t[fj + dw] * fw01 + p1t[fj + dw + 1] * fw11;
          // Clamp corrected value to source 2x2 neighbourhood (unconditionally stable)
          const sx = clamp(x - ux * stepX, 1, dMaxX);
          const sy = clamp(y - uy * stepY, 1, dMaxY);
          const j = (sy | 0) * dw + (sx | 0);
          const c00 = conc[j], c10 = conc[j + 1], c01 = conc[j + dw], c11 = conc[j + dw + 1];
          const loC = Math.min(c00, c10, c01, c11), hiC = Math.max(c00, c10, c01, c11);
          let nc = clamp(ct + .40 * (conc[i] - revC), loC, hiC) * dyeDecay;
          if (nc < .0065 || tailCut <= .02) {
            concb[i] = p0b[i] = p1b[i] = 0;
            continue;
          }
          const lo0 = Math.min(p0[j], p0[j + 1], p0[j + dw], p0[j + dw + 1]);
          const hi0 = Math.max(p0[j], p0[j + 1], p0[j + dw], p0[j + dw + 1]);
          const lo1 = Math.min(p1[j], p1[j + 1], p1[j + dw], p1[j + dw + 1]);
          const hi1 = Math.max(p1[j], p1[j + 1], p1[j + dw], p1[j + dw + 1]);
          concb[i] = nc;
          p0b[i] = clamp(clamp(p0t[i] + .40 * (p0[i] - rev0), lo0, hi0) * dyeDecay, 0, nc);
          p1b[i] = clamp(clamp(p1t[i] + .40 * (p1[i] - rev1), lo1, hi1) * dyeDecay, 0, nc);
          anyLive = true;
          if (x < nbx0) nbx0 = x;
          if (y < nby0) nby0 = y;
          if (x > nbx1) nbx1 = x;
          if (y > nby1) nby1 = y;
        }
      }
      // Copy back into conc/p0/p1 on active region & zero borders outside
      for (let y = y0; y <= y1; y++) {
        const row = y * dw;
        for (let x = x0; x <= x1; x++) {
          const i = row + x;
          conc[i] = concb[i]; p0[i] = p0b[i]; p1[i] = p1b[i];
          concb[i] = p0b[i] = p1b[i] = 0;
        }
      }
      if (!anyLive) {
        hasDye = false;
        bx0 = dw; by0 = dh; bx1 = 0; by1 = 0;
      } else {
        bx0 = nbx0; by0 = nby0; bx1 = nbx1; by1 = nby1;
      }
    }

    function render(targetCtx) {
      if (!hasDye) return;
      const tailFade = (!replayer && contacts.size === 0 && manual && idleS > MAX_IDLE_S - .36)
        ? clamp((MAX_IDLE_S - idleS) / .36, 0, 1) : 1;

      const colours = paletteRgb01();
      if (gpu) {
        gpu.render(targetCtx,colours,tailFade);
        return;
      }
      const [[c0r, c0g, c0b], [c1r, c1g, c1b], [c2r, c2g, c2b]] = colours;
      dyeU32.fill(0);
      const x0 = Math.max(1, bx0 - 1), y0 = Math.max(1, by0 - 1);
      const x1 = Math.min(dw - 2, bx1 + 1), y1 = Math.min(dh - 2, by1 + 1);

      for (let y = y0; y <= y1; y++) {
        const row = y * dw;
        for (let x = x0; x <= x1; x++) {
          const i = row + x;
          const a = conc[i];
          if (a < .007) continue;
          const invA = 1 / a;
          const inkX = clamp(p0[i] * invA, 0, 1);
          const inkY = clamp(p1[i] * invA, 0, 1);
          // Meniscus surface slope & 3D directional lighting (ported from CreatorFluidShaders.kt)
          const sx = conc[i + 1] - conc[i - 1];
          const sy = conc[i + dw] - conc[i - dw];
          const nx5 = sx * 5.2, ny5 = sy * 5.2;
          const invLen = 1 / Math.hypot(nx5, ny5, .62);
          const nx = nx5 * invLen, ny = ny5 * invLen, nz = .62 * invLen;
          const flash = Math.max(0, -.43 * nx + .57 * ny + .70 * nz);
          const lip = Math.min(1, Math.hypot(sx, sy) * 2.65);

          // 3-stop smooth pigment mixing front (pure hue transitions, zero muddy grey)
          const at = clamp(inkX + .21 * (inkY - .3), 0, 1);
          const t01 = smoothstep(.06, .48, at);
          const t12 = smoothstep(.48, .94, at);
          let dr = c0r + (c1r - c0r) * t01;
          let dg = c0g + (c1g - c0g) * t01;
          let db = c0b + (c1b - c0b) * t01;
          dr += (c2r - dr) * t12;
          dg += (c2g - dg) * t12;
          db += (c2b - db) * t12;

          const light = .52 + .47 * flash + .17 * lip;
          const alpha = smoothstep(.007, .16, a) * (.36 + .64 * Math.sqrt(Math.min(1, a))) * tailFade;
          // Classic liquid ink
          const f2 = flash * flash, f4 = f2 * f2, spec = .36 * f4 * f2 * flash;
          const r = dr * light + spec, g = dg * light + spec, b = db * light + spec;

          const outA = Math.round(clamp(alpha, 0, 1) * 255);
          if (!outA) continue;
          dyeU32[i] = packRgba(
            Math.round(clamp(r, 0, .97) * 255),
            Math.round(clamp(g, 0, .97) * 255),
            Math.round(clamp(b, 0, .97) * 255),
            outA
          );
        }
      }
      dyeCtx.putImageData(dyeImg, 0, 0);
      targetCtx.resetTransform();
      targetCtx.globalCompositeOperation = 'source-over';
      targetCtx.globalAlpha = 1;
      targetCtx.imageSmoothingEnabled = true;
      targetCtx.drawImage(dyeCanvas, 0, 0, paper.width, paper.height);
    }

    return {
      reset, down, move, up, step, render,
      isEmpty: () => !hasDye,
    };
  })();

  // Canvas 2D versions of CreatorParticles and CreatorFire. Both advance one
  // unmirrored stream in Android's 1116-unit space. Reflect only at draw time.
  const tileSize = 56;
  function particleArt(palette, sparks) {
    const sheet = document.createElement('canvas');
    sheet.width = 3 * tileSize;
    sheet.height = tileSize;
    const c = sheet.getContext('2d');
    for (let i = 0; i < 3; i++) {
      const col = palette[i];
      c.setTransform(1, 0, 0, 1, (i + .5) * tileSize, tileSize / 2);
      if (sparks) c.scale(1.05, .32);
      const light = c.createRadialGradient(-2, -2, 0, 0, 0, 26);
      light.addColorStop(0, '#fffde9');
      light.addColorStop(.11, col);
      light.addColorStop(.25, col + 'ec');
      light.addColorStop(.36, col + '3d');
      light.addColorStop(1, col + '00');
      c.fillStyle = light;
      c.fillRect(-28, -28, 56, 56);
      if (sparks) {
        c.fillStyle = col;
        c.fill(new Path2D('M-25 0 L6 -9 L22 0 L6 9Z'));
        c.fillStyle = '#fff9db';
        c.fill(new Path2D('M-13 0 L9 -4 L18 0 L9 4Z'));
      }
    }
    return sheet;
  }

  // Bake a few views of the app's FireMaterial density function rather than
  // evaluating it for every pixel of every mirrored puff. The strand bends,
  // lifts and cools with the gas. No full-screen overlay or additive clipping.
  const heatSteps = 24;
  function fireArt(palette, flame) {
    const sheet = document.createElement('canvas');
    const side = tileSize;
    sheet.width = side * heatSteps;
    sheet.height = side * 4;
    const c = sheet.getContext('2d'), pixels = c.createImageData(sheet.width, sheet.height);
    const [low, mid, high] = palette.map(hexRgb);
    const mix = (a,b,f) => a + (b-a)*f;
    const fract = x => x - Math.floor(x);
    function hash(x, y) {
      const a = fract(x*.1031), b = fract(y*.1030), z = fract(x*.0973);
      const v = a*(b+33.33) + b*(z+33.33) + z*(a+33.33);
      return fract((a+b+2*v)*(z+v));
    }
    function noise(x, y) {
      const i = Math.floor(x), j = Math.floor(y);
      const u = smoothstep(0,1,x-i), v = smoothstep(0,1,y-j);
      return mix(mix(hash(i,j), hash(i+1,j), u), mix(hash(i,j+1), hash(i+1,j+1), u), v);
    }
    for (let row = 0; row < 4; row++) {
      const seed = row * 3.17;
      for (let y = 0; y < side; y++) {
        const v = (y+.5)/side - .5;
        const tip = clamp((1.83 - v*5.3) * .25, 0, 1);
        const gy = flame ? (v*5.3-1.83) * (v*5.3 < 1.83 ? .15 : .76) + .09 : v;
        for (let x = 0; x < side; x++) {
          const u = (x+.5)/side - .5;
          const gx = flame ? (u*2.7 - Math.sin(6.4*tip+seed)*.34*tip)/(2.24-1.76*tip) : u;
          const n = noise(3.4*gx+seed, 3.4*gy+row);
          const edge = 1 - smoothstep(.77, 1, Math.max(Math.abs(u), Math.abs(v))*2);
          const falloff = Math.max(0, 1 - Math.hypot(gx,gy)*(2.30-.86*n));
          const density = Math.min(1, falloff*falloff*(.70+.56*n))*edge;
          if (density < .005) continue;
          for (let i = 0; i < heatSteps; i++) {
            const heat = i / (heatSteps-1);
            const intensity = Math.min(1, heat*.51 + density*.68);
            const hot = smoothstep(.62,1,intensity);
            const pos = 4*((y+row*side)*sheet.width+i*side+x);
            for (let k=0; k<3; k++) {
              const body = mix(low[k],mid[k],smoothstep(.2,.72,intensity));
              pixels.data[pos+k] = mix(body, high[k], hot)*(.49+.51*heat);
            }
            pixels.data[pos+3] = 255 * Math.min(.95, 1.15*density);
          }
        }
      }
    }
    c.putImageData(pixels, 0, 0);
    return sheet;
  }

  function emitter(fire) {
    const live = [], fingers = new Map(), art = new Map();
    const randomSeed = fire ? 0x46495245 : 0x581b7;
    let seed = randomSeed;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    function reset() {
      live.length = 0;
      fingers.clear();
      seed = randomSeed;
    }
    function birth(x, y, burst, inheritVx = 0, inheritVy = 0) {
      const angle = random()*tau;
      const speed = fire ? (burst ? 16+34*random() : 8+20*random())
                         : (burst ? 28+68*random() : 12+38*random());
      const flame = fire && selected.shape === 'Flame';
      const jitter = fire ? 4.5 : 1.5;
      const bx = x + (random()-.5)*2*jitter;
      const by = y + (random()-.5)*2*jitter;
      let vx = Math.cos(angle)*speed + inheritVx*.18;
      let vy = Math.sin(angle)*speed + inheritVy*.18;
      if (fire) {
        vx = (Math.cos(angle)*speed*.25 + (random()-.5)*24) * (flame ? .35 : 1) + inheritVx*.20;
        vy = -(16+28*random()) * (flame ? 1.18 : 1) + inheritVy*.16;
      }
      live.push({x:bx,y:by,vx,vy,age:0,angle,
        life: fire ? .46+.52*random() : .82+1.05*random(),
        radius: fire ? (14+18*random())*(flame ? .86 : 1) : 7.5+8*random(),
        variant: Math.floor(random()*(fire ? 4 : 3))});
    }
    const density = () => 1 / Math.sqrt(Math.sqrt(copies.length)*Math.max(1,fingers.size));
    function down(id, nx, ny) {
      const x = (nx-.5)*width*1116/size, y = (ny-.5)*height*1116/size;
      fingers.set(id, {x,y,carry:0,svx:0,svy:0,moveEnergy:0});
      const n = Math.max(3, Math.floor((fire ? 6 : 8)*density()));
      for (let i=0; i<n; i++) birth(x,y,true);
    }
    function move(id, nx, ny, dtS = 1/60) {
      const p = fingers.get(id);
      if (!p) return;
      const x = (nx-.5)*width*1116/size, y = (ny-.5)*height*1116/size;
      const dx = x-p.x, dy = y-p.y;
      const dist = Math.hypot(dx,dy);
      if (dist < .5) return;
      const effDt = Math.max(.010, dtS);
      const sm = 1 - Math.exp(-effDt / .045);
      p.svx += (clamp(dx/effDt, -900, 900) - p.svx) * sm;
      p.svy += (clamp(dy/effDt, -900, 900) - p.svy) * sm;
      const rate = dist*density()/(fire ? 14 : 16);
      for (let t=1-p.carry; t<=rate; t++) birth(p.x+dx*t/rate, p.y+dy*t/rate, false, p.svx, p.svy);
      p.carry = (p.carry+rate)%1;
      p.moveEnergy = Math.min(1, p.moveEnergy + rate * .45);
      p.x = x; p.y = y;
    }
    function step(dt, liveCount, demoRunning, elapsed = dt) {
      const holdRate = fire ? 20 : 15;
      const energyDecay = Math.exp(-8 * dt);
      const velDecay = Math.exp(-10 * dt);
      for (const p of fingers.values()) {
        p.moveEnergy *= energyDecay;
        p.svx *= velDecay;
        p.svy *= velDecay;
        // Continuous base stream blends smoothly with distance spawning (zero stutter on slow drags).
        const timeShare = 1 - .72 * p.moveEnergy;
        p.carry += dt*holdRate*density()*timeShare;
        while (p.carry >= 1) { p.carry--; birth(p.x,p.y,false,p.svx,p.svy); }
      }
      const lift = fire ? 36 : 22;
      const sway = fire ? 16 : 14;
      const damp = Math.exp((fire ? -.95 : -1.25)*dt);
      let kept = 0;
      for (const p of live) {
        p.age += elapsed;
        if (p.age >= p.life) continue;
        p.vy = (p.vy - lift*dt)*damp;
        p.vx = (p.vx + Math.sin(p.angle + p.y*.018)*sway*dt)*damp;
        p.x += p.vx*dt; p.y += p.vy*dt;
        p.radius *= 1+(fire ? .12 : .08)*dt;
        live[kept++] = p;
      }
      live.length = kept;
    }
    function render(c) {
      if (!live.length) return;
      const key = selected.palette + '/' + selected.shape;
      if (!art.has(key)) {
        const pal = swatchFor(selected.palette);
        art.set(key, fire ? fireArt(pal, selected.shape === 'Flame') : particleArt(pal, selected.shape === 'Sparks'));
      }
      const sheet = art.get(key);
      const sx = paper.width/width*size/1116, sy = paper.height/height*size/1116;
      const flame = fire && selected.shape === 'Flame', sparks = selected.shape === 'Sparks';
      c.globalCompositeOperation = 'lighter';
      for (const p of live) {
        const heat = 1-p.age/p.life, alpha = Math.pow(heat,.75);
        const angle = fire ? .14*Math.sin(p.angle+p.age*5) : sparks ? Math.atan2(p.vy,p.vx) : 0;
        const cs = Math.cos(angle), sn = Math.sin(angle);
        const radius = p.radius * (fire ? 1 : 2.45*(.3+.7*alpha));
        const stretch = flame ? 1-smoothstep(.16,.75,1-heat) : 0;
        const rx = radius*(1+.28*stretch), ry = radius*(1+1.15*stretch);
        const px = fire ? Math.round((heatSteps-1)*heat) : p.variant;
        const py = fire ? p.variant : 0;
        c.globalAlpha = alpha * (fire ? .78 : .90);
        for (const [a,b,d,e] of copies) {
          c.setTransform(sx*(a*cs+d*sn), sy*(b*cs+e*sn), sx*(d*cs-a*sn), sy*(e*cs-b*sn),
                         paper.width*.5+sx*(a*p.x+d*p.y), paper.height*centreY+sy*(b*p.x+e*p.y));
          c.drawImage(sheet, px*tileSize, py*tileSize, tileSize, tileSize,
                      -rx, -ry*(1+.32*stretch), rx*2, ry*2);
        }
      }
      c.globalCompositeOperation = 'source-over';
    }
    return {reset,down,move,up:id => fingers.delete(id),step,render,isEmpty:() => !live.length};
  }

  const simulations = { Particles:emitter(false), Fluid:fluid, Fire:emitter(true) };
  let sim = simulations[selected.engine];

  // ============================================================================
  // REPLAY & AUTO-DEMO ORCHESTRATION
  // ============================================================================
  let replayer = null; // { idx, clockMs, activeIds: Set }
  let demoState = null; // { clockS, down: bool }

  function stepDemo(dtS) {
    if (!demoState) return;
    const solo = copies.length === 1;
    const prevS = demoState.clockS;
    demoState.clockS += dtS;
    if (!demoState.down) {
      const [x, y] = sampleNormPos((demoState.clockS / demoPeriod()) % 1, solo);
      sim.down(0, x, y);
      demoState.down = true;
      return;
    }
    // Sub-step the arc if the frame time jumped.
    const sub = Math.max(1, Math.ceil(dtS / .018));
    for (let k = 1; k <= sub; k++) {
      const u = ((prevS + dtS * (k / sub)) / demoPeriod()) % 1;
      const [x, y] = sampleNormPos(u, solo);
      sim.move(0, x, y, dtS / sub);
    }
  }

  function stepReplayer(dtS) {
    if (!replayer) return false;
    replayer.clockMs += dtS * 1000;
    while (replayer.idx < gesture.length && gesture[replayer.idx].t <= replayer.clockMs) {
      const ev = gesture[replayer.idx++];
      if (ev.type === 'down') {
        replayer.activeIds.add(ev.pointer);
        sim.down(ev.pointer, ev.x, ev.y);
      } else if (ev.type === 'move') {
        const prevT = replayer.idx > 1 ? gesture[replayer.idx - 2].t : ev.t - 16;
        sim.move(ev.pointer, ev.x, ev.y, Math.max(.008, (ev.t - prevT) * .001));
      } else if (ev.type === 'up') {
        replayer.activeIds.delete(ev.pointer);
        sim.up(ev.pointer);
      }
    }
    if (replayer.idx >= gesture.length) {
      for (const id of replayer.activeIds) sim.up(id);
      replayer = null;
      return false;
    }
    return true;
  }

  function renderDeterministicStill() {
    if (!size) return;
    sim.reset();
    const dt = 1 / 60;
    if (!manual) {
      // Deterministic showcase frame of the automatic rosette
      demoState = { clockS: 0, down: false };
      const steps = 46;
      for (let i = 0; i < steps; i++) {
        stepDemo(dt);
        sim.step(dt, 1, true);
      }
      demoState = null;
    } else if (gesture.length) {
      // Replay user's exact recorded gesture deterministically
      replayer = { idx: 0, clockMs: 0, activeIds: new Set() };
      const totalMs = gesture[gesture.length - 1].t;
      const maxSteps = Math.min(180, Math.ceil((totalMs + 220) / (dt * 1000)));
      for (let i = 0; i < maxSteps; i++) {
        const busy = stepReplayer(dt);
        sim.step(dt, busy ? 1 : 0, false);
      }
      replayer = null;
    }
    ctx.resetTransform();
    ctx.clearRect(0, 0, paper.width, paper.height);
    ctx.lineJoin = ctx.lineCap = 'round';
    sim.render(ctx);
    ctx.resetTransform();
    ctx.globalAlpha = 1;
  }

  function schedule() {
    if (!raf && active && !document.hidden && !flight) raf = requestAnimationFrame(paint);
  }

  function paint(now) {
    raf = 0;
    if (!active || !size || document.hidden || flight) return;
    if (motion.matches) {
      renderDeterministicStill();
      return;
    }
    // Physics stays bounded after a slow frame. Replay and fading follow real time.
    const elapsed = lastFrameTime ? Math.max(0, (now - lastFrameTime) * .001) : 1 / 60;
    const dtS = clamp(elapsed, .001, .034);
    lastFrameTime = now;

    let liveInputs = contacts.size;
    let demoRunning = false;
    if (!manual && playing) {
      stepDemo(dtS);
      demoRunning = true;
      liveInputs = 1;
    } else if (replayer) {
      const busy = stepReplayer(elapsed);
      if (busy) liveInputs = Math.max(liveInputs, 1);
    }

    sim.step(dtS, liveInputs, demoRunning, demoRunning ? dtS : elapsed);

    ctx.resetTransform();
    ctx.clearRect(0, 0, paper.width, paper.height);
    ctx.lineJoin = ctx.lineCap = 'round';
    sim.render(ctx);
    ctx.resetTransform();
    ctx.globalAlpha = 1;

    if (demoRunning || contacts.size > 0 || replayer || !sim.isEmpty()) {
      schedule();
    } else {
      playing = false;
      lastFrameTime = 0;
    }
  }

  function play() {
    if (!active || !size || contacts.size || flight) return;
    if (!manual && !stroke.length) initSampleStroke();
    if (!stroke.length) return;
    sim.reset();
    replayer = null;
    demoState = null;
    lastFrameTime = 0;
    if (motion.matches) {
      playing = false;
      renderDeterministicStill();
      return;
    }
    playing = true;
    if (!manual) {
      demoState = { clockS: 0, down: false };
      // Pre-warm the full 8-fold Lagoon Braid rosette smoothly so opening Lab feels complete from frame 1
      const preSteps = 46;
      for (let i = 0; i < preSteps; i++) {
        stepDemo(1 / 60);
        sim.step(1 / 60, 1, true);
      }
    } else if (gesture.length) {
      replayer = { idx: 0, clockMs: -1, activeIds: new Set() };
    }
    schedule();
  }

  function resize() {
    if (!active) return;
    width = paper.clientWidth; height = paper.clientHeight;
    size = Math.min(width, height);
    if (!size) return;
    const ratio = Math.min(devicePixelRatio || 1, 3, Math.sqrt(3200000 / (width * height)));
    paper.width = Math.round(width * ratio); paper.height = Math.round(height * ratio);
    if (wheel.children.length) placeTiles(wheelPosition);
    if (!manual) initSampleStroke();
    if (!contacts.size && !flight) play();
    else schedule();
  }

  function normPos(e, rect) {
    return [
      clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1),
      clamp((e.clientY - rect.top) / Math.max(1, rect.height), 0, 1),
    ];
  }

  paper.addEventListener('pointerdown', e => {
    if (!active || e.button !== 0 || !size || flight) return;
    paper.setPointerCapture(e.pointerId);
    const now = performance.now();
    if (!contacts.size) {
      if (playing || motion.matches || !manual) {
        sim.reset();
        replayer = null;
        demoState = null;
      }
      manual = true; playing = false;
      centreY = .5;
      size = Math.min(width, height);
      gesture = []; stroke = []; gestureStart = now;
    }
    const [nx, ny] = normPos(e, paper.getBoundingClientRect());
    const pointer = nextPointer++;
    contacts.set(e.pointerId, { pointer, x: nx, y: ny, time: now });
    replay.disabled = true;
    const t = now - gestureStart;
    gesture.push({ type: 'down', x: nx, y: ny, t, pointer });
    recordStrokePoint(nx, ny, t, pointer);
    sim.down(pointer, nx, ny);
    lastFrameTime = now;
    schedule();
  });

  function move(e) {
    const tip = contacts.get(e.pointerId);
    if (!tip || flight) return;
    const rect = paper.getBoundingClientRect();
    const now = performance.now();
    const samples = e.getCoalescedEvents?.();
    const list = samples && samples.length ? samples : [e];
    for (let i = 0; i < list.length; i++) {
      const pt = list[i];
      const [nx, ny] = normPos(pt, rect);
      const stepPx = Math.hypot((nx - tip.x) * rect.width, (ny - tip.y) * rect.height);
      if (stepPx < (i + 1 < list.length ? 2.2 : .8)) continue;
      const ptTime = now - Math.max(0, e.timeStamp - pt.timeStamp);
      const dtS = Math.max(.010, (ptTime - tip.time) * .001);
      const t = Math.max(0, ptTime - gestureStart);
      gesture.push({ type: 'move', x: nx, y: ny, t, pointer: tip.pointer });
      recordStrokePoint(nx, ny, t, tip.pointer);
      sim.move(tip.pointer, nx, ny, dtS);
      tip.x = nx; tip.y = ny; tip.time = ptTime;
    }
    if (gesture.length > 2400) gesture.splice(1, 400);
    schedule();
  }

  function release(e) {
    if (e.type === 'pointerup') move(e);
    const tip = contacts.get(e.pointerId);
    if (!tip) return;
    contacts.delete(e.pointerId);
    const t = Math.max(0, performance.now() - gestureStart);
    gesture.push({ type: 'up', x: tip.x, y: tip.y, t, pointer: tip.pointer });
    sim.up(tip.pointer);
    replay.disabled = contacts.size > 0;
    if (!contacts.size && e.type === 'pointerup') paper.closest('#lab').classList.add('has-drawn');
    schedule();
  }

  paper.addEventListener('pointermove', move);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) paper.addEventListener(type, release);
  replay.addEventListener('click', play);
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(entries => {
      if (!manual || entries.some(e => e.target === paper)) resize();
    });
    observer.observe(paper);
    observer.observe(drawer.parentElement);
  } else window.addEventListener('resize', resize);

  // ============================================================================
  // LAB -> MY SUN EPHEMERAL PARTICLE-SPHERE TRANSITION (Skippable, Web-only)
  // Uses the user's real recorded Web stroke & palette (even if already faded).
  // No simulated save confirmation, no persistent storage, zero navigation hijack.
  // ============================================================================
  let flight = null;
  let bypassSave = false;

  function buildFlightParticles(rect, pal, orbR) {
    const src = stroke.length ? stroke : [];
    if (!src.length) return [];
    const copyCount = copies.length;
    const targetTotal = Math.min(240, Math.max(96, src.length * copyCount));
    const perCopy = Math.max(12, Math.floor(targetTotal / copyCount));
    const out = [];
    const cx = rect.left + rect.width * .5, cy = rect.top + rect.height * centreY;

    for (let m = 0; m < copyCount; m++) {
      const [a, b, c, d] = copies[m];
      for (let j = 0; j < perCopy; j++) {
        const idx = perCopy === 1 ? 0 : Math.min(src.length - 1, Math.floor(j * (src.length - 1) / (perCopy - 1)));
        const p = src[idx];
        const lx = (p.x - .5) * rect.width;
        const ly = (p.y - .5) * rect.height;
        const sx = cx + a * lx + c * ly;
        const sy = cy + b * lx + d * ly;
        out.push({
          sx, sy,
          col: pal[(p.colour + m) % 3],
          acc: pal[(p.colour + m + 2) % 3],
          ring: false,
          tx: 0, ty: 0, tz: 0,
          swirl: .68 + .42 * (perCopy > 1 ? j / (perCopy - 1) : 0),
          size: 1.7 + 1.5 * ((out.length * .618) % 1),
          trail: [],
        });
      }
    }

    // Distribute 76% onto a 3D Fibonacci particle sphere and 24% onto a delicate tilted Saturn ring.
    const total = out.length;
    const sphereN = Math.round(total * .76);
    const ringN = Math.max(1, total - sphereN);
    const tiltX = .42, tiltZ = -.28;
    const cTx = Math.cos(tiltX), sTx = Math.sin(tiltX);
    const cTz = Math.cos(tiltZ), sTz = Math.sin(tiltZ);

    for (let i = 0; i < total; i++) {
      const tp = out[i];
      let x3, y3, z3;
      if (i < sphereN) {
        const y = 1 - (2 * (i + .5)) / sphereN;
        const rad = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = i * 2.39996323;
        const shell = orbR * (.90 + .14 * ((i * .29) % 1));
        x3 = Math.cos(theta) * rad * shell;
        y3 = y * shell;
        z3 = Math.sin(theta) * rad * shell;
      } else {
        tp.ring = true;
        const k = i - sphereN;
        const theta = (k / ringN) * tau;
        const rr = orbR * (1.42 + .26 * ((k * .47) % 1));
        const rx = Math.cos(theta) * rr;
        const rz = Math.sin(theta) * rr;
        // Tilt ring in 3D space (echoing My Sun's ringed point-cloud planets)
        const y1 = -rz * sTx, z1 = rz * cTx;
        x3 = rx * cTz - y1 * sTz;
        y3 = rx * sTz + y1 * cTz;
        z3 = z1;
      }
      tp.tx = x3; tp.ty = y3; tp.tz = z3;
    }
    return out;
  }

  function restoreFlightDom() {
    paper.style.opacity = '';
    paper.style.transition = '';
    drawer.style.opacity = '';
    drawer.style.transition = '';
  }

  function cancelTransition() {
    if (!flight) return;
    const f = flight;
    flight = null;
    home.dispatchEvent(new CustomEvent('labpassage', { detail: false }));
    cancelAnimationFrame(f.raf);
    if (f.cleanupListeners) f.cleanupListeners();
    restoreFlightDom();
    if (f.canvas && f.canvas.parentNode) f.canvas.remove();
  }

  function dispatchRealSave(fromKeyboard) {
    bypassSave = true;
    try {
      save.dispatchEvent(new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        detail: fromKeyboard ? 0 : 1,
      }));
    } finally {
      bypassSave = false;
    }
  }

  function skipTransitionToMySun() {
    if (!flight || flight.phase !== 'gather') return;
    const fromKeyboard = flight.fromKeyboard;
    cancelTransition();
    if (active && home.dataset.at === 'lab') {
      dispatchRealSave(fromKeyboard);
    }
  }

  function startSaveTransition(fromKeyboard) {
    cancelTransition();
    if (!stroke.length && !manual && size) initSampleStroke();
    if (!stroke.length) {
      dispatchRealSave(fromKeyboard);
      return;
    }
    // Preload initial and My Sun orbit photos while the orb forms so arrival is instant.
    loadShot(0);
    loadShot(3);

    const rect = paper.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const overlay = document.createElement('canvas');
    overlay.setAttribute('aria-hidden', 'true');
    overlay.dataset.labFlight = 'true';
    overlay.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:40;pointer-events:none;';
    overlay.width = Math.round(vw * ratio);
    overlay.height = Math.round(vh * ratio);
    home.append(overlay);

    const octx = overlay.getContext('2d');
    const pal = swatchFor(selected.palette);
    const orbR = clamp(Math.min(vw, vh) * .082, 26, 46);
    const particles = buildFlightParticles(rect, pal, orbR);
    const cx = rect.left + rect.width * .5;
    const cy = rect.top + rect.height * centreY;
    const landscape = vw / Math.max(1, vh) >= 1.25;
    const mx = landscape ? vw * .65 : vw * .5;
    const my = landscape ? vh * .48 : vh * .44;

    // Pause background brush loop while the real stroke gathers into the orb.
    cancelAnimationFrame(raf);
    raf = 0;
    contacts.clear();
    paper.style.transition = 'opacity .18s ease-out';
    paper.style.opacity = '0';
    drawer.style.transition = 'opacity .30s ease-out';
    drawer.style.opacity = '.24';

    const GATHER_MS = 560;
    const GLIDE_MS = 390;
    const HANDOFF_MS = GATHER_MS + GLIDE_MS;
    const ARRIVE_MS = 340;

    // Sound controls never redirect a flight. Navigation can still abort it.
    function onPointerDown(e) {
      if (!flight || flight.phase !== 'gather') return;
      const target = e.target;
      if (target?.closest?.('#sound-toggle')) return;
      if (target && target.closest && target.closest('a[data-view]:not(.save), .feature-close, .menu-toggle, .brand, .menu a, #lang-en, #lang-de')) {
        cancelTransition();
        return; // Let navigation or language selection proceed immediately.
      }
      e.preventDefault();
      e.stopPropagation();
      skipTransitionToMySun();
    }
    function onKeyDown(e) {
      if (!flight || flight.phase !== 'gather') return;
      if (e.target?.closest?.('#sound-toggle') && e.key !== 'Escape') return;
      if (e.key === 'Escape') {
        cancelTransition();
        return; // Let site.js Escape return to Home immediately!
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        skipTransitionToMySun();
      }
    }
    home.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    const cleanupListeners = () => {
      home.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };

    const state = {
      phase: 'gather',
      start: performance.now(),
      arriveStart: 0,
      raf: 0,
      canvas: overlay,
      ctx: octx,
      particles,
      fromKeyboard,
      cx, cy, mx, my, orbR, pal,
      comet: [],
      cleanupListeners,
    };
    flight = state;
    home.dispatchEvent(new CustomEvent('labpassage', { detail: true }));

    function tick(now) {
      if (flight !== state) return;
      if (document.hidden) {
        cancelTransition();
        return;
      }
      octx.setTransform(ratio, 0, 0, ratio, 0, 0);
      octx.clearRect(0, 0, vw, vh);

      if (state.phase === 'gather' && now - state.start >= HANDOFF_MS) {
        state.cleanupListeners();
        state.cleanupListeners = null;
        if (!active || home.dataset.at !== 'lab') {
          cancelTransition();
          return;
        }
        // Keep the old paper dark while the Lab view fades. Only restore it
        // after leaving the screen, or when the user interrupts the flight.
        state.phase = 'handoff';
        dispatchRealSave(state.fromKeyboard);
        if (flight !== state) return;
        if (state.phase !== 'arrive') {
          cancelTransition();
          return;
        }
      }

      // Carry the same projected sphere through the handoff. No empty frame,
      // second particle layout or change of rotation as the first photo arrives.
      const arriving = state.phase === 'arrive';
      const tail = arriving ? Math.max(0, now - state.arriveStart) : 0;
      if (arriving && (tail >= ARRIVE_MS || home.dataset.at !== 'my-sun')) {
        cancelTransition();
        return;
      }
      const elapsed = arriving ? HANDOFF_MS + tail : now - state.start;
      const arrival = tail / ARRIVE_MS;
      if (arriving) overlay.style.opacity = String(1 - smoothstep(.10, 1, arrival));

      const gU = clamp(elapsed / GATHER_MS, 0, 1);
      const gatherEase = gU < .5 ? 4 * gU * gU * gU : 1 - Math.pow(-2 * gU + 2, 3) / 2;
      const fU = clamp((elapsed - GATHER_MS) / GLIDE_MS, 0, 1);
      const flightEase = fU * fU * (3 - 2 * fU);

      // Curved starlight arc from Lab canvas center to My Sun stage center
      const arcLift = Math.sin(flightEase * Math.PI) * Math.min(vw, vh) * .09;
      const arcSide = Math.sin(flightEase * Math.PI) * Math.min(vw, vh) * .06;
      const curX = cx + (mx - cx) * flightEase + arcSide;
      const curY = cy + (my - cy) * flightEase - arcLift;
      const orbScale = (1 - .14 * flightEase) * (1 + arrival * arrival * 1.15);
      const spin = elapsed * .0026 + flightEase * 1.4;
      const cSp = Math.cos(spin), sSp = Math.sin(spin);

      // Comet stardust trail during orb glide
      if (fU > 0 && !arriving) {
        state.comet.push({ x: curX, y: curY, t: now });
        if (state.comet.length > 22) state.comet.shift();
        for (let k = 0; k < state.comet.length; k++) {
          const ct = state.comet[k];
          const kNorm = (k + 1) / state.comet.length;
          const spread = (1 - kNorm) * orbR * .45;
          octx.fillStyle = pal[k % 3];
          octx.globalAlpha = kNorm * kNorm * .48;
          octx.beginPath();
          octx.arc(ct.x + Math.sin(k * 2.1) * spread, ct.y + Math.cos(k * 1.7) * spread, 1.5 + 2.6 * kNorm, 0, tau);
          octx.fill();
        }
      }

      // Subtle atmospheric halo behind the forming particle sphere (no harsh whiteout)
      if (gatherEase > .25) {
        const glowA = smoothstep(.25, 1, gatherEase) * .32;
        const grad = octx.createRadialGradient(curX, curY, orbR * .08, curX, curY, orbR * 1.85 * orbScale);
        grad.addColorStop(0, pal[1]);
        grad.addColorStop(.55, pal[0]);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        octx.globalAlpha = glowA;
        octx.fillStyle = grad;
        octx.beginPath();
        octx.arc(curX, curY, orbR * 1.85 * orbScale, 0, tau);
        octx.fill();
      }

      // Project & render real stroke particles: brief clear re-ignition of drawn shape -> coherent spiral gather into 3D orb
      const ignite = smoothstep(0, .14, gU);
      const pullU = clamp((gU - .14) / .86, 0, 1);
      const pullEase = pullU < .5 ? 4 * pullU * pullU * pullU : 1 - Math.pow(-2 * pullU + 2, 3) / 2;
      const swirlMag = Math.sin(pullU * Math.PI);
      const projected = [];
      for (let i = 0; i < particles.length; i++) {
        const tp = particles[i];
        const rx = tp.tx * cSp - tp.tz * sSp;
        const rz = tp.tx * sSp + tp.tz * cSp;
        const ry = tp.ty;
        const persp = 1 / (1 - rz / (orbR * 5.2));
        const destX = curX + rx * persp * orbScale;
        const destY = curY + ry * persp * orbScale;
        // Curved orbital spiral pull from the real stroke point into the orb
        const dx = tp.sx - destX, dy = tp.sy - destY;
        const twistAng = swirlMag * tp.swirl * 1.15;
        const cTw = Math.cos(twistAng), sTw = Math.sin(twistAng);
        const rem = 1 - pullEase;
        const px = destX + (dx * cTw - dy * sTw) * rem;
        const py = destY + (dx * sTw + dy * cTw) * rem;
        const depth01 = clamp(.5 + rz / (orbR * 2.2), 0, 1);
        projected.push({ tp, px, py, depth01, persp });
        tp.trail.push(px, py);
        if (tp.trail.length > 10) tp.trail.splice(0, 2);
      }
      projected.sort((a, b) => a.depth01 - b.depth01);

      octx.lineCap = 'round';
      for (let i = 0; i < projected.length; i++) {
        const { tp, px, py, depth01, persp } = projected[i];
        const alpha = ignite * (.38 + .62 * depth01);
        // Delicate gathering comet wisp from real stroke positions
        if (tp.trail.length >= 4 && gU < .94) {
          octx.strokeStyle = tp.col;
          octx.lineWidth = Math.max(1, tp.size * .65);
          octx.globalAlpha = alpha * (1 - gU * .7) * .45;
          octx.beginPath();
          octx.moveTo(tp.trail[0], tp.trail[1]);
          octx.lineTo(px, py);
          octx.stroke();
        }
        const rDot = tp.size * (.68 + .52 * depth01) * persp * orbScale;
        octx.fillStyle = tp.col;
        octx.globalAlpha = alpha * .92;
        octx.beginPath();
        octx.arc(px, py, rDot, 0, tau);
        octx.fill();
        if (depth01 > .62) {
          octx.fillStyle = tp.acc;
          octx.globalAlpha = alpha * .65;
          octx.beginPath();
          octx.arc(px, py, rDot * .48, 0, tau);
          octx.fill();
        }
      }
      state.raf = requestAnimationFrame(tick);
    }

    state.raf = requestAnimationFrame(tick);
  }

  save.addEventListener('click', e => {
    if (bypassSave || motion.matches || !active) return;
    if (flight) {
      e.preventDefault();
      e.stopPropagation();
      skipTransitionToMySun();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    startSaveTransition(e.detail === 0);
  });

  // Dismiss the brief arrival dissolve instantly if the user interacts on My Sun.
  album.addEventListener('pointerdown', () => {
    if (flight && flight.phase === 'arrive') cancelTransition();
  }, {passive: true});

  function stop() {
    cancelAnimationFrame(raf);
    cancelAnimationFrame(thumbFrame);
    drag = roll = null;
    replay.disabled = !manual;
    raf = 0;
    lastFrameTime = 0;
    replayer = null;
    demoState = null;
    contacts.clear();
    sim.reset();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelTransition();
      if (active) stop();
      return;
    }
    if (!active) return;
    openAxis(axis);
    if (!manual || motion.matches) play();
    else schedule();
  });

  if (motion.addEventListener) {
    motion.addEventListener('change', () => {
      if (motion.matches && flight) {
        if (flight.phase === 'gather') skipTransitionToMySun();
        else cancelTransition();
        return;
      }
      if (active) {
        openAxis(axis);
        play();
      }
    });
  }

  return {
    translate,
    enter(v) {
      const enteringMySunFromFlight = v === 'my-sun' && flight && flight.phase === 'handoff';
      if (enteringMySunFromFlight) {
        flight.phase = 'arrive';
        flight.arriveStart = performance.now();
      } else {
        cancelTransition();
      }
      active = v === 'lab';
      stop();
      if (zoom.open) zoom.close();
      if (v === 'my-sun') photo(0);
      if (active) {
        engineSheet ??= sheet('sampler');
        shapeSheet ??= sheet('shapes');
        openAxis(axis);
        requestAnimationFrame(resize);
      }
    },
  };
};
