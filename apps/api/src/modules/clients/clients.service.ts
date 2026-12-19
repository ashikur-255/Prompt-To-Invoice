import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { createClientSchema } from '@prompttoinvoice/validation';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.module';

@Injectable()
export class ClientsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(
    organizationId: string,
    query: {
      search?: string;
      archived?: boolean;
      page?: number;
      limit?: number;
    },
  ) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const skip = (page - 1) * limit;

    const where: Prisma.ClientWhereInput = {
      organizationId,
      archivedAt: query.archived ? { not: null } : null,
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { companyName: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.client.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.client.count({ where }),
    ]);

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getById(organizationId: string, id: string) {
    const client = await this.prisma.client.findFirst({
      where: { id, organizationId },
      include: {
        contacts: true,
        addresses: true,
        invoices: {
          orderBy: { issueDate: 'desc' },
          take: 25,
          select: {
            id: true,
            invoiceNumber: true,
            status: true,
            paymentStatus: true,
            currency: true,
            total: true,
            outstandingBalance: true,
            issueDate: true,
            dueDate: true,
          },
        },
      },
    });
    if (!client) {
      throw new NotFoundException('Client not found');
    }

    const outstandingAgg = await this.prisma.invoice.aggregate({
      where: {
        organizationId,
        clientId: id,
        status: { in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] },
      },
      _sum: { outstandingBalance: true },
    });

    return {
      ...client,
      outstandingBalanceTotal: outstandingAgg._sum.outstandingBalance?.toString() ?? '0.00',
    };
  }

  async create(
    organizationId: string,
    userId: string,
    input: z.infer<typeof createClientSchema>,
  ) {
    const client = await this.prisma.client.create({
      data: {
        organizationId,
        name: input.name,
        companyName: input.companyName || null,
        email: input.email || null,
        phone: input.phone || null,
        billingAddressLine1: input.billingAddressLine1 || null,
        billingAddressLine2: input.billingAddressLine2 || null,
        billingCity: input.billingCity || null,
        billingState: input.billingState || null,
        billingPostalCode: input.billingPostalCode || null,
        country: input.country,
        taxId: input.taxId || null,
        currency: input.currency,
        paymentTermsDays: input.paymentTermsDays,
        notes: input.notes || null,
      },
    });

    await this.audit.log({
      organizationId,
      userId,
      action: 'CLIENT_CREATED',
      resourceType: 'Client',
      resourceId: client.id,
    });

    return client;
  }

  async update(
    organizationId: string,
    userId: string,
    id: string,
    input: Partial<z.infer<typeof createClientSchema>>,
  ) {
    const existing = await this.prisma.client.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundException('Client not found');

    const updated = await this.prisma.client.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.companyName !== undefined ? { companyName: input.companyName || null } : {}),
        ...(input.email !== undefined ? { email: input.email || null } : {}),
        ...(input.phone !== undefined ? { phone: input.phone || null } : {}),
        ...(input.billingAddressLine1 !== undefined
          ? { billingAddressLine1: input.billingAddressLine1 || null }
          : {}),
        ...(input.billingAddressLine2 !== undefined
          ? { billingAddressLine2: input.billingAddressLine2 || null }
          : {}),
        ...(input.billingCity !== undefined ? { billingCity: input.billingCity || null } : {}),
        ...(input.billingState !== undefined ? { billingState: input.billingState || null } : {}),
        ...(input.billingPostalCode !== undefined
          ? { billingPostalCode: input.billingPostalCode || null }
          : {}),
        ...(input.country !== undefined ? { country: input.country } : {}),
        ...(input.taxId !== undefined ? { taxId: input.taxId || null } : {}),
        ...(input.currency !== undefined ? { currency: input.currency } : {}),
        ...(input.paymentTermsDays !== undefined
          ? { paymentTermsDays: input.paymentTermsDays }
          : {}),
        ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
      },
    });

    await this.audit.log({
      organizationId,
      userId,
      action: 'CLIENT_UPDATED',
      resourceType: 'Client',
      resourceId: id,
    });

    return updated;
  }

  async archive(organizationId: string, userId: string, id: string, archive: boolean) {
    const existing = await this.prisma.client.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundException('Client not found');

    const updated = await this.prisma.client.update({
      where: { id },
      data: { archivedAt: archive ? new Date() : null },
    });

    await this.audit.log({
      organizationId,
      userId,
      action: archive ? 'CLIENT_ARCHIVED' : 'CLIENT_RESTORED',
      resourceType: 'Client',
      resourceId: id,
    });

    return updated;
  }

  async exportCsv(organizationId: string): Promise<string> {
    const clients = await this.prisma.client.findMany({
      where: { organizationId, archivedAt: null },
      orderBy: { name: 'asc' },
    });

    const escape = (val: string | null | undefined) => {
      const s = val ?? '';
      return `"${s.replace(/"/g, '""')}"`;
    };

    const header = 'Name,Company,Email,Phone,Country,Currency,PaymentTermsDays';
    const rows = clients.map((c) =>
      [
        escape(c.name),
        escape(c.companyName),
        escape(c.email),
        escape(c.phone),
        escape(c.country),
        escape(c.currency),
        String(c.paymentTermsDays),
      ].join(','),
    );
    return [header, ...rows].join('\n');
  }
}
