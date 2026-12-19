import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { PERMISSIONS } from '@prompttoinvoice/config';
import { createBusinessProfileSchema } from '@prompttoinvoice/validation';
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
import { BusinessProfilesService } from './business-profiles.service';

@ApiTags('Business Profiles')
@ApiBearerAuth()
@ApiHeader({ name: 'x-organization-id', required: true })
@UseGuards(AuthGuard, TenantGuard, PermissionsGuard)
@Controller('business-profiles')
export class BusinessProfilesController {
  constructor(private readonly service: BusinessProfilesService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.BUSINESS_READ)
  @ApiOperation({ summary: 'List business profiles for organization' })
  async list(@CurrentTenant() tenant: TenantContext) {
    return this.service.list(tenant.organizationId);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.BUSINESS_WRITE)
  @ApiOperation({ summary: 'Create a business profile' })
  async create(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createBusinessProfileSchema))
    body: z.infer<typeof createBusinessProfileSchema>,
  ) {
    return this.service.create(tenant.organizationId, user.id, body);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.BUSINESS_READ)
  @ApiOperation({ summary: 'Get business profile details' })
  async getById(@CurrentTenant() tenant: TenantContext, @Param('id') id: string) {
    return this.service.getById(tenant.organizationId, id);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.BUSINESS_WRITE)
  @ApiOperation({ summary: 'Update a business profile' })
  async update(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(createBusinessProfileSchema.partial()))
    body: Partial<z.infer<typeof createBusinessProfileSchema>>,
  ) {
    return this.service.update(tenant.organizationId, user.id, id, body);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.BUSINESS_WRITE)
  @ApiOperation({ summary: 'Delete a business profile' })
  async remove(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.service.remove(tenant.organizationId, user.id, id);
  }
}
