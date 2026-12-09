import { expect, test, type Page } from "@playwright/test";

async function addFirstProductToCart(page: Page) {
  await page.goto("/products");
  await expect(
    page.getByRole("navigation").getByRole("link", { name: "Login" })
  ).toBeVisible();
  await page.locator('a[href^="/products/"]').first().click();
  await page.getByRole("button", { name: "Tambah ke Cart" }).click();
}

async function createPendingOrder(page: Page) {
  await addFirstProductToCart(page);
  await page.goto("/checkout");
  await page.getByLabel("Nama", { exact: true }).fill("Pembeli E2E");
  await page
    .getByLabel("Email", { exact: true })
    .fill(`e2e-${crypto.randomUUID()}@example.test`);
  await page.getByLabel("Telepon").fill("081234567890");
  await page
    .getByLabel("Alamat Pengiriman")
    .fill("Jalan Pengujian nomor 25, Bandung");
  await page.getByRole("button", { name: "Buat Pesanan" }).click();
  await expect(page).toHaveURL(/\/order\/ORD-[A-Z0-9]{8}$/);

  const orderCode = new URL(page.url()).pathname.split("/").at(-1);
  if (!orderCode) throw new Error("Order code was missing from the order URL");
  return orderCode;
}

test("home and product listing render product cards", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Produk Terbaru" })
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Kaos Katun Maranatha" })
  ).toBeVisible();

  await page.goto("/products");
  await expect(
    page.getByRole("heading", { name: "Semua Produk" })
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Kemeja Flanel" })
  ).toBeVisible();
});

test("cart badge updates and remains after reload", async ({ page }) => {
  await addFirstProductToCart(page);
  await expect(page.getByTestId("cart-badge")).toHaveText("1");

  await page.reload();
  await expect(page.getByTestId("cart-badge")).toHaveText("1");

  await page.goto("/cart");
  await expect(page.getByRole("heading", { name: "Cart" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Lanjut ke Checkout" })
  ).toBeVisible();
});

test("checkout creates a pending order with bank transfer instructions", async ({
  page,
}) => {
  await createPendingOrder(page);
  await expect(
    page.getByText("Menunggu Pembayaran", { exact: true })
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Instruksi Pembayaran" })
  ).toBeVisible();
  await expect(page.getByText(/Transfer/)).toBeVisible();
});

test("admin approves an order and the order page shows paid status", async ({
  page,
}) => {
  const orderCode = await createPendingOrder(page);
  await page.goto("/admin");
  await page
    .getByLabel("Password Admin")
    .fill(process.env.ADMIN_PASSWORD ?? "admin123");
  await page.getByRole("button", { name: "Masuk" }).click();

  const orderCard = page.locator("div.p-4").filter({ hasText: orderCode });
  await expect(
    orderCard.getByRole("button", { name: "Approve" })
  ).toBeVisible();
  await orderCard.getByRole("button", { name: "Approve" }).click();
  await expect(orderCard).toHaveCount(0);

  await page.goto(`/order/${orderCode}`);
  await expect(
    page.getByText("Sudah Dibayar", { exact: true })
  ).toBeVisible();
  await expect(page.getByText(/Pembayaran diterima/)).toBeVisible();
});

test("member can register, log in, and log out", async ({ page }) => {
  const email = `member-${crypto.randomUUID()}@example.test`;
  const password = "e2e-password";

  await page.goto("/register");
  await expect(
    page.getByRole("navigation").getByRole("link", { name: "Login" })
  ).toBeVisible();
  await page.getByLabel("Nama", { exact: true }).fill("Member E2E");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel(/Password/).fill(password);
  await page.getByRole("button", { name: "Daftar" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByText("Member E2E", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Logout", exact: true }).click();
  await expect(page.getByRole("link", { name: "Login" })).toBeVisible();

  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Login" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByText("Member E2E", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Logout", exact: true }).click();
  await expect(page.getByRole("link", { name: "Login" })).toBeVisible();
});
