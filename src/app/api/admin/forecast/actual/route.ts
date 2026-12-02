import { NextRequest, NextResponse } from 'next/server';
import { getAuthErrorResponse, getSessionUserId } from '@/lib/session';
import { updateActualUsage } from '@/controllers/forecastingController';

// PATCH /api/admin/forecast/actual
export async function PATCH(req: NextRequest) {
  const session = await getSessionUserId(req);
  if ('error' in session) return getAuthErrorResponse(session.error);

  try {
    const body = await req.json();
    const result = await updateActualUsage(session.userId, body.weekStartDate, body.ingredientId, body.actualQtyKg);
    if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json(result.data, { status: result.status });
  } catch (err) {
    console.error('[FORECAST ACTUAL ERROR]', err);
    return NextResponse.json({ error: 'Gagal update actual usage.' }, { status: 500 });
  }
}
