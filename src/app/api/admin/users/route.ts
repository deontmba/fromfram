import { NextRequest, NextResponse } from 'next/server';
import { getSessionUserId, getAuthErrorResponse } from '@/lib/session';
import { getAdminUsers } from '@/controllers/adminController';


export async function GET(req: NextRequest) {
  const session = await getSessionUserId(req);
  if ('error' in session) return getAuthErrorResponse(session.error);

  try {
    const { searchParams } = req.nextUrl;
    const q = searchParams.get('q')?.trim();
    const urut = searchParams.get('urut') ?? 'terbaru';
    const rawPage = searchParams.get('page') ?? '1';
    const rawLimit = searchParams.get('limit') ?? '20';
    const page = Number(rawPage);
    const limit = Number(rawLimit);

    if (
      (q !== undefined && (!q || q.includes('\0'))) ||
      (urut !== 'terbaru' && urut !== 'nama') ||
      !/^[1-9][0-9]*$/.test(rawPage) ||
      !/^[1-9][0-9]*$/.test(rawLimit) ||
      limit > 50 ||
      (page - 1) * limit > 2147483647 ||
      ['q', 'urut', 'page', 'limit'].some((key) => searchParams.getAll(key).length > 1)
    ) {
      return NextResponse.json({ error: 'Parameter daftar tidak valid.' }, { status: 400 });
    }

    const result = await getAdminUsers(session.userId, {
      search: q?.replace(/[\\%_]/g, '\\$&') ?? searchParams.get('search'),
      status: searchParams.get('status'),
      plan: searchParams.get('plan'),
      page,
      limit,
      urut,
    });

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(result.data, { status: result.status });
  } catch (error) {
    console.error('[ADMIN USERS GET ERROR]', error);
    return NextResponse.json(
      { error: 'Gagal mengambil data users.' },
      { status: 500 }
    );
  }
}