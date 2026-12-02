import { NextRequest, NextResponse } from 'next/server';
import { getAuthErrorResponse, getSessionUserId } from '@/lib/session';
import { cancelPO } from '@/controllers/forecastingController';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ poId: string }> }) {
  const session = await getSessionUserId(req);
  if ('error' in session) return getAuthErrorResponse(session.error);

  const { poId } = await params;
  try {
    const result = await cancelPO(session.userId, poId);
    if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json(result.data, { status: result.status });
  } catch (err) {
    console.error('[FORECAST CANCEL ERROR]', err);
    return NextResponse.json({ error: 'Gagal cancel PO.' }, { status: 500 });
  }
}
