import { Body, Controller, Get, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { PERMISSIONS } from '@prompttoinvoice/config';
import { createOrganizationSchema } from '@prompttoinvoice/validation';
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
import { OrganizationsService } from './organizations.service';

@ApiTags('Organizations')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly orgsService: OrganizationsService) {}

  @Get()
  @ApiOperation({ summary: 'List organizations the authenticated user belongs to' })
  async list(@CurrentUser() user: AuthUser) {
    return this.orgsService.listForUser(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new organization' })
  async create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createOrganizationSchema))
    body: z.infer<typeof createOrganizationSchema>,
  ) {
    return this.orgsService.create(user.id, body);
  }

  @Get('current')
  @UseGuards(TenantGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ORG_READ)
  @ApiHeader({ name: 'x-organization-id', required: true })
  @ApiOperation({ summary: 'Get active organization details' })
  async getCurrent(@CurrentTenant() tenant: TenantContext) {
    return this.orgsService.getById(tenant.organizationId);
  }

  @Patch('current')
  @UseGuards(TenantGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.ORG_UPDATE)
  @ApiHeader({ name: 'x-organization-id', required: true })
  @ApiOperation({ summary: 'Update active organization' })
  async updateCurrent(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: AuthUser,
    @Body('name') name?: string,
  ) {
    return this.orgsService.update(tenant.organizationId, user.id, { name });
  }
}
