import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { expect, Given, Then, When, type World } from '../support/world';

const preview = (page: Page) => page.frameLocator('iframe[title="Snippet preview"]');
const code = (page: Page) => page.locator('.cm-content');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
// A wrapping label also contains option and textarea texts, so its own caption is matched as well.
const input = (page: Page, label: string) => page.getByLabel(label, { exact: true })
  .or(page.locator('label').filter({ has: page.getByText(label, { exact: true }) }).locator('input, select, textarea'))
  .first();
const menuItem = (page: Page, name: string) => page.getByRole('menuitem')
  .filter({ has: page.getByText(name, { exact: true }) })
  .or(page.getByRole('menuitem', { name, exact: true }));
const titles = (page: Page) => page.locator('.snippet-rail-item__title');

const open = async (page: Page, world: World, path: string) => {
  await world.start();
  await page.goto(world.url + world.fill(path));
};

const answerNext = (page: Page, world: World, accept: boolean) => page.once('dialog', (dialog) => {
  world.dialogs.push(dialog.message());
  return accept ? dialog.accept() : dialog.dismiss();
});

const isApi = (path: string) => (url: URL) => url.pathname.startsWith(`/api/v1${path}`);

// --- Preparation

Given('the library contains {string}', async ({ world }, names: string) => {
  for (const title of names.split(', ')) await world.create({ title, html: `<p>${title}</p>` });
});

Given('the snippet {string} is open', async ({ page, world }, title: string) => {
  if (!world.ids.has(title)) await world.create({ title, html: '<p>one</p>', category: 'Examples' });
  await open(page, world, `/snippets/{id:${title}}`);
  await expect(page.locator('.snippet-rail-item--active .snippet-rail-item__title')).toHaveText(title);
  await expect(code(page)).toBeVisible();
});

Given('the stored preference {string} is {string}', async ({ page }, name: string, value: string) => {
  await page.addInitScript(([key, text]) => {
    const stored = JSON.parse(localStorage.getItem('codesnippets:workspace-settings') ?? '{}');
    localStorage.setItem('codesnippets:workspace-settings', JSON.stringify({ ...stored, [key as string]: JSON.parse(text as string) }));
  }, [name, value]);
});

Given('this browser stores {string} as {string}', async ({ page, world }, value: string, key: string) => {
  await page.addInitScript(([name, text]) => localStorage.setItem(name as string, text as string), [world.fill(key), value]);
});

Given('this browser denies local storage', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('denied'); } }));
});

Given('the window is {int} by {int}', async ({ page }, width: number, height: number) => page.setViewportSize({ width, height }));

Given('the system asks for reduced motion', async ({ page }) => page.emulateMedia({ reducedMotion: 'reduce' }));

Given('the server rejects {string} requests to {string} with {string}', async ({ page }, method: string, path: string, message: string) => {
  await page.route(isApi(path), (route) => (route.request().method() === method
    ? route.fulfill({ status: 500, json: { error: { code: 'INTERNAL_SERVER_ERROR', message } } })
    : route.fallback()));
});

Given('the server answers {string} with {string}', async ({ page }, path: string, body: string) => {
  await page.route(isApi(path), (route) => route.fulfill({ status: 200, contentType: 'application/json', body }));
});

Given('the server works again', async ({ page }) => page.unrouteAll({ behavior: 'ignoreErrors' }));

Given('the answer to the next {string} request to {string} is held back', async ({ page, world }, method: string, path: string) => {
  const released = new Promise<void>((resolve) => { world.release = resolve; });
  let isHeld = false;
  await page.route(isApi(path), async (route) => {
    if (isHeld || route.request().method() !== method) return route.fallback();
    isHeld = true;
    const response = await route.fetch();
    await released;
    await route.fulfill({ response }).catch(() => {});
  });
});

Given('the script {string} is served as:', async ({ page }, url: string, body: string) => {
  await page.route(url, (route) => route.fulfill({ contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body }));
});

Given('the page module {string} cannot be loaded', async ({ page }, name: string) => {
  await page.route((url) => url.pathname.includes(`/assets/${name}`), (route) => route.abort());
});

When('the held answer arrives', async ({ page, world }) => {
  world.release();
  await page.waitForTimeout(500);
});

