import streamlit as st
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import networkx as nx
import geopandas as gpd
import urllib.request as ureq
import time
from datetime import date, timedelta
from io import StringIO
from shapely.geometry import Point
from numpy.linalg import eig
from sklearn.linear_model import LinearRegression
from sklearn.metrics import r2_score, mean_squared_error, mean_absolute_error
from matplotlib.patches import FancyArrowPatch

st.set_page_config(page_title="Sismos Chile", layout="wide")

ESTADOS = ["Calma", "Leve", "Moderado", "Fuerte", "Severo", "Catastrófico"]
COLORES = {
    "Calma": "#90A4AE",
    "Leve": "#4CAF50",
    "Moderado": "#2196F3",
    "Fuerte": "#FF9800",
    "Severo": "#F44336",
    "Catastrófico": "#9C27B0",
}

def clasificar_magnitud(m):
    if m < 2.5:
        return "Leve"
    elif m < 4.0:
        return "Moderado"
    elif m < 5.5:
        return "Fuerte"
    elif m < 7.0:
        return "Severo"
    else:
        return "Catastrófico"

def calcular_umbral_calma(df):
    """Calcula el umbral de calma como el promedio de horas entre sismos consecutivos."""
    gaps = df.sort_values("fecha_local")["fecha_local"].diff().dt.total_seconds() / 3600
    return gaps.mean()

def insertar_calmas(df, umbral_horas):
    """Inserta el estado 'Calma' cuando el tiempo entre sismos supera el umbral."""
    df = df.sort_values("fecha_local").reset_index(drop=True)
    gaps = df["fecha_local"].diff().dt.total_seconds() / 3600
    estados = []
    for i, estado in enumerate(df["estado"]):
        if i > 0 and gaps.iloc[i] > umbral_horas:
            estados.append("Calma")
        estados.append(estado)
    return pd.Series(estados)

URL_BASE = "https://www.sismologia.cl/sismicidad/catalogo"

def construir_url(fecha):
    return f"{URL_BASE}/{fecha.year:04d}/{fecha.month:02d}/{fecha.year:04d}{fecha.month:02d}{fecha.day:02d}.html"

def parsear_pagina(html):
    try:
        tablas = pd.read_html(StringIO(html))
        df = None
        for t in tablas:
            if t.shape[1] == 5 and t.shape[0] > 1:
                df = t
                break
        if df is None or df.empty:
            return pd.DataFrame()
        
        df.columns = ["fecha_lugar", "fecha_utc", "lat_lon", "profundidad_km", "magnitud_raw"]
        
        coords = df["lat_lon"].str.strip().str.split(r"\s+", expand=True)
        df["latitud"] = pd.to_numeric(coords[0], errors="coerce")
        df["longitud"] = pd.to_numeric(coords[1], errors="coerce")
        
        mag = df["magnitud_raw"].str.strip().str.split(r"\s+", expand=True)
        df["magnitud"] = pd.to_numeric(mag[0], errors="coerce")
        df["tipo_magnitud"] = mag[1] if mag.shape[1] > 1 else np.nan
        
        df["profundidad_km"] = pd.to_numeric(
            df["profundidad_km"].astype(str).str.replace(" km", "", regex=False).str.strip(),
            errors="coerce"
        )
        
        df["fecha_local"] = pd.to_datetime(
            df["fecha_lugar"].str[:19].str.strip(),
            format="%Y-%m-%d %H:%M:%S",
            errors="coerce"
        )
        df["lugar"] = df["fecha_lugar"].str[19:].str.strip()
        df["fecha_utc"] = pd.to_datetime(df["fecha_utc"].str.strip(), errors="coerce")
        
        columnas = ["fecha_local", "fecha_utc", "lugar", "latitud", "longitud",
                    "profundidad_km", "magnitud", "tipo_magnitud"]
        return df[columnas].dropna(subset=["magnitud", "latitud"])
    except:
        return pd.DataFrame()

def scrappear_dia(fecha):
    try:
        req = ureq.Request(construir_url(fecha), headers={"User-Agent": "Mozilla/5.0"})
        with ureq.urlopen(req, timeout=15) as resp:
            html = resp.read().decode("utf-8", errors="replace")
        return parsear_pagina(html)
    except:
        return pd.DataFrame()

