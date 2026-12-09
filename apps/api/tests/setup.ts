import type { Pool } from "mysql2/promise";
import { createPool } from "mysql2/promise";
import type { RowDataPacket } from "mysql2";
import { buildApp } from "../src/app";
import type { AdminProductDeps } from "../src/routes/admin-products";
import type { UploadPresigner } from "../src/lib/s3";
import { runMigrations } from "../src/db/migrate";
import { seed } from "../src/seed";

export const TEST_URL = "mysql://root:root@localhost:3308/maranatha_test";

export type TestRow<T extends object> = RowDataPacket & T;

type TestAppDeps = Omit<AdminProductDeps, "uploads"> & {
  uploads?: UploadPresigner;
};

const unexpectedUploadPresigner: UploadPresigner = {
  async createPresignedUpload() {
    throw new Error("No upload presigner was provided to buildTestApp");
  },
};

export function buildTestApp(deps: TestAppDeps) {
  return buildApp({
    ...deps,
    uploads: deps.uploads ?? unexpectedUploadPresigner,
  });
}

let pool: Pool;

export async function setupTestDb() {
  process.env.DATABASE_URL = TEST_URL;
  await runMigrations();
  await seed();
  pool = createPool({ uri: TEST_URL, allowPublicKeyRetrieval: true });
}

export function getTestPool(): Pool {
  if (!pool) throw new Error("setupTestDb not called");
  return pool;
}

/** Reset semua tabel ke kondisi seed; return id member demo. */
export async function resetToSeed(): Promise<number> {
  await pool.query("DELETE FROM order_items");
  await pool.query("DELETE FROM orders");
  await pool.query("DELETE FROM products");
  await pool.query("DELETE FROM members");
  await seed();
  const [rows] = await pool.query<TestRow<{ id: number }>[]>(
    "SELECT id FROM members WHERE email = 'demo@maranatha.dev'"
  );
  return rows[0]!.id;
}

export async function teardownTestDb() {
  if (pool) await pool.end();
}
