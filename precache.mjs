import { readFile, writeFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
const files = (await readdir("dist/assets")).map((file) => "./assets/" + file);
const worker = await readFile("dist/sw.js", "utf8");
const hash = createHash("sha256")
  .update(worker)
  .update(JSON.stringify(files))
  .update(await readFile("dist/index.html"))
  .digest("hex")
  .slice(0, 12);
await writeFile(
  "dist/sw.js",
  worker
    .replace(
      "const ASSETS = [];",
      "const ASSETS = " + JSON.stringify(files) + ";",
    )
    .replace("svotify-shell-v1", "svotify-shell-" + hash),
);
