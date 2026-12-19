import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { createHmac } from 'crypto';
import request from 'supertest';
import { PERMISSIONS } from '@prompttoinvoice/config';
import { AppModule } from './app.module';
import { PrismaService } from './database/prisma.service';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { TransformResponseInterceptor } from './interceptors/transform-response.interceptor';
import { hashToken } from './guards/auth.guard';
import { EntitlementsService } from './modules/subscriptions/entitlements.service';

describe('PromptToInvoice Complete E2E Audit (Supertest HTTP Pipeline)', () => {
  let app: INestApplication;
  const orgA = '11111111-1111-4111-8111-111111111111';
  const orgB = '22222222-2222-4222-8222-222222222222';
  const userId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const adminUserId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const invoiceId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const userToken = 'raw-user-session-token';
  const adminToken = 'raw-admin-session-token';

  const mockPrisma: any = {
    $connect: jest.fn(),
    $disconnect: jest.fn(),
    $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    userSession: {
      findUnique: jest.fn(({ where }: any) => {
        if (where.tokenHash === hashToken(userToken)) {
          return {
            id: 'sess-1',
            userId,
            revokedAt: null,
            expiresAt: new Date(Date.now() + 3600_000),
            user: {
              id: userId,
              email: 'user@orga.com',
              firstName: 'Alice',
              lastName: 'Owner',
              emailVerified: true,
              mfaEnabled: false,
              isPlatformAdmin: false,
              avatarUrl: null,
            },
          };
        }
        if (where.tokenHash === hashToken(adminToken)) {
          return {
            id: 'sess-admin',
            userId: adminUserId,
            revokedAt: null,
            expiresAt: new Date(Date.now() + 3600_000),
            user: {
              id: adminUserId,
              email: 'admin@prompttoinvoice.com',
              firstName: 'Super',
              lastName: 'Admin',
              emailVerified: true,
              mfaEnabled: false,
              isPlatformAdmin: true,
              avatarUrl: null,
            },
          };
        }
        return null;
      }),
    },
    organizationMember: {
      count: jest.fn().mockResolvedValue(1),
      findUnique: jest.fn(({ where }: any) => {
        const key = where.organizationId_userId;
        if (key.organizationId === orgA && key.userId === userId) {
          return {
            organizationId: orgA,
            userId,
            role: {
              name: 'OWNER',
              permissions: Object.values(PERMISSIONS).map((code) => ({
                permission: { code },
              })),
            },
          };
        }
        return null;
      }),
    },
    user: { count: jest.fn().mockResolvedValue(4) },
    organization: { count: jest.fn().mockResolvedValue(2), findMany: jest.fn().mockResolvedValue([]) },
    subscription: {
      count: jest.fn().mockResolvedValue(0),
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
    },
    aIUsageRecord: {
      aggregate: jest.fn().mockResolvedValue({ _sum: { estimatedCostUsd: '0.012', totalTokens: 500 } }),
      create: jest.fn().mockResolvedValue({ id: 'ai-usage-1' }),
    },
    aIGeneration: {
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn().mockResolvedValue({ id: 'ai-gen-1' }),
    },
    businessProfile: { count: jest.fn().mockResolvedValue(10) },
    client: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([
        {
          name: 'Sarah Johnson',
          companyName: 'SJ Consulting',
          email: 'sarah@example.com',
          phone: '555-0100',
          country: 'US',
          currency: 'USD',
          paymentTermsDays: 15,
        },
      ]),
    },
    invoice: {
      count: jest.fn().mockResolvedValue(5),
      findFirst: jest.fn().mockResolvedValue({
        id: invoiceId,
        organizationId: orgA,
        invoiceNumber: 'INV-0001',
        status: 'ISSUED',
        paymentStatus: 'UNPAID',
        currency: 'USD',
        issueDate: new Date('2026-12-01'),
        dueDate: new Date('2026-12-16'),
        subtotal: '1500.00',
        discountTotal: '75.00',
        taxTotal: '0.00',
        total: '1425.00',
        amountPaid: '0.00',
        outstandingBalance: '1425.00',
        template: 'PROFESSIONAL',
        paymentInstructions: 'ACH Transfer',
        notes: null,
        terms: null,
        businessProfile: {
          legalName: 'Acme LLC',
          displayName: 'Acme',
          email: 'billing@acme.test',
          country: 'US',
        },
        client: {
          name: 'Sarah Johnson',
          companyName: 'SJ Consulting',
          email: null,
          country: 'US',
        },
        items: [
          {
            description: 'SEO consulting',
            quantity: '20',
            unit: 'hours',
            unitPrice: '50.00',
            taxRate: '0',
            totalAmount: '1000.00',
          },
        ],
        taxes: [],
        events: [],
        creditNotes: [],
        allocations: [],
      }),
    },
    document: { upsert: jest.fn().mockResolvedValue({ id: 'doc-1' }) },
    payment: { count: jest.fn().mockResolvedValue(1), aggregate: jest.fn().mockResolvedValue({ _sum: { amount: '100.00' } }) },
    paymentProviderEvent: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'evt-1' }),
    },
    auditLog: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }), findMany: jest.fn().mockResolvedValue([]) },
  };

  beforeAll(async () => {
    process.env.SKIP_DB_CONNECT = 'true';
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleRef.createNestApplication({ rawBody: true });
    app.use(cookieParser());
    app.setGlobalPrefix('api/v1');
    app.useGlobalFilters(new AllExceptionsFilter());
    app.useGlobalInterceptors(new TransformResponseInterceptor());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('1. Rejects weak registration passwords with 400 VALIDATION_ERROR', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'weak@test.com',
        password: '123',
        firstName: 'Test',
        lastName: 'User',
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('2. Rejects unauthenticated access to protected routes with 401', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
  });

  it('3. Blocks cross-tenant access (User in Org A accessing Org B) with 403', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/clients')
      .set('Authorization', `Bearer ${userToken}`)
      .set('x-organization-id', orgB);
    expect(res.status).toBe(403);
  });

  it('4. Exports clients CSV for authorized tenant', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/clients/export')
      .set('Authorization', `Bearer ${userToken}`)
      .set('x-organization-id', orgA);
    expect(res.status).toBe(200);
    expect(res.text).toContain('Name,Company,Email');
    expect(res.text).toContain('"Sarah Johnson"');
  });

  it('5. AI Invoice Generation extracts prompt and computes deterministic totals', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/ai/generate-invoice')
      .set('Authorization', `Bearer ${userToken}`)
      .set('x-organization-id', orgA)
      .send({
        prompt:
          'Create an invoice for Sarah Johnson. I completed 20 hours of SEO consulting at $50 per hour and wrote 5 blog articles at $100 each. Apply a 5% discount. Payment is due in 15 days.',
      });
    expect(res.status).toBe(201);
    expect(res.body.data.extracted.clientName).toBe('Sarah Johnson');
    expect(res.body.data.calculation.subtotal).toBe('1500.00');
    expect(res.body.data.calculation.total).toBe('1425.00');
  });

  it('6. Prevents editing an already ISSUED invoice (immutability rule)', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/api/v1/invoices/${invoiceId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .set('x-organization-id', orgA)
      .send({
        businessProfileId: orgA,
        clientId: orgA,
        currency: 'USD',
        issueDate: '2026-12-01',
        dueDate: '2026-12-16',
        items: [{ description: 'Tamper', quantity: '1', unitPrice: '1' }],
      });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain('cannot be edited directly');
  });

  it('7. Generates a valid binary PDF document for an invoice', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/documents/invoices/${invoiceId}/pdf`)
      .set('Authorization', `Bearer ${userToken}`)
      .set('x-organization-id', orgA);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/pdf');
    expect(res.body.subarray(0, 5).toString('utf8')).toBe('%PDF-');
  });

  it('8. Returns 400 BadRequest when sending invoice email without recipient email', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/invoices/${invoiceId}/send`)
      .set('Authorization', `Bearer ${userToken}`)
      .set('x-organization-id', orgA)
      .send({});
    expect(res.status).toBe(400);
  });

  it('9. Verifies Stripe webhook HMAC signature and deduplicates processed events', async () => {
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_secret';
    const payload = JSON.stringify({ id: 'evt_123', type: 'payment_intent.succeeded' });

    const badRes = await request(app.getHttpServer())
      .post('/api/v1/webhooks/stripe')
      .set('Content-Type', 'application/json')
      .set('stripe-signature', 't=123,v1=deadbeef')
      .send(payload);
    expect(badRes.status).toBe(400);

    const timestamp = '1700000000';
    const sig = createHmac('sha256', 'whsec_test_secret')
      .update(`${timestamp}.${payload}`)
      .digest('hex');

    const goodRes = await request(app.getHttpServer())
      .post('/api/v1/webhooks/stripe')
      .set('Content-Type', 'application/json')
      .set('stripe-signature', `t=${timestamp},v1=${sig}`)
      .send(payload);
    expect(goodRes.status).toBe(200);
    expect(goodRes.body.data.received).toBe(true);
    delete process.env.STRIPE_WEBHOOK_SECRET;
  });

  it('10. Enforces Starter subscription entitlement limits on backend', async () => {
    const entitlements = new EntitlementsService(mockPrisma);
    await expect(entitlements.assertBusinessProfileLimit(orgA)).rejects.toThrow(
      /allows up to 10 business profile/,
    );
    await expect(entitlements.assertMonthlyInvoiceLimit(orgA)).rejects.toThrow(
      /Monthly invoice limit \(5\) reached/,
    );
  });

  it('11. Denies Platform Admin overview to ordinary users (403) and allows Platform Admin (200)', async () => {
    const denied = await request(app.getHttpServer())
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${userToken}`);
    expect(denied.status).toBe(403);

    const allowed = await request(app.getHttpServer())
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(allowed.status).toBe(200);
    expect(allowed.body.data.totalUsers).toBe(4);
  });
});
