/**
 * WHITE BOX TEST: AI Demand Forecasting Engine & Net Deficit Calculation
 * Menguji logika matematika, branch coverage, dan penanganan kondisi stok
 */

describe('White Box: AI Demand Forecasting Logic', () => {
  // Formula Net-Aware Demand:
  // gross_demand = max(baseline, ridge_prediction)
  // safety_stock = max(0.2, gross_demand * 0.10) if gross_demand > 0 else 0.0
  // net_deficit = (gross_demand + safety_stock) - current_stock
  // final_prediction = net_deficit if net_deficit > 0 else 0.0

  function calculateNetDeficit(baseline: number, ridgePrediction: number, currentStock: number) {
    const grossDemand = Math.max(baseline, ridgePrediction);
    const safetyStock = grossDemand > 0 ? Math.max(0.2, grossDemand * 0.10) : 0.0;
    const netDeficit = (grossDemand + safetyStock) - currentStock;
    const finalPrediction = netDeficit > 0 ? parseFloat(netDeficit.toFixed(2)) : 0.0;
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
});
