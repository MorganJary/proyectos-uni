import { useState } from "react";
import { CollectionMenu, createLocalMockAdapter, GachaScreen, PetWidget, PullDarkOverlay, useGacha, usePullDarkOverlay } from "./gacha";

type Screen =
  | "welcome"
  | "onboarding"
  | "home"
  | "camera"
  | "recognition"
  | "history"
  | "progress"
  | "collection"
  | "gacha";

type Tab = "home" | "history" | "camera" | "progress" | "collection";

// ─── Icons ────────────────────────────────────────────────────────────────────

function IconHome({ active }: { active?: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <path d="M3 9.5L12 3L21 9.5V20C21 20.55 20.55 21 20 21H15V16H9V21H4C3.45 21 3 20.55 3 20V9.5Z" fill={active ? "#a3e635" : "#9ca3af"} />
    </svg>
  );
}
function IconHistory({ active }: { active?: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <rect x="3" y="4" width="18" height="18" rx="3" fill={active ? "#a3e635" : "#e5e7eb"} />
      <rect x="7" y="9" width="10" height="1.5" rx="0.75" fill={active ? "#1a1a2e" : "#6b7280"} />
      <rect x="7" y="13" width="7" height="1.5" rx="0.75" fill={active ? "#1a1a2e" : "#6b7280"} />
      <rect x="8" y="2" width="2" height="4" rx="1" fill={active ? "#84cc16" : "#9ca3af"} />
      <rect x="14" y="2" width="2" height="4" rx="1" fill={active ? "#84cc16" : "#9ca3af"} />
    </svg>
  );
}
function IconCamera({ active }: { active?: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <path d="M9 3L7.17 5H4C2.9 5 2 5.9 2 7V19C2 20.1 2.9 21 4 21H20C21.1 21 22 20.1 22 19V7C22 5.9 21.1 5 20 5H16.83L15 3H9Z" fill={active ? "#a3e635" : "#e5e7eb"} />
      <circle cx="12" cy="13" r="4" fill={active ? "#84cc16" : "#9ca3af"} />
    </svg>
  );
}
function IconProgress({ active }: { active?: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <rect x="3" y="14" width="4" height="7" rx="1" fill={active ? "#60a5fa" : "#e5e7eb"} />
      <rect x="10" y="9" width="4" height="12" rx="1" fill={active ? "#a3e635" : "#d1d5db"} />
      <rect x="17" y="4" width="4" height="17" rx="1" fill={active ? "#84cc16" : "#9ca3af"} />
    </svg>
  );
}
function IconCollection({ active }: { active?: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <rect x="2" y="2" width="9" height="9" rx="2" fill={active ? "#fbbf24" : "#e5e7eb"} />
      <rect x="13" y="2" width="9" height="9" rx="2" fill={active ? "#a3e635" : "#d1d5db"} />
      <rect x="2" y="13" width="9" height="9" rx="2" fill={active ? "#f87171" : "#d1d5db"} />
      <rect x="13" y="13" width="9" height="9" rx="2" fill={active ? "#60a5fa" : "#e5e7eb"} />
    </svg>
  );
}

// ─── Floating screen picker ───────────────────────────────────────────────────