@st.cache_data(show_spinner=False)
def scraping_live():
    inicio = date(2026, 1, 1)
    hoy = date.today()
    frames = []
    d = inicio
    while d <= hoy:
        df_dia = scrappear_dia(d)
        if not df_dia.empty:
            frames.append(df_dia)
        d += timedelta(days=1)
        time.sleep(0.5)
    
    if not frames:
        return pd.DataFrame()
    
    df = pd.concat(frames, ignore_index=True)
    df["estado"] = df["magnitud"].apply(clasificar_magnitud)
    df["año"] = df["fecha_local"].dt.year
    df["mes"] = df["fecha_local"].dt.month
    df["dia"] = df["fecha_local"].dt.day
    df["hora"] = df["fecha_local"].dt.hour
    return df

@st.cache_data(show_spinner=False)
def asignar_comunas(df):
    url_shp = "https://raw.githubusercontent.com/niclabs/maps/master/comunas/comunas.shp"
    comunas = gpd.read_file(url_shp)
    gdf = gpd.GeoDataFrame(
        df.copy(),
        geometry=[Point(lon, lat) for lon, lat in zip(df["longitud"], df["latitud"])],
        crs="EPSG:4326"
    )
    resultado = gpd.sjoin(gdf, comunas[["NOM_COM", "REGION", "geometry"]], how="left", predicate="within")
    resultado = resultado.drop(columns=["geometry", "index_right"])
    return resultado

@st.cache_data(show_spinner=False)
def cargar_train():
    df = pd.read_csv("sismos_csn_completo_comunas.csv", parse_dates=["fecha_local", "fecha_utc"])
    df = df.dropna(subset=["NOM_COM"])
    return df

def matriz_transicion(serie_estados):
    mat = pd.DataFrame(
        np.zeros((len(ESTADOS), len(ESTADOS))),
        index=ESTADOS,
        columns=ESTADOS
    )
    estados = serie_estados.dropna().values
    for i in range(1, len(estados)):
        if estados[i] in ESTADOS and estados[i-1] in ESTADOS:
            mat.loc[estados[i-1], estados[i]] += 1
    
    totales = mat.sum(axis=1)
    for s in ESTADOS:
        if totales[s] > 0:
            mat.loc[s] /= totales[s]
    return mat

def estado_estacionario(mat):
    eigenvalores, eigenvectores = eig(mat.values.T)
    idx = np.argmin(np.abs(eigenvalores - 1.0))
    pi = np.real(eigenvectores[:, idx])
    return pd.Series(pi / pi.sum(), index=ESTADOS)

def montecarlo_temporal(mat, lam, estado_inicial, estado_objetivo, dias, n_sim, seed=42):
    rng = np.random.default_rng(seed)
    cdfs = np.cumsum(mat.values, axis=1)
    idx_ini = ESTADOS.index(estado_inicial)
    idx_obj = ESTADOS.index(estado_objetivo)
    alcanzados = 0
    
    for _ in range(n_sim):
        estado = idx_ini
        encontrado = False
        for _ in range(dias):
            for _ in range(rng.poisson(lam)):
                estado = min(int(np.searchsorted(cdfs[estado], rng.random())), len(ESTADOS) - 1)
                if estado == idx_obj:
                    encontrado = True
        if encontrado:
            alcanzados += 1
    
    return alcanzados / n_sim

def calcular_lambda_post(df):
    """Calcula la tasa de sismos por día en las 72 horas posteriores a un evento Severo o nivel 'Terremoto' (X>7)."""
    df_ordenado = df.sort_values("fecha_local")
    eventos = df_ordenado[df_ordenado["estado"].isin(["Severo", "Catastrófico"])]["fecha_local"].values
    conteos = []
    for t in eventos:
        t_fin = t + np.timedelta64(72, "h")
        replicas = df_ordenado[(df_ordenado["fecha_local"] > t) & (df_ordenado["fecha_local"] <= t_fin)]
        conteos.append(len(replicas))
    return np.mean(conteos) / 3 if conteos else 1.0

def filtrar_por_region_comuna(df, region, comuna):
    if comuna == "Toda la región":
        return df[df["REGION"] == region]
    return df[(df["REGION"] == region) & (df["NOM_COM"] == comuna)]

def preparar_datos_mensuales(df):
    df = df.copy()
    df["año_mes"] = df["fecha_local"].dt.to_period("M")
    mensual = df.groupby("año_mes").agg(
        n_sismos=("magnitud", "count"),
        magnitud_media=("magnitud", "mean"),
        magnitud_max=("magnitud", "max"),
        profundidad_med=("profundidad_km", "mean"),
    ).reset_index()
    mensual["mes"] = mensual["año_mes"].dt.month
    mensual = mensual.sort_values("año_mes")
    mensual["n_sismos_lag"] = mensual["n_sismos"].shift(1)
    mensual["magnitud_max_lag"] = mensual["magnitud_max"].shift(1)
    mensual["magnitud_media_lag"] = mensual["magnitud_media"].shift(1)
    return mensual.dropna()

