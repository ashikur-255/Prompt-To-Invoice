import { Module } from '@nestjs/common';
import { EntitlementsService } from './entitlements.service';
import { SubscriptionsController } from './subscriptions.controller';

@Module({
  controllers: [SubscriptionsController],
  providers: [EntitlementsService],
  exports: [EntitlementsService],
})
export class SubscriptionsModule {}
