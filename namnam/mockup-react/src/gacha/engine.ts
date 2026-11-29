import { CATALOG } from "./catalog";
import { RARITY_CONFIG } from "./rarityConfig";
import type { CollectionItemDef, Rarity } from "./types";

/**
 * Decide el resultado de UNA tirada. Hoy corre en el cliente (decisión de
 * diseño explícita: más simple para el plazo actual). Está deliberadamente
 * aislada de cualquier llamada de red o de UI para que, si en el futuro el
 * sorteo se mueve al servidor, sea la única función que se reemplaza.
 */
export function rollPull(): CollectionItemDef {
  const roll = Math.random() * 100;
  let acc = 0;
  let chosenRarity: Rarity = "common";
  for (const rarity of Object.keys(RARITY_CONFIG) as Rarity[]) {
    acc += RARITY_CONFIG[rarity].pullWeight;
    if (roll <= acc) {
      chosenRarity = rarity;
      break;
    }
  }
  const pool = CATALOG.filter((item) => item.rarity === chosenRarity);
  return pool[Math.floor(Math.random() * pool.length)];
}

export function generatePullId(): string {
  return "pull_" + Math.random().toString(36).slice(2, 11) + Date.now().toString(36);
}
