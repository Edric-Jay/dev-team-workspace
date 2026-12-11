import { expect, test, type Page } from '@playwright/test';

const STORAGE_KEY = 'inventory-management.items';

async function storedRaw(page: Page): Promise<string | null> {
  return page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
}

async function expectItem(page: Page, name: string, quantity: string) {
  const row = page.getByRole('listitem').filter({
    has: page.getByRole('button', { name: `Update ${name}`, exact: true }),
  });
  await expect(row.getByText(name, { exact: true })).toBeVisible();
  await expect(row.getByText(quantity, { exact: true })).toBeVisible();
  await expect(
    page.getByRole('textbox', { name: `Quantity for ${name}`, exact: true }),
  ).toHaveValue(quantity);
}

function expectAlert(page: Page, message: string) {
  return expect(page.getByRole('alert').filter({ hasText: message })).toHaveText(message);
}

async function addItem(page: Page, name: string, quantity: string) {
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill(name);
  await page.getByRole('textbox', { name: 'Quantity', exact: true }).fill(quantity);
  await page.getByRole('button', { name: 'Add item', exact: true }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate((key) => {
    localStorage.removeItem(key);
  }, STORAGE_KEY);
  await page.reload();
  await expect(page.getByText('No items yet.')).toBeVisible();
});

test('adds an item and keeps the updated quantity across reloads', async ({ page }) => {
  await addItem(page, 'Washers', '4');
  await expectItem(page, 'Washers', '4');

  await page.reload();
  await expectItem(page, 'Washers', '4');

  await page.getByRole('textbox', { name: 'Quantity for Washers', exact: true }).fill('12');
  await page.getByRole('button', { name: 'Update Washers', exact: true }).click();
  await expectItem(page, 'Washers', '12');

  await page.reload();
  await expectItem(page, 'Washers', '12');
});

test('rejects an empty name and leaves the existing quantity unchanged', async ({ page }) => {
  await addItem(page, 'Washers', '4');
  await expectItem(page, 'Washers', '4');

  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('');
  await page.getByRole('textbox', { name: 'Quantity', exact: true }).fill('8');
  await page.getByRole('button', { name: 'Add item', exact: true }).click();

  await expectAlert(page, 'Enter a name.');
  await expectItem(page, 'Washers', '4');
  await expect(page.getByRole('listitem')).toHaveCount(1);
});

test('rejects a quantity that is not a whole number zero or greater', async ({ page }) => {
  await addItem(page, 'Washers', '4');
  await expectItem(page, 'Washers', '4');

  await addItem(page, 'Gaskets', '1.5');
  await expectAlert(page, 'Enter a whole number, zero or greater.');
  await expectItem(page, 'Washers', '4');
  await expect(page.getByText('Gaskets', { exact: true })).toHaveCount(0);

  await addItem(page, 'Screws', '-1');
  await expectAlert(page, 'Enter a whole number, zero or greater.');
  await expectItem(page, 'Washers', '4');
  await expect(page.getByText('Screws', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('listitem')).toHaveCount(1);
});

test('rejects a second item with the same trimmed name', async ({ page }) => {
  await addItem(page, 'Washers', '4');
  await expectItem(page, 'Washers', '4');

  await addItem(page, '  Washers  ', '9');
  await expectAlert(page, 'That name is already in the list.');
  await expectItem(page, 'Washers', '4');
  await expect(page.getByRole('listitem')).toHaveCount(1);
});

test('reports a missing item when that item was removed from storage', async ({ page }) => {
  await addItem(page, 'Washers', '4');
  await expectItem(page, 'Washers', '4');

  const removedRaw = await page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    if (raw === null) {
      throw new Error('expected a stored list');
    }
    const items = JSON.parse(raw) as { name: string; quantity: number }[];
    const written = JSON.stringify(items.filter((item) => item.name !== 'Washers'));
    localStorage.setItem(key, written);
    return written;
  }, STORAGE_KEY);

  await page.getByRole('textbox', { name: 'Quantity for Washers', exact: true }).fill('9');
  await page.getByRole('button', { name: 'Update Washers', exact: true }).click();

  await expectAlert(page, 'That item is not in the list.');
  await expect.poll(() => storedRaw(page)).toBe(removedRaw);
});

test('leaves a corrupt stored list unchanged', async ({ page }) => {
  await page.evaluate((key) => {
    localStorage.setItem(key, 'not-json');
  }, STORAGE_KEY);
  await page.reload();

  await expectAlert(page, 'The stored list cannot be read. It was left unchanged.');
  await expect.poll(() => storedRaw(page)).toBe('not-json');

  await addItem(page, 'Bolts', '2');
  await expectAlert(page, 'The stored list cannot be read. It was left unchanged.');
  await expect.poll(() => storedRaw(page)).toBe('not-json');
  await expect(page.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue('Bolts');
  await expect(page.getByText('Bolts', { exact: true })).toHaveCount(0);
});
