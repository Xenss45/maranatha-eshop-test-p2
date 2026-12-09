import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import {
  buildTestApp as buildApp,
  setupTestDb,
  getTestPool,
  teardownTestDb,
} from "./setup";
import { adminToken, ADMIN_COOKIE } from "../src/lib/auth";
import type { Env } from "../src/env";

let pool: ReturnType<typeof getTestPool>;

beforeAll(async () => {
  await setupTestDb();
  pool = getTestPool();
});

afterAll(async () => {
  await teardownTestDb();
});

const env: Env = {
  adminPassword: "secret-admin",
  adminSessionSecret: "test-secret",
  shippingFlatFee: 15000,
  bankName: "BCA",
  bankAccountNumber: "1234567890",
  bankAccountHolder: "PT Test",
  s3Bucket: "maranatha",
  s3Region: "us-east-1",
  s3PublicBaseUrl: "http://localhost:9000/maranatha",
  awsAccessKeyId: "test",
  awsSecretAccessKey: "test",
};

describe("admin auth", () => {
  test("wrong password -> 401 without cookie", async () => {
    const app = buildApp({ pool, env });
    const res = await app.request("/api/admin/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: "wrong" }),
    });
    expect(res.status).toBe(401);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("WRONG_PASSWORD");
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  test("correct password -> 200 with HttpOnly SameSite cookie", async () => {
    const app = buildApp({ pool, env });
    const res = await app.request("/api/admin/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: "secret-admin" }),
    });
    expect(res.status).toBe(200);
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain(`${ADMIN_COOKIE}=` + adminToken(env.adminSessionSecret));
    expect(cookie.toLowerCase()).toContain("httponly");
    expect(cookie).toContain("SameSite=Lax");
  });

  test("protected endpoint 401 without cookie", async () => {
    const app = buildApp({ pool, env });
    const res = await app.request("/api/admin/me");
    expect(res.status).toBe(401);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("UNAUTHORIZED");
  });

  test("protected endpoint 200 with valid cookie", async () => {
    const app = buildApp({ pool, env });
    const res = await app.request("/api/admin/me", {
      headers: { cookie: `${ADMIN_COOKIE}=${adminToken(env.adminSessionSecret)}` },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { role: string };
    expect(body.role).toBe("admin");
  });

  test("token from different secret -> 401", async () => {
    const app = buildApp({ pool, env });
    const res = await app.request("/api/admin/me", {
      headers: { cookie: `${ADMIN_COOKIE}=${adminToken("other-secret")}` },
    });
    expect(res.status).toBe(401);
  });

  test("logout clears the cookie", async () => {
    const app = buildApp({ pool, env });
    const res = await app.request("/api/admin/logout", { method: "POST" });
    expect(res.status).toBe(200);
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain(`${ADMIN_COOKIE}=;`);
    expect(cookie.toLowerCase()).toContain("max-age=0");
  });
});
