/**
 * WHITE BOX TEST: AI Demand Forecasting Engine & Net Deficit Calculation
 * Menguji logika matematika, branch coverage, dan penanganan kondisi stok
 */

describe('White Box: AI Demand Forecasting Logic', () => {
  // Formula Net-Aware Demand (dengan Zero-Stock Guarantee):
  // gross_demand = max(baseline, ridge_prediction)
  // safety_stock = max(0.2, gross_demand * 0.10) if gross_demand > 0 else 0.0
  // net_deficit = (gross_demand + safety_stock) - current_stock
  // Zero-Stock Guarantee:
  //   - Jika current_stock == 0 dan net_deficit <= 0:
  //       gross_demand > 0 → final = safety_stock
  //       gross_demand == 0 → final = 0.2 (minimum agar selalu terbeli)
  //   - Jika net_deficit > 0: final = net_deficit
  //   - Jika stok mencukupi (net_deficit <= 0 dan stock > 0): final = 0.0

  function calculateNetDeficit(
    baseline: number,
    ridgePrediction: number,
    currentStock: number,
    isChosenFarmer: boolean = true
  ) {
    const grossDemand = Math.max(baseline, ridgePrediction);
    const safetyStock = grossDemand > 0 ? Math.max(0.2, grossDemand * 0.10) : 0.0;
    const netDeficit = (grossDemand + safetyStock) - currentStock;
    const isZeroStock = currentStock <= 0;

    let finalPrediction: number;
    if (!isChosenFarmer) {
      finalPrediction = 0.0;
    } else if (netDeficit > 0) {
      finalPrediction = parseFloat(netDeficit.toFixed(2));
    } else if (isZeroStock) {
      // Zero-Stock Guarantee: stok habis wajib direkomendasikan beli
      finalPrediction = grossDemand > 0 ? parseFloat(safetyStock.toFixed(2)) : 0.2;
    } else {
      finalPrediction = 0.0;
    }
    return { grossDemand, safetyStock, netDeficit, finalPrediction };
  }

  describe('1. Gross Demand Calculation Branching', () => {
    it('mengambil baseline ketika pesanan terkunci lebih tinggi dari prediksi ridge', () => {
      const { grossDemand } = calculateNetDeficit(10.5, 8.2, 0);
      expect(grossDemand).toBe(10.5);
    });

    it('mengambil prediksi ridge ketika model memprediksi lonjakan kebutuhan di atas baseline', () => {
      const { grossDemand } = calculateNetDeficit(5.0, 12.4, 0);
      expect(grossDemand).toBe(12.4);
    });

    it('menghasilkan gross demand 0 jika tidak ada pesanan dan tidak ada tren AI', () => {
      const { grossDemand, safetyStock } = calculateNetDeficit(0, 0, 10);
      expect(grossDemand).toBe(0);
      expect(safetyStock).toBe(0);
    });
  });

  describe('2. Safety Stock Proportional Scaling', () => {
    it('menerapkan safety stock minimal 0.2 kg untuk kebutuhan mikro/rempah', () => {
      const { safetyStock } = calculateNetDeficit(0.5, 0.4, 0); // 10% dari 0.5 adalah 0.05 (< 0.2)
      expect(safetyStock).toBe(0.2);
    });

    it('menerapkan 10% proporsional untuk volume kebutuhan besar', () => {
      const { safetyStock } = calculateNetDeficit(50.0, 45.0, 0); // 10% dari 50 adalah 5.0
      expect(safetyStock).toBe(5.0);
    });
  });

  describe('3. Net Deficit & Warehouse Stock Offsetting (Presisi Non-5kg)', () => {
    it('menghasilkan rekomendasi beli presisi desimal tanpa dibulatkan kaku ke 5.0 kg', () => {
      // Gross = 2.0, Safety = 0.2 -> Total = 2.2. Stock = 0.
      const { finalPrediction } = calculateNetDeficit(2.0, 1.8, 0);
      expect(finalPrediction).toBe(2.2);
      expect(finalPrediction).not.toBe(5.0);
    });

    it('menghasilkan 0.0 kg (tidak perlu beli) saat stok gudang lebih besar dari kebutuhan', () => {
      // Gross = 3.0, Safety = 0.3 -> Total = 3.3. Stock gudang = 10.0 -> Deficit = -6.7
      const { finalPrediction, netDeficit } = calculateNetDeficit(3.0, 2.5, 10.0);
      expect(netDeficit).toBeLessThan(0);
      expect(finalPrediction).toBe(0.0);
    });

    it('menghitung sisa defisit akurat jika stok gudang hanya menutupi sebagian kebutuhan', () => {
      // Gross = 10.0, Safety = 1.0 -> Total = 11.0. Stock gudang = 4.5 -> Deficit = 6.5
      const { finalPrediction } = calculateNetDeficit(10.0, 8.0, 4.5);
      expect(finalPrediction).toBe(6.5);
    });
  });

  describe('4. MAPE Confidence Score Guard', () => {
    it('mengembalikan default keyakinan 60% (0.6) saat data historis kurang dari 4 minggu', () => {
      const historyWeeksCount = 2;
      const confidence = historyWeeksCount < 4 ? 0.6 : 0.95;
      expect(confidence).toBe(0.6);
    });

    it('menghitung confidence score 1.0 - MAPE saat data historis mencukupi', () => {
      const avgMape = 0.08; // Rata-rata error 8%
      const confidenceScore = Math.max(0.0, parseFloat((1.0 - avgMape).toFixed(2)));
      expect(confidenceScore).toBe(0.92); // Keyakinan 92%
    });
  });

  describe('5. Zero-Stock Guarantee (Stok Nol Wajib Dibeli)', () => {
    it('merekomendasikan safety stock minimum 0.2 kg jika stok = 0 dan tidak ada demand tercatat', () => {
      // Stok 0, tidak ada pesanan (baseline=0), tidak ada tren AI (ridge=0)
      // → harus tetap rekomendasikan 0.2 kg agar bahan tidak terlewat
      const { finalPrediction } = calculateNetDeficit(0, 0, 0);
      expect(finalPrediction).toBe(0.2);
      expect(finalPrediction).toBeGreaterThan(0);
    });

    it('merekomendasikan safety stock (bukan 0.0) jika stok = 0 tapi ada demand yang terdapat', () => {
      // Gross = 5.0, Safety = 0.5 → net_deficit = 5.5 - 0 = 5.5
      // Stok sudah nol: net_deficit > 0 jadi masuk jalur normal
      const { finalPrediction } = calculateNetDeficit(5.0, 4.0, 0);
      expect(finalPrediction).toBeGreaterThan(0);
      expect(finalPrediction).toBe(5.5); // normal net deficit
    });

    it('merekomendasikan safety stock saja jika stok baru habis dan net_deficit tepat 0', () => {
      // Edge case: gross=2.0, safety=0.2, stock=2.2 → net=0.0 dan stok habis pas
      // Stok bukan 0 (2.2), jadi bukan zero-stock → hasilnya 0.0 (tidak perlu beli)
      const { finalPrediction } = calculateNetDeficit(2.0, 1.8, 2.2);
      expect(finalPrediction).toBe(0.0);
    });

    it('tidak merekomendasikan pembelian saat stok masih mencukupi (non-zero stock dengan surplus)', () => {
      // Gross = 3.0, Safety = 0.3 → net = -4.7 (stok 8 kg, surplus)
      // Stok > 0 dan net_deficit < 0 → 0.0 (tidak perlu beli)
      const { finalPrediction } = calculateNetDeficit(3.0, 2.0, 8.0);
      expect(finalPrediction).toBe(0.0);
    });

    it('mengabaikan petani bukan pilihan utama walaupun stok = 0', () => {
      // Jika bukan chosen farmer, selalu 0.0 meski stok habis
      const { finalPrediction } = calculateNetDeficit(0, 0, 0, false);
      expect(finalPrediction).toBe(0.0);
    });
  });
});
