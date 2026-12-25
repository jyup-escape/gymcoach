import { expect, test } from '@playwright/test';

test('applies saved themes to Japanese controls after hydration', async ({ page }) => {
  await page.goto('/login');
  const account = await page.request.post('/api/auth/register', {
    data: {
      email: `theme-${Date.now()}@test.dev`,
      password: 'test-theme-password',
      displayName: 'Theme test',
    },
  });
  expect(account.ok()).toBe(true);

  const locale = await page.request.post('/api/locale', { data: { locale: 'ja' } });
  expect(locale.ok()).toBe(true);

  const hydrationErrors: string[] = [];
  const recordHydrationError = (message: string) => {
    if (/hydrat|server rendered HTML|react\.dev\/errors\/(?:418|423|425)/i.test(message)) {
      hydrationErrors.push(message);
    }
  };
  page.on('console', (message) => {
    if (message.type() === 'error') recordHydrationError(message.text());
  });
  page.on('pageerror', (error) => recordHydrationError(error.message));

  const themes = [
    { saved: 'dark', colorScheme: 'light', label: 'ダーク', actual: 'dark' },
    { saved: 'light', colorScheme: 'dark', label: 'ライト', actual: 'light' },
    { saved: 'system', colorScheme: 'dark', label: '端末の設定に従う', actual: 'dark' },
    { saved: 'system', colorScheme: 'light', label: '端末の設定に従う', actual: 'light' },
  ] as const;

  for (const { saved, colorScheme, label, actual } of themes) {
    await page.emulateMedia({ colorScheme });
    await page.evaluate((value) => localStorage.setItem('theme', value), saved);
    await page.goto('/settings');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    await expect(page.getByRole('button', { name: label, exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const toggle = page.getByRole('button', {
      name: actual === 'dark' ? 'ライト表示に切り替える' : 'ダーク表示に切り替える',
    });
    await expect(toggle).toBeEnabled();
  }

  await page.getByRole('button', { name: 'ダーク表示に切り替える' }).click();
  await expect(page.getByRole('button', { name: 'ダーク', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.reload();
  await expect(page.getByRole('button', { name: 'ライト表示に切り替える' })).toBeEnabled();
  expect(hydrationErrors).toEqual([]);
});
