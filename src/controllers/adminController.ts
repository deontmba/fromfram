import { Prisma, SubscriptionStatus, TransactionStatus, DeliveryStatus } from '@prisma/client';
import prisma from '@/lib/prisma';
import { verifyRole } from '@/lib/auth';
import { formatRelativeTime } from '@/lib/format';
import { addDays, atJakartaTime, jakartaDayOfWeek } from '@/lib/week';

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------

const verifyAdmin = (userId: string) => verifyRole(userId, 'ADMIN');

// "Today" is the Jakarta calendar day, not the server's (UTC on Vercel).
function getTodayRange() {
  const start = atJakartaTime(new Date(), 0);
  return { start, end: new Date(addDays(start, 1).getTime() - 1) };
}


// ---------------------------------------------------------------------------
// Admin Users — dengan search, pagination, filter status, total deliveries
// ---------------------------------------------------------------------------

export async function getAdminUsers(
  userId: string,
  filters: {
    search?: string | null;
    status?: string | null;
    plan?: string | null;
    page?: number;
    limit?: number;
  } = {}
) {
  const authError = await verifyAdmin(userId);
  if (authError) return authError;

  const { search, status, plan, page = 1, limit = 20 } = filters;
  const skip = (page - 1) * limit;

  const where = {
    role: 'USER' as const,
    ...(search && {
      OR: [
        { name: { contains: search, mode: 'insensitive' as const } },
        { email: { contains: search, mode: 'insensitive' as const } },
      ],
    }),
    ...(status && {
      subscriptions: {
        some: {
          status: status as 'UNPAID' | 'ACTIVE' | 'PAUSED' | 'CANCELLED',
        },
      },
    }),
    ...(plan && {
      subscriptions: {
        some: {
          planType: plan as 'MINGGUAN' | 'BULANAN' | 'TAHUNAN',
        },
      },
    }),
  };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        addresses: {
          where: { isDefault: true },
          select: { street: true, city: true, phoneNumber: true },
          take: 1,
        },
        subscriptions: {
          select: {
            planType: true,
            servings: true,
            status: true,
            startDate: true,
            goal: { select: { name: true } },
          },
          take: 1,
        },
        weeklyBoxes: {
          where: { status: { in: ['PENDING_SELECTION', 'LOCKED'] } },
          select: {
            deliveries: {
              where: { status: { not: 'DELIVERED' } },
              orderBy: { deliveryDate: 'asc' },
              select: { deliveryDate: true },
              take: 1,
            },
          },
          orderBy: { weekStartDate: 'desc' },
          take: 1,
        },
        // Hitung total delivery per user
        _count: {
          select: { deliveries: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),

    prisma.user.count({ where }),
  ]);

  const data = users.map((u) => {
    const sub = u.subscriptions[0] ?? null;
    const box = u.weeklyBoxes[0] ?? null;
    const defaultAddress = u.addresses[0] ?? null;

    return {
      id: u.id,
      name: u.name,
      email: u.email,
      joinedAt: u.createdAt,
      address: defaultAddress
        ? `${defaultAddress.street}, ${defaultAddress.city}`
        : null,
      phoneNumber: defaultAddress?.phoneNumber ?? null,
      plan: sub?.planType ?? null,
      servings: sub?.servings ?? null,
      subscriptionStatus: sub?.status ?? null,
      goal: sub?.goal?.name ?? null,
      nextDelivery: box?.deliveries[0]?.deliveryDate ?? null,
      totalDeliveries: u._count.deliveries,
    };
  });

  return {
    data: {
      data,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    },
    status: 200,
  };
}

// ---------------------------------------------------------------------------
// Admin Deliveries — dengan search, filter date, filter mealType, pagination
// ---------------------------------------------------------------------------

