import { Module } from '@nestjs/common';
import { EntitlementsService } from '../subscriptions/entitlements.service';
import { BusinessProfilesController } from './business-profiles.controller';
import { BusinessProfilesService } from './business-profiles.service';

@Module({
  controllers: [BusinessProfilesController],
  providers: [BusinessProfilesService, EntitlementsService],
  exports: [BusinessProfilesService, EntitlementsService],
})
export class BusinessProfilesModule {}
