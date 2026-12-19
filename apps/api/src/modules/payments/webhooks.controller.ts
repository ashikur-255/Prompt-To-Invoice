import {
  BadRequestException,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { PaymentsService } from './payments.service';

@ApiTags('Webhooks')
@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('stripe')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verified idempotent Stripe webhook endpoint' })
  async stripeWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature?: string,
  ) {
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}));
    if (!this.paymentsService.verifyStripeSignature(rawBody, signature)) {
      throw new BadRequestException('Invalid Stripe webhook signature');
    }

    let event: { id: string; type: string; data?: { object?: Record<string, unknown> } };
    try {
      event =
        typeof req.body === 'object' && req.body !== null && Object.keys(req.body).length > 0
          ? req.body
          : JSON.parse(rawBody.toString('utf8'));
    } catch {
      throw new BadRequestException('Invalid webhook JSON payload');
    }

    if (!event?.id || !event?.type) {
      throw new BadRequestException('Webhook payload missing id or type');
    }

    return this.paymentsService.handleStripeWebhook(event);
  }
}
