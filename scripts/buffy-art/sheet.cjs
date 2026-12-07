'use strict';
// Dev-only review sheets and frame-cost probe. Not packaged.
//   npm run art:sheet -- --sheet <name> [--scale n] [--no-cache] [--out file]
//   npm run art:sheet -- --sheet outfits --pose <name>   every outfit over that pose, not idle
//   npm run art:sheet -- --perf --seconds 10 --scale n [--no-cache] [--gpu]
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { app, BrowserWindow } = require('electron');

const ROOT = path.resolve(__dirname, '..', '..');
const COLUMNS = { faces: 6, icon: 1 };
// What each option that takes a value expects after it.
const NEEDS = { '--sheet': 'a sheet name', '--pose': 'a pose name', '--scale': 'a number', '--out': 'a file', '--seconds': 'a number' };

function parseArgs(argv) {
  const args = { sheet: null, pose: null, scale: 1, cache: true, out: null, perf: false, seconds: 10, gpu: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    // The option's value: the next argument, which must be there and not be another option.
    const value = () => {
      const next = argv[++i];
      if (next === undefined || next.startsWith('--')) throw new Error(`${arg} needs ${NEEDS[arg]} after it`);
      return next;
    };
    if (arg === '--sheet') args.sheet = value();
    else if (arg === '--pose') args.pose = value();
    else if (arg === '--scale') args.scale = Number(value());
    else if (arg === '--out') args.out = value();
    else if (arg === '--seconds') args.seconds = Number(value());
    else if (arg === '--no-cache') args.cache = false;
    else if (arg === '--perf') args.perf = true;
    else if (arg === '--gpu') args.gpu = true;
  }
  return args;
}

const round = (n) => Math.round(n * 100) / 100;

async function run(args) {
  const { sheetCells, perfCell, SHEET_NAMES } = await import(pathToFileURL(path.join(__dirname, 'sheets.mjs')).href);
  if (!args.perf && !SHEET_NAMES.includes(args.sheet)) {
    throw new Error(`Pass --sheet <${SHEET_NAMES.join('|')}> or --perf`);
  }
  if (args.pose && (args.perf || args.sheet !== 'outfits')) throw new Error('--pose goes with --sheet outfits');
  const win = new BrowserWindow({
    show: false,
    width: 1200,
    height: 800,
    useContentSize: true,
    webPreferences: { offscreen: true, backgroundThrottling: false },
  });
  const query = args.cache ? '' : '?cache=off';
  await win.loadURL(pathToFileURL(path.join(__dirname, 'sheet.html')).href + query);
  const wc = win.webContents;
  const { manifest, expressions } = await wc.executeJavaScript(
    '({ manifest: BUFFY_MANIFEST, expressions: (globalThis.BuffyPixelFace && BuffyPixelFace.EXPRESSIONS) || {} })',
  );

  if (args.perf) {
    const cell = perfCell(manifest, args.scale);
    const samples = [];
    const pid = wc.getOSProcessId();
    const timer = setInterval(() => {
      const metrics = app.getAppMetrics();
      const sum = (list) => list.reduce((total, m) => total + m.cpu.percentCPUUsage, 0);
      samples.push({
        all: sum(metrics),
        renderer: sum(metrics.filter((m) => m.pid === pid)),
        gpu: sum(metrics.filter((m) => m.type === 'GPU')),
        // workingSetSize is in KB; the renderer's bitmaps are what the cache costs.
        memory: metrics.filter((m) => m.pid === pid).reduce((total, m) => total + (m.memory?.workingSetSize || 0), 0) / 1024,
      });
    }, 1000);
    const result = await wc.executeJavaScript(`runPerf(${JSON.stringify(cell)}, ${args.seconds})`);
    clearInterval(timer);
    const kept = samples.length > 1 ? samples.slice(1) : samples; // skip the first second as warm-up
    const mean = (key) => (kept.length ? kept.reduce((a, s) => a + s[key], 0) / kept.length : 0);
    const fps = result.frames / args.seconds;
    if (fps < 50) console.error(`warning: ${round(fps)} fps is below 50; the run was throttled and means little`);
    console.log(
      JSON.stringify({
        scale: args.scale,
        cache: args.cache,
        gpu: args.gpu,
        fps: round(fps),
        medianMs: round(result.medianMs),
        p95Ms: round(result.p95Ms),
        cpuPercent: round(mean('all')),
        rendererCpuPercent: round(mean('renderer')),
        gpuCpuPercent: round(mean('gpu')),
        rendererMemoryMB: round(mean('memory')),
      }),
    );
    return;
  }

  const cells = sheetCells(args.sheet, { manifest, expressions, pose: args.pose });
  if (!cells.length) console.log('no cells');
  const size = await wc.executeJavaScript(
    `renderSheet(${JSON.stringify(cells)}, ${JSON.stringify({ columns: COLUMNS[args.sheet] || 5, scale: args.scale })})`,
  );
  // capturePage() on a hidden offscreen window returned only the page background, so the PNG
  // is the sheet canvas's own pixels, handed back by the page.
  const name = args.pose ? `${args.sheet}-${args.pose}` : args.sheet;
  const out = path.resolve(args.out || path.join(ROOT, 'artifacts', 'sheets', `${name}.png`));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, Buffer.from(size.png.replace(/^data:image\/png;base64,/, ''), 'base64'));
  console.log(out);
}

let cliArgs;
try {
  cliArgs = parseArgs(process.argv.slice(2));
} catch (error) {
  // Before anything is drawn, so a mistyped command never writes over a sheet.
  console.error(error.message);
  process.exit(1);
}
// Perf runs go through the CPU rasteriser so filters and compositing show up in the numbers.
if (cliArgs.perf && !cliArgs.gpu) app.disableHardwareAcceleration();
app.commandLine.appendSwitch('force-device-scale-factor', '1');
app.whenReady().then(async () => {
  try {
    await run(cliArgs);
    app.exit(0);
  } catch (error) {
    console.error(error.message || error);
    app.exit(1);
  }
});