# ========== INTERFAZ PRINCIPAL ==========

st.title("Predictor Sísmico Chile")
st.caption("Train: CSN 2012–2025 | Test: scraping live 2026")

with st.spinner("Cargando datos históricos..."):
    df_train = cargar_train()

with st.spinner("Scrapeando datos 2026 (hasta hoy)..."):
    df_live_raw = scraping_live()
    if not df_live_raw.empty:
        df_live = asignar_comunas(df_live_raw)
        df_live = df_live.dropna(subset=["NOM_COM"])
    else:
        df_live = pd.DataFrame()

n_live = len(df_live) if not df_live.empty else 0
st.success(f"Train: {len(df_train):,} sismos (2012–2025) | Live 2026: {n_live:,} sismos")

# Sidebar
st.sidebar.header("Selector")
regiones = sorted(df_train["REGION"].dropna().unique())
region_sel = st.sidebar.selectbox("Región", regiones)

comunas_region = sorted(df_train[df_train["REGION"] == region_sel]["NOM_COM"].dropna().unique())
opciones_comuna = ["Toda la región"] + comunas_region
comuna_sel = st.sidebar.selectbox("Comuna", opciones_comuna)

st.sidebar.divider()
estado_ini = st.sidebar.selectbox("Estado inicial", ESTADOS, index=2)
estado_obj = st.sidebar.selectbox("Estado objetivo", ESTADOS, index=3)
dias_mc = st.sidebar.slider("Días a simular", 1, 30, 7)
n_sim = st.sidebar.slider("N simulaciones", 1000, 20000, 10000, step=1000)

# Filtrar datos
df_sel = filtrar_por_region_comuna(df_train, region_sel, comuna_sel)
df_live_sel = filtrar_por_region_comuna(df_live, region_sel, comuna_sel) if not df_live.empty else pd.DataFrame()

# Umbral de calma
umbral_calma = calcular_umbral_calma(df_sel) if len(df_sel) > 1 else 72.0
st.sidebar.divider()
st.sidebar.info(
    f"**Umbral de Calma**\n\n{umbral_calma:.1f}h (media histórica de gaps en la selección actual)\n\n"
    f"Se inserta estado 'Calma' entre sismos con gap > {umbral_calma:.1f}h"
)

if len(df_sel) < 30:
    st.warning(f"Solo {len(df_sel)} registros para esta selección. El modelo puede ser poco confiable.")

# Métricas rápidas
dias_totales = (df_train["fecha_local"].max() - df_train["fecha_local"].min()).days + 1
lam_general = len(df_sel) / dias_totales if len(df_sel) > 0 else 1.0

col1, col2, col3, col4, col5 = st.columns(5)
col1.metric("Sismos (train)", f"{len(df_sel):,}")
col2.metric("Sismos (2026)", f"{len(df_live_sel):,}" if not df_live_sel.empty else "0")
col3.metric("λ/día (histórico)", f"{lam_general:.2f}")
col4.metric("Magnitud promedio", f"{df_sel['magnitud'].mean():.2f}" if len(df_sel) > 0 else "—")
col5.metric("Magnitud máxima", f"{df_sel['magnitud'].max():.1f}" if len(df_sel) > 0 else "—")

st.divider()

# Tabs
tab1, tab2, tab3, tab4 = st.tabs(["Markov", "Monte Carlo", "Réplicas", "Regresión"])

