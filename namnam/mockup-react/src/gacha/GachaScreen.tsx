import { useRef } from "react";
import bannerSushi from "./assets/banner-sushi.png";
import { getItemDef } from "./catalog";
import { spawnSparkles } from "./PullDarkOverlay";
import { RARITY_CONFIG } from "./rarityConfig";
import type { GachaEngine } from "./useGacha";

export function GachaScreen({ gacha, currencyBalance }: { gacha: GachaEngine; currencyBalance: number }) {
  const pull = gacha.activePull;
  const boxRef = useRef<HTMLDivElement>(null);
  const revealRef = useRef<HTMLDivElement>(null);

  if (!pull) {
    const canSingle = currencyBalance >= 100;
    const canBulk = currencyBalance >= 500;
    return (
      <div className="bg-[#f4f6f8] pb-36 px-5 pt-5">
        <div className="w-full rounded-[20px] overflow-hidden mb-4 relative h-[300px]">
          <img src={bannerSushi} alt="Sushi banner" className="w-full h-full object-cover" />
          <div
            className="absolute inset-0 flex items-end p-4"
            style={{ background: "linear-gradient(180deg, rgba(26,26,46,0) 40%, rgba(26,26,46,.75) 100%)" }}
          >
            <span className="text-white font-black text-sm" style={{ fontFamily: "Poppins, sans-serif" }}>
              🍣 ¡Nuevos sabores esperan en tu tirada!
            </span>
          </div>
        </div>

        <button
          disabled={!canSingle}
          onClick={() => gacha.startPull("single")}
          className="w-full py-4 rounded-2xl font-black text-sm mb-2.5 disabled:!bg-gray-200 disabled:!text-gray-400 disabled:shadow-none"
          style={canSingle ? { background: "linear-gradient(135deg, #a3e635, #84cc16)", color: "#1a1a2e", boxShadow: "0 4px 16px rgba(132,204,22,0.4)", fontFamily: "Poppins, sans-serif" } : { fontFamily: "Poppins, sans-serif" }}
        >
          🎲 Tirada Simple — 100 🪙
        </button>
        <button
          disabled={!canBulk}
          onClick={() => gacha.startPull("bulk5")}
          className="w-full py-4 rounded-2xl font-black text-sm disabled:!bg-gray-200 disabled:!text-gray-400 disabled:shadow-none"
          style={canBulk ? { background: "linear-gradient(135deg, #fbbf24, #f59e0b)", color: "#1a1a2e", boxShadow: "0 4px 16px rgba(251,191,36,0.4)", fontFamily: "Poppins, sans-serif" } : { fontFamily: "Poppins, sans-serif" }}
        >
          ✨ Tirada x5 (+1 bonus) — 500 🪙 = 6 tiradas
        </button>
      </div>
    );
  }

  // ─── Flujo activo de pull ────────────────────────────────────────────────
  if (pull.status === "awaiting") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] relative z-[45]">
        <div ref={boxRef} className="gacha-gift-box spin w-[150px] h-[150px] rounded-[32px] flex items-center justify-center text-6xl"
          style={{ background: "linear-gradient(135deg, #a3e635, #84cc16, #65a30d)", boxShadow: "0 0 60px rgba(163,230,53,0.5)", border: "4px solid rgba(255,255,255,0.3)" }}>
          🎁
        </div>
        <div className="text-[#9ca3af] text-xs mt-4 font-semibold">Confirmando con el servidor...</div>
      </div>
    );
  }

  if (pull.status === "failed") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] relative z-[45]">
        <div className="gacha-gift-box spin w-[150px] h-[150px] rounded-[32px] flex items-center justify-center text-6xl"
          style={{ background: "linear-gradient(135deg, #a3e635, #84cc16, #65a30d)", boxShadow: "0 0 60px rgba(163,230,53,0.5)", border: "4px solid rgba(255,255,255,0.3)" }}>
          🎁
        </div>
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: "rgba(0,0,0,.55)" }}>
          <div className="bg-white rounded-2xl p-6 w-[80%] text-center">
            <h3 className="font-black text-sm mb-2" style={{ fontFamily: "Poppins, sans-serif", color: "#1a1a2e" }}>No pudimos confirmar tu tirada</h3>
            <p className="text-xs text-[#6b7280] mb-4">{pull.retryCount > 0 ? `Reintento #${pull.retryCount} — ` : ""}Revisa tu conexión.</p>
            <button onClick={gacha.retryActivePull} className="w-full py-2.5 rounded-xl font-black text-xs" style={{ background: "#1a1a2e", color: "#a3e635", fontFamily: "Poppins, sans-serif" }}>
              Reintentar
            </button>
          </div>
        </div>
      </div>
    );
  }

  // status === "confirmed"
  if (pull.revealPhase === "closed") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] relative z-[45]">
        <div
          ref={boxRef}
          onClick={() => {
            if (boxRef.current) spawnSparkles(boxRef.current);
            setTimeout(() => gacha.openBox(), 350);
          }}
          className="gacha-gift-box idle w-[150px] h-[150px] rounded-[32px] flex items-center justify-center text-6xl cursor-pointer relative"
          style={{ background: "linear-gradient(135deg, #a3e635, #84cc16, #65a30d)", boxShadow: "0 0 60px rgba(163,230,53,0.5)", border: "4px solid rgba(255,255,255,0.3)" }}
        >
          🎁
        </div>
        <div className="text-[#9ca3af] text-xs mt-4 font-semibold">👆 Toca la caja para abrirla</div>
      </div>
    );
  }

  if (pull.revealPhase === "transition") {
    return <div className="flex items-center justify-center min-h-[400px] relative z-[45] text-3xl">✨</div>;
  }

  // revealPhase === "open"
  const current = getItemDef(pull.results[pull.revealIndex].itemId)!;
  const cfg = RARITY_CONFIG[current.rarity];
  const total = pull.results.length;
  const isLast = pull.revealIndex === total - 1;

  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] relative z-[45] py-5">
      {total > 1 && <div className="text-[10px] font-bold text-[#9ca3af] mb-1.5">{pull.revealIndex + 1} / {total}</div>}
      <div className="px-3.5 py-1.5 rounded-full text-[11px] font-black tracking-wide mb-2" style={{ background: cfg.color, color: "#1a1a2e", fontFamily: "Poppins, sans-serif" }}>
        {cfg.label.toUpperCase()}
      </div>
      <div
        ref={revealRef}
        onClick={() => {
          if (revealRef.current) spawnSparkles(revealRef.current);
          setTimeout(() => gacha.advanceReveal(), 900);
        }}
        className="w-[150px] h-[150px] rounded-[32px] flex items-center justify-center text-7xl mb-4 cursor-pointer relative"
        style={{ background: `${cfg.color}22`, border: `4px solid ${cfg.color}` }}
      >
        {current.emoji}
      </div>
      <div className="text-xl font-black mb-1" style={{ fontFamily: "Poppins, sans-serif", color: "#1a1a2e" }}>{current.name}</div>
      <div className="text-[11px] text-[#9ca3af]">{isLast ? "👆 Toca para añadir a tu colección" : "👆 Toca para revelar el siguiente"}</div>
    </div>
  );
}
