import { ForbiddenException, Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { SESSION_COOKIE_NAME } from '../guards/auth.guard';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class CsrfOriginMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction): void {
    if (SAFE_METHODS.has(req.method)) {
      return next();
    }

    // Webhooks use cryptographic provider signatures, not browser cookies
    if (req.originalUrl.startsWith('/api/v1/webhooks/')) {
      return next();
    }

    // Only enforce origin check when request relies on session cookie without Bearer header
    const hasSessionCookie = Boolean(req.cookies?.[SESSION_COOKIE_NAME]);
    const hasBearer = Boolean(req.headers.authorization?.startsWith('Bearer '));
    if (!hasSessionCookie || hasBearer) {
      return next();
    }

    const allowedOrigin = process.env.APP_URL || 'http://localhost:5174';
    const allowedUrl = new URL(allowedOrigin);
    const allowedOrigins = new Set([allowedUrl.origin]);
    if (process.env.NODE_ENV !== 'production') {
      if (allowedUrl.hostname === 'localhost') {
        allowedOrigins.add(`${allowedUrl.protocol}//127.0.0.1:${allowedUrl.port}`);
      } else if (allowedUrl.hostname === '127.0.0.1') {
        allowedOrigins.add(`${allowedUrl.protocol}//localhost:${allowedUrl.port}`);
      }
    }

    const origin = req.headers.origin;
    const referer = req.headers.referer;

    if (origin) {
      if (!allowedOrigins.has(origin)) {
        throw new ForbiddenException('Cross-origin state-changing request blocked');
      }
      return next();
    }

    if (referer) {
      try {
        if (allowedOrigins.has(new URL(referer).origin)) {
          return next();
        }
      } catch {
        // invalid referer
      }
      throw new ForbiddenException('Invalid referer on state-changing request');
    }

    return next();
  }
}
