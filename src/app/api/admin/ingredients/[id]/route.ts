import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyAdminRequest as verifyAdmin } from '@/lib/auth';
import { prismaErrorCode } from '@/lib/errors';
import { adminLedgerCodes, stockLedgerStatus, stockReference } from '@/lib/ingredientLedger';


// PATCH /api/admin/ingredients/[id] - Edit bahan baku dari Dashboard Admin
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyAdmin(req);
  if ('error' in auth) return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });

  const { id } = await params;

  try {
    const existing = await prisma.ingredient.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Bahan baku tidak ditemukan.' }, { status: 404 });
    }

    const body = await req.json();
    const { name, origin, supplierName, isAllergen, stockKg, pricePerKg, minStockKg } = body;

    const data: Record<string, unknown> = {};
    if (name !== undefined) {
      const trimmed = String(name).trim();
      if (!trimmed) {
        return NextResponse.json({ error: 'Nama bahan baku tidak boleh kosong.' }, { status: 400 });
      }
      data.name = trimmed;
    }
    if (origin !== undefined) {
      data.origin = String(origin).trim() || '-';
    }
    if (supplierName !== undefined) {
      data.supplierName = String(supplierName).trim() || '-';
    }
    if (isAllergen !== undefined) {
      data.isAllergen = Boolean(isAllergen);
    }
    if (stockKg !== undefined) {
      data.stockKg = Math.max(0, Number.isFinite(Number(stockKg)) ? Number(stockKg) : 0);
    }
    if (pricePerKg !== undefined) {
      data.pricePerKg = Math.max(0, Number.isFinite(Number(pricePerKg)) ? Number(pricePerKg) : 0);
    }
    if (minStockKg !== undefined) {
      data.minStockKg = Math.max(0, Number.isFinite(Number(minStockKg)) ? Number(minStockKg) : 0);
    }

    const ingredient = await prisma.ingredient.update({
      where: { id },
      data,
    });

    // Otomatis catat di IngredientLedger jika ada perubahan dari Admin di Dashboard Bahan Baku
    const deltaKg = stockKg !== undefined ? ((data.stockKg as number) - existing.stockKg) : 0;
    const isStockChanged = Math.abs(deltaKg) > 0.0001;

    let notes = 'Pembaruan data bahan baku oleh Admin';
    if (isStockChanged) {
      notes = deltaKg > 0
        ? `Pemasukan stok bahan baku (+${deltaKg.toFixed(2)} Kg)`
        : `Pengurangan stok bahan baku (${deltaKg.toFixed(2)} Kg)`;
    } else if (name !== undefined && name !== existing.name) {
      notes = `Perubahan nama komoditas: ${existing.name} -> ${name}`;
    }

    await prisma.ingredientLedger.create({
      data: {
        ingredientId: id,
        sourceType: 'ADMIN_EDIT',
        status: stockLedgerStatus(deltaKg),
        ...adminLedgerCodes(stockReference(deltaKg)),
        adminUserId: auth.userId,
        qtyChangeKg: isStockChanged ? deltaKg : 0,
        stockBeforeKg: existing.stockKg,
        stockAfterKg: ingredient.stockKg,
        notes,
      },
    }).catch(err => {
      console.warn('[INGREDIENT UPDATE LEDGER WARNING]', err);
    });

    return NextResponse.json({ data: ingredient });
  } catch (error) {
    if (prismaErrorCode(error) === 'P2002') {
      return NextResponse.json({ error: 'Nama bahan baku sudah digunakan.' }, { status: 409 });
    }
    if (prismaErrorCode(error) === 'P2025') {
      return NextResponse.json({ error: 'Bahan baku tidak ditemukan.' }, { status: 404 });
    }
    console.error('[ADMIN INGREDIENT PATCH ERROR]', error);
    return NextResponse.json({ error: 'Gagal memperbarui bahan baku.' }, { status: 500 });
  }
}

// DELETE /api/admin/ingredients/[id] - Hapus bahan baku
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyAdmin(req);
  if ('error' in auth) return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });

  const { id } = await params;

  try {
    const recipeCount = await prisma.recipeIngredient.count({ where: { ingredientId: id } });
    if (recipeCount > 0) {
      return NextResponse.json(
        { error: `Bahan baku tidak dapat dihapus karena masih digunakan dalam ${recipeCount} resep menu.` },
        { status: 409 }
      );
    }

    const supplyCount = await prisma.farmerSupplyItem.count({ where: { ingredientId: id } });
    if (supplyCount > 0) {
      return NextResponse.json(
        { error: `Bahan baku tidak dapat dihapus karena masih terhubung dengan ${supplyCount} pasokan petani.` },
        { status: 409 }
      );
    }

    const poCount = await prisma.farmerPurchaseOrder.count({ where: { ingredientId: id } });
    if (poCount > 0) {
      return NextResponse.json(
        { error: `Bahan baku tidak dapat dihapus karena masih memiliki ${poCount} Purchase Order petani.` },
        { status: 409 }
      );
    }

    await prisma.ingredient.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (prismaErrorCode(error) === 'P2025') {
      return NextResponse.json({ error: 'Bahan baku tidak ditemukan.' }, { status: 404 });
    }
    if (prismaErrorCode(error) === 'P2003') {
      return NextResponse.json({ error: 'Bahan baku masih terikat dengan data relasi lain, tidak bisa dihapus.' }, { status: 409 });
    }
    console.error('[ADMIN INGREDIENT DELETE ERROR]', error);
    return NextResponse.json({ error: 'Gagal menghapus bahan baku.' }, { status: 500 });
  }
}
