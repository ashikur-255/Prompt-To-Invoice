import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import {
  PERMISSIONS,
  PLAN_TIERS,
  ROLE_PERMISSIONS_MAP,
  SYSTEM_ROLES,
} from '../packages/config/src';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Permissions...');
  for (const code of Object.values(PERMISSIONS)) {
    await prisma.permission.upsert({
      where: { code },
      update: {},
      create: { code, description: `Permission for ${code}` },
    });
  }

  console.log('Seeding System Roles...');
  for (const roleName of SYSTEM_ROLES) {
    let role = await prisma.role.findFirst({
      where: { organizationId: null, name: roleName },
    });
    if (!role) {
      role = await prisma.role.create({
        data: {
          name: roleName,
          isSystem: true,
          description: `System ${roleName} role`,
        },
      });
    }

    const permCodes = ROLE_PERMISSIONS_MAP[roleName];
    for (const permCode of permCodes) {
      const perm = await prisma.permission.findUniqueOrThrow({ where: { code: permCode } });
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: perm.id } },
        update: {},
        create: { roleId: role.id, permissionId: perm.id },
      });
    }
  }

  console.log('Seeding Subscription Plans...');
  for (const tier of Object.values(PLAN_TIERS)) {
    const plan = await prisma.plan.upsert({
      where: { code: tier.code },
      update: {
        name: tier.name,
        monthlyPriceCents: tier.monthlyPriceCents,
      },
      create: {
        code: tier.code,
        name: tier.name,
        monthlyPriceCents: tier.monthlyPriceCents,
        description: `${tier.name} plan`,
      },
    });

    const features: Array<{ key: string; limit?: number | null; bool?: boolean }> = [
      { key: 'max_invoices_per_month', limit: tier.maxInvoicesPerMonth },
      { key: 'max_business_profiles', limit: tier.maxBusinessProfiles },
      { key: 'max_ai_generations_per_month', limit: tier.maxAiGenerationsPerMonth },
      { key: 'max_team_members', limit: tier.maxTeamMembers },
      { key: 'advanced_templates', bool: tier.advancedTemplates },
      { key: 'advanced_analytics', bool: tier.advancedAnalytics },
      { key: 'api_access', bool: tier.apiAccess },
    ];

    for (const feat of features) {
      await prisma.planFeature.upsert({
        where: { planId_featureKey: { planId: plan.id, featureKey: feat.key } },
        update: {
          limitValue: feat.limit ?? null,
          booleanValue: feat.bool ?? null,
        },
        create: {
          planId: plan.id,
          featureKey: feat.key,
          limitValue: feat.limit ?? null,
          booleanValue: feat.bool ?? null,
        },
      });
    }
  }

  console.log('Seeding Platform Super Admin...');
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'superadmin@prompttoinvoice.com').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'SuperAdmin123!';
  const adminHash = await bcrypt.hash(adminPassword, 12);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: { isPlatformAdmin: true, emailVerified: true },
    create: {
      email: adminEmail,
      passwordHash: adminHash,
      firstName: 'Platform',
      lastName: 'SuperAdmin',
      emailVerified: true,
      isPlatformAdmin: true,
    },
  });

  console.log('Seeding Demo Client Admin Organization...');
  const clientAdminEmail = (process.env.SEED_CLIENT_ADMIN_EMAIL || 'admin@prompttoinvoice.com').toLowerCase();
  const clientAdminPassword = process.env.SEED_CLIENT_ADMIN_PASSWORD || 'ClientAdmin123!';
  const clientAdminHash = await bcrypt.hash(clientAdminPassword, 12);

  const clientAdmin = await prisma.user.upsert({
    where: { email: clientAdminEmail },
    update: { emailVerified: true, isPlatformAdmin: false },
    create: {
      email: clientAdminEmail,
      passwordHash: clientAdminHash,
      firstName: 'Client',
      lastName: 'Admin',
      emailVerified: true,
      isPlatformAdmin: false,
    },
  });

  let demoOrg = await prisma.organization.findUnique({ where: { slug: 'apex-digital-agency' } });
  if (!demoOrg) {
    demoOrg = await prisma.organization.create({
      data: { name: 'Apex Digital Agency', slug: 'apex-digital-agency' },
    });
  }

  const ownerRole = await prisma.role.findFirst({ where: { organizationId: null, name: 'OWNER' } });
  if (ownerRole) {
    await prisma.organizationMember.upsert({
      where: { organizationId_userId: { organizationId: demoOrg.id, userId: clientAdmin.id } },
      update: { roleId: ownerRole.id },
      create: { organizationId: demoOrg.id, userId: clientAdmin.id, roleId: ownerRole.id },
    });
  }

  const proPlan = await prisma.plan.findUnique({ where: { code: 'PROFESSIONAL' } });
  const existingSub = await prisma.subscription.findFirst({ where: { organizationId: demoOrg.id } });
  if (proPlan && !existingSub) {
    const sub = await prisma.subscription.create({
      data: {
        organizationId: demoOrg.id,
        planId: proPlan.id,
        status: 'ACTIVE',
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });
    await prisma.billingEvent.create({
      data: {
        subscriptionId: sub.id,
        eventType: 'PAYMENT_RECEIVED_APPROVED',
        payload: {
          planCode: proPlan.code,
          planName: proPlan.name,
          amountCents: proPlan.monthlyPriceCents ?? 1500,
          paymentMethod: 'CARD',
          cardBrand: 'Visa',
          cardLast4: '4242',
          paymentReference: 'pi_seed_approved_4242',
          approvedBy: adminEmail,
        },
      },
    });
  }

  let biz = await prisma.businessProfile.findFirst({ where: { organizationId: demoOrg.id } });
  if (!biz) {
    biz = await prisma.businessProfile.create({
      data: {
        organizationId: demoOrg.id,
        legalName: 'Apex Digital Agency LLC',
        displayName: 'Apex Digital',
        email: 'billing@apexdigital.test',
        defaultCurrency: 'USD',
        invoicePrefix: 'APEX',
        defaultPaymentTermsDays: 15,
        paymentInstructions: 'Bank transfer / ACH or pay online via payment link.',
      },
    });
    await prisma.invoiceNumberSequence.create({
      data: { businessProfileId: biz.id, prefix: 'APEX', nextNumber: 3, padding: 4 },
    });
  }

  let client1 = await prisma.client.findFirst({ where: { organizationId: demoOrg.id, name: 'Sarah Johnson' } });
  if (!client1) {
    client1 = await prisma.client.create({
      data: {
        organizationId: demoOrg.id,
        name: 'Sarah Johnson',
        companyName: 'SJ Consulting',
        email: 'sarah@sjconsulting.test',
        currency: 'USD',
        paymentTermsDays: 15,
      },
    });
  }

  let client2 = await prisma.client.findFirst({ where: { organizationId: demoOrg.id, name: 'Northstar Labs' } });
  if (!client2) {
    client2 = await prisma.client.create({
      data: {
        organizationId: demoOrg.id,
        name: 'Northstar Labs',
        companyName: 'Northstar Labs Inc.',
        email: 'ap@northstar.test',
        currency: 'USD',
        paymentTermsDays: 30,
      },
    });
  }

  const inv1Exists = await prisma.invoice.findFirst({
    where: { organizationId: demoOrg.id, invoiceNumber: 'APEX-0001' },
  });
  if (!inv1Exists) {
    const inv1 = await prisma.invoice.create({
      data: {
        organizationId: demoOrg.id,
        businessProfileId: biz.id,
        clientId: client1.id,
        invoiceNumber: 'APEX-0001',
        status: 'PAID',
        paymentStatus: 'PAID',
        currency: 'USD',
        issueDate: new Date(Date.now() - 10 * 86400_000),
        dueDate: new Date(Date.now() + 5 * 86400_000),
        discountType: 'PERCENTAGE',
        discountValue: '5',
        subtotal: '1500.00',
        discountTotal: '75.00',
        taxTotal: '0.00',
        total: '1425.00',
        amountPaid: '1425.00',
        outstandingBalance: '0.00',
        issuedAt: new Date(Date.now() - 10 * 86400_000),
        paidAt: new Date(Date.now() - 5 * 86400_000),
        paymentLinkToken: 'seed-apex-0001-token',
        items: {
          create: [
            { sortOrder: 0, description: 'SEO consulting', quantity: '20', unit: 'hours', unitPrice: '50.00', netAmount: '1000.00', totalAmount: '1000.00' },
            { sortOrder: 1, description: 'Blog articles', quantity: '5', unit: 'articles', unitPrice: '100.00', netAmount: '500.00', totalAmount: '500.00' },
          ],
        },
        events: {
          create: [
            { eventType: 'CREATED', actorId: clientAdmin.id },
            { eventType: 'ISSUED', actorId: clientAdmin.id },
            { eventType: 'PAID', actorId: clientAdmin.id },
          ],
        },
      },
    });
    const pay1 = await prisma.payment.create({
      data: {
        organizationId: demoOrg.id,
        clientId: client1.id,
        currency: 'USD',
        amount: '1425.00',
        method: 'CARD',
        provider: 'STRIPE',
        externalPaymentId: 'pi_seed_invoice_0001',
        paidAt: new Date(Date.now() - 5 * 86400_000),
        notes: 'Online Visa ending in 4242',
      },
    });
    await prisma.paymentAllocation.create({
      data: { paymentId: pay1.id, invoiceId: inv1.id, amount: '1425.00' },
    });
  }

  const inv2Exists = await prisma.invoice.findFirst({
    where: { organizationId: demoOrg.id, invoiceNumber: 'APEX-0002' },
  });
  if (!inv2Exists) {
    await prisma.invoice.create({
      data: {
        organizationId: demoOrg.id,
        businessProfileId: biz.id,
        clientId: client2.id,
        invoiceNumber: 'APEX-0002',
        status: 'ISSUED',
        paymentStatus: 'UNPAID',
        currency: 'USD',
        issueDate: new Date(Date.now() - 2 * 86400_000),
        dueDate: new Date(Date.now() + 28 * 86400_000),
        subtotal: '2400.00',
        discountTotal: '0.00',
        taxTotal: '0.00',
        total: '2400.00',
        amountPaid: '0.00',
        outstandingBalance: '2400.00',
        issuedAt: new Date(Date.now() - 2 * 86400_000),
        paymentLinkToken: 'seed-apex-0002-token',
        items: {
          create: [
            { sortOrder: 0, description: 'Product strategy sprint', quantity: '20', unit: 'hours', unitPrice: '120.00', netAmount: '2400.00', totalAmount: '2400.00' },
          ],
        },
        events: {
          create: [
            { eventType: 'CREATED', actorId: clientAdmin.id },
            { eventType: 'ISSUED', actorId: clientAdmin.id },
          ],
        },
      },
    });
  }

  console.log('Seed completed.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
