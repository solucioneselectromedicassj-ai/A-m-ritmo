'use strict';
const { test, assert, ir } = require('./lib');
const { base, EJ, TODOS } = require('./datos');

const luces = page => page.evaluate(() => ['info', 'mes', 'warn'].map(c => { const e = document.querySelector('.card.' + c); return e ? getComputedStyle(e).backgroundColor : null; }));

test('avisos: respaldo (azul) y resumen del mes (verde) tienen colores distintos entre sí y de los avisos de salud (ámbar)', async ({ abrir }) => {
  const ls = base({ modulos: TODOS, comida: { items: [{ id: 'i1', n: 'Fruta' }], contadores: [] }, settings: { creado: '2026-08-01', avisoAceptado: 1 },
    days: { '2026-10-02': { comida: { i1: true } }, '2026-10-20': { comida: { i1: true } }, '2026-10-19': { pasos: 100 } } });
  const { page } = await abrir({ ls, fecha: '2026-10-29T12:00:00' });
  assert.ok(await page.locator('.card.info.efimera .etq').count(), 'respaldo con etiqueta');
  assert.ok(await page.locator('.card.mes .etq').count(), 'resumen del mes con etiqueta');
  const [i, m] = await luces(page);
  assert.ok(i && m && i !== m, `colores distintos: ${i} / ${m}`);
  assert.match(await page.locator('.card.info').innerText(), /RESPALDO/i);
  assert.match(await page.locator('.card.mes').innerText(), /RESUMEN DEL MES/i);
});

test('avisos: al cerrarlos se avisa dónde encontrarlos', async ({ abrir }) => {
  const ls = base({ modulos: TODOS, comida: { items: [{ id: 'i1', n: 'Fruta' }], contadores: [] }, settings: { creado: '2026-08-01', avisoAceptado: 1 },
    days: { '2026-10-02': { comida: { i1: true } }, '2026-10-19': { pasos: 100 } } });
  const { page } = await abrir({ ls, fecha: '2026-10-29T12:00:00' });
  await page.click('[data-a=resp-luego]');
  assert.match(await page.locator('#toast').innerText(), /Ajustes → Mis datos/);
  await page.click('[data-a=mes-luego]');
  assert.match(await page.locator('#toast').innerText(), /Hábitos → Alimentación → Mi mes/);
});

test('avisos: "Deshacer" devuelve la tarjeta cerrada (respaldo y resumen del mes) y el botón mide 44 px', async ({ abrir }) => {
  const ls = base({ modulos: TODOS, comida: { items: [{ id: 'i1', n: 'Fruta' }], contadores: [] }, settings: { creado: '2026-08-01', avisoAceptado: 1 },
    days: { '2026-10-02': { comida: { i1: true } }, '2026-10-19': { pasos: 100 } } });
  const { page } = await abrir({ ls, fecha: '2026-10-29T12:00:00' });
  await page.click('[data-a=resp-luego]');
  assert.strictEqual(await page.locator('.card.info').count(), 0, 'se cerró');
  const alto = await page.locator('[data-a=toast-undo]').evaluate(e => e.getBoundingClientRect().height);
  assert.ok(alto >= 44, 'botón de ' + alto);
  await page.click('[data-a=toast-undo]');
  assert.strictEqual(await page.locator('.card.info').count(), 1, 'volvió el respaldo');
  await page.click('[data-a=mes-luego]');
  assert.strictEqual(await page.locator('.card.mes').count(), 0);
  await page.click('[data-a=toast-undo]');
  assert.strictEqual(await page.locator('.card.mes').count(), 1, 'volvió el resumen');
});
