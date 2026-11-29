// ===== Cambio 13: S11 Métricas DORA · Autor: Sebastián Bunzli · INICIO =====
// Pruebas del cálculo DORA, sin GitHub. Correr con: node --test infra/scripts/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularDora, comoMarkdown } from './dora.mjs';

const ahora = '2026-11-22T12:00:00Z';
const r = (fin, exito, commit) => ({ fin, exito, commit });

test('sin releases no inventa valores', () => {
    const m = calcularDora([], { ahora });
    assert.equal(m.despliegues, 0);
    assert.equal(m.frecuenciaPorSemana, 0);
    assert.equal(m.leadTimeHoras, null);
    assert.equal(m.tasaFalloPct, null);
    assert.equal(m.tiempoRecuperacionHoras, null);
});

test('calcula las cuatro métricas', () => {
    const m = calcularDora([
        r('2026-11-10T10:00:00Z', true, '2026-11-10T08:00:00Z'), // lead time 2 h
        r('2026-11-15T10:00:00Z', false, '2026-11-15T09:00:00Z'), // falla
        r('2026-11-15T13:00:00Z', true, '2026-11-15T12:00:00Z'), // se recupera en 3 h; lead time 1 h
        r('2026-11-20T10:00:00Z', true, '2026-11-20T06:00:00Z'), // lead time 4 h
    ], { ahora, dias: 14 });
    assert.equal(m.despliegues, 4);
    assert.equal(m.frecuenciaPorSemana, 1.5); // 3 exitosos en 14 días
    assert.equal(m.leadTimeHoras, 2); // mediana de 2, 1 y 4
    assert.equal(m.tasaFalloPct, 25);
    assert.equal(m.tiempoRecuperacionHoras, 3);
});

test('una racha de fallos cuenta una sola recuperación, desde el primero', () => {
    const m = calcularDora([
        r('2026-11-20T10:00:00Z', false, '2026-11-20T09:00:00Z'),
        r('2026-11-20T11:00:00Z', false, '2026-11-20T10:30:00Z'),
        r('2026-11-20T14:00:00Z', true, '2026-11-20T13:00:00Z'),
    ], { ahora });
    assert.equal(m.tiempoRecuperacionHoras, 4);
});

test('deja fuera los releases viejos', () => {
    const m = calcularDora([r('2026-09-01T10:00:00Z', true, '2026-09-01T09:00:00Z')], { ahora, dias: 30 });
    assert.equal(m.despliegues, 0);
});

test('el resumen dice "sin datos" en vez de un número inventado', () => {
    assert.match(comoMarkdown(calcularDora([], { ahora })), /sin datos/);
});
// ===== Cambio 13: FIN =====
