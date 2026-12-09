import { afterEach, describe, expect, test } from "bun:test";
import { envFromProcess } from "../../src/env";

const ENV_KEYS = [
  "ADMIN_PASSWORD",
  "ADMIN_SESSION_SECRET",
  "SHIPPING_FLAT_FEE",
  "BANK_NAME",
  "BANK_ACCOUNT_NUMBER",
  "BANK_ACCOUNT_HOLDER",
  "S3_BUCKET",
  "S3_REGION",
  "S3_ENDPOINT",
  "S3_PUBLIC_BASE_URL",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
] as const;

const originalEnv = new Map(
  ENV_KEYS.map((key) => [key, process.env[key]] as const)
);

function setCompleteEnv() {
  process.env.ADMIN_PASSWORD = "admin";
  process.env.ADMIN_SESSION_SECRET = "secret";
  process.env.SHIPPING_FLAT_FEE = "15000";
  process.env.BANK_NAME = "BCA";
  process.env.BANK_ACCOUNT_NUMBER = "123";
  process.env.BANK_ACCOUNT_HOLDER = "Test";
  process.env.S3_BUCKET = "test";
  process.env.S3_REGION = "ap-southeast-3";
  process.env.S3_ENDPOINT = "http://localhost:9000";
  process.env.S3_PUBLIC_BASE_URL = "http://localhost:9000/test";
  process.env.S3_ACCESS_KEY_ID = "access";
  process.env.S3_SECRET_ACCESS_KEY = "secret";
}

afterEach(() => {
  for (const key of ENV_KEYS) {
    const value = originalEnv.get(key);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("envFromProcess", () => {
  test("maps configured environment variables to Env", () => {
    setCompleteEnv();

    expect(envFromProcess()).toEqual({
      adminPassword: "admin",
      adminSessionSecret: "secret",
      shippingFlatFee: 15000,
      bankName: "BCA",
      bankAccountNumber: "123",
      bankAccountHolder: "Test",
      s3Bucket: "test",
      s3Region: "ap-southeast-3",
      s3Endpoint: "http://localhost:9000",
      s3PublicBaseUrl: "http://localhost:9000/test",
      awsAccessKeyId: "access",
      awsSecretAccessKey: "secret",
    });
  });

  test("uses documented optional defaults", () => {
    setCompleteEnv();
    delete process.env.SHIPPING_FLAT_FEE;
    delete process.env.S3_REGION;
    delete process.env.S3_ENDPOINT;

    expect(envFromProcess()).toMatchObject({
      shippingFlatFee: 0,
      s3Region: "us-east-1",
    });
    expect(envFromProcess().s3Endpoint).toBeUndefined();
  });

  test("throws with the missing required variable name", () => {
    setCompleteEnv();
    delete process.env.BANK_NAME;

    expect(() => envFromProcess()).toThrow("env BANK_NAME is required");
  });
});
