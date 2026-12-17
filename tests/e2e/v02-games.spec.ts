import { readFileSync, existsSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const status = (page: Page) => page.locator('.board-game__status');

async function openGame(page: Page, id: string) {
  await page.goto(`/#/play/${id}`);
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('grid')).toBeVisible();
}

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

test('four in a row, five in a row and mancala: a move and a computer reply', async ({ page }) => {
  const errors = watchErrors(page);
  await openGame(page, 'four-in-a-row');
  await page.getByRole('gridcell', { name: 'Column 4, row 1, empty' }).click();
  await expect(page.locator('.board--four .is-last')).toHaveCount(1);
  await expect(status(page)).toContainText('Your move (Red)', { timeout: 15_000 });
  await expect(page.getByRole('gridcell', { name: /, red$/ })).toHaveCount(1);
  await expect(page.getByRole('gridcell', { name: /, yellow$/ })).toHaveCount(1);

  await openGame(page, 'five-in-a-row');
  await page.getByRole('gridcell', { name: 'H8, empty' }).click();
  await expect(status(page)).toContainText('Your move (Black)', { timeout: 15_000 });
  await expect(page.getByRole('gridcell', { name: /, white$/ })).toHaveCount(1);

  await openGame(page, 'mancala');
  await page.getByRole('gridcell', { name: /pit 3, 4 seeds, can sow/ }).click(); // last seed lands in the store: extra turn
  await expect(status(page)).toContainText('Your move');
  await expect(status(page)).toContainText('Stores 1 – 0');
  await page.getByRole('gridcell', { name: /pit 1, 4 seeds, can sow/ }).click();
  await expect(status(page)).toContainText('Your move', { timeout: 15_000 }); // after the computer's turn(s)
  expect(errors).toEqual([]);
});

