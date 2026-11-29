import { useState } from "react";
import { getItemDef } from "./catalog";
import type { GachaEngine } from "./useGacha";

export function PetWidget({ gacha }: { gacha: GachaEngine }) {
  const [tapped, setTapped] = useState(false);
  const petDef = gacha.petSelection ? getItemDef(gacha.petSelection) : null;
  const owned = gacha.petSelection ? gacha.inventory[gacha.petSelection] : null;
  const rank = owned?.rank ?? 0;

  const ownedIds = Object.keys(gacha.inventory);

  return (
    <div className="rounded-3xl p-5" style={{ background: "linear-gradient(160deg, #1a1a2e, #2d2d44)" }}>
      <div className="flex flex-col items-center mb-3">
        <div
          onClick={() => {
            setTapped(true);
            setTimeout(() => setTapped(false), 150);
          }}
          className="text-6xl cursor-pointer transition-transform"
          style={{
            transform: tapped ? "scale(1.25) rotate(-8deg)" : "scale(1)",
            filter: rank > 0 ? `drop-shadow(0 0 ${rank * 4}px gold) saturate(${1 + rank * 0.15})` : "none",
          }}
        >
          {petDef ? petDef.emoji : "🥚"}
        </div>
        <div className="text-white text-xs font-bold mt-2" style={{ fontFamily: "Poppins, sans-serif" }}>
          {petDef ? `${petDef.name}${rank > 0 ? ` +${rank}` : ""} — toca para reaccionar` : "Sin mascota — elige una de tu colección"}
        </div>
      </div>

      {ownedIds.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {ownedIds.map((id) => {
            const def = getItemDef(id)!;
            const isActive = gacha.petSelection === id;
            return (
              <button
                key={id}
                onClick={() => gacha.selectPet(id)}
                className="w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0"
                style={{ background: isActive ? "rgba(163,230,53,0.3)" : "rgba(255,255,255,0.08)", border: isActive ? "2px solid #a3e635" : "2px solid transparent" }}
              >
                {def.emoji}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
