import { describe, expect, test } from "bun:test";
import { Hono } from "hono";
import type { Env } from "../../src/env";
import {
  MEMBER_COOKIE,
  memberIdFromCookie,
  memberToken,
} from "../../src/lib/member-session";

const env: Env = {
  adminPassword: "admin",
  adminSessionSecret: "test-secret",
  shippingFlatFee: 0,
  bankName: "BCA",
  bankAccountNumber: "123",
  bankAccountHolder: "Test",
  s3Bucket: "test",
  s3Region: "us-east-1",
  s3PublicBaseUrl: "http://localhost:9000/test",
  awsAccessKeyId: "test",
  awsSecretAccessKey: "test",
};

function appWithMemberId() {
  const app = new Hono();
  app.get("/", (c) => c.json({ memberId: memberIdFromCookie(c, env) }));
  return app;
}

describe("member session helpers", () => {
  test("memberToken is stable for the same secret and id", () => {
    expect(memberToken("secret", 42)).toBe(memberToken("secret", 42));
    expect(memberToken("other", 42)).not.toBe(memberToken("secret", 42));
    expect(memberToken("secret", 43)).not.toBe(memberToken("secret", 42));
  });

  test("memberIdFromCookie resolves a valid cookie", async () => {
    const app = appWithMemberId();
    const response = await app.request("/", {
      headers: {
        cookie: `${MEMBER_COOKIE}=${memberToken(env.adminSessionSecret, 42)}`,
      },
    });

    expect(await response.json()).toEqual({ memberId: 42 });
  });

  test("memberIdFromCookie returns null for a missing or invalid cookie", async () => {
    const app = appWithMemberId();
    const missingCookie = await app.request("/");
    const invalidCookie = await app.request("/", {
      headers: { cookie: `${MEMBER_COOKIE}=invalid-token` },
    });

    expect(await missingCookie.json()).toEqual({ memberId: null });
    expect(await invalidCookie.json()).toEqual({ memberId: null });
  });
});
