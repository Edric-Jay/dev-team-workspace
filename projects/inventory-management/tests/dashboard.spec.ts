import { expect, test, type Page } from '@playwright/test';

const STORAGE_KEY = 'inventory-management.items';

async function storedRaw(page: Page): Promise<string | null> {
  return page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
}

async function openDashboard(page: Page) {
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
  await page.waitForURL('**/dashboard');
}

async function addItem(page: Page, name: string, quantity: string) {
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill(name);
  await page.getByRole('textbox', { name: 'Quantity', exact: true }).fill(quantity);
  await page.getByRole('button', { name: 'Add item', exact: true }).click();
  await expect(page.getByRole('button', { name: `Update ${name}`, exact: true })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate((key) => {
    localStorage.removeItem(key);
  }, STORAGE_KEY);
  await page.reload();
  await expect(page.getByText('No items yet.')).toBeVisible();
});

test('shows inventory counts and keeps them after reload', async ({ page }) => {
  await addItem(page, 'Washers', '4');
  await addItem(page, 'Bolts', '0');
  await addItem(page, 'Nuts', '8');

  await openDashboard(page);
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();

  const summary = page.getByRole('region', { name: 'Summary' });
  await expect(summary.getByRole('heading', { name: 'Items' })).toBeVisible();
  await expect(summary.getByText('3', { exact: true })).toBeVisible();
  await expect(summary.getByText('12', { exact: true })).toBeVisible();
  await expect(summary.getByText('2', { exact: true })).toBeVisible();
  await expect(summary.getByText('1', { exact: true })).toBeVisible();

  const highest = page.getByRole('article', { name: 'Highest on hand' });
  await expect(highest.getByText('Nuts', { exact: true })).toBeVisible();
  await expect(highest.getByText('8', { exact: true })).toBeVisible();

  const lowest = page.getByRole('article', { name: 'Lowest on hand' });
  await expect(lowest.getByText('Bolts', { exact: true })).toBeVisible();
  await expect(lowest.getByText('0', { exact: true })).toBeVisible();

  const average = page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Average units' }) });
  await expect(average.getByText('4', { exact: true })).toBeVisible();

  const atZero = page.getByRole('region', { name: 'At zero' });
  await expect(atZero.getByText('Bolts', { exact: true })).toBeVisible();

  const units = page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Units by item' }) });
  await expect(units.getByText('Nuts', { exact: true })).toBeVisible();
  await expect(units.getByText('8', { exact: true })).toBeVisible();
  await expect(units.getByText('Washers', { exact: true })).toBeVisible();
  await expect(units.getByText('4', { exact: true })).toBeVisible();

  const mix = page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Stock mix' }) });
  await expect(mix.getByText('67%', { exact: true })).toBeVisible();
  await expect(mix.getByText('In stock', { exact: true })).toBeVisible();
  await expect(mix.getByText('2', { exact: true })).toBeVisible();
  await expect(mix.getByText('Out of stock', { exact: true })).toBeVisible();
  await expect(mix.getByText('1', { exact: true })).toBeVisible();

  await page.reload();
  await expect(summary.getByText('12', { exact: true })).toBeVisible();
  await expect(highest.getByText('Nuts', { exact: true })).toBeVisible();
  await expect(atZero.getByText('Bolts', { exact: true })).toBeVisible();
});

test('uses the first stored item when quantities match', async ({ page }) => {
  await addItem(page, 'Alpha', '5');
  await addItem(page, 'Beta', '5');
  await openDashboard(page);

  const highest = page.getByRole('article', { name: 'Highest on hand' });
  const lowest = page.getByRole('article', { name: 'Lowest on hand' });
  await expect(highest.getByText('Alpha', { exact: true })).toBeVisible();
  await expect(lowest.getByText('Alpha', { exact: true })).toBeVisible();
  await expect(highest.getByText('Beta', { exact: true })).toHaveCount(0);
  await expect(lowest.getByText('Beta', { exact: true })).toHaveCount(0);
});

test('rounds the average to one decimal', async ({ page }) => {
  await addItem(page, 'A', '1');
  await addItem(page, 'B', '2');
  await openDashboard(page);

  const average = page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Average units' }) });
  await expect(average.getByText('1.5', { exact: true })).toBeVisible();
  await expect(page.getByText('Every stored item has a quantity above zero.')).toBeVisible();
});

test('shows an empty dashboard without writing storage', async ({ page }) => {
  await openDashboard(page);
  await expect(page.getByText('Nothing is stored in this browser yet.')).toBeVisible();
  await expect(page.getByText('Add items on Stock to chart this browser.')).toBeVisible();
  const summary = page.getByRole('region', { name: 'Summary' });
  await expect(summary.getByText('0', { exact: true })).toHaveCount(4);
  await expect.poll(() => storedRaw(page)).toBeNull();
});

test('leaves a corrupt stored list unchanged on the dashboard', async ({ page }) => {
  await page.evaluate((key) => {
    localStorage.setItem(key, 'not-json');
  }, STORAGE_KEY);
  await page.goto('/dashboard');

  await expect(
    page.getByRole('alert').filter({
      hasText: 'The stored list cannot be read. It was left unchanged.',
    }),
  ).toHaveText('The stored list cannot be read. It was left unchanged.');
  await expect(page.getByText('The stored list cannot be counted.')).toBeVisible();
  await expect(page.getByText('The stored list cannot be charted.')).toBeVisible();
  await expect.poll(() => storedRaw(page)).toBe('not-json');
});
