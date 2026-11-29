import pandas as pd
import re

# ============================================
# 1. FUNCIÓN PARA FORMATEAR COORDENADAS
# ============================================

def formatear_coordenada(coord):
    """
    Convierte coordenada en formato entero a grados decimales
    Ejemplo: -3352762 -> -33.52762
    """
    if pd.isna(coord):
        return None
    
    # Convertir a entero y luego a string
    coord_str = str(int(coord))
    
    # Verificar si tiene signo
    if coord_str.startswith('-'):
        signo = '-'
        coord_str = coord_str[1:]
    else:
        signo = ''
    
    # Si tiene 7 dígitos (como en el ejemplo -3352762)
    if len(coord_str) == 7:
        # Tomar primeros 2 dígitos como parte entera
        parte_entera = coord_str[:2]
        # El resto (5 dígitos) son decimales
        parte_decimal = coord_str[2:]
        resultado = f"{signo}{parte_entera}.{parte_decimal}"
        return float(resultado)
    # Si tiene 8 dígitos (como -33494037)
    elif len(coord_str) == 8:
        # Tomar primeros 2 dígitos como parte entera
        parte_entera = coord_str[:2]
        # El resto (6 dígitos) son decimales
        parte_decimal = coord_str[2:]
        resultado = f"{signo}{parte_entera}.{parte_decimal}"
        return float(resultado)
    else:
        # Si ya está en formato decimal o tiene otro formato
        return float(f"{signo}{coord_str}")


# ============================================
# 2. FUNCIÓN PARA PROCESAR NOTAS
# ============================================

def procesar_nota(texto):
    """
    Extrae información de la nota:
    - estado_abierto: 1 si está abierto, 0 si está cerrado
    - direccion: dirección del local
    - tipo_local: tipo de establecimiento
    - nombre_local: nombre del local
    - nota_limpia: nota sin números de identificación
    """
    if not isinstance(texto, str) or texto.strip() == '':
        return {
            'estado_abierto': 1,
            'direccion': None,
            'tipo_local': None,
            'nombre_local': None,
            'nota_limpia': texto if isinstance(texto, str) else ''
        }
    
    texto_lower = texto.lower()
    texto_original = texto
    
    resultado = {}
    
    # 1. ESTADO (1 = abierto, 0 = cerrado)
    palabras_cerrado = ['cerrado', 'cerrada', 'cerro', 'closed']
    resultado['estado_abierto'] = 0 if any(p in texto_lower for p in palabras_cerrado) else 1
    
    # 2. DIRECCIÓN
    resultado['direccion'] = None
    
    # Patrones comunes de direcciones
    patrones_direccion = [
        # Calle con número (ej: "coronel 7844")
        (r'([a-záéíóúñ\s]+?)\s+(\d{3,5})', 2),
        # Con esquina (ej: "juan meyer esquina con coronel")
        (r'([a-záéíóúñ\s]+?)\s+esquina\s+con\s+([a-záéíóúñ\s]+)', 2),
        # Calle conocida con número
        (r'(coronel|valdivia|tome|linquen|linares|parral|juan meyer|san gregorio|angol|osorno|quilpue|petorca|cardenal|victor domingo silva|arturo gonzalez|sierra bella|mateo toro|padre mariano|pedro alarcon|las industrias|vecinal|departamental|armando moock)\s+(\d{3,5})', 2),
    ]
    
    for patron, num_grupos in patrones_direccion:
        match = re.search(patron, texto_lower)
        if match:
            if num_grupos == 2:
                calle = match.group(1).strip().title()
                numero = match.group(2).strip()
                resultado['direccion'] = f"{calle} {numero}"
                break
    
    # 3. TIPO DE LOCAL
    tipos = [
        'almacen', 'botilleria', 'carniceria', 'panaderia', 'verduleria',
        'amasanderia', 'minimarket', 'kiosco', 'feria', 'restaurant',
        'sushi', 'comida rapida', 'pollo', 'cevicheria', 'heladeria',
        'fiambreria', 'pasteleria', 'distribuidora', 'mayorista',
        'panificadora', 'tostaduria', 'marisqueria', 'bazar', 'paqueteria',
        'minimercado', 'carnes', 'frutas', 'verduras', 'casa particular'
    ]
    
    resultado['tipo_local'] = None
    for tipo in tipos:
        if tipo in texto_lower:
            resultado['tipo_local'] = tipo
            break
    
    # 4. NOMBRE DEL LOCAL
    resultado['nombre_local'] = None
    
    # Buscar después del tipo
    if resultado['tipo_local']:
        patron = rf'{re.escape(resultado["tipo_local"])}\s+([a-záéíóúñ\s]+?)(?:\.|,|cerrado|\(|$|\))'
        match = re.search(patron, texto_lower)
        if match:
            nombre_candidato = match.group(1).strip()
            if nombre_candidato and not any(p in nombre_candidato for p in ['sin nombre', 's/n', 'cerrado']):
                resultado['nombre_local'] = nombre_candidato.title()
    
    # Buscar entre comillas
    if not resultado['nombre_local']:
        match = re.search(r'"([^"]+)"', texto_original)
        if match:
            resultado['nombre_local'] = match.group(1).title()
    
    # Buscar después de "don" o "doña"
    if not resultado['nombre_local']:
        match = re.search(r'(don|doña)\s+([a-záéíóúñ]+)', texto_lower)
        if match:
            resultado['nombre_local'] = f"{match.group(1).title()} {match.group(2).title()}"
    
    # 5. NOTA LIMPIA (sin números de identificación al inicio)
    resultado['nota_limpia'] = re.sub(r'^\(?\d+\)?\s*', '', texto_original)
    
    return resultado


