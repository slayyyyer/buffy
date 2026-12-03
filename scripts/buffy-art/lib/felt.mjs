// The approved felt recipe, from the mock (docs/superpowers/specs/2026-12-02-buffy-felt-plush/mock-art.mjs).
import { n } from './svg.mjs';

// Felt: fibre-fuzzed edges, pillowy inner shading (light upper left, shadow
// lower right, a soft dark rim all round) and a fine two-tone grain. The
// filter reaches `margin` of the shape's box past each side; a stroked shape's
// box leaves its stroke out, so a thin one needs a wider margin.
export function felt(id, { fuzz = 2.4, freq = 0.42, blur = 9, lift = 5, shadow = '#b02d61', shadowAlpha = 0.5, shine = 0.42, rim = 0.22, grain = 0.62, seed = 3, lite = 0.2, dark = 0.18, margin = 0.1 } = {}) {
  return `<filter id="${id}" x="${n(-100 * margin)}%" y="${n(-100 * margin)}%" width="${n(100 + 200 * margin)}%" height="${n(100 + 200 * margin)}%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="2" seed="${seed}" result="fib"/>
<feDisplacementMap in="SourceGraphic" in2="fib" scale="${fuzz}" xChannelSelector="R" yChannelSelector="G" result="fz"/>
<feGaussianBlur in="fz" stdDeviation="${blur}" result="soft"/>
<feOffset in="soft" dx="${n(-lift * 0.8)}" dy="${n(-lift)}" result="up"/>
<feComposite in="fz" in2="up" operator="out" result="lowEdge"/>
<feFlood flood-color="${shadow}" flood-opacity="${shadowAlpha}"/>
<feComposite in2="lowEdge" operator="in" result="shade"/>
<feOffset in="soft" dx="${n(lift * 0.6)}" dy="${n(lift * 0.8)}" result="down"/>
<feComposite in="fz" in2="down" operator="out" result="highEdge"/>
<feFlood flood-color="#fff4f8" flood-opacity="${shine}"/>
<feComposite in2="highEdge" operator="in" result="shine"/>
<feGaussianBlur in="fz" stdDeviation="${n(blur * 0.45)}" result="tight"/>
<feComposite in="fz" in2="tight" operator="out" result="edge"/>
<feFlood flood-color="${shadow}" flood-opacity="${rim}"/>
<feComposite in2="edge" operator="in" result="rimShade"/>
<feTurbulence type="fractalNoise" baseFrequency="${grain}" numOctaves="3" seed="${seed + 7}" result="n"/>
<feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 0.96  0 0 0 0 0.98  0 0 ${n(lite * 7)} 0 ${n(-lite * 4.1)}" result="hi"/>
<feColorMatrix in="n" type="matrix" values="0 0 0 0 0.6  0 0 0 0 0.12  0 0 0 0 0.3  0 ${n(-dark * 7)} 0 0 ${n(dark * 3)}" result="lo"/>
<feMerge result="tex"><feMergeNode in="fz"/><feMergeNode in="rimShade"/><feMergeNode in="shade"/><feMergeNode in="shine"/><feMergeNode in="hi"/><feMergeNode in="lo"/></feMerge>
<feComposite in="tex" in2="fz" operator="in"/>
</filter>`;
}
