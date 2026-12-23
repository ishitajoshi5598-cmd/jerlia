import { afterEach, describe, expect, it } from "vitest";
import { isSiteIndexable } from "../lib/siteIndexable";

const previous = process.env.SITE_INDEXABLE;

describe("SITE_INDEXABLE flag", () => {
  afterEach(() => {
    if (previous === undefined) delete process.env.SITE_INDEXABLE;
    else process.env.SITE_INDEXABLE = previous;
  });

  it("defaults to false (demo mode keeps the site noindex)", () => {
    delete process.env.SITE_INDEXABLE;
    expect(isSiteIndexable()).toBe(false);
  });

  it("is only true when explicitly enabled", () => {
    process.env.SITE_INDEXABLE = "false";
    expect(isSiteIndexable()).toBe(false);
    process.env.SITE_INDEXABLE = "0";
    expect(isSiteIndexable()).toBe(false);
    process.env.SITE_INDEXABLE = "true";
    expect(isSiteIndexable()).toBe(true);
    process.env.SITE_INDEXABLE = " TRUE ";
    expect(isSiteIndexable()).toBe(true);
  });
});