export async function getAdminDeliveries(
  userId: string,
  filters: {
    status?: string | null;
    area?: string | null;
    date?: string | null;
    mealType?: string | null;
    search?: string | null;
    page?: number;
    limit?: number;
  } = {}
) {
  const authError = await verifyAdmin(userId);
  if (authError) return authError;

  const {
    status: statusFilter,
    area: areaFilter,
    date: dateFilter,
    mealType,
    search,
    page = 1,
    limit = 10,
  } = filters;

  const skip = (page - 1) * limit;

  const where: Prisma.DeliveryWhereInput = {
    ...(statusFilter && statusFilter !== 'all' && {
      status: statusFilter as 'PREPARING' | 'SHIPPED' | 'DELIVERED',
    }),
    ...(areaFilter && areaFilter !== 'all' && {
      address: {
        city: { contains: areaFilter, mode: 'insensitive' as const },
      },
    }),
    ...(dateFilter && {
      deliveryDate: dateFilter,
    }),
    ...(mealType && mealType !== 'all' && {
      mealType: mealType as 'LUNCH' | 'DINNER',
    }),
    ...(search && {
      user: {
        name: { contains: search, mode: 'insensitive' as const },
      },
    }),
  };

  const [deliveries, total] = await Promise.all([
    prisma.delivery.findMany({
      where,
      select: {
        id: true,
        deliveryDate: true,
        mealType: true,
        status: true,
        shippedAt: true,
        deliveredAt: true,
        user: {
          select: {
            id: true,
            name: true,
            subscriptions: {
              select: { planType: true },
              take: 1,
            },
          },
        },
        address: {
          select: { street: true, city: true, province: true },
        },
        weeklyBox: {
          select: {
            mealSelections: {
              select: {
                dayOfWeek: true,
                mealType: true,
                recipe: { select: { name: true } },
              },
            },
          },
        },
      },
      orderBy: { deliveryDate: 'desc' },
      skip,
      take: limit,
    }),

    prisma.delivery.count({ where }),
  ]);

  const data = deliveries.map((d) => {
    const dayEnum = jakartaDayOfWeek(new Date(d.deliveryDate));

    // Match selection by dayOfWeek DAN mealType sekaligus
    const matchedSelection = d.weeklyBox?.mealSelections.find(
      (s) => s.dayOfWeek === dayEnum && s.mealType === d.mealType
    );

    return {
      id: d.id,
      user: d.user.name,
      userId: d.user.id,
      mealType: d.mealType,
      menu: matchedSelection?.recipe?.name ?? 'Menu tidak tersedia',
      address: d.address
        ? `${d.address.street}, ${d.address.city}, ${d.address.province}`
        : '-',
      plan: d.user.subscriptions[0]?.planType ?? null,
      deliveryDate: d.deliveryDate,
      status: d.status,
      shippedAt: d.shippedAt,
      deliveredAt: d.deliveredAt,
    };
  });

  return {
    data: {
      data,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    },
    status: 200,
  };
}

// ---------------------------------------------------------------------------
// Advance Delivery Status
// ---------------------------------------------------------------------------

export async function advanceDelivery(userId: string, deliveryId: string) {
  const authError = await verifyAdmin(userId);
  if (authError) return authError;

  const delivery = await prisma.delivery.findUnique({
    where: { id: deliveryId },
    select: { id: true, status: true, weeklyBoxId: true },
  });

  if (!delivery) {
    return { error: 'Delivery not found.', status: 404 };
  }

  if (delivery.status === 'DELIVERED') {
    return {
      error: 'Delivery is already DELIVERED. Cannot advance further.',
      status: 400,
    };
  }

  const nextStatus = delivery.status === 'PREPARING' ? 'SHIPPED' : 'DELIVERED';
  const now = new Date();

  const updated = await prisma.delivery.update({
    where: { id: deliveryId },
    data: {
      status: nextStatus,
      ...(nextStatus === 'SHIPPED' && { shippedAt: now }),
      ...(nextStatus === 'DELIVERED' && { deliveredAt: now }),
    },
    select: {
      id: true,
      status: true,
      shippedAt: true,
      deliveredAt: true,
    },
  });

  // Jika semua delivery dalam WeeklyBox sudah DELIVERED, set box ke COMPLETED
  if (nextStatus === 'DELIVERED') {
    const pendingCount = await prisma.delivery.count({
      where: {
        weeklyBoxId: delivery.weeklyBoxId,
        status: { not: 'DELIVERED' },
      },
    });

    if (pendingCount === 0) {
      await prisma.weeklyBox.update({
        where: { id: delivery.weeklyBoxId },
        data: { status: 'COMPLETED' },
      });
    }
  }

  return {
    data: {
      message: `Delivery advanced to ${nextStatus}.`,
      data: updated,
    },
    status: 200,
  };
}

