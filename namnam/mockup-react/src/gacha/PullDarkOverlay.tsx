import { useEffect, useRef, useState } from "react";
import type { PullRequest } from "./types";

export function computePullDark(pull: PullRequest | null): boolean {
  if (!pull) return false;
  if (pull.status === "awaiting" || pull.status === "failed") return true;
  return pull.revealPhase !== "open";
}

/**
 * Rastrea cuándo el pull pasa de "oscuro" a "claro" para disparar el flash
 * exactamente en ese instante (cada apertura de caja Y cada avance entre
 * ítems del bulk pull, no solo la primera vez).
 */
export function usePullDarkOverlay(pull: PullRequest | null) {
  const [flash, setFlash] = useState(false);
  const wasDarkRef = useRef(false);
  const dark = computePullDark(pull);

  useEffect(() => {
    if (wasDarkRef.current && !dark) {
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 550);
      wasDarkRef.current = dark;
      return () => clearTimeout(t);
    }
    wasDarkRef.current = dark;
  }, [dark]);

  return { dark, flash };
}

/** Cubre TODA la pantalla (incluida la barra inferior) mientras dura la espera del pull. */
export function PullDarkOverlay({ dark, flash }: { dark: boolean; flash: boolean }) {
  const classes = ["gacha-dark-overlay"];
  if (dark) classes.push("dark");
  if (flash) classes.push("flash");
  return <div className={classes.join(" ")} />;
}

/** Genera destellos (✨🎉⭐💫) que salen disparados desde el centro del elemento dado. */
export function spawnSparkles(container: HTMLElement) {
  const emojis = ["✨", "🎉", "⭐", "💫"];
  for (let i = 0; i < 8; i++) {
    const s = document.createElement("span");
    s.className = "gacha-sparkle";
    s.textContent = emojis[Math.floor(Math.random() * emojis.length)];
    const angle = Math.random() * Math.PI * 2;
    const dist = 45 + Math.random() * 45;
    s.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
    s.style.setProperty("--dy", `${Math.sin(angle) * dist}px`);
    container.appendChild(s);
    setTimeout(() => s.remove(), 650);
  }
}
