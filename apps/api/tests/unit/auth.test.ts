import { describe, expect, test } from "bun:test";
import { adminPasswordMatches, adminToken } from "../../src/lib/auth";

describe("admin auth helpers", () => {
  test("adminToken is stable for the same secret and changes for a different secret", () => {
    expect(adminToken("secret-a")).toBe(adminToken("secret-a"));
    expect(adminToken("secret-a")).not.toBe(adminToken("secret-b"));
  });

  test("adminPasswordMatches accepts equal passwords and rejects mismatches", () => {
    expect(adminPasswordMatches("correct horse", "correct horse")).toBe(true);
    expect(adminPasswordMatches("wrong horse", "correct horse")).toBe(false);
  });

  test("adminPasswordMatches safely rejects different byte lengths", () => {
    expect(adminPasswordMatches("", "secret")).toBe(false);
    expect(adminPasswordMatches("secret-long", "secret")).toBe(false);
  });
});
