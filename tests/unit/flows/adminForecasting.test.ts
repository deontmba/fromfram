// URL and headers are read from env on every call.
process.env.FORECAST_SERVICE_URL = 'http://forecast.test';
process.env.FORECAST_INTERNAL_KEY = 'secret-key';

const mockPrisma: any = {
  user: { findUnique: jest.fn() },
  farmerPurchaseOrder: { findUnique: jest.fn(), updateMany: jest.fn(), update: jest.fn(), upsert: jest.fn() },
  farmer: { upsert: jest.fn() },
  demandForecastLog: { findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
  ingredient: { update: jest.fn() },
  ingredientLedger: { create: jest.fn() },
  $transaction: jest.fn(),
};
jest.mock('@/lib/prisma', () => ({ __esModule: true, default: mockPrisma, prisma: mockPrisma }));
jest.mock('@/lib/session', () => ({ getSessionUserId: jest.fn() })); // jose is ESM-only under jest

import { cancelPO, confirmPO, fulfillPO, generateForecast, updateActualUsage } from '@/controllers/forecastingController';

const PO = {
  id: 'po-abcdef123456',
  status: 'CONFIRMED',
  orderedQtyKg: 20,
  pricePerKg: 1000,
  ingredientId: 'ing1',
  farmer: { name: 'Pak Budi Tani' },
  ingredient: { id: 'ing1' },
};

const mockFetch = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  global.fetch = mockFetch as any;
  mockPrisma.user.findUnique.mockResolvedValue({ role: 'ADMIN' });
  mockPrisma.$transaction.mockImplementation((arg: any) =>
    typeof arg === 'function' ? arg(mockPrisma) : Promise.all(arg));
  mockPrisma.farmerPurchaseOrder.findUnique.mockResolvedValue({ ...PO });
  mockPrisma.farmerPurchaseOrder.updateMany.mockResolvedValue({ count: 1 });
  mockPrisma.ingredient.update.mockResolvedValue({ id: 'ing1', stockKg: 30 });
  mockPrisma.ingredientLedger.create.mockImplementation(({ data }: any) => ({ id: 'led', ...data }));
});

