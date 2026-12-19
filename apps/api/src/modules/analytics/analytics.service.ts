import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboardSummary(
    organizationId: string,
    filters: { currency?: 'USD' | 'EUR'; businessProfileId?: string; fromDate?: string; toDate?: string },
  ) {
    const currency = filters.currency ?? 'USD';
    const baseWhere: Prisma.InvoiceWhereInput = {
      organizationId,
      currency,
      ...(filters.businessProfileId ? { businessProfileId: filters.businessProfileId } : {}),
      ...(filters.fromDate || filters.toDate
        ? {
            issueDate: {
              ...(filters.fromDate ? { gte: new Date(filters.fromDate) } : {}),
              ...(filters.toDate ? { lte: new Date(filters.toDate) } : {}),
            },
          }
        : {}),
    };

    const [
      totalsAgg,
      overdueAgg,
      paidCount,
      unpaidCount,
      statusGroups,
      recentInvoices,
      recentPayments,
    ] = await Promise.all([
      this.prisma.invoice.aggregate({
        where: { ...baseWhere, status: { not: 'VOID' } },
        _sum: { total: true, amountPaid: true, outstandingBalance: true },
        _count: { id: true },
      }),
      this.prisma.invoice.aggregate({
        where: {
          ...baseWhere,
          status: { in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] },
          dueDate: { lt: new Date() },
        },
        _sum: { outstandingBalance: true },
      }),
      this.prisma.invoice.count({ where: { ...baseWhere, status: 'PAID' } }),
      this.prisma.invoice.count({
        where: { ...baseWhere, status: { in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] } },
      }),
      this.prisma.invoice.groupBy({
        by: ['status'],
        where: baseWhere,
        _count: { id: true },
        _sum: { total: true },
      }),
      this.prisma.invoice.findMany({
        where: baseWhere,
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: { client: { select: { id: true, name: true, companyName: true } } },
      }),
      this.prisma.payment.findMany({
        where: { organizationId, currency },
        orderBy: { paidAt: 'desc' },
        take: 5,
        include: { client: { select: { id: true, name: true } } },
      }),
    ]);

    return {
      currency,
      metrics: {
        totalInvoiced: totalsAgg._sum.total?.toString() ?? '0.00',
        totalCollected: totalsAgg._sum.amountPaid?.toString() ?? '0.00',
        outstandingBalance: totalsAgg._sum.outstandingBalance?.toString() ?? '0.00',
        overdueBalance: overdueAgg._sum.outstandingBalance?.toString() ?? '0.00',
        totalInvoices: totalsAgg._count.id,
        paidInvoices: paidCount,
        unpaidInvoices: unpaidCount,
      },
      statusDistribution: statusGroups.map((g) => ({
        status: g.status,
        count: g._count.id,
        total: g._sum.total?.toString() ?? '0.00',
      })),
      recentInvoices,
      recentPayments,
    };
  }
}
