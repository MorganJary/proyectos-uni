import { useEffect, useRef, useState } from "react";
import { getItemDef } from "./catalog";
import { MERGE_COST } from "./rarityConfig";
import type { GachaEngine } from "./useGacha";

export function MergeAnimation({ itemId, gacha, onClose }: { itemId: string; gacha: GachaEngine; onClose: () => void }) {
  const def = getItemDef(itemId)!;
  const owned = gacha.inventory[itemId];
  const nextRank = owned.rank + 1;
  const cost = MERGE_COST[def.rarity][nextRank];

  const [phase, setPhase] = useState<"circle" | "converging" | "flash" | "done">("circle");
  const stageRef = useRef<HTMLDivElement>(null);
  const appliedRef = useRef(false);

  useEffect(() => {
    const t1 = setTimeout(() => setPhase("converging"), 1000);
    const t2 = setTimeout(() => setPhase("flash"), 1650);
    const t3 = setTimeout(() => {
      if (!appliedRef.current) {
        appliedRef.current = true;
        gacha.mergeItem(itemId);
      }
      setPhase("done");
    }, 2000);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId]);

  const copies = Array.from({ length: cost }, (_, i) => (i / cost) * Math.PI * 2);

  return (
    <div className="gacha-merge-overlay" onClick={phase === "done" ? onClose : undefined} style={{ cursor: phase === "done" ? "pointer" : "default" }}>
      <div className="gacha-merge-stage" ref={stageRef}>
        <div
          className="gacha-merge-center"
          style={phase === "done" ? { filter: "drop-shadow(0 0 26px gold) drop-shadow(0 0 10px gold)" } : undefined}
        >
          {def.emoji}
        </div>
        <div className={`gacha-merge-flash${phase === "flash" ? " go" : ""}`} />
        {phase !== "done" && copies.map((angle, i) => {
          const expanded = phase === "circle";
          const radius = 95;
          const x = expanded ? Math.cos(angle) * radius : 0;
          const y = expanded ? Math.sin(angle) * radius : 0;
          return (
            <div
              key={i}
              className="gacha-merge-copy"
              style={{
                transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(${expanded ? 1 : 0.4})`,
                opacity: phase === "converging" || phase === "flash" ? 0 : 0.95,
              }}
            >
              {def.emoji}
            </div>
          );
        })}
        {phase === "done" && (
          <div className="gacha-merge-rank-label">✨ ¡{def.name} ahora es +{nextRank}! ✨</div>
        )}
      </div>
      <div className="gacha-merge-caption">
        {phase === "circle" && `Reuniendo ${cost} copias de ${def.name}...`}
        {phase === "converging" && "Fusionando..."}
        {phase === "flash" && "Fusionando..."}
        {phase === "done" && "👆 Toca para continuar"}
      </div>
    </div>
  );
}
