import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { PERMISSIONS } from '@prompttoinvoice/config';
import { aiGenerateInvoiceSchema } from '@prompttoinvoice/validation';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AuthGuard } from '../../guards/auth.guard';
import { TenantGuard } from '../../guards/tenant.guard';
import { PermissionsGuard } from '../../guards/permissions.guard';
import {
  CurrentTenant,
  CurrentUser,
  RequirePermissions,
  TenantContext,
} from '../../common/decorators/auth.decorator';
import type { AuthUser } from '@prompttoinvoice/shared-types';
import { AiService } from './ai.service';

@ApiTags('AI Invoice Generator')
@ApiBearerAuth()
@ApiHeader({ name: 'x-organization-id', required: true })
@UseGuards(AuthGuard, TenantGuard, PermissionsGuard)
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('generate-invoice')
  @RequirePermissions(PERMISSIONS.AI_GENERATE)
  @ApiOperation({
    summary:
      'Extract structured invoice data from natural language and compute deterministic totals',
  })
  async generateInvoice(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(aiGenerateInvoiceSchema))
    body: z.infer<typeof aiGenerateInvoiceSchema>,
  ) {
    return this.aiService.generateInvoiceDraft(tenant.organizationId, user.id, body);
  }
}
