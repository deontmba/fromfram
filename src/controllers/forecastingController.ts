import prisma from '@/lib/prisma';
import { verifyRole } from '@/lib/auth';
import { ledgerSuffix } from '@/lib/ingredientLedger';

const getForecastServiceUrl = (reqHost?: string | null) => {
  const isLocalHost = reqHost && (reqHost.includes('localhost') || reqHost.includes('127.0.0.1'));
  if (isLocalHost) {
    return process.env.FORECAST_SERVICE_URL || 'http://localhost:8001';
  }
  if (reqHost) {
    return `https://${reqHost}/_forecasting`;
  }
  if (process.env.FORECAST_SERVICE_URL) {
    return process.env.FORECAST_SERVICE_URL;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}/_forecasting`;
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}/_forecasting`;
  }
  return 'http://localhost:8001';
};

const getForecastHeaders = (extraHeaders?: Record<string, string>) => {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Internal-Key': process.env.FORECAST_INTERNAL_KEY ?? '',
    ...extraHeaders,
  };
  if (process.env.VERCEL_AUTOMATION_BYPASS_SECRET) {
    headers['x-vercel-protection-bypass'] = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  }
  return headers;
};

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------

const verifyAdmin = (userId: string) => verifyRole(userId, 'ADMIN');

/** One forecast row as returned by the Python service (services/forecasting/schemas.py). */
type ForecastItem = {
  ingredient_id: string;
  farmer_id?: string;
  farmer_name?: string;
  farmer_region?: string;
  predicted_qty_kg?: number;
  gross_demand_kg?: number;
  current_stock_kg?: number;
  confidence_score?: number;
  price_per_kg?: number;
};

const MODEL_VERSION = 'linear_v1';

/**
 * Persists one forecast run: the farmer, the DemandForecastLog row and a DRAFT purchase order
 * per ingredient. This is the only write path for forecasts; the Python service only predicts.
 * POs already CONFIRMED, FULFILLED or CANCELLED are left untouched, so regenerating a week
 * never rewrites what was ordered or received.
 */
async function saveForecast(weekStartDate: string, activeUserCount: number, forecasts: ForecastItem[]) {
  const weekStart = new Date(weekStartDate);

  for (const f of forecasts) {
    try {
      // Without a FarmerSupplyItem the model reuses the ingredient id as the farmer id.
      const farmerId = f.farmer_id || f.ingredient_id;
      const farmerName = f.farmer_name || 'Mitra Mandiri';
      const farmerRegion = f.farmer_region || 'Jawa Barat';
      const predictedQty = Number(f.predicted_qty_kg || 0);
      const pricePerKg = Number(f.price_per_kg || 0);
      const confidenceScore = Number(f.confidence_score || 0.6);

      await prisma.farmer.upsert({
        where: { id: farmerId },
        update: { name: farmerName, region: farmerRegion },
        create: {
          id: farmerId,
          name: farmerName,
          region: farmerRegion,
          commodityType: 'Bahan Baku Mitra',
          isActive: true,
        },
      });

      const logData = {
        activeUserCount,
        predictedQtyKg: predictedQty,
        confidenceScore,
        modelVersion: MODEL_VERSION,
      };
      const existingLog = await prisma.demandForecastLog.findFirst({
        where: { ingredientId: f.ingredient_id, weekStartDate: weekStart },
        select: { id: true },
      });
      if (existingLog) {
        await prisma.demandForecastLog.update({ where: { id: existingLog.id }, data: logData });
      } else {
        await prisma.demandForecastLog.create({
          data: { ingredientId: f.ingredient_id, weekStartDate: weekStart, ...logData },
        });
      }

      const poKey = { farmerId, ingredientId: f.ingredient_id, weekStartDate: weekStart };
      const existingPO = await prisma.farmerPurchaseOrder.findUnique({
        where: { farmerId_ingredientId_weekStartDate: poKey },
        select: { status: true },
      });
      if (existingPO && existingPO.status !== 'DRAFT') continue;

      const poData = {
        forecastedQtyKg: predictedQty,
        orderedQtyKg: predictedQty,
        pricePerKg,
        totalPrice: predictedQty * pricePerKg,
        grossForecastKg: Number(f.gross_demand_kg ?? predictedQty),
        currentStockKg: Number(f.current_stock_kg ?? 0),
        confidenceScore,
      };
      await prisma.farmerPurchaseOrder.upsert({
        where: { farmerId_ingredientId_weekStartDate: poKey },
        update: poData,
        create: { ...poKey, ...poData, status: 'DRAFT' },
      });
    } catch (itemErr) {
      // One bad row must not lose the rest of the run.
      console.error(`[FORECAST] Error saving PO for ingredient ${f.ingredient_id}:`, itemErr);
    }
  }
}

