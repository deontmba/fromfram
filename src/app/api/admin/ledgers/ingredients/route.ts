import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { verifyAdminRequest as verifyAdmin } from '@/lib/auth';


// GET /api/admin/ledgers/ingredients
export async function GET(req: NextRequest) {
  const auth = await verifyAdmin(req);
  if ('error' in auth) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search')?.trim() || '';
    const filter = searchParams.get('filter')?.trim() || 'all'; // all, inbound, outbound, qc, adjust
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.max(1, parseInt(searchParams.get('limit') || '5', 10));
    const skip = (page - 1) * limit;

    // Filter and search are ANDed: both may use OR, and the search must not replace the filter.
    const conditions: Prisma.IngredientLedgerWhereInput[] = [];

    if (filter === 'inbound') {
      conditions.push({
        OR: [
          { sourceType: 'PO_FULFILLMENT' },
          { AND: [{ sourceType: 'ADMIN_EDIT' }, { qtyChangeKg: { gt: 0 } }] },
        ],
      });
    } else if (filter === 'outbound') {
      conditions.push({
        OR: [
          { sourceType: 'USER_PURCHASE' },
          { AND: [{ sourceType: 'ADMIN_EDIT' }, { qtyChangeKg: { lt: 0 } }] },
        ],
      });
    } else if (filter === 'qc') {
      conditions.push({ status: 'MENUNGGU_DIKONFIRMASI' });
    } else if (filter === 'adjust') {
      conditions.push({ sourceType: 'ADMIN_EDIT' });
    }

    if (search) {
      conditions.push({ OR: [
        { code: { contains: search, mode: 'insensitive' } },
        { referenceCode: { contains: search, mode: 'insensitive' } },
        { notes: { contains: search, mode: 'insensitive' } },
        { menuName: { contains: search, mode: 'insensitive' } },
        { ingredient: { name: { contains: search, mode: 'insensitive' } } },
        { ingredient: { supplierName: { contains: search, mode: 'insensitive' } } },
      ] });
    }
    const where: Prisma.IngredientLedgerWhereInput = conditions.length ? { AND: conditions } : {};

    const [total, ledgers, totalStockResult] = await Promise.all([
      prisma.ingredientLedger.count({ where }),
      prisma.ingredientLedger.findMany({
        where,
        include: {
          ingredient: { select: { id: true, name: true, origin: true, supplierName: true, stockKg: true } },
          adminUser: { select: { id: true, name: true, email: true } },
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.ingredient.aggregate({
        _sum: { stockKg: true },
      }),
    ]);

    const currentStockKg = totalStockResult._sum.stockKg ?? 0;

    // Low stock count (safety stock < 20kg)
    const lowStockCount = await prisma.ingredient.count({
      where: { stockKg: { lt: 20 } },
    });

    return NextResponse.json({
      data: ledgers,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      kpis: {
        currentStockKg,
        lowStockCount,
      },
    });
  } catch (error) {
    console.error('[GET INGREDIENT LEDGERS ERROR]', error);
    return NextResponse.json({ error: 'Gagal memuat catatan bahan baku.' }, { status: 500 });
  }
}