# ============================================
# 3. CARGAR DATOS
# ============================================

print("Cargando archivo Excel...")
xls = pd.ExcelFile('Base datos entiornos alimentarios 2024-2025.xlsx')
df_2024 = pd.read_excel(xls, sheet_name='2024')
df_2025 = pd.read_excel(xls, sheet_name='2025')


# ============================================
# 4. PROCESAR HOJA 2024
# ============================================

print("\n=== PROCESANDO HOJA 2024 ===")

# Extraer columnas básicas
df_2024['categoria'] = df_2024.iloc[:, 0]
df_2024['escuela'] = df_2024.iloc[:, 1]
df_2024['lat_raw'] = df_2024.iloc[:, 2]
df_2024['lon_raw'] = df_2024.iloc[:, 3]
df_2024['nota'] = df_2024.iloc[:, 4]

# Formatear coordenadas
df_2024['lat'] = df_2024['lat_raw'].apply(formatear_coordenada)
df_2024['lon'] = df_2024['lon_raw'].apply(formatear_coordenada)

# Procesar notas
print("Procesando notas...")
info_2024 = df_2024['nota'].apply(procesar_nota).apply(pd.Series)
df_2024 = pd.concat([df_2024, info_2024], axis=1)

# Agregar año
df_2024['anio'] = 2024

print(f"Filas procesadas: {len(df_2024)}")
print(f"Coordenadas válidas: {df_2024['lat'].notna().sum()}")


# ============================================
# 5. PROCESAR HOJA 2025
# ============================================

print("\n=== PROCESANDO HOJA 2025 ===")

# Extraer columnas básicas
df_2025['categoria'] = df_2025.iloc[:, 0]
df_2025['escuela'] = df_2025.iloc[:, 1]
df_2025['lat_raw'] = df_2025.iloc[:, 2]
df_2025['lon_raw'] = df_2025.iloc[:, 3]
df_2025['nota'] = df_2025.iloc[:, 4]

# Formatear coordenadas
df_2025['lat'] = df_2025['lat_raw'].apply(formatear_coordenada)
df_2025['lon'] = df_2025['lon_raw'].apply(formatear_coordenada)

# Procesar notas
print("Procesando notas...")
info_2025 = df_2025['nota'].apply(procesar_nota).apply(pd.Series)
df_2025 = pd.concat([df_2025, info_2025], axis=1)

# Agregar año
df_2025['anio'] = 2025

print(f"Filas procesadas: {len(df_2025)}")
print(f"Coordenadas válidas: {df_2025['lat'].notna().sum()}")


# ============================================
# 6. UNIFICAR AMBAS HOJAS
# ============================================

print("\n=== UNIFICANDO DATOS ===")

# Seleccionar columnas finales
columnas_finales = [
    'anio',
    'categoria',
    'escuela',
    'lat',
    'lon',
    'estado_abierto',
    'direccion',
    'tipo_local',
    'nombre_local',
    'nota_limpia'
]

