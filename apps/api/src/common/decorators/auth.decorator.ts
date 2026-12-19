import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { PermissionCode, SystemRole } from '@prompttoinvoice/config';
import type { AuthUser } from '@prompttoinvoice/shared-types';

export interface TenantContext {
  organizationId: string;
  role: SystemRole | string;
  permissions: PermissionCode[];
}

export interface AuthenticatedRequest {
  user: AuthUser;
  sessionId: string;
  tenant?: TenantContext;
}

export const PERMISSIONS_KEY = 'required_permissions';
export const RequirePermissions = (...permissions: PermissionCode[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    return req.user;
  },
);

export const CurrentTenant = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): TenantContext => {
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    return req.tenant!;
  },
);