function ScreenPicker({ current, onSelect }: { current: Screen; onSelect: (s: Screen) => void }) {
  const [open, setOpen] = useState(false);
  const screens: { id: Screen; label: string }[] = [
    { id: "welcome", label: "1 · Login" },
    { id: "onboarding", label: "2 · Onboarding" },
    { id: "home", label: "3 · Dashboard" },
    { id: "camera", label: "4 · Cámara" },
    { id: "recognition", label: "5 · IA Result" },
    { id: "history", label: "6 · Historial" },
    { id: "progress", label: "7 · Progreso" },
    { id: "collection", label: "8 · Colección" },
    { id: "gacha", label: "9 · Gacha" },
  ];
  const currentLabel = screens.find((s) => s.id === current)?.label ?? "";

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
      )}
      <div className="fixed bottom-28 right-3 z-50 flex flex-col items-end gap-1.5">
        {open && (
          <div
            className="flex flex-col gap-1 p-2 rounded-2xl shadow-2xl mb-1"
            style={{ background: "rgba(26,26,46,0.96)", border: "1px solid rgba(255,255,255,0.1)", backdropFilter: "blur(16px)" }}
          >
            {screens.map(({ id, label }) => (
              <button
                key={id}
                onClick={() => { onSelect(id); setOpen(false); }}
                className="px-3 py-2 rounded-xl text-xs font-bold text-left whitespace-nowrap transition-all"
                style={{
                  fontFamily: "Poppins, sans-serif",
                  background: current === id ? "#a3e635" : "transparent",
                  color: current === id ? "#1a1a2e" : "rgba(255,255,255,0.7)",
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <button
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-2 px-3 py-2 rounded-2xl shadow-xl text-xs font-black"
          style={{
            background: "rgba(26,26,46,0.92)",
            border: "1px solid rgba(163,230,53,0.4)",
            color: "#a3e635",
            fontFamily: "Poppins, sans-serif",
            backdropFilter: "blur(12px)",
          }}
        >
          {open ? "✕" : "☰"} <span className="text-white/70">{currentLabel}</span>
        </button>
      </div>
    </>
  );
}

// ─── Bottom Tab Bar ───────────────────────────────────────────────────────────

function BottomTabBar({ active, onTabChange }: { active: Tab; onTabChange: (t: Tab) => void }) {
  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-30 bg-white flex items-center justify-around px-2 pb-5 pt-2"
      style={{ borderTop: "1px solid #e5e7eb" }}
    >
      {(
        [
          { tab: "home" as Tab, label: "Inicio", Icon: IconHome },
          { tab: "history" as Tab, label: "Historial", Icon: IconHistory },
          { tab: "camera" as Tab, label: "Cámara", Icon: IconCamera },
          { tab: "progress" as Tab, label: "Progreso", Icon: IconProgress },
          { tab: "collection" as Tab, label: "Colección", Icon: IconCollection },
        ] as { tab: Tab; label: string; Icon: React.FC<{ active?: boolean }> }[]
      ).map(({ tab, label, Icon }) => (
        <button
          key={tab}
          onClick={() => onTabChange(tab)}
          className="flex flex-col items-center gap-0.5 px-2"
        >
          {tab === "camera" ? (
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center -mt-7 shadow-lg"
              style={{ background: "linear-gradient(135deg, #a3e635, #84cc16)", border: "3px solid white" }}
            >
              <Icon active />
            </div>
          ) : (
            <Icon active={active === tab} />
          )}
          {tab !== "camera" && (
            <span
              className="text-[10px] font-semibold"
              style={{ fontFamily: "Poppins, sans-serif", color: active === tab ? "#84cc16" : "#9ca3af" }}
            >
              {label}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

// ─── Screen 1: Welcome / Login ────────────────────────────────────────────────

function WelcomeScreen({ onLogin }: { onLogin: () => void }) {
  const [tab, setTab] = useState<"login" | "register">("login");
  return (
    <div className="min-h-full bg-white flex flex-col">
      <div
        className="relative flex flex-col items-center pt-14 pb-8 px-6"
        style={{ background: "linear-gradient(160deg, #ecfccb 0%, #d9f99d 50%, #bef264 100%)" }}
      >
        <div className="flex items-center gap-2 mb-6">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl"
            style={{ background: "#84cc16", border: "3px solid #1a1a2e", boxShadow: "3px 3px 0 #1a1a2e" }}
          >
            🍽️
          </div>
          <h1 className="text-3xl font-black text-[#1a1a2e]" style={{ fontFamily: "Poppins, sans-serif", letterSpacing: "-1px" }}>
            ÑamÑam
          </h1>
        </div>
        <div className="text-8xl mb-2" style={{ filter: "drop-shadow(0 8px 16px rgba(0,0,0,0.12))" }}>🥗</div>
        <div className="flex gap-3 text-4xl mb-4"><span>🍕</span><span>🍎</span><span>🥑</span></div>
        <h2 className="text-2xl font-black text-center text-[#1a1a2e] leading-tight" style={{ fontFamily: "Poppins, sans-serif" }}>
          Come bien.<br />Colecciona todo.
        </h2>
        <p className="text-sm text-[#4b5563] text-center mt-2 font-medium">
          Registra tus comidas con IA y gana<br />coleccionables épicos
        </p>
      </div>

      <div className="flex-1 px-6 pt-6 pb-32">
        <div className="flex bg-[#f4f6f8] rounded-2xl p-1 mb-6">
          {(["login", "register"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold transition-all"
              style={{
                fontFamily: "Poppins, sans-serif",
                background: tab === t ? "#a3e635" : "transparent",
                color: tab === t ? "#1a1a2e" : "#6b7280",
                boxShadow: tab === t ? "0 2px 8px rgba(163,230,53,0.4)" : "none",
              }}
            >
              {t === "login" ? "Iniciar Sesión" : "Registrarse"}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-4">
          {tab === "register" && (
            <div>
              <label className="block text-xs font-bold text-[#4b5563] mb-1.5" style={{ fontFamily: "Poppins, sans-serif" }}>Nombre completo</label>
              <input type="text" placeholder="Tu nombre" className="w-full px-4 py-3.5 rounded-2xl border-2 text-sm font-medium outline-none bg-[#f4f6f8]" style={{ borderColor: "#e5e7eb" }} />
            </div>
          )}
          <div>
            <label className="block text-xs font-bold text-[#4b5563] mb-1.5" style={{ fontFamily: "Poppins, sans-serif" }}>Correo electrónico</label>
            <input type="email" placeholder="tucorreo@email.com" className="w-full px-4 py-3.5 rounded-2xl border-2 text-sm font-medium outline-none bg-[#f4f6f8]" style={{ borderColor: "#e5e7eb" }} />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#4b5563] mb-1.5" style={{ fontFamily: "Poppins, sans-serif" }}>Contraseña</label>
            <input type="password" placeholder="••••••••" className="w-full px-4 py-3.5 rounded-2xl border-2 text-sm font-medium outline-none bg-[#f4f6f8]" style={{ borderColor: "#e5e7eb" }} />
          </div>
          <button
            onClick={onLogin}
            className="w-full py-4 rounded-2xl font-black text-base text-[#1a1a2e]"
            style={{ background: "linear-gradient(135deg, #a3e635, #84cc16)", fontFamily: "Poppins, sans-serif", boxShadow: "0 4px 16px rgba(132,204,22,0.4)" }}
          >
            {tab === "login" ? "Iniciar Sesión 🚀" : "Crear Cuenta ✨"}
          </button>
          {tab === "login" && (
            <button className="text-center text-sm font-semibold" style={{ color: "#84cc16", fontFamily: "Poppins, sans-serif" }}>
              ¿Olvidaste tu contraseña?
            </button>
          )}
          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-[#e5e7eb]" />
            <span className="text-xs text-[#9ca3af] font-medium">o continúa con</span>
            <div className="flex-1 h-px bg-[#e5e7eb]" />
          </div>
          <button className="w-full py-3.5 rounded-2xl border-2 font-bold text-sm flex items-center justify-center gap-2" style={{ borderColor: "#e5e7eb", color: "#1a1a2e", fontFamily: "Poppins, sans-serif" }}>
            <span className="text-xl">🌐</span> Google
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Screen 2: Onboarding ─────────────────────────────────────────────────────

function OnboardingScreen({ onFinish }: { onFinish: () => void }) {
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState<string | null>(null);
  const [activity, setActivity] = useState<string | null>(null);

  const goals = [
    { id: "lose", emoji: "🔥", label: "Perder Peso", desc: "Déficit calórico controlado" },
    { id: "maintain", emoji: "⚖️", label: "Mantenerme", desc: "Equilibrio perfecto" },
    { id: "gain", emoji: "💪", label: "Ganar Masa", desc: "Superávit para crecer" },
  ];
  const activities = [
    { id: "sedentary", label: "Sedentario", desc: "Poco o nada de ejercicio" },
    { id: "light", label: "Ligero", desc: "1-3 días/semana" },
    { id: "moderate", label: "Moderado", desc: "3-5 días/semana" },
    { id: "active", label: "Muy activo", desc: "6-7 días/semana" },
  ];

  const steps = [
    {
      title: "Datos Básicos", emoji: "📏",
      content: (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            {[{ label: "Peso (kg)", placeholder: "70" }, { label: "Altura (cm)", placeholder: "170" }].map(({ label, placeholder }) => (
              <div key={label}>
                <label className="block text-xs font-bold text-[#4b5563] mb-1.5" style={{ fontFamily: "Poppins, sans-serif" }}>{label}</label>
                <input type="number" placeholder={placeholder} className="w-full px-3 py-3 rounded-2xl border-2 text-sm font-semibold outline-none bg-white text-center" style={{ borderColor: "#e5e7eb" }} />
              </div>
            ))}
          </div>
          <div>
            <label className="block text-xs font-bold text-[#4b5563] mb-1.5" style={{ fontFamily: "Poppins, sans-serif" }}>Edad</label>
            <input type="number" placeholder="25" className="w-full px-4 py-3 rounded-2xl border-2 text-sm font-semibold outline-none bg-white" style={{ borderColor: "#e5e7eb" }} />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#4b5563] mb-1.5" style={{ fontFamily: "Poppins, sans-serif" }}>Sexo biológico</label>
            <div className="grid grid-cols-2 gap-3">
              {["Masculino", "Femenino"].map((s) => (
                <button key={s} className="py-3 rounded-2xl border-2 text-sm font-bold" style={{ borderColor: "#a3e635", background: s === "Masculino" ? "#a3e635" : "white", color: "#1a1a2e", fontFamily: "Poppins, sans-serif" }}>
                  {s === "Masculino" ? "♂️ " : "♀️ "}{s}
                </button>
              ))}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: "Nivel de Actividad", emoji: "⚡",
      content: (
        <div className="flex flex-col gap-3">
          {activities.map((a) => (
            <button key={a.id} onClick={() => setActivity(a.id)} className="flex items-center gap-3 p-4 rounded-2xl border-2 text-left transition-all" style={{ borderColor: activity === a.id ? "#84cc16" : "#e5e7eb", background: activity === a.id ? "#ecfccb" : "white" }}>
              <div className="w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0" style={{ borderColor: activity === a.id ? "#84cc16" : "#d1d5db" }}>
                {activity === a.id && <div className="w-2.5 h-2.5 rounded-full bg-[#84cc16]" />}
              </div>
              <div>
                <div className="text-sm font-bold text-[#1a1a2e]" style={{ fontFamily: "Poppins, sans-serif" }}>{a.label}</div>
                <div className="text-xs text-[#6b7280]">{a.desc}</div>
              </div>
            </button>
          ))}
        </div>
      ),
    },
    {
      title: "Tu Meta Principal", emoji: "🎯",
      content: (
        <div className="flex flex-col gap-3">
          {goals.map((g) => (
            <button key={g.id} onClick={() => setGoal(g.id)} className="flex items-center gap-4 p-4 rounded-2xl border-2 text-left transition-all" style={{ borderColor: goal === g.id ? "#84cc16" : "#e5e7eb", background: goal === g.id ? "#ecfccb" : "white", boxShadow: goal === g.id ? "0 4px 12px rgba(132,204,22,0.25)" : "none" }}>
              <span className="text-4xl">{g.emoji}</span>
              <div>
                <div className="text-base font-bold text-[#1a1a2e]" style={{ fontFamily: "Poppins, sans-serif" }}>{g.label}</div>
                <div className="text-xs text-[#6b7280]">{g.desc}</div>
              </div>
            </button>
          ))}
          {goal && (
            <div className="p-4 rounded-2xl" style={{ background: "linear-gradient(135deg, #ecfccb, #d9f99d)" }}>
              <div className="text-xs font-bold text-[#4b5563] mb-1" style={{ fontFamily: "Poppins, sans-serif" }}>🔢 Tu meta diaria calculada</div>
              <div className="text-3xl font-black text-[#1a1a2e]" style={{ fontFamily: "Poppins, sans-serif" }}>1,850 <span className="text-base font-bold text-[#6b7280]">kcal/día</span></div>
            </div>
          )}
        </div>
      ),
    },
  ];

  const current = steps[step];
  return (
    <div className="min-h-full bg-[#f4f6f8] flex flex-col">
      <div className="bg-white px-6 pt-4 pb-5">
        <div className="flex justify-between items-center mb-4">
          <h1 className="text-xl font-black text-[#1a1a2e]" style={{ fontFamily: "Poppins, sans-serif" }}>{current.emoji} {current.title}</h1>
          <span className="text-sm font-bold text-[#9ca3af]" style={{ fontFamily: "Poppins, sans-serif" }}>{step + 1}/{steps.length}</span>
        </div>
        <div className="h-2 bg-[#f4f6f8] rounded-full overflow-hidden">
          <div className="h-full rounded-full transition-all" style={{ width: `${((step + 1) / steps.length) * 100}%`, background: "linear-gradient(90deg, #a3e635, #84cc16)" }} />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-6 py-5">{current.content}</div>
      <div className="px-6 pb-6 flex gap-3">
        {step > 0 && (
          <button onClick={() => setStep(step - 1)} className="flex-1 py-4 rounded-2xl border-2 font-bold text-sm" style={{ borderColor: "#e5e7eb", color: "#6b7280", fontFamily: "Poppins, sans-serif" }}>Atrás</button>
        )}
        <button onClick={() => step < steps.length - 1 ? setStep(step + 1) : onFinish()} className="flex-1 py-4 rounded-2xl font-black text-sm text-[#1a1a2e]" style={{ background: "linear-gradient(135deg, #a3e635, #84cc16)", fontFamily: "Poppins, sans-serif", boxShadow: "0 4px 16px rgba(132,204,22,0.4)" }}>
          {step < steps.length - 1 ? "Continuar →" : "¡Empezar! 🚀"}
        </button>
      </div>
    </div>
  );
}

// ─── Screen 3: Home Dashboard ─────────────────────────────────────────────────

function MacroBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = Math.min((value / max) * 100, 100);
  return (
    <div className="flex-1">
      <div className="flex justify-between items-center mb-1">
        <span className="text-[10px] font-bold text-[#6b7280]" style={{ fontFamily: "Poppins, sans-serif" }}>{label}</span>
        <span className="text-[10px] font-bold" style={{ color, fontFamily: "Poppins, sans-serif" }}>{value}g</span>
      </div>
      <div className="h-2 bg-[#f4f6f8] rounded-full overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

function CircularProgress({ value, max }: { value: number; max: number }) {
  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.max(0, Math.min(1, value / max));
  const strokeDashoffset = circumference * (1 - progress);
  return (
    <div className="relative flex items-center justify-center" style={{ width: 160, height: 160 }}>
      <svg width="160" height="160" viewBox="0 0 160 160" style={{ transform: "rotate(-90deg)" }}>
        <circle cx="80" cy="80" r={radius} fill="none" stroke="#f4f6f8" strokeWidth="14" />
        <circle cx="80" cy="80" r={radius} fill="none" stroke="url(#lg)" strokeWidth="14" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={strokeDashoffset} />
        <defs>
          <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#a3e635" />
            <stop offset="100%" stopColor="#84cc16" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="text-3xl font-black text-[#1a1a2e]" style={{ fontFamily: "Poppins, sans-serif" }}>{max - value}</span>
        <span className="text-xs font-semibold text-[#6b7280]">restantes</span>
        <span className="text-[10px] text-[#9ca3af]">de {max} kcal</span>
      </div>
    </div>
  );
}

function HomeScreen({ onCameraClick, onOpenGacha, gacha, currencyBalance }: { onCameraClick: () => void; onOpenGacha: () => void; gacha: ReturnType<typeof useGacha>; currencyBalance: number }) {
  const meals = [
    { name: "Desayuno", emoji: "☀️", kcal: 420, items: "Avena, plátano, leche" },
    { name: "Almuerzo", emoji: "🌤️", kcal: 650, items: "Arroz, pollo, ensalada" },
    { name: "Snack", emoji: "🍎", kcal: 180, items: "Manzana, nueces" },
  ];
  return (
    <div className="bg-[#f4f6f8] pb-36">
      <div className="bg-white px-6 pt-4 pb-5">
        <div className="flex items-center justify-between mb-1">
          <div>
            <p className="text-xs font-semibold text-[#9ca3af]" style={{ fontFamily: "Poppins, sans-serif" }}>Dom, 6 Sep 2026</p>
            <h1 className="text-xl font-black text-[#1a1a2e]" style={{ fontFamily: "Poppins, sans-serif" }}>¡Hola, Carlos! 👋</h1>
          </div>
          <div className="relative flex flex-col items-end gap-1">
            <div className="px-2.5 py-1 rounded-full text-[11px] font-black" style={{ background: "#ecfccb", color: "#1a1a2e", fontFamily: "Poppins, sans-serif" }}>
              🪙 {currencyBalance}
            </div>
            <div className="relative">
              <div className="w-11 h-11 rounded-full bg-[#ecfccb] flex items-center justify-center text-xl border-2 border-[#a3e635]">🦊</div>
              <div className="absolute -top-1 -right-1 w-5 h-5 bg-[#fb923c] rounded-full flex items-center justify-center">
                <span className="text-[9px] font-black text-white" style={{ fontFamily: "Poppins, sans-serif" }}>3</span>
              </div>
            </div>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: "linear-gradient(135deg, #fef3c7, #fde68a)" }}>
          <span className="text-lg">🔥</span>
          <span className="text-xs font-bold text-[#92400e]" style={{ fontFamily: "Poppins, sans-serif" }}>¡7 días seguidos registrando! Sigue así</span>
        </div>
      </div>

      <div className="px-5 pt-5 flex flex-col gap-4">
        <div className="bg-white rounded-3xl p-5 shadow-sm">
          <div className="flex items-center justify-center mb-4"><CircularProgress value={1250} max={1850} /></div>
          <div className="flex items-center justify-around text-center">
            {[{ label: "Consumidas", value: "1,250", color: "#1a1a2e" }, { label: "Objetivo", value: "1,850", color: "#84cc16" }, { label: "Quemadas", value: "340", color: "#fb923c" }].map(({ label, value, color }) => (
              <div key={label}>
                <div className="text-xl font-black" style={{ color, fontFamily: "Poppins, sans-serif" }}>{value}</div>
                <div className="text-[10px] text-[#9ca3af] font-semibold">{label}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-black text-[#1a1a2e]" style={{ fontFamily: "Poppins, sans-serif" }}>Macronutrientes</h3>
            <span className="text-xs text-[#9ca3af] font-medium">de hoy</span>
          </div>
          <div className="flex gap-4">
            <MacroBar label="Proteínas" value={98} max={150} color="#60a5fa" />
            <MacroBar label="Carbohidratos" value={180} max={220} color="#fbbf24" />
            <MacroBar label="Grasas" value={45} max={60} color="#f87171" />
          </div>
          <div className="flex justify-around mt-3 pt-3 border-t border-[#f4f6f8]">
            {[{ label: "Prot.", value: "98g", sub: "de 150g", color: "#60a5fa" }, { label: "Carbs", value: "180g", sub: "de 220g", color: "#fbbf24" }, { label: "Grasas", value: "45g", sub: "de 60g", color: "#f87171" }].map(({ label, value, sub, color }) => (
              <div key={label} className="text-center">
                <div className="text-base font-black" style={{ color, fontFamily: "Poppins, sans-serif" }}>{value}</div>
                <div className="text-[9px] text-[#9ca3af]">{sub}</div>
                <div className="text-[9px] font-bold text-[#6b7280]">{label}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-black text-[#1a1a2e]" style={{ fontFamily: "Poppins, sans-serif" }}>Comidas de Hoy</h3>
            <button className="text-xs font-bold" style={{ color: "#84cc16" }}>Ver todo</button>
          </div>
          <div className="flex flex-col gap-3">
            {meals.map((m) => (
              <div key={m.name} className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#f4f6f8] flex items-center justify-center text-xl shrink-0">{m.emoji}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between">
                    <span className="text-xs font-bold text-[#1a1a2e]" style={{ fontFamily: "Poppins, sans-serif" }}>{m.name}</span>
                    <span className="text-xs font-black text-[#84cc16]" style={{ fontFamily: "Poppins, sans-serif" }}>{m.kcal} kcal</span>
                  </div>
                  <div className="text-[10px] text-[#9ca3af] truncate">{m.items}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <PetWidget gacha={gacha} />

        <button
          onClick={onOpenGacha}
          className="rounded-3xl p-4 flex items-center gap-3 w-full text-left"
          style={{ background: "linear-gradient(135deg, #1a1a2e, #2d2d44)" }}
        >
          <span className="text-3xl">🎰</span>
          <div className="flex-1">
            <div className="text-sm font-black text-white" style={{ fontFamily: "Poppins, sans-serif" }}>Tirar Gacha</div>
            <div className="text-xs text-[#9ca3af]">100 🪙 por tirada — 500 🪙 por x5 (+1 bonus)</div>
          </div>
        </button>
      </div>

      <button
        onClick={onCameraClick}
        className="fixed bottom-24 right-5 w-16 h-16 rounded-2xl flex items-center justify-center text-2xl z-20"
        style={{ background: "linear-gradient(135deg, #a3e635, #84cc16)", boxShadow: "0 8px 24px rgba(132,204,22,0.5), 0 2px 0 #65a30d", border: "3px solid white" }}
      >
        📸
      </button>
    </div>
  );
}

// ─── Screen 4: Camera ─────────────────────────────────────────────────────────

function CameraScreen({ onCapture }: { onCapture: () => void }) {
  return (
    <div className="min-h-full bg-black flex flex-col relative" style={{ background: "linear-gradient(160deg, #1a2e1a 0%, #0a1a0a 100%)" }}>
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-56 h-56 rounded-full flex items-center justify-center text-7xl" style={{ background: "radial-gradient(circle, #2a2a2a 60%, #1a1a1a 100%)" }}>🍝</div>
      </div>
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="w-64 h-64 rounded-3xl relative" style={{ border: "2px solid rgba(163,230,53,0.8)", boxShadow: "0 0 0 9999px rgba(0,0,0,0.45)" }}>
          {[["top-0 left-0", "border-t-4 border-l-4 rounded-tl-2xl"], ["top-0 right-0", "border-t-4 border-r-4 rounded-tr-2xl"], ["bottom-0 left-0", "border-b-4 border-l-4 rounded-bl-2xl"], ["bottom-0 right-0", "border-b-4 border-r-4 rounded-br-2xl"]].map(([pos, cls], i) => (
            <div key={i} className={`absolute ${pos} w-6 h-6 ${cls}`} style={{ borderColor: "#a3e635" }} />
          ))}
        </div>
      </div>
      <div className="absolute top-6 left-0 right-0 flex justify-between items-center px-6">
        <button className="w-10 h-10 rounded-full bg-black/40 flex items-center justify-center text-white text-lg">✕</button>
        <div className="px-4 py-2 rounded-full text-xs font-bold text-white" style={{ background: "rgba(163,230,53,0.25)", border: "1px solid rgba(163,230,53,0.5)", fontFamily: "Poppins, sans-serif" }}>🤖 IA Lista</div>
        <button className="w-10 h-10 rounded-full bg-black/40 flex items-center justify-center text-xl">⚡</button>
      </div>
      <div className="absolute bottom-36 left-0 right-0 flex flex-col items-center">
        <p className="text-white text-sm font-bold text-center" style={{ fontFamily: "Poppins, sans-serif" }}>Centra tu plato en el recuadro</p>
        <p className="text-white/60 text-xs text-center">La IA detectará los alimentos automáticamente</p>
      </div>
      <div className="absolute bottom-16 left-0 right-0 flex items-center justify-around px-8">
        <button className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl" style={{ background: "rgba(255,255,255,0.1)", border: "2px solid rgba(255,255,255,0.2)" }}>🖼️</button>
        <button onClick={onCapture} className="relative flex items-center justify-center" style={{ width: 80, height: 80 }}>
          <div className="absolute inset-0 rounded-full opacity-30" style={{ background: "linear-gradient(135deg, #a3e635, #84cc16)" }} />
          <div className="w-16 h-16 rounded-full" style={{ background: "linear-gradient(135deg, #a3e635, #84cc16)", boxShadow: "0 0 0 4px rgba(163,230,53,0.3)" }} />
        </button>
        <button className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl" style={{ background: "rgba(255,255,255,0.1)", border: "2px solid rgba(255,255,255,0.2)" }}>🔄</button>
      </div>
    </div>
  );
}

// ─── Screen 5: AI Recognition ─────────────────────────────────────────────────

function RecognitionScreen({ onConfirm }: { onConfirm: () => void }) {
  const foods = [
    { emoji: "🍝", name: "Espagueti Boloñesa", portion: "1 taza (250g)", kcal: 380 },
    { emoji: "🥗", name: "Ensalada Verde", portion: "1 tazón (120g)", kcal: 45 },
    { emoji: "🫓", name: "Pan de ajo", portion: "2 rebanadas (60g)", kcal: 180 },
  ];
  return (
    <div className="bg-[#f4f6f8] pb-36">
      <div className="bg-white px-6 pt-4 pb-4 flex items-center gap-3">
        <button className="w-9 h-9 rounded-xl bg-[#f4f6f8] flex items-center justify-center text-lg">←</button>
        <h1 className="text-lg font-black text-[#1a1a2e]" style={{ fontFamily: "Poppins, sans-serif" }}>Resultado IA 🤖</h1>
      </div>
      <div className="px-5 pt-4 flex flex-col gap-4">
        <div className="w-full h-44 rounded-3xl flex items-center justify-center text-8xl relative overflow-hidden" style={{ background: "linear-gradient(160deg, #1a2e1a, #0a1a0a)" }}>
          🍝
          <div className="absolute top-3 right-3 px-3 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1" style={{ background: "rgba(163,230,53,0.3)", border: "1px solid rgba(163,230,53,0.5)", fontFamily: "Poppins, sans-serif" }}>
            <span className="text-[#a3e635]">●</span> 3 detectados
          </div>
        </div>
        <div className="flex items-center gap-2 px-4 py-3 rounded-2xl" style={{ background: "linear-gradient(135deg, #ecfccb, #d9f99d)" }}>
          <span className="text-lg">✨</span>
          <span className="text-xs font-bold text-[#4b5563]" style={{ fontFamily: "Poppins, sans-serif" }}>Confianza: <strong className="text-[#1a1a2e]">94%</strong> — Gemini 1.5 Pro</span>
        </div>
        <div className="bg-white rounded-3xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-black text-[#1a1a2e]" style={{ fontFamily: "Poppins, sans-serif" }}>Alimentos Detectados</h3>
            <button className="text-xs font-bold" style={{ color: "#84cc16", fontFamily: "Poppins, sans-serif" }}>+ Añadir</button>
          </div>
          <div className="flex flex-col gap-3">
            {foods.map((f) => (
              <div key={f.name} className="flex items-center gap-3 py-2 border-b border-[#f4f6f8] last:border-0">
                <div className="w-10 h-10 rounded-xl bg-[#f4f6f8] flex items-center justify-center text-xl shrink-0">{f.emoji}</div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-[#1a1a2e]" style={{ fontFamily: "Poppins, sans-serif" }}>{f.name}</div>
                  <div className="text-[10px] text-[#9ca3af]">{f.portion}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-black text-[#1a1a2e]" style={{ fontFamily: "Poppins, sans-serif" }}>{f.kcal}</div>
                  <div className="text-[9px] text-[#9ca3af]">kcal</div>
                </div>
                <button className="w-7 h-7 rounded-lg bg-[#f4f6f8] flex items-center justify-center text-xs">✏️</button>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-white rounded-3xl p-4 shadow-sm">
          <h3 className="text-sm font-black text-[#1a1a2e] mb-3" style={{ fontFamily: "Poppins, sans-serif" }}>Resumen de Esta Comida</h3>
          <div className="flex justify-around">
            {[{ label: "Calorías", value: "605", unit: "kcal", color: "#84cc16" }, { label: "Proteínas", value: "26g", unit: "", color: "#60a5fa" }, { label: "Carbos", value: "88g", unit: "", color: "#fbbf24" }, { label: "Grasas", value: "19g", unit: "", color: "#f87171" }].map(({ label, value, unit, color }) => (
              <div key={label} className="flex flex-col items-center">
                <div className="text-xl font-black" style={{ color, fontFamily: "Poppins, sans-serif" }}>{value}<span className="text-xs">{unit}</span></div>
                <div className="text-[9px] text-[#9ca3af] font-medium">{label}</div>
              </div>
            ))}
          </div>
        </div>
        <button onClick={onConfirm} className="w-full py-4 rounded-2xl font-black text-base text-[#1a1a2e]" style={{ background: "linear-gradient(135deg, #a3e635, #84cc16)", fontFamily: "Poppins, sans-serif", boxShadow: "0 4px 16px rgba(132,204,22,0.4)" }}>
          ✓ Confirmar y Registrar
        </button>
      </div>
    </div>
  );
}

// ─── Screen 6: History ────────────────────────────────────────────────────────

function HistoryScreen() {
  const days = [
    { date: "Hoy — Dom 6 Sep", totalKcal: 1250, goalKcal: 1850, meals: [{ emoji: "☀️", name: "Desayuno — Avena con Frutas", time: "7:30 AM", kcal: 420 }, { emoji: "🌤️", name: "Almuerzo — Pollo y Arroz", time: "12:15 PM", kcal: 650 }, { emoji: "🍎", name: "Snack — Manzana y Nueces", time: "4:00 PM", kcal: 180 }] },
    { date: "Ayer — Sáb 5 Sep", totalKcal: 1820, goalKcal: 1850, meals: [{ emoji: "☀️", name: "Desayuno — Huevos Revueltos", time: "8:00 AM", kcal: 380 }, { emoji: "🌤️", name: "Almuerzo — Pizza Margherita", time: "1:00 PM", kcal: 890 }, { emoji: "🌙", name: "Cena — Sopa de Verduras", time: "7:30 PM", kcal: 550 }] },
  ];
  return (
    <div className="bg-[#f4f6f8] pb-36">
      <div className="bg-white px-6 pt-4 pb-4">
        <h1 className="text-xl font-black text-[#1a1a2e]" style={{ fontFamily: "Poppins, sans-serif" }}>📋 Diario Alimenticio</h1>
        <p className="text-xs text-[#9ca3af] font-medium">Septiembre 2026</p>
      </div>
      <div className="px-5 pt-4 flex flex-col gap-5">
        {days.map((day) => {
          const pct = Math.min((day.totalKcal / day.goalKcal) * 100, 100);
          const good = day.totalKcal <= day.goalKcal;
          return (
            <div key={day.date} className="bg-white rounded-3xl overflow-hidden shadow-sm">
              <div className="px-4 py-3 border-b border-[#f4f6f8]">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs font-black text-[#1a1a2e]" style={{ fontFamily: "Poppins, sans-serif" }}>{day.date}</span>
                  <span className="text-xs font-bold px-2 py-1 rounded-lg" style={{ background: good ? "#ecfccb" : "#fee2e2", color: good ? "#4d7c0f" : "#b91c1c", fontFamily: "Poppins, sans-serif" }}>{day.totalKcal} / {day.goalKcal} kcal</span>
                </div>
                <div className="h-2 bg-[#f4f6f8] rounded-full overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: good ? "linear-gradient(90deg, #a3e635, #84cc16)" : "linear-gradient(90deg, #fb923c, #ef4444)" }} />
                </div>
              </div>
              <div className="divide-y divide-[#f4f6f8]">
                {day.meals.map((m) => (
                  <div key={m.name} className="flex items-center gap-3 px-4 py-3">
                    <div className="w-10 h-10 rounded-2xl bg-[#f4f6f8] flex items-center justify-center text-xl shrink-0">{m.emoji}</div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-[#1a1a2e] truncate" style={{ fontFamily: "Poppins, sans-serif" }}>{m.name}</div>
                      <div className="text-[10px] text-[#9ca3af]">{m.time}</div>
                    </div>
                    <span className="text-sm font-black text-[#84cc16] shrink-0" style={{ fontFamily: "Poppins, sans-serif" }}>{m.kcal}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        <div className="flex flex-col items-center py-8 gap-3">
          <div className="text-5xl opacity-30">📭</div>
          <p className="text-sm text-[#9ca3af] font-medium text-center" style={{ fontFamily: "Poppins, sans-serif" }}>No hay más registros anteriores.<br />¡Empieza a registrar hoy!</p>
        </div>
      </div>
    </div>
  );
}

// ─── Screen 7: Progress ───────────────────────────────────────────────────────

function ProgressScreen() {
  const days = ["L", "M", "X", "J", "V", "S", "D"];
  const values = [1820, 1650, 1900, 1750, 1600, 1820, 1250];
  const goal = 1850;
  const maxV = Math.max(...values, goal);
  return (
    <div className="bg-[#f4f6f8] pb-36">
      <div className="bg-white px-6 pt-4 pb-4">
        <h1 className="text-xl font-black text-[#1a1a2e]" style={{ fontFamily: "Poppins, sans-serif" }}>📈 Progreso Semanal</h1>
        <p className="text-xs text-[#9ca3af] font-medium">1–7 Septiembre 2026</p>
      </div>
      <div className="px-5 pt-4 flex flex-col gap-4">
        <div className="bg-white rounded-3xl p-4 shadow-sm">
          <div className="flex items-end justify-between h-36 mb-3 gap-1.5">
            {days.map((day, i) => {
              const h = (values[i] / maxV) * 100;
              const isToday = i === 6;
              const overGoal = values[i] > goal;
              return (
                <div key={day} className="flex-1 flex flex-col items-center gap-1 h-full">
                  <div className="flex-1 w-full flex items-end">
                    <div className="w-full rounded-t-xl" style={{ height: `${h}%`, background: isToday ? "linear-gradient(180deg, #a3e635, #84cc16)" : overGoal ? "linear-gradient(180deg, #fb923c, #f97316)" : "linear-gradient(180deg, #60a5fa, #3b82f6)", opacity: isToday ? 1 : 0.7 }} />
                  </div>
                  <span className="text-[10px] font-bold" style={{ color: isToday ? "#84cc16" : "#9ca3af", fontFamily: "Poppins, sans-serif" }}>{day}</span>
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-4 pt-3 border-t border-[#f4f6f8]">
            {[{ color: "#60a5fa", label: "Bajo meta" }, { color: "#fb923c", label: "Sobre meta" }, { color: "#84cc16", label: "Hoy" }].map(({ color, label }) => (
              <div key={label} className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-sm" style={{ background: color }} />
                <span className="text-[10px] text-[#9ca3af]">{label}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {[{ emoji: "🎯", label: "Días con meta", value: "5/7", sub: "esta semana", color: "#a3e635" }, { emoji: "🔥", label: "Racha actual", value: "7 días", sub: "récord: 12", color: "#fb923c" }, { emoji: "⚖️", label: "Peso actual", value: "73.4 kg", sub: "−0.6 kg esta sem.", color: "#60a5fa" }, { emoji: "💧", label: "Agua promedio", value: "1.8 L", sub: "meta: 2.5 L", color: "#34d399" }].map(({ emoji, label, value, sub, color }) => (
            <div key={label} className="bg-white rounded-2xl p-4 shadow-sm">
              <div className="text-2xl mb-2">{emoji}</div>
              <div className="text-lg font-black" style={{ color, fontFamily: "Poppins, sans-serif" }}>{value}</div>
              <div className="text-xs font-bold text-[#1a1a2e]" style={{ fontFamily: "Poppins, sans-serif" }}>{label}</div>
              <div className="text-[10px] text-[#9ca3af]">{sub}</div>
            </div>
          ))}
        </div>
        <div className="bg-white rounded-3xl p-4 shadow-sm">
          <h3 className="text-sm font-black text-[#1a1a2e] mb-3" style={{ fontFamily: "Poppins, sans-serif" }}>Macros Semanales</h3>
          {[{ label: "Proteínas", avg: "112g", goal: "150g", pct: 75, color: "#60a5fa" }, { label: "Carbohidratos", avg: "195g", goal: "220g", pct: 89, color: "#fbbf24" }, { label: "Grasas", avg: "52g", goal: "60g", pct: 87, color: "#f87171" }].map(({ label, avg, goal: g, pct, color }) => (
            <div key={label} className="mb-3">
              <div className="flex justify-between text-xs mb-1">
                <span className="font-bold" style={{ color, fontFamily: "Poppins, sans-serif" }}>{label}</span>
                <span className="text-[#9ca3af] font-medium">{avg} / {g}</span>
              </div>
              <div className="h-3 bg-[#f4f6f8] rounded-full overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}


// ─── Módulo de Gacha ────────────────────────────────────────────────────────
// El adaptador de backend real se conecta aquí (ver src/gacha/backendAdapter.ts).
// Por ahora usamos un mock local en memoria para probar todo el flujo sin servidor.
const gachaBackend = createLocalMockAdapter({ initialBalance: 2050, delayMs: 1200, failureRate: 0.25 });

export default function App() {
  const [screen, setScreen] = useState<Screen>("welcome");
  const [currencyBalance, setCurrencyBalance] = useState(2050);

  const gacha = useGacha({
    currencyBalance,
    backendAdapter: gachaBackend.adapter,
    onBalanceChange: setCurrencyBalance,
  });
  const { dark, flash } = usePullDarkOverlay(gacha.activePull);

  const nav = (s: Screen) => setScreen(s);

  const tabScreens: Tab[] = ["home", "history", "camera", "progress", "collection"];
  const showTabs = tabScreens.includes(screen as Tab) || screen === "recognition" || screen === "gacha";
  const activeTab = (tabScreens.includes(screen as Tab) ? screen : "home") as Tab;

  const tabToScreen: Record<Tab, Screen> = {
    home: "home", history: "history", camera: "camera", progress: "progress", collection: "collection",
  };

  const content = (() => {
    switch (screen) {
      case "welcome": return <WelcomeScreen onLogin={() => nav("onboarding")} />;
      case "onboarding": return <OnboardingScreen onFinish={() => nav("home")} />;
      case "home": return <HomeScreen onCameraClick={() => nav("camera")} onOpenGacha={() => nav("gacha")} gacha={gacha} currencyBalance={currencyBalance} />;
      case "camera": return <CameraScreen onCapture={() => nav("recognition")} />;
      case "recognition": return <RecognitionScreen onConfirm={() => { setCurrencyBalance((b) => b + 35); nav("home"); }} />;
      case "history": return <HistoryScreen />;
      case "progress": return <ProgressScreen />;
      case "collection": return <CollectionMenu gacha={gacha} onGoToPulls={() => nav("gacha")} />;
      case "gacha": return <GachaScreen gacha={gacha} currencyBalance={currencyBalance} />;
    }
  })();

  return (
    <div className="min-h-screen bg-[#f4f6f8]">
      {content}
      {showTabs && (
        <BottomTabBar
          active={activeTab}
          onTabChange={(tab) => nav(tabToScreen[tab])}
        />
      )}
      <PullDarkOverlay dark={dark} flash={flash} />
      <ScreenPicker current={screen} onSelect={nav} />
    </div>
  );
}
