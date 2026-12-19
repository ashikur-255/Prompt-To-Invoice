import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Request } from 'express';
import { PrismaService } from '../database/prisma.service';
import type { AuthenticatedRequest } from '../common/decorators/auth.decorator';
import type { PermissionCode } from '@prompttoinvoice/config';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request & AuthenticatedRequest>();
    if (!req.user) {
      throw new ForbiddenException('Authenticated user missing');
    }

    const headerOrgId = req.headers['x-organization-id'];
    const orgId = typeof headerOrgId === 'string' ? headerOrgId.trim() : undefined;

    if (!orgId || !UUID_REGEX.test(orgId)) {
      throw new BadRequestException('Valid x-organization-id header is required');
    }

    const membership = await this.prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: orgId,
          userId: req.user.id,
        },
      },
      include: {
        organization: { select: { suspendedAt: true } },
        role: {
          include: {
            permissions: {
              include: { permission: true },
            },
          },
        },
      },
    });

    if (!membership) {
      throw new ForbiddenException('You do not have access to this organization');
    }
    if (membership.organization?.suspendedAt) {
      throw new ForbiddenException('This organization has been suspended');
    }

    req.tenant = {
      organizationId: orgId,
      role: membership.role.name,
      permissions: membership.role.permissions.map((rp) => rp.permission.code as PermissionCode),
    };

    return true;
  }
}
