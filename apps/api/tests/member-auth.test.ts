import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import {
  buildTestApp as buildApp,
  setupTestDb,
  getTestPool,
  teardownTestDb,
  resetToSeed,
} from "./setup";
import { memberToken, MEMBER_COOKIE } from "../src/lib/member-session";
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

describe("member auth", () => {
  test("register -> 201 + auto-login cookie", async () => {
    const app = buildApp({ pool, env });
    const email = `budi-${crypto.randomUUID()}@test.dev`;
    const res = await app.request("/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Budi", email, password: "rahasia" }),
    });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { id: number; name: string };
    expect(body.name).toBe("Budi");
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain(`${MEMBER_COOKIE}=`);
    expect(cookie.toLowerCase()).toContain("httponly");

    // email yang sama tidak bisa didaftarkan lagi
    const dup = await app.request("/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Lagi", email, password: "rahasia" }),
    });
    expect(dup.status).toBe(409);
    const dupBody = (await dup.json()) as { error: string };
    expect(dupBody.error).toBe("EMAIL_TAKEN");
  });

  test("register short password -> 400", async () => {
    const app = buildApp({ pool, env });
    const res = await app.request("/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Pendek", email: "p@test.dev", password: "12345" }),
    });
    expect(res.status).toBe(400);
  });

  test("login correct -> 200 + cookie", async () => {
    const app = buildApp({ pool, env });
    const res = await app.request("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "demo@maranatha.dev", password: "demo1234" }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { name: string };
    expect(body.name).toBe("Member Demo");
    expect(res.headers.get("set-cookie")).toContain(`${MEMBER_COOKIE}=`);
  });

  test("login wrong password -> 401", async () => {
    const app = buildApp({ pool, env });
    const res = await app.request("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "demo@maranatha.dev", password: "salah" }),
    });
    expect(res.status).toBe(401);
  });

  test("me without cookie -> 401; with cookie -> profile", async () => {
    const demoId = await resetToSeed();
    const app = buildApp({ pool, env });
    const noCookie = await app.request("/api/auth/me");
    expect(noCookie.status).toBe(401);

    const res = await app.request("/api/auth/me", {
      headers: { cookie: `${MEMBER_COOKIE}=${memberToken(env.adminSessionSecret, demoId)}` },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { id: number; name: string };
    expect(body.id).toBe(demoId);
    expect(body.name).toBe("Member Demo");
  });

  test("logout clears cookie", async () => {
    const app = buildApp({ pool, env });
    const res = await app.request("/api/auth/logout", { method: "POST" });
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toContain(`${MEMBER_COOKIE}=;`);
  });
});
