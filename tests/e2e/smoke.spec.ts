import { test, expect } from '@playwright/test';

const VIEWPORTS = [
  { name: 'Desktop 1440', width: 1440, height: 900 },
  { name: 'Laptop 1280', width: 1280, height: 800 },
  { name: 'Tablet 768', width: 768, height: 1024 },
  { name: 'Mobile 390', width: 390, height: 844 },
  { name: 'Small Mobile 360', width: 360, height: 740 },
];

for (const vp of VIEWPORTS) {
  test(`Homepage renders without horizontal overflow at ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto('/');
    await expect(
      page.getByText('Turn Your Work Into Professional Invoices — Just by Describing It.'),
    ).toBeVisible();

    const hasOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(hasOverflow).toBe(false);
  });
}

test('Landing page interactive preview, legal modals, and mobile menu work', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');

  await page.getByRole('button', { name: '10% Discount' }).click();
  await expect(page.getByText('$1,350.00')).toBeVisible();

  await page.getByRole('button', { name: '+ 10% Tax' }).click();
  await expect(page.getByText('$1,485.00')).toBeVisible();

  await page.getByRole('button', { name: 'Privacy Policy' }).click();
  await expect(page.getByText('Privacy Policy Summary')).toBeVisible();
  await page.getByRole('button', { name: 'Close modal' }).click();
});

test('User registration, dashboard, and AI invoice generator navigation', async ({ page }) => {
  const uniqueEmail = `pw-${Date.now()}@test.local`;
  await page.goto('/register');
  await page.getByLabel('First Name').fill('Playwright');
  await page.getByLabel('Last Name').fill('Tester');
  await page.getByLabel('Organization / Business Name').fill('PW Studio');
  await page.getByLabel('Work Email').fill(uniqueEmail);
  await page.getByLabel('Password').fill('Password123!');
  await page.getByRole('button', { name: 'Create Account' }).click();

  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByText('Financial Overview')).toBeVisible();

  await page.getByRole('link', { name: 'AI Generator' }).click();
  await expect(page).toHaveURL(/\/ai-invoice/);
  await page.getByRole('button', { name: /Generate Invoice/i }).click();
  await expect(page.getByText('$1,425.00')).toBeVisible();
});

test('Super Admin login, central dashboard, and logout redirects to home page', async ({ page }) => {
  await page.goto('/admin/login');
  await page.getByLabel('Super Admin Email').fill('superadmin@prompttoinvoice.com');
  await page.getByLabel('Password').fill('SuperAdmin123!');
  await page.getByRole('button', { name: /Sign In to Super Admin Console/i }).click();

  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByText('Platform Executive Overview')).toBeVisible();
  await expect(page.getByText('Super Admin Console', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Organizations' }).click();
  await expect(page).toHaveURL(/\/admin\/organizations/);

  await page.getByRole('link', { name: 'Integrations' }).click();
  await expect(page).toHaveURL(/\/admin\/integrations/);

  await page.getByRole('button', { name: /Sign out/i }).first().click();
  await expect(page).toHaveURL(/\/$/);
  await expect(
    page.getByText('Turn Your Work Into Professional Invoices — Just by Describing It.'),
  ).toBeVisible();
});

test('Client Admin sees seeded clients and can add a new client', async ({ page }) => {
  const uniqueName = `E2E Client ${Date.now()}`;
  const networkErrors: string[] = [];
  page.on('response', (res) => {
    if (res.url().includes('/api/v1/clients') && res.status() >= 400) {
      networkErrors.push(`${res.request().method()} ${res.url()} -> ${res.status()}`);
    }
  });

  await page.goto('/login');
  await page.getByLabel('Work Email').fill('admin@prompttoinvoice.com');
  await page.getByLabel('Password').fill('ClientAdmin123!');
  await page.getByRole('button', { name: /^Sign in$/i }).click();

  await expect(page).toHaveURL(/\/dashboard/);
  await page.getByRole('link', { name: 'Clients' }).click();
  await expect(page).toHaveURL(/\/clients/);

  await expect(page.getByText('Sarah Johnson')).toBeVisible();

  await page.getByRole('button', { name: /Add Client/i }).click();
  await page.getByLabel('Client Name').fill(uniqueName);
  await page.getByLabel('Company Name').fill('E2E Test Co');
  await page.getByLabel('Email').fill(`e2e-${Date.now()}@example.com`);
  await page.getByRole('button', { name: /Save Client/i }).click();

  await expect(page.getByRole('link', { name: uniqueName })).toBeVisible();
  expect(networkErrors).toEqual([]);
});
