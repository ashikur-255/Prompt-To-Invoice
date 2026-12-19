import { Module } from '@nestjs/common';
import { EntitlementsService } from '../subscriptions/entitlements.service';
import { DocumentsModule } from '../documents/documents.module';
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from './invoices.service';

@Module({
  imports: [DocumentsModule],
  controllers: [InvoicesController],
  providers: [InvoicesService, EntitlementsService],
  exports: [InvoicesService],
})
export class InvoicesModule {}