const DELIVERY_STATUSES = ['PREPARING', 'SHIPPED', 'DELIVERED'];

export async function createAdminDelivery(
  adminId: string,
  input: {
    userId: string;
    menu: string;
    address: string;
    deliveryDate: string;
    status: string;
    mealType?: string;
  }
) {
  const authError = await verifyAdmin(adminId);
  if (authError) return authError;

  const { userId, menu, address: addressText, deliveryDate: dateStr, status, mealType = 'LUNCH' } = input;

  if (!DELIVERY_STATUSES.includes(status)) {
    return { error: 'Status pengiriman tidak valid.', status: 400 };
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true },
  });
  if (!user) {
    return { error: 'User tidak ditemukan.', status: 404 };
  }

  // Find or create address
  let address = await prisma.address.findFirst({
    where: { userId, isDefault: true },
  }) ?? await prisma.address.findFirst({
    where: { userId },
  });

  if (!address) {
    const parts = addressText.split(',').map((s) => s.trim());
    const city = parts[0] || 'Jakarta';
    const province = parts[1] || 'DKI Jakarta';

    address = await prisma.address.create({
      data: {
        userId,
        recipientName: user.name,
        label: 'Manual Admin',
        street: addressText || 'Jl. Raya',
        city,
        province,
        postalCode: '12345',
        isDefault: true,
      },
    });
  } else if (addressText && addressText !== `${address.city}, ${address.province}` && addressText !== address.street) {
    // New row for this delivery only — never overwrite the customer's saved address.
    const parts = addressText.split(',').map((s) => s.trim());
    address = await prisma.address.create({
      data: {
        userId,
        recipientName: address.recipientName ?? user.name,
        phoneNumber: address.phoneNumber,
        label: 'Manual Admin',
        street: addressText,
        city: parts[0] || address.city,
        province: parts[1] || address.province,
        postalCode: address.postalCode,
        isDefault: false,
      },
    });
  }

  const deliveryDate = dateStr ? new Date(dateStr) : new Date();

  // Find or create weeklyBox
  let weeklyBox = await prisma.weeklyBox.findFirst({
    where: {
      userId,
      weekStartDate: { lte: deliveryDate },
      weekEndDate: { gte: deliveryDate },
    },
  });

  if (!weeklyBox) {
    const weekStart = new Date(deliveryDate);
    const day = weekStart.getDay();
    const diff = weekStart.getDate() - day + (day === 0 ? -6 : 1);
    weekStart.setDate(diff);
    weekStart.setHours(0, 0, 0, 0);

    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);

    const deadline = new Date(weekStart);
    deadline.setDate(deadline.getDate() - 2);

    weeklyBox = await prisma.weeklyBox.findFirst({
      where: { userId, weekStartDate: weekStart },
    });

    if (!weeklyBox) {
      weeklyBox = await prisma.weeklyBox.create({
        data: {
          userId,
          weekStartDate: weekStart,
          weekEndDate: weekEnd,
          selectionDeadline: deadline,
          status: 'LOCKED',
        },
      });
    }
  }

  const delivery = await prisma.delivery.create({
    data: {
      userId,
      weeklyBoxId: weeklyBox.id,
      addressId: address.id,
      deliveryDate,
      mealType: (mealType === 'DINNER' ? 'DINNER' : 'LUNCH'),
      status: status as 'PREPARING' | 'SHIPPED' | 'DELIVERED',
    },
  });

  if (menu && menu !== 'Menu tidak tersedia') {
    let recipe = await prisma.recipe.findFirst({
      where: { name: { equals: menu, mode: 'insensitive' } },
    });

    if (!recipe) {
      const nut = await prisma.user.findFirst({ where: { role: 'NUTRITIONIST' } });
      recipe = await prisma.recipe.create({
        data: {
          name: menu,
          description: 'Resep dibuat oleh admin.',
          calories: 500,
          protein: 30,
          servings: 1,
          nutritionistId: nut?.id ?? userId,
        },
      });
    }

    const dayEnum = jakartaDayOfWeek(deliveryDate);

    const selection = await prisma.mealSelection.findFirst({
      where: {
        weeklyBoxId: weeklyBox.id,
        dayOfWeek: dayEnum,
        mealType: delivery.mealType,
      },
    });

    if (selection) {
      await prisma.mealSelection.update({
        where: { id: selection.id },
        data: { recipeId: recipe.id },
      });
    } else {
      await prisma.mealSelection.create({
        data: {
          weeklyBoxId: weeklyBox.id,
          recipeId: recipe.id,
          dayOfWeek: dayEnum,
          mealType: delivery.mealType,
          serving: 1,
        },
      });
    }
  }

  return { data: { success: true, data: delivery }, status: 201 };
}