# Tab 1: Markov
with tab1:
    if len(df_sel) < 10:
        st.warning("Insuficientes datos para construir la cadena.")
    else:
        t0 = time.time()
        mat = matriz_transicion(insertar_calmas(df_sel, umbral_calma))
        ee = estado_estacionario(mat)
        t_markov = time.time() - t0

        col_grafo, col_matriz = st.columns([1, 1])

        with col_grafo:
            st.subheader("Grafo de transición")
            angulos = [np.pi/2 + 2*np.pi*k/len(ESTADOS) for k in range(len(ESTADOS))]
            pos = {ESTADOS[k]: (np.cos(angulos[k]), np.sin(angulos[k])) for k in range(len(ESTADOS))}
            
            G = nx.DiGraph()
            G.add_nodes_from(ESTADOS)
            for origen in ESTADOS:
                for destino in ESTADOS:
                    if mat.loc[origen, destino] > 0.05:
                        G.add_edge(origen, destino, weight=mat.loc[origen, destino])
            
            fig, ax = plt.subplots(figsize=(5, 5))
            nx.draw_networkx_nodes(G, pos, node_color=[COLORES[n] for n in G.nodes()],
                                   node_size=900, alpha=0.95, edgecolors="#333", linewidths=1, ax=ax)
            nx.draw_networkx_labels(G, pos, font_size=7, font_weight="bold", font_color="white", ax=ax)
            
            for origen, destino in G.edges():
                ax.add_patch(FancyArrowPatch(
                    pos[origen], pos[destino],
                    connectionstyle=f"arc3,rad={0.35 if origen == destino else 0.2}",
                    arrowstyle="->,head_width=0.2,head_length=0.4",
                    color="#444",
                    linewidth=0.8 + mat.loc[origen, destino] * 2.5,
                    alpha=0.7,
                    mutation_scale=12
                ))
            
            edge_labels = {(o, d): f"{mat.loc[o, d]:.2f}" for o, d in G.edges() if mat.loc[o, d] > 0.05}
            nx.draw_networkx_edge_labels(G, pos, edge_labels, font_size=6, ax=ax,
                bbox=dict(boxstyle="round,pad=0.15", facecolor="white", edgecolor="none", alpha=0.85))
            ax.axis("off")
            st.pyplot(fig)
            plt.close()

        with col_matriz:
            st.subheader("Matriz de transición")
            st.dataframe(mat.round(3).style.background_gradient(cmap="Blues", axis=1), height=230)
            st.caption(f"Tiempo de cálculo: {t_markov:.3f}s")
            st.subheader("Estado estacionario")
            st.dataframe(ee.to_frame("Probabilidad").T.round(4))

            st.subheader("Distribución de magnitudes")
            fig2, ax2 = plt.subplots(figsize=(5, 2.5))
            ax2.hist(df_sel["magnitud"], bins=30, color="#2196F3", edgecolor="white", linewidth=0.4)
            if not df_live_sel.empty:
                ax2.hist(df_live_sel["magnitud"], bins=20, color="#FF9800", edgecolor="white",
                         linewidth=0.4, alpha=0.7, label="2026")
                ax2.legend(fontsize=8)
            ax2.set_xlabel("Magnitud")
            ax2.set_ylabel("N° sismos")
            ax2.grid(True, alpha=0.2)
            st.pyplot(fig2)
            plt.close()

