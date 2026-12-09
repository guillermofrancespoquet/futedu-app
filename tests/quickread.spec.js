// Quick read: plain-language sentences on the bioimpedance player card and report (made-up players only).
const { test, expect } = require('@playwright/test');
const { PLAYER_IDS: [alex, ben], openApp, go } = require('./helpers');

const rounds = [{ id: 'rS', label: 'September 2026', closed: true, closed_on: '2026-09-30', created_at: '1' }, { id: 'r1', label: 'In progress', closed: false, created_at: '2' }];
const m = (round, id, extra = {}) => ({ round_id: round, player_id: id, measured_on: '2026-09-02', body_fat_percent: 13, weight_kg: 70, fat_free_mass_kg: 60, total_body_water_percent: 62, visceral_fat: 3, skeletal_muscle_mass_kg: 40, ...extra });
const text = (page, fn) => page.evaluate(fn);

test('first reading: where the player stands, nothing to compare, nothing to watch', async ({ page }) => {
  await openApp(page, { rounds, measurements: [m('r1', alex, { body_fat_percent: 11 })] });
  const lines = await page.evaluate(id => bioQuickRead(readingFor(id), null, null, thresholds).map(l => l.replace(/<[^>]+>/g, '')), alex);
  expect(lines[0]).toContain('Body fat is 11%, within the group target (up to 12.5%)');
  expect(lines[0]).toContain('muscle makes up 57.1% of body weight');
  expect(lines).toHaveLength(2);
  expect(lines[1]).toBe('This is the first reading, so there is nothing to compare with yet. Nothing else stands out.');
});

test('change since the previous round: clear change, no clear change, and the watch list', async ({ page }) => {
  await openApp(page, { rounds, measurements: [m('rS', alex), m('r1', alex, { body_fat_percent: 11.4, fat_free_mass_kg: 61, total_body_water_percent: 57 }), m('rS', ben), m('r1', ben, { body_fat_percent: 13.3, fat_free_mass_kg: 60.2 })] });
  const read = id => page.evaluate(id => { const h = historyFor(id), p = h[h.length - 1]; return bioQuickRead(readingFor(id), p, p.round, thresholds).map(l => l.replace(/<[^>]+>/g, '')); }, id);
  const a = await read(alex);
  expect(a[1]).toBe('Since September 2026: body fat is down 1.6 points and fat-free mass is up 1 kg. A positive direction.');
  expect(a).toHaveLength(3);
  expect(a[2]).toContain('hydration is 57%, below 60%');
  const b = await read(ben);
  expect(b).toHaveLength(2);
  expect(b[1]).toBe('Since September 2026: body fat is about the same and fat-free mass is about the same. Nothing has moved beyond normal measurement variation. Nothing else stands out.');
});

test('shown on the player card and in the report (the one-page fit is covered in reports.spec.js)', async ({ page }) => {
  await openApp(page, { rounds, measurements: [m('rS', alex), m('r1', alex, { body_fat_percent: 11.4, fat_free_mass_kg: 61 })] });
  await go(page, 'summary');
  const card = page.locator(`.player[data-pid="${alex}"] .quick-read`);
  await expect(card).toContainText('Quick read');
  await expect(card).toContainText('Since September 2026');
  const html = await page.evaluate(id => playerReportHtml(id, false), alex);
  expect(html).toContain('<h2>Quick read</h2>');
  expect(html).toContain('Since September 2026');
});
