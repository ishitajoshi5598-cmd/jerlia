import { describe, expect, it } from "vitest";
import { customerIdFor } from "../lib/customerId";

describe("opaque customer ids", () => {
  it("is stable, case-insensitive and never contains an email", () => {
    expect(customerIdFor("HenilJ3@Gmail.com")).toBe(customerIdFor("henilj3@gmail.com"));
    expect(customerIdFor("henilj3@gmail.com")).toMatch(/^[a-f0-9]{24}$/);
    expect(customerIdFor("henilj3@gmail.com")).not.toContain("@");
    expect(customerIdFor("a@example.com")).not.toBe(customerIdFor("b@example.com"));
  });
});
