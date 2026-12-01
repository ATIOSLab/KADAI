# 14 — Validasi, Keamanan, Retry Konkurensi & Edge Cases

Dokumen ini memetakan seluruh skema validasi (`src/lib/validators/*.ts`), pembatasan laju permintaan (*rate limiting*), proteksi upload & CSV, mekanisme *retry* konkurensi database, serta katalog kode error API (`ApiBusinessError` & `jsonError`).

---

## 1. Ringkasan Skema Validasi Zod (`src/lib/validators/*.ts`)

| Berkas Validator | Aturan Validasi Kunci |
|---|---|
| `sale.ts` (`createSaleSchema`) | `items` min 1 item (`quantity` int >= 1); `paymentType` (`CASH`, `QRIS`, `BANK_TRANSFER`, `E_WALLET`, `TEMPO`); `orderType` (`DINE_IN`, `TAKEAWAY`, `DELIVERY`); `discountAmount >= 0`; `paidAmount >= 0`; `cateringEventDate` wajib valid ISO saat `isCatering=true`; `cateringDeposit >= 0`. |
| `product.ts` (`createProductSchema`) | `name` 1–200 char; `sku` 1–50 char; `barcode`/`description` maks 50/1000 char; `productType` enum `FINISHED_GOOD \| RAW_MATERIAL \| MANUFACTURED \| SERVICE`; `station` enum `KITCHEN \| BAR \| DESSERT \| GENERAL`; `unit` wajib 1–50 char; `lowStockThreshold >= 0`; `image` regex ketat `/uploads/products/[a-z0-9][a-z0-9-]{0,180}.(?:png\|jpg\|webp)`. |
| `batch.ts` | `productId`, `quantity` int >= 1, `costPrice > 0` atau non-negatif sesuai aturan restock, `sellingPrice >= 0`, `purchaseDate`/`expiryDate` opsional nullable, `supplierId` opsional. |
| `transfer.ts` | `sourceOutletId` != `destinationOutletId`, `items` min 1 (`quantity >= 1`), `action` (`RECEIVE` \| `CANCEL`) pada `PUT`. |
| `produce.ts` | `quantityToProduce` int >= 1, `outletId`, `expiryDate`, `notes` opsional. |
| `finance.ts` | `direction` (`IN` \| `OUT`), `categoryId` wajib, `amount > 0`, `entryDate` tanggal valid, `title` wajib, `source: "MANUAL"`. |
| `user.ts` | `name`, `email` valid, `password` min 6 char (opsional saat edit), `role` (`ADMIN`, `MANAGER`, `CASHIER`, `KITCHEN`, `INVENTORY`, `ACCOUNTANT` — tidak bisa set `SUPER_ADMIN` lewat API user toko), `outletId` opsional nullable, `supervisorPin` 6–8 digit atau `null`. |
| `outlet.ts` | `name`, `code`, `taxType`, `taxRate` (0–100), `serviceChargeRate` (0–50), `outletType`, `kitchenWorkflow`, `costingMethod`, `isMain`, `isActive`. |
| `customer.ts` | `name` wajib, `phone`/`email`/`address`/`notes` opsional, `memberTier` (`BRONZE`, `SILVER`, `GOLD`, `PLATINUM`). |
| `supplier.ts` | `name` wajib, kontak opsional, `isActive` boolean. |
| `table.ts` | `tableNo` wajib, `section`, `capacity` 1–50, `outletId`, `isOccupied` boolean. |
| `category.ts` & `unit.ts` | `name` wajib trim non-kosong; unit maks 50 char. |
| `platform.ts` | Validasi ketat untuk create/update Owner, Plan (harga & limits, `FREE` selalu 0), Subscription actions (`SET_TIER_CYCLE`, `SET_STATUS`, `SET_EXPIRY`, `SUSPEND_TENANT`), dan Invoice actions (`SETTLE`, `FAIL`, `REFUND`). |
| `bot.ts` | `enabled`, `summaryEnabled`, `timezone` valid IANA timezone, `closingTimeLocal` regex `HH:mm`, `chats` array otorisasi. |

---

## 2. Keamanan Input, Upload, CSV & Rate Limiting

1. **Rate Limiting (`src/lib/security.ts` & `pin.ts` — *In-Memory Store*)**:
   - `POST /api/auth/login`: maks `20 req / 15 menit` per IP.
   - `POST /api/auth/verify-demo-code` & `demo-login`: maks `30 req / 15 menit` per IP.
   - `POST /api/auth/verify-pin`: maks `10 percobaan / 10 menit` per IP **dan** per kunci `${storeId}:${actorUserId}`, dengan penguncian **30 menit** setelah melebihi batas.
   - `GET /api/laundry/track` & `GET /api/order`: maks `60 req / 15 menit` per IP.
   - *(Batasan: penyimpan rate limit berada di `Map` memori proses Node.js — reset saat restart dan tidak sinkron antar-kontainer pada multi-replica.)*
