// ===== Cambio 11: S9 Compuerta del canario por sede · Autor: Sebastián Bunzli · INICIO =====
// @responsable: Sebastián (Seba) · rol Infraestructura
// Compuerta del canario por sede (Plan v4, S9). Compara la versión nueva con la estable, sede por sede, con las
// métricas EMF que publica la API de César (B17): espacio KimunKo/API, métricas Peticiones, Errores5xx y Latencia,
// dimensiones [Ambiente, Version, Sede]. Los umbrales salen de infra/umbrales.json (S8).
//
// Uso: node compuerta.mjs --ambiente dev --nueva 6 --estable 5 --desde 2026-11-22T10:00:00Z --hasta 2026-11-22T10:04:00Z
//                         [--umbrales ../umbrales.json]
// Sale con 0 = promover, 1 = revertir, 2 = sin volumen suficiente en ninguna sede (decide solo con las alarmas).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ESPACIO = 'KimunKo/API';

/** Evalúa una sede. nueva y estable: { peticiones, errores, p95 } (p95 en ms, null si no hay datos). */
export function evaluarSede(nueva, estable, canario) {
    if (nueva.peticiones < canario.volumen_minimo_por_sede) {
        return { estado: 'insuficiente', motivo: `${nueva.peticiones} de ${canario.volumen_minimo_por_sede} solicitudes` };
    }
    const errorPct = (100 * nueva.errores) / nueva.peticiones;
    // Sin p95 de la versión estable no hay contra qué comparar la latencia: decide solo el error
    const factorP95 = estable.p95 > 0 && nueva.p95 !== null ? nueva.p95 / estable.p95 : null;
    const { promover, revertir } = canario;
    if (errorPct > revertir.error_pct_min) return { estado: 'revertir', motivo: `error ${errorPct.toFixed(2)} %`, errorPct, factorP95 };
    if (factorP95 !== null && factorP95 > revertir.p95_factor_min) {
        return { estado: 'revertir', motivo: `p95 ${factorP95.toFixed(2)} veces la estable`, errorPct, factorP95 };
    }
    if (errorPct <= promover.error_pct_max && (factorP95 === null || factorP95 <= promover.p95_factor_max)) {
        return { estado: 'promover', motivo: 'dentro de los umbrales', errorPct, factorP95 };
    }
    // Entre "promover" y "revertir": no hay evidencia para promover, así que se queda la estable
    return { estado: 'revertir', motivo: 'no cumple la compuerta de promoción', errorPct, factorP95 };
}

/** Decide sobre todas las sedes: basta una sede mala para revertir. segmentos: [{ sede, nueva, estable }]. */
export function decidir(segmentos, canario) {
    const detalle = segmentos.map((s) => ({ sede: s.sede, ...evaluarSede(s.nueva, s.estable, canario) }));
    if (detalle.some((d) => d.estado === 'revertir')) return { decision: 'revertir', detalle };
    if (detalle.some((d) => d.estado === 'promover')) return { decision: 'promover', detalle };
    return { decision: 'sin-datos', detalle };
}

// ---------- Lectura de métricas con AWS CLI (no corre en las pruebas) ----------
function aws(args) {
    return JSON.parse(execFileSync('aws', [...args, '--output', 'json'], { encoding: 'utf8' }));
}

function sedesDeVersion(ambiente, version) {
    const r = aws(['cloudwatch', 'list-metrics', '--namespace', ESPACIO, '--metric-name', 'Peticiones',
        '--dimensions', `Name=Ambiente,Value=${ambiente}`, `Name=Version,Value=${version}`]);
    const sedes = r.Metrics.flatMap((m) => m.Dimensions.filter((d) => d.Name === 'Sede').map((d) => d.Value));
    return [...new Set(sedes)];
}

function medir({ ambiente, version, sede, desde, hasta, periodo }) {
    const dims = [`Name=Ambiente,Value=${ambiente}`, `Name=Version,Value=${version}`, `Name=Sede,Value=${sede}`];
    const base = ['cloudwatch', 'get-metric-statistics', '--namespace', ESPACIO, '--dimensions', ...dims,
        '--start-time', desde, '--end-time', hasta, '--period', String(periodo)];
    const suma = (nombre) => aws([...base, '--metric-name', nombre, '--statistics', 'Sum'])
        .Datapoints.reduce((t, p) => t + p.Sum, 0);
    const p95s = aws([...base, '--metric-name', 'Latencia', '--extended-statistics', 'p95'])
        .Datapoints.map((p) => p.ExtendedStatistics.p95);
    return { peticiones: suma('Peticiones'), errores: suma('Errores5xx'), p95: p95s.length ? Math.max(...p95s) : null };
}

function argumentos(lista) {
    const a = {};
    for (let i = 0; i < lista.length; i += 2) a[lista[i].replace(/^--/, '')] = lista[i + 1];
    for (const k of ['ambiente', 'nueva', 'estable', 'desde', 'hasta']) if (!a[k]) throw new Error(`falta --${k}`);
    return a;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const a = argumentos(process.argv.slice(2));
    const ruta = a.umbrales ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'umbrales.json');
    const { canario } = JSON.parse(readFileSync(ruta, 'utf8'));
    // Un solo punto por métrica: el período cubre toda la ventana del canario (múltiplo de 60 s)
    const periodo = Math.max(60, Math.ceil((Date.parse(a.hasta) - Date.parse(a.desde)) / 60000) * 60);
    const segmentos = sedesDeVersion(a.ambiente, a.nueva).map((sede) => ({
        sede,
        nueva: medir({ ...a, version: a.nueva, sede, periodo }),
        estable: medir({ ...a, version: a.estable, sede, periodo }),
    }));
    const { decision, detalle } = decidir(segmentos, canario);
    for (const d of detalle) console.log(`  sede ${d.sede}: ${d.estado} (${d.motivo})`);
    if (detalle.length === 0) console.log('  sin métricas de la versión nueva en ninguna sede');
    console.log(`Compuerta por sede: ${decision}`);
    process.exit({ promover: 0, revertir: 1, 'sin-datos': 2 }[decision]);
}
// ===== Cambio 11: FIN =====
