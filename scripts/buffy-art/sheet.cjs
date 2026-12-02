'use strict';
// Dev-only review sheets and frame-cost probe. Not packaged.
//   npm run art:sheet -- --sheet <name> [--scale n] [--no-cache] [--out file]
//   npm run art:sheet -- --perf --seconds 10 --scale n [--no-cache]
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { app, BrowserWindow } = require('electron');

const ROOT = path.resolve(__dirname, '..', '..');
const COLUMNS = { faces: 6, icon: 1 };

function parseArgs(argv) {
  const args = { sheet: null, scale: 1, cache: true, out: null, perf: false, seconds: 10 };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--sheet') args.sheet = argv[++i];
    else if (arg === '--scale') args.scale = Number(argv[++i]);
    else if (arg === '--out') args.out = argv[++i];
    else if (arg === '--seconds') args.seconds = Number(argv[++i]);
    else if (arg === '--no-cache') args.cache = false;
    else if (arg === '--perf') args.perf = true;
  }
  return args;
}

const round = (n) => Math.round(n * 100) / 100;

async function run(args) {
  const { sheetCells, perfCell, SHEET_NAMES } = await import(pathToFileURL(path.join(__dirname, 'sheets.mjs')).href);
  if (!args.perf && !SHEET_NAMES.includes(args.sheet)) {
    throw new Error(`Pass --sheet <${SHEET_NAMES.join('|')}> or --perf`);
  }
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
      const metric = app.getAppMetrics().find((m) => m.pid === pid);
      if (metric) samples.push(metric.cpu.percentCPUUsage);
    }, 1000);
    const result = await wc.executeJavaScript(`runPerf(${JSON.stringify(cell)}, ${args.seconds})`);
    clearInterval(timer);
    const cpu = samples.length > 1 ? samples.slice(1) : samples; // the first sample has no interval behind it
    const mean = cpu.length ? cpu.reduce((a, b) => a + b, 0) / cpu.length : 0;
    console.log(
      JSON.stringify({
        scale: args.scale,
        cache: args.cache,
        medianMs: round(result.medianMs),
        p95Ms: round(result.p95Ms),
        cpuPercent: round(mean),
      }),
    );
    return;
  }

  const cells = sheetCells(args.sheet, { manifest, expressions });
  if (!cells.length) console.log('no cells');
  const size = await wc.executeJavaScript(
    `renderSheet(${JSON.stringify(cells)}, ${JSON.stringify({ columns: COLUMNS[args.sheet] || 5, scale: args.scale })})`,
  );
  // capturePage() on a hidden offscreen window returned only the page background, so the PNG
  // is the sheet canvas's own pixels, handed back by the page.
  const out = path.resolve(args.out || path.join(ROOT, 'artifacts', 'sheets', `${args.sheet}.png`));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, Buffer.from(size.png.replace(/^data:image\/png;base64,/, ''), 'base64'));
  console.log(out);
}

app.commandLine.appendSwitch('force-device-scale-factor', '1');
app.whenReady().then(async () => {
  try {
    await run(parseArgs(process.argv.slice(2)));
    app.exit(0);
  } catch (error) {
    console.error(error.message || error);
    app.exit(1);
  }
});
