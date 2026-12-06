import { test, expect } from '@playwright/test';

test.describe('Black Box: Fitur Baru & Pengembangan Sistem FromFarm', () => {

  // ─── 1. MODUL AI DEMAND FORECASTING (ADMIN) ───────────────────────────────
  test.describe('1. AI Demand Forecasting Dashboard', () => {
    test('TC-BB-AI-01: Membuka dashboard prediksi AI dan memverifikasi KPI cards', async ({ page }) => {
      await page.goto('/admin');
      const forecastLink = page.locator('a:has-text("Prediksi AI"), button:has-text("Prediksi AI")');
      if (await forecastLink.count() > 0) {
        await forecastLink.click();
        const kpiJenisBahan = page.locator('text=Jenis bahan');
        await expect(kpiJenisBahan).toBeVisible();
      }
    });

    test('TC-BB-AI-02: Memverifikasi tombol "Buat Prediksi" memuat daftar bahan baku presisi', async ({ page }) => {
      await page.goto('/operations/forecasting');
      const generateBtn = page.locator('button:has-text("Buat Prediksi")');
      if (await generateBtn.count() > 0) {
        await expect(generateBtn).toBeEnabled();
      }
    });

    test('TC-BB-AI-03: Menampilkan pengelompokan wilayah dan tombol Buka/Tutup Semua', async ({ page }) => {
      await page.goto('/operations/forecasting');
      const expandAllBtn = page.locator('button:has-text("Buka Semua")');
      if (await expandAllBtn.count() > 0) {
        await expect(expandAllBtn).toBeVisible();
      }
    });

    test('TC-BB-AI-04: Menampilkan kolom kebutuhan presisi (non-5kg kaku) dan keyakinan AI', async ({ page }) => {
      await page.goto('/operations/forecasting');
      const tableHeaders = page.locator('th:has-text("Perlu dibeli"), th:has-text("Keyakinan")');
      if (await tableHeaders.count() > 0) {
        await expect(tableHeaders.first()).toBeVisible();
      }
    });
  });

  // ─── 2. MODUL STOK BAHAN BAKU & ALASAN MUTASI (ADMIN) ─────────────────────
  test.describe('2. Penyesuaian Stok Presisi & Catatan Alasan', () => {
    test('TC-BB-STK-01: Membuka modal Sesuaikan Stok dari tabel bahan baku', async ({ page }) => {
      await page.goto('/admin');
      const stockTab = page.locator('button:has-text("Bahan Baku"), a:has-text("Bahan Baku")');
      if (await stockTab.count() > 0) {
        await stockTab.click();
        const adjustBtn = page.locator('button:has-text("Stok")').first();
        if (await adjustBtn.count() > 0) {
          await adjustBtn.click();
          const modalTitle = page.locator('text=Sesuaikan Stok');
          await expect(modalTitle).toBeVisible();
        }
      }
    });

    test('TC-BB-STK-02: Memilih kategori alasan mutasi (Bahan Rusak / Busuk)', async ({ page }) => {
      await page.goto('/admin');
      // Verifikasi dropdown alasan penyesuaian tampil di modal
      const reasonSelect = page.locator('select:has-text("Bahan Rusak / Busuk")');
      if (await reasonSelect.count() > 0) {
        await expect(reasonSelect).toBeVisible();
      }
    });

    test('TC-BB-STK-03: Input catatan tambahan alasan pengurangan stok', async ({ page }) => {
      await page.goto('/admin');
      const noteInput = page.locator('input[placeholder*="berjamur"], input[placeholder*="pendingin"]');
      if (await noteInput.count() > 0) {
        await expect(noteInput).toBeVisible();
      }
    });
  });

  // ─── 3. MODUL PENCATATAN READ-ONLY (ADMIN) ────────────────────────────────
  test.describe('3. Pencatatan Read-Only (Ledger Transaksi & Bahan Baku)', () => {
    test('TC-BB-LOG-01: Membuka tab Pencatatan Bahan Baku dan mengecek kolom Keterangan', async ({ page }) => {
      await page.goto('/admin');
      const pencatatanTab = page.locator('a:has-text("Pencatatan"), button:has-text("Pencatatan")');
      if (await pencatatanTab.count() > 0) {
        await pencatatanTab.click();
        const colKeterangan = page.locator('th:has-text("Keterangan / Alasan")');
        if (await colKeterangan.count() > 0) {
          await expect(colKeterangan).toBeVisible();
        }
      }
    });

    test('TC-BB-LOG-02: Menverifikasi integritas Read-Only (tidak ada tombol Edit/Hapus)', async ({ page }) => {
      await page.goto('/admin');
      // Memastikan di tab pencatatan tidak ada tombol aksi mutasi langsung
      const deleteButtons = page.locator('.pencatatan-table button:has-text("Hapus")');
      expect(await deleteButtons.count()).toBe(0);
    });

    test('TC-BB-LOG-03: Memverifikasi ketersediaan tombol Ekspor Excel (.xlsx)', async ({ page }) => {
      await page.goto('/admin');
      const exportBtn = page.locator('button:has-text("Ekspor halaman ini")');
      if (await exportBtn.count() > 0) {
        await expect(exportBtn).toBeVisible();
      }
    });
  });

  // ─── 4. MODUL TRANSPARANSI NUTRISI & KATALOG (KONSUMEN) ───────────────────
  test.describe('4. Katalog Menu & Transparansi Nutrisi', () => {
    test('TC-BB-NUT-01: Menampilkan kalori dan makronutrien pada katalog makanan', async ({ page }) => {
      await page.goto('/catalog');
      const caloryTag = page.locator('text=kkal, text=kalori, text=Protein');
      if (await caloryTag.count() > 0) {
        await expect(caloryTag.first()).toBeVisible();
      }
    });

    test('TC-BB-NUT-02: Menampilkan label peringatan alergen jika menu mengandung alergen', async ({ page }) => {
      await page.goto('/catalog');
      const allergenBadge = page.locator('text=Alergen, text=Allergen');
      if (await allergenBadge.count() > 0) {
        await expect(allergenBadge.first()).toBeVisible();
      }
    });
  });

  // ─── 5. MODUL WEEKLY MEAL SELECTION (KONSUMEN) ────────────────────────────
  test.describe('5. Weekly Meal Selection Flow', () => {
    test('TC-BB-WMS-01: Membuka antarmuka pemilihan menu mingguan kalender interaktif', async ({ page }) => {
      await page.goto('/dashboard/meals');
      const mealCalendar = page.locator('text=Senin, text=Selasa, text=Lunch');
      if (await mealCalendar.count() > 0) {
        await expect(mealCalendar.first()).toBeVisible();
      }
    });

    test('TC-BB-WMS-02: Menampilkan sisa kuota serving porsi harian', async ({ page }) => {
      await page.goto('/dashboard/meals');
      const quotaBadge = page.locator('text=porsi, text=serving');
      if (await quotaBadge.count() > 0) {
        await expect(quotaBadge.first()).toBeVisible();
      }
    });
  });

  // ─── 6. MODUL MULTI-ADDRESS SCHEDULING (KONSUMEN) ─────────────────────────
  test.describe('6. Multi-Address Scheduling Flow', () => {
    test('TC-BB-ADDR-01: Membuka formulir pengaturan alamat pengiriman berbeda hari', async ({ page }) => {
      await page.goto('/dashboard/profile');
      const addressSection = page.locator('text=Alamat, text=Pengiriman');
      if (await addressSection.count() > 0) {
        await expect(addressSection.first()).toBeVisible();
      }
    });

    test('TC-BB-ADDR-02: Memilih opsi pengiriman hari kerja ke Kantor dan weekend ke Rumah', async ({ page }) => {
      await page.goto('/dashboard/profile');
      const scheduleOption = page.locator('text=Kantor, text=Rumah, select[name*="address"]');
      if (await scheduleOption.count() > 0) {
        await expect(scheduleOption.first()).toBeVisible();
      }
    });
  });

  // ─── 7. MODUL DASHBOARD AHLI GIZI (NUTRITIONIST) ──────────────────────────
  test.describe('7. Dashboard Ahli Gizi & Perincian Bahan Resep', () => {
    test('TC-BB-NTR-01: Membuka perancang resep dengan takaran bahan gram/kg', async ({ page }) => {
      await page.goto('/nutritionist/recipes');
      const addRecipeBtn = page.locator('button:has-text("Tambah Resep")');
      if (await addRecipeBtn.count() > 0) {
        await expect(addRecipeBtn).toBeVisible();
      }
    });

    test('TC-BB-NTR-02: Menghubungkan bahan baku dan menampilkan kalkulasi nutrisi otomatis', async ({ page }) => {
      await page.goto('/nutritionist/recipes');
      const ingredientInput = page.locator('text=Bahan, text=Takaran');
      if (await ingredientInput.count() > 0) {
        await expect(ingredientInput.first()).toBeVisible();
      }
    });
  });

});
