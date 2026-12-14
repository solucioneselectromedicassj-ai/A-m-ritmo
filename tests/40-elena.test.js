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

const EJS = [{ id: 'e1', n: 'Giros', tipo: 'reps', meta: 10 }, { id: 'e2', n: 'Puente', tipo: 'series', series: 3, reps: 8 }, { id: 'e3', n: 'Plancha', tipo: 'reps', meta: 5 }];
const conRutinas = () => base({ modo: 'registro', modulos: { ejercicio: true }, settings: { creado: '2026-10-01' }, ejercicios: EJS,
  sesiones: [{ id: 's1', n: 'General', dias: [0, 1, 2, 3, 4, 5, 6], hora: '08:00', ej: ['e1', 'e2'] }, { id: 's2', n: 'Espalda y core', dias: [1, 3, 5], hora: '19:00', ej: ['e3'], opcional: true }] });

test('Elena: "ya hice la rutina de hoy" marca la que se hace todos los días cuando hay otra opcional', async ({ abrir }) => {
  const { page } = await abrir({ ls: conRutinas() });
  await page.evaluate(() => window.SA.aplicarElena([{ id: 'rut-0000001', tipo: 'rutina', valor: 1, ts: Date.now() }]));
  const d = (await estado(page)).days['2026-10-19'];
  assert.deepStrictEqual([d.ej.e1, d.ej.e2, d.ej.e3], [10, 3, undefined], 'General completa; Espalda queda sin marcar');
});

test('Elena: con nombre marca esa rutina; sin rutina ese día no inventa nada', async ({ abrir }) => {
  const { page } = await abrir({ ls: conRutinas() });
  await page.evaluate(() => window.SA.aplicarElena([{ id: 'rut-0000002', tipo: 'rutina', valor: 1, ts: Date.now(), detalle: 'espalda' }]));
  const d = (await estado(page)).days['2026-10-19']; assert.strictEqual(d.ej.e3, 5); assert.ok(!d.ej.e1);
  const o = await abrir({ ls: base({ modo: 'registro', modulos: { ejercicio: true }, ejercicios: EJS, sesiones: [] }) });
  await o.page.evaluate(() => window.SA.aplicarElena([{ id: 'rut-0000003', tipo: 'rutina', valor: 1, ts: Date.now() }]));
  assert.ok(!((await estado(o.page)).days['2026-10-19'] || {}).ej);
});

test('Elena: la rutina diaria se decide por el tipo (no por los días); "la opcional" marca la otra', async ({ abrir }) => {
  const ls = conRutinas(), o = JSON.parse(ls.miplanV1); o.sesiones[0].dias = [1, 2, 3, 4, 5, 6]; ls.miplanV1 = JSON.stringify(o); // diaria aunque no sea los 7 días
  const { page } = await abrir({ ls });
  await page.evaluate(() => window.SA.aplicarElena([{ id: 'rut-0000010', tipo: 'rutina', valor: 1, ts: Date.now() }]));
  let d = (await estado(page)).days['2026-10-19']; assert.deepStrictEqual([d.ej.e1, d.ej.e2, d.ej.e3], [10, 3, undefined]);
  await page.evaluate(() => window.SA.aplicarElena([{ id: 'rut-0000011', tipo: 'rutina', valor: 1, ts: Date.now(), detalle: 'opcional' }]));
  d = (await estado(page)).days['2026-10-19']; assert.strictEqual(d.ej.e3, 5);
});

test('Rutina opcional: el tipo queda guardado en la rutina', async ({ abrir }) => {
  const { page } = await abrir({ ls: conRutinas() });
  const r = await page.evaluate(() => { const S = window.SA.state(); return { opc: S.sesiones[1].opcional, ses: S.sesiones.length }; });
  assert.deepStrictEqual(r, { opc: true, ses: 2 });
});

test('Elena: "no hice la rutina" la deja como saltada hoy; "repartila" suma recuperación y cierra el pendiente', async ({ abrir }) => {
  const { page } = await abrir({ ls: conRutinas() });
  await page.evaluate(() => window.SA.aplicarElena([{ id: 'rut-0000020', tipo: 'rutina', valor: 0, ts: Date.now() }]));
  let S = await estado(page); assert.strictEqual(S.days['2026-10-19'].omit.s1, true); assert.ok(!S.days['2026-10-19'].ej, 'no marca ejercicios');
  await page.evaluate(() => window.SA.aplicarElena([{ id: 'rut-0000021', tipo: 'rutina', valor: 2, ts: Date.now() }]));
  S = await estado(page);
  assert.deepStrictEqual([S.recup.e1, S.recup.e2], [1, 1]);
  assert.ok(S.cerrados['2026-10-19|e1'] && S.cerrados['2026-10-19|e2'] && !S.cerrados['2026-10-19|e3'], 'solo los de la rutina diaria');
});
