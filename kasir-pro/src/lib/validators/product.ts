import { z } from "zod";

// SEC-010-05: kolom `image` tidak boleh menerima URL bebas. Nilai yang sah hanya
// berkas di bawah /uploads/products/ dengan SATU nama berkas aman (tanpa slash,
// drive, atau path ter-encode). Tanpa batas bentuk ini, tenant bisa menitipkan URL
// berkas tenant lain ke produknya; jalur update/delete produk lalu menghapus berkas
// itu tanpa memeriksa kepemilikan. Kepemilikan per-tenant sendiri tetap diverifikasi
// di route lewat productImageFileBelongsToStore (storeId ikut di nama berkas).
const productImageUrl = /^\/uploads\/products\/[a-z0-9][a-z0-9-]{0,180}\.(?:png|jpg|webp)$/;

const productImageSchema = z
  .union([
    z.literal(""),
    z
      .string()
      .max(255)
      .regex(productImageUrl, "URL gambar produk tidak valid"),
  ])
  .nullable()
  .transform((value) => (value === "" ? null : value))
  .optional();

export const createProductSchema = z.object({
  name: z.string().min(1, "Nama produk wajib diisi").max(200),
  sku: z.string().min(1, "SKU wajib diisi").max(50),
  barcode: z.string().max(50).optional().nullable(),
  description: z.string().max(1000).optional().nullable(),
  productType: z.enum(["FINISHED_GOOD", "RAW_MATERIAL", "MANUFACTURED", "SERVICE"]).default("FINISHED_GOOD"),
  station: z.enum(["KITCHEN", "BAR", "DESSERT", "GENERAL"]).default("GENERAL"),
  unit: z.string().trim().min(1, "Satuan wajib diisi").max(50),
  categoryId: z.string().min(1, "Kategori wajib dipilih"),
  lowStockThreshold: z.number().int().min(0).default(10),
  image: productImageSchema,
});

export const updateProductSchema = createProductSchema.partial();

export const productFilterSchema = z.object({
  search: z.string().optional(),
  categoryId: z.string().optional(),
  isActive: z.boolean().optional(),
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(100).default(20),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type ProductFilterInput = z.infer<typeof productFilterSchema>;
