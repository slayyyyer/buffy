import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';

import { defaultCharacterPrefs, defaultPrefs, normalizePrefs } from '../src/prefs.js';
import { ACCESSORY_SLOTS, piecesFor } from './helpers/pieces.js';

const require = createRequire(import.meta.url);
const catalog = require('../overlay/catalog.cjs');
const source = (name) => fs.readFileSync(new URL(`../overlay/${name}`, import.meta.url), 'utf8');
const { version } = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

/**
 * These tests boot the real overlay and settings documents in jsdom with the
 * same scripts the pages load. They are smoke tests: the point is that the
 * wiring survives a boot — no dead selectors, no handlers for buttons that no
 * longer exist, no pane that throws on a normal payload.
 */
function stubCanvas(window) {
  const gradient = { addColorStop() {} };
  const context = new Proxy(
    {},
    {
      get(_target, property) {
        if (property === 'createLinearGradient' || property === 'createRadialGradient') return () => gradient;
        if (property === 'measureText') return () => ({ width: 0 });
        if (property === 'canvas') return null;
        return () => {};
      },
      set() {
        return true;
      },
    },
  );
  window.HTMLCanvasElement.prototype.getContext = () => context;
}

function boot(documentName, prepare) {
  const dom = new JSDOM(source(documentName), {
    url: 'http://localhost/',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  });
  stubCanvas(dom.window);
  if (prepare) prepare(dom.window);
  return dom;
}

function run(window, ...scripts) {
  for (const script of scripts) window.eval(source(script));
}

/**
 * Poll for the document to reach a shape instead of sleeping for a guessed
 * duration: a cold jsdom boot on a loaded CI runner takes longer than this
 * machine does, and a fixed sleep would fail as if the wiring were broken.
 */
