// Records the real app as sharp clips for the video.
// Chrome's screencast gives full-quality frames with timestamps; ffmpeg turns them into constant-30fps MP4s.
// Usage: node scripts/record.mjs [clip ...]   (app must be running, default http://localhost:3217)
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const APP = process.env.APP_URL ?? "http://localhost:3217";
const OUT = fileURLToPath(new URL("../public/clips/", import.meta.url));
const TMP = process.env.TMPDIR_FRAMES ?? join(tmpdir(), "signet-frames");
const CHROME =
  process.env.CHROME ??
  join(homedir(), "Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing");
const W = 1440;
const H = 900;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Smooth, eased scroll so the footage looks deliberate. */
async function glide(page, to, ms = 1400) {
  if (typeof to === "string") {
    const box = await page.locator(to).first().boundingBox();
    to = box ? box.y + (await page.evaluate(() => scrollY)) - 110 : 0;
  }
  await page.evaluate(
    ([target, dur]) =>
      new Promise((done) => {
        const from = scrollY;
        const y = target;
        const t0 = performance.now();
        const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
        const step = (now) => {
          const t = Math.min(1, (now - t0) / dur);
          scrollTo(0, from + (y - from) * ease(t));
          t < 1 ? requestAnimationFrame(step) : done();
        };
        requestAnimationFrame(step);
      }),
    [to, ms],
  );
}

/** Moves a visible fake cursor (headless has none) and clicks. */
async function point(page, selectorOrBox, { click = true, ms = 700 } = {}) {
  const box = typeof selectorOrBox === "string" ? await page.locator(selectorOrBox).first().boundingBox() : selectorOrBox;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.evaluate(
    ([x, y, ms]) => {
      const c = document.getElementById("__cursor");
      c.style.transition = `transform ${ms}ms cubic-bezier(.22,.8,.3,1)`;
      c.style.transform = `translate(${x}px, ${y}px)`;
    },
    [x, y, ms],
  );
  await sleep(ms + 120);
  await page.mouse.move(x, y);
  if (click) {
    await page.evaluate(() => {
      const c = document.getElementById("__cursor");
      c.animate([{ scale: 1 }, { scale: 0.82 }, { scale: 1 }], { duration: 260 });
    });
    await page.mouse.click(x, y);
  }
}

const CURSOR = `
  (() => {
    if (document.getElementById("__cursor")) return;
    const st = document.createElement("style");
    st.textContent = "[data-openui-devtools-root]{display:none!important}";
    document.head.appendChild(st);
    const c = document.createElement("div");
    c.id = "__cursor";
    c.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2l16 9.5-7.2 1.6L9.6 20z" fill="#fff" stroke="#000" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    Object.assign(c.style, { position: "fixed", left: "-4px", top: "-3px", zIndex: 2147483647, pointerEvents: "none", transform: "translate(${W / 2}px, ${H + 60}px)", filter: "drop-shadow(0 2px 4px rgba(0,0,0,.5))" });
    document.documentElement.appendChild(c);
  })();
`;

