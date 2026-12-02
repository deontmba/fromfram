import { NextRequest, NextResponse } from 'next/server';
import { getAuthErrorResponse, getSessionUserId } from '@/lib/session';
import { confirmPO } from '@/controllers/forecastingController';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ poId: string }> }) {
  const session = await getSessionUserId(req);
  if ('error' in session) return getAuthErrorResponse(session.error);

  const { poId } = await params;
  try {
    const body = await req.json().catch(() => ({}));
    const result = await confirmPO(session.userId, poId, body.orderedQtyKg);
    if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json(result.data, { status: result.status });
  } catch (err) {
    console.error('[FORECAST CONFIRM ERROR]', err);
    return NextResponse.json({ error: 'Gagal konfirmasi PO.' }, { status: 500 });
  }
}