// ---------------------------------------------------------------------------
// Generate Forecast — calls Python ML service
// ---------------------------------------------------------------------------

export async function generateForecast(
  userId: string,
  weekStartDate: string,
  reqHost?: string | null,
  passthroughHeaders?: Record<string, string>
) {
  const authError = await verifyAdmin(userId);
  if (authError) return authError;

  const serviceUrl = getForecastServiceUrl(reqHost);
  const headers = getForecastHeaders(passthroughHeaders);

  try {
    const forecastRes = await fetch(`${serviceUrl}/forecast`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ week_start_date: weekStartDate }),
      signal: AbortSignal.timeout(60000),
    });

    if (!forecastRes.ok) {
      const errText = await forecastRes.text();
      return { error: `Python service error: ${errText}`, status: 502 };
    }

    const forecastData = await forecastRes.json();

    // Saved here, in the same request, so a Vercel function never drops a background save.
    if (forecastData && Array.isArray(forecastData.forecasts)) {
      await saveForecast(weekStartDate, Number(forecastData.active_user_count || 0), forecastData.forecasts);
    }

    return { data: forecastData, status: 200 };
  } catch (err: unknown) {
    const e = err as { name?: string; code?: string; message?: string; cause?: { code?: string } };
    const isConnRefused =
      e?.code === 'ECONNREFUSED' ||
      e?.cause?.code === 'ECONNREFUSED' ||
      e?.message?.includes('fetch failed');

    if (e?.name === 'TimeoutError' || isConnRefused) {
      return {
        error: `Python Forecasting Service tidak dapat dihubungi di ${serviceUrl}. Detail: ${e?.message || 'Connection refused'}`,
        status: 503,
      };
    }
    return { error: e?.message ?? 'Gagal generate forecast', status: 500 };
  }
}

// Helper untuk ekstraksi nama provinsi/wilayah dari string origin atau region
function extractProvince(regionStr?: string | null): string {
  if (!regionStr || regionStr === '-') return 'Wilayah Lainnya';
  const parts = regionStr.split(',').map((p) => p.trim());
  return parts.length > 1 ? parts[parts.length - 1] : parts[0];
}

// ---------------------------------------------------------------------------
// Get Weekly Forecast — ambil dari DB, grouped per Provinsi / Wilayah
// ---------------------------------------------------------------------------

