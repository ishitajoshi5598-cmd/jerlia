import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { slugFromTitle } from "../src/lib/pageSlug.ts";
import { adminParentPath } from "../src/lib/adminHistory.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("a page address is made from its title", () => {
  assert.equal(slugFromTitle("Our Workshop & Team"), "our-workshop-team");
  assert.equal(slugFromTitle("  Café: What’s new?  "), "cafe-whats-new");
  assert.equal(slugFromTitle("!!!"), "");
  for (const title of ["a".repeat(79) + " bcd", "x -- y"]) {
    assert.match(slugFromTitle(title), /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  }
});

test("Back goes from a page to the list, then to Settings", () => {
  assert.equal(adminParentPath("/admin/settings/pages/4"), "/admin/settings/pages");
  assert.equal(adminParentPath("/admin/settings/pages"), "/admin/settings");
  assert.equal(adminParentPath("/admin/settings"), "/admin");
});

test("page text and detail boxes are never rendered as HTML", () => {
  for (const file of [
    "src/components/PageText.tsx",
    "src/pages/CustomPage.tsx",
    "src/components/RingFacts.tsx",
  ]) {
    assert.doesNotMatch(read(file), /dangerouslySetInnerHTML/, file);
  }
});
