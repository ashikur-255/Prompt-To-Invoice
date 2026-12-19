import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'crypto';
import { z } from 'zod';
import { calculateInvoice } from '@prompttoinvoice/invoice-engine';
import { createInvoiceSchema } from '@prompttoinvoice/validation';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.module';
import { EntitlementsService } from '../subscriptions/entitlements.service';

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async list(
    organizationId: string,
    query: {
      search?: string;
      status?: string;
      paymentStatus?: string;
      clientId?: string;
      businessProfileId?: string;
      currency?: string;
      fromDate?: string;
      toDate?: string;
      page?: number;
      limit?: number;
      sortBy?: 'issueDate' | 'dueDate' | 'total' | 'createdAt';
      sortOrder?: 'asc' | 'desc';
    },
  ) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const skip = (page - 1) * limit;

    const where: Prisma.InvoiceWhereInput = {
      organizationId,
      ...(query.status ? { status: query.status as Prisma.EnumInvoiceStatusFilter } : {}),
      ...(query.paymentStatus
        ? { paymentStatus: query.paymentStatus as Prisma.EnumPaymentStatusFilter }
        : {}),
      ...(query.clientId ? { clientId: query.clientId } : {}),
      ...(query.businessProfileId ? { businessProfileId: query.businessProfileId } : {}),
      ...(query.currency ? { currency: query.currency as Prisma.EnumCurrencyCodeFilter } : {}),
      ...(query.fromDate || query.toDate
        ? {
            issueDate: {
              ...(query.fromDate ? { gte: new Date(query.fromDate) } : {}),
              ...(query.toDate ? { lte: new Date(query.toDate) } : {}),
            },
          }
        : {}),
      ...(query.search
        ? {
            OR: [
              { invoiceNumber: { contains: query.search, mode: 'insensitive' } },
              { client: { name: { contains: query.search, mode: 'insensitive' } } },
              { client: { companyName: { contains: query.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const orderField = query.sortBy ?? 'createdAt';
    const orderDir = query.sortOrder ?? 'desc';

    const [items, total] = await Promise.all([
      this.prisma.invoice.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [orderField]: orderDir },
        include: {
          client: { select: { id: true, name: true, companyName: true, email: true } },
          businessProfile: { select: { id: true, displayName: true } },
        },
      }),
      this.prisma.invoice.count({ where }),
    ]);

    return {
      items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getById(organizationId: string, id: string) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id, organizationId },
      include: {
        client: true,
        businessProfile: true,
        items: { orderBy: { sortOrder: 'asc' } },
        taxes: true,
        events: { orderBy: { createdAt: 'desc' } },
        creditNotes: { orderBy: { createdAt: 'desc' } },
        allocations: { include: { payment: true } },
      },
    });
    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }
    return invoice;
  }

  async create(
    organizationId: string,
    userId: string,
    input: z.infer<typeof createInvoiceSchema>,
    aiGenerationId?: string,
  ) {
    await this.entitlements.assertMonthlyInvoiceLimit(organizationId);

    const [profile, client] = await Promise.all([
      this.prisma.businessProfile.findFirst({
        where: { id: input.businessProfileId, organizationId },
      }),
      this.prisma.client.findFirst({
        where: { id: input.clientId, organizationId },
      }),
    ]);

    if (!profile) throw new BadRequestException('Business profile not found in organization');
    if (!client) throw new BadRequestException('Client not found in organization');

    const calc = calculateInvoice({
      currency: input.currency,
      items: input.items,
      discountType: input.discountType,
      discountValue: input.discountValue,
      taxMode: input.taxMode,
      invoiceTaxes:
        input.invoiceTaxRate && Number(input.invoiceTaxRate) > 0
          ? [{ label: input.invoiceTaxLabel || 'Tax', rate: input.invoiceTaxRate }]
          : [],
    });

    const invoice = await this.prisma.$transaction(async (tx) => {
      const seq = await tx.invoiceNumberSequence.upsert({
        where: { businessProfileId: profile.id },
        update: { nextNumber: { increment: 1 } },
        create: {
          businessProfileId: profile.id,
          prefix: profile.invoicePrefix,
          nextNumber: 2,
          padding: 4,
        },
      });
      const assignedNum = seq.nextNumber - 1;
      const invoiceNumber = `${seq.prefix}-${String(assignedNum).padStart(seq.padding, '0')}`;

      const created = await tx.invoice.create({
        data: {
          organizationId,
          businessProfileId: profile.id,
          clientId: client.id,
          invoiceNumber,
          status: 'DRAFT',
          paymentStatus: 'UNPAID',
          currency: input.currency,
          issueDate: new Date(input.issueDate),
          dueDate: new Date(input.dueDate),
          discountType: input.discountType ?? null,
          discountValue: input.discountValue ? new Prisma.Decimal(input.discountValue) : null,
          taxMode: input.taxMode,
          subtotal: new Prisma.Decimal(calc.subtotal),
          discountTotal: new Prisma.Decimal(calc.totalDiscount),
          taxTotal: new Prisma.Decimal(calc.taxTotal),
          total: new Prisma.Decimal(calc.total),
          amountPaid: new Prisma.Decimal('0.00'),
          outstandingBalance: new Prisma.Decimal(calc.total),
          template: input.template,
          paymentInstructions: input.paymentInstructions ?? profile.paymentInstructions ?? null,
          notes: input.notes ?? null,
          terms: input.terms ?? null,
          aiGenerationId: aiGenerationId ?? null,
          items: {
            create: calc.items.map((item, idx) => ({
              sortOrder: idx,
              description: item.description,
              quantity: new Prisma.Decimal(item.quantity),
              unit: item.unit,
              unitPrice: new Prisma.Decimal(item.unitPrice),
              discountType: input.items[idx]?.discountType ?? null,
              discountValue: input.items[idx]?.discountValue
                ? new Prisma.Decimal(input.items[idx].discountValue!)
                : null,
              discountAmount: new Prisma.Decimal(item.discountAmount),
              taxRate: new Prisma.Decimal(item.taxRate),
              taxLabel: item.taxLabel ?? null,
              taxAmount: new Prisma.Decimal(item.taxAmount),
              netAmount: new Prisma.Decimal(item.netAmount),
              totalAmount: new Prisma.Decimal(item.totalAmount),
            })),
          },
          taxes: {
            create: calc.taxBreakdown.map((t) => ({
              label: t.label,
              rate: new Prisma.Decimal(t.rate),
              taxableAmount: new Prisma.Decimal(t.taxableAmount),
              taxAmount: new Prisma.Decimal(t.taxAmount),
            })),
          },
          events: {
            create: {
              eventType: 'CREATED',
              actorId: userId,
              metadata: { source: aiGenerationId ? 'AI' : 'MANUAL' },
            },
          },
        },
      });

      return created;
    });

    await this.audit.log({
      organizationId,
      userId,
      action: 'INVOICE_CREATED',
      resourceType: 'Invoice',
      resourceId: invoice.id,
      metadata: { invoiceNumber: invoice.invoiceNumber, total: calc.total, currency: input.currency },
    });

    return this.getById(organizationId, invoice.id);
  }

  async updateDraft(
    organizationId: string,
    userId: string,
    id: string,
    input: z.infer<typeof createInvoiceSchema>,
  ) {
    const existing = await this.getById(organizationId, id);
    if (existing.status !== 'DRAFT') {
      throw new BadRequestException(
        'Issued or finalized invoices cannot be edited directly. Create a credit note instead.',
      );
    }

    const calc = calculateInvoice({
      currency: input.currency,
      items: input.items,
      discountType: input.discountType,
      discountValue: input.discountValue,
      taxMode: input.taxMode,
      invoiceTaxes:
        input.invoiceTaxRate && Number(input.invoiceTaxRate) > 0
          ? [{ label: input.invoiceTaxLabel || 'Tax', rate: input.invoiceTaxRate }]
          : [],
    });

    await this.prisma.$transaction(async (tx) => {
      await tx.invoiceItem.deleteMany({ where: { invoiceId: id } });
      await tx.invoiceTax.deleteMany({ where: { invoiceId: id } });

      await tx.invoice.update({
        where: { id },
        data: {
          businessProfileId: input.businessProfileId,
          clientId: input.clientId,
          currency: input.currency,
          issueDate: new Date(input.issueDate),
          dueDate: new Date(input.dueDate),
          discountType: input.discountType ?? null,
          discountValue: input.discountValue ? new Prisma.Decimal(input.discountValue) : null,
          taxMode: input.taxMode,
          subtotal: new Prisma.Decimal(calc.subtotal),
          discountTotal: new Prisma.Decimal(calc.totalDiscount),
          taxTotal: new Prisma.Decimal(calc.taxTotal),
          total: new Prisma.Decimal(calc.total),
          outstandingBalance: new Prisma.Decimal(calc.total),
          template: input.template,
          paymentInstructions: input.paymentInstructions ?? null,
          notes: input.notes ?? null,
          terms: input.terms ?? null,
          items: {
            create: calc.items.map((item, idx) => ({
              sortOrder: idx,
              description: item.description,
              quantity: new Prisma.Decimal(item.quantity),
              unit: item.unit,
              unitPrice: new Prisma.Decimal(item.unitPrice),
              discountType: input.items[idx]?.discountType ?? null,
              discountValue: input.items[idx]?.discountValue
                ? new Prisma.Decimal(input.items[idx].discountValue!)
                : null,
              discountAmount: new Prisma.Decimal(item.discountAmount),
              taxRate: new Prisma.Decimal(item.taxRate),
              taxLabel: item.taxLabel ?? null,
              taxAmount: new Prisma.Decimal(item.taxAmount),
              netAmount: new Prisma.Decimal(item.netAmount),
              totalAmount: new Prisma.Decimal(item.totalAmount),
            })),
          },
          taxes: {
            create: calc.taxBreakdown.map((t) => ({
              label: t.label,
              rate: new Prisma.Decimal(t.rate),
              taxableAmount: new Prisma.Decimal(t.taxableAmount),
              taxAmount: new Prisma.Decimal(t.taxAmount),
            })),
          },
          events: {
            create: {
              eventType: 'DRAFT_UPDATED',
              actorId: userId,
            },
          },
        },
      });
    });

    await this.audit.log({
      organizationId,
      userId,
      action: 'INVOICE_DRAFT_UPDATED',
      resourceType: 'Invoice',
      resourceId: id,
    });

    return this.getById(organizationId, id);
  }

  async issue(organizationId: string, userId: string, id: string) {
    const invoice = await this.getById(organizationId, id);
    if (invoice.status !== 'DRAFT') {
      throw new BadRequestException('Only draft invoices can be issued');
    }

    const paymentLinkToken = randomBytes(24).toString('hex');
    const snapshot = {
      invoiceNumber: invoice.invoiceNumber,
      issueDate: invoice.issueDate,
      dueDate: invoice.dueDate,
      currency: invoice.currency,
      subtotal: invoice.subtotal.toString(),
      discountTotal: invoice.discountTotal.toString(),
      taxTotal: invoice.taxTotal.toString(),
      total: invoice.total.toString(),
      businessProfile: {
        legalName: invoice.businessProfile.legalName,
        displayName: invoice.businessProfile.displayName,
        email: invoice.businessProfile.email,
        taxId: invoice.businessProfile.taxId,
        vatId: invoice.businessProfile.vatId,
      },
      client: {
        name: invoice.client.name,
        companyName: invoice.client.companyName,
        email: invoice.client.email,
        taxId: invoice.client.taxId,
      },
      items: invoice.items.map((i) => ({
        description: i.description,
        quantity: i.quantity.toString(),
        unit: i.unit,
        unitPrice: i.unitPrice.toString(),
        totalAmount: i.totalAmount.toString(),
      })),
    };

    await this.prisma.invoice.update({
      where: { id },
      data: {
        status: 'ISSUED',
        issuedAt: new Date(),
        paymentLinkToken,
        issuedSnapshotJson: snapshot as Prisma.InputJsonValue,
        events: {
          create: {
            eventType: 'ISSUED',
            actorId: userId,
          },
        },
      },
    });

    await this.audit.log({
      organizationId,
      userId,
      action: 'INVOICE_ISSUED',
      resourceType: 'Invoice',
      resourceId: id,
      metadata: { invoiceNumber: invoice.invoiceNumber },
    });

    return this.getById(organizationId, id);
  }

  async voidInvoice(organizationId: string, userId: string, id: string, reason?: string) {
    const invoice = await this.getById(organizationId, id);
    if (invoice.status === 'VOID') {
      throw new BadRequestException('Invoice is already voided');
    }
    if (Number(invoice.amountPaid) > 0) {
      throw new BadRequestException(
        'Cannot void an invoice with recorded payments. Issue a credit note or refund instead.',
      );
    }

    await this.prisma.invoice.update({
      where: { id },
      data: {
        status: 'VOID',
        voidedAt: new Date(),
        outstandingBalance: new Prisma.Decimal('0.00'),
        events: {
          create: {
            eventType: 'VOIDED',
            actorId: userId,
            metadata: { reason: reason ?? 'Voided by user' },
          },
        },
      },
    });

    await this.audit.log({
      organizationId,
      userId,
      action: 'INVOICE_VOIDED',
      resourceType: 'Invoice',
      resourceId: id,
    });

    return this.getById(organizationId, id);
  }

  async createCreditNote(
    organizationId: string,
    userId: string,
    id: string,
    input: { amount: string; reason: string },
  ) {
    const invoice = await this.getById(organizationId, id);
    if (invoice.status === 'DRAFT' || invoice.status === 'VOID') {
      throw new BadRequestException('Credit notes can only be issued for finalized invoices');
    }

    const amountDec = new Prisma.Decimal(input.amount);
    if (amountDec.lte(0) || amountDec.gt(invoice.total)) {
      throw new BadRequestException('Credit note amount must be positive and not exceed invoice total');
    }

    const creditNumber = `CN-${invoice.invoiceNumber}-${randomBytes(2).toString('hex').toUpperCase()}`;

    const creditNote = await this.prisma.$transaction(async (tx) => {
      const cn = await tx.creditNote.create({
        data: {
          organizationId,
          invoiceId: id,
          creditNumber,
          currency: invoice.currency,
          amount: amountDec,
          reason: input.reason,
        },
      });

      await tx.invoiceEvent.create({
        data: {
          invoiceId: id,
          eventType: 'CREDIT_NOTE_ISSUED',
          actorId: userId,
          metadata: { creditNumber, amount: input.amount, reason: input.reason },
        },
      });

      return cn;
    });

    await this.audit.log({
      organizationId,
      userId,
      action: 'CREDIT_NOTE_CREATED',
      resourceType: 'CreditNote',
      resourceId: creditNote.id,
    });

    return creditNote;
  }

  async duplicate(organizationId: string, userId: string, id: string) {
    const source = await this.getById(organizationId, id);
    const today = new Date();
    const due = new Date(today.getTime() + 15 * 24 * 60 * 60 * 1000);

    return this.create(organizationId, userId, {
      businessProfileId: source.businessProfileId,
      clientId: source.clientId,
      currency: source.currency,
      issueDate: today.toISOString(),
      dueDate: due.toISOString(),
      discountType: source.discountType ?? undefined,
      discountValue: source.discountValue?.toString(),
      taxMode: source.taxMode,
      template: source.template,
      paymentInstructions: source.paymentInstructions ?? undefined,
      notes: source.notes ?? undefined,
      terms: source.terms ?? undefined,
      items: source.items.map((item) => ({
        description: item.description,
        quantity: item.quantity.toString(),
        unit: item.unit,
        unitPrice: item.unitPrice.toString(),
        discountType: item.discountType ?? undefined,
        discountValue: item.discountValue?.toString(),
        taxRate: item.taxRate.toString(),
        taxLabel: item.taxLabel ?? undefined,
      })),
    });
  }
}
