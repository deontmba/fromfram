import { NextRequest, NextResponse } from 'next/server';
import { Prisma, TransactionStatus } from '@prisma/client';
import prisma from '@/lib/prisma';
import { verifyAdminRequest as verifyAdmin } from '@/lib/auth';


// GET /api/admin/ledgers/transactions
export async function GET(req: NextRequest) {
  const auth = await verifyAdmin(req);
  if ('error' in auth) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search')?.trim() || '';
    const status = searchParams.get('status')?.trim() || 'all';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.max(1, parseInt(searchParams.get('limit') || '5', 10));
    const skip = (page - 1) * limit;

    const where: Prisma.TransactionLedgerWhereInput = {};

    // An unknown status used to reach Prisma and fail with a 500; it is now ignored like 'all'.
    if ((Object.values(TransactionStatus) as string[]).includes(status)) {
      where.status = status as TransactionStatus;
    }

    if (search) {
      where.OR = [
        { code: { contains: search, mode: 'insensitive' } },
        { referenceCode: { contains: search, mode: 'insensitive' } },
        { user: { name: { contains: search, mode: 'insensitive' } } },
        { user: { email: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [total, ledgers, statsGroup] = await Promise.all([
      prisma.transactionLedger.count({ where }),
      prisma.transactionLedger.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, email: true, subscriptions: { select: { planType: true, servings: true, status: true }, take: 1 } } },
          transaction: { select: { id: true, amount: true, status: true, paidAt: true, createdAt: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.transactionLedger.groupBy({
        by: ['status'],
        _count: true,
      }),
    ]);

    // KPI stats calculations
    const totalRecords = await prisma.transactionLedger.count();
    const pendingCount = statsGroup.find((g: { status: string }) => g.status === 'PENDING')?._count || 0;
    const completedCount = statsGroup.find((g: { status: string }) => g.status === 'COMPLETED')?._count || 0;

    return NextResponse.json({
      data: ledgers,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      kpis: {
        totalRecords,
        pendingCount,
        completedCount,
      },
    });
  } catch (error) {
    console.error('[GET TRANSACTION LEDGERS ERROR]', error);
    return NextResponse.json({ error: 'Gagal memuat catatan transaksi.' }, { status: 500 });
  }
}
