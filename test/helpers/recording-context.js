/**
 * A canvas context that records what the renderer asks of it, so a test can
 * assert on draw order and transforms without a real canvas.
 */
export function recordingContext({ scale = 1 } = {}) {
  const calls = [];
  const gradient = { addColorStop: (...args) => calls.push({ name: 'addColorStop', args }) };
  const ctx = new Proxy(
    {},
    {
      get(_target, name) {
        if (name === 'createLinearGradient' || name === 'createRadialGradient' || name === 'createConicGradient') {
          return (...args) => {
            calls.push({ name, args });
            return gradient;
          };
        }
        if (name === 'getTransform') {
          return () => ({ a: scale, b: 0, c: 0, d: scale, e: 0, f: 0 });
        }
        if (name === 'measureText') return () => ({ width: 0 });
        if (name === 'canvas') return null;
        return (...args) => calls.push({ name, args });
      },
      set(_target, name, value) {
        calls.push({ name: `set:${String(name)}`, args: [value] });
        return true;
      },
    },
  );
  return { ctx, calls };
}