export async function updateAdminDelivery(
  adminId: string,
  deliveryId: string,
  input: {
    userId?: string;
    menu?: string;
    address?: string;
    deliveryDate?: string;
    status?: string;
  }
) {
  const authError = await verifyAdmin(adminId);
  if (authError) return authError;

  const delivery = await prisma.delivery.findUnique({
    where: { id: deliveryId },
  });

  if (!delivery) {
    return { error: 'Delivery tidak ditemukan.', status: 404 };
  }

  const { menu, address: addressText, deliveryDate: dateStr, status } = input;

  if (status && !DELIVERY_STATUSES.includes(status)) {
    return { error: 'Status pengiriman tidak valid.', status: 400 };
  }

  const updateData: Prisma.DeliveryUncheckedUpdateInput = {};
  if (status) {
    updateData.status = status as 'PREPARING' | 'SHIPPED' | 'DELIVERED';
    if (status === 'SHIPPED') updateData.shippedAt = new Date();
    if (status === 'DELIVERED') updateData.deliveredAt = new Date();
  }
  if (dateStr) {
    updateData.deliveryDate = new Date(dateStr);
  }

  if (addressText) {
    // New row for this delivery only — the old address belongs to the customer and other deliveries.
    const current = await prisma.address.findUnique({ where: { id: delivery.addressId } });
    const parts = addressText.split(',').map((s) => s.trim());
    const newAddress = await prisma.address.create({
      data: {
        userId: delivery.userId,
        recipientName: current?.recipientName ?? null,
        phoneNumber: current?.phoneNumber ?? null,
        label: 'Manual Admin',
        street: addressText,
        city: parts[0] || current?.city || 'Jakarta',
        province: parts[1] || current?.province || 'DKI Jakarta',
        postalCode: current?.postalCode ?? '12345',
        isDefault: false,
      },
    });
    updateData.addressId = newAddress.id;
  }

  if (menu && menu !== 'Menu tidak tersedia') {
    let recipe = await prisma.recipe.findFirst({
      where: { name: { equals: menu, mode: 'insensitive' } },
    });

    if (!recipe) {
      const nut = await prisma.user.findFirst({ where: { role: 'NUTRITIONIST' } });
      recipe = await prisma.recipe.create({
        data: {
          name: menu,
          description: 'Resep dibuat oleh admin.',
          calories: 500,
          protein: 30,
          servings: 1,
          nutritionistId: nut?.id ?? delivery.userId,
        },
      });
    }

    const targetDate = dateStr ? new Date(dateStr) : delivery.deliveryDate;
    const dayEnum = jakartaDayOfWeek(targetDate);

    const selection = await prisma.mealSelection.findFirst({
      where: {
        weeklyBoxId: delivery.weeklyBoxId,
        dayOfWeek: dayEnum,
        mealType: delivery.mealType,
      },
    });

    if (selection) {
      await prisma.mealSelection.update({
        where: { id: selection.id },
        data: { recipeId: recipe.id },
      });
    } else {
      await prisma.mealSelection.create({
        data: {
          weeklyBoxId: delivery.weeklyBoxId,
          recipeId: recipe.id,
          dayOfWeek: dayEnum,
          mealType: delivery.mealType,
          serving: 1,
        },
      });
    }
  }

  const updated = await prisma.delivery.update({
    where: { id: deliveryId },
    data: updateData,
  });

  return { data: { success: true, data: updated }, status: 200 };
}

