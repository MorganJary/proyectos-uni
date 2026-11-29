import { useCallback, useState } from "react";
import { getItemDef } from "./catalog";
import { generatePullId, rollPull } from "./engine";
import { costFor, MERGE_COST, pullCountFor } from "./rarityConfig";
import type {
  CollectionLoadStatus, GachaBackendAdapter, Inventory, PullRequest, PullResult, PullType,
} from "./types";

export interface UseGachaArgs {
  /** Fuente de verdad del balance — vive en la app, el motor solo la lee. */
  currencyBalance: number;
  backendAdapter: GachaBackendAdapter;
  /** Se dispara SOLO tras confirmación real del backend (nunca de forma optimista). */
  onBalanceChange: (newBalance: number) => void;
}

export function useGacha({ currencyBalance, backendAdapter, onBalanceChange }: UseGachaArgs) {
  const [collectionLoadStatus, setCollectionLoadStatus] = useState<CollectionLoadStatus>("not_loaded");
  const [inventory, setInventory] = useState<Inventory>({});
  const [petSelection, setPetSelection] = useState<string | null>(null);
  const [activePull, setActivePull] = useState<PullRequest | null>(null);

  const loadCollectionIfNeeded = useCallback(() => {
    setCollectionLoadStatus((prev) => {
      if (prev !== "not_loaded") return prev;
      backendAdapter
        .loadCollection()
        .then(({ inventory: loaded }) => {
          setInventory(loaded);
          setCollectionLoadStatus("loaded");
        })
        .catch(() => setCollectionLoadStatus("error"));
      return "loading";
    });
  }, [backendAdapter]);

  const attemptConfirm = useCallback(
    (pull: PullRequest) => {
      backendAdapter
        .submitPull({ pullId: pull.pullId, type: pull.type, costPaid: pull.costPaid, results: pull.results })
        .then((res) => {
          setActivePull((prev) => {
            if (!prev || prev.pullId !== pull.pullId) return prev; // llegó tarde / ya no aplica
            if (res.success) {
              if (typeof res.newBalance === "number") onBalanceChange(res.newBalance);
              setInventory((inv) => {
                const next = { ...inv };
                pull.results.forEach((r: PullResult) => {
                  const existing = next[r.itemId];
                  next[r.itemId] = existing
                    ? { ...existing, baseCopiesHeld: existing.baseCopiesHeld + 1 }
                    : { itemId: r.itemId, rank: 0, baseCopiesHeld: 1, firstObtainedAt: Date.now() };
                });
                return next;
              });
              return { ...prev, status: "confirmed" };
            }
            return { ...prev, status: "failed" };
          });
        });
    },
    [backendAdapter, onBalanceChange]
  );

  const startPull = useCallback(
    (type: PullType) => {
      setActivePull((prev) => {
        if (prev) return prev; // bloqueado mientras haya uno activo sin resolver
        const cost = costFor(type);
        if (currencyBalance < cost) return prev; // la UI ya debería deshabilitar el botón
        const count = pullCountFor(type);
        const results: PullResult[] = Array.from({ length: count }, () => ({ itemId: rollPull().id }));
        const pull: PullRequest = {
          pullId: generatePullId(),
          type,
          costPaid: cost,
          status: "awaiting",
          results,
          retryCount: 0,
          revealIndex: 0,
          revealPhase: "closed",
        };
        attemptConfirm(pull);
        return pull;
      });
    },
    [currencyBalance, attemptConfirm]
  );

  const retryActivePull = useCallback(() => {
    setActivePull((prev) => {
      if (!prev || prev.status !== "failed") return prev;
      const next: PullRequest = { ...prev, status: "awaiting", retryCount: prev.retryCount + 1 };
      attemptConfirm(next);
      return next;
    });
  }, [attemptConfirm]);

  /** Primer tap sobre la caja cerrada: la abre y muestra el primer resultado. */
  const openBox = useCallback(() => {
    setActivePull((prev) => (prev && prev.revealPhase === "closed" ? { ...prev, revealPhase: "open" } : prev));
  }, []);

  /** Tap sobre un ítem ya revelado: avanza al siguiente (con pausa oscura intermedia) o cierra si era el último. */
  const advanceReveal = useCallback(() => {
    let willClose = false;
    setActivePull((prev) => {
      if (!prev) return prev;
      const isLast = prev.revealIndex === prev.results.length - 1;
      if (isLast) {
        willClose = true;
        return prev;
      }
      return { ...prev, revealPhase: "transition" };
    });
    if (willClose) {
      setActivePull(null);
      return;
    }
    setTimeout(() => {
      setActivePull((prev) => {
        if (!prev || prev.revealPhase !== "transition") return prev;
        return { ...prev, revealIndex: prev.revealIndex + 1, revealPhase: "open" };
      });
    }, 500);
  }, []);

  /**
   * Merge: hoy es una operación puramente local/optimista (no pasa por el
   * backend). Si más adelante se decide sincronizarla igual que los pulls,
   * este es el único lugar que necesita cambiar.
   */
  const mergeItem = useCallback((itemId: string) => {
    setInventory((inv) => {
      const item = inv[itemId];
      const def = getItemDef(itemId);
      if (!item || !def) return inv;
      const nextRank = item.rank + 1;
      const cost = MERGE_COST[def.rarity][nextRank];
      if (!cost || item.baseCopiesHeld < cost) return inv;
      return { ...inv, [itemId]: { ...item, rank: nextRank, baseCopiesHeld: item.baseCopiesHeld - cost } };
    });
  }, []);

  const selectPet = useCallback((itemId: string | null) => setPetSelection(itemId), []);

  const isPullLocked = activePull !== null && activePull.status !== "confirmed";

  return {
    collectionLoadStatus,
    inventory,
    petSelection,
    activePull,
    isPullLocked,
    loadCollectionIfNeeded,
    startPull,
    retryActivePull,
    openBox,
    advanceReveal,
    mergeItem,
    selectPet,
  };
}

export type GachaEngine = ReturnType<typeof useGacha>;
