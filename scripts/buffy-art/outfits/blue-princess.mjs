// The blue princess dress, as the mock drew it: blue satin with puff sleeves,
// a lace collar and hem, a gold-trimmed overskirt, a heart brooch and a bow.
import { blurFilter, heartPath, n, sparkle, svg } from '../lib/svg.mjs';
import { MIRROR, REF } from '../lib/geometry.mjs';

const scallopHem = (x0, x1, y, depth, count) => {
  const w = (x1 - x0) / count;
  let d = '';
  for (let k = 0; k < count; k += 1) d += ` Q${n(x1 - k * w - w / 2)} ${n(y + depth)} ${n(x1 - (k + 1) * w)} ${y}`;
  return d;
};
const lowerTier = `M238 319 L326 319 C341 332 351 344 355.5 354${scallopHem(208.5, 355.5, 354, 7, 8)} C213 344 223 332 238 319 Z`;
const petticoat = `M238 318 L326 318 C342 332 354 348 359 362${scallopHem(205, 359, 362, 8, 12)} C210 348 222 332 238 318 Z`;
const lacePoints = Array.from({ length: 12 }, (_, k) => 359 - k * 12.83 - 6.42);
const overLeft = 'M241 319 Q262 322 281 323 L281 327.5 C277 335 268 341 257 344 Q249 350.5 238 346.5 Q227 352 216 346.5 Q209.5 347 209 343 C214 334 227 325 241 319 Z';
const overLeftTrim = 'M281 327.5 C277 335 268 341 257 344 Q249 350.5 238 346.5 Q227 352 216 346.5 Q209.5 347 209 343';
const bodice = 'M247 285 L317 285 L324 320.5 L240 320.5 Z';
const lapel = 'M249 285.5 C254 297 263 305 274.5 310.5 L277.5 304.5 C268.5 300.5 262 293.5 259 285.5 Z';
const sleeveRuffle = 'M211 295 Q206.5 300.5 211 305 Q207.5 310.5 213.5 313.5 Q212.5 319.5 219 320 Q220.5 325.5 226.5 323.5 Q230 328 235.5 323 L237 317.5 C226 317 217 309 216 296.5 Z';
const bowLoop = 'M282 321.5 C276.5 313 263.5 312 262.5 319.5 C261.5 327.5 276 329 282 321.5 Z';
const bowTail = 'M280.5 323.5 L275.5 335.5 L280.5 333.5 L282 324.5 Z';