When('the snippet {string} gets {string} as {string} elsewhere', async ({ world }, title: string, value: string, name: string) => {
  const parsed = value === 'true' ? true : value === 'false' ? false : value;
  const response = await world.call('PATCH', `/snippets/${world.ids.get(title)}`, JSON.stringify({ [name]: parsed }));
  expect(response.status).toBe(200);
});

// --- Actions

When('I open {string}', async ({ page, world }, path: string) => open(page, world, path));

When('I reload the page', async ({ page }) => {
  await page.reload();
});

When('I return to the window', async ({ page }) => {
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
});

When('I choose {string}', async ({ page }, name: string) => {
  const element = button(page, name);
  await (await element.count() > 0 ? element : page.getByRole('button', { name: new RegExp(name) })).first().click();
});

When('I choose the menu entry {string}', async ({ page }, name: string) => menuItem(page, name).click());

When('I follow the link {string}', async ({ page }, name: string) => page.getByRole('link', { name, exact: true }).click());

When('I select the snippet {string}', async ({ page }, title: string) => titles(page).getByText(title, { exact: true }).click());

When('I enter {string} into {string}', async ({ page }, text: string, label: string) => input(page, label).fill(text));

When('I type {string} into {string}', async ({ page }, text: string, label: string) => input(page, label).pressSequentially(text));

When('I select {string} in {string}', async ({ page }, option: string, label: string) => input(page, label).selectOption({ label: option }));

When('I switch {string} {word}', async ({ page }, label: string, state: string) => {
  await page.getByRole('checkbox', { name: label }).setChecked(state === 'on');
});

When('I press {string}', async ({ page }, keys: string) => page.keyboard.press(keys));

When('I press outside the menu', async ({ page }) => page.mouse.click(1000, 700));

When('I replace the code with {string}', async ({ page }, text: string) => {
  await code(page).click();
  await page.keyboard.press('Control+A');
  await page.keyboard.insertText(text);
});

When('I type {string} into the code', async ({ page }, text: string) => {
  // Without a click: typing goes on where the cursor already is.
  await expect(code(page)).toBeFocused();
  await page.keyboard.type(text);
});

When('I choose {string} in the preview', async ({ page }, name: string) => preview(page).getByRole('button', { name }).click());

const saveTemplate = async (page: Page, name: string) => {
  await button(page, 'Templates').click();
  await menuItem(page, 'Save Current as Template').click();
  await input(page, 'Template Name').fill(name);
  await button(page, 'Save Template').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
};

const secondTab = (page: Page): Page => {
  const tab = page.context().pages()[1];
  if (!tab) throw new Error('No second tab is open');
  return tab;
};

Given('the snippet is open in a second tab', async ({ page }) => {
  const tab = await page.context().newPage();
  await tab.goto(page.url());
  await expect(code(tab)).toBeVisible();
});

When('I save the current code as the template {string}', async ({ page }, name: string) => saveTemplate(page, name));

When('I save the current code as the template {string} in the second tab', async ({ page }, name: string) => saveTemplate(secondTab(page), name));

When('I accept the next question', async ({ page, world }) => answerNext(page, world, true));

When('I reject the next question', async ({ page, world }) => answerNext(page, world, false));

When('I drag the separator across the preview', async ({ page }) => {
  const box = await page.getByRole('separator').boundingBox();
  if (!box) throw new Error('Separator is not visible');
  await page.mouse.move(box.x + 4, box.y + 300);
  await page.mouse.down();
  await page.mouse.move(box.x + 200, box.y + 300, { steps: 5 });
  await page.mouse.move(1400, box.y + 300, { steps: 10 });
  await page.mouse.up();
});

When('I focus the separator', async ({ page }) => page.getByRole('separator').focus());

When('I focus {string}', async ({ page }, name: string) => button(page, name).focus());

When('I choose the backup file with the snippet {string}', async ({ page }, title: string) => {
  await input(page, 'Backup file').or(page.locator('input[type=file]')).first().setInputFiles({
    name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backupOf(title))),
  });
});

When('I paste a backup with the snippet {string}', async ({ page }, title: string) => {
  await input(page, 'Paste backup JSON').fill(JSON.stringify(backupOf(title)));
});

When('I paste a backup that replaces {string} with the title {string}', async ({ page, world }, title: string, replacement: string) => {
  await input(page, 'Paste backup JSON').fill(JSON.stringify(backupOf(replacement, world.ids.get(title))));
});

