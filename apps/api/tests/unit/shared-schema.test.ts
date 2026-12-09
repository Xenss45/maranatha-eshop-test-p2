import { describe, expect, test } from "bun:test";
import { createOrderSchema } from "shared";

const validOrder = {
  customerName: "Pembeli",
  customerEmail: "pembeli@example.com",
  customerPhone: "08123456789",
  shippingAddress: "Jalan Melati nomor 10",
  items: [{ productId: 1, qty: 1 }],
};

describe("createOrderSchema", () => {
  test("rejects invalid email, quantities above 99, and short addresses", () => {
    expect(
      createOrderSchema.safeParse({
        ...validOrder,
        customerEmail: "not-an-email",
      }).success
    ).toBe(false);

    expect(
      createOrderSchema.safeParse({
        ...validOrder,
        items: [{ productId: 1, qty: 100 }],
      }).success
    ).toBe(false);

    expect(
      createOrderSchema.safeParse({
        ...validOrder,
        shippingAddress: "Pendek",
      }).success
    ).toBe(false);
  });

  test("strips client-supplied prices", () => {
    const result = createOrderSchema.safeParse({
      ...validOrder,
      clientPrice: 1,
      items: [{ productId: 1, qty: 2, price: 1, unitPrice: 1 }],
    });

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data).toEqual({
      ...validOrder,
      items: [{ productId: 1, qty: 2 }],
    });
    expect(result.data).not.toHaveProperty("clientPrice");
    expect(result.data.items[0]).not.toHaveProperty("price");
    expect(result.data.items[0]).not.toHaveProperty("unitPrice");
  });
});
