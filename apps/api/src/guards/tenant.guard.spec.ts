import { BadRequestException, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS } from '@prompttoinvoice/config';
import { TenantGuard } from './tenant.guard';
import { PermissionsGuard } from './permissions.guard';
import { PrismaService } from '../database/prisma.service';

function mockContext(headers: Record<string, string>, user?: { id: string }, tenant?: unknown): ExecutionContext {
  const req = { headers, user, tenant };
  return {
    switchToHttp: () => ({
      getRequest: () => req,
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
}

describe('TenantGuard & PermissionsGuard (Cross-Tenant Security)', () => {
  const orgA = '11111111-1111-4111-8111-111111111111';
  const orgB = '22222222-2222-4222-8222-222222222222';
  const userA = { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' };

  it('denies user from Organization A attempting to access Organization B', async () => {
    const mockPrisma = {
      organizationMember: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaService;

    const guard = new TenantGuard(mockPrisma);
    const ctx = mockContext({ 'x-organization-id': orgB }, userA);

    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  it('allows user to access their own Organization A and attaches permissions', async () => {
    const mockPrisma = {
      organizationMember: {
        findUnique: jest.fn().mockResolvedValue({
          organizationId: orgA,
          userId: userA.id,
          role: {
            name: 'OWNER',
            permissions: [{ permission: { code: PERMISSIONS.INVOICE_READ } }],
          },
        }),
      },
    } as unknown as PrismaService;

    const guard = new TenantGuard(mockPrisma);
    const ctx = mockContext({ 'x-organization-id': orgA }, userA);

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    const req = ctx.switchToHttp().getRequest();
    expect(req.tenant).toEqual({
      organizationId: orgA,
      role: 'OWNER',
      permissions: [PERMISSIONS.INVOICE_READ],
    });
  });

  it('rejects missing or invalid x-organization-id header', async () => {
    const mockPrisma = {} as PrismaService;
    const guard = new TenantGuard(mockPrisma);

    await expect(guard.canActivate(mockContext({}, userA))).rejects.toThrow(BadRequestException);
    await expect(
      guard.canActivate(mockContext({ 'x-organization-id': 'not-a-uuid' }, userA)),
    ).rejects.toThrow(BadRequestException);
  });

  it('denies VIEWER role from performing INVOICE_WRITE', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue([PERMISSIONS.INVOICE_WRITE]),
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);
    const ctx = mockContext({}, userA, {
      organizationId: orgA,
      role: 'VIEWER',
      permissions: [PERMISSIONS.INVOICE_READ],
    });

    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });
});
