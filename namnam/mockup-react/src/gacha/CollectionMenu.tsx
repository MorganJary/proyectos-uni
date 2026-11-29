import { useEffect, useState } from "react";
import { CATALOG, getItemDef } from "./catalog";
import { MERGE_COST, RARITY_CONFIG } from "./rarityConfig";
import { MergeAnimation } from "./MergeAnimation";
import type { GachaEngine } from "./useGacha";

function MergePopup({ itemId, gacha, onClose }: { itemId: string; gacha: GachaEngine; onClose: () => void }) {
  const def = getItemDef(itemId)!;
  const owned = gacha.inventory[itemId];
  const nextRank = owned.rank + 1;
  const cost = nextRank <= 5 ? MERGE_COST[def.rarity][nextRank] : null;
  const [showAnim, setShowAnim] = useState(false);

  if (showAnim) {
    return <MergeAnimation itemId={itemId} gacha={gacha} onClose={onClose} />;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: "rgba(0,0,0,.55)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white rounded-2xl p-6 w-[80%] text-center">
        <h3 className="font-black text-sm mb-2" style={{ fontFamily: "Poppins, sans-serif", color: "#1a1a2e" }}>
          {def.emoji} {def.name} — Rango +{owned.rank}
        </h3>
        <p className="text-xs text-[#6b7280] mb-4">
          Copias base disponibles: {owned.baseCopiesHeld}
          <br />
          {cost ? `Costo para +${nextRank}: ${cost} copias base` : "Rango máximo alcanzado"}
        </p>
        {cost && (
          <button
            disabled={owned.baseCopiesHeld < cost}
            onClick={() => setShowAnim(true)}
            className="w-full py-2.5 rounded-xl font-black text-xs disabled:opacity-30"
            style={{ background: "#1a1a2e", color: "#a3e635", fontFamily: "Poppins, sans-serif" }}
          >
            Mergear
          </button>
        )}
      </div>
    </div>
  );
}

export function CollectionMenu({ gacha, onGoToPulls }: { gacha: GachaEngine; onGoToPulls: () => void }) {
  const [selectedItem, setSelectedItem] = useState<string | null>(null);

  useEffect(() => {
    gacha.loadCollectionIfNeeded();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const unlockedCount = Object.keys(gacha.inventory).length;

  return (
    <div className="bg-[#f4f6f8] pb-36">
      <div className="px-6 pt-4 pb-5" style={{ background: "linear-gradient(160deg, #1a1a2e, #2d2d44)" }}>
        <h1 className="text-xl font-black text-white mb-1" style={{ fontFamily: "Poppins, sans-serif" }}>🎰 Colección ÑamÑam</h1>
        <p className="text-xs text-white/60 mb-4">{unlockedCount}/{CATALOG.length} desbloqueados</p>
        <button
          onClick={onGoToPulls}
          className="w-full py-3 rounded-xl font-black text-sm flex items-center justify-center gap-2"
          style={{ background: "linear-gradient(135deg, #a3e635, #84cc16)", color: "#1a1a2e", fontFamily: "Poppins, sans-serif" }}
        >
          🎲 Ir a Tirar
        </button>
      </div>

      {gacha.collectionLoadStatus === "loading" && (
        <div className="text-center text-xs text-[#9ca3af] py-8">Cargando tu colección...</div>
      )}

      {gacha.collectionLoadStatus === "loaded" && (
        <div className="px-5 pt-4">
          <div className="grid grid-cols-3 gap-3">
            {CATALOG.map((item) => {
              const owned = gacha.inventory[item.id];
              const cfg = RARITY_CONFIG[item.rarity];
              return (
                <div
                  key={item.id}
                  onClick={() => owned && setSelectedItem(item.id)}
                  className="bg-white rounded-2xl overflow-hidden shadow-sm flex flex-col items-center py-4 px-2 gap-1 relative"
                  style={{ opacity: owned ? 1 : 0.85, cursor: owned ? "pointer" : "default" }}
                >
                  {owned && owned.rank > 0 && (
                    <div className="absolute top-1 right-1 rounded-lg px-1.5 py-0.5 text-[8px] font-black" style={{ background: "#1a1a2e", color: "#a3e635" }}>
                      +{owned.rank}
                    </div>
                  )}
                  {!owned && (
                    <div className="absolute inset-0 rounded-2xl bg-white/60 flex items-center justify-center z-10" style={{ backdropFilter: "blur(1px)" }}>
                      <span className="text-2xl">🔒</span>
                    </div>
                  )}
                  <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl" style={{ background: owned ? `${cfg.color}20` : "#f4f6f8", filter: owned ? "none" : "grayscale(1)" }}>
                    {owned ? item.emoji : "❓"}
                  </div>
                  <span className="text-[9px] font-black text-center text-[#1a1a2e] leading-tight" style={{ fontFamily: "Poppins, sans-serif" }}>
                    {owned ? item.name : "???"}
                  </span>
                  <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${cfg.color}20`, color: cfg.color, fontFamily: "Poppins, sans-serif" }}>
                    {cfg.label}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex flex-col items-center py-6 rounded-2xl" style={{ border: "2px dashed #e5e7eb" }}>
            <span className="text-3xl mb-2">❓</span>
            <p className="text-xs text-[#9ca3af] font-medium text-center" style={{ fontFamily: "Poppins, sans-serif" }}>
              Toca un ítem desbloqueado para ver opciones de merge.
            </p>
          </div>
        </div>
      )}

      {selectedItem && <MergePopup itemId={selectedItem} gacha={gacha} onClose={() => setSelectedItem(null)} />}
    </div>
  );
}
