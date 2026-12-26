import { chromium } from "playwright-core";
import { collections } from "../src/collection.ts";
const ids = collections.flatMap(([, items]) => items.map(([id]) => id));
const browser = await chromium.launch({ channel: "chrome" });
try {
  const context = await browser.newContext({ serviceWorkers: "block" });
  await context.route("**/*", (route) => {
    const request = route.request(),
      u = new URL(request.url());
    if (
      request.resourceType() === "media" ||
      u.hostname.endsWith("googlevideo.com") ||
      u.pathname.includes("videoplayback")
    )
      return route.abort();
    return route.continue();
  });
  const pending = process.argv.length > 2 ? process.argv.slice(2) : ids;
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      const page = await context.newPage();
      await page.goto("http://127.0.0.1:4173/", {
        waitUntil: "domcontentloaded",
      });
      await page.addScriptTag({ url: "https://www.youtube.com/iframe_api" });
      await page.waitForFunction(() => window.YT?.Player);
      while (pending.length) {
        const id = pending.shift();
        const state = await page.evaluate(
          (id) =>
            new Promise((resolve) => {
              const div = document.createElement("div");
              document.body.prepend(div);
              let player, timer;
              const finish = (s) => {
                clearTimeout(timer);
                resolve([
                  s,
                  player?.getVideoData?.()?.title,
                  player?.getDuration?.(),
                ]);
              };
              timer = setTimeout(() => finish("timeout"), 13000);
              player = new YT.Player(div, {
                width: 480,
                height: 270,
                videoId: id,
                playerVars: { autoplay: 0, origin: location.origin },
                events: {
                  onReady: () => {
                    clearTimeout(timer);
                    timer = setTimeout(
                      () =>
                        finish(
                          player.getVideoData()?.title
                            ? "metadata-ready"
                            : "no-title",
                        ),
                      1200,
                    );
                  },
                  onError: (e) => finish("error-" + e.data),
                },
              });
            }),
          id,
        );
        const iframe = page.frames().find((f) => f.url().includes("/embed/"));
        console.log(
          id,
          state,
          state[0] === "metadata-ready"
            ? ""
            : await iframe
                ?.locator("body")
                .innerText({ timeout: 2000 })
                .catch(() => ""),
        );
        await page.evaluate(() => document.querySelector("iframe")?.remove());
      }
    }),
  );
} finally {
  await browser.close();
}
