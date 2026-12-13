'use strict';
const { test, assert, estado } = require('./lib');
const { base } = require('./datos');

const plan = (mods = { agua: true, actividad: true }) => base({ modo: 'registro', modulos: mods, settings: { creado: '2026-10-01', vaso: 250, metaAgua: 2000 } });
const ahora = () => Date.now();

test('Elena: "ya tomé agua" suma vasos al día del aviso, una sola vez por aviso', async ({ abrir }) => {
  const { page, errores } = await abrir({ ls: plan() });
  const n = await page.evaluate(() => window.SA.aplicarElena([{ id: 'abc-123456', tipo: 'agua', valor: 2, ts: Date.now() }]));
  assert.strictEqual(n, 1); assert.strictEqual((await estado(page)).days['2026-10-19'].agua, 500);
  await page.evaluate(() => window.SA.aplicarElena([{ id: 'abc-123456', tipo: 'agua', valor: 2, ts: Date.now() }]));
  assert.strictEqual((await estado(page)).days['2026-10-19'].agua, 500, 'el mismo aviso no se suma dos veces');
  assert.deepStrictEqual(errores, []);
});

test('Elena: "ya caminé 30 minutos" anota actividad; lo raro o fuera de rango se descarta', async ({ abrir }) => {
  const { page } = await abrir({ ls: plan() });
  await page.evaluate(() => window.SA.aplicarElena([
    { id: 'act-0000001', tipo: 'actividad', valor: 30, ts: Date.now(), detalle: 'Caminata' },
    { id: 'act-0000002', tipo: 'actividad', valor: 9999, ts: Date.now() },
    { id: 'agu-0000003', tipo: 'agua', valor: 50, ts: Date.now() },
    { id: 'xx-00000004', tipo: 'borrar', valor: 1, ts: Date.now() },
    { id: 'mal id', tipo: 'agua', valor: 1, ts: Date.now() },
    null, 'texto',
  ]));
  const s = await estado(page);
  assert.deepStrictEqual(s.aero.map(a => [a.min, a.tipo]), [[30, 'Caminata']]);
  assert.ok(!(s.days['2026-10-19'] || {}).agua);
});

test('Elena: si el módulo no está activo no se anota nada', async ({ abrir }) => {
  const { page } = await abrir({ ls: plan({ ejercicio: true }) });
  await page.evaluate(() => window.SA.aplicarElena([{ id: 'abc-123456', tipo: 'agua', valor: 1, ts: Date.now() }]));
  assert.ok(!(await estado(page)).days['2026-10-19']?.agua);
});
