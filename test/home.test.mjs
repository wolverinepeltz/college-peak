import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

test("home.json lists only surveys that exist", () => {
  const home = JSON.parse(readFileSync(new URL("../docs/home.json", import.meta.url), "utf8"));
  assert.ok(home.surveys.length > 0);
  for (const s of home.surveys) {
    const m = /^(\?s=|priorities\.html\?s=)([a-z0-9-]+)$/.exec(s.link);
    assert.ok(m, `bad link ${s.link}`);
    const dir = m[1] === "?s=" ? "surveys" : "priorities";
    assert.ok(existsSync(new URL(`../docs/${dir}/${m[2]}.json`, import.meta.url)), `missing file for ${s.link}`);
    assert.ok(!/code=/i.test(s.link), "no access codes on the home page");
  }
});
