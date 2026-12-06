import { NextRequest, NextResponse } from 'next/server';
import { getAuthErrorResponse, getSessionUserId } from '@/lib/session';
import { generateForecast } from '@/controllers/forecastingController';

export async function POST(req: NextRequest) {
  const session = await getSessionUserId(req);
  if ('error' in session) return getAuthErrorResponse(session.error);

  try {
    const body = await req.json();
    const reqHost = req.headers.get('host') || req.headers.get('x-forwarded-host');

    const passthroughHeaders: Record<string, string> = {};
    const cookie = req.headers.get('cookie');
    if (cookie) passthroughHeaders['Cookie'] = cookie;
    const bypass = req.headers.get('x-vercel-protection-bypass');
    if (bypass) passthroughHeaders['x-vercel-protection-bypass'] = bypass;

    const result = await generateForecast(session.userId, body.weekStartDate, reqHost, passthroughHeaders);
    if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json(result.data, { status: result.status });
  } catch (err) {
    console.error('[FORECAST GENERATE ERROR]', err);
    return NextResponse.json({ error: 'Gagal generate forecast.' }, { status: 500 });
  }
}
