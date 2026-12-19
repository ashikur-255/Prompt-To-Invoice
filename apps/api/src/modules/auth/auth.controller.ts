import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { z } from 'zod';
import { loginSchema, registerSchema } from '@prompttoinvoice/validation';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AuthGuard, SESSION_COOKIE_NAME } from '../../guards/auth.guard';
import {
  AuthenticatedRequest,
  CurrentUser,
} from '../../common/decorators/auth.decorator';
import type { AuthUser } from '@prompttoinvoice/shared-types';
import { AuthService } from './auth.service';

const resetPasswordSchema = z.object({
  token: z.string().min(1),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must contain an uppercase letter')
    .regex(/[a-z]/, 'Password must contain a lowercase letter')
    .regex(/[0-9]/, 'Password must contain a number'),
});

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Register a new user and default organization' })
  async register(
    @Body(new ZodValidationPipe(registerSchema))
    body: z.infer<typeof registerSchema>,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.register(body, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    this.setSessionCookie(res, result.sessionToken);
    return {
      user: result.user,
      organizations: result.organizations,
      ...(result.verificationTokenDevOnly
        ? { verificationTokenDevOnly: result.verificationTokenDevOnly }
        : {}),
    };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Login with email, password, and optional TOTP code' })
  async login(
    @Body(new ZodValidationPipe(loginSchema))
    body: z.infer<typeof loginSchema>,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(body, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    this.setSessionCookie(res, result.sessionToken);
    return {
      user: result.user,
      organizations: result.organizations,
    };
  }

  @Post('logout')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Logout and revoke current session' })
  async logout(
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.authService.logout(req.sessionId, req.user.id);
    res.clearCookie(SESSION_COOKIE_NAME);
    return { loggedOut: true };
  }

  @Get('me')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get authenticated user and organization memberships' })
  async me(@CurrentUser() user: AuthUser) {
    const organizations = await this.authService.getUserOrganizations(user.id);
    return { user, organizations };
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify user email with token' })
  async verifyEmail(@Body('token') token: string) {
    return this.authService.verifyEmail(token);
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Request password reset token' })
  async forgotPassword(@Body('email') email: string) {
    return this.authService.forgotPassword(email);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset password using token' })
  async resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema))
    body: z.infer<typeof resetPasswordSchema>,
  ) {
    return this.authService.resetPassword(body.token, body.newPassword);
  }

  @Post('mfa/setup')
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'Generate TOTP secret for MFA setup' })
  async setupMfa(@CurrentUser() user: AuthUser) {
    return this.authService.setupMfa(user.id);
  }

  @Post('mfa/enable')
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'Enable TOTP MFA after verifying code' })
  async enableMfa(@CurrentUser() user: AuthUser, @Body('code') code: string) {
    return this.authService.enableMfa(user.id, code);
  }

  @Post('mfa/disable')
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'Disable TOTP MFA' })
  async disableMfa(@CurrentUser() user: AuthUser, @Body('code') code: string) {
    return this.authService.disableMfa(user.id, code);
  }

  @Get('sessions')
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'List active sessions for current user' })
  async listSessions(@CurrentUser() user: AuthUser) {
    return this.authService.listSessions(user.id);
  }

  @Delete('sessions/:id')
  @UseGuards(AuthGuard)
  @ApiOperation({ summary: 'Revoke a specific user session' })
  async revokeSession(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.authService.revokeSession(user.id, id);
  }

  private setSessionCookie(res: Response, token: string): void {
    const ttlHours = Number(process.env.SESSION_TTL_HOURS || 168);
    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: ttlHours * 60 * 60 * 1000,
      path: '/',
    });
  }
}
