// Shape of GET /api/admin/forecast (getWeeklyForecast in forecastingController.ts).

export type POStatus = 'DRAFT' | 'CONFIRMED' | 'FULFILLED' | 'CANCELLED';

export type ForecastFarmer = {
  id: string;
  name: string;
  region: string;
  commodityType?: string;
};

export type ForecastIngredient = {
  id: string;
  name: string;
  origin?: string | null;
  supplierName?: string | null;
  stockKg?: number;
};

export type ForecastPurchaseOrder = {
  id: string;
  status: POStatus;
  forecastedQtyKg: number;
  orderedQtyKg: number;
  pricePerKg: number;
  totalPrice: number;
  confidenceScore: number | null;
  grossForecastKg: number | null;
  currentStockKg: number | null;
  farmer: ForecastFarmer;
  ingredient: ForecastIngredient;
};

/** One province: the backend groups POs by region and names the group after it. */
export type ForecastRegionGroup = {
  regionName: string;
  farmer: ForecastFarmer;
  purchaseOrders: ForecastPurchaseOrder[];
};