# Tab 2: Monte Carlo
with tab2:
    if len(df_sel) < 10:
        st.warning("Insuficientes datos.")
    else:
        mat = matriz_transicion(insertar_calmas(df_sel, umbral_calma))

        with st.spinner("Simulando..."):
            t0 = time.time()
            prob = montecarlo_temporal(mat, lam_general, estado_ini, estado_obj, dias_mc, n_sim)
            t_mc = time.time() - t0

        color = "#F44336" if prob > 0.5 else "#FF9800" if prob > 0.2 else "#4CAF50"
        st.markdown(
            f"<div style='background:{color}22;border-left:4px solid {color};"
            f"padding:14px 18px;border-radius:6px;margin-bottom:1.2rem'>"
            f"<span style='font-size:32px;font-weight:700;color:{color}'>{prob:.1%}</span>"
            f"<span style='color:#666;margin-left:10px'>probabilidad de alcanzar "
            f"<b>{estado_obj}</b> en <b>{dias_mc} días</b> desde <b>{estado_ini}</b>"
            f"<br><small>Tiempo: {t_mc:.2f}s — N={n_sim:,} simulaciones</small></span></div>",
            unsafe_allow_html=True
        )

        col_curva, col_comparacion = st.columns(2)
        
        with col_curva:
            st.subheader("Curva de probabilidad")
            with st.spinner("Calculando curva..."):
                t0 = time.time()
                ventanas = list(range(1, 31))
                curva = [montecarlo_temporal(mat, lam_general, estado_ini, estado_obj, d, 3000) for d in ventanas]
                t_curva = time.time() - t0
            
            fig3, ax3 = plt.subplots(figsize=(5, 3))
            ax3.plot(ventanas, curva, color=color, linewidth=2)
            ax3.axvline(dias_mc, color="#888", linestyle="--", linewidth=1)
            ax3.axhline(prob, color="#888", linestyle="--", linewidth=1)
            ax3.set_xlabel("Días")
            ax3.set_ylabel(f"P({estado_obj})")
            ax3.set_ylim(0, 1)
            ax3.grid(True, alpha=0.2)
            st.pyplot(fig3)
            plt.close()
            st.caption(f"Tiempo de cálculo: {t_curva:.2f}s")

        with col_comparacion:
            if not df_live_sel.empty and len(df_live_sel) >= 10:
                st.subheader("Train vs 2026")
                mat_live = matriz_transicion(insertar_calmas(df_live_sel, umbral_calma))
                dias_live = (df_live_sel["fecha_local"].max() - df_live_sel["fecha_local"].min()).days + 1
                lam_live = len(df_live_sel) / max(dias_live, 1)
                
                with st.spinner():
                    t0 = time.time()
                    curva_live = [montecarlo_temporal(mat_live, lam_live, estado_ini, estado_obj, d, 2000) for d in ventanas]
                    t_live = time.time() - t0
                
                fig4, ax4 = plt.subplots(figsize=(5, 3))
                ax4.plot(ventanas, curva, label="Train 2012–2025", linewidth=2)
                ax4.plot(ventanas, curva_live, label="Live 2026", linewidth=2, linestyle="--")
                ax4.set_xlabel("Días")
                ax4.set_ylabel(f"P({estado_obj})")
                ax4.set_ylim(0, 1)
                ax4.legend(fontsize=8)
                ax4.grid(True, alpha=0.2)
                st.pyplot(fig4)
                plt.close()
                st.caption(f"Tiempo de cálculo: {t_live:.2f}s")
            else:
                st.info("Sin suficientes datos 2026 para comparar en esta selección.")

# Tab 3: Réplicas
with tab3:
    st.subheader("Modelo de réplicas post-evento Severo/Terremoto")

    eventos_severos = df_sel[df_sel["estado"].isin(["Severo", "Catastrófico"])]
    n_severos = len(eventos_severos)

    if n_severos == 0:
        st.warning("No hay eventos Severos o Terremoto en esta selección.")
    else:
        lam_post = calcular_lambda_post(df_sel)
        lam_norm = lam_general

        col_a, col_b, col_c = st.columns(3)
        col_a.metric("Eventos Severo/Terremoto", n_severos)
        col_b.metric("λ post-evento (sismos/día)", f"{lam_post:.2f}")
        col_c.metric("λ normal (sismos/día)", f"{lam_norm:.2f}")

        dias_rep = st.slider("Días post-evento a simular", 1, 14, 3, key="rep_dias")
        n_rep = st.slider("N simulaciones", 1000, 10000, 5000, step=1000, key="rep_n")

        rng = np.random.default_rng(42)
        mat = matriz_transicion(insertar_calmas(df_sel, umbral_calma))
        cdfs = np.cumsum(mat.values, axis=1)
        idx_ini = ESTADOS.index("Severo")

        t0 = time.time()
        conteos_post = []
        conteos_norm = []
        
        for _ in range(n_rep):
            replicas_post = 0
            replicas_norm = 0
            for _ in range(dias_rep):
                n_post = rng.poisson(lam_post)
                n_norm = rng.poisson(lam_norm)
                
                for _ in range(n_post):
                    e = min(int(np.searchsorted(cdfs[idx_ini], rng.random())), len(ESTADOS) - 1)
                    if e >= ESTADOS.index("Fuerte"):
                        replicas_post += 1
                
                for _ in range(n_norm):
                    e = min(int(np.searchsorted(cdfs[idx_ini], rng.random())), len(ESTADOS) - 1)
                    if e >= ESTADOS.index("Fuerte"):
                        replicas_norm += 1
            
            conteos_post.append(replicas_post)
            conteos_norm.append(replicas_norm)
        
        t_rep = time.time() - t0

        col_hist, col_metricas = st.columns(2)
        
        with col_hist:
            st.subheader("Réplicas esperadas (post-evento)")
            fig5, ax5 = plt.subplots(figsize=(5, 3))
            max_val = max(max(conteos_post), max(conteos_norm), 1)
            bins = range(0, max_val + 2)
            ax5.hist(conteos_post, bins=bins, alpha=0.7, label="Post-evento", color="#F44336", density=True)
            ax5.hist(conteos_norm, bins=bins, alpha=0.7, label="Normal", color="#2196F3", density=True)
            ax5.set_xlabel("Réplicas Fuerte+ en ventana")
            ax5.set_ylabel("Densidad")
            ax5.legend(fontsize=8)
            ax5.grid(True, alpha=0.2)
            st.pyplot(fig5)
            plt.close()
            st.caption(f"Tiempo: {t_rep:.2f}s — N={n_rep:,} simulaciones")

        with col_metricas:
            media_post = np.mean(conteos_post)
            media_norm = np.mean(conteos_norm)
            prob_al_menos_1 = np.mean(np.array(conteos_post) >= 1)
            
            st.metric("Réplicas Fuerte+ esperadas (post-evento)", f"{media_post:.2f}")
            st.metric("Réplicas Fuerte+ esperadas (normal)", f"{media_norm:.2f}")
            st.metric("P(al menos 1 réplica Fuerte+)", f"{prob_al_menos_1:.1%}")

            st.subheader("Eventos Severo/Terremoto históricos")
            st.dataframe(
                eventos_severos[["fecha_local", "lugar", "magnitud", "estado"]]
                .sort_values("magnitud", ascending=False)
                .head(10)
                .reset_index(drop=True)
            )

