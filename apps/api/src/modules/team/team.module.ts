import { Module } from '@nestjs/common';
import { EntitlementsService } from '../subscriptions/entitlements.service';
import { TeamController } from './team.controller';
import { TeamService } from './team.service';

@Module({
  controllers: [TeamController],
  providers: [TeamService, EntitlementsService],
  exports: [TeamService],
})
export class TeamModule {}
