// ─── Tipos del módulo de Gacha ─────────────────────────────────────────────
// Esta es la única "superficie" de tipos que, en teoría, la app principal
// necesitaría conocer si alguna vez quisiera tipar el resultado de
// `useGacha()`. Todo lo demás (rareza interna, tablas de peso, costos de
// merge) vive encapsulado dentro del motor.

export type Rarity = "common" | "rare" | "epic" | "legendary";

export interface CollectionItemDef {
  id: string;
  name: string;
  emoji: string;
  rarity: Rarity;
  /** Solo presente en ítems compuestos (Épico/Legendario) obtenibles vía receta. */
  recipe?: { itemId: string; quantity: number }[];
}

export interface OwnedItem {
  itemId: string;
  rank: number; // 0-5
  baseCopiesHeld: number;
  firstObtainedAt: number;
}

export type Inventory = Record<string, OwnedItem>;

export interface PullResult {
  itemId: string;
}

export type PullType = "single" | "bulk5";
export type PullStatus = "awaiting" | "confirmed" | "failed";
export type RevealPhase = "closed" | "open" | "transition";

export interface PullRequest {
  pullId: string;
  type: PullType;
  costPaid: number;
  status: PullStatus;
  results: PullResult[];
  retryCount: number;
  revealIndex: number;
  revealPhase: RevealPhase;
}

export type CollectionLoadStatus = "not_loaded" | "loading" | "loaded" | "error";

// ─── Contrato hacia el backend (punto único de integración real) ──────────
// Esta es la pieza que el equipo de backend implementa de verdad;
// `createLocalMockAdapter()` (ver backendAdapter.ts) es un reemplazo de
// prueba para desarrollar y testear sin servidor.
export interface SubmitPullPayload {
  pullId: string;
  type: PullType;
  costPaid: number;
  results: PullResult[];
}

export interface SubmitPullResponse {
  success: boolean;
  newBalance?: number;
  error?: string;
  alreadyProcessed?: boolean;
}

export interface GachaBackendAdapter {
  loadCollection(): Promise<{ inventory: Inventory }>;
  submitPull(payload: SubmitPullPayload): Promise<SubmitPullResponse>;
}
