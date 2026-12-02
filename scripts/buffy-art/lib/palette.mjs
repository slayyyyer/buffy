// Buffy's own colours, from the approved mock: her felt, headphones, screen,
// torso, boots and arms. Outfits and accessories bring their own colours.
// A `fill` lists a gradient's colours in stop order; `shade` is the tint her
// felt shades with there.

// The hot-pink rim round her head, top to bottom.
export const rim = { fill: ['#ec5487', '#e5487a', '#cf3768'], shade: '#9e1d4c' };

// The light-pink fluff inside the rim, from the crown out, and the shading
// that gathers under her chin.
export const fluff = { fill: ['#f6c4d7', '#efa9c2', '#e28caf'], shade: '#c03f6d', chin: ['#c24a7a', '#bd4374'] };

// The fluff's round bumps: the soft shadow under each, then three tones from
// the crown down to the chin, each lit from its upper left.
export const bumps = {
  shadow: '#c2437a',
  high: ['#fcdde9', '#f6c2d6', '#efb0c8'],
  middle: ['#f9d2e1', '#f2b5cb', '#eaa2bd'],
  low: ['#f3bcd1', '#e999b7', '#d97ea4'],
};

// Her headphones: the cup's side and its ring, the pale cap in the middle, and
// the light line round the ring.
export const headphones = {
  side: ['#f77fab', '#ea4c80', '#c42e62'],
  ring: ['#f3759f', '#e6467b', '#cf3568'],
  cap: ['#fff6f9', '#f9cfdc', '#ee9dbb'],
  ringLine: '#ff9cbf',
  shade: '#9c1f4c',
};

// The dark plum screen, from the middle out; its hot-pink bezel and the glow
// round it; the shadow just inside its edge; the faint glint at its top left.
export const screen = {
  fill: ['#4f1d33', '#45182c', '#36101f'],
  bezel: '#e84a74',
  glow: '#b5386a',
  inset: '#2a0611',
  glint: '#ffa3c6',
};

// Her small felt torso, top to bottom.
export const torso = { fill: ['#f390b3', '#e66892'], shade: '#a82356' };

// Her boots, top to bottom; their soles, and the light line along each sole's steps.
export const boots = { fill: ['#f26b9b', '#e6457b', '#cd3268'], sole: '#d63a70', soleLine: '#f78db3', shade: '#9c1a4a' };

// Her arms: the light-pink mitten, lit from its upper left; the hot-pink cuff,
// top to bottom; and the light line along the cuff's wavy edge.
export const arms = {
  mitten: ['#fbd2e1', '#f4aac4', '#e88bae'],
  cuff: ['#f26c9c', '#e4437a', '#c92f67'],
  cuffLine: '#fa9abd',
  shade: '#a41d50',
};