describe('fulfillPO', () => {
  it('403 for a non-admin and reads nothing', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ role: 'NUTRITIONIST' });
    const r: any = await fulfillPO('u1', PO.id);
    expect(r.status).toBe(403);
    expect(mockPrisma.farmerPurchaseOrder.findUnique).not.toHaveBeenCalled();
  });

  it('404 when the PO is missing', async () => {
    mockPrisma.farmerPurchaseOrder.findUnique.mockResolvedValue(null);
    expect(((await fulfillPO('a', 'nope')) as any).status).toBe(404);
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it.each(['FULFILLED', 'CANCELLED'])('400 when status is %s', async (status) => {
    mockPrisma.farmerPurchaseOrder.findUnique.mockResolvedValue({ ...PO, status });
    expect(((await fulfillPO('a', PO.id)) as any).status).toBe(400);
    expect(mockPrisma.ingredient.update).not.toHaveBeenCalled();
  });

  it('claims, increments stock and writes ledger before/after', async () => {
    mockPrisma.farmerPurchaseOrder.findUnique
      .mockResolvedValueOnce({ ...PO })
      .mockResolvedValueOnce({ ...PO, status: 'FULFILLED' });
    const r: any = await fulfillPO('admin1', PO.id);
    expect(r.status).toBe(200);
    expect(mockPrisma.farmerPurchaseOrder.updateMany).toHaveBeenCalledWith({
      where: { id: PO.id, status: { in: ['DRAFT', 'CONFIRMED'] } },
      data: { status: 'FULFILLED', orderedQtyKg: 20, totalPrice: 20000 },
    });
    expect(mockPrisma.ingredient.update).toHaveBeenCalledWith({
      where: { id: 'ing1' }, data: { stockKg: { increment: 20 } },
    });
    expect(r.data.ledger).toMatchObject({
      sourceType: 'PO_FULFILLMENT', purchaseOrderId: PO.id, adminUserId: 'admin1',
      qtyChangeKg: 20, stockBeforeKg: 10, stockAfterKg: 30,
    });
    expect(r.data.ledger.referenceCode).toMatch(/^PO\/PAK-BUDI-TANI\//);
    expect(r.data.purchaseOrder.status).toBe('FULFILLED');
  });

  it('uses the actual received qty when valid', async () => {
    mockPrisma.ingredient.update.mockResolvedValue({ id: 'ing1', stockKg: 15 });
    await fulfillPO('a', PO.id, 5);
    expect(mockPrisma.ingredient.update.mock.calls[0][0].data.stockKg.increment).toBe(5);
    expect(mockPrisma.farmerPurchaseOrder.updateMany.mock.calls[0][0].data.totalPrice).toBe(5000);
  });

  it.each([[0], [-3], [NaN]])('falls back to ordered qty for received=%p', async (q) => {
    await fulfillPO('a', PO.id, q);
    expect(mockPrisma.ingredient.update.mock.calls[0][0].data.stockKg.increment).toBe(20);
  });

  it('409 and no stock added when the claim matches 0 rows (lost race)', async () => {
    mockPrisma.farmerPurchaseOrder.updateMany.mockResolvedValue({ count: 0 });
    const r: any = await fulfillPO('a', PO.id);
    expect(r.status).toBe(409);
    expect(mockPrisma.ingredient.update).not.toHaveBeenCalled();
    expect(mockPrisma.ingredientLedger.create).not.toHaveBeenCalled();
  });

  it('two concurrent fulfills: only one adds stock', async () => {
    let claimed = false;
    mockPrisma.farmerPurchaseOrder.updateMany.mockImplementation(async () => {
      if (claimed) return { count: 0 };
      claimed = true;
      return { count: 1 };
    });
    const results: any[] = await Promise.all([fulfillPO('a', PO.id), fulfillPO('a', PO.id)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(mockPrisma.ingredient.update).toHaveBeenCalledTimes(1);
    expect(mockPrisma.ingredientLedger.create).toHaveBeenCalledTimes(1);
  });
});

describe('forecast service calls carry X-Internal-Key', () => {
  const ok = (body: unknown) => ({ ok: true, json: async () => body, text: async () => '' });

  it('generateForecast posts once to the configured URL with the key', async () => {
    mockFetch.mockResolvedValue(ok({ items: [] }));
    const r: any = await generateForecast('a', '2026-11-09');
    expect(r.status).toBe(200);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch.mock.calls[0][0]).toBe('http://forecast.test/forecast');
    expect(mockFetch.mock.calls[0][1].headers).toEqual({ 'Content-Type': 'application/json', 'X-Internal-Key': 'secret-key' });
  });

  it('updateActualUsage sends the key', async () => {
    mockFetch.mockResolvedValue(ok({ saved: true }));
    await updateActualUsage('a', '2026-11-09', 'ing1', 3);
    expect(mockFetch.mock.calls[0][0]).toBe('http://forecast.test/forecast/actual');
    expect(mockFetch.mock.calls[0][1].headers['X-Internal-Key']).toBe('secret-key');
    expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({
      week_start_date: '2026-11-09', ingredient_id: 'ing1', actual_qty_kg: 3,
    });
  });

  it('non-admin never reaches the Python service', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ role: 'USER' });
    expect(((await generateForecast('u', '2026-11-09')) as any).status).toBe(403);
    expect(((await updateActualUsage('u', 'w', 'i', 1)) as any).status).toBe(403);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('502 when the service returns an error', async () => {
    mockFetch.mockResolvedValue({ ok: false, text: async () => 'boom' });
    const r: any = await generateForecast('a', 'w');
    expect(r.status).toBe(502);
    expect(r.error).toContain('boom');
  });

  it('503 when the service is unreachable', async () => {
    mockFetch.mockRejectedValue(new TypeError('fetch failed'));
    expect(((await generateForecast('a', 'w')) as any).status).toBe(503);
    expect(((await updateActualUsage('a', 'w', 'i', 1)) as any).status).toBe(503);
  });

  it('a failed save of one row does not fail the forecast', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const body = { active_user_count: 1, forecasts: [{ ingredient_id: 'ing1', predicted_qty_kg: 2 }] };
    mockFetch.mockResolvedValue(ok(body));
    mockPrisma.farmer.upsert.mockRejectedValue(new Error('db down'));
    const r: any = await generateForecast('a', '2026-11-09');
    expect(r).toEqual({ data: body, status: 200 });
  });
});

