import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns

# ============================================
# 1. FUNCIÓN PARA NORMALIZAR NOMBRES DE ESCUELAS
# ============================================

def normalizar_nombre_escuela(nombre):
    """
    Normaliza nombres de escuelas:
    - Convierte a minúsculas
    - Elimina acentos
    - Elimina espacios extras
    - Capitaliza correctamente
    - Corrige nombres específicos
    """
    if pd.isna(nombre):
        return nombre
    
    # Convertir a string y minúsculas
    nombre = str(nombre).lower().strip()
    
    # Reemplazar caracteres con acentos
    reemplazos = {
        'á': 'a', 'é': 'e', 'í': 'i', 'ó': 'o', 'ú': 'u',
        'ñ': 'n', 'ü': 'u'
    }
    for acento, sin_acento in reemplazos.items():
        nombre = nombre.replace(acento, sin_acento)
    
    # Eliminar múltiples espacios
    nombre = ' '.join(nombre.split())
    
    # Capitalizar primeras letras de cada palabra
    nombre = nombre.title()
    
    # Correcciones específicas para nombres comunes
    correcciones = {
        'Malaquias Concha': 'Malaquías Concha',
        'Poeta Oscar Castro': 'Poeta Óscar Castro',
        'Julio Montt Salamanca': 'Julio Montt Salamanca',
        'Fray Camilo Henriquez': 'Fray Camilo Henríquez',
        'Su Santidad Juan Xiii': 'Su Santidad Juan XIII',
        'La Araucania': 'La Araucanía'
    }
    
    return correcciones.get(nombre, nombre)


# ============================================
# 2. FUNCIÓN PARA NORMALIZAR COORDENADAS
# ============================================

def normalizar_coordenada(coord):
    """
    Convierte coordenadas de formato entero a grados decimales
    Ejemplo: -3352762 -> -33.52762
    """
    if pd.isna(coord):
        return None
    try:
        coord_int = int(coord)
        if abs(coord_int) > 1000:
            return coord_int / 100_000
        return float(coord)
    except:
        return None


# ============================================
# 3. CARGAR DATOS 2025
# ============================================

print("=" * 50)
print("CARGANDO DATOS 2025")
print("=" * 50)

xls = pd.ExcelFile('Base datos entiornos alimentarios 2024-2025.xlsx')
df_2025_raw = pd.read_excel(xls, sheet_name='2025')

# Normalizar nombres de escuelas (columna B, índice 1)
df_2025_raw.iloc[:, 1] = df_2025_raw.iloc[:, 1].apply(normalizar_nombre_escuela)

print(f"Dataset 2025: {len(df_2025_raw)} registros")
print(f"Escuelas únicas: {df_2025_raw.iloc[:, 1].nunique()}")


# ============================================
# 4. IDENTIFICAR COLUMNAS DE DISPONIBILIDAD
# ============================================

cols_disponibilidad = [col for col in df_2025_raw.columns if col.startswith('ds_res_')]
print(f"\nColumnas de disponibilidad: {len(cols_disponibilidad)}")
print(f"Ejemplos: {cols_disponibilidad[:5]}")


# ============================================
# 5. EXTRAER TODOS LOS DATOS
# ============================================

def extraer_datos_2025(df_raw):
    """Extrae datos de disponibilidad, coordenadas y notas para 2025"""
    df_disp = pd.DataFrame()
    
    # Datos básicos
    df_disp['categoria'] = df_raw.iloc[:, 0].astype(str)
    df_disp['escuela'] = df_raw.iloc[:, 1].astype(str)
    df_disp['anio'] = 2025
    df_disp['nota'] = df_raw.iloc[:, 4].astype(str) if df_raw.shape[1] > 4 else ''
    
    # Coordenadas de la escuela (columnas C y D)
    df_disp['lat_escuela'] = pd.to_numeric(df_raw.iloc[:, 2], errors='coerce')
    df_disp['lon_escuela'] = pd.to_numeric(df_raw.iloc[:, 3], errors='coerce')
    
    # Coordenadas del local (columnas F y G)
    if df_raw.shape[1] > 5:
        df_disp['lat_local'] = pd.to_numeric(df_raw.iloc[:, 5], errors='coerce')
        df_disp['lon_local'] = pd.to_numeric(df_raw.iloc[:, 6], errors='coerce')
    else:
        df_disp['lat_local'] = None
        df_disp['lon_local'] = None
    
    # Datos de disponibilidad de alimentos
    for col in cols_disponibilidad:
        if col in df_raw.columns:
            df_disp[col] = pd.to_numeric(df_raw[col], errors='coerce').fillna(0)
    
    return df_disp