async function waitFor(check, what, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    if (check()) return;
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

function overlayApi(listen) {
  return {
    getSnapshot: async () => null,
    requestMode: async () => ({ mode: 'full', scale: 1 }),
    getComposer: async () => ({ draft: '', project: null }),
    hello: async () => ({}),
    copy: async () => {},
    handoff: async () => ({}),
    decidePermission: async () => ({ ok: false }),
    dismissSession: async () => ({ ok: true }),
    focusSession: async () => ({ ok: true }),
    snooze: async () => ({ ok: true }),
    closeComposer: async () => ({ ok: true }),
    openClaude: async () => {},
    openSettings: async () => {},
    setIgnoreMouse: () => {},
    menu: () => {},
    dragStart: () => {},
    dragMove: () => {},
    dragEnd: () => {},
    onState: listen('state'),
    onPrefs: listen('prefs'),
    onCatalog: listen('catalog'),
    onMode: listen('mode'),
    onToast: listen('toast'),
    onUpdate: listen('update'),
    onChime: listen('chime'),
    onCursor: listen('cursor'),
    onDraft: listen('draft'),
    onOffline: listen('offline'),
    onOpenPanel: listen('open-panel'),
    onSummon: listen('summon'),
    onVisibility: listen('visibility'),
  };
}

// The scripts index.html loads before renderer.js, in its order.
const OVERLAY_SCRIPTS = ['character.js', 'characters/manifest.js', 'hobbies.js', 'pose-smoother.js', 'layer-cache.js', 'pixel-face.js', 'character-system.js'];

/**
 * Boot the overlay. `prepare(window)` runs before any script, `before(window)`
 * after the character scripts and before renderer.js, so a test can wrap what
 * the renderer will call. `handlers` holds what the renderer subscribed to.
 */
function bootOverlay({ prepare, before } = {}) {
  const handlers = new Map();
  const listen = (name) => (fn) => {
    handlers.set(name, fn);
    return () => handlers.delete(name);
  };
  const dom = boot('index.html', (window) => {
    window.buffy = overlayApi(listen);
    prepare?.(window);
  });
  run(dom.window, ...OVERLAY_SCRIPTS);
  before?.(dom.window);
  run(dom.window, 'renderer.js');
  return { dom, document: dom.window.document, handlers };
}

test('the overlay boots with the toolbar it actually wires', async () => {
  const { dom, handlers } = bootOverlay();

  try {
    const { document } = dom.window;
    await waitFor(() => document.querySelector('#toolbar [data-action]'), 'the overlay toolbar');

    const actions = [...document.querySelectorAll('#toolbar [data-action]')].map((button) => button.dataset.action);
    assert.deepEqual(actions, ['compose', 'activity', 'hello', 'compact', 'settings']);
    assert.equal(document.querySelector('[data-action="dictate"]'), null, 'the removed dictation button must not come back');
    assert.equal(document.querySelector('[aria-label="Start dictation"]'), null);

    assert.ok(handlers.has('state'), 'renderer subscribes to state');
    handlers.get('state')({
      current: { state: 'working', message: 'using read_files', source: 'freebuff-db', since: Date.now(), seq: 1 },
      sessions: [],
      pendingRequests: 0,
      reaction: null,
      companion: null,
      xp: 0,
      level: 1,
      mood: 70,
    });
    await waitFor(() => document.getElementById('app').dataset.state === 'working', "the overlay's working state");
    // The pill composes the state and category; the message itself is what the
    // compact pill and the activity card show.
    assert.match(document.getElementById('pill-state').textContent, /Working/);
    assert.equal(document.getElementById('app').dataset.state, 'working');
  } finally {
    dom.window.close();
  }
});

test('the overlay draws the default look before preferences arrive', async () => {
  const drawn = [];
  const { dom } = bootOverlay({
    // Preferences never arrive: no prefs event, and hello never answers.
    prepare: (window) => {
      window.buffy.hello = () => new Promise(() => {});
    },
    before: (window) => {
      const draw = window.BuffyCharacters.draw;
      window.BuffyCharacters.draw = (ctx, options) => {
        drawn.push(options);
        return draw(ctx, options);
      };
    },
  });
  try {
    await waitFor(() => drawn.length > 0, 'the first frame');
    const buffy = dom.window.BuffyCharacters.getCharacter('buffy');
    assert.equal(drawn[0].characterId, 'buffy');
    assert.deepEqual(drawn[0].look, buffy.defaultLook);
  } finally {
    dom.window.close();
  }
});

// Preferences as main.cjs broadcasts them, with `characterId` as her companion.
// Return greetings are off, so she is idle (and her pill is laid out) at once.
function prefsEvent(characterId, edit = () => {}) {
  const prefs = normalizePrefs(defaultPrefs(), { now: Date.now() });
  prefs.companion.characterId = characterId;
  prefs.personality.returnGreetings = false;
  for (const character of catalog.CATALOG.characters) {
    if (!prefs.characters[character.id]) prefs.characters[character.id] = defaultCharacterPrefs(character.defaultLook);
  }
  edit(prefs);
  return { prefs, mode: 'full', scale: 1 };
}

// A stand-in for the first row each character's frame paints, which the
// overlay measures to seat her name pill. Each character gets its own row.
const TOP_ROW = { buffy: 222, knight: 149, 'fox-wizard': 148, mallow: 233 };

/**
 * An overlay whose warm-ups the test watches. With `hold`, each call to
 * BuffyCharacters.warm waits in `warms` until the test settles it; without,
 * it resolves at once. `events` lists the frames drawn and the warm-ups asked
 * for, in order; `aging` the calls that pause, resume or trim her bitmaps; and
 * timers of 30 s or more wait in `longTimers` for the test to run them. The
 * canvas reports a top row that depends on the character drawn last, and
 * `frames` counts the frames drawn. Frames get the page's clock moved
 * `clock.ahead` ms forward, so a test can let time pass for them.
 */
function bootWarmingOverlay({ hold = true } = {}) {
  const seen = { lastDrawn: null, frames: 0 };
  const warms = [];
  const events = [];
  const aging = [];
  const longTimers = [];
  const clock = { ahead: 0 };
  const overlay = bootOverlay({
    prepare: (window) => {
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (callback) => raf((stamp) => callback(stamp + clock.ahead));
      const stub = window.HTMLCanvasElement.prototype.getContext;
      window.HTMLCanvasElement.prototype.getContext = function getContext(...args) {
        const ctx = stub.apply(this, args);
        const canvas = this;
        return new Proxy(ctx, {
          get(target, property) {
            if (property !== 'getImageData') return target[property];
            return () => {
              const data = new Uint8ClampedArray(canvas.width * canvas.height * 4);
              const row = TOP_ROW[seen.lastDrawn];
              if (row !== undefined) data[row * canvas.width * 4 + 3] = 255;
              return { data, width: canvas.width, height: canvas.height };
            };
          },
        });
      };
      const setTimeout = window.setTimeout.bind(window);
      window.setTimeout = (fn, ms, ...args) => {
        if (ms < 30_000) return setTimeout(fn, ms, ...args);
        longTimers.push({ fn, ms });
        return 0;
      };
    },
    before: (window) => {
      const { BuffyCharacters } = window;
      const draw = BuffyCharacters.draw;
      BuffyCharacters.draw = (ctx, options) => {
        seen.lastDrawn = options.characterId;
        seen.frames += 1;
        events.push({ kind: 'draw', options });
        return draw(ctx, options);
      };
      // jsdom never loads her images, so loading is stubbed as done.
      BuffyCharacters.preload = async () => ({ ready: true });
      BuffyCharacters.warm = (_ctx, options, how = {}) => {
        events.push({ kind: 'warm', options, how });
        if (!hold) return Promise.resolve();
        return new Promise((resolve, reject) => warms.push({ resolve, reject }));
      };
      BuffyCharacters.pauseAging = () => aging.push({ kind: 'pause' });
      BuffyCharacters.resumeAging = () => aging.push({ kind: 'resume' });
      BuffyCharacters.trim = (_ctx, frames) => aging.push({ kind: 'trim', frames });
    },
  });
  const afterFrames = async (count) => {
    const target = seen.frames + count;
    await waitFor(() => seen.frames >= target, `${count} more frames`);
  };
  return { ...overlay, seen, warms, events, aging, longTimers, afterFrames, clock };
}

// A state snapshot as the daemon streams it.
function snapshot(current, seq) {
  return {
    current: { message: '', source: 'test', since: Date.now(), seq, ...current },
    sessions: [],
    pendingRequests: 0,
    reaction: null,
    companion: null,
    xp: 0,
    level: 1,
    mood: 70,
  };
}

const drawnPoses = (events) => events.filter((event) => event.kind === 'draw').map((event) => event.options.poseOverride);

test('after a companion switch, the name pill and the bubble move to the new look once it is drawn', async () => {
  const { dom, document, handlers, seen, warms, afterFrames } = bootWarmingOverlay();
  try {
    const pill = document.getElementById('pill');
    const bubble = document.getElementById('bubble');
    const { innerHeight } = dom.window;
    // jsdom lays out nothing, so the pill is 0 px tall: it sits 8 px over her top row.
    const seated = (id) => [`${TOP_ROW[id] - 8}px`, `${innerHeight - (TOP_ROW[id] - 8) + 8}px`];

    handlers.get('prefs')(prefsEvent('buffy'));
    warms.shift().resolve();
    await waitFor(() => pill.style.top === seated('buffy')[0], 'the pill over Buffy');

    handlers.get('prefs')(prefsEvent('knight'));
    await afterFrames(3);
    assert.equal(seen.lastDrawn, 'buffy', 'frames keep drawing her while the knight warms');
    assert.deepEqual([pill.style.top, bubble.style.bottom], seated('buffy'));

    warms.shift().resolve();
    await waitFor(() => seen.lastDrawn === 'knight', 'the knight on screen');
    await afterFrames(3);
    assert.deepEqual([pill.style.top, bubble.style.bottom], seated('knight'), 'the pill and the bubble follow the knight');
  } finally {
    dom.window.close();
  }
});

test('a warm-up a newer one replaced never changes what she draws', async () => {
  const { dom, handlers, seen, warms, afterFrames } = bootWarmingOverlay();
  try {
    handlers.get('prefs')(prefsEvent('buffy'));
    warms.shift().resolve();
    await afterFrames(2);

    handlers.get('prefs')(prefsEvent('knight'));
    handlers.get('prefs')(prefsEvent('fox-wizard'));
    const [knight, fox] = warms.splice(0);
    knight.resolve();
    await afterFrames(3);
    assert.equal(seen.lastDrawn, 'buffy', 'the replaced warm-up finished first, and changed nothing');
    fox.resolve();
    await waitFor(() => seen.lastDrawn === 'fox-wizard', 'the newest look on screen');

    handlers.get('prefs')(prefsEvent('mallow'));
    handlers.get('prefs')(prefsEvent('knight'));
    const [mallow, knightAgain] = warms.splice(0);
    knightAgain.resolve();
    await waitFor(() => seen.lastDrawn === 'knight', 'the newest look on screen');
    mallow.resolve();
    await afterFrames(3);
    assert.equal(seen.lastDrawn, 'knight', 'the replaced warm-up finished last, and changed nothing');
  } finally {
    dom.window.close();
  }
});

test('a warm-up that fails is logged, and the new look still shows', async () => {
  const { dom, handlers, seen, warms, afterFrames } = bootWarmingOverlay();
  try {
    handlers.get('prefs')(prefsEvent('buffy'));
    warms.shift().resolve();
    await afterFrames(2);

    const warnings = [];
    dom.window.console.warn = (...args) => warnings.push(args);
    handlers.get('prefs')(prefsEvent('knight'));
    const failure = new Error('a layer could not be built');
    warms.shift().reject(failure);
    await waitFor(() => seen.lastDrawn === 'knight', 'the knight on screen');
    assert.equal(warnings.length, 1);
    assert.ok(warnings[0].includes(failure), 'the warning carries the error');
  } finally {
    dom.window.close();
  }
});

test('the pose the smoother is about to settle on is warmed before a frame draws it', async () => {
  const { dom, handlers, events } = bootWarmingOverlay({ hold: false });
  try {
    handlers.get('prefs')(prefsEvent('buffy'));
    await waitFor(() => drawnPoses(events).filter((pose) => pose === 'idle').length > 3, 'her idle frames');
    handlers.get('state')(snapshot({ state: 'done', category: 'completion' }, 2));
    await waitFor(() => drawnPoses(events).includes('happy'), 'her happy pose');

    const firstHappy = events.findIndex((event) => event.kind === 'draw' && event.options.poseOverride === 'happy');
    const warmed = events.findIndex((event) => event.kind === 'warm' && event.options.poseOverride === 'happy');
    assert.ok(warmed >= 0 && warmed < firstHappy, 'the happy pose was warmed before it was drawn');
    assert.notEqual(events[warmed].how.patient, true, 'and not patiently: it shows 250 ms after it is first wanted');
    const { width, height, compact, characterId } = events[firstHappy].options;
    assert.deepEqual(
      { width, height, compact, characterId },
      (({ width, height, compact, characterId }) => ({ width, height, compact, characterId }))(events[warmed].options),
      'at the size and for the look the frames draw',
    );
  } finally {
    dom.window.close();
  }
});

test('while she types, every pose a state change would show at once is warmed', async () => {
  const { dom, handlers, events } = bootWarmingOverlay({ hold: false });
  try {
    handlers.get('prefs')(prefsEvent('buffy'));
    await waitFor(() => drawnPoses(events).filter((pose) => pose === 'idle').length > 3, 'her idle frames');
    handlers.get('state')(snapshot({ state: 'working', category: 'editing' }, 2));
    // Typing is drawn without the smoother's pose: frames pick the hand.
    await waitFor(() => events.filter((event) => event.kind === 'draw' && event.options.state === 'working').length > 30, 'her typing');

    const { poseFor } = dom.window.BuffyCharacters;
    const exits = new Set([
      poseFor({ state: 'idle' }),
      poseFor({ state: 'done' }),
      poseFor({ state: 'done', celebration: true }),
      poseFor({ state: 'error' }),
      poseFor({ state: 'needs-you' }),
      poseFor({ state: 'working', category: 'reading' }),
      poseFor({ state: 'working', category: 'compacting' }),
      poseFor({ state: 'working', category: 'editing', waiting: true }),
    ]);
    const typingFrom = events.findIndex((event) => event.kind === 'draw' && event.options.state === 'working' && event.options.poseOverride === null);
    const exitWarms = events.slice(typingFrom).filter((event) => event.kind === 'warm');
    const warmed = new Set(exitWarms.map((event) => event.options.poseOverride));
    for (const pose of exits) assert.ok(warmed.has(pose), `${pose} is warmed while she types`);
    // Any of them may never be drawn: they take only time the frames leave over.
    for (const event of exitWarms) assert.equal(event.how.patient, true, `${event.options.poseOverride} is warmed patiently`);
  } finally {
    dom.window.close();
  }
});

test('hiding pauses the aging of her bitmaps, and a long hide keeps only what the first frames after show draw', async () => {
  const { dom, handlers, events, aging, longTimers, afterFrames } = bootWarmingOverlay({ hold: false });
  try {
    handlers.get('prefs')(prefsEvent('buffy'));
    await afterFrames(5);
    handlers.get('visibility')(false);
    assert.deepEqual(aging.map((call) => call.kind), ['pause']);
    const lastFrame = events.filter((event) => event.kind === 'draw').at(-1).options;

    assert.equal(longTimers.length, 1, 'a long hide is timed');
    longTimers[0].fn();
    const trim = aging.find((call) => call.kind === 'trim');
    assert.ok(trim, 'a long hide lets the other bitmaps go');
    assert.ok(trim.frames.some((frame) => frame === lastFrame), 'and keeps the frame she will show first');
    assert.ok(trim.frames.every((frame) => frame.width === lastFrame.width && frame.height === lastFrame.height));

    handlers.get('visibility')(true);
    assert.equal(aging.at(-1).kind, 'resume');
  } finally {
    dom.window.close();
  }
});

test("frames carry the window scale, which sizes a pixel face's gaze", async () => {
  const { dom, handlers, events, afterFrames } = bootWarmingOverlay({ hold: false });
  try {
    handlers.get('prefs')(prefsEvent('buffy'));
    await afterFrames(2);
    assert.equal(events.filter((event) => event.kind === 'draw').at(-1).options.windowScale, 1);
    handlers.get('mode')({ mode: 'full', scale: 1.75 });
    await afterFrames(2);
    assert.equal(events.filter((event) => event.kind === 'draw').at(-1).options.windowScale, 1.75);
  } finally {
    dom.window.close();
  }
});

test('preferences that arrive without the message round them are ignored, not half applied', async () => {
  const { dom, handlers, events, afterFrames } = bootWarmingOverlay({ hold: false });
  try {
    handlers.get('prefs')(prefsEvent('buffy'));
    await afterFrames(2);
    // Main always sends { prefs, mode, scale }. Bare preferences would skip
    // all a real change does (its mode, its warm-up, its pill), so they must
    // change nothing at all.
    const bare = prefsEvent('buffy', (prefs) => {
      prefs.personality.reducedMotion = true;
    }).prefs;
    handlers.get('prefs')(bare);
    const from = events.length;
    await afterFrames(3);
    const frames = events.slice(from).filter((event) => event.kind === 'draw');
    assert.ok(frames.length >= 3 && frames.every((event) => event.options.reducedMotion === false), 'frames keep the preferences they had');
  } finally {
    dom.window.close();
  }
});

test("after a switch to compact, the full size's layers are kept warm, and a resize re-warms the look", async () => {
  const { dom, handlers, events } = bootWarmingOverlay({ hold: false });
  const { window } = dom;
  try {
    handlers.get('prefs')(prefsEvent('buffy'));
    const full = { width: window.innerWidth, height: window.innerHeight };
    // Long enough at the full size for it to count as the full mode's size.
    await new Promise((resolve) => setTimeout(resolve, 700));

    const before = events.length;
    Object.defineProperty(window, 'innerWidth', { value: 234, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 300, configurable: true });
    window.dispatchEvent(new window.Event('resize'));
    handlers.get('mode')({ mode: 'compact', scale: 1 });
    const lookWarm = events.slice(before).find((event) => event.kind === 'warm');
    assert.ok(lookWarm, 'a resize warms the look at the new size');
    assert.equal(lookWarm.options.width, 234);

    const fullWarm = () => events.slice(before).find((event) => event.kind === 'warm' && event.options.width === full.width && event.options.compact === false);
    await waitFor(() => fullWarm(), 'the full size warmed while compact', 3000);
    assert.equal(events.filter((event) => event.kind === 'draw').at(-1).options.compact, true, 'while frames draw compact');
    assert.equal(fullWarm().how.patient, true, 'patiently: a switch back may never come');
    assert.notEqual(lookWarm.how.patient, true, 'while the look at the new size is warmed at once');
  } finally {
    dom.window.close();
  }
});

// The window sizes main gives the modes at scale 1 (window-state.cjs). Full is
// the test window's own size.
const MODE_SIZES = { compose: { width: 420, height: 780 }, cards: { width: 420, height: 760 }, compact: { width: 234, height: 300 } };

// Show her in a mode as main does: resize the window, then send the mode.
function showMode(window, handlers, mode, size = MODE_SIZES[mode]) {
  Object.defineProperty(window, 'innerWidth', { value: size.width, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: size.height, configurable: true });
  window.dispatchEvent(new window.Event('resize'));
  handlers.get('mode')({ mode, scale: 1 });
}

// Long enough at a size for it to count as a mode's size (500 ms).
const sizeRemembered = () => new Promise((resolve) => setTimeout(resolve, 700));

const sizeOf = ({ width, height, compact }) => `${width}x${height}${compact ? ' compact' : ''}`;
const warmedSizes = (events) => events.filter((event) => event.kind === 'warm').map((event) => sizeOf(event.options));

test('in full mode, once the composer and the cards have been open, a pose change warms nothing at their sizes', async () => {
  const { dom, handlers, events } = bootWarmingOverlay({ hold: false });
  const { window } = dom;
  try {
    handlers.get('prefs')(prefsEvent('buffy'));
    const full = { width: window.innerWidth, height: window.innerHeight };
    await sizeRemembered();
    showMode(window, handlers, 'compose');
    await sizeRemembered();
    showMode(window, handlers, 'cards');
    await sizeRemembered();
    showMode(window, handlers, 'full', full);
    await sizeRemembered();

    const from = events.length;
    handlers.get('state')(snapshot({ state: 'error', category: 'error' }, 2));
    await waitFor(() => drawnPoses(events.slice(from)).filter((pose) => pose === 'flustered').length > 5, 'her flustered pose');
    const elsewhere = warmedSizes(events.slice(from)).filter((size) => size !== sizeOf(full));
    assert.deepEqual(elsewhere, [], 'nothing is warmed at the composer or the cards size');
  } finally {
    dom.window.close();
  }
});

test('while she is compact, a state change warms nothing at her other sizes, which stay warm in the pose they were warmed in', async () => {
  const { dom, handlers, events, clock } = bootWarmingOverlay({ hold: false });
  const { window } = dom;
  try {
    handlers.get('prefs')(prefsEvent('buffy'));
    await sizeRemembered();
    showMode(window, handlers, 'compose');
    await sizeRemembered();
    showMode(window, handlers, 'compact');
    await sizeRemembered();

    const from = events.length;
    handlers.get('state')(snapshot({ state: 'done', category: 'completion' }, 2));
    await waitFor(() => drawnPoses(events.slice(from)).filter((pose) => pose === 'happy').length > 5, 'her happy pose');
    const elsewhere = warmedSizes(events.slice(from)).filter((size) => size !== sizeOf({ ...MODE_SIZES.compact, compact: true }));
    assert.deepEqual(elsewhere, [], 'nothing is warmed at the full or the composer size');

    // Over 10 s later her other sizes are touched again, so the cache keeps
    // them: in the pose they were warmed in, not the one she shows.
    const later = events.length;
    clock.ahead = 10_500;
    const touched = () => events.slice(later).filter((event) => event.kind === 'warm' && !event.options.compact);
    await waitFor(() => touched().length > 0, 'her other sizes touched again');
    assert.deepEqual([...new Set(touched().map((event) => event.options.poseOverride))], ['idle'], 'in the pose they were warmed in');
  } finally {
    dom.window.close();
  }
});

test('a switch after a pose change warms nothing at the sizes she is not drawn at, and every size she has been drawn at stays warm', async () => {
  const { dom, handlers, events, clock, afterFrames } = bootWarmingOverlay({ hold: false });
  const { window } = dom;
  try {
    handlers.get('prefs')(prefsEvent('buffy'));
    const full = { width: window.innerWidth, height: window.innerHeight };
    await sizeRemembered();
    showMode(window, handlers, 'compose');
    await sizeRemembered();
    showMode(window, handlers, 'compact');
    await sizeRemembered();
    handlers.get('state')(snapshot({ state: 'done', category: 'completion' }, 2));
    await waitFor(() => drawnPoses(events).at(-1) === 'happy', 'her happy pose');

    // The resize warms her look at the new size at once, so count from there.
    showMode(window, handlers, 'full', full);
    const from = events.length;
    await sizeRemembered();
    const elsewhere = warmedSizes(events.slice(from)).filter((size) => size !== sizeOf(full));
    assert.deepEqual(elsewhere, [], 'nothing is warmed at the compact or the composer size');

    // Over 10 s later each of them is touched again, the compact size she just
    // left included, so a switch to any of them finds its layers.
    const later = events.length;
    clock.ahead = 10_500;
    const touched = () => new Set(warmedSizes(events.slice(later)));
    await waitFor(() => touched().has(sizeOf(MODE_SIZES.compose)), 'the composer size touched again');
    await afterFrames(2);
    const sizes = [full, MODE_SIZES.compose, { ...MODE_SIZES.compact, compact: true }].map(sizeOf);
    assert.deepEqual([...touched()].sort(), sizes.sort(), 'every size she has been drawn at is kept');
  } finally {
    dom.window.close();
  }
});

/**
 * A settings payload as main.cjs sends it: every companion with a stored
 * look, `prefs` as given.
 */
function settingsPayload(prefs) {
  for (const character of catalog.CATALOG.characters) {
    if (!prefs.characters[character.id]) prefs.characters[character.id] = defaultCharacterPrefs(character.defaultLook);
  }
  return {
    version,
    scale: 1,
    prefs,
    catalog: structuredClone(catalog.CATALOG),
    connections: {},
    connection: {},
    health: { ok: true, port: 4517, version, adapters: {}, pendingRequests: 0 },
    watch: { enabled: true, directory: 'C:/code/demo', quietMs: 2000 },
    update: { packaged: true, ready: false, version: null, deferred: false },
    shortcut: { accelerator: 'CommandOrControl+Shift+B', ok: true },
    sources: {},
    notificationsSupported: true,
  };
}

// Boot the settings window with its scripts, serving `payload`.
function bootSettings(payload) {
  const dom = boot('settings.html', (window) => {
    window.buffySettings = {
      get: async () => payload,
      action: async () => ({ ok: true }),
      close: async () => {},
      openExternal: async () => {},
      onSection: () => () => {},
      onState: () => () => {},
    };
  });
  run(dom.window, 'character.js', 'characters/manifest.js', 'layer-cache.js', 'pixel-face.js', 'character-system.js', 'settings.js');
  return dom;
}

test('the settings window boots every pane, including the trimmed Connection one', async () => {
  const dom = bootSettings(settingsPayload(normalizePrefs(defaultPrefs(), { now: Date.now() })));

  try {
    const { document } = dom.window;
    await waitFor(() => document.querySelector('[data-section]'), 'the settings sections');

    const sections = [...document.querySelectorAll('[data-section]')].map((button) => button.dataset.section);
    assert.deepEqual(sections, ['companion', 'personality', 'shortcuts', 'alerts', 'connection', 'updates']);

    const panel = document.getElementById('panel');
    document.querySelector('[data-section="personality"]').click();
    await waitFor(() => /Stay out of screenshots/.test(panel.innerHTML), 'the Personality pane');
    assert.match(panel.innerHTML, /data-privacy="hideFromCapture"/, 'capture exclusion is switchable');

    document.querySelector('[data-section="connection"]').click();
    await waitFor(() => /Local session evidence/.test(panel.innerHTML), 'the Connection pane');
    const connection = panel.innerHTML;
    assert.match(connection, /Local session evidence/);
    assert.match(connection, /Freebuff/);
    assert.match(connection, /Send a test event/, 'each agent can be verified end to end');
    assert.doesNotMatch(connection, /Dictation/, 'the removed dictation card must not come back');
    assert.doesNotMatch(connection, /cloud turn/i, 'the removed cloud-turn state must not come back');

    document.querySelector('[data-section="updates"]').click();
    await waitFor(() => /Restart and install/.test(panel.innerHTML), 'the Updates pane');
    assert.match(panel.innerHTML, /Restart and install/);
  } finally {
    dom.window.close();
  }
});

// The wardrobe a companion's Companion pane shows: each picker's chips (slot
// -> chip values), the chips pressed in each, and the Clothing switches.
async function wardrobeChips(characterId, edit = () => {}) {
  const prefs = normalizePrefs(defaultPrefs(), { now: Date.now() });
  prefs.companion.characterId = characterId;
  const payload = settingsPayload(prefs);
  // A look saved while she still wore her bow, her glasses and a beret: all
  // three are kept, and drawn as none.
  prefs.characters.buffy.look = { ...prefs.characters.buffy.look, bow: 'pink', glasses: 'round', hat: 'beret' };
  prefs.characters.pip.look = { ...prefs.characters.pip.look, hat: 'beret' };
  edit(payload);
  const dom = bootSettings(payload);
  try {
    const { document } = dom.window;
    await waitFor(() => document.querySelector('.slot .chip'), 'the wardrobe pickers');
    const chips = {};
    const pressed = {};
    for (const chip of document.querySelectorAll('.slot .chip')) {
      (chips[chip.dataset.slot] ||= []).push(chip.dataset.value);
      pressed[chip.dataset.slot] ||= [];
      if (chip.getAttribute('aria-pressed') === 'true') pressed[chip.dataset.slot].push(chip.dataset.value);
    }
    const switches = [...document.querySelectorAll('[data-clothing]')].map((input) => input.dataset.clothing);
    return { chips, pressed, switches };
  } finally {
    dom.window.close();
  }
}

test("her settings offer the tiara, and no empty picker for a slot she has no pieces in", async () => {
  const { chips } = await wardrobeChips('buffy');
  assert.deepEqual(chips.hat, ['none', 'tiara']);
  for (const slot of ['bow', 'glasses', 'wand']) assert.equal(chips[slot], undefined, `no ${slot} picker`);
  assert.ok(chips.outfit.includes('blue-princess'));
  assert.ok(chips.theme.includes('midnight'));
});

test('her settings press the chip for what she is drawn in, and switch only the pieces her pickers show', async () => {
  const { pressed, switches } = await wardrobeChips('buffy');
  // Her stored beret is hidden: she is drawn with no hat.
  assert.deepEqual(pressed.hat, ['none']);
  for (const slot of ['outfit', 'theme']) assert.equal(pressed[slot].length, 1, `one ${slot} chip is pressed`);
  assert.deepEqual(switches, ['outfit', 'hat']);
});

test("another companion's settings still offer every accessory", async () => {
  const { chips, pressed, switches } = await wardrobeChips('pip');
  assert.deepEqual(chips.bow, ['none', 'gold']);
  assert.deepEqual(chips.hat, ['none', 'beret']);
  assert.deepEqual(chips.glasses, ['none', 'star']);
  assert.deepEqual(chips.wand, ['none', 'heart']);
  // Pip offers the beret, so it is drawn and its chip is pressed.
  assert.deepEqual(pressed.hat, ['beret']);
  assert.deepEqual(switches, ['outfit', 'bow', 'hat', 'glasses', 'wand']);
});

test("for every piece, settings offer what the catalog allows and press the chip for what its isHiddenAccessory says she is drawn in", async () => {
  const variants = [
    ...['buffy', 'mochi', 'pip', 'mallow', 'fairy'].map((id) => ({ id, change: () => {} })),
    // Each slot's only piece is not 'none'.
    {
      id: 'pip',
      change: (pip) => {
        for (const slot of ACCESSORY_SLOTS) pip.accessories[slot] = pip.accessories[slot].filter((piece) => piece !== 'none');
      },
    },
    // A crown in each slot that she lists and has art for, but the catalog does not know.
    {
      id: 'pip',
      change: (pip) => {
        for (const slot of ACCESSORY_SLOTS) {
          pip.accessories[slot].push('crown');
          pip.accessoryAssets[slot].crown = `pip/accessories/${slot}-crown.svg`;
        }
      },
    },
  ];
  let checked = 0;
  for (const { id, change } of variants) {
    const character = structuredClone(catalog.CATALOG.characters.find((one) => one.id === id));
    change(character);
    const pieces = Object.fromEntries(ACCESSORY_SLOTS.map((slot) => [slot, piecesFor(character, slot)]));
    const rounds = Math.max(...ACCESSORY_SLOTS.map((slot) => pieces[slot].length));
    for (let round = 0; round < rounds; round += 1) {
      const worn = Object.fromEntries(ACCESSORY_SLOTS.map((slot) => [slot, pieces[slot][round] ?? 'none']));
      const { chips, pressed } = await wardrobeChips(id, (payload) => {
        const at = payload.catalog.characters.findIndex((one) => one.id === id);
        payload.catalog.characters[at] = structuredClone(character);
        payload.prefs.characters[id].look = { ...payload.prefs.characters[id].look, ...worn };
      });
      for (const slot of ACCESSORY_SLOTS) {
        const value = worn[slot];
        const where = `${id}'s ${slot} ${value}`;
        const shown = catalog.isHiddenAccessory(character, slot, value) ? 'none' : value;
        if (chips[slot]) {
          assert.deepEqual(chips[slot], catalog.allowedItems(character, slot), `${where}: the picker offers what the catalog allows`);
          assert.deepEqual(pressed[slot], chips[slot].includes(shown) ? [shown] : [], where);
        } else {
          assert.ok(shown === 'none' || !character.accessoryAssets?.[slot]?.[value], `${where}: no picker, yet she is drawn in it`);
        }
        checked += 1;
      }
    }
  }
  assert.ok(checked >= variants.length * ACCESSORY_SLOTS.length * 4, `only ${checked} pieces were checked`);
});

test('the overlay and the settings window tell her renderer the pieces the catalog knows', async () => {
  const told = [];
  const spy = (window) => {
    const knowItems = window.BuffyCharacters.knowItems;
    window.BuffyCharacters.knowItems = (slots) => {
      told.push(slots.map((slot) => [slot.id, slot.items.map((item) => item.id)]));
      return knowItems(slots);
    };
  };
  const known = catalog.CATALOG.slots.map((slot) => [slot.id, slot.items.map((item) => item.id)]);
  const { dom, handlers } = bootOverlay({ before: spy });
  try {
    handlers.get('catalog')(structuredClone(catalog.CATALOG));
    assert.deepEqual(told, [known], 'the overlay, once the catalog arrives');
  } finally {
    dom.window.close();
  }
  const settings = bootSettings(settingsPayload(normalizePrefs(defaultPrefs(), { now: Date.now() })));
  try {
    spy(settings.window);
    await waitFor(() => told.length === 2, 'the settings window to load its catalog');
    assert.deepEqual(told[1], known, 'the settings window, as it loads');
  } finally {
    settings.window.close();
  }
});

test('a character with no accessories list shows no accessory picker, as the catalog and the renderer have it', async () => {
  const { chips, switches } = await wardrobeChips('pip', (payload) => {
    delete payload.catalog.characters.find((character) => character.id === 'pip').accessories;
  });
  for (const slot of ['bow', 'hat', 'glasses', 'wand']) assert.equal(chips[slot], undefined, `no ${slot} picker`);
  assert.ok(chips.outfit.length > 0);
  assert.deepEqual(switches, ['outfit']);
});
