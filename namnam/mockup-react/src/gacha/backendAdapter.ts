import type { GachaBackendAdapter, Inventory, SubmitPullPayload, SubmitPullResponse } from "./types";

/**
 * Adaptador de backend simulado, SOLO para desarrollo/pruebas locales.
 *
 * Simula:
 *  - Latencia de red (delayMs)
 *  - Fallos aleatorios (failureRate) para poder probar el flujo de reintento
 *  - Persistencia en memoria del inventario y el balance (se resetea al
 *    recargar la página)
 *
 * Para integrar contra el backend real, se reemplaza esta implementación
 * por una que llame a los endpoints reales (ver `types.ts` para el
 * contrato exacto de request/response). El resto del módulo (`useGacha`,
 * componentes) no necesita cambiar en absoluto.
 */
export function createLocalMockAdapter(opts?: { delayMs?: number; failureRate?: number; initialBalance?: number }) {
  const delayMs = opts?.delayMs ?? 1200;
  const failureRate = opts?.failureRate ?? 0.25;

  const memoryInventory: Inventory = {};
  let memoryBalance = opts?.initialBalance ?? 2050;

  const adapter: GachaBackendAdapter = {
    loadCollection() {
      return new Promise((resolve) => {
        setTimeout(() => resolve({ inventory: { ...memoryInventory } }), 300);
      });
    },
    submitPull(payload: SubmitPullPayload) {
      return new Promise<SubmitPullResponse>((resolve) => {
        setTimeout(() => {
          if (Math.random() < failureRate) {
            resolve({ success: false, error: "NETWORK_ERROR" });
            return;
          }
          if (memoryBalance < payload.costPaid) {
            resolve({ success: false, error: "INSUFFICIENT_BALANCE" });
            return;
          }
          memoryBalance -= payload.costPaid;
          payload.results.forEach((r) => {
            if (!memoryInventory[r.itemId]) {
              memoryInventory[r.itemId] = { itemId: r.itemId, rank: 0, baseCopiesHeld: 0, firstObtainedAt: Date.now() };
            }
            memoryInventory[r.itemId].baseCopiesHeld += 1;
          });
          resolve({ success: true, newBalance: memoryBalance });
        }, delayMs);
      });
    },
  };

  return {
    adapter,
    /** Solo para el arnés de desarrollo: consultar/forzar el balance simulado. */
    _getBalance: () => memoryBalance,
    _setBalance: (n: number) => { memoryBalance = n; },
    _getInventory: () => memoryInventory,
    _applyMerge: (itemId: string, cost: number, nextRank: number) => {
      const item = memoryInventory[itemId];
      if (!item || item.baseCopiesHeld < cost) return false;
      item.baseCopiesHeld -= cost;
      item.rank = nextRank;
      return true;
    },
  };
}
