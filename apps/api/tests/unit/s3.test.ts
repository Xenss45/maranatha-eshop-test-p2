import { describe, expect, test } from "bun:test";
import type { Env } from "../../src/env";
import { createS3Presigner } from "../../src/lib/s3";

const env: Env = {
  adminPassword: "admin",
  adminSessionSecret: "test-secret",
  shippingFlatFee: 0,
  bankName: "BCA",
  bankAccountNumber: "123",
  bankAccountHolder: "Test",
  s3Bucket: "maranatha",
  s3Region: "us-east-1",
  s3Endpoint: "http://localhost:9000",
  s3PublicBaseUrl: "http://localhost:9000/maranatha",
  awsAccessKeyId: "minioadmin",
  awsSecretAccessKey: "minioadmin",
};

describe("createS3Presigner", () => {
  test("rejects content types outside the image whitelist", async () => {
    const presigner = createS3Presigner(env);

    await expect(
      presigner.createPresignedUpload({
        filename: "malware.svg",
        contentType: "image/svg+xml",
      })
    ).rejects.toThrow("INVALID_CONTENT_TYPE");
  });

  test("uses a products key containing a UUID and the filename", async () => {
    const presigner = createS3Presigner(env);
    const result = await presigner.createPresignedUpload({
      filename: "foto produk.png",
      contentType: "image/png",
    });

    expect(result.publicUrl).toMatch(
      /^http:\/\/localhost:9000\/maranatha\/products\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-foto produk\.png$/i
    );
    expect(result.fields["Content-Type"]).toBe("image/png");
  });
});
