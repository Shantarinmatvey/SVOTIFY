import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize, score } from "../src/data.ts";
test("Local search and aliases", () => {
  assert.equal(normalize("  Ёж — ТЕСТ "), "еж тест");
  assert.ok(score("CBOфимов — SVO remix", "СВОфимов ремикс") > 0);
  assert.ok(
    score("тест запись", "тест запись") > score("запись тест", "тест запись"),
  );
});
