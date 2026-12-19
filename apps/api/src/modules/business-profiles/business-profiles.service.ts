import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.module';
import { EntitlementsService } from '../subscriptions/entitlements.service';
import { z } from 'zod';
import { createBusinessProfileSchema } from '@prompttoinvoice/validation';

@Injectable()
export class BusinessProfilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async list(organizationId: string) {
    return this.prisma.businessProfile.findMany({
      where: { organizationId },
      include: { numberSequence: true },
      orderBy: { createdAt: 'asc' },
    });
  }

  async getById(organizationId: string, id: string) {
    const profile = await this.prisma.businessProfile.findFirst({
      where: { id, organizationId },
      include: { numberSequence: true },
    });
    if (!profile) {
      throw new NotFoundException('Business profile not found');
    }
    return profile;
  }

  async create(
    organizationId: string,
    userId: string,
    input: z.infer<typeof createBusinessProfileSchema>,
  ) {
    await this.entitlements.assertBusinessProfileLimit(organizationId);

    const profile = await this.prisma.$transaction(async (tx) => {
      const created = await tx.businessProfile.create({
        data: {
          organizationId,
          legalName: input.legalName,
          displayName: input.displayName,
          email: input.email || null,
          phone: input.phone || null,
          website: input.website || null,
          addressLine1: input.addressLine1 || null,
          addressLine2: input.addressLine2 || null,
          city: input.city || null,
          state: input.state || null,
          postalCode: input.postalCode || null,
          country: input.country,
          taxId: input.taxId || null,
          vatId: input.vatId || null,
          defaultCurrency: input.defaultCurrency,
          invoicePrefix: input.invoicePrefix,
          defaultPaymentTermsDays: input.defaultPaymentTermsDays,
          paymentInstructions: input.paymentInstructions || null,
        },
      });

      await tx.invoiceNumberSequence.create({
        data: {
          businessProfileId: created.id,
          prefix: input.invoicePrefix,
          nextNumber: 1,
          padding: 4,
        },
      });

      return created;
    });

    await this.audit.log({
      organizationId,
      userId,
      action: 'BUSINESS_PROFILE_CREATED',
      resourceType: 'BusinessProfile',
      resourceId: profile.id,
    });

    return this.getById(organizationId, profile.id);
  }

  async update(
    organizationId: string,
    userId: string,
    id: string,
    input: Partial<z.infer<typeof createBusinessProfileSchema>>,
  ) {
    await this.getById(organizationId, id);

    const updated = await this.prisma.businessProfile.update({
      where: { id },
      data: {
        ...(input.legalName !== undefined ? { legalName: input.legalName } : {}),
        ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
        ...(input.email !== undefined ? { email: input.email || null } : {}),
        ...(input.phone !== undefined ? { phone: input.phone || null } : {}),
        ...(input.website !== undefined ? { website: input.website || null } : {}),
        ...(input.addressLine1 !== undefined ? { addressLine1: input.addressLine1 || null } : {}),
        ...(input.addressLine2 !== undefined ? { addressLine2: input.addressLine2 || null } : {}),
        ...(input.city !== undefined ? { city: input.city || null } : {}),
        ...(input.state !== undefined ? { state: input.state || null } : {}),
        ...(input.postalCode !== undefined ? { postalCode: input.postalCode || null } : {}),
        ...(input.country !== undefined ? { country: input.country } : {}),
        ...(input.taxId !== undefined ? { taxId: input.taxId || null } : {}),
        ...(input.vatId !== undefined ? { vatId: input.vatId || null } : {}),
        ...(input.defaultCurrency !== undefined ? { defaultCurrency: input.defaultCurrency } : {}),
        ...(input.invoicePrefix !== undefined ? { invoicePrefix: input.invoicePrefix } : {}),
        ...(input.defaultPaymentTermsDays !== undefined
          ? { defaultPaymentTermsDays: input.defaultPaymentTermsDays }
          : {}),
        ...(input.paymentInstructions !== undefined
          ? { paymentInstructions: input.paymentInstructions || null }
          : {}),
      },
      include: { numberSequence: true },
    });

    if (input.invoicePrefix) {
      await this.prisma.invoiceNumberSequence.updateMany({
        where: { businessProfileId: id },
        data: { prefix: input.invoicePrefix },
      });
    }

    await this.audit.log({
      organizationId,
      userId,
      action: 'BUSINESS_PROFILE_UPDATED',
      resourceType: 'BusinessProfile',
      resourceId: id,
    });

    return updated;
  }

  async remove(organizationId: string, userId: string, id: string) {
    await this.getById(organizationId, id);
    const invoiceCount = await this.prisma.invoice.count({
      where: { organizationId, businessProfileId: id },
    });
    if (invoiceCount > 0) {
      throw new BadRequestException(
        'Cannot delete a business profile that has associated invoices',
      );
    }

    await this.prisma.businessProfile.delete({ where: { id } });

    await this.audit.log({
      organizationId,
      userId,
      action: 'BUSINESS_PROFILE_DELETED',
      resourceType: 'BusinessProfile',
      resourceId: id,
    });

    return { deleted: true };
  }
}