describe('generateForecast saves the run (single write path)', () => {
  const WEEK = '2026-11-09';
  const row = {
    ingredient_id: 'ing1', farmer_id: 'f1', farmer_name: 'Pak Budi', farmer_region: 'Bandung',
    predicted_qty_kg: 4, gross_demand_kg: 9, current_stock_kg: 5, confidence_score: 0.8, price_per_kg: 1000,
  };
  const poKey = { farmerId: 'f1', ingredientId: 'ing1', weekStartDate: new Date(WEEK) };

  beforeEach(() => {
    mockFetch.mockResolvedValue({ ok: true, json: async () => ({ active_user_count: 7, forecasts: [row] }) });
    mockPrisma.farmer.upsert.mockResolvedValue({}); // clearAllMocks keeps the rejection set by an earlier test
    mockPrisma.demandForecastLog.findFirst.mockResolvedValue(null);
    mockPrisma.farmerPurchaseOrder.findUnique.mockResolvedValue(null);
  });

  it('upserts the farmer, logs the forecast and creates a DRAFT PO', async () => {
    expect(((await generateForecast('a', WEEK)) as any).status).toBe(200);
    expect(mockPrisma.farmer.upsert.mock.calls[0][0].where).toEqual({ id: 'f1' });
    expect(mockPrisma.demandForecastLog.create.mock.calls[0][0].data).toMatchObject({
      ingredientId: 'ing1', activeUserCount: 7, predictedQtyKg: 4, confidenceScore: 0.8,
    });
    const po = mockPrisma.farmerPurchaseOrder.upsert.mock.calls[0][0];
    expect(po.where).toEqual({ farmerId_ingredientId_weekStartDate: poKey });
    expect(po.create).toMatchObject({
      ...poKey, status: 'DRAFT', orderedQtyKg: 4, totalPrice: 4000, grossForecastKg: 9, currentStockKg: 5,
    });
  });

  it('updates an existing forecast log instead of adding a second one', async () => {
    mockPrisma.demandForecastLog.findFirst.mockResolvedValue({ id: 'log1' });
    await generateForecast('a', WEEK);
    expect(mockPrisma.demandForecastLog.create).not.toHaveBeenCalled();
    expect(mockPrisma.demandForecastLog.update.mock.calls[0][0].where).toEqual({ id: 'log1' });
  });

  it('refreshes a DRAFT PO', async () => {
    mockPrisma.farmerPurchaseOrder.findUnique.mockResolvedValue({ status: 'DRAFT' });
    await generateForecast('a', WEEK);
    expect(mockPrisma.farmerPurchaseOrder.upsert).toHaveBeenCalledTimes(1);
  });

  it.each(['CONFIRMED', 'FULFILLED', 'CANCELLED'])('never rewrites a %s PO', async (status) => {
    mockPrisma.farmerPurchaseOrder.findUnique.mockResolvedValue({ status });
    await generateForecast('a', WEEK);
    expect(mockPrisma.farmerPurchaseOrder.upsert).not.toHaveBeenCalled();
  });

  it('falls back to the ingredient id when the model sent no farmer', async () => {
    mockFetch.mockResolvedValue({ ok: true, json: async () => ({ forecasts: [{ ingredient_id: 'ing9', predicted_qty_kg: 1 }] }) });
    await generateForecast('a', WEEK);
    expect(mockPrisma.farmer.upsert.mock.calls[0][0].create).toMatchObject({ id: 'ing9', name: 'Mitra Mandiri' });
  });
});

describe('confirmPO / cancelPO status guards', () => {
  it('confirms a DRAFT PO with the edited qty', async () => {
    mockPrisma.farmerPurchaseOrder.findUnique.mockResolvedValue({ ...PO, status: 'DRAFT' });
    mockPrisma.farmerPurchaseOrder.update.mockImplementation(({ data }: any) => data);
    const r: any = await confirmPO('a', PO.id, 7);
    expect(r.status).toBe(200);
    expect(r.data).toMatchObject({ status: 'CONFIRMED', orderedQtyKg: 7, totalPrice: 7000 });
  });

  it('reopens a CANCELLED PO', async () => {
    mockPrisma.farmerPurchaseOrder.findUnique.mockResolvedValue({ ...PO, status: 'CANCELLED' });
    mockPrisma.farmerPurchaseOrder.update.mockImplementation(({ data }: any) => data);
    const r: any = await confirmPO('a', PO.id);
    expect(r.status).toBe(200);
    expect(r.data.status).toBe('CONFIRMED');
  });

  it.each(['CONFIRMED', 'FULFILLED'])('refuses to confirm a %s PO', async (status) => {
    mockPrisma.farmerPurchaseOrder.findUnique.mockResolvedValue({ ...PO, status });
    expect(((await confirmPO('a', PO.id)) as any).status).toBe(400);
    expect(mockPrisma.farmerPurchaseOrder.update).not.toHaveBeenCalled();
  });

  it.each(['DRAFT', 'CONFIRMED'])('cancels a %s PO', async (status) => {
    mockPrisma.farmerPurchaseOrder.findUnique.mockResolvedValue({ ...PO, status });
    mockPrisma.farmerPurchaseOrder.update.mockResolvedValue({ ...PO, status: 'CANCELLED' });
    expect(((await cancelPO('a', PO.id)) as any).status).toBe(200);
  });

  it.each(['FULFILLED', 'CANCELLED'])('refuses to cancel a %s PO (stock already counted)', async (status) => {
    mockPrisma.farmerPurchaseOrder.findUnique.mockResolvedValue({ ...PO, status });
    expect(((await cancelPO('a', PO.id)) as any).status).toBe(400);
    expect(mockPrisma.farmerPurchaseOrder.update).not.toHaveBeenCalled();
  });
});

describe('FORECAST_INTERNAL_KEY missing', () => {
  it('sends an empty key header rather than crashing', async () => {
    const saved = process.env.FORECAST_INTERNAL_KEY;
    delete process.env.FORECAST_INTERNAL_KEY;
    try {
      mockFetch.mockResolvedValue({ ok: true, json: async () => ({}) });
      await updateActualUsage('a', 'w', 'i', 1);
      expect(mockFetch.mock.calls[0][1].headers['X-Internal-Key']).toBe('');
    } finally {
      process.env.FORECAST_INTERNAL_KEY = saved;
    }
  });
});
