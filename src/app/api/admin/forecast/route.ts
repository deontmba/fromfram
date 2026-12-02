import { NextRequest, NextResponse } from 'next/server';
import { getAuthErrorResponse, getSessionUserId } from '@/lib/session';
import { getWeeklyForecast } from '@/controllers/forecastingController';

export async function GET(req: NextRequest) {
  const session = await getSessionUserId(req);
  if ('error' in session) return getAuthErrorResponse(session.error);

  const { searchParams } = new URL(req.url);
  const week = searchParams.get('week');
  if (!week) return NextResponse.json({ error: 'Query param ?week=YYYY-MM-DD diperlukan.' }, { status: 400 });

  try {
    const result = await getWeeklyForecast(session.userId, week);
    if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json(result.data, { status: result.status });
  } catch (err) {
    console.error('[FORECAST GET ERROR]', err);
    return NextResponse.json({ error: 'Gagal mengambil data forecast.' }, { status: 500 });
  }
}