When('I download the backup with {string}', async ({ page, world }, name: string) => {
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, name).click()]);
  world.variables.set('filename', download.suggestedFilename());
  world.variables.set('download', readFileSync(await download.path(), 'utf8'));
});

When('I may use the clipboard', async ({ context }) => context.grantPermissions(['clipboard-read', 'clipboard-write']));

// --- Observations

Then('the address is {string}', async ({ page, world }, path: string) => {
  await expect.poll(() => new URL(page.url()).pathname).toBe(world.fill(path));
});

Then('the snippet {string} is shown', async ({ page }, title: string) => {
  await expect(page.locator('.snippet-rail-item--active .snippet-rail-item__title')).toHaveText(title);
  await expect(page.locator('.snippet-rail-item--active [aria-current="true"]')).toHaveCount(1);
});

Then('the library lists {string}', async ({ page }, names: string) => {
  const expected = names ? names.split(', ').sort() : [];
  await expect.poll(async () => (await titles(page).allTextContents()).sort()).toEqual(expected);
});

Then('the library lists {int} entries', async ({ page }, count: number) => expect(titles(page)).toHaveCount(count));

Then('I see {string}', async ({ page }, text: string) => expect(page.getByText(text, { exact: true }).first()).toBeVisible());

Then('I do not see {string}', async ({ page }, text: string) => expect(page.getByText(text, { exact: true }).filter({ visible: true })).toHaveCount(0));

Then('I see the heading {string}', async ({ page }, name: string) => expect(page.getByRole('heading', { name, exact: true })).toBeVisible());

Then('I see the region {string}', async ({ page }, name: string) => expect(page.getByRole('region', { name, exact: true })).toBeVisible());

Then('I see the alert {string}', async ({ page }, text: string) => {
  await expect(page.getByRole('alert').filter({ hasText: text })).toBeVisible();
});

Then('no alert is shown', async ({ page }) => expect(page.getByRole('alert')).toHaveCount(0));

Then('the button {string} is {word}', async ({ page }, name: string, state: string) => {
  const element = button(page, name).first();
  if (state === 'pressed' || state === 'released') await expect(element).toHaveAttribute('aria-pressed', String(state === 'pressed'));
  else if (state === 'disabled') await expect(element).toBeDisabled();
  else if (state === 'enabled') await expect(element).toBeEnabled();
  else if (state === 'focused') await expect(element).toBeFocused();
  else if (state === 'visible') await expect(element).toBeVisible();
  else throw new Error(`Unknown state ${state}`);
});

Then('the field {string} contains {string}', async ({ page }, label: string, text: string) => expect(input(page, label)).toHaveValue(text));

Then('the checkbox {string} is {word}', async ({ page }, label: string, state: string) => {
  await expect(page.getByRole('checkbox', { name: label })).toBeChecked({ checked: state === 'on' });
});

Then('the code is {string}', async ({ page }, text: string) => expect(code(page)).toHaveText(text));

Then('the question was {string}', async ({ world }, text: string) => {
  await expect.poll(() => world.dialogs.at(-1)).toBe(text);
});

Then('this browser stores no draft', async ({ page }) => {
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith('codesnippets:draft:')))).toEqual([]);
});

Then('the server received {int} {string} request(s) to {string}', async ({ page, world }, count: number, method: string, path: string) => {
  await page.waitForTimeout(300);
  const received = world.requests.filter((request) => request.method === method && request.path.startsWith(`/api/v1${world.fill(path)}`));
  expect(received).toHaveLength(count);
});

Then('a dialog {string} is open', async ({ page }, name: string) => expect(page.getByRole('dialog', { name, exact: true })).toBeVisible());

Then('no dialog is open', async ({ page }) => expect(page.getByRole('dialog')).toHaveCount(0));

Then('the menu entry {string} is available', async ({ page }, name: string) => expect(menuItem(page, name)).toBeVisible());

Then('the menu entry {string} is not available', async ({ page }, name: string) => {
  await expect(page.getByRole('menu')).toBeVisible();
  await expect(menuItem(page, name)).toHaveCount(0);
});

Then('the menu entry {string} is focused', async ({ page }, name: string) => expect(menuItem(page, name)).toBeFocused());