# Tab 4: Regresión
with tab4:
    st.subheader("Regresión lineal — Magnitud media mensual")

    features = ["mes", "profundidad_med", "n_sismos_lag", "magnitud_max_lag", "magnitud_media_lag"]
    target = "magnitud_media"

    mensual_train = preparar_datos_mensuales(df_sel)

    if len(mensual_train) < 3:
        st.warning("Insuficientes meses de datos para la regresión.")
    else:
        t0 = time.time()
        lr = LinearRegression()
        lr.fit(mensual_train[features].values, mensual_train[target].values)
        y_train = mensual_train[target].values
        y_train_pred = lr.predict(mensual_train[features].values)
        t_reg = time.time() - t0

        col_r1, col_r2, col_r3, col_r4 = st.columns(4)
        col_r1.metric("R² (train)", f"{r2_score(y_train, y_train_pred):.3f}")
        col_r2.metric("MSE (train)", f"{mean_squared_error(y_train, y_train_pred):.4f}")
        col_r3.metric("MAE (train)", f"{mean_absolute_error(y_train, y_train_pred):.4f}")
        col_r4.metric("Tiempo", f"{t_reg:.3f}s")

        if not df_live_sel.empty:
            mensual_live = preparar_datos_mensuales(df_live_sel)
            if len(mensual_live) >= 2:
                y_test = mensual_live[target].values
                y_test_pred = lr.predict(mensual_live[features].values)
                col_t1, col_t2, col_t3 = st.columns(3)
                col_t1.metric("R² (test 2026)", f"{r2_score(y_test, y_test_pred):.3f}")
                col_t2.metric("MSE (test 2026)", f"{mean_squared_error(y_test, y_test_pred):.4f}")
                col_t3.metric("MAE (test 2026)", f"{mean_absolute_error(y_test, y_test_pred):.4f}")

        fig6, ax6 = plt.subplots(figsize=(11, 3))
        meses_label = [str(p) for p in mensual_train["año_mes"]]
        ax6.plot(meses_label, y_train, label="Real (train)", marker="o", linewidth=1.5, markersize=4)
        ax6.plot(meses_label, y_train_pred, label="Predicho (train)", marker="x", linestyle="--", linewidth=1.5)
        
        if not df_live_sel.empty and len(mensual_live) >= 2:
            meses_live = [str(p) for p in mensual_live["año_mes"]]
            ax6.plot(meses_live, y_test, label="Real (2026)", marker="o", color="#FF9800", linewidth=1.5, markersize=4)
            ax6.plot(meses_live, y_test_pred, label="Predicho (2026)", marker="x", color="#F44336", linestyle="--", linewidth=1.5)
        
        ax6.set_ylabel("Magnitud media")
        step = max(1, len(meses_label) // 12)
        ax6.set_xticks(range(0, len(meses_label), step))
        ax6.set_xticklabels(meses_label[::step], rotation=45, ha="right", fontsize=7)
        ax6.legend(fontsize=8)
        ax6.grid(True, alpha=0.2)
        st.pyplot(fig6)
        plt.close()

        st.subheader("Coeficientes del modelo")
        coef_df = pd.DataFrame({"Variable": features, "Coeficiente": lr.coef_}).set_index("Variable")
        st.dataframe(coef_df.round(5))