2. **Upload Gambar Produk (`/api/uploads/products`, `src/lib/product-image.ts`)**:
   - Hanya `INVENTORY_ROLES`; ukuran maksimal **2 MB**; menolak MIME spoofing, SVG, dan HTML dengan memeriksa **magic bytes biner** JPEG (`FF D8 FF`), PNG (`89 50 4E 47`), WebP (`RIFF...WEBP`).
   - Penamaan file di disk wajib berprefiks `${storeId}-<timestamp>-<slug>-<uuid>.<ext>` agar endpoint `DELETE /api/uploads/products`, `POST/PUT /api/products`, dan `DELETE /api/products/[id]` menolak keras penghapusan file milik toko lain maupun file legacy tanpa prefiks (`fail-closed 403`). Menolak path traversal & Windows ADS (`:`).
3. **Impor CSV (`ProductImportDialog`) & Ekspor CSV (`/sales`)**:
   - **Impor**: Menerima `.csv` / `.txt` (iklan `.xlsx` sudah dihapus); parser menghormati tanda kutip ganda RFC-4180 dan mengonversi angka lokal Indonesia (`"Rp 15.000"` -> `15000`, `"1.500.000,50"` -> `1500000.5`) vs ribuan koma. Server membatasi maks **500 baris** per permintaan.
   - **Ekspor**: Menetralisir *CSV/Excel Formula Injection* dengan memberi prefiks petik tunggal (`'`) pada sel yang diawali `=`, `+`, `-`, `@`, tab, atau CR, lalu diunduh via `Blob` URL (`\uFEFF` UTF-8 BOM).
4. **Cetak Z-Report Aman (`shifts/page.tsx`)**: Seluruh field dinamis (`store.name`, `cashier.name`, `shift.number`) melalui `escapeHtml()` sebelum disisipkan ke `window.open().document.write(...)` (`SEC-006`).
5. **Pesan Validasi Ramah Manusia (`src/lib/api-response.ts`, `api.ts`)**:
   - `handleApiError()` menerjemahkan `ZodError` menjadi nama kolom berbahasa Indonesia yang jelas (`items`, `paymentType`, dll.) serta mencegah kebocoran nama kolom/tabel DB mentah pada `PrismaClientKnownRequestError`.
   - Helper klien `apiFetch()` membaca `res.text()` terlebih dahulu sebelum `JSON.parse()` sehingga balasan HTML `502`/`504` dari reverse proxy tidak memunculkan error mentah `Unexpected token '<'`.

---

## 3. Penanganan Edge Case & Konkurensi Database

1. **Tabrakan Nomor Dokumen (`withUniqueNumberRetry` — `src/lib/unique-number-retry.ts`)**:
   - Dipakai saat pembuatan `invoiceNumber` (`INV-...`), `batchNumber` (`BCH-...`), `transferNumber` (`TRF-...`), dan `number` Z-Report (`Z-...`).
   - Jika `P2002` terjadi *khusus* pada kolom nomor dokumen (bukan `sku`/`barcode`/`email`), helper mengulang operasi hingga `5` kali dengan menggeser nomor urut berdasarkan `attempt`. Penolakan pada `sku`/`barcode` langsung diteruskan ke pemanggil sebagai `409`/`400`.
2. **Write Conflict Transaksi `Serializable` (`withWriteConflictRetry` — `src/lib/write-conflict-retry.ts`)**:
   - Menangani PostgreSQL `40001` (`could not serialize access`) / Prisma `P2034` / `P2028` dengan mengulang operasi hingga `5` kali disertai *random backoff jitter* (`min(400, 30 * attempt) + random(0..80) ms`), dan bila tetap bentrok mengembalikan HTTP `409 WRITE_CONFLICT` alih-alih `500`.
3. **Resiliensi Klien POS (`CheckoutDialog`, `AdjustmentsPage`)**:
   - Saat checkout mengalami galat `5xx` atau jaringan putus, klien mengirim ulang dengan `X-Idempotency-Key` **yang sama persis** (atau saat adjustment menerima `5xx`/timeout, UI memuat ulang daftar riwayat sebelum memberi tahu staf agar tidak terjadi input ganda).
4. **Katalog Kode Error Bisnis (`ApiBusinessError` di API)**:
   - `400`: `VALIDATION_ERROR`, `PAID_AMOUNT_NOT_CASH`, `PAID_LESS_THAN_TOTAL`, `DISCOUNT_EXCEEDS_SUBTOTAL`, `PAYMENT_REF_REQUIRED`, `CUSTOMER_REQUIRED_FOR_TEMPO`, `DISCOUNT_REASON_REQUIRED`.
   - `401`: `Unauthorized` / `SUPERVISOR_PIN_REQUIRED` / `INVALID_SUPERVISOR_PIN`.
   - `403`: `TENANT_SCOPE_FORBIDDEN`, `MODULE_NOT_AVAILABLE`, `LIMIT_REACHED`, `FEATURE_NOT_AVAILABLE`, `SUBSCRIPTION_INACTIVE`, `PIN_RATE_LIMITED`, `VOID_CLOSED_SHIFT_FORBIDDEN`.
   - `404`: `PRODUCT_NOT_FOUND`, `SALE_NOT_FOUND`, `OUTLET_NOT_FOUND`.
   - `409`: `INSUFFICIENT_STOCK`, `PRICE_UNAVAILABLE`, `ALREADY_VOIDED`, `IDEMPOTENCY_KEY_CONFLICT`, `INVOICE_NOT_SETTLED`, `WRITE_CONFLICT`, `OUTLET_HAS_OPEN_SHIFT`.
