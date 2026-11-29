# ÑamÑam — Mockup + Módulo de Gacha

## Qué se integró

Todo el sistema de gacha vive en `src/gacha/` (ver ese folder). Es
autocontenido: no toca lógica de negocio de nutrición, y `App.tsx` solo lo
usa a través del hook `useGacha()` y los componentes exportados
(`GachaScreen`, `CollectionMenu`, `PetWidget`, `PullDarkOverlay`).

Cambios en `App.tsx`:
- `Screen` reemplaza `"reward"` por `"gacha"`.
- `HomeScreen` ahora muestra `<PetWidget/>` y el saldo de moneda (🪙),
  y tiene un botón "Tirar Gacha" que navega a la nueva pantalla.
- `collection` ahora renderiza `<CollectionMenu/>` (reemplaza al mockup
  estático anterior).
- `RecognitionScreen.onConfirm` otorga +35🪙 como demo de "intake" — esto
  es solo ilustrativo; el cálculo real de puntos por comida queda
  pendiente de implementar del lado de la app (el módulo de gacha nunca
  necesita saber cómo se calculó).
- Se eliminaron las funciones `CollectionScreen` y `RewardScreen`
  originales (reemplazadas por el módulo).

## Cómo correrlo localmente

```bash
npm install
npm run dev
```

## ⚠️ Sobre `.figma/make/site.json`

Este archivo **no venía en el zip exportado** (Figma Make lo genera aparte
de tu proyecto real). Lo agregué como un *stub* mínimo únicamente para
poder correr `npm run build`/`npm run dev` fuera del entorno de Figma
Make. **No lo commitees a tu repo/fork principal** — tu proyecto real ya
tiene su propio `.figma/make/site.json` gestionado por Figma Make; este
stub es solo para pruebas locales sueltas. Está en `.gitignore` recomendado
si no lo tienes ya.

## Backend simulado (para probar sin servidor real)

`src/App.tsx` instancia `createLocalMockAdapter()` — un adaptador en
memoria con delay de red y 25% de fallos aleatorios (para poder probar el
flujo de reintento). Balance inicial: 2050🪙.

Para conectar el backend real, solo hay que reemplazar esa línea por un
adaptador que implemente la interfaz `GachaBackendAdapter` (ver
`src/gacha/types.ts`) contra tus endpoints reales — nada más en el módulo
necesita cambiar.

## Pendientes conocidos (fuera de alcance de este mockup)

- Persistencia del `pullId` pendiente entre recargas de página (hoy se
  pierde si cierras la pestaña a medio pull).
- Sistema de craft (recetas ya están en `catalog.ts` como referencia, pero
  no hay UI/lógica para ejecutarlas todavía).
- Sync de merge con backend (hoy es 100% local/optimista).