export async function getWeeklyForecast(userId: string, weekStartDate: string) {
  const authError = await verifyAdmin(userId);
  if (authError) return authError;

  const orders = await prisma.farmerPurchaseOrder.findMany({
    where: { weekStartDate: new Date(weekStartDate) },
    include: {
      farmer: true,
      ingredient: true,
    },
    orderBy: [
      { farmer: { region: 'asc' } },
      { ingredient: { name: 'asc' } },
    ],
  });

  // Group by Provinsi / Wilayah, pastikan setiap ingredient unik (tidak ada duplikasi baris PO)
  const seenInProvince = new Set<string>();
  type RegionGroup = {
    regionName: string;
    farmer: { id: string; name: string; region: string; commodityType: string };
    purchaseOrders: typeof orders;
  };

  const grouped = orders.reduce((acc: Record<string, RegionGroup>, curr) => {
    const rawOrigin = curr.ingredient?.origin || curr.farmer?.region || 'Lainnya';
    const province = extractProvince(rawOrigin);
    const dedupKey = `${province}_${curr.ingredientId}`;

    if (seenInProvince.has(dedupKey)) {
      return acc; // Lewati jika sudah ada baris untuk ingredient yang sama di provinsi ini
    }
    seenInProvince.add(dedupKey);

    if (!acc[province]) {
      acc[province] = {
        regionName: province,
        farmer: {
          id: province,
          name: province,
          region: `Sentra Pengadaan ${province}`,
          commodityType: 'Logistik Terpadu',
        },
        purchaseOrders: [],
      };
    }
    acc[province].purchaseOrders.push(curr);
    return acc;
  }, {});

  return { data: Object.values(grouped), status: 200 };
}

// ---------------------------------------------------------------------------
// Confirm single PO
// ---------------------------------------------------------------------------

export async function confirmPO(userId: string, poId: string, orderedQtyKg?: number) {
  const authError = await verifyAdmin(userId);
  if (authError) return authError;

  const existing = await prisma.farmerPurchaseOrder.findUnique({ where: { id: poId } });
  if (!existing) return { error: `Purchase Order dengan ID ${poId} tidak ditemukan.`, status: 404 };
  // A CANCELLED PO may be reopened. Re-confirming a FULFILLED one would let it be fulfilled (and stocked) twice.
  if (existing.status === 'CONFIRMED' || existing.status === 'FULFILLED') {
    return { error: `Purchase Order ini sudah berstatus ${existing.status}.`, status: 400 };
  }

  const finalQty = orderedQtyKg !== undefined ? orderedQtyKg : Number(existing.orderedQtyKg);
  const finalPrice = finalQty * Number(existing.pricePerKg);

  const updated = await prisma.farmerPurchaseOrder.update({
    where: { id: poId },
    data: {
      status: 'CONFIRMED',
      confirmedAt: new Date(),
      orderedQtyKg: finalQty,
      totalPrice: finalPrice,
    },
  });

  return { data: updated, status: 200 };
}

// ---------------------------------------------------------------------------
// Confirm All DRAFT POs for a given week
// ---------------------------------------------------------------------------

export async function confirmAllPO(userId: string, weekStartDate: string) {
  const authError = await verifyAdmin(userId);
  if (authError) return authError;

  const result = await prisma.farmerPurchaseOrder.updateMany({
    where: {
      weekStartDate: new Date(weekStartDate),
      status: 'DRAFT',
    },
    data: {
      status: 'CONFIRMED',
      confirmedAt: new Date(),
    },
  });

  return { data: { updatedCount: result.count }, status: 200 };
}

// ---------------------------------------------------------------------------
// Cancel single PO
// ---------------------------------------------------------------------------

export async function cancelPO(userId: string, poId: string) {
  const authError = await verifyAdmin(userId);
  if (authError) return authError;

  const existing = await prisma.farmerPurchaseOrder.findUnique({ where: { id: poId } });
  if (!existing) return { error: `Purchase Order dengan ID ${poId} tidak ditemukan.`, status: 404 };
  // A fulfilled PO already added stock; cancelling it would leave the ledger inconsistent.
  if (existing.status === 'FULFILLED' || existing.status === 'CANCELLED') {
    return { error: `Purchase Order ini sudah berstatus ${existing.status}.`, status: 400 };
  }

  const updated = await prisma.farmerPurchaseOrder.update({
    where: { id: poId },
    data: { status: 'CANCELLED' },
  });

  return { data: updated, status: 200 };
}

// ---------------------------------------------------------------------------
// Update actual usage — proxies to Python service
// ---------------------------------------------------------------------------