df = extraer_datos_2025(df_2025_raw)
print(f"\nTotal registros extraídos: {len(df)}")


# ============================================
# 6. DEFINIR ALIMENTOS SALUDABLES Y NO SALUDABLES
# ============================================

# Nombres base de los alimentos
saludables_base = [
    'frut', 'verd', 'leg', 'pesc_fres', 'huev', 'ag', 'jugo', 'lech',
    'yog', 'quesofr', 'sand', 'pan', 'ag_sab', 'nect'
]

no_saludables_base = [
    'cer', 'hel', 'tecaf', 'cer_des', 'beb', 'postre', 'snack_gr'
]

# Prefijos posibles en 2025
prefijos = ['ds_res_d_', 'ds_res_o_', 'ds_res_c_']

def encontrar_columnas(nombres_base):
    """Encuentra las columnas reales que coinciden con los nombres base"""
    columnas = []
    for base in nombres_base:
        for prefijo in prefijos:
            col_name = f"{prefijo}{base}"
            if col_name in df.columns:
                columnas.append(col_name)
                break
    return columnas

saludables_cols = encontrar_columnas(saludables_base)
no_saludables_cols = encontrar_columnas(no_saludables_base)

print(f"\n📋 CLASIFICACIÓN DE ALIMENTOS:")
print(f"  Saludables encontrados: {len(saludables_cols)}")
print(f"  No saludables encontrados: {len(no_saludables_cols)}")
if saludables_cols:
    print(f"  Ejemplos saludables: {saludables_cols[:3]}")
if no_saludables_cols:
    print(f"  Ejemplos no saludables: {no_saludables_cols[:3]}")


# ============================================
# 7. CALCULAR MÉTRICAS DE SALUDABILIDAD
# ============================================

# Calcular totales
df['total_saludable'] = df[saludables_cols].sum(axis=1) if saludables_cols else 0
df['total_no_saludable'] = df[no_saludables_cols].sum(axis=1) if no_saludables_cols else 0
df['total_items'] = df['total_saludable'] + df['total_no_saludable']

# Calcular porcentaje saludable
df['porcentaje_saludable'] = np.where(
    df['total_items'] > 0,
    (df['total_saludable'] / df['total_items']) * 100,
    np.nan
)

# Clasificar (saludable si >= 50%)
df['es_saludable'] = np.where(
    df['porcentaje_saludable'] >= 50, 1,
    np.where(df['porcentaje_saludable'] < 50, 0, np.nan)
)

print(f"\n📈 RESULTADOS DE CLASIFICACIÓN:")
print(f"  Registros con datos de inventario: {df['total_items'].notna().sum()}")
print(f"  Saludables (>50%): {(df['es_saludable'] == 1).sum()}")
print(f"  No saludables (<50%): {(df['es_saludable'] == 0).sum()}")
print(f"  Sin datos suficientes: {df['es_saludable'].isna().sum()}")


# ============================================
# 8. NORMALIZAR COORDENADAS
# ============================================

# Usar coordenadas del local si existen, si no usar las de la escuela
df['lat'] = df.apply(
    lambda row: normalizar_coordenada(row['lat_local']) if pd.notna(row.get('lat_local')) 
    else normalizar_coordenada(row['lat_escuela']), axis=1
)
df['lon'] = df.apply(
    lambda row: normalizar_coordenada(row['lon_local']) if pd.notna(row.get('lon_local')) 
    else normalizar_coordenada(row['lon_escuela']), axis=1
)

