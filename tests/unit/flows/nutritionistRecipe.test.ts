const mockPrisma: any = {
  user: { findUnique: jest.fn() },
  weeklyMenu: { count: jest.fn() },
  mealSelection: { count: jest.fn() },
  recipeIngredient: { deleteMany: jest.fn() },
  recipe: { deleteMany: jest.fn(), delete: jest.fn() },
  $transaction: jest.fn(),
};
jest.mock('@/lib/prisma', () => ({ __esModule: true, default: mockPrisma, prisma: mockPrisma }));

// auth.ts imports session.ts, which loads jose (ESM-only, not loadable under this Jest config).
jest.mock('@/lib/session', () => ({ getSessionUserId: jest.fn(), getAuthErrorResponse: jest.fn() }));

import { deleteNutritionistRecipe } from '@/controllers/nutritionistController';

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  mockPrisma.user.findUnique.mockResolvedValue({ role: 'NUTRITIONIST' });
  mockPrisma.$transaction.mockImplementation((arg: any) =>
    typeof arg === 'function' ? arg(mockPrisma) : Promise.all(arg));
  mockPrisma.weeklyMenu.count.mockResolvedValue(0);
  mockPrisma.mealSelection.count.mockResolvedValue(0);
  mockPrisma.recipeIngredient.deleteMany.mockReturnValue('DEL_INGREDIENTS');
  mockPrisma.recipe.deleteMany.mockReturnValue({ count: 1 });
});

describe('deleteNutritionistRecipe', () => {
  it('deletes ingredient rows then the recipe in one $transaction', async () => {
    const r: any = await deleteNutritionistRecipe('n1', 'rec1');
    expect(r.status).toBe(200);
    expect(mockPrisma.recipeIngredient.deleteMany).toHaveBeenCalledWith({ where: { recipeId: 'rec1' } });
    expect(mockPrisma.recipe.deleteMany).toHaveBeenCalledWith({ where: { id: 'rec1' } });
    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(mockPrisma.$transaction.mock.calls[0][0]).toEqual(['DEL_INGREDIENTS', { count: 1 }]);
  });

  it('409 when used in a weekly menu, nothing deleted', async () => {
    mockPrisma.weeklyMenu.count.mockResolvedValue(2);
    const r: any = await deleteNutritionistRecipe('n1', 'rec1');
    expect(r.status).toBe(409);
    expect(r.error).toContain('2 menu mingguan');
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    expect(mockPrisma.recipeIngredient.deleteMany).not.toHaveBeenCalled();
  });

  it('409 when a customer meal selection uses it', async () => {
    mockPrisma.mealSelection.count.mockResolvedValue(1);
    expect(((await deleteNutritionistRecipe('n1', 'rec1')) as any).status).toBe(409);
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('404 when the recipe does not exist', async () => {
    mockPrisma.recipe.deleteMany.mockReturnValue({ count: 0 });
    expect(((await deleteNutritionistRecipe('n1', 'nope')) as any).status).toBe(404);
  });

  it('ADMIN may delete', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ role: 'ADMIN' });
    expect(((await deleteNutritionistRecipe('a1', 'rec1')) as any).status).toBe(200);
  });

  it('USER gets 403 and nothing is counted or deleted', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ role: 'USER' });
    expect(((await deleteNutritionistRecipe('u1', 'rec1')) as any).status).toBe(403);
    expect(mockPrisma.weeklyMenu.count).not.toHaveBeenCalled();
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });
});
