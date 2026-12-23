import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  VARIANT_WIDTHS,
  isUploadImage,
  uploadSrcSet,
  uploadVariantUrl,
} from "../src/lib/responsiveImage.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (relativePath) => readFileSync(join(root, relativePath), "utf8");

test("srcset lists every generated width for uploaded images", () => {
  assert.deepEqual([...VARIANT_WIDTHS], [400, 800, 1200, 1600]);

  assert.equal(
    uploadSrcSet("/uploads/ring.jpg", "webp"),
    "/uploads/ring-400w.webp 400w, /uploads/ring-800w.webp 800w, /uploads/ring-1200w.webp 1200w, /uploads/ring-1600w.webp 1600w"
  );
  assert.equal(
    uploadSrcSet("/uploads/ring.png", "jpg"),
    "/uploads/ring-400w.jpg 400w, /uploads/ring-800w.jpg 800w, /uploads/ring-1200w.jpg 1200w, /uploads/ring-1600w.jpg 1600w"
  );
  assert.equal(uploadVariantUrl("/uploads/ring.jpg", 400, "webp"), "/uploads/ring-400w.webp");
  assert.equal(uploadVariantUrl("/uploads/ring.jpg", 1600, "jpg"), "/uploads/ring-1600w.jpg");
});

test("non-upload sources stay plain images", () => {
  for (const src of [
    "https://cdn.example.com/a.jpg",
    "/favicon.svg",
    "/uploads/clip.mp4",
    "/images/static.jpg",
  ]) {
    assert.equal(isUploadImage(src), false, src);
    assert.equal(uploadSrcSet(src, "webp"), null, src);
  }
});

test("ResponsiveImage renders picture/source markup with sizes and dimensions", () => {
  const source = read("src/components/ResponsiveImage.tsx");
  assert.match(source, /<picture/);
  assert.match(source, /<source type="image\/webp" srcSet={webpSet} sizes={sizes}/);
  assert.match(source, /srcSet={jpgSet}/);
  assert.match(source, /src={uploadVariantUrl\(src, 800, "jpg"\)}/);
  assert.match(source, /width={width}/);
  assert.match(source, /height={height}/);
  assert.match(source, /loading={loading}/);
  assert.match(source, /fetchpriority: fetchPriority/);
});

test("the hero stays eager and high priority; other home images lazy-load", () => {
  const sections = read("src/components/HomeSections.tsx");
  assert.match(sections, /loading={index === 0 \? "eager" : "lazy"}/);
  assert.match(sections, /fetchPriority={index === 0 \? "high" : undefined}/);

  const html = read("index.html");
  assert.match(html, /rel="preload"[\s\S]*?imagesrcset=/);
  assert.match(html, /imagesizes="\(min-width: 1024px\) 460px, \(min-width: 640px\) 400px, 90vw"/);
  assert.match(html, /fetchpriority="high"/);
});
