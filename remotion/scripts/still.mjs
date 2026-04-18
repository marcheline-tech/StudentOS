import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition, openBrowser } from "@remotion/renderer";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const frames = process.argv.slice(2).map((f) => parseInt(f, 10)).filter((n) => !isNaN(n));
if (frames.length === 0) frames.push(30, 120, 240, 350, 430);

const bundled = await bundle({
  entryPoint: path.resolve(__dirname, "../src/index.ts"),
  webpackOverride: (c) => c,
});

const browser = await openBrowser("chrome", {
  browserExecutable: process.env.PUPPETEER_EXECUTABLE_PATH ?? "/bin/chromium",
  chromiumOptions: { args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"] },
  chromeMode: "chrome-for-testing",
});

const composition = await selectComposition({ serveUrl: bundled, id: "main", puppeteerInstance: browser });

for (const f of frames) {
  const out = `/tmp/frame-${f}.png`;
  await renderStill({
    composition,
    serveUrl: bundled,
    output: out,
    frame: f,
    puppeteerInstance: browser,
    overwrite: true,
  });
  console.log("rendered", out);
}

await browser.close({ silent: false });