print(f"\n📍 COORDENADAS:")
print(f"  Coordenadas válidas: {df['lat'].notna().sum()}")
print(f"  Rango latitud: {df['lat'].min():.6f} a {df['lat'].max():.6f}")
print(f"  Rango longitud: {df['lon'].min():.6f} a {df['lon'].max():.6f}")


# ============================================
# 9. FILTRAR PUNTOS DE VENTA (NO INSTITUCIONALES)
# ============================================

df_locales = df[
    ~df['categoria'].str.lower().isin(['institucional'])
].copy()
df_locales = df_locales.dropna(subset=['lat', 'lon'])

print(f"\n🏪 PUNTOS DE VENTA 2025:")
print(f"  Total puntos de venta: {len(df_locales)}")
print(f"  Con datos de inventario: {df_locales['total_items'].notna().sum()}")
print(f"  Saludables: {(df_locales['es_saludable'] == 1).sum()}")
print(f"  No saludables: {(df_locales['es_saludable'] == 0).sum()}")
print(f"  Sin clasificar: {df_locales['es_saludable'].isna().sum()}")


# ============================================
# 10. ANÁLISIS POR ESCUELA
# ============================================

resumen_escuela = df_locales.groupby('escuela').agg(
    total_puntos=('es_saludable', 'count'),
    puntos_saludables=('es_saludable', lambda x: (x == 1).sum()),
    puntos_no_saludables=('es_saludable', lambda x: (x == 0).sum()),
    promedio_porcentaje=('porcentaje_saludable', 'mean')
).reset_index()

resumen_escuela['porcentaje_saludable'] = np.where(
    resumen_escuela['total_puntos'] > 0,
    (resumen_escuela['puntos_saludables'] / resumen_escuela['total_puntos']) * 100,
    np.nan
)

# Agregar coordenadas de las escuelas
coords_escuela = df[df['categoria'] == 'institucional'][['escuela', 'lat', 'lon']].drop_duplicates()
resumen_escuela = resumen_escuela.merge(coords_escuela, on='escuela', how='left')

print(f"\n🏫 ESCUELAS 2025:")
print(f"  Escuelas con puntos en entorno: {len(resumen_escuela)}")
print(f"  Promedio puntos por escuela: {resumen_escuela['total_puntos'].mean():.1f}")
print(f"  Promedio % puntos saludables: {resumen_escuela['porcentaje_saludable'].mean():.1f}%")


# ============================================
# 11. LISTADO DE ESCUELAS (VERIFICAR NORMALIZACIÓN)
# ============================================

print("\n📋 ESCUELAS ENCONTRADAS:")
for escuela in sorted(resumen_escuela['escuela'].unique()):
    datos = resumen_escuela[resumen_escuela['escuela'] == escuela].iloc[0]
    print(f"  • {escuela}: {datos['total_puntos']} puntos, {datos['puntos_saludables']} saludables ({datos['porcentaje_saludable']:.0f}%)")


# ============================================
# 12. EXPORTAR RESULTADOS
# ============================================

df.to_csv('analisis_2025_completo.csv', index=False, encoding='utf-8-sig')
resumen_escuela.to_csv('resumen_escuelas_2025.csv', index=False, encoding='utf-8-sig')

# Lista de puntos saludables
puntos_saludables = df[df['es_saludable'] == 1].copy()
if len(puntos_saludables) > 0:
    puntos_saludables[['categoria', 'escuela', 'lat', 'lon', 'total_saludable', 
                       'total_no_saludable', 'porcentaje_saludable', 'nota']].to_csv(
                       'puntos_saludables_2025.csv', index=False, encoding='utf-8-sig')
    print(f"\n✅ Puntos saludables guardados: {len(puntos_saludables)}")

print("\n✅ Archivos guardados:")
print("  - analisis_2025_completo.csv")
print("  - resumen_escuelas_2025.csv")
if len(puntos_saludables) > 0:
    print("  - puntos_saludables_2025.csv")


