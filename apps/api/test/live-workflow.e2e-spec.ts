import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { TransformResponseInterceptor } from '../src/interceptors/transform-response.interceptor';

describe('Live PostgreSQL End-to-End Workflow (Phase 5)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const suffix = Date.now();
  const userAEmail = `e2e-alice-${suffix}@test.local`;
  const userBEmail = `e2e-bob-${suffix}@test.local`;
  const password = 'Password123!';

  let userACookie = '';
  let userBCookie = '';
  let orgAId = '';
  let orgBId = '';
  let businessProfileId = '';
  let clientId = '';
  let invoiceId = '';
  let paymentLinkToken = '';
  const createdOrgIds: string[] = [];
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    delete process.env.SKIP_DB_CONNECT;
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication({ rawBody: true });
    app.use(cookieParser());
    app.setGlobalPrefix('api/v1');
    app.useGlobalFilters(new AllExceptionsFilter());
    app.useGlobalInterceptors(new TransformResponseInterceptor());
    await app.init();

    prisma = moduleRef.get(PrismaService);
  });

  afterAll(async () => {
    if (prisma) {
      if (createdOrgIds.length > 0) {
        await prisma.paymentAllocation.deleteMany({
          where: { invoice: { organizationId: { in: createdOrgIds } } },
        });
        await prisma.payment.deleteMany({ where: { organizationId: { in: createdOrgIds } } });
        await prisma.recurringInvoiceRule.deleteMany({
          where: { organizationId: { in: createdOrgIds } },
        });
        await prisma.invoice.deleteMany({ where: { organizationId: { in: createdOrgIds } } });
        await prisma.organization.deleteMany({ where: { id: { in: createdOrgIds } } });
      }
      if (createdUserIds.length > 0) {
        await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
      }
    }
    if (app) {
      await app.close();
    }
  });

  it('executes full onboarding, AI invoicing, PDF, email, payment, analytics, RBAC, and tenant isolation against PostgreSQL', async () => {
    const server = app.getHttpServer();

    // 1. Register User A
    const regA = await request(server).post('/api/v1/auth/register').send({
      email: userAEmail,
      password,
      firstName: 'Alice',
      lastName: 'Founder',
      organizationName: `Alice Studio ${suffix}`,
    });
    expect(regA.status).toBe(201);
    userACookie = regA.headers['set-cookie'][0];
    orgAId = regA.body.data.organizations[0].id;
    createdUserIds.push(regA.body.data.user.id);
    createdOrgIds.push(orgAId);

    // 2. Verify email
    const verifyRes = await request(server)
      .post('/api/v1/auth/verify-email')
      .send({ token: regA.body.data.verificationTokenDevOnly });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.verified).toBe(true);

    // 3. Login User A
    const loginA = await request(server).post('/api/v1/auth/login').send({
      email: userAEmail,
      password,
    });
    expect(loginA.status).toBe(200);
    userACookie = loginA.headers['set-cookie'][0];

    // 4. Create Business Profile
    const bizRes = await request(server)
      .post('/api/v1/business-profiles')
      .set('Cookie', userACookie)
      .set('x-organization-id', orgAId)
      .send({
        legalName: 'Alice Consulting LLC',
        displayName: 'Alice Consulting',
        email: 'billing@alice.test',
        defaultCurrency: 'USD',
        invoicePrefix: 'ALC',
      });
    expect(bizRes.status).toBe(201);
    businessProfileId = bizRes.body.data.id;

    // 5. Create Client
    const clientRes = await request(server)
      .post('/api/v1/clients')
      .set('Cookie', userACookie)
      .set('x-organization-id', orgAId)
      .send({
        name: 'Sarah Johnson',
        companyName: 'SJ Media',
        email: 'sarah@sjmedia.test',
        currency: 'USD',
      });
    expect(clientRes.status).toBe(201);
    clientId = clientRes.body.data.id;

    // 6. AI Invoice Generation
    const aiRes = await request(server)
      .post('/api/v1/ai/generate-invoice')
      .set('Cookie', userACookie)
      .set('x-organization-id', orgAId)
      .send({
        prompt:
          'Create an invoice for Sarah Johnson. I completed 20 hours of SEO consulting at $50 per hour and wrote 5 blog articles at $100 each. Apply a 5% discount. Payment is due in 15 days.',
      });
    expect(aiRes.status).toBe(201);
    expect(aiRes.body.data.matchedClient.id).toBe(clientId);
    expect(aiRes.body.data.calculation.total).toBe('1425.00');

    // 7. Save Draft Invoice
    const invRes = await request(server)
      .post('/api/v1/invoices')
      .set('Cookie', userACookie)
      .set('x-organization-id', orgAId)
      .send({
        businessProfileId,
        clientId,
        currency: 'USD',
        issueDate: aiRes.body.data.issueDate,
        dueDate: aiRes.body.data.dueDate,
        discountType: aiRes.body.data.extracted.discountType,
        discountValue: aiRes.body.data.extracted.discountValue,
        items: aiRes.body.data.extracted.items,
      });
    expect(invRes.status).toBe(201);
    invoiceId = invRes.body.data.id;
    expect(Number(invRes.body.data.total)).toBe(1425);

    // 8. Generate PDF
    const pdfRes = await request(server)
      .get(`/api/v1/documents/invoices/${invoiceId}/pdf`)
      .set('Cookie', userACookie)
      .set('x-organization-id', orgAId);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(pdfRes.body.subarray(0, 5).toString('utf8')).toBe('%PDF-');

    // 9. Issue Invoice & Send Email
    const issueRes = await request(server)
      .post(`/api/v1/invoices/${invoiceId}/issue`)
      .set('Cookie', userACookie)
      .set('x-organization-id', orgAId);
    expect(issueRes.status).toBe(201);
    expect(issueRes.body.data.status).toBe('ISSUED');
    paymentLinkToken = issueRes.body.data.paymentLinkToken;
    expect(paymentLinkToken).toBeTruthy();

    const emailRes = await request(server)
      .post(`/api/v1/invoices/${invoiceId}/send`)
      .set('Cookie', userACookie)
      .set('x-organization-id', orgAId)
      .send({});
    expect(emailRes.status).toBe(201);
    expect(emailRes.body.data.status).toBe('SENT');

    // 10. Public Payment Link & Record Payment
    const pubRes = await request(server).get(`/api/v1/payments/public/${paymentLinkToken}`);
    expect(pubRes.status).toBe(200);
    expect(Number(pubRes.body.data.outstandingBalance)).toBe(1425);

    const payRes = await request(server)
      .post(`/api/v1/payments/invoices/${invoiceId}/record`)
      .set('Cookie', userACookie)
      .set('x-organization-id', orgAId)
      .send({ amount: '1425.00', method: 'CARD', notes: 'Full settlement' });
    expect(payRes.status).toBe(201);

    // 11. Dashboard Reporting
    const dashRes = await request(server)
      .get('/api/v1/analytics/dashboard?currency=USD')
      .set('Cookie', userACookie)
      .set('x-organization-id', orgAId);
    expect(dashRes.status).toBe(200);
    expect(Number(dashRes.body.data.metrics.totalInvoiced)).toBe(1425);
    expect(Number(dashRes.body.data.metrics.totalCollected)).toBe(1425);
    expect(dashRes.body.data.metrics.paidInvoices).toBe(1);

    // 12. Subscription Upgrade & Recurring Rule
    const subRes = await request(server)
      .post('/api/v1/subscriptions/change-plan')
      .set('Cookie', userACookie)
      .set('x-organization-id', orgAId)
      .send({ planCode: 'PROFESSIONAL' });
    expect(subRes.status).toBe(201);
    expect(subRes.body.data.planCode).toBe('PROFESSIONAL');

    const recRes = await request(server)
      .post('/api/v1/recurring-invoices')
      .set('Cookie', userACookie)
      .set('x-organization-id', orgAId)
      .send({
        businessProfileId,
        clientId,
        frequency: 'MONTHLY',
        nextRunAt: new Date(Date.now() + 30 * 86400_000).toISOString(),
        templatePayload: { items: [{ description: 'Retainer', quantity: '1', unitPrice: '500' }] },
      });
    expect(recRes.status).toBe(201);

    // 13. Register User B & Verify Cross-Tenant Isolation + RBAC VIEWER Restriction
    const regB = await request(server).post('/api/v1/auth/register').send({
      email: userBEmail,
      password,
      firstName: 'Bob',
      lastName: 'Other',
      organizationName: `Bob Org ${suffix}`,
    });
    expect(regB.status).toBe(201);
    userBCookie = regB.headers['set-cookie'][0];
    orgBId = regB.body.data.organizations[0].id;
    createdUserIds.push(regB.body.data.user.id);
    createdOrgIds.push(orgBId);

    const crossTenantRes = await request(server)
      .get(`/api/v1/invoices/${invoiceId}`)
      .set('Cookie', userBCookie)
      .set('x-organization-id', orgAId);
    expect(crossTenantRes.status).toBe(403);

    const inviteRes = await request(server)
      .post('/api/v1/team/invitations')
      .set('Cookie', userACookie)
      .set('x-organization-id', orgAId)
      .send({ email: userBEmail, role: 'VIEWER' });
    expect(inviteRes.status).toBe(201);

    const acceptRes = await request(server)
      .post('/api/v1/team/invitations/accept')
      .set('Cookie', userBCookie)
      .send({ token: inviteRes.body.data.tokenDevOnly });
    expect(acceptRes.status).toBe(201);

    const viewerRead = await request(server)
      .get('/api/v1/invoices')
      .set('Cookie', userBCookie)
      .set('x-organization-id', orgAId);
    expect(viewerRead.status).toBe(200);

    const viewerWriteDenied = await request(server)
      .post('/api/v1/clients')
      .set('Cookie', userBCookie)
      .set('x-organization-id', orgAId)
      .send({ name: 'Unauthorized Client' });
    expect(viewerWriteDenied.status).toBe(403);

    // 14. Readiness probe, Overpayment rejection, Downgrade, and CSRF Origin protection
    const readyRes = await request(server).get('/api/v1/health/ready');
    expect(readyRes.status).toBe(200);
    expect(readyRes.body.data.ready).toBe(true);

    const overpayRes = await request(server)
      .post(`/api/v1/payments/invoices/${invoiceId}/record`)
      .set('Cookie', userACookie)
      .set('x-organization-id', orgAId)
      .send({ amount: '9999.00', method: 'CARD' });
    expect(overpayRes.status).toBe(400);

    const downgradeRes = await request(server)
      .post('/api/v1/subscriptions/change-plan')
      .set('Cookie', userACookie)
      .set('x-organization-id', orgAId)
      .send({ planCode: 'STARTER' });
    expect(downgradeRes.status).toBe(201);
    expect(downgradeRes.body.data.planCode).toBe('STARTER');

    const csrfBlocked = await request(server)
      .post('/api/v1/clients')
      .set('Cookie', userACookie)
      .set('Origin', 'https://evil.example.com')
      .set('x-organization-id', orgAId)
      .send({ name: 'CSRF Test' });
    expect(csrfBlocked.status).toBe(403);
  });
});