Then('the menu is closed', async ({ page }) => expect(page.getByRole('menu')).toHaveCount(0));

Then('the menu is inside the window', async ({ page }) => {
  const box = await page.getByRole('menu').boundingBox();
  const size = page.viewportSize();
  if (!box || !size) throw new Error('Menu is not visible');
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(size.width);
  expect(box.y + box.height).toBeLessThanOrEqual(size.height);
});

Then('every script of {string} has an exact version and an integrity hash', async ({ world }, title: string) => {
  await expect.poll(async () => (await world.stored(title)) !== undefined).toBe(true);
  const html = String((await world.stored(title))?.html);
  for (const [tag] of html.matchAll(/<script[^>]*src=[^>]*>/g)) {
    expect(tag).toMatch(/@\d+\.\d+\.\d+\//);
    expect(tag).toMatch(/integrity="sha384-[A-Za-z0-9+/]{64}"/);
  }
});

Then('the preview shows {string}', async ({ page }, text: string) => expect(preview(page).locator('body')).toContainText(text));

Then('the preview does not show {string}', async ({ page }, text: string) => {
  await page.waitForTimeout(1_200);
  await expect(preview(page).locator('body')).not.toContainText(text);
});

Then('the preview is sized {string} by {string}', async ({ page }, width: string, height: string) => {
  const size = await page.locator('.preview-viewport-canvas').evaluate((element: HTMLElement) => ({
    width: element.style.getPropertyValue('--preview-width'), height: element.style.getPropertyValue('--preview-height'),
  }));
  expect(size).toEqual({ width, height });
});

Then(/^the preview is (in|not in) full screen$/, async ({ page }, state: string) => {
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.className ?? '')).toBe(state === 'in' ? 'preview-frame' : '');
});

Then('the console shows {string} as {string}', async ({ page }, text: string, level: string) => {
  await expect(page.locator(`.console-line--${level} .console-line__text`).filter({ hasText: text }).first()).toBeVisible();
});

Then('the console does not show {string}', async ({ page }, text: string) => {
  await page.waitForTimeout(500);
  await expect(page.locator('.console-line__text').filter({ hasText: text })).toHaveCount(0);
});

Then('the console has {int} entries', async ({ page }, count: number) => expect(page.locator('.console-panel__count')).toHaveText(String(count)));

Then('no console entry is longer than {int} characters', async ({ page }, limit: number) => {
  const longest = await page.locator('.console-line__text').evaluateAll((lines) => Math.max(...lines.map((line) => line.textContent?.length ?? 0)));
  // The ellipsis marks the cut.
  expect(longest).toBe(limit + 1);
});

Then('the console output is hidden', async ({ page }) => expect(page.getByRole('log')).toHaveCount(0));

Then('the editor takes {int} percent', async ({ page }, value: number) => {
  await expect(page.getByRole('separator')).toHaveAttribute('aria-valuenow', String(value));
});

Then('the theme is {string} with a {word} background', async ({ page }, theme: string, tone: string) => {
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  const [red = 0] = await page.evaluate(() => (getComputedStyle(document.body).backgroundColor.match(/\d+/g) ?? []).map(Number));
  expect(red > 128 ? 'light' : 'dark').toBe(tone);
});

Then('the editor background is {word}', async ({ page }, tone: string) => {
  await expect(page.locator('.cm-editor')).toBeVisible();
  const isDark = await page.locator('.cm-editor').evaluate((element) => {
    const [red = 0] = (getComputedStyle(element).color.match(/\d+/g) ?? []).map(Number);
    return red > 128;
  });
  expect(isDark ? 'dark' : 'light').toBe(tone);
});

Then('the editor font size is {string}', async ({ page }, size: string) => {
  await expect.poll(() => page.locator('.cm-editor').evaluate((element) => getComputedStyle(element).fontSize)).toBe(size);
});

Then('long lines {word}', async ({ page }, mode: string) => {
  await expect(code(page)).toBeVisible();
  await expect(page.locator('.cm-lineWrapping')).toHaveCount(mode === 'wrap' ? 1 : 0);
});

Then('the download {string} contains {string}', async ({ world }, pattern: string, names: string) => {
  expect(world.variables.get('filename')).toMatch(new RegExp(pattern));
  const backup = JSON.parse(world.variables.get('download') ?? '{}') as { snippets: Array<{ title: string }> };
  expect(backup.snippets.map(({ title }) => title).sort()).toEqual(names.split(', ').sort());
});