export async function updateActualUsage(
  userId: string,
  weekStartDate: string,
  ingredientId: string,
  actualQtyKg: number,
) {
  const authError = await verifyAdmin(userId);
  if (authError) return authError;

  const serviceUrl = getForecastServiceUrl();
  const headers = getForecastHeaders();

  try {
    const res = await fetch(`${serviceUrl}/forecast/actual`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        week_start_date: weekStartDate,
        ingredient_id: ingredientId,
        actual_qty_kg: actualQtyKg,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      const errText = await res.text();
      return { error: `Python service error: ${errText}`, status: 502 };
    }

    const data = await res.json();
    return { data, status: 200 };
  } catch {
    return { error: 'Python Forecasting Service tidak dapat dihubungi.', status: 503 };
  }
}

// ---------------------------------------------------------------------------
// Fulfill PO (Penerimaan Panen) — Tambah Stok & Catat Otomatis ke IngredientLedger
// ---------------------------------------------------------------------------

export async function fulfillPO(
  userId: string,
  poId: string,
  actualReceivedQtyKg?: number
) {
  const authError = await verifyAdmin(userId);
  if (authError) return authError;

  const po = await prisma.farmerPurchaseOrder.findUnique({
    where: { id: poId },
    include: {
      ingredient: true,
      farmer: true,
    },
  });

  if (!po) {
    return { error: `Purchase Order dengan ID ${poId} tidak ditemukan.`, status: 404 };
  }

  if (po.status === 'FULFILLED' || po.status === 'CANCELLED') {
    return { error: `Purchase Order ini sudah berstatus ${po.status}.`, status: 400 };
  }

  const receivedQty = actualReceivedQtyKg !== undefined && Number.isFinite(actualReceivedQtyKg) && actualReceivedQtyKg > 0
    ? actualReceivedQtyKg
    : Number(po.orderedQtyKg);

  const randomSuffix = ledgerSuffix();
  const ledgerCode = `#BB-PO-${randomSuffix}`;
  const refCode = `PO/${po.farmer.name.replace(/\s+/g, '-').toUpperCase()}/${randomSuffix}`;

  const result = await prisma.$transaction(async (tx) => {
    // Conditional update: a second concurrent fulfill matches 0 rows and adds no stock.
    const claimed = await tx.farmerPurchaseOrder.updateMany({
      where: { id: poId, status: { in: ['DRAFT', 'CONFIRMED'] } },
      data: {
        status: 'FULFILLED',
        orderedQtyKg: receivedQty,
        totalPrice: receivedQty * Number(po.pricePerKg),
      },
    });
    if (claimed.count === 0) return null;

    const updatedIngredient = await tx.ingredient.update({
      where: { id: po.ingredientId },
      data: { stockKg: { increment: receivedQty } },
    });
    const updatedPO = await tx.farmerPurchaseOrder.findUnique({ where: { id: poId } });
    const createdLedger = await tx.ingredientLedger.create({
      data: {
        ingredientId: po.ingredientId,
        sourceType: 'PO_FULFILLMENT',
        status: 'COMPLETED',
        code: ledgerCode,
        referenceCode: refCode,
        purchaseOrderId: poId,
        adminUserId: userId,
        qtyChangeKg: receivedQty,
        stockBeforeKg: updatedIngredient.stockKg - receivedQty,
        stockAfterKg: updatedIngredient.stockKg,
        notes: `Penerimaan panen dari ${po.farmer.name} (PO: ${poId.slice(-6)})`,
      },
    });
    return { updatedPO, updatedIngredient, createdLedger };
  });

  if (!result) {
    return { error: 'Purchase Order ini sudah diproses.', status: 409 };
  }
  const { updatedPO, updatedIngredient, createdLedger } = result;

  return {
    data: {
      purchaseOrder: updatedPO,
      ingredient: updatedIngredient,
      ledger: createdLedger,
    },
    status: 200,
  };
}
