// ===== Cambio 13: S11 Métricas DORA · Autor: Sebastián Bunzli · INICIO =====
// @responsable: Sebastián (Seba) · rol Infraestructura
// Métricas DORA (Plan v4, S11) desde el historial de GitHub Actions. Un despliegue es un release: una ejecución de
// "Pruebas y despliegue" lanzada por un tag vX.Y.Z (desplegar no es lo mismo que liberar). Falla = la ejecución
// terminó en failure (incluye la reversa del canario, que sale con código 1).
//
// Uso (en metricas.yml): GITHUB_TOKEN=... GITHUB_REPOSITORY=org/repo node infra/scripts/dora.mjs [días]
import { appendFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const HORA = 3600 * 1000;
const mediana = (xs) => {
    if (xs.length === 0) return null;
    const o = [...xs].sort((a, b) => a - b);
    const m = Math.floor(o.length / 2);
    return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
};

/**
 * despliegues: [{ fin, exito, commit }] con fechas ISO (fin = término de la ejecución, commit = fecha del commit).
 * Devuelve las cuatro métricas para los últimos `dias` hasta `ahora`.
 */
export function calcularDora(despliegues, { ahora = new Date().toISOString(), dias = 30 } = {}) {
    const desde = Date.parse(ahora) - dias * 24 * HORA;
    const ventana = despliegues
        .filter((d) => Date.parse(d.fin) >= desde && Date.parse(d.fin) <= Date.parse(ahora))
        .sort((a, b) => Date.parse(a.fin) - Date.parse(b.fin));
    const exitosos = ventana.filter((d) => d.exito);
    // Tiempo de recuperación: de cada fallo al siguiente release exitoso
    const recuperaciones = [];
    ventana.forEach((d, i) => {
        if (d.exito || (i > 0 && !ventana[i - 1].exito)) return; // cuenta solo el primer fallo de una racha
        const arreglo = ventana.slice(i + 1).find((x) => x.exito);
        if (arreglo) recuperaciones.push((Date.parse(arreglo.fin) - Date.parse(d.fin)) / HORA);
    });
    return {
        dias,
        despliegues: ventana.length,
        frecuenciaPorSemana: Number(((exitosos.length * 7) / dias).toFixed(2)),
        leadTimeHoras: mediana(exitosos.map((d) => (Date.parse(d.fin) - Date.parse(d.commit)) / HORA)),
        tasaFalloPct: ventana.length ? Number(((100 * (ventana.length - exitosos.length)) / ventana.length).toFixed(1)) : null,
        tiempoRecuperacionHoras: mediana(recuperaciones),
    };
}

export function comoMarkdown(m) {
    const h = (v) => (v === null ? 'sin datos' : `${v.toFixed(1)} h`);
    return [
        `## Métricas DORA (últimos ${m.dias} días)`,
        '',
        '| Métrica | Valor |',
        '| --- | --- |',
        `| Frecuencia de despliegue | ${m.frecuenciaPorSemana} releases por semana |`,
        `| Lead time de cambios (mediana) | ${h(m.leadTimeHoras)} |`,
        `| Tasa de fallo de cambios | ${m.tasaFalloPct === null ? 'sin datos' : `${m.tasaFalloPct} %`} |`,
        `| Tiempo de recuperación (mediana) | ${h(m.tiempoRecuperacionHoras)} |`,
        '',
        `Releases en la ventana: ${m.despliegues}.`,
    ].join('\n');
}

// ---------- Lectura del historial con la API de GitHub (no corre en las pruebas) ----------
async function github(ruta) {
    const r = await fetch(`https://api.github.com${ruta}`, {
        headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json' },
    });
    if (!r.ok) throw new Error(`GitHub ${r.status} en ${ruta}`);
    return r.json();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const repo = process.env.GITHUB_REPOSITORY;
    const dias = Number(process.argv[2] ?? 30);
    const { workflow_runs: corridas } = await github(
        `/repos/${repo}/actions/workflows/deploy.yml/runs?status=completed&per_page=100`,
    );
    const releases = corridas.filter(
        (c) => c.event === 'push' && /^v\d+\.\d+\.\d+$/.test(c.head_branch) && ['success', 'failure'].includes(c.conclusion),
    );
    const despliegues = [];
    for (const c of releases) {
        const commit = await github(`/repos/${repo}/commits/${c.head_sha}`);
        despliegues.push({ fin: c.updated_at, exito: c.conclusion === 'success', commit: commit.commit.committer.date });
    }
    const metricas = calcularDora(despliegues, { dias });
    const texto = comoMarkdown(metricas);
    console.log(texto);
    writeFileSync('metricas-dora.json', JSON.stringify({ generado: new Date().toISOString(), ...metricas }, null, 2));
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${texto}\n`);
}
// ===== Cambio 13: FIN =====