Then('the status {string} is {string}', async ({ page }, name: string, value: string) => {
  await expect(page.getByLabel('Workspace snapshot').locator('.settings-page__stat', { hasText: name }).locator('strong')).toHaveText(value);
});

Then('the navigation marks {string}', async ({ page }, name: string) => {
  await expect(page.getByRole('link', { name, exact: true })).toHaveClass(/icon-rail__link--active/);
});

Then('the clipboard contains {string}', async ({ page }, text: string) => {
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain(text);
});

Then('the page needs no horizontal scrolling', async ({ page }) => {
  const { content, window: width } = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, window: window.innerWidth }));
  expect(content).toBeLessThanOrEqual(width);
});

Then('library, editor, preview and console are stacked', async ({ page }) => {
  const tops: number[] = [];
  for (const selector of ['.workspace-library', '.workspace-editor', '.preview-frame', '.console-panel']) {
    const box = await page.locator(selector).boundingBox();
    if (!box) throw new Error(`${selector} is not visible`);
    expect(box.x + box.width).toBeLessThanOrEqual(376);
    tops.push(box.y);
  }
  expect([...tops].sort((left, right) => left - right)).toEqual(tops);
});

Then('no element has a transition', async ({ page }) => {
  const moving = await page.evaluate(() => [...document.querySelectorAll('*')].filter((element) =>
    getComputedStyle(element).transitionDuration.split(',').some((duration) => Number.parseFloat(duration) > 0)
    && getComputedStyle(element).transitionProperty !== 'none').length);
  expect(moving).toBe(0);
});

Then('the page has no accessibility violations', async ({ page }) => {
  await page.waitForLoadState('networkidle');
  const { violations } = await new AxeBuilder({ page: page as never }).exclude('iframe').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(' ')).join(', ')}`)).toEqual([]);
});

Then('every control outside the editor is reachable with Tab and visibly focused', async ({ page }) => {
  await expect(code(page)).toBeVisible();
  const controls = page.locator('button:enabled:visible, a:visible, input:visible, select:visible');
  const expected = await controls.evaluateAll((elements) => elements.map((element, index) => {
    element.setAttribute('data-spec-control', String(index));
    return String(index);
  }));
  const reached = new Set<string>();
  for (let step = 0; step < expected.length * 2 + 20; step += 1) {
    const state = await page.evaluate(() => {
      const element = document.activeElement;
      const style = element ? getComputedStyle(element) : null;
      return {
        id: element?.getAttribute('data-spec-control') ?? '',
        isEditor: Boolean(element?.closest('.cm-editor')),
        isMarked: style !== null && style.outlineStyle !== 'none' && Number.parseFloat(style.outlineWidth) > 0,
      };
    });
    if (state.id) {
      reached.add(state.id);
      expect(state.isMarked, `control ${state.id} has a focus mark`).toBe(true);
    }
    // Inside the editor Tab indents; Escape releases it.
    if (state.isEditor) await page.keyboard.press('Escape');
    await page.keyboard.press('Tab');
  }
  const missing = await Promise.all(expected.filter((id) => !reached.has(id))
    .map((id) => (page.locator(`[data-spec-control="${id}"]`) as Locator).evaluate((element) => element.outerHTML.slice(0, 120))));
  expect(missing).toEqual([]);
});

Given('a service on this machine', async ({ world }) => {
  world.variables.set('service', await world.startService());
});

Then('the service received no request', async ({ page, world }) => {
  await page.waitForTimeout(1_000);
  expect(world.serviceRequests).toEqual([]);
});

Then('the API received no request from the preview', async ({ world }) => {
  expect(world.requests.filter(({ path }) => path.includes('probe'))).toEqual([]);
});

function backupOf(title: string, id = `backup-${title}`) {
  return {
    version: '0.1.0',
    exportedAt: '2026-07-09T10:00:00.000Z',
    snippets: [{
      id, title, description: '', sourceUrl: '', html: '', css: '', javascript: '', tags: [], category: '',
      favorite: false, archived: false, createdAt: '2026-07-09T10:00:00.000Z', updatedAt: '2026-07-09T10:00:00.000Z',
    }],
  };
}