test('number place: hint, notes on the focused cell, and erase', async ({ page }) => {
  const errors = watchErrors(page);
  await openGame(page, 'number-place');
  const empty = page.getByRole('gridcell', { name: /, empty$/ }).first();
  await empty.click();
  await page.getByRole('button', { name: 'Hint' }).click();
  await expect(status(page)).toContainText('filled');
  await expect(page.getByRole('gridcell', { name: /, given$/ }).first()).toBeVisible();
  // Notes mode: N toggles, a digit adds a pencil mark.
  const next = page.getByRole('gridcell', { name: /, empty$/ }).first();
  await next.focus();
  await page.keyboard.press('n');
  await expect(status(page)).toContainText('Notes mode');
  await page.keyboard.press('5');
  await expect(page.getByRole('gridcell', { name: /notes 5$/ })).toHaveCount(1);
  await page.keyboard.press('Backspace');
  await expect(page.getByRole('gridcell', { name: /notes 5$/ })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('slide puzzle: sliding a tile counts a move and survives reload', async ({ page }) => {
  await openGame(page, 'slide-puzzle');
  await page.getByRole('gridcell', { name: /, can slide$/ }).first().click();
  await expect(status(page)).toContainText('1 moves');
  // Wait until the autosave has committed to IndexedDB before reloading.
  await expect.poll(() => page.evaluate(() => new Promise<number>((resolve) => {
    const req = indexedDB.open('retro-arcade');
    req.onsuccess = () => {
      const get = req.result.transaction('saves').objectStore('saves').get('slide-puzzle');
      get.onsuccess = () => resolve(get.result?.data?.state?.moves ?? -1);
      get.onerror = () => resolve(-1);
    };
    req.onerror = () => resolve(-1);
  }))).toBe(1);
  await page.reload();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(status(page)).toContainText('1 moves');
});

test('chess: opening name and hint', async ({ page }) => {
  const errors = watchErrors(page);
  await openGame(page, 'chess');
  await page.getByRole('combobox', { name: 'Opponent' }).selectOption('two-player');
  await page.getByRole('gridcell', { name: 'e2, white pawn' }).click();
  await page.getByRole('gridcell', { name: 'e4, empty, can move here' }).click();
  await expect(page.getByText("Opening: B00 · King's Pawn Game")).toBeVisible();
  await page.getByRole('gridcell', { name: 'c7, black pawn' }).click();
  await page.getByRole('gridcell', { name: 'c5, empty, can move here' }).click();
  await expect(page.getByText('Opening: B20 · Sicilian Defense')).toBeVisible();
  await page.getByRole('button', { name: 'Hint' }).click();
  await expect(status(page)).toContainText(/Hint: \S+/, { timeout: 15_000 });
  await expect(page.locator('.board .is-hint')).toHaveCount(2);
  expect(errors).toEqual([]);
});

const ENGINE = 'public/engines/stockfish/stockfish-19-lite-single.js';
test('chess: Expert (Stockfish) level replies with a legal move under the engine CSP', async ({ page }) => {
  test.skip(!existsSync(ENGINE), 'optional engine not fetched (npm run fetch:engines)');
  const errors = watchErrors(page);
  await openGame(page, 'chess');
  const level = page.getByRole('combobox', { name: 'Level' });
  await expect(level.locator('option', { hasText: 'Expert (Stockfish)' })).toHaveCount(1);
  await level.selectOption('4');
  await page.getByRole('gridcell', { name: 'd2, white pawn' }).click();
  await page.getByRole('gridcell', { name: 'd4, empty, can move here' }).click();
  await expect(page.locator('.move-list li')).toHaveCount(2, { timeout: 20_000 });
  await expect(status(page)).toContainText('Your move (White)');
  // The engine's reply went through our legality check; the CSP must not have blocked the worker or WebAssembly.
  expect(errors.filter((e) => /Content Security Policy|wasm|Worker/i.test(e))).toEqual([]);
  expect(errors).toEqual([]);

  const res = await page.request.get('/engines/stockfish/stockfish-19-lite-single.js');
  expect(res.headers()['content-security-policy']).toContain("'wasm-unsafe-eval'");
  expect(res.headers()['cross-origin-embedder-policy']).toBe('require-corp');
});

test('chess puzzles: daily puzzle solved by playing the line, then hint and show solution on the next', async ({ page }) => {
  const errors = watchErrors(page);
  const { puzzles } = JSON.parse(readFileSync('src/game-modules/chess-puzzles/puzzles.json', 'utf8')) as { puzzles: { id: string; moves: string[] }[] };
  const daily = puzzles[Math.floor(Date.now() / 86_400_000) % puzzles.length]!;
  await openGame(page, 'chess-puzzles');
  await expect(page.getByText(new RegExp(`Daily puzzle · Puzzle ${daily.id}`))).toBeVisible();

  for (let i = 1; i < daily.moves.length; i += 2) {
    const uci = daily.moves[i]!;
    await expect(status(page)).toContainText(i === 1 ? 'find the best move' : 'Your move again', { timeout: 5_000 });
    await page.getByRole('gridcell', { name: new RegExp(`^${uci.slice(0, 2)}, `) }).click();
    await page.getByRole('gridcell', { name: new RegExp(`^${uci.slice(2, 4)}, .*can move here`) }).click();
    if (i + 1 < daily.moves.length) await expect(page.locator('.board .is-last')).toHaveCount(2);
  }
  await expect(status(page)).toContainText('Solved');
  await expect(page.getByText(/Solved so far: 1\./)).toBeVisible();

  await page.getByRole('button', { name: 'Next puzzle' }).click();
  await expect(status(page)).toContainText('find the best move');
  await page.getByRole('button', { name: 'Hint' }).click();
  await expect(page.locator('.board .is-hint')).toHaveCount(1);
  await page.getByRole('button', { name: 'Show solution' }).click();
  await expect(status(page)).toContainText('Solution shown');
  expect(errors).toEqual([]);

  // Results appear on the detail page.
  await page.goto('/#/game/chess-puzzles');
  await expect(page.getByRole('heading', { name: 'Your results' })).toBeVisible();
  await expect(page.locator('.stats')).toContainText('Solved1');

  // Settings lists the results and can clear them after confirmation.
  await page.goto('/#/settings');
  await expect(page.getByRole('row', { name: /Chess Puzzles/ })).toBeVisible();
  page.once('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: 'Clear statistics' }).click();
  await expect(page.getByText('No results recorded yet.', { exact: false })).toBeVisible();
});

test('chess without the optional engine: no Expert level, no engine section, no errors', async ({ page }) => {
  test.skip(existsSync(ENGINE), 'engine is fetched in this checkout; covered by the Expert-level test');
  const errors = watchErrors(page);
  await openGame(page, 'chess');
  await page.waitForTimeout(1000); // engine detection is asynchronous
  await expect(page.getByRole('combobox', { name: 'Level' }).locator('option')).toHaveCount(3);
  await page.goto('/#/game/chess');
  await expect(page.getByRole('heading', { name: 'Your results' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Expert level/ })).toHaveCount(0);
  expect(errors).toEqual([]);
});