# ============================================
# 13. GRÁFICOS
# ============================================

print("\n" + "=" * 50)
print("GENERANDO GRÁFICOS")
print("=" * 50)

plt.style.use('seaborn-v0_8-darkgrid')
sns.set_palette("Set2")

# Gráfico 1: Distribución del porcentaje saludable
plt.figure(figsize=(10, 6))
datos = df_locales['porcentaje_saludable'].dropna()
if len(datos) > 0:
    sns.histplot(datos, bins=20, kde=True, color='green', alpha=0.6)
    plt.axvline(50, color='red', linestyle='--', linewidth=2, label='Umbral 50%')
    plt.title('Distribución del porcentaje de inventario saludable (2025)', fontsize=14)
    plt.xlabel('Porcentaje saludable (%)', fontsize=12)
    plt.ylabel('Número de puntos de venta', fontsize=12)
    plt.legend()
    plt.tight_layout()
    plt.savefig('1_distribucion_saludabilidad_2025.png', dpi=300)
    plt.show()
    print("✅ Gráfico 1 guardado: 1_distribucion_saludabilidad_2025.png")
else:
    print("⚠️ No hay datos para el gráfico de distribución")

# Gráfico 2: Resumen general (saludables vs no saludables)
plt.figure(figsize=(8, 5))
categorias = ['Saludables (≥50%)', 'No saludables (<50%)']
valores = [(df_locales['es_saludable'] == 1).sum(), (df_locales['es_saludable'] == 0).sum()]
colores = ['#2ecc71', '#e74c3c']
bars = plt.bar(categorias, valores, color=colores)
plt.title('Puntos de venta saludables vs no saludables (2025)', fontsize=14)
plt.ylabel('Número de puntos', fontsize=12)
for bar, val in zip(bars, valores):
    plt.text(bar.get_x() + bar.get_width()/2, bar.get_height() + 0.5, str(val), ha='center', va='bottom')
plt.tight_layout()
plt.savefig('2_resumen_general_2025.png', dpi=300)
plt.show()
print("✅ Gráfico 2 guardado: 2_resumen_general_2025.png")

# Gráfico 3: Top 10 escuelas con mejor entorno
top_escuelas = resumen_escuela[resumen_escuela['total_puntos'] >= 3].sort_values('porcentaje_saludable', ascending=False).head(10)
if len(top_escuelas) > 0:
    plt.figure(figsize=(12, 6))
    colors = ['#2ecc71' if p >= 50 else '#f39c12' for p in top_escuelas['porcentaje_saludable']]
    bars = plt.barh(range(len(top_escuelas)), top_escuelas['porcentaje_saludable'], color=colors)
    plt.yticks(range(len(top_escuelas)), top_escuelas['escuela'])
    plt.xlabel('Porcentaje de puntos saludables en el entorno (%)', fontsize=12)
    plt.title('Top 10 escuelas con entorno más saludable (2025)', fontsize=14)
    plt.axvline(50, color='red', linestyle='--', alpha=0.7, linewidth=2, label='Umbral 50%')
    plt.gca().invert_yaxis()
    plt.legend()
    
    # Agregar etiquetas con los valores
    for i, (_, row) in enumerate(top_escuelas.iterrows()):
        plt.text(row['porcentaje_saludable'] + 1, i, f"{row['porcentaje_saludable']:.0f}% ({row['total_puntos']} pts)", va='center')
    
    plt.tight_layout()
    plt.savefig('3_top_escuelas_2025.png', dpi=300)
    plt.show()
    print("✅ Gráfico 3 guardado: 3_top_escuelas_2025.png")
else:
    print("⚠️ No hay suficientes escuelas para el top 10")

# Gráfico 4: Mapa de puntos de venta
plt.figure(figsize=(12, 10))
saludable_plot = df_locales[df_locales['es_saludable'] == 1]
no_saludable_plot = df_locales[df_locales['es_saludable'] == 0]
sin_datos = df_locales[df_locales['es_saludable'].isna()]

