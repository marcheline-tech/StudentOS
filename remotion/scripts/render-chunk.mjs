import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition, openBrowser } from "@remotion/renderer";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Args: <outPath> <startFrame> <endFrame>
const outPath = process.argv[2];
const startFrame = parseInt(process.argv[3], 10);
const endFrame = parseInt(process.argv[4], 10);

if (!outPath || Number.isNaN(startFrame) || Number.isNaN(endFrame)) {
  console.error("Usage: node render-chunk.mjs <outPath> <startFrame> <endFrame>");
  process.exit(1);
}

const bundled = await bundle({
  entryPoint: path.resolve(__dirname, "../src/index.ts"),
  webpackOverride: (config) => config,
});

const browser = await openBrowser("chrome", {
  browserExecutable: process.env.PUPPETEER_EXECUTABLE_PATH ?? "/bin/chromium",
  chromiumOptions: {
    args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"],
  },
  chromeMode: "chrome-for-testing",
});

const composition = await selectComposition({
  serveUrl: bundled,
  id: "main",
  puppeteerInstance: browser,
});

console.log(`Chunk ${startFrame}-${endFrame} of ${composition.durationInFrames} -> ${outPath}`);

await renderMedia({
  composition,
  serveUrl: bundled,
  codec: "h264",
  outputLocation: outPath,
  puppeteerInstance: browser,
  muted: true,
  concurrency: 2,
  frameRange: [startFrame, endFrame],
  onProgress: ({ progress }) => {
    const pct = Math.round(progress * 100);
    if (pct % 20 === 0) process.stdout.write(`\r${pct}%`);
  },
});

await browser.close({ silent: false });
console.log(`\nChunk done: ${outPath}`);