const CLIPS = {
  /** The hero with the live decoder cycling. */
  async hero(page) {
    await page.goto(APP, { waitUntil: "networkidle" });
    await page.evaluate(CURSOR);
    return async () => {
      await sleep(15500);
    };
  },

  /** Pasting the drainer signature and watching the answer build. */
  async drainer(page) {
    await page.goto(APP, { waitUntil: "networkidle" });
    await page.evaluate(CURSOR);
    return async () => {
      await sleep(600);
      await point(page, "textarea", { click: false });
      await sleep(300);
      await point(page, "button:has-text('./a_drainer_signature')");
      await page.waitForSelector("text=If you sign, you grant", { timeout: 120000 });
      await sleep(3600);
      await glide(page, "text=If you sign, you grant", 1600);
      await sleep(3200);
      await glide(page, "text=Worst case if you sign", 1400);
      await sleep(2600);
    };
  },

  /** Approvals via the command palette, then a revoke. */
  async approvals(page) {
    await page.goto(APP, { waitUntil: "networkidle" });
    await page.evaluate(CURSOR);
    return async () => {
      await sleep(500);
      await page.keyboard.press("Meta+k");
      await sleep(700);
      await page.keyboard.type("approved", { delay: 70 });
      await sleep(500);
      await page.keyboard.press("Enter");
      await page.waitForSelector("button:has-text('Revoke')", { timeout: 90000 });
      await sleep(2600);
      await glide(page, "button:has-text('Revoke')", 1500);
      await sleep(1600);
      await point(page, "button:has-text('Revoke')");
      await sleep(2600);
    };
  },

  /** A swap drawn as a token-flow diagram. */
  async tx(page) {
    await page.goto(APP, { waitUntil: "networkidle" });
    await page.evaluate(CURSOR);
    return async () => {
      await sleep(500);
      await page.keyboard.press("Meta+k");
      await sleep(700);
      await page.keyboard.type("happened", { delay: 70 });
      await sleep(500);
      await page.keyboard.press("Enter");
      await page.waitForSelector("svg text:has-text('Contract')", { timeout: 120000 });
      await sleep(1800);
      await glide(page, "svg:has(text:has-text('Contract'))", 1500);
      await sleep(3600);
    };
  },

  /** The model's whole output: a few lines of OpenUI Lang. */
  async lang(page) {
    await page.goto(APP, { waitUntil: "networkidle" });
    await page.evaluate(CURSOR);
    await page.locator("button:has-text('./a_drainer_signature')").click();
    await page.waitForSelector("text=Facts computed by code", { timeout: 120000 });
    await page.waitForSelector("text=Worst case if you sign", { timeout: 120000 }).catch(() => {});
    await sleep(4000);
    await page.evaluate(() => scrollTo(0, 0));
    return async () => {
      await sleep(500);
      await point(page, "button:has-text('openui lang')");
      await sleep(4200);
      await point(page, "button:has-text('receipts')");
      await sleep(3200);
    };
  },
};

async function record(name) {
  const dir = join(TMP, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });

  const browser = await chromium.launch({ executablePath: CHROME, args: ["--hide-scrollbars", "--force-color-profile=srgb"] });
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, colorScheme: "dark" });
  await ctx.addInitScript(() => localStorage.setItem("theme", "dark"));
  const page = await ctx.newPage();
  const act = await CLIPS[name](page);

  const cdp = await ctx.newCDPSession(page);
  const frames = [];
  let n = 0;
  cdp.on("Page.screencastFrame", async (f) => {
    const file = join(dir, `${String(n++).padStart(5, "0")}.jpg`);
    writeFileSync(file, Buffer.from(f.data, "base64"));
    frames.push({ file, t: f.metadata.timestamp });
    await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: W * 2, maxHeight: H * 2, everyNthFrame: 1 });
  const start = Date.now() / 1000;
  await act();
  const end = Date.now() / 1000;
  await cdp.send("Page.stopScreencast");
  await sleep(200);
  await browser.close();

  // Variable-rate frames → constant 30fps with each frame held until the next.
  const lines = [];
  frames.forEach((f, i) => {
    const next = frames[i + 1]?.t ?? end;
    lines.push(`file '${f.file}'`, `duration ${Math.max(0.001, next - f.t).toFixed(4)}`);
  });
  lines.push(`file '${frames.at(-1).file}'`);
  const list = join(dir, "list.txt");
  writeFileSync(list, lines.join("\n"));
  const out = join(OUT, `${name}.mp4`);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-crf", "14", "-preset", "slow", out]);
  rmSync(dir, { recursive: true, force: true });
  console.log(`${name}: ${frames.length} frames over ${(end - start).toFixed(1)}s → ${out}`);
}

mkdirSync(OUT, { recursive: true });
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CLIPS);
for (const n of names) {
  if (!CLIPS[n]) throw new Error(`unknown clip ${n}`);
  await record(n);
}
if (!existsSync(OUT)) process.exit(1);