if len(saludable_plot) > 0:
    plt.scatter(saludable_plot['lon'], saludable_plot['lat'], 
                c='green', alpha=0.6, s=50, label='Saludable (≥50%)', edgecolors='white', linewidth=0.5)
if len(no_saludable_plot) > 0:
    plt.scatter(no_saludable_plot['lon'], no_saludable_plot['lat'], 
                c='red', alpha=0.6, s=50, label='No saludable (<50%)', edgecolors='white', linewidth=0.5)
if len(sin_datos) > 0:
    plt.scatter(sin_datos['lon'], sin_datos['lat'], 
                c='gray', alpha=0.3, s=30, label='Sin datos suficientes')

plt.xlabel('Longitud', fontsize=12)
plt.ylabel('Latitud', fontsize=12)
plt.title('Ubicación de puntos de venta según saludabilidad (2025)', fontsize=14)
plt.legend()
plt.tight_layout()
plt.savefig('4_mapa_saludabilidad_2025.png', dpi=300)
plt.show()
print("✅ Gráfico 4 guardado: 4_mapa_saludabilidad_2025.png")

# Gráfico 5: Comparación por categoría de local
plt.figure(figsize=(10, 6))
categoria_counts = df_locales['categoria'].value_counts().head(10)
sns.barplot(x=categoria_counts.values, y=categoria_counts.index, palette='viridis')
plt.xlabel('Cantidad de puntos de venta', fontsize=12)
plt.ylabel('Categoría', fontsize=12)
plt.title('Top 10 categorías de puntos de venta (2025)', fontsize=14)
plt.tight_layout()
plt.savefig('5_categorias_local_2025.png', dpi=300)
plt.show()
print("✅ Gráfico 5 guardado: 5_categorias_local_2025.png")


# ============================================
# 14. ESTADÍSTICAS FINALES
# ============================================

print("\n" + "=" * 50)
print("ESTADÍSTICAS FINALES 2025")
print("=" * 50)

print(f"\n📊 TOTALES GENERALES:")
print(f"  • Puntos de venta totales: {len(df_locales)}")
print(f"  • Saludables (≥50%): {(df_locales['es_saludable'] == 1).sum()} ({(df_locales['es_saludable'] == 1).sum() / len(df_locales) * 100:.1f}%)")
print(f"  • No saludables (<50%): {(df_locales['es_saludable'] == 0).sum()} ({(df_locales['es_saludable'] == 0).sum() / len(df_locales) * 100:.1f}%)")
print(f"  • Sin clasificar: {df_locales['es_saludable'].isna().sum()}")
print(f"  • Promedio variedad saludable: {df_locales['total_saludable'].mean():.1f} items")
print(f"  • Promedio variedad no saludable: {df_locales['total_no_saludable'].mean():.1f} items")

print(f"\n🏫 POR ESCUELA:")
print(f"  • Escuelas con puntos en entorno: {len(resumen_escuela)}")
print(f"  • Promedio puntos por escuela: {resumen_escuela['total_puntos'].mean():.1f}")
print(f"  • Promedio % puntos saludables: {resumen_escuela['porcentaje_saludable'].mean():.1f}%")
print(f"  • Escuela con más puntos: {resumen_escuela.loc[resumen_escuela['total_puntos'].idxmax(), 'escuela']} ({resumen_escuela['total_puntos'].max()} puntos)")
print(f"  • Escuela con mayor % saludable: {resumen_escuela.loc[resumen_escuela['porcentaje_saludable'].idxmax(), 'escuela']} ({resumen_escuela['porcentaje_saludable'].max():.0f}%)")

print(f"\n📈 CATEGORÍAS MÁS COMUNES:")
for cat, count in df_locales['categoria'].value_counts().head(5).items():
    print(f"  • {cat}: {count} puntos")

print("\n" + "=" * 50)
print("✅ ANÁLISIS COMPLETADO EXITOSAMENTE")
print("=" * 50)