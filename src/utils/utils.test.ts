import { describe, expect, it } from "vitest";
import { generateFriendlyName, generateRandomMac } from "./utils";

describe("generateRandomMac", () => {
  it("returns a MAC with the fixed AA:AA:AA prefix and 3 random bytes", () => {
    const mac = generateRandomMac();
    expect(mac).toMatch(/^AA:AA:AA(:[0-9A-F]{2}){3}$/);
  });

  it("is random", () => {
    const macs = new Set(Array.from({ length: 20 }, generateRandomMac));
    expect(macs.size).toBeGreaterThan(1);
  });
});

describe("generateFriendlyName", () => {
  it("uses the last 4 hex digits of the MAC", () => {
    expect(generateFriendlyName("AA:AA:AA:12:ab:CD")).toBe("Browser-ABCD");
  });
});
