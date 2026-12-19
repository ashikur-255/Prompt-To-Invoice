import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash } from 'crypto';
import { Request } from 'express';
import { PrismaService } from '../database/prisma.service';
import type { AuthenticatedRequest } from '../common/decorators/auth.decorator';

export const SESSION_COOKIE_NAME = 'pti_session';

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request & AuthenticatedRequest>();
    const rawToken = this.extractToken(req);

    if (!rawToken) {
      throw new UnauthorizedException('Authentication required');
    }

    const tokenHash = hashToken(rawToken);
    const session = await this.prisma.userSession.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw new UnauthorizedException('Session is invalid or expired');
    }
    if (session.user.suspendedAt) {
      throw new UnauthorizedException('Account has been suspended by platform administration');
    }

    req.user = {
      id: session.user.id,
      email: session.user.email,
      firstName: session.user.firstName,
      lastName: session.user.lastName,
      emailVerified: session.user.emailVerified,
      mfaEnabled: session.user.mfaEnabled,
      isPlatformAdmin: session.user.isPlatformAdmin,
      avatarUrl: session.user.avatarUrl,
    };
    req.sessionId = session.id;

    return true;
  }

  private extractToken(req: Request): string | null {
    const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
    if (typeof cookieToken === 'string' && cookieToken.length > 0) {
      return cookieToken;
    }
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      return authHeader.slice(7).trim();
    }
    return null;
  }
}
