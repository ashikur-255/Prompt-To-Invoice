import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { PERMISSIONS, type SystemRole } from '@prompttoinvoice/config';
import { inviteMemberSchema } from '@prompttoinvoice/validation';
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
import { TeamService } from './team.service';

@ApiTags('Team')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('team')
export class TeamController {
  constructor(private readonly teamService: TeamService) {}

  @Post('invitations/accept')
  @ApiOperation({ summary: 'Accept an organization invitation' })
  async acceptInvitation(@CurrentUser() user: AuthUser, @Body('token') token: string) {
    return this.teamService.acceptInvitation(user.id, user.email, token);
  }

  @Get('members')
  @UseGuards(TenantGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.TEAM_READ)
  @ApiHeader({ name: 'x-organization-id', required: true })
  @ApiOperation({ summary: 'List organization team members' })
  async listMembers(@CurrentTenant() tenant: TenantContext) {
    return this.teamService.listMembers(tenant.organizationId);
  }

  @Post('invitations')
  @UseGuards(TenantGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.TEAM_INVITE)
  @ApiHeader({ name: 'x-organization-id', required: true })
  @ApiOperation({ summary: 'Invite a new member to the organization' })
  async inviteMember(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(inviteMemberSchema))
    body: z.infer<typeof inviteMemberSchema>,
  ) {
    return this.teamService.inviteMember(tenant.organizationId, user.id, body);
  }

  @Patch('members/:memberId/role')
  @UseGuards(TenantGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.TEAM_MANAGE)
  @ApiHeader({ name: 'x-organization-id', required: true })
  @ApiOperation({ summary: 'Update a team member role' })
  async updateRole(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: AuthUser,
    @Param('memberId') memberId: string,
    @Body('role') role: SystemRole,
  ) {
    return this.teamService.updateMemberRole(tenant.organizationId, user.id, memberId, role);
  }

  @Delete('members/:memberId')
  @UseGuards(TenantGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.TEAM_MANAGE)
  @ApiHeader({ name: 'x-organization-id', required: true })
  @ApiOperation({ summary: 'Remove a team member' })
  async removeMember(
    @CurrentTenant() tenant: TenantContext,
    @CurrentUser() user: AuthUser,
    @Param('memberId') memberId: string,
  ) {
    return this.teamService.removeMember(tenant.organizationId, user.id, memberId);
  }

  @Get('activity')
  @UseGuards(TenantGuard, PermissionsGuard)
  @RequirePermissions(PERMISSIONS.AUDIT_READ)
  @ApiHeader({ name: 'x-organization-id', required: true })
  @ApiOperation({ summary: 'List organization activity and audit logs' })
  async listActivity(
    @CurrentTenant() tenant: TenantContext,
    @Query('limit') limit?: string,
  ) {
    return this.teamService.listActivity(tenant.organizationId, limit ? Number(limit) : 50);
  }
}
