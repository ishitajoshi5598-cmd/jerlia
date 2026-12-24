import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (relativePath) => readFileSync(join(root, relativePath), "utf8");

test("admin back never leaves /admin and has a parent for every workspace", () => {
  const src = read("src/lib/adminHistory.ts");

  // Only admin paths are stored, so Back can never leave the admin area.
  assert.match(src, /path\.startsWith\("\/admin"\)/);

  // Sensible parents for each workspace.
  assert.match(src, /return "\/admin\/orders";/);
  assert.match(src, /return "\/admin\/products";/);
  assert.match(src, /return "\/admin\/customers";/);
  assert.match(src, /return "\/admin\/policies";/);
  assert.match(src, /return "\/admin";/);

  // Back prefers the previous admin page (filter state lives in the URL).
  assert.match(src, /fromHistory: true/);
  assert.match(src, /adminParentPath\(current\)/);
});

test("admin shell wires the back control, leave guard and URL history", () => {
  const shell = read("src/components/AdminShell.tsx");
  assert.match(shell, /recordAdminPath\(location\.pathname \+ location\.search\)/);
  assert.match(shell, /confirmLeave\(\(\) => navigate\(target\.to\)\)/);
  assert.match(shell, /location\.pathname !== "\/admin"/);

  const leave = read("src/lib/adminLeave.tsx");
  assert.match(leave, /Leave without saving\?/);
  assert.match(leave, /beforeunload/);
  assert.match(leave, /popstate/);

  const orders = read("src/pages/admin/AdminOrdersPage.tsx");
  assert.match(orders, /setSearchParams\(next, \{ replace: true \}\)/);
});

test("editors register with the unsaved-changes guard", () => {
  for (const page of [
    "src/pages/admin/AdminProductFormPage.tsx",
    "src/pages/admin/AdminHomePage.tsx",
    "src/pages/admin/AdminSettingsPage.tsx",
    "src/pages/admin/AdminPolicyEditPage.tsx",
    "src/pages/admin/AdminPageEditPage.tsx",
  ]) {
    const source = read(page);
    assert.match(source, /useUnsavedChanges\(/, `${page} should use the leave guard`);
  }
});
