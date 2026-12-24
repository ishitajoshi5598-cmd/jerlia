import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const botPatterns = [...read("nginx/preview-bots.conf").matchAll(/^\s*~\*(\S+) 1;/gm)].map(
  (match) => new RegExp(match[1], "i")
);
const isPreviewBot = (userAgent) => botPatterns.some((pattern) => pattern.test(userAgent));

test("social preview bots get the server-rendered preview", () => {
  for (const userAgent of [
    "WhatsApp/2.23.20.0",
    "facebookexternalhit/1.1",
    "Twitterbot/1.0",
    "LinkedInBot/1.0",
    "Slackbot-LinkExpanding 1.0",
    "TelegramBot (like TwitterBot)",
    "Mozilla/5.0 (compatible; Discordbot/2.0)",
  ]) {
    assert.equal(isPreviewBot(userAgent), true, userAgent);
  }
});

test("search engines and shoppers get the full site", () => {
  for (const userAgent of [
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    "Mozilla/5.0 (Macintosh) Applebot/0.1",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0 Safari/537.36",
  ]) {
    assert.equal(isPreviewBot(userAgent), false, userAgent);
  }
});

test("the bot map survives the HTTPS overlay, which replaces default.conf", () => {
  assert.doesNotMatch(read("nginx/default.conf"), /preview_bot/);
  assert.match(
    read("Dockerfile"),
    /COPY nginx\/preview-bots\.conf \/etc\/nginx\/conf\.d\/preview-bots\.conf/
  );
});
