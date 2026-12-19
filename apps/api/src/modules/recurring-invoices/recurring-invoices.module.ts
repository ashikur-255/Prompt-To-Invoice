import { Module } from '@nestjs/common';
import { RecurringInvoicesController } from './recurring-invoices.controller';

@Module({
  controllers: [RecurringInvoicesController],
})
export class RecurringInvoicesModule {}