export default function draw() {
  return svg(
    [
      `<filter id="cloth" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="1.6" stdDeviation="1.4" flood-color="#2b2760" flood-opacity=".28"/></filter>`,
      blurFilter('sheen', 1.3),
      blurFilter('sheenSoft', 2.4),
      `<linearGradient id="satin" gradientUnits="userSpaceOnUse" x1="0" y1="286" x2="0" y2="356"><stop offset="0" stop-color="#b4d3fb"/><stop offset=".45" stop-color="#7ca9ef"/><stop offset="1" stop-color="#4c79d2"/></linearGradient>`,
      `<linearGradient id="satinSide" gradientUnits="userSpaceOnUse" x1="205" y1="0" x2="282" y2="0"><stop offset="0" stop-color="#3f68c4" stop-opacity=".55"/><stop offset=".5" stop-color="#3f68c4" stop-opacity="0"/></linearGradient>`,
      `<linearGradient id="satinDeep" gradientUnits="userSpaceOnUse" x1="0" y1="325" x2="0" y2="360"><stop offset="0" stop-color="#8db4f2"/><stop offset="1" stop-color="#4670cc"/></linearGradient>`,
      `<radialGradient id="puff" cx=".36" cy=".3" r=".78"><stop offset="0" stop-color="#e3efff"/><stop offset=".38" stop-color="#9cc0f6"/><stop offset=".8" stop-color="#638fe0"/><stop offset="1" stop-color="#4a74cc"/></radialGradient>`,
      `<linearGradient id="cream" gradientUnits="userSpaceOnUse" x1="0" y1="318" x2="0" y2="370"><stop offset="0" stop-color="#fff7e6"/><stop offset=".6" stop-color="#f6e2bd"/><stop offset="1" stop-color="#e5c592"/></linearGradient>`,
      `<linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="0" y1="296" x2="0" y2="330"><stop offset="0" stop-color="#fff2b8"/><stop offset=".45" stop-color="#f6cd57"/><stop offset="1" stop-color="#d4951f"/></linearGradient>`,
      `<linearGradient id="sapphire" gradientUnits="userSpaceOnUse" x1="0" y1="294" x2="0" y2="316"><stop offset="0" stop-color="#6f9dff"/><stop offset=".5" stop-color="#3461dc"/><stop offset="1" stop-color="#1c3896"/></linearGradient>`,
      `<linearGradient id="ribbon" gradientUnits="userSpaceOnUse" x1="0" y1="313" x2="0" y2="335"><stop offset="0" stop-color="#bcd7ff"/><stop offset=".55" stop-color="#7ea8ee"/><stop offset="1" stop-color="#5482d8"/></linearGradient>`,
    ].join('\n'),
    `
<g transform="${REF}" filter="url(#cloth)">
  <path d="${petticoat}" fill="url(#cream)"/>
  <path d="${lowerTier}" fill="url(#satinDeep)"/>
  <path d="M216 349 Q282 341 348 349" fill="none" stroke="#fff" stroke-width="1.8" opacity=".4" filter="url(#sheen)"/>
  ${lacePoints.map((x) => `<circle cx="${n(x)}" cy="363" r="1.3" fill="#dcb987" opacity=".85"/>`).join('')}
  <g id="panel">
    <path d="${overLeft}" fill="url(#satin)"/>
    <path d="${overLeft}" fill="url(#satinSide)"/>
    <path d="M262 326 C255 335 246 341 236 345" fill="none" stroke="#f4f9ff" stroke-width="3.2" stroke-linecap="round" opacity=".75" filter="url(#sheen)"/>
    <path d="M236 324 C228 331 221 338 217 345" fill="none" stroke="#e8f2ff" stroke-width="2.4" stroke-linecap="round" opacity=".5" filter="url(#sheen)"/>
    <path d="${overLeftTrim}" fill="none" stroke="#a5711a" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${overLeftTrim}" fill="none" stroke="url(#gold)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <use href="#panel" xlink:href="#panel" transform="${MIRROR}"/>
  <path d="${bodice}" fill="url(#satin)"/>
  <path d="M256 292 C254 301 255 309 259 316" fill="none" stroke="#f4f9ff" stroke-width="3" stroke-linecap="round" opacity=".6" filter="url(#sheenSoft)"/>
  <path d="M309 292 C311 301 310 309 306 316" fill="none" stroke="#f4f9ff" stroke-width="2.2" stroke-linecap="round" opacity=".4" filter="url(#sheenSoft)"/>
  <g id="lapel">
    <path d="${lapel}" fill="url(#cream)" stroke="#c99a3e" stroke-width=".9" stroke-linejoin="round"/>
  </g>
  <use href="#lapel" xlink:href="#lapel" transform="${MIRROR}"/>
  <path d="M240.5 320.5 Q282 325.5 323.5 320.5" fill="none" stroke="#a5711a" stroke-width="3.8" stroke-linecap="round"/>
  <path d="M240.5 320.5 Q282 325.5 323.5 320.5" fill="none" stroke="url(#gold)" stroke-width="2.4" stroke-linecap="round"/>
  <g id="sleeve">
    <circle cx="231" cy="302" r="20" fill="url(#puff)"/>
    <path d="M220 292 Q226.5 285 236.5 286.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".85" filter="url(#sheen)"/>
    <path d="M241.5 292 Q247.5 301 243.5 312" fill="none" stroke="#4a74cc" stroke-width="1.7" stroke-linecap="round" opacity=".55"/>
    <path d="M229 284 Q236 295 232 307" fill="none" stroke="#4a74cc" stroke-width="1.4" stroke-linecap="round" opacity=".35"/>
    <path d="M232 296 Q238 302 236 312" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".45" filter="url(#sheen)"/>
    <path d="${sleeveRuffle}" fill="url(#cream)" stroke="#c99a3e" stroke-width=".8" stroke-linejoin="round"/>
  </g>
  <use href="#sleeve" xlink:href="#sleeve" transform="${MIRROR}"/>
  <g id="bowHalf">
    <path d="${bowTail}" fill="url(#ribbon)" stroke="#3e66bd" stroke-width=".8" stroke-linejoin="round"/>
    <path d="${bowLoop}" fill="url(#ribbon)" stroke="#3e66bd" stroke-width=".9" stroke-linejoin="round"/>
    <path d="M270 318 Q273.5 316.5 277 318.5" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>
  </g>
  <use href="#bowHalf" xlink:href="#bowHalf" transform="${MIRROR}"/>
  <ellipse cx="282" cy="321.5" rx="3.8" ry="4.2" fill="#6f9be6" stroke="#3e66bd" stroke-width=".9"/>
  <path d="${heartPath(282, 305, 26, 22)}" fill="none" stroke="#a5711a" stroke-width="5.4" stroke-linejoin="round"/>
  <path d="${heartPath(282, 305, 26, 22)}" fill="url(#sapphire)" stroke="url(#gold)" stroke-width="3.2" stroke-linejoin="round"/>
  <path d="${heartPath(282, 302.8, 13, 10)}" fill="#8fb4ff" opacity=".55"/>
  ${sparkle(276.5, 300.5, 2.8)}
</g>
`,
  );
}
