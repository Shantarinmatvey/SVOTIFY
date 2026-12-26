import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { catalog, playable } from "../src/collection.ts";
const b = await chromium.launch({ channel: "chrome" });
try {
  const context = await b.newContext({
    viewport: { width: 390, height: 820 },
    reducedMotion: "reduce",
  });
  const p = await context.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.setDefaultTimeout(5000);
  await p.route("https://**/*", (route) => route.abort());
  await p.route("https://www.youtube.com/iframe_api", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `
window.YT={Player:class {
constructor(el,opts){window.instances=(window.instances||0)+1;window.testPlayer=this;this.opts=opts;this.t=0;el.textContent=opts.videoId;setTimeout(()=>opts.events.onReady({target:this}),10)}
loadVideoById(id){this.opts.videoId=id;this.t=0;this.playVideo()}
getCurrentTime(){return this.t}
getDuration(){return 100}
setVolume(v){this.volume=v}
unMute(){}
seekTo(t){this.t=t}
getPlayerState(){return this.status}
state(data){this.status=data;this.opts.events.onStateChange({target:this,data})}
playVideo(){this.state(1)}
pauseVideo(){this.paused=true;this.state(2)}
destroy(){}
}}
window.onYouTubeIframeAPIReady()
`,
    }),
  );
  const click = (name) =>
    p
      .getByRole("button", { name, exact: true })
      .filter({ visible: true })
      .first()
      .click();
  await p.goto(process.env.PLAYER_TEST_URL || "http://127.0.0.1:4173/");
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await p.waitForFunction(() => Boolean(window.YT?.Player));
  assert.equal(await p.evaluate(() => window.instances ?? 0), 0);
  const count = catalog.filter(playable).length;
  assert.equal(await p.locator("footer").count(), 0);
  await click("Включить волну");
  await p.waitForFunction(() => Boolean(window.testPlayer));
  assert.equal(await p.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
    delete document.hidden;
    return Boolean(window.testPlayer.paused);
  }), false);
  await click("Приостановить волну");
  assert.equal(await p.locator('script[src$="/iframe_api"]').count(), 1);
  await click("Включить волну");
  const seek = p.getByRole("slider", { name: "Перемотка" });
  await p.waitForFunction(
    () => !document.querySelector(".timeline input").disabled,
  );
  await seek.press("End");
  assert.equal(await p.evaluate(() => window.testPlayer.t), 100);

  await click("Показать очередь");
  const titles = () => p.locator(".queueRows strong").allTextContents();
  const before = await titles();
  await click("Обновить очередь");
  const after = await titles();
  assert.equal(after[0], before[0]);
  assert.equal(await p.evaluate(() => window.testPlayer.t), 100);
  assert.deepEqual([...before].sort(), [...after].sort());
  assert.ok(after.slice(1, 6).every((t) => !before.slice(1, 6).includes(t)));
  await click("Закрыть очередь");
  await p.reload();
  await click("Включить волну");
  await click("Показать очередь");
  assert.ok(
    (await titles()).slice(0, 5).every((t) => !after.slice(0, 6).includes(t)),
  );
  await click("Закрыть очередь");
  await p.waitForFunction(
    () => !document.querySelector(".timeline input").disabled,
  );
  await seek.press("Home");
  assert.equal(await p.evaluate(() => window.testPlayer.t), 0);
  const pulse = p.locator(".pulse");
  const animations = () =>
    pulse
      .locator("svg")
      .evaluate((el) => el.getAnimations({ subtree: true }).length);
  assert.ok((await animations()) > 0);
  await p.emulateMedia({ reducedMotion: "no-preference" });
  assert.ok((await animations()) > 0);
  await pulse.click();
  await p.waitForTimeout(360);
  await pulse.click();
  await click("Приостановить волну");
  await p.locator(".pulse:disabled").waitFor();
  assert.equal(await animations(), 0);
  await click("Включить волну");
  const instances = await p.evaluate(() => window.instances);
  const round = [];
  const currentId = await p.evaluate(() => {
    window.testPlayer.t = 100;
    return window.testPlayer.opts.videoId;
  });
  await click("Пауза");
  await p.waitForTimeout(650);
  assert.equal(await p.evaluate(() => window.testPlayer.opts.videoId), currentId);
  await click("Играть");
  await p.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
  });
  for (let i = 0; i < count + 1; i++) {
    await p.waitForFunction(
      (prev) =>
        window.testPlayer?.opts.videoId !== prev &&
        document.querySelector(
          '.wave button[aria-label="Приостановить волну"]',
        ),
      round.at(-1) ?? "",
    );
    round.push(await p.evaluate(() => window.testPlayer.opts.videoId));
    if (i === 3) await p.evaluate(() => delete document.hidden);
    if (i < count) await p.evaluate((index) => {
      const player = window.testPlayer;
      if (index === 0) {
        player.t = 100;
        player.state(2);
      } else if (index === 1) {
        player.t = 100;
        player.status = 0;
      } else player.state(0);
    }, i);
  }
  assert.equal(await p.evaluate(() => window.instances), instances);
  assert.equal(new Set(round.slice(0, count)).size, count);
  assert.notEqual(round[count - 1], round[count]);
  const shuffle = p.getByRole("button", { name: "Перемешать", exact: true });
  await shuffle.click();
  assert.equal(await shuffle.getAttribute("aria-pressed"), "false");
  await shuffle.click();
  assert.equal(await shuffle.getAttribute("aria-pressed"), "true");
  for (const width of [1440, 360]) {
    await p.setViewportSize({ width, height: 820 });
    await click("Слушать: Рыбалка ремиксы");
    await p.locator(".timeline input.fishing:enabled").waitFor();
    await click("Слушать: СВО ремиксы");
    await p.locator(".timeline input:not(.fishing):enabled").waitFor();
  }
  await click("Закрыть видео");
  await click("Все");

  await p.getByLabel("Поиск", { exact: true }).fill("k.i.Z.i");
  assert.equal(await p.locator("article").count(), 1);
  await context.setOffline(true);
  await p.reload();
  await p
    .locator("article")
    .nth(catalog.length - 1)
    .waitFor({ state: "attached" });
  assert.equal(await p.locator("article").count(), catalog.length);
  assert.deepEqual(errors, []);
  console.log("PASS", count);
} finally {
  await b.close();
}
