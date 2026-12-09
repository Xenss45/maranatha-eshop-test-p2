# Panduan Testing

Dokumen ini mencatat cara menjalankan test yang benar-benar tersedia saat ini dan pola untuk menambah test baru. Test API menggunakan `bun:test`; web belum memiliki test otomatis.

## Peta Test Saat Ini

| File | Cakupan | Jenis | Kebutuhan |
|---|---|---|---|
| `apps/api/tests/unit/order-code.test.ts` | Format dan alfabet kode pesanan dari banyak sampel | Unit | Tidak ada |
| `apps/api/tests/unit/auth.test.ts` | Stabilitas token admin dan perbandingan password | Unit | Tidak ada |
| `apps/api/tests/unit/member-session.test.ts` | Token anggota dan pembacaan cookie valid/tidak valid | Unit | Tidak ada |
| `apps/api/tests/unit/s3.test.ts` | Whitelist content type dan bentuk key presigned upload | Unit | Tidak ada; presigning dilakukan lokal tanpa MinIO |
| `apps/api/tests/unit/env.test.ts` | Pemetaan env, nilai default opsional, dan env wajib yang hilang | Unit | Tidak ada |
| `apps/api/tests/unit/shared-schema.test.ts` | Validasi order dan penghapusan field harga dari input klien | Unit | Tidak ada |
| `apps/api/tests/admin-auth.test.ts` | Login/logout admin, cookie, dan proteksi endpoint | Integration | MySQL tes |
| `apps/api/tests/admin-orders.test.ts` | Approve/cancel pesanan, stok, status, akses admin, dan tanggal ISO | Integration | MySQL tes |
| `apps/api/tests/admin-products.test.ts` | CRUD, perubahan produk di daftar publik, arsip, dan presigned upload | Integration | MySQL tes; MinIO tidak diperlukan untuk membuat URL presigned |
| `apps/api/tests/db.test.ts` | Skema, seed, keunikan kode pesanan, dan akun demo | Integration | MySQL tes |
| `apps/api/tests/member-auth.test.ts` | Register, login, profil, dan logout anggota | Integration | MySQL tes |
| `apps/api/tests/orders.test.ts` | Pembuatan/lookup, relasi anggota/guest, retry kode, batas qty, validasi, total, stok, dan tanggal ISO | Integration | MySQL tes |
| `apps/api/tests/products.test.ts` | Daftar/detail produk dan health endpoint | Integration | MySQL tes |
| `apps/api/tests/setup.ts` | Setup DB, fixture seed, reset data, dan teardown | Helper, bukan file test | MySQL tes |
| `apps/web/e2e/storefront.spec.ts` | SSR produk, cart/localStorage, checkout transfer, approve admin, dan autentikasi anggota | E2E | MySQL pengembangan, API, web, data seed, Chromium |

Saat ini ada 6 unit test di `apps/api/tests/unit/` dan 7 file integration test di `apps/api/tests/`. `TASK_FOR_YOU.md` menyebut 8 file/~42 test integration, sehingga jumlah dalam tugas tersebut mungkin belum sinkron dengan isi repository.

Workflow CI GitHub Actions belum tersedia; lihat tugas 2 di `TASK_FOR_YOU.md`.

## Prasyarat dan Cara Menjalankan

Gunakan Bun sesuai versi proyek. Integration test menyambung ke MySQL nyata pada `localhost:3308`, bukan database pengembangan `3306`.

Jalankan dari root repository:

```powershell
docker compose up -d mysql-test
```

Kemudian jalankan test dari direktori API. Folder kerja penting karena migrasi memakai path relatif `./drizzle`.

```powershell
Set-Location apps/api
bun test
```

Untuk menjalankan satu file saja:

```powershell
Set-Location apps/api
bun test tests/orders.test.ts
```

Database tes akan dimigrasikan dan di-seed oleh `tests/setup.ts`. Sebagian test menghapus dan membuat ulang data seed, jadi **jangan arahkan test ke database pengembangan atau data yang ingin dipertahankan**.

Jalankan unit test tanpa MySQL dari direktori API:

```powershell
Set-Location apps/api
bun test tests/unit
bun test tests/unit/order-code.test.ts
```

Pemeriksaan web yang tersedia:

```powershell
bun run --filter web check
```

E2E memakai browser Chromium dan membutuhkan MySQL pengembangan di port `3306`, database yang sudah dimigrasikan dan di-seed, serta konfigurasi aplikasi di `.env`. Konfigurasi Playwright menjalankan `bun run dev` dari root dan menunggu web di port `5173`; API harus tersedia di port `8787` agar halaman SSR dan alur checkout berfungsi. Di PowerShell, siapkan database dengan:

```powershell
docker compose up -d mysql
$env:DATABASE_URL = "mysql://root:root@localhost:3306/maranatha"
Set-Location apps/api
bun run src/db/migrate.ts
bun run src/seed.ts
```

```powershell
Set-Location apps/web
bunx playwright install chromium
bunx playwright test
bunx playwright test e2e/nama-file.spec.ts
```

Playwright menyimpan trace dan screenshot saat test gagal. Pastikan API dan web yang sudah berjalan tidak sedang memakai port `8787`/`5173` saat konfigurasi mencoba menyalakan server baru.

## Database dan Environment Test

`apps/api/tests/setup.ts` menetapkan `DATABASE_URL` ke:

```text
mysql://root:root@localhost:3308/maranatha_test
```

URL ini ditulis langsung di setup test. `DATABASE_URL_TEST` yang tercantum di `.env.example` belum dibaca oleh test setup, jadi mengubah variabel tersebut saja tidak akan mengubah target database tes.

Test membuat `Env` fixture sendiri dan menguji route melalui `buildApp`, sehingga tidak perlu menjalankan API server, mengisi `.env`, atau menyalakan MinIO. Docker Compose menyediakan `mysql-test` dengan kredensial lokal `root`/`root` dan database `maranatha_test`.

Untuk menjalankan aplikasi (bukan test API), backend memerlukan variabel environment seperti `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, `BANK_NAME`, `BANK_ACCOUNT_NUMBER`, `BANK_ACCOUNT_HOLDER`, `S3_BUCKET`, `S3_PUBLIC_BASE_URL`, `S3_ACCESS_KEY_ID`, dan `S3_SECRET_ACCESS_KEY`. Lihat `.env.example`; jangan commit nilai rahasia dari `.env`.

## Pola Menulis Test API

Unit test memakai input fixture langsung dan tidak perlu memanggil `setupTestDb`, membuat koneksi, atau menjalankan server. Integration test mengikuti pola yang ada, terutama `apps/api/tests/admin-auth.test.ts`:

1. Import `setupTestDb`, `getTestPool`, dan `teardownTestDb` dari `tests/setup.ts`.
2. Di `beforeAll`, panggil `setupTestDb()` lalu ambil pool dengan `getTestPool()`. Tutup pool di `afterAll`.
3. Buat app dengan `buildApp({ pool, env })`; panggil endpoint secara in-process memakai `app.request(path, init)`. Tidak perlu membuka port HTTP.
4. Untuk test yang mengubah data, panggil `resetToSeed()` agar kondisi awal bisa diprediksi. Buat email/kode unik bila test menyisipkan data baru.
5. Untuk endpoint admin/member, ikuti pola repository: buat cookie menggunakan `adminToken`/`memberToken` dan konstanta nama cookie, bukan melakukan login HTTP kecuali alur login itu sendiri yang sedang diuji.
6. Assert status dan body error sesuai kontrak API, bukan hanya memeriksa bahwa request gagal.

Contoh bentuk test API (fixture `pool` dan `env` disiapkan seperti di file test yang ada):

```ts
const app = buildApp({ pool, env });
const response = await app.request("/api/products");

