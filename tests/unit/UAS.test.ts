import { POST as postIngredient } from '@/app/api/admin/ingredients/route';
import { NextRequest } from 'next/server';

jest.mock('@/lib/session', () => ({
    getSessionUserId: jest.fn(),
}));

jest.mock('@/lib/prisma', () => ({
    __esModule: true,
    default: {
        user: {
            findUnique: jest.fn(),
        },
        ingredient: {
            create: jest.fn().mockResolvedValue({
                id: 'ing-1',
                name: 'Bayam Organik UAS Test',
                stockKg: 25,
                pricePerKg: 15000,
            }),
            findFirst: jest.fn(),
        },
        ingredientLedger: {
            create: jest.fn().mockResolvedValue({ id: 'ledger-1' }),
        },
        $transaction: jest.fn(async (cb: any) =>
            cb({
                ingredient: {
                    create: jest.fn().mockResolvedValue({
                        id: 'ing-1',
                        name: 'Bayam Organik UAS Test',
                        stockKg: 25,
                        pricePerKg: 15000,
                    }),
                    findFirst: jest.fn(),
                },
                ingredientLedger: {
                    create: jest.fn().mockResolvedValue({ id: 'ledger-1' }),
                },
            })
        ),
    },
}));

import { getSessionUserId } from '@/lib/session';
import prisma from '@/lib/prisma';

describe('Admin Tambah Ingredient', () => {
    const mockGetSession = getSessionUserId as jest.Mock;
    const mockFindUnique = prisma.user.findUnique as jest.Mock;
    const TEST_NAME = 'Bayam Organik UAS Test';

    beforeEach(() => {
        jest.clearAllMocks();
    });

    // Kasus 1: Berhasil
    it('berhasil menambah ingredient baru jika user adalah ADMIN dan input valid', async () => {
        mockGetSession.mockResolvedValue({ userId: 'admin-1' });
        mockFindUnique.mockResolvedValue({ id: 'admin-1', role: 'ADMIN' });

        const req = new NextRequest('http://localhost:3000/api/admin/ingredients', {
            method: 'POST',
            body: JSON.stringify({
                name: TEST_NAME,
                origin: 'Lembang',
                supplierName: 'Petani Lembang',
                stockKg: 25,
                pricePerKg: 15000,
                isAllergen: false,
            }),
        });

        const res = await postIngredient(req);
        expect([200, 201]).toContain(res.status);
    });

    // Kasus 2: Input tidak valid
    it('gagal (400) jika input tidak valid (nama kosong / stok negatif)', async () => {
        mockGetSession.mockResolvedValue({ userId: 'admin-1' });
        mockFindUnique.mockResolvedValue({ id: 'admin-1', role: 'ADMIN' });

        const req = new NextRequest('http://localhost:3000/api/admin/ingredients', {
            method: 'POST',
            body: JSON.stringify({
                name: '',
                stockKg: -10,
                pricePerKg: -5000,
            }),
        });

        const res = await postIngredient(req);
        expect(res.status).toBe(400);
    });

    // Kasus 3: Tanpa hak akses (Bukan Admin)
    it('gagal (403) jika user bukan ADMIN (misal CUSTOMER)', async () => {
        mockGetSession.mockResolvedValue({ userId: 'cust-1' });
        mockFindUnique.mockResolvedValue({ id: 'cust-1', role: 'CUSTOMER' });

        const req = new NextRequest('http://localhost:3000/api/admin/ingredients', {
            method: 'POST',
            body: JSON.stringify({
                name: TEST_NAME,
                stockKg: 10,
                pricePerKg: 10000,
            }),
        });

        const res = await postIngredient(req);
        expect(res.status).toBe(403);
    });
});