import { Module } from '@nestjs/common';
import { EntitlementsService } from '../subscriptions/entitlements.service';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';

@Module({
  controllers: [AiController],
  providers: [AiService, EntitlementsService],
  exports: [AiService],
})
export class AiModule {}
