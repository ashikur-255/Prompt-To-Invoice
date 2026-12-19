import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHmac, timingSafeEqual } from 'crypto';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.module';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(organizationId: string, page = 1, limit = 20) {
    const skip = (Math.max(1, page) - 1) * Math.min(100, limit);
    const take = Math.min(100, Math.max(1, limit));

    const [items, total] = await Promise.all([
      this.prisma.payment.findMany({
        where: { organizationId },
        skip,
        take,
        orderBy: { paidAt: 'desc' },
        include: {
          client: { select: { id: true, name: true, companyName: true } },
          allocations: {
            include: {
              invoice: { select: { id: true, invoiceNumber: true, total: true } },
            },
          },
        },
      }),
      this.prisma.payment.count({ where: { organizationId } }),
    ]);

    return {
      items,
      meta: { page, limit: take, total, totalPages: Math.ceil(total / take) },
    };
  }

  async getPublicInvoiceByToken(token: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { paymentLinkToken: token },
      select: {
        id: true,
        invoiceNumber: true,
        status: true,
        paymentStatus: true,
        currency: true,
        issueDate: true,
        dueDate: true,
        subtotal: true,
        discountTotal: true,
        taxTotal: true,
        total: true,
        amountPaid: true,
        outstandingBalance: true,
        paymentInstructions: true,
        businessProfile: {
          select: { displayName: true, legalName: true, email: true },
        },
        client: {
          select: { name: true, companyName: true },
        },
        items: {
          orderBy: { sortOrder: 'asc' },
          select: {
            description: true,
            quantity: true,
            unit: true,
            unitPrice: true,
            totalAmount: true,
          },
        },
      },
    });
    if (!invoice || invoice.status === 'VOID' || invoice.status === 'DRAFT') {
      throw new NotFoundException('Payment link is invalid or invoice is not payable');
    }
    return invoice;
  }

  async payPublicInvoice(
    token: string,
    input: {
      amount?: string;
      method?: 'CARD' | 'BANK_TRANSFER';
      cardLast4?: string;
      cardBrand?: string;
      cardholderName?: string;
    },
  ) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { paymentLinkToken: token },
    });
    if (!invoice || invoice.status === 'VOID' || invoice.status === 'DRAFT') {
      throw new NotFoundException('Payment link is invalid or invoice is not payable');
    }
    if (Number(invoice.outstandingBalance) <= 0) {
      throw new BadRequestException('This invoice is already paid in full');
    }

    const payAmount = input.amount || invoice.outstandingBalance.toString();
    const externalId = `pay_online_${Date.now().toString(36)}_${input.cardLast4 || 'link'}`;
    const note = input.cardLast4
      ? `Online ${input.cardBrand || 'Card'} ending in ${input.cardLast4}${input.cardholderName ? ` (${input.cardholderName})` : ''}`
      : 'Online invoice payment';

    return this.recordInvoicePayment(invoice.organizationId, null, invoice.id, {
      amount: payAmount,
      method: input.method ?? 'CARD',
      externalPaymentId: externalId,
      notes: note,
    });
  }

  async recordInvoicePayment(
    organizationId: string,
    userId: string | null,
    invoiceId: string,
    input: {
      amount: string;
      method: 'CARD' | 'BANK_TRANSFER' | 'CASH' | 'CHECK' | 'OTHER';
      externalPaymentId?: string;
      notes?: string;
    },
  ) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id: invoiceId, organizationId },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    if (invoice.status === 'DRAFT' || invoice.status === 'VOID') {
      throw new BadRequestException('Cannot record payment for a draft or voided invoice');
    }

    const payAmount = new Prisma.Decimal(input.amount);
    if (payAmount.lte(0)) {
      throw new BadRequestException('Payment amount must be greater than zero');
    }
    if (payAmount.gt(invoice.outstandingBalance)) {
      throw new BadRequestException('Payment amount exceeds outstanding balance');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          organizationId,
          clientId: invoice.clientId,
          currency: invoice.currency,
          amount: payAmount,
          method: input.method,
          provider: input.externalPaymentId ? 'STRIPE' : 'MANUAL',
          externalPaymentId: input.externalPaymentId ?? null,
          notes: input.notes ?? null,
        },
      });

      await tx.paymentAllocation.create({
        data: {
          paymentId: payment.id,
          invoiceId: invoice.id,
          amount: payAmount,
        },
      });

      const newAmountPaid = invoice.amountPaid.plus(payAmount);
      const newOutstanding = Prisma.Decimal.max(
        new Prisma.Decimal('0.00'),
        invoice.total.minus(newAmountPaid),
      );
      const fullyPaid = newOutstanding.eq(0);

      await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          amountPaid: newAmountPaid,
          outstandingBalance: newOutstanding,
          paymentStatus: fullyPaid ? 'PAID' : 'PARTIAL',
          status: fullyPaid ? 'PAID' : 'PARTIALLY_PAID',
          paidAt: fullyPaid ? new Date() : null,
          events: {
            create: {
              eventType: fullyPaid ? 'PAID' : 'PARTIAL_PAYMENT_RECORDED',
              actorId: userId,
              metadata: { paymentId: payment.id, amount: payAmount.toString() },
            },
          },
        },
      });

      return payment;
    });

    await this.audit.log({
      organizationId,
      userId,
      action: 'PAYMENT_RECORDED',
      resourceType: 'Payment',
      resourceId: result.id,
      metadata: { invoiceId, amount: payAmount.toString() },
    });

    return result;
  }

  verifyStripeSignature(rawBody: Buffer, signatureHeader: string | undefined): boolean {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!secret) {
      return process.env.NODE_ENV !== 'production';
    }
    if (!signatureHeader) return false;

    const parts = Object.fromEntries(
      signatureHeader.split(',').map((p) => {
        const [k, v] = p.split('=');
        return [k, v];
      }),
    );
    if (!parts.t || !parts.v1) return false;

    const signedPayload = `${parts.t}.${rawBody.toString('utf8')}`;
    const expectedSig = createHmac('sha256', secret).update(signedPayload).digest('hex');
    const a = Buffer.from(expectedSig, 'hex');
    const b = Buffer.from(parts.v1, 'hex');
    return a.length === b.length && timingSafeEqual(a, b);
  }

  async handleStripeWebhook(event: {
    id: string;
    type: string;
    data?: { object?: Record<string, unknown> };
  }) {
    // Idempotency check
    const existing = await this.prisma.paymentProviderEvent.findUnique({
      where: { externalEventId: event.id },
    });
    if (existing) {
      return { received: true, deduplicated: true };
    }

    await this.prisma.paymentProviderEvent.create({
      data: {
        provider: 'STRIPE',
        externalEventId: event.id,
        eventType: event.type,
        payload: event as unknown as Prisma.InputJsonValue,
      },
    });

    const obj = event.data?.object ?? {};
    const metadata = (obj.metadata as Record<string, string> | undefined) ?? {};

    if (event.type === 'checkout.session.completed' && metadata.invoiceId && metadata.organizationId) {
      const amountCents = Number(obj.amount_total ?? 0);
      if (amountCents > 0) {
        const amountStr = (amountCents / 100).toFixed(2);
        await this.recordInvoicePayment(metadata.organizationId, null, metadata.invoiceId, {
          amount: amountStr,
          method: 'CARD',
          externalPaymentId: String(obj.payment_intent || obj.id || event.id),
          notes: 'Paid via Stripe Checkout',
        });
      }
    }

    return { received: true, processed: event.type };
  }
}
