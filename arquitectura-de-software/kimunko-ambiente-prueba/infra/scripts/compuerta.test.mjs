// ===== Cambio 11: S9 Compuerta del canario por sede · Autor: Sebastián Bunzli · INICIO =====
// Pruebas de la regla de la compuerta, sin AWS. Correr con: node --test infra/scripts/compuerta.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decidir, evaluarSede } from './compuerta.mjs';

const { canario } = JSON.parse(readFileSync(new URL('../umbrales.json', import.meta.url), 'utf8'));
const sana = { peticiones: 200, errores: 0, p95: 300 };

test('promueve con volumen suficiente, sin errores y la misma latencia', () => {
    assert.equal(evaluarSede(sana, sana, canario).estado, 'promover');
});

test('no decide una sede con menos de 150 solicitudes', () => {
    assert.equal(evaluarSede({ ...sana, peticiones: 149 }, sana, canario).estado, 'insuficiente');
});

test('revierte si el error supera 5 %', () => {
    assert.equal(evaluarSede({ peticiones: 200, errores: 11, p95: 300 }, sana, canario).estado, 'revertir');
});

test('revierte si el p95 supera 2,5 veces el de la estable', () => {
    assert.equal(evaluarSede({ peticiones: 200, errores: 0, p95: 760 }, sana, canario).estado, 'revertir');
});

test('entre los dos umbrales no promueve: se queda la estable', () => {
    // 3 % de error: sobre el 2 % de promoción y bajo el 5 % de reversa
    assert.equal(evaluarSede({ peticiones: 200, errores: 6, p95: 300 }, sana, canario).estado, 'revertir');
});

test('sin p95 de la estable decide solo con el error', () => {
    assert.equal(evaluarSede(sana, { peticiones: 0, errores: 0, p95: null }, canario).estado, 'promover');
});

test('una sede mala revierte aunque las otras estén sanas', () => {
    const r = decidir([
        { sede: 'hualpen', nueva: sana, estable: sana },
        { sede: 'coyhaique', nueva: { peticiones: 200, errores: 20, p95: 300 }, estable: sana },
    ], canario);
    assert.equal(r.decision, 'revertir');
});

test('promueve con una sede sana y otra sin volumen', () => {
    const r = decidir([
        { sede: 'hualpen', nueva: sana, estable: sana },
        { sede: 'coyhaique', nueva: { peticiones: 10, errores: 0, p95: 300 }, estable: sana },
    ], canario);
    assert.equal(r.decision, 'promover');
});

test('sin volumen en ninguna sede no decide', () => {
    assert.equal(decidir([{ sede: 'hualpen', nueva: { ...sana, peticiones: 5 }, estable: sana }], canario).decision, 'sin-datos');
    assert.equal(decidir([], canario).decision, 'sin-datos');
});
// ===== Cambio 11: FIN =====