export async function deleteAdminDelivery(adminId: string, deliveryId: string) {
  const authError = await verifyAdmin(adminId);
  if (authError) return authError;

  const delivery = await prisma.delivery.findUnique({
    where: { id: deliveryId },
  });

  if (!delivery) {
    return { error: 'Delivery tidak ditemukan.', status: 404 };
  }

  await prisma.delivery.delete({
    where: { id: deliveryId },
  });

  return { data: { success: true, message: 'Delivery berhasil dihapus.' }, status: 200 };
}

export async function getAdminDashboardStats(adminId: string) {
  const authError = await verifyAdmin(adminId);
  if (authError) return authError;

  const { start: todayStart, end: todayEnd } = getTodayRange();

  const [totalUsers, activeSubscriptions, todayDeliveriesCount, recentUsers, recentDeliveries, recentTransactions] = await Promise.all([
    prisma.user.count({ where: { role: 'USER' } }),
    prisma.subscription.count({ where: { status: 'ACTIVE' } }),
    prisma.delivery.count({
      where: {
        deliveryDate: {
          gte: todayStart,
          lte: todayEnd,
        },
      },
    }),
    prisma.user.findMany({
      where: { role: 'USER' },
      orderBy: { createdAt: 'desc' },
      take: 5,
    }),
    prisma.delivery.findMany({
      orderBy: { deliveryDate: 'desc' },
      take: 5,
      include: {
        user: { select: { name: true } },
      },
    }),
    prisma.transaction.findMany({
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: {
        user: { select: { name: true } },
      },
    }),
  ]);

  const activities: Array<{ text: string; time: string; timestamp: Date; icon: string }> = [];

  recentUsers.forEach((u) => {
    activities.push({
      text: `Pengguna Baru: ${u.name} (${u.email}) bergabung ke platform.`,
      time: formatRelativeTime(u.createdAt),
      timestamp: u.createdAt,
      icon: "user",
    });
  });

  recentDeliveries.forEach((d) => {
    activities.push({
      text: `Pengiriman: Order untuk ${d.user.name} berstatus ${d.status === 'PREPARING' ? 'Disiapkan' : d.status === 'SHIPPED' ? 'Dikirim' : 'Selesai'}.`,
      time: formatRelativeTime(d.shippedAt || d.deliveredAt || d.deliveryDate),
      timestamp: d.shippedAt || d.deliveredAt || d.deliveryDate,
      icon: "delivery",
    });
  });

  recentTransactions.forEach((t) => {
    activities.push({
      text: `Transaksi ${t.status === 'COMPLETED' ? 'Lunas' : t.status === 'PENDING' ? 'Pending' : 'Gagal'}: Rp ${t.amount.toLocaleString('id-ID')} oleh ${t.user.name}.`,
      time: formatRelativeTime(t.createdAt),
      timestamp: t.createdAt,
      icon: "payment",
    });
  });

  activities.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  const finalActivities = activities.slice(0, 5);

  return {
    data: {
      totalUsers,
      activeSubscriptions,
      todayDeliveries: todayDeliveriesCount,
      activities: finalActivities,
    },
    status: 200,
  };
}



function countsByKey(keys: string[], rows: { key: string; count: number }[]) {
  const result: Record<string, number> = Object.fromEntries(keys.map((k) => [k, 0]));
  for (const row of rows) result[row.key] = row.count;
  return result;
}

export async function getAdminSummary(adminId: string) {
  const authError = await verifyAdmin(adminId);
  if (authError) return authError;

  const [subscriptions, transactions, deliveries, addresses] = await Promise.all([
    prisma.subscription.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.transaction.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.delivery.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.address.groupBy({ by: ['province'], _count: { _all: true } }),
  ]);

  const toRows = (rows: { status: string; _count: { _all: number } }[]) =>
    rows.map((r) => ({ key: r.status, count: r._count._all }));

  return {
    data: {
      subscriptionsByStatus: countsByKey(Object.values(SubscriptionStatus), toRows(subscriptions)),
      transactionsByStatus: countsByKey(Object.values(TransactionStatus), toRows(transactions)),
      deliveriesByStatus: countsByKey(Object.values(DeliveryStatus), toRows(deliveries)),
      addressesByProvince: Object.fromEntries(addresses.map((r) => [r.province, r._count._all])),
    },
    status: 200,
  };
}
