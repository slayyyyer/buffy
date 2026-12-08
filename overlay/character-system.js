/* global window, document, Image, globalThis, BuffyCharacter, requestIdleCallback, cancelIdleCallback */
(function characterSystem() {
  'use strict';

  const MANIFEST = globalThis.BUFFY_MANIFEST || { characters: [] };
  const cache = new Map();
  const THEMES = {
    plum: { accent: '#c87b9f', glow: 'rgba(122, 57, 92, 0.2)', filter: null },
    rose: { accent: '#e78bb0', glow: 'rgba(231, 139, 176, 0.2)', filter: 'hue-rotate(-6deg) saturate(1.04)' },
    lavender: { accent: '#a58cc9', glow: 'rgba(165, 140, 201, 0.2)', filter: 'hue-rotate(-26deg) saturate(0.95)' },
    mint: { accent: '#7fbfa4', glow: 'rgba(127, 191, 164, 0.18)', filter: 'hue-rotate(58deg) saturate(0.82)' },
    sky: { accent: '#7fb3d9', glow: 'rgba(127, 179, 217, 0.2)', filter: 'hue-rotate(128deg) saturate(0.86)' },
    butter: { accent: '#d9b061', glow: 'rgba(217, 176, 97, 0.2)', filter: 'hue-rotate(24deg) saturate(1.08)' },
    midnight: { accent: '#a99ad8', glow: 'rgba(80, 63, 115, 0.28)', filter: 'hue-rotate(186deg) saturate(0.82) brightness(0.9)' },
  };

  function manifest() {
    return MANIFEST;
  }

  function getCharacter(id) {
    return MANIFEST.characters.find((character) => character.id === id) || MANIFEST.characters[0];
  }

  // The pieces the catalog knows, by slot, once the page has it (knowItems()).
  // Main sends it to the overlay before her preferences, and the settings
  // window gets both at once. Until then every piece listed counts as known.
  let knownItems = null;
  function knowItems(slots) {
    if (!Array.isArray(slots)) return;
    knownItems = new Map(slots.map((slot) => [slot.id, (slot.items || []).map((item) => item.id)]));
  }

  // One rule for "hidden", written the same way in catalog.cjs and settings.js:
  // a character offers the pieces its accessories list names and the catalog
  // knows, and one it has art for but does not offer is hidden. A look that
  // still names it is kept and drawn without it. A character with no list
  // offers none.
  function isOffered(character, slot, value) {
    const offered = character.accessories?.[slot];
    const known = !knownItems || Boolean(knownItems.get(slot)?.includes(value));
    return Array.isArray(offered) && offered.includes(value) && known;
  }

  // The art for a piece a look wears, or null for none or hidden.
  function accessoryAsset(character, slot, value) {
    if (!value || value === 'none' || !isOffered(character, slot, value)) return null;
    return character.accessoryAssets?.[slot]?.[value] || null;
  }

  // A look as the renderer draws it: every hidden piece is none.
  function shownLook(character, look) {
    const shown = { ...look };
    for (const slot of ['bow', 'hat', 'glasses', 'wand']) {
      if (!accessoryAsset(character, slot, shown[slot])) shown[slot] = 'none';
    }
    return shown;
  }

  function assetList(character) {
    const list = [];
    if (character.renderer === 'atlas') {
      if (character.atlas) list.push(character.atlas);
    } else {
      if (character.base) list.push(character.base);
      for (const file of Object.values(character.poses || {})) list.push(file);
      if (character.head) list.push(character.head);
      for (const file of Object.values(character.posesFront || {})) list.push(file);
    }
    for (const file of Object.values(character.outfitAssets || {})) list.push(file);
    for (const [slot, files] of Object.entries(character.accessoryAssets || {})) {
      for (const value of Object.keys(files || {})) list.push(accessoryAsset(character, slot, value));
    }
    return [...new Set(list.filter(Boolean))];
  }

  function entry(characterId) {
    const id = characterId || getCharacter(characterId)?.id;
    if (!cache.has(id)) {
      cache.set(id, { id, images: new Map(), failed: new Set(), ready: false, loading: null });
    }
    return cache.get(id);
  }

  function loadImage(rel) {
    return new Promise((resolve) => {
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => resolve({ ok: true, image });
      image.onerror = () => resolve({ ok: false });
      image.src = `characters/${rel}`;
    });
  }

  function preload(characterId) {
    const character = getCharacter(characterId);
    const state = entry(character.id);
    if (state.ready) return Promise.resolve(state);
    if (state.loading) return state.loading;
    state.loading = Promise.all(
      assetList(character).map(async (rel) => {
        const result = await loadImage(rel);
        if (result.ok) state.images.set(rel, result.image);
        else state.failed.add(rel);
      }),
    ).then(() => {
      state.ready = true;
      state.loading = null;
      return state;
    });
    return state.loading;
  }

  function isReady(characterId) {
    return entry(characterId).ready;
  }

  function missingAssets(characterId) {
    return [...entry(characterId).failed];
  }

  function imageFor(characterId, rel) {
    if (!rel) return null;
    return entry(characterId).images.get(rel) || null;
  }

  function availableChecker(characterId) {
    const state = entry(characterId);
    return (rel) => Boolean(rel && state.images.has(rel) && !state.failed.has(rel));
  }

  function themeOf(theme) {
    return THEMES[theme] || THEMES.plum;
  }

  function themeAccent(theme) {
    return themeOf(theme).accent;
  }

  const has = (object, key) => Boolean(object) && Object.prototype.hasOwnProperty.call(object, key);

  // The colour filter a look's theme puts on its outfit. An atlas outfit is
  // drawn as it is. A layered character may give an outfit its own filter per
  // theme (outfitThemeFilters; null keeps the outfit as drawn). Any other
  // outfit takes outfitFilterDefault when the character sets one (null keeps
  // every outfit as drawn), and the theme's own filter when it doesn't.
  function outfitFilter(character, look = {}) {
    if (character.renderer === 'atlas') return null;
    const theme = has(THEMES, look.theme) ? look.theme : 'plum';
    const own = has(character.outfitThemeFilters, look.outfit) ? character.outfitThemeFilters[look.outfit] : null;
    if (has(own, theme)) return own[theme];
    return has(character, 'outfitFilterDefault') ? character.outfitFilterDefault : THEMES[theme].filter;
  }

  // The five reaction poses have hand-drawn art on Buffy only. Atlas companions
  // keep their nine cells, so the body borrows the closest mood while the
  // reaction's own effects are still drawn over it (see draw()).
  const ATLAS_FALLBACK = {
    flustered: 'idle',
    tapping: 'idle',
    squish: 'typingLeft',
    waiting: 'sleepy',
    celebrate: 'happy',
  };

  function atlasPose(pose) {
    return ATLAS_FALLBACK[pose] || pose;
  }

  function poseFor({
    state = 'idle',
    category = 'thinking',
    hobby = null,
    greeting = false,
    waiting = false,
    celebration = false,
  } = {}) {
    if (state === 'error') return 'flustered';
    if (state === 'needs-you') return 'tapping';
    if (celebration) return 'celebrate';
    if (greeting) return 'wave';
    if (state === 'done' || state === 'hello') return 'happy';
    if (state === 'working') {
      if (category === 'compacting') return 'squish';
      if (waiting) return 'waiting';
      if (category === 'reading' || category === 'searching') return 'reading';
      return 'typingLeft';
    }
    if (state === 'sleepy') return 'sleepy';
    if (state === 'idle' && hobby) {
      if (hobby.id === 'reading') return 'reading';
      if (hobby.id === 'coffee' || hobby.id === 'tea') return 'tea';
      if (hobby.id === 'gardening') return 'gardening';
      if (hobby.id === 'stretch') return 'happy';
    }
    return 'idle';
  }

  function typingPose(now, category) {
    if (category === 'reading' || category === 'searching') return 'reading';
    return Math.floor(now / 260) % 2 === 0 ? 'typingLeft' : 'typingRight';
  }

  function roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + width, y, x + width, y + height, radius);
    ctx.arcTo(x + width, y + height, x, y + height, radius);
    ctx.arcTo(x, y + height, x, y, radius);
    ctx.arcTo(x, y, x + width, y, radius);
    ctx.closePath();
  }

  function drawSparkle(ctx, x, y, size, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const angle = (Math.PI / 4) * i;
      const radius = i % 2 === 0 ? size : size * 0.35;
      const px = x + Math.cos(angle) * radius;
      const py = y + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawHeart(ctx, x, y, size, alpha, color) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y + size * 0.7);
    ctx.bezierCurveTo(x - size * 1.4, y - size * 0.35, x - size * 0.4, y - size, x, y - size * 0.35);
    ctx.bezierCurveTo(x + size * 0.4, y - size, x + size * 1.4, y - size * 0.35, x, y + size * 0.7);
    ctx.fill();
    ctx.restore();
  }

  function drawLegacy(ctx, options, character) {
    if (!globalThis.BuffyCharacter) return;
    const legacyOutfit = {
      dress: 'princess',
      cozy: 'cozy',
      rainy: 'rainy',
      starlight: 'starlight',
      overalls: 'sleepover',
    };
    const look = {
      ...shownLook(character, options.look || {}),
      outfit: legacyOutfit[options.look?.outfit] || 'princess',
    };
    globalThis.BuffyCharacter.draw(ctx, {
      now: options.now,
      state: options.state === 'sleepy' ? 'idle' : options.state,
      look,
      width: options.width,
      height: options.height,
      baseY: options.baseY,
      scale: options.scale,
      customImage: options.customImage || null,
      cursor: options.cursor,
      wakeAt: 0,
      hobby: options.hobby,
      compact: options.compact,
    });
  }

  function drawPlaceholder(ctx, options) {
    const { width, height, now = 0, baseY = height } = options;
    const heightBox = Math.min(height * 0.72, width * 0.95);
    const centerX = width / 2;
    const centerY = baseY - heightBox / 2;
    ctx.save();
    const bob = Math.sin(now / 900) * 2;
    ctx.translate(centerX, centerY + bob);
    const gradient = ctx.createRadialGradient(-heightBox * 0.16, -heightBox * 0.2, 8, 0, 0, heightBox * 0.5);
    gradient.addColorStop(0, '#fff6ea');
    gradient.addColorStop(0.7, '#f3cfcc');
    gradient.addColorStop(1, '#e2adb7');
    ctx.fillStyle = gradient;
    ctx.strokeStyle = '#5c3150';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(0, 0, heightBox * 0.42, heightBox * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3a2039';
    roundRect(ctx, -heightBox * 0.2, -heightBox * 0.1, heightBox * 0.4, heightBox * 0.2, 14);
    ctx.fill();
    ctx.fillStyle = '#ffc7dd';
    ctx.font = `700 ${Math.round(heightBox * 0.09)}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('…', 0, -heightBox * 0.005);
    ctx.restore();
  }

  function drawFace(ctx, { x, y, width, height, state, pose = null, blink, gazeX, gazeY, hobby, reducedMotion, now = 0, stateSince = 0 }) {
    // The default character has a dark plush screen, so the face is drawn in
    // warm light ink with a dark pupil. Dark ink vanished into the screen.
    const ink = '#ffe9f3';
    const pupil = '#432340';
    const pink = '#ff9ccc';
    const white = '#ffffff';
    const eyeY = y - height * 0.07;
    const eyeGap = width * 0.19;
    const eyeW = width * 0.092;
    const eyeH = height * 0.19;
    const mouthY = y + height * 0.23;

    ctx.save();
    ctx.strokeStyle = ink;
    ctx.fillStyle = ink;
    ctx.lineWidth = Math.max(2, width * 0.028);
    ctx.lineCap = 'round';

    const happy = state === 'done' || state === 'hello' || state === 'wave' || hobby || pose === 'celebrate';
    const sleepy = state === 'sleepy';
    const error = state === 'error';
    const offline = state === 'offline';
    const attention = state === 'needs-you';
    const flustered = pose === 'flustered' || error;
    const squished = pose === 'squish';
    const waitingPose = pose === 'waiting';
    const tappingPose = pose === 'tapping';
    const celebrating = pose === 'celebrate';
    const helloAge = state === 'hello' ? Math.max(0, now - stateSince) : -1;

    const lashFlicks = (cx, baseY, side, scale = 1) => {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 182, 214, 0.92)';
      ctx.lineWidth = Math.max(1, width * 0.008);
      for (let i = 0; i < 3; i += 1) {
        const sx = cx + side * eyeW * (0.76 + i * 0.07);
        const sy = baseY - eyeH * 0.08 * scale + i * eyeH * 0.07 * scale;
        const len = eyeW * (0.5 - i * 0.07) * scale;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(
          sx + side * len * 0.35,
          sy - eyeH * 0.3 * scale,
          sx + side * len * 0.55,
          sy - eyeH * 0.55 * scale,
        );
        ctx.stroke();
      }
      ctx.restore();
    };

    const gloss = (cx, cy, w) => {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, w, w * 0.38, -0.25, 0, Math.PI * 2);
      ctx.fill();
    };

    const pout = (cx, cy, w) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - w, cy);
      ctx.bezierCurveTo(cx - w * 0.56, cy - w * 0.24, cx - w * 0.2, cy - w * 0.3, cx, cy - w * 0.12);
      ctx.bezierCurveTo(cx + w * 0.2, cy - w * 0.3, cx + w * 0.56, cy - w * 0.24, cx + w, cy);
      ctx.bezierCurveTo(cx + w * 0.55, cy + w * 0.82, cx - w * 0.55, cy + w * 0.82, cx - w, cy);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 132, 184, 0.96)';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1.2, width * 0.014);
      ctx.stroke();
      gloss(cx - w * 0.3, cy + w * 0.18, w * 0.2);
      ctx.restore();
    };

    const openSmile = (cx, cy, w) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - w, cy - w * 0.12);
      ctx.quadraticCurveTo(cx, cy + w * 1.08, cx + w, cy - w * 0.12);
      ctx.quadraticCurveTo(cx, cy + w * 0.2, cx - w, cy - w * 0.12);
      ctx.closePath();
      ctx.fillStyle = '#7a3458';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1.3, width * 0.015);
      ctx.stroke();
      ctx.fillStyle = '#ff9cc9';
      ctx.beginPath();
      ctx.ellipse(cx, cy + w * 0.44, w * 0.28, w * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      gloss(cx - w * 0.4, cy + w * 0.04, w * 0.16);
      ctx.restore();
    };

    if (flustered) {
      // Spiral eyes read as flustered rather than a hard failure cross.
      [-1, 1].forEach((side) => {
        const cx = x + side * eyeGap;
        ctx.beginPath();
        for (let i = 0; i <= 30; i += 1) {
          const t = i / 30;
          const angle = t * Math.PI * 3.4 + (side > 0 ? 0 : Math.PI);
          const radius = eyeW * t;
          const px = cx + Math.cos(angle) * radius;
          const py = eyeY + Math.sin(angle) * radius;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      });
    } else if (squished) {
      [-1, 1].forEach((side) => {
        const cx = x + side * eyeGap;
        ctx.beginPath();
        ctx.moveTo(cx - eyeW * 1.05, eyeY - eyeW * 0.7);
        ctx.lineTo(cx + eyeW * 0.7, eyeY);
        ctx.lineTo(cx - eyeW * 1.05, eyeY + eyeW * 0.7);
        ctx.stroke();
      });
    } else if (offline) {
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(x + side * eyeGap - eyeW, eyeY);
        ctx.lineTo(x + side * eyeGap + eyeW, eyeY);
        ctx.stroke();
      });
    } else if (sleepy) {
      [-1, 1].forEach((side) => {
        const cx = x + side * eyeGap;
        ctx.beginPath();
        ctx.moveTo(cx - eyeW, eyeY);
        ctx.quadraticCurveTo(cx, eyeY + eyeW * 0.8, cx + eyeW, eyeY);
        ctx.stroke();
        lashFlicks(cx, eyeY, side);
      });
    } else if (waitingPose) {
      [-1, 1].forEach((side) => {
        const cx = x + side * eyeGap;
        ctx.beginPath();
        ctx.ellipse(cx, eyeY + eyeH * 0.18, eyeW, eyeH * 0.58, 0, 0, Math.PI);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx - eyeW, eyeY);
        ctx.lineTo(cx + eyeW, eyeY);
        ctx.stroke();
      });
    } else if (helloAge >= 0 && helloAge < 180) {
      // A quick surprised sparkle before the hearts arrive.
      [-1, 1].forEach((side) => {
        const cx = x + side * eyeGap + gazeX * 0.35;
        ctx.beginPath();
        ctx.ellipse(cx, eyeY + gazeY * 0.35, eyeW * 1.06, eyeH * 1.04, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = white;
      [-1, 1].forEach((side) => {
        const cx = x + side * eyeGap + gazeX * 0.35;
        ctx.beginPath();
        ctx.arc(cx - eyeW * 0.26, eyeY - eyeH * 0.34, Math.max(1.6, eyeW * 0.22), 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = ink;
    } else if (helloAge >= 180 && helloAge < 760) {
      // Heart eyes for the affection beat, then the usual ^^ settle.
      [-1, 1].forEach((side) => {
        drawHeart(ctx, x + side * eyeGap, eyeY + eyeH * 0.02, eyeW * 1.18, 0.96, pink);
      });
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.arc(x + side * eyeGap - eyeW * 0.32, eyeY - eyeH * 0.24, Math.max(1.4, eyeW * 0.16), 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = ink;
    } else if (happy) {
      [-1, 1].forEach((side) => {
        const cx = x + side * eyeGap;
        ctx.beginPath();
        ctx.arc(cx, eyeY + eyeW * 0.4, eyeW, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
        lashFlicks(cx, eyeY - eyeW * 0.25, side, 0.65);
      });
    } else if (blink) {
      [-1, 1].forEach((side) => {
        const cx = x + side * eyeGap;
        ctx.beginPath();
        ctx.moveTo(cx - eyeW, eyeY);
        ctx.quadraticCurveTo(cx, eyeY + eyeW * 0.65, cx + eyeW, eyeY);
        ctx.stroke();
        lashFlicks(cx, eyeY, side);
      });
    } else {
      const wide = attention;
      ctx.save();
      ctx.fillStyle = ink;
      [-1, 1].forEach((side) => {
        const cx = x + side * eyeGap + gazeX;
        ctx.beginPath();
        ctx.ellipse(
          cx,
          eyeY + gazeY,
          eyeW * (wide ? 1 : 0.92),
          eyeH * (wide ? 1.04 : 0.99),
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      });

      ctx.strokeStyle = pupil;
      ctx.lineWidth = Math.max(1.3, width * 0.012);
      [-1, 1].forEach((side) => {
        const cx = x + side * eyeGap + gazeX;
        ctx.beginPath();
        ctx.ellipse(cx, eyeY + gazeY, eyeW * 0.9, eyeH * 0.96, 0, Math.PI * 1.02, Math.PI * 1.98);
        ctx.stroke();
        const ox = cx + side * eyeW * 0.8;
        const oy = eyeY + gazeY - eyeH * 0.42;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.quadraticCurveTo(
          cx + side * eyeW * 1.18,
          eyeY + gazeY - eyeH * 0.64,
          cx + side * eyeW * 1.58,
          eyeY + gazeY - eyeH * 0.98,
        );
        ctx.stroke();
      });

      ctx.fillStyle = pupil;
      [-1, 1].forEach((side) => {
        const cx = x + side * eyeGap + gazeX;
        ctx.beginPath();
        ctx.ellipse(cx + eyeW * 0.06, eyeY + gazeY + eyeH * 0.07, eyeW * 0.54, eyeH * 0.66, 0, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.fillStyle = white;
      [-1, 1].forEach((side) => {
        const cx = x + side * eyeGap + gazeX;
        ctx.beginPath();
        ctx.arc(cx - eyeW * 0.24, eyeY + gazeY - eyeH * 0.22, Math.max(1.5, eyeW * 0.2), 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx + eyeW * 0.18, eyeY + gazeY + eyeH * 0.16, Math.max(1, eyeW * 0.08), 0, Math.PI * 2);
        ctx.fill();
      });

      [-1, 1].forEach((side) => {
        drawHeart(ctx, x + side * eyeGap + gazeX + eyeW * 0.18, eyeY + gazeY + eyeH * 0.36, eyeW * 0.3, 0.95, pink);
      });

      ctx.strokeStyle = 'rgba(255, 156, 204, 0.55)';
      ctx.lineWidth = Math.max(1, width * 0.008);
      [-1, 1].forEach((side) => {
        const cx = x + side * eyeGap + gazeX;
        ctx.beginPath();
        ctx.ellipse(cx, eyeY + gazeY, eyeW * 0.82, eyeH * 0.88, 0, Math.PI * 0.18, Math.PI * 0.82);
        ctx.stroke();
      });

      [-1, 1].forEach((side) => {
        lashFlicks(x + side * eyeGap + gazeX, eyeY + gazeY - eyeH * 0.9, side, 0.85);
      });
      ctx.restore();
    }

    if (state !== 'error' && state !== 'offline') {
      ctx.strokeStyle = 'rgba(255, 156, 204, 0.82)';
      ctx.lineWidth = Math.max(1.2, width * 0.012);
      [-1, 1].forEach((side) => {
        const cx = x + side * eyeGap;
        ctx.beginPath();
        ctx.moveTo(cx - eyeW * 1.15, eyeY - eyeH * 1.02);
        ctx.quadraticCurveTo(cx, eyeY - eyeH * 1.42, cx + eyeW * 1.18, eyeY - eyeH * 0.92);
        ctx.stroke();
      });
    }

    ctx.strokeStyle = ink;
    ctx.fillStyle = ink;
    ctx.lineWidth = Math.max(2, width * 0.026);
    if (flustered) {
      // A wobbly mouth plus the spiral eyes sells "flustered" at a glance.
      ctx.beginPath();
      ctx.moveTo(x - eyeW * 1.05, mouthY);
      ctx.quadraticCurveTo(x - eyeW * 0.5, mouthY - eyeW * 0.5, x, mouthY);
      ctx.quadraticCurveTo(x + eyeW * 0.5, mouthY + eyeW * 0.5, x + eyeW * 1.05, mouthY);
      ctx.stroke();
    } else if (squished) {
      pout(x, mouthY, eyeW * 0.3);
    } else if (waitingPose) {
      ctx.beginPath();
      ctx.moveTo(x - eyeW * 0.55, mouthY);
      ctx.lineTo(x + eyeW * 0.55, mouthY);
      ctx.stroke();
    } else if (tappingPose) {
      ctx.beginPath();
      ctx.ellipse(x, mouthY, eyeW * 0.28, eyeW * (0.34 + Math.sin(now / 220) * 0.05), 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 132, 184, 0.96)';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1.3, width * 0.014);
      ctx.stroke();
    } else if (offline) {
      ctx.beginPath();
      ctx.moveTo(x - eyeW, mouthY);
      ctx.quadraticCurveTo(x, mouthY + eyeW * 0.35, x + eyeW, mouthY);
      ctx.stroke();
    } else if (attention) {
      ctx.fillStyle = 'rgba(255, 132, 184, 0.96)';
      ctx.beginPath();
      ctx.ellipse(x, mouthY, eyeW * 0.42, eyeW * 0.54, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1.3, width * 0.014);
      ctx.stroke();
      gloss(x - eyeW * 0.12, mouthY - eyeW * 0.12, eyeW * 0.1);
    } else if (helloAge >= 0 && helloAge < 180) {
      ctx.fillStyle = 'rgba(255, 132, 184, 0.96)';
      ctx.beginPath();
      ctx.ellipse(x, mouthY, eyeW * 0.26, eyeW * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1.3, width * 0.014);
      ctx.stroke();
      gloss(x - eyeW * 0.08, mouthY - eyeW * 0.1, eyeW * 0.07);
    } else if (happy) {
      openSmile(x, mouthY, eyeW * 0.95);
    } else if (state === 'thinking') {
      pout(x, mouthY, eyeW * 0.58);
    } else if (state === 'working') {
      pout(x, mouthY, eyeW * 0.7);
    } else {
      pout(x, mouthY, eyeW * 0.62);
    }

    // soft screen blush with a little shimmer
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    [-1, 1].forEach((side) => {
      const bx = x + side * (eyeGap + eyeW * 1.2);
      const by = mouthY - eyeH * 0.3;
      const radius = eyeW * 1.4;
      const gradient = ctx.createRadialGradient(bx, by, 1, bx, by, radius);
      const blushStrength = helloAge >= 0 ? 1.28 : 1;
      gradient.addColorStop(0, `rgba(255, 150, 195, ${0.62 * blushStrength})`);
      gradient.addColorStop(0.5, `rgba(255, 150, 190, ${0.26 * blushStrength})`);
      gradient.addColorStop(1, 'rgba(255, 150, 190, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.ellipse(bx, by, radius, radius * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    if (state === 'working') {
      ctx.fillStyle = 'rgba(255, 199, 221, 0.5)';
      const fontSize = Math.max(6, width * 0.055);
      ctx.font = `600 ${fontSize}px "Segoe UI", system-ui, monospace`;
      ctx.textAlign = 'left';
      ctx.fillText('>_', x - width * 0.38, y + height * 0.42);
    }
    ctx.restore();
  }

  function drawThought(ctx, { x, y, state, thoughtBubbles, hobby }) {
    if (thoughtBubbles === 'off') return;
    if (state === 'needs-you' || state === 'error' || state === 'offline') return;
    let label = null;
    if (state === 'thinking') label = 'thinking';
    else if (state === 'working') label = 'working';
    else if (state === 'done') label = 'done';
    else if (state === 'sleepy') label = 'sleepy';
    else if (hobby) label = hobby.id;
    if (!label) return;
    const words = thoughtBubbles === 'words';
    const text = words ? label : state === 'thinking' ? '💭' : state === 'working' ? '⌨' : state === 'done' ? '✨' : '☾';
    ctx.save();
    ctx.font = words ? '600 11px "Segoe UI", system-ui, sans-serif' : '15px "Segoe UI Emoji", "Segoe UI", sans-serif';
    const width = Math.max(28, ctx.measureText(text).width + 18);
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = 'rgba(44, 27, 41, 0.9)';
    ctx.strokeStyle = 'rgba(255, 186, 214, 0.35)';
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, width, 24, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff4ea';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + width / 2, y + 12.5);
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 24);
    ctx.lineTo(x + 6, y + 31);
    ctx.lineTo(x + 16, y + 24);
    ctx.fillStyle = 'rgba(44, 27, 41, 0.9)';
    ctx.fill();
    ctx.restore();
  }

  // Her error cloud was signed off in her 380x650 window at window scale 1: a
  // 475 px frame, in which her head box is 310 of her 640 px tall (230 px).
  const SIGNED_OFF_FRAME_HEIGHT = 475;
  const SIGNED_OFF_HEAD_HEIGHT = (310 / 640) * SIGNED_OFF_FRAME_HEIGHT;

  // Where every state effect goes, as plain numbers. With a head (a centre
  // and size, like the face box) each effect sits around the head and scales
  // with its width, so none lands on a screen set into the head. Without one
  // they keep their old spots, as fractions of the whole frame.
  function effectPlacements(frame, head = null) {
    const { x, y, width, height } = frame;
    const cx = head ? head.cx : x + width / 2;
    const cy = head ? head.cy : y + height * 0.34;
    const w = head ? head.width : width;
    const h = head ? head.height : height;
    const headTop = head ? head.cy - head.height / 2 : 0;
    // With a head, the error cloud is drawn as signed off, grown or shrunk
    // with her head (exactly 1 at window scale 1); without one it keeps its
    // fixed size.
    const cloudScale = head ? h / SIGNED_OFF_HEAD_HEIGHT : 1;
    const cloudTop = head ? headTop - 56 * cloudScale : y + height * 0.05;
    const orbitRx = w * 0.45;
    return {
      scale: { w, h },
      ring: head
        ? { cx, cy, rx: w * 0.52, ry: h * 0.56 }
        : { cx, cy, rx: width * 0.48, ry: height * 0.3 },
      badge: head ? { x: cx + w * 0.4, y: cy - h * 0.5 } : { x: x + width * 0.78, y: y + height * 0.14 },
      sweat: head ? { x: cx + w * 0.32, y: cy - h * 0.4 } : { x: x + width * 0.72, y: y + height * 0.2 },
      clock: head ? { x: cx - w * 0.4, y: cy - h * 0.5 } : { x: x + width * 0.74, y: y + height * 0.1 },
      // The wave heart. With a head it floats clear of it, just above the
      // headphone on the side she waves on (her waving mitten is to the right).
      heart: head ? { x: cx + w * 0.51, y: cy - h * 0.06 } : { x: cx + w * 0.42, y: cy - h * 0.05 },
      // The error cloud's top, where its three drops start and end, and how
      // much bigger than its 40x18 px it is drawn.
      cloudTop: head
        ? {
          x: cx,
          y: cloudTop,
          dropTop: cloudTop + SIGNED_OFF_FRAME_HEIGHT * 0.06 * cloudScale,
          dropBottom: cloudTop + SIGNED_OFF_FRAME_HEIGHT * 0.12 * cloudScale,
          scale: cloudScale,
        }
        : { x: cx, y: cloudTop, dropTop: y + height * 0.11, dropBottom: y + height * 0.17, scale: 1 },
      // Sparkles that circle the head when a turn is done.
      orbit: head
        ? { cx, cy, rx: w * 0.5, ry: h * 0.58, size: w * 0.018 }
        : { cx, cy, rx: orbitRx, ry: orbitRx * 0.6, size: w * 0.018 },
      // The flustered stress marks: where each starts and which way it flicks.
      stress: [-1, 1].flatMap((side) => [0, 1].map((i) => ({
        x: cx + side * w * (0.34 + i * 0.04),
        y: cy - h * (0.13 + i * 0.04),
        dx: side * w * 0.035,
        dy: -h * 0.02,
      }))),
      tap: { x: cx + w * 0.27, y: cy + h * 0.01 },
      // The two squish puffs sit at cx plus or minus offset, drifting by travel.
      puffs: {
        cx,
        y: cy + h * 0.16,
        offset: w * 0.36,
        travel: w * 0.03,
        radius: w * 0.022,
        swell: w * 0.012,
        tickX0: w * 0.04,
        tickX1: w * 0.08,
        tickY0: cy + h * 0.02,
        tickY1: cy + h * 0.06,
      },
      // Confetti rains from above, each piece down its own lane within
      // `spread` of the middle. With a head it starts above the head, and a
      // lane within `middle` of it falls only `shortFall`, stopping short of a
      // screen set into the head's lower half; the rest fall on past the chin.
      confetti: head
        ? { cx, spread: w * 0.44, top: cy - h * 0.8, fall: h * 1.42, middle: w * 0.32, shortFall: h * 0.74 }
        : { cx, spread: w * 0.44, top: y + height * 0.04, fall: height * 0.74 },
      cheer: [
        { x: cx + w * 0.38, y: cy - h * 0.16, size: w * 0.024 },
        { x: cx - w * 0.4, y: cy - h * 0.2, size: w * 0.02 },
      ],
    };
  }

  function drawStateEffects(ctx, {
    x, y, width, height, state, pose = null, now, reducedMotion, pending, celebration = false,
    head = null, screenEffects = true,
  }) {
    const place = effectPlacements({ x, y, width, height }, head);
    const { w } = place.scale;
    if (state === 'needs-you' || pending > 0) {
      const pulse = reducedMotion ? 0.6 : 0.45 + 0.25 * Math.sin(now / 420);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 126, 178, ${pulse})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(place.ring.cx, place.ring.cy, place.ring.rx, place.ring.ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (pending > 0) {
        const label = String(pending);
        const bx = place.badge.x;
        const by = place.badge.y;
        ctx.fillStyle = '#e5447f';
        ctx.beginPath();
        ctx.arc(bx, by, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffe4ef';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, bx, by + 0.5);
      }
      ctx.restore();
    }
    if (state === 'error') {
      const cloud = place.cloudTop;
      const k = cloud.scale;
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#6b4a66';
      roundRect(ctx, cloud.x - 20 * k, cloud.y, 40 * k, 18 * k, 9 * k);
      ctx.fill();
      ctx.strokeStyle = '#9fd0e0';
      ctx.lineWidth = 2 * k;
      for (let i = 0; i < 3; i += 1) {
        const rx = cloud.x - 12 * k + i * 12 * k;
        ctx.beginPath();
        ctx.moveTo(rx, cloud.dropTop);
        ctx.lineTo(rx - 4 * k, cloud.dropBottom);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (state === 'done') {
      const colors = ['#ffd77a', '#ffa3c6', '#b9d7ff'];
      const orbit = place.orbit;
      for (let i = 0; i < 5; i += 1) {
        const angle = (Math.PI * 2 * i) / 5 + now / 900;
        drawSparkle(
          ctx,
          orbit.cx + Math.cos(angle) * orbit.rx,
          orbit.cy + Math.sin(angle) * orbit.ry,
          orbit.size,
          colors[i % colors.length],
          0.55 + 0.35 * Math.sin(now / 260 + i),
        );
      }
    }
    if (pose === 'flustered') {
      ctx.save();
      const drop = reducedMotion ? 0.4 : 0.5 + 0.5 * Math.sin(now / 520);
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#9fd0e0';
      ctx.strokeStyle = '#5c3150';
      ctx.lineWidth = 1.6;
      const dx = place.sweat.x;
      const dy = place.sweat.y;
      ctx.beginPath();
      ctx.moveTo(dx, dy - 9 - drop * 3);
      ctx.bezierCurveTo(dx - 7, dy - 1, dx - 7, dy + 6, dx, dy + 7);
      ctx.bezierCurveTo(dx + 7, dy + 6, dx + 7, dy - 1, dx, dy - 9 - drop * 3);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(231, 139, 176, 0.8)';
      ctx.lineWidth = 2;
      place.stress.forEach((mark) => {
        ctx.beginPath();
        ctx.moveTo(mark.x, mark.y);
        ctx.lineTo(mark.x + mark.dx, mark.y + mark.dy);
        ctx.stroke();
      });
      ctx.restore();
    }

    // A character with a pixel screen draws its own tap, on the screen.
    if (pose === 'tapping' && screenEffects) {
      ctx.save();
      const rx = place.tap.x;
      const ry = place.tap.y;
      // Ripples on the glass, one wave per tap.
      for (let i = 0; i < 3; i += 1) {
        const phase = reducedMotion ? i / 3 : ((now / 900 + i / 3) % 1);
        ctx.globalAlpha = (1 - phase) * 0.7;
        ctx.strokeStyle = '#ffd77a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(rx, ry, w * (0.03 + phase * 0.09), -0.8, 0.8);
        ctx.stroke();
      }
      // A little hand tapping at the screen from inside.
      const tapOffset = reducedMotion ? 0 : Math.max(0, Math.sin(now / 130)) * 4;
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = '#fbe6d9';
      ctx.strokeStyle = '#5c3150';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(rx + 13 + tapOffset, ry + 12, w * 0.055, w * 0.042, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(rx - 2 + tapOffset, ry + 5, w * 0.018, w * 0.03, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (pose === 'squish') {
      ctx.save();
      const squeeze = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(now / 220);
      const puffs = place.puffs;
      ctx.globalAlpha = 0.5 + squeeze * 0.3;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.strokeStyle = 'rgba(255, 199, 221, 0.75)';
      ctx.lineWidth = 2;
      [-1, 1].forEach((side) => {
        const px = puffs.cx + side * (puffs.offset + squeeze * puffs.travel);
        ctx.beginPath();
        ctx.arc(px, puffs.y, puffs.radius + squeeze * puffs.swell, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(px + side * puffs.tickX0, puffs.tickY0);
        ctx.lineTo(px + side * puffs.tickX1, puffs.tickY1);
        ctx.stroke();
      });
      ctx.restore();
    }

    if (pose === 'waiting') {
      ctx.save();
      const r = Math.max(11, w * 0.06);
      const bx = place.clock.x;
      const by = place.clock.y;
      ctx.fillStyle = 'rgba(44, 27, 41, 0.9)';
      ctx.strokeStyle = 'rgba(255, 186, 214, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ffe9f3';
      ctx.lineWidth = 2;
      const angle = reducedMotion ? Math.PI * 0.25 : (now / 2600) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.sin(angle) * r * 0.52, by - Math.cos(angle) * r * 0.52);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(now / 9000) * r * 0.34, by + Math.sin(now / 9000) * r * 0.34);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 233, 243, 0.8)';
      for (let i = 0; i < 3; i += 1) {
        const pulse = reducedMotion ? 1 : 0.55 + 0.45 * Math.sin(now / 480 + i * 0.8);
        ctx.globalAlpha = pulse;
        ctx.beginPath();
        ctx.arc(bx - 10 + i * 10, by + r + 10, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (celebration || pose === 'celebrate') {
      ctx.save();
      const colors = ['#ffd77a', '#ff9fc6', '#b9d7ff', '#b8e8c8', '#d5b8ff'];
      const pieces = reducedMotion ? 6 : 14;
      const { confetti, cheer } = place;
      for (let i = 0; i < pieces; i += 1) {
        const lane = Math.sin(i * 2.399) * confetti.spread;
        const fall = reducedMotion ? (i % 6) / 8 : ((now / 1100 + i * 0.137) % 1);
        const px = confetti.cx + lane;
        const py = confetti.top + fall * (Math.abs(lane) < confetti.middle ? confetti.shortFall : confetti.fall);
        ctx.globalAlpha = 0.9 - fall * 0.4;
        ctx.fillStyle = colors[i % colors.length];
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(fall * 7 + i);
        ctx.fillRect(-2.2, -4.5, 4.4, 9);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      drawSparkle(ctx, cheer[0].x, cheer[0].y, cheer[0].size, '#ffd77a', 0.9);
      drawSparkle(ctx, cheer[1].x, cheer[1].y, cheer[1].size, '#ff9fc6', 0.8);
      ctx.restore();
    }

    if (state === 'wave') {
      drawHeart(ctx, place.heart.x, place.heart.y, w * 0.022, 0.7, '#ff9fc6');
    }
  }

  // One bitmap cache per page; without one (or without a document) layers are
  // drawn live from their images.
  const layers = globalThis.BuffyLayerCache && typeof document !== 'undefined'
    ? globalThis.BuffyLayerCache.createLayerCache({
      // Her look on screen, the poses and window sizes the overlay keeps ready
      // for it (about 35 layers for Buffy while she types), and a new look
      // while it is warmed fit; what is no longer drawn or kept ages out.
      limit: 48,
      maxIdleMs: 30000,
      createCanvas: (width, height) => {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        return canvas;
      },
    })
    : null;

  // Where and how big the character goes, shared by draw() and warm() so both
  // ask the cache for the same bitmaps. Read the device-pixel ratio from ctx
  // before the character's own transforms.
  function geometry(character, ctx, { width = 380, height = 520, baseY = null, compact = false, crop = null }) {
    const style = character.renderer === 'atlas' ? 'atlas' : 'layered';
    const atlasCell = character.cell || { width: 256, height: 320 };
    const atlasCompactCell = character.compactCell || {
      x: 0,
      y: 0,
      width: atlasCell.width,
      height: atlasCell.height * 0.7,
    };
    // Compact frames the whole character; a caller can ask for a tighter one
    // instead (settings thumbnails want head and torso).
    let source = { x: 0, y: 0, width: character.size?.width || 512, height: character.size?.height || 640 };
    if (style === 'atlas') {
      source = compact ? atlasCompactCell : { x: 0, y: 0, width: atlasCell.width, height: atlasCell.height };
    } else if (crop) {
      source = crop;
    }
    const aspect = source.width / source.height;
    const targetHeight = compact ? height * 0.98 : height * 0.96;
    const drawHeight = Math.min(targetHeight, width / aspect);
    const drawWidth = drawHeight * aspect;
    const transform = ctx.getTransform();
    const ratio = Math.max(1, Math.hypot(transform.a, transform.b));
    return {
      style,
      source,
      atlasCell,
      atlasCompactCell,
      drawWidth,
      drawHeight,
      originX: (width - drawWidth) / 2,
      originY: (baseY ?? height) - drawHeight,
      bitmapWidth: Math.round(drawWidth * ratio),
      bitmapHeight: Math.round(drawHeight * ratio),
    };
  }

  // Atlas overlays are cell-sized images, so they are cropped from the origin.
  function layerSource({ style, source }) {
    return style === 'atlas' ? { x: 0, y: 0, width: source.width, height: source.height } : source;
  }

  // What the cache knows one layer's bitmap by.
  function layerSpec(characterId, rel, geo, filter) {
    return {
      key: `${characterId}/${rel}`,
      source: layerSource(geo),
      width: geo.bitmapWidth,
      height: geo.bitmapHeight,
      filter,
    };
  }

  function layerBitmap(characterId, image, rel, geo, filter) {
    if (!layers) return null;
    return layers.bitmap(image, layerSpec(characterId, rel, geo, filter));
  }

  function resolvePoses(style, { state = 'idle', category = 'thinking', hobby = null, now = 0, greeting = false, waiting = false, celebration = false, poseOverride = null }) {
    const resolvedPose = poseFor({ state, category, hobby, greeting, waiting, celebration });
    // The reaction itself outlives the body cell: an atlas companion borrows
    // its nearest drawn mood, but motion, effects, and the face still use the
    // reaction, so an error or a waiting turn reads the same on every friend.
    const reactionPose = poseOverride || resolvedPose;
    const pose = style === 'atlas'
      ? atlasPose(reactionPose)
      : poseOverride
        ? poseOverride
        : state === 'working' && !waiting && !celebration && category !== 'compacting'
          ? typingPose(now, category)
          : resolvedPose;
    return { pose, reactionPose };
  }

  // The pose whose arms a character with a head keeps behind it in compact:
  // its manifest's compactPose, or idle.
  function compactPoseOf(character) {
    return character.compactPose || 'idle';
  }

  // The layers draw() would ask the cache for, in draw order. Typing alternates
  // between two poses, so both are listed.
  function layersFor(character, style, { look = {}, clothing = {}, compact = false, hobby = null }, pose) {
    const list = [];
    const add = (rel, filter = null) => {
      if (rel) list.push({ rel, filter });
    };
    const posesFor = (key) => (key === 'typingLeft' || key === 'typingRight' ? ['typingLeft', 'typingRight'] : [key]);
    const addPoses = (table, key) => posesFor(key).forEach((k) => add(table?.[k]));
    const addOutfit = () => {
      if (clothing.outfit !== false && look.outfit && look.outfit !== 'none') {
        add(character.outfitAssets?.[look.outfit], outfitFilter(character, look));
      }
    };
    const addAccessory = (slot) => {
      if (clothing[slot] !== false && look[slot] && look[slot] !== 'none') add(accessoryAsset(character, slot, look[slot]));
    };
    const wandShows = !compact && pose === 'idle' && !hobby;

    if (style === 'atlas') {
      if (compact) return list;
      addOutfit();
      ['glasses', 'hat', 'bow'].forEach(addAccessory);
      if (wandShows) addAccessory('wand');
      return list;
    }
    add(character.base);
    if (character.head) {
      addPoses(character.poses, compact ? compactPoseOf(character) : pose);
      addOutfit();
      add(character.head);
      if (!compact) addPoses(character.posesFront, pose);
    } else {
      addOutfit();
      if (!compact) addPoses(character.poses, pose);
    }
    ['glasses', 'hat', 'bow'].forEach(addAccessory);
    if (wandShows) addAccessory('wand');
    return list;
  }

  // An idle slot, or 100 ms at the latest: frames that fill every frame leave
  // no idle time, and a warm-up must still finish. A patient wait has no such
  // limit: it is for layers that may never be drawn, so it only ever takes
  // time the frames leave over. An abort ends the wait at once.
  function idle({ patient = false, signal = null } = {}) {
    return new Promise((resolve) => {
      if (signal?.aborted) {
        resolve();
        return;
      }
      if (typeof requestIdleCallback !== 'function') {
        setTimeout(resolve, 0);
        return;
      }
      const stop = () => {
        if (typeof cancelIdleCallback === 'function') cancelIdleCallback(id);
        resolve();
      };
      const id = requestIdleCallback(() => {
        signal?.removeEventListener('abort', stop);
        resolve();
      }, patient ? undefined : { timeout: 100 });
      signal?.addEventListener('abort', stop, { once: true });
    });
  }

  // Build the bitmaps draw(ctx, options) will want, one layer per idle slot,
  // without drawing anything on ctx. A layer the cache holds needs no slot; it
  // is only marked as used. Once `signal` aborts (a newer warm-up replaced
  // this one), nothing more is built. A patient warm-up builds only in idle
  // time (see idle()).
  async function warm(ctx, options, { signal = null, patient = false } = {}) {
    const character = getCharacter(options.characterId);
    await preload(character.id);
    if (!layers || signal?.aborted) return;
    const geo = geometry(character, ctx, options);
    const { pose } = resolvePoses(geo.style, options);
    for (const { rel, filter } of layersFor(character, geo.style, options, pose)) {
      const image = imageFor(character.id, rel);
      if (!image) continue;
      const spec = layerSpec(character.id, rel, geo, filter);
      if (!layers.has(spec)) await idle({ patient, signal });
      if (signal?.aborted) return;
      layers.bitmap(image, spec);
    }
  }

  // Let every bitmap go but the layers the given frames (draw options) draw.
  function trim(ctx, frames) {
    if (!layers) return;
    const keep = [];
    for (const options of frames) {
      const character = getCharacter(options.characterId);
      const geo = geometry(character, ctx, options);
      const { pose } = resolvePoses(geo.style, options);
      for (const { rel, filter } of layersFor(character, geo.style, options, pose)) {
        keep.push(layerSpec(character.id, rel, geo, filter));
      }
    }
    layers.trim(keep);
  }

  function draw(ctx, options) {
    const {
      characterId,
      look = {},
      clothing = {},
      state = 'idle',
      hobby = null,
      now = 0,
      width = 380,
      height = 520,
      baseY = null,
      compact = false,
      cursor = null,
      reducedMotion = false,
      thoughtBubbles = 'off',
      pending = 0,
      celebration = false,
      stateSince = 0,
      customImage = null,
      // The window's size setting; 1 is the size her art was signed off at.
      windowScale = 1,
    } = options;
    const character = getCharacter(characterId);
    const ready = entry(character.id);
    // Aged bitmaps go even while frames draw none of them (a custom sprite, or
    // the drawn fallback).
    layers?.sweep();

    if (customImage && customImage.naturalWidth) {
      const aspect = customImage.naturalWidth / customImage.naturalHeight;
      const drawHeight = Math.min(compact ? height * 0.98 : height * 0.96, width / aspect);
      const drawWidth = drawHeight * aspect;
      const originX = (width - drawWidth) / 2;
      const originY = (baseY ?? height) - drawHeight;
      const bob = reducedMotion ? 0 : Math.sin(now / 1000) * 2.2;
      ctx.save();
      const shadowWidth = drawWidth * 0.34;
      const shadowY = (baseY ?? height) - drawHeight * 0.015;
      const shadow = ctx.createRadialGradient(originX + drawWidth / 2, shadowY, 2, originX + drawWidth / 2, shadowY, shadowWidth);
      shadow.addColorStop(0, 'rgba(44, 24, 40, 0.26)');
      shadow.addColorStop(1, 'rgba(44, 24, 40, 0)');
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.ellipse(originX + drawWidth / 2, shadowY, shadowWidth, drawHeight * 0.035, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(customImage, originX, originY + bob, drawWidth, drawHeight);
      drawStateEffects(ctx, {
        x: originX,
        y: originY + bob,
        width: drawWidth,
        height: drawHeight,
        state,
        now,
        reducedMotion,
        pending,
        celebration,
      });
      ctx.restore();
      return;
    }

    const hasArt = character.renderer === 'atlas'
      ? Boolean(imageFor(character.id, character.atlas))
      : Boolean(imageFor(character.id, character.base)) && (!character.head || Boolean(imageFor(character.id, character.head)));
    if (!hasArt) {
      if (!ready.loading) preload(character.id);
      if (ready.failed.size) drawLegacy(ctx, options, character);
      else drawPlaceholder(ctx, options);
      return;
    }

    const geo = geometry(character, ctx, options);
    const { style, source, atlasCell, atlasCompactCell, drawWidth, drawHeight, originX, originY } = geo;
    const { pose, reactionPose } = resolvePoses(style, options);
    // Like the face box, the head box is a centre in manifest coordinates.
    const headBox = character.headBox
      ? {
        cx: ((character.headBox.x - source.x) / source.width) * drawWidth,
        cy: ((character.headBox.y - source.y) / source.height) * drawHeight,
        width: (character.headBox.width / source.width) * drawWidth,
        height: (character.headBox.height / source.height) * drawHeight,
      }
      : null;

    const bobAmplitude = reducedMotion ? 0 : state === 'sleepy' ? 1 : 2.4;
    const bob = Math.sin(now / 1000) * bobAmplitude + (reducedMotion ? 0 : Math.sin(now / 2600) * 0.8);
    const breathe = reducedMotion ? 1 : 1 + Math.sin(now / 1500) * 0.005;
    const attention = state === 'needs-you';
    const shake = state === 'error' && !reducedMotion ? Math.sin(now / 42) * 2.1 : 0;
    const hop = state === 'done' && !reducedMotion ? -Math.abs(Math.sin(now / 190)) * 5 : 0;
    const waveTilt = state === 'wave' && !reducedMotion ? Math.sin(now / 120) * 0.025 : 0;
    const pulse = attention && !reducedMotion ? 1 + Math.sin(now / 380) * 0.008 : 1;
    const squish = reactionPose === 'squish' && !reducedMotion ? 0.9 + Math.sin(now / 180) * 0.018 : 1;
    const tap = reactionPose === 'tapping' && !reducedMotion ? Math.sin(now / 95) * 1.8 : 0;
    const cheerHop = reactionPose === 'celebrate' && !reducedMotion ? -Math.abs(Math.sin(now / 170)) * 7 : 0;
    const helloAge = state === 'hello' ? Math.max(0, now - stateSince) : -1;
    const helloWiggle = helloAge >= 0 && !reducedMotion
      ? Math.sin(helloAge / 48) * 0.022 * Math.max(0, 1 - helloAge / 1200)
      : 0;
    const helloSquash = helloAge >= 0 && !reducedMotion
      ? Math.sin(Math.min(helloAge, 720) / 62) * Math.exp(-Math.min(helloAge, 720) / 320)
      : 0;
    const curiousTilt = !reducedMotion && (state === 'needs-you' || reactionPose === 'waiting')
      ? Math.sin(now / 1200) * 0.012
      : 0;

    // Ground shadow stays put while the character floats.
    ctx.save();
    const shadowWidth = drawWidth * (compact ? 0.26 : 0.36);
    const shadowY = (baseY ?? height) - drawHeight * 0.015;
    const shadow = ctx.createRadialGradient(originX + drawWidth / 2, shadowY, 2, originX + drawWidth / 2, shadowY, shadowWidth);
    shadow.addColorStop(0, 'rgba(44, 24, 40, 0.26)');
    shadow.addColorStop(1, 'rgba(44, 24, 40, 0)');
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.ellipse(originX + drawWidth / 2, shadowY, shadowWidth, drawHeight * 0.035, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(originX + drawWidth / 2 + shake + tap, originY + drawHeight / 2 + bob + hop + cheerHop);
    ctx.rotate(waveTilt + helloWiggle + curiousTilt);
    ctx.scale(
      (1 + (breathe - 1) * 0.5) * pulse * (2 - squish) * (1 + helloSquash * 0.05),
      (1 - (breathe - 1) * 0.5) * squish * (1 - helloSquash * 0.04),
    );
    ctx.translate(-drawWidth / 2, -drawHeight / 2);

    const drawImage = (image, rel, { filter = null, alpha = 1, rotate = 0, scale = 1, pivot = null } = {}) => {
      if (!image) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      // The bitmap already carries the filter; only a live draw sets it on ctx.
      const bitmap = layerBitmap(character.id, image, rel, geo, filter);
      if (filter && !bitmap) ctx.filter = filter;
      if (pivot) {
        const px = ((pivot.x - source.x) / source.width) * drawWidth;
        const py = ((pivot.y - source.y) / source.height) * drawHeight;
        ctx.translate(px, py);
        if (rotate) ctx.rotate(rotate);
        if (scale !== 1) ctx.scale(scale, scale);
        ctx.translate(-px, -py);
      }
      if (bitmap) {
        ctx.drawImage(bitmap, 0, 0, geo.bitmapWidth, geo.bitmapHeight, 0, 0, drawWidth, drawHeight);
      } else {
        const from = layerSource(geo);
        ctx.drawImage(image, from.x, from.y, from.width, from.height, 0, 0, drawWidth, drawHeight);
      }
      ctx.restore();
    };

    if (style === 'atlas') {
      const atlas = imageFor(character.id, character.atlas);
      const cellW = atlasCell.width;
      const cellH = atlasCell.height;
      const index = Math.max(0, (character.order || []).indexOf(pose));
      const columns = character.columns || 3;
      const sx = (index % columns) * cellW;
      const sy = Math.floor(index / columns) * cellH;
      ctx.save();
      if (compact) {
        const crop = atlasCompactCell;
        ctx.drawImage(atlas, sx + crop.x, sy + crop.y, crop.width, crop.height, 0, 0, drawWidth, drawHeight);
      } else {
        ctx.drawImage(atlas, sx, sy, cellW, cellH, 0, 0, drawWidth, drawHeight);
      }
      ctx.restore();
      if (!compact && clothing.outfit !== false && look.outfit && look.outfit !== 'none') {
        const outfitRel = character.outfitAssets?.[look.outfit];
        drawImage(imageFor(character.id, outfitRel), outfitRel);
      }
      if (!compact) {
        const drawAccessory = (slot) => {
          if (clothing[slot] === false) return;
          const value = look[slot];
          if (!value || value === 'none') return;
          const rel = accessoryAsset(character, slot, value);
          drawImage(imageFor(character.id, rel), rel);
        };
        drawAccessory('glasses');
        drawAccessory('hat');
        drawAccessory('bow');
        if (pose === 'idle' && !hobby) drawAccessory('wand');
        drawStateEffects(ctx, {
          x: 0,
          y: 0,
          width: drawWidth,
          height: drawHeight,
          state,
          pose: reactionPose,
          now,
          reducedMotion,
          pending,
          celebration,
        });
      }
    } else {
      const drawOutfit = () => {
        if (clothing.outfit !== false && look.outfit && look.outfit !== 'none') {
          const outfitRel = character.outfitAssets?.[look.outfit];
          drawImage(imageFor(character.id, outfitRel), outfitRel, { filter: outfitFilter(character, look) });
        }
      };
      const drawPoseLayer = (poseKey, table) => {
        const poseRel = table?.[poseKey];
        drawImage(imageFor(character.id, poseRel), poseRel);
      };

      drawImage(imageFor(character.id, character.base), character.base);
      if (character.head) {
        // The head sits above the outfit, and the front arms above the head, so
        // a raised hand can pass in front of her face. Compact keeps the idle
        // arms behind the body and skips the front ones.
        drawPoseLayer(compact ? compactPoseOf(character) : pose, character.poses);
        drawOutfit();
        drawImage(imageFor(character.id, character.head), character.head);
        if (!compact) drawPoseLayer(pose, character.posesFront);
      } else {
        drawOutfit();
        if (!compact) drawPoseLayer(pose, character.poses);
      }

      if (character.face) {
        const face = character.face;
        // The manifest stores the face center (the screen's optical center),
        // not its top-left corner. This keeps the expression inside the screen.
        const faceCenterX = ((face.x - source.x) / source.width) * drawWidth;
        const faceCenterY = ((face.y - source.y) / source.height) * drawHeight;
        const faceW = (face.width / source.width) * drawWidth;
        const faceH = (face.height / source.height) * drawHeight;
        // A pixel face moves its eyes in whole cells, and its cells grow with
        // the window scale, so its gaze and the tapping wiggle grow with them
        // (ruling R58): every scale moves the same cells as scale 1 does.
        const grown = character.pixelFace ? windowScale : 1;
        let gazeX = 0;
        let gazeY = 0;
        if (cursor) {
          const dx = cursor.x - (originX + faceCenterX);
          const dy = cursor.y - (originY + faceCenterY);
          const distance = Math.hypot(dx, dy) || 1;
          const reach = Math.min(1, distance / 120);
          gazeX = (dx / distance) * Math.min(2.6 * grown, faceW * 0.02) * reach;
          gazeY = (dy / distance) * Math.min(2 * grown, faceH * 0.03) * reach;
        }
        if (reactionPose === 'tapping' && !reducedMotion) gazeX = Math.sin(now / 240) * 1.6 * grown;
        const blink = !reducedMotion && !['needs-you', 'error', 'sleepy', 'done', 'hello', 'wave', 'offline'].includes(state) && now % 4300 < 115;
        const faceLook = {
          x: faceCenterX,
          y: faceCenterY,
          width: faceW,
          height: faceH,
          state,
          pose: reactionPose,
          blink,
          gazeX,
          gazeY,
          hobby,
          reducedMotion,
          now,
          stateSince,
        };
        // A character with a pixel screen asks for her face in its cells.
        if (character.pixelFace && globalThis.BuffyPixelFace) {
          const { cols, rows } = character.pixelFace;
          globalThis.BuffyPixelFace.draw(ctx, { ...faceLook, cols, rows });
        } else {
          drawFace(ctx, faceLook);
        }
      }

      // Head-area layers stay on at every size so compact keeps the wardrobe;
      // the wand is a hand prop and remains full-size only.
      if (clothing.glasses !== false && look.glasses && look.glasses !== 'none') {
        const glassesRel = accessoryAsset(character, 'glasses', look.glasses);
        drawImage(imageFor(character.id, glassesRel), glassesRel);
      }
      if (clothing.hat !== false && look.hat && look.hat !== 'none') {
        const hatRel = accessoryAsset(character, 'hat', look.hat);
        drawImage(imageFor(character.id, hatRel), hatRel);
      }
      if (clothing.bow !== false && look.bow && look.bow !== 'none') {
        const bowRel = accessoryAsset(character, 'bow', look.bow);
        const bowSwing = reducedMotion ? 0 : Math.sin(now / 1000 - 0.7) * 0.022 + helloWiggle * 1.2;
        drawImage(imageFor(character.id, bowRel), bowRel, {
          rotate: bowSwing,
          scale: 1,
          pivot: character.bowPivot || { x: 389, y: 160 },
        });
      }
      if (
        !compact &&
        clothing.wand !== false &&
        look.wand &&
        look.wand !== 'none' &&
        pose === 'idle' &&
        !hobby
      ) {
        const wandRel = accessoryAsset(character, 'wand', look.wand);
        drawImage(imageFor(character.id, wandRel), wandRel);
      }

      drawStateEffects(ctx, {
        x: 0,
        y: 0,
        width: drawWidth,
        height: drawHeight,
        state: compact ? 'idle' : state,
        pose: compact ? null : pose,
        now,
        reducedMotion,
        pending,
        celebration: compact ? false : celebration,
        head: headBox,
        screenEffects: !character.pixelFace,
      });

      if (!compact) {
        drawThought(ctx, {
          x: drawWidth * 0.72,
          y: drawHeight * 0.015,
          state,
          thoughtBubbles,
          hobby,
        });
      }
    }

    ctx.restore();
  }

  globalThis.BuffyCharacters = {
    manifest,
    getCharacter,
    preload,
    isReady,
    missingAssets,
    availableChecker,
    themeAccent,
    outfitFilter: (characterId, look) => outfitFilter(getCharacter(characterId), look),
    poseFor,
    atlasPose,
    knowItems,
    draw,
    warm,
    trim,
    // While the overlay is hidden its bitmaps do not age.
    pauseAging: () => layers?.pause(),
    resumeAging: () => layers?.resume(),
    effectPlacements,
    drawStateEffects,
    drawSparkle,
    drawHeart,
    roundRect,
  };
})();
