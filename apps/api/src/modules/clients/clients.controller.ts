import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { PERMISSIONS } from '@prompttoinvoice/config';
import { createClientSchema } from '@prompttoinvoice/validation';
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
import { ClientsService } from './clients.service';

@ApiTags('Clients')
@ApiBearerAuth()
@ApiHeader({ name: 'x-organization-id', required: true })
@UseGuards(AuthGuard, TenantGuard, PermissionsGuard)
@Controller('clients')
export class ClientsController {
  constructor(private readonly service: ClientsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.CLIENT_READ)
  @ApiOperation({ summary: 'List clients with search and pagination' })
  async list(
    @CurrentTenant() tenant: TenantContext,
    @Query('search') search?: string,
    @Query('archived') archived?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.service.list(tenant.organizationId, {
      search,
      archived: archived === 'true',
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
  }

  @Get('export')
  @RequirePermissions(PERMISSIONS.CLIENT_READ)
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="clients.csv"')
  @ApiOperation({ summary: 'Export active clients as CSV' })
  async exportCsv(@CurrentTenant() tenant: TenantContext) {
    return this.service.exportCsv(tenant.organizationId);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.CLIENT_WRITE)
  @ApiOperation({ summary: 'Create a new client' })
  async create(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createClientSchema))
    body: z.infer<typeof createClientSchema>,
  ) {
    return this.service.create(tenant.organizationId, user.id, body);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.CLIENT_READ)
  @ApiOperation({ summary: 'Get client profile with invoice history and balance' })
  async getById(@CurrentTenant() tenant: TenantContext, @Param('id') id: string) {
    return this.service.getById(tenant.organizationId, id);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.CLIENT_WRITE)
  @ApiOperation({ summary: 'Update client' })
  async update(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(createClientSchema.partial()))
    body: Partial<z.infer<typeof createClientSchema>>,
  ) {
    return this.service.update(tenant.organizationId, user.id, id, body);
  }

  @Post(':id/archive')
  @RequirePermissions(PERMISSIONS.CLIENT_WRITE)
  @ApiOperation({ summary: 'Archive a client' })
  async archive(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.service.archive(tenant.organizationId, user.id, id, true);
  }

  @Post(':id/restore')
  @RequirePermissions(PERMISSIONS.CLIENT_WRITE)
  @ApiOperation({ summary: 'Restore an archived client' })
  async restore(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.service.archive(tenant.organizationId, user.id, id, false);
  }
}