expect(response.status).toBe(200);
expect(await response.json()).toMatchObject({ items: expect.any(Array) });
```

Konvensi yang direncanakan:

- Unit: `apps/api/tests/unit/*.test.ts`; harus tanpa database dan jaringan.
- Integration: `apps/api/tests/*.test.ts`; memakai setup MySQL dan `app.request`.
- E2E browser: `apps/web/e2e/*.spec.ts`; interaksi dari sudut pandang pengguna dengan Playwright.

Contoh pola E2E aktual dari `apps/web/e2e/storefront.spec.ts`:

```ts
test("beranda menampilkan produk", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Produk Terbaru" })).toBeVisible();
});
```

Gunakan interaksi halaman dan assertion yang terlihat pengguna; skenario yang tersedia berada di `apps/web/e2e/*.spec.ts`.

## Kontrak Error API

Route mengembalikan objek error dengan bentuk `{ "error": "KODE" }`. Assert kode dan status secara eksplisit.

| Kode | Status umum | Makna |
|---|---:|---|
| `VALIDATION` | 400 | Body request tidak valid |
| `NOT_FOUND` | 404 | Resource tidak ditemukan |
| `UNAUTHORIZED` | 401 | Sesi/autentikasi tidak valid |
| `WRONG_PASSWORD` | 401 | Password admin salah |
| `WRONG_CREDENTIALS` | 401 | Email atau password anggota salah |
| `EMAIL_TAKEN` | 409 | Email anggota sudah terdaftar |
| `PRODUCT_UNAVAILABLE` | 400 | Produk tidak ada atau tidak aktif |
| `OUT_OF_STOCK` | 409 | Stok kurang; response order juga menyertakan `items` |
| `INVALID_STATE` | 409 | Transisi status pesanan tidak diizinkan |
| `INVALID_CONTENT_TYPE` | 400 | Tipe upload bukan JPEG/PNG/WebP |
| `INTERNAL` | 500 | Fallback pada jalur pembuatan pesanan jika loop insert berakhir tanpa hasil |

## Pemecahan Masalah

### Koneksi ditolak atau `ER_ACCESS_DENIED_ERROR`

- Pastikan Docker berjalan dan service tes sehat: `docker compose ps mysql-test`.
- Pastikan test menggunakan port `3308`, user `root`, password `root`, dan database `maranatha_test`.
- Lihat log container dengan `docker compose logs mysql-test`.
- Jangan menjalankan integration test terhadap MySQL pengembangan pada port `3306`.

### Migrasi gagal menemukan `drizzle` atau `_journal.json`

Migrator menggunakan `migrationsFolder: "./drizzle"` relatif terhadap current working directory. Jalankan test dari `apps/api`, bukan root repository.

Di CI/Linux, `bun run db:migrate` dari root menjalankan migrasi sebelum seed. Pada PowerShell, gunakan perintah langsung dari `apps/api` pada bagian E2E karena script package memakai ekspansi variabel POSIX. Test juga menjalankan migrasi melalui `tests/setup.ts`.

### Port `3308` sudah digunakan

Periksa container dan aplikasi lain yang memakai port tersebut. Jika port mapping di `docker-compose.yml` diubah, URL hardcoded pada `apps/api/tests/setup.ts` juga harus disesuaikan.

### Test tidak stabil karena data sisa

- Reset data dengan `resetToSeed()` sebelum test yang bergantung pada isi tabel.
- Hindari urutan test yang saling bergantung.
- Gunakan nilai unik untuk email/kode yang memiliki constraint unik.
- Pastikan semua perubahan data dibatasi pada database tes.

## CI

GitHub Actions menjalankan workflow `.github/workflows/ci.yml` pada push ke `main` dan setiap pull request. Job API menyiapkan MySQL tes, menjalankan typecheck API, `svelte-check`, dan seluruh test API. Job E2E menyiapkan MySQL terpisah, migrasi dan seed database, lalu menjalankan Playwright Chromium. Jika job E2E gagal, screenshot, video, dan trace Playwright diunggah sebagai artifact.

## Referensi

- Rencana test, CI/CD, dan E2E: `TASK_FOR_YOU.md`.
- Konfigurasi service MySQL: `docker-compose.yml`.
- Setup dan fixture integration test: `apps/api/tests/setup.ts`.
- Contoh test endpoint: `apps/api/tests/admin-auth.test.ts`.