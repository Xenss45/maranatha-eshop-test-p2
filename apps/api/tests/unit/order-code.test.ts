import { describe, expect, test } from "bun:test";
import { generateOrderCode } from "../../src/lib/order-code";

describe("generateOrderCode", () => {
  test("returns an ORD code with eight allowed characters", () => {
    for (let i = 0; i < 500; i++) {
      expect(generateOrderCode()).toMatch(
        /^ORD-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/
      );
    }
  });
});
