/**
 * Prisma error code of a caught error (P2002 unique, P2003 foreign key, P2025 not found), if any.
 * Reads `code` instead of using `instanceof PrismaClientKnownRequestError`, so it also works
 * with the plain `{ code }` objects the unit tests reject with.
 */
export function prismaErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) return undefined;
  const { code } = error as { code: unknown };
  return typeof code === 'string' ? code : undefined;
}

/** Message of a caught error, or `fallback` when it is not an Error. */
export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}