# Asegurar que todas las columnas existan
for col in columnas_finales:
    if col not in df_2024.columns:
        df_2024[col] = None
    if col not in df_2025.columns:
        df_2025[col] = None

# Concatenar
df_final = pd.concat([df_2024[columnas_finales], df_2025[columnas_finales]], ignore_index=True)

# Ordenar
df_final = df_final.sort_values(['anio', 'categoria', 'escuela']).reset_index(drop=True)

print(f"Total de registros: {len(df_final)}")


# ============================================
# 7. ESTADÍSTICAS Y VERIFICACIÓN
# ============================================

print("\n=== ESTADÍSTICAS ===")

print(f"\nRegistros por año:")
print(df_final['anio'].value_counts().sort_index())

print(f"\nRegistros por categoría:")
print(df_final['categoria'].value_counts())

print(f"\nEstado (1=abierto, 0=cerrado):")
print(f"  Abiertos: {(df_final['estado_abierto'] == 1).sum()}")
print(f"  Cerrados: {(df_final['estado_abierto'] == 0).sum()}")
print(f"  Sin info: {df_final['estado_abierto'].isna().sum()}")

print(f"\nTipos de local más comunes:")
print(df_final['tipo_local'].value_counts().head(10))

print(f"\nCoordenadas válidas: {df_final['lat'].notna().sum()}")
print(f"Rango latitud: {df_final['lat'].min():.6f} a {df_final['lat'].max():.6f}")
print(f"Rango longitud: {df_final['lon'].min():.6f} a {df_final['lon'].max():.6f}")


# ============================================
# 8. GUARDAR RESULTADOS
# ============================================

print("\n=== GUARDANDO ARCHIVOS ===")

# Guardar dataframes individuales
df_2024.to_excel('Base_datos_2024_procesada.xlsx', index=False)
df_2025.to_excel('Base_datos_2025_procesada.xlsx', index=False)

# Guardar dataset unificado
df_final.to_csv('entorno_alimentario_final.csv', index=False, encoding='utf-8-sig')
df_final.to_excel('entorno_alimentario_final.xlsx', index=False)

print("✅ Archivos guardados:")
print("  - Base_datos_2024_procesada.xlsx")
print("  - Base_datos_2025_procesada.xlsx")
print("  - entorno_alimentario_final.csv")
print("  - entorno_alimentario_final.xlsx")


# ============================================
# 9. MOSTRAR EJEMPLOS
# ============================================

print("\n=== EJEMPLOS DE DATOS PROCESADOS ===\n")

# Mostrar algunos ejemplos
for i in range(min(10, len(df_final))):
    row = df_final.iloc[i]
    print(f"--- REGISTRO {i+1} ---")
    print(f"Año: {row['anio']}")
    print(f"Categoría: {row['categoria']}")
    print(f"Escuela: {row['escuela']}")
    print(f"Coordenadas: ({row['lat']:.6f}, {row['lon']:.6f})")
    print(f"Estado: {'Abierto' if row['estado_abierto'] == 1 else 'Cerrado' if row['estado_abierto'] == 0 else 'Sin info'}")
    print(f"Dirección: {row['direccion']}")
    print(f"Tipo: {row['tipo_local']}")
    print(f"Nombre: {row['nombre_local']}")
    print(f"Nota original: {row['nota_limpia'][:80]}...")
    print()


# ============================================
# 10. RESUMEN DE COLUMNAS
# ============================================

print("\n=== RESUMEN DE COLUMNAS FINALES ===")
resumen_columnas = pd.DataFrame({
    'columna': columnas_finales,
    'descripcion': [
        'Año del censo (2024 o 2025)',
        'Categoría (institucional, abastecimiento, restauracion, via publica)',
        'Nombre de la escuela asociada',
        'Latitud en grados decimales',
        'Longitud en grados decimales',
        'Estado durante censo: 1=abierto, 0=cerrado',
        'Dirección extraída de la nota',
        'Tipo de establecimiento (almacén, botilleria, etc.)',
        'Nombre del local (si está disponible)',
        'Nota limpia sin números de identificación'
    ],
    'valores_nulos': df_final[columnas_finales].isna().sum().tolist()
})

print(resumen_columnas)

print("\n✅ PROCESAMIENTO COMPLETADO EXITOSAMENTE")