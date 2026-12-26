import { test } from "node:test";
import assert from "node:assert/strict";
import { catalog, playable, externalOnly } from "../src/collection.ts";
import { normalize, unsafe } from "../src/data.ts";
test("Unique IDs and titles", () => {
  assert.equal(new Set(catalog.map((t) => t.id)).size, catalog.length);
  assert.equal(
    new Set(catalog.map((t) => normalize(t.title))).size,
    catalog.length,
  );
  assert.ok(catalog.every((t) => /^[\w-]{11}$/.test(t.id) && !unsafe(t.title)));
  assert.equal(
    catalog.filter(playable).length,
    catalog.length - externalOnly.size,
  );
});
