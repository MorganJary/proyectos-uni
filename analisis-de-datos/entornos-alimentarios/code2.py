import pandas as pd
import requests
import time
from typing import Optional, Dict, List

# ============================================
# 1. CONFIGURACIÓN - SIN API KEY NECESARIA
# ============================================

# Endpoints públicos de Overpass API (alterna si uno está saturado)
OVER_PASS_ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.openstreetmap.ru/api/interpreter"
]

# ============================================
# 2. FUNCIÓN PARA BUSCAR LOCALES EN OPENSTREETMAP
# ============================================

def buscar_locales_osm(lat: float, lon: float, radio_metros: int = 50) -> Dict:
    """
    Busca locales comerciales en OpenStreetMap cerca de las coordenadas dadas.
    Usa Overpass API - completamente gratuito, sin API key.
    
    Args:
        lat: Latitud
        lon: Longitud
        radio_metros: Radio de búsqueda en metros
    
    Returns:
        Diccionario con resultados
    """
    if pd.isna(lat) or pd.isna(lon):
        return {
            'osm_valido': None,
            'osm_locales': None,
            'osm_error': 'Sin coordenadas',
            'osm_total': 0
        }
    
    # Construir la consulta Overpass QL
    # Buscamos nodos y vías con tags de comercios, restaurantes, etc.
    query = f"""
    [out:json];
    (
      node["shop"](around:{radio_metros},{lat},{lon});
      node["amenity"="restaurant"](around:{radio_metros},{lat},{lon});
      node["amenity"="cafe"](around:{radio_metros},{lat},{lon});
      node["amenity"="fast_food"](around:{radio_metros},{lat},{lon});
      node["amenity"="bar"](around:{radio_metros},{lat},{lon});
      node["amenity"="pub"](around:{radio_metros},{lat},{lon});
      node["amenity"="fuel"](around:{radio_metros},{lat},{lon});
      node["amenity"="pharmacy"](around:{radio_metros},{lat},{lon});
      node["amenity"="vending_machine"](around:{radio_metros},{lat},{lon});
      way["shop"](around:{radio_metros},{lat},{lon});
      way["amenity"="restaurant"](around:{radio_metros},{lat},{lon});
      way["amenity"="cafe"](around:{radio_metros},{lat},{lon});
      way["amenity"="fast_food"](around:{radio_metros},{lat},{lon});
      relation["shop"](around:{radio_metros},{lat},{lon});
    );
    out body;
    """
    
    for endpoint in OVER_PASS_ENDPOINTS:
        try:
            response = requests.post(endpoint, data=query, timeout=15)
            
            if response.status_code == 200:
                data = response.json()
                locales = data.get('elements', [])
                
                # Procesar resultados
                locales_procesados = []
                for lugar in locales:
                    tags = lugar.get('tags', {})
                    # Extraer información relevante
                    nombre = tags.get('name', 'Sin nombre')
                    tipo = tags.get('shop') or tags.get('amenity') or 'comercio'
                    direccion = tags.get('addr:street', '')
                    numero = tags.get('addr:housenumber', '')
                    direccion_completa = f"{direccion} {numero}".strip() if direccion else None
                    
                    locales_procesados.append({
                        'nombre': nombre,
                        'tipo': tipo,
                        'direccion': direccion_completa,
                        'distancia': calcular_distancia(lat, lon, lugar.get('lat'), lugar.get('lon'))
                    })
                
                return {
                    'osm_valido': 1 if len(locales_procesados) > 0 else 0,
                    'osm_locales': locales_procesados,
                    'osm_error': None,
                    'osm_total': len(locales_procesados)
                }
            
            elif response.status_code == 429:
                continue  # Prueba con otro endpoint
            
            else:
                return {
                    'osm_valido': None,
                    'osm_locales': None,
                    'osm_error': f'HTTP {response.status_code}',
                    'osm_total': 0
                }
                
        except Exception as e:
            continue  # Probar con el siguiente endpoint
    
    return {
        'osm_valido': None,
        'osm_locales': None,
        'osm_error': 'Todos los endpoints fallaron',
        'osm_total': 0
    }


def calcular_distancia(lat1, lon1, lat2, lon2):
    """Calcula distancia aproximada en metros (fórmula de Haversine)"""
    if lat2 is None or lon2 is None:
        return None
    from math import radians, sin, cos, sqrt, atan2
    R = 6371000  # Radio terrestre en metros
    lat1, lon1, lat2, lon2 = map(radians, [lat1, lon1, lat2, lon2])
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    a = sin(dlat/2)**2 + cos(lat1) * cos(lat2) * sin(dlon/2)**2
    c = 2 * atan2(sqrt(a), sqrt(1-a))
    return R * c


# ============================================
# 3. FUNCIÓN DE RESPALDO CON NOMINATIM (GEOCODING)
# ============================================

def verificar_con_nominatim(lat: float, lon: float) -> Dict:
    """
    Verifica qué dirección corresponde a las coordenadas usando Nominatim.
    Útil para confirmar que las coordenadas son válidas.
    """
    if pd.isna(lat) or pd.isna(lon):
        return {
            'nominatim_direccion': None,
            'nominatim_valido': None
        }
    
    url = "https://nominatim.openstreetmap.org/reverse"
    params = {
        'lat': lat,
        'lon': lon,
        'format': 'json',
        'zoom': 18,
        'addressdetails': 1
    }
    headers = {
        'User-Agent': 'EntornoAlimentario/1.0 (investigacion@ejemplo.com)'
    }
    
    try:
        response = requests.get(url, params=params, headers=headers, timeout=10)
        
        if response.status_code == 200:
            data = response.json()
            direccion = data.get('display_name', '')
            # Verificar que la dirección no sea solo "Chile" o algo muy genérico
            es_valido = len(direccion.split(',')) >= 2
            
            return {
                'nominatim_direccion': direccion,
                'nominatim_valido': 1 if es_valido else 0
            }
        else:
            return {
                'nominatim_direccion': None,
                'nominatim_valido': None
            }
    
    except Exception as e:
        return {
            'nominatim_direccion': None,
            'nominatim_valido': None
        }


# ============================================
# 4. CARGAR EL DATASET
# ============================================

print("Cargando dataset...")
df = pd.read_csv('entorno_alimentario_final.csv')

print(f"Dataset cargado: {len(df)} registros")
print(f"Coordenadas válidas: {df['lat'].notna().sum()}")


# ============================================
# 5. APLICAR VERIFICACIÓN CON OPENSTREETMAP
# ============================================

def procesar_con_osm(df, delay_segundos=0.2):
    """
    Procesa el dataframe verificando cada coordenada con OpenStreetMap
    """
    resultados = []
    
    total = len(df)
    for idx, row in df.iterrows():
        if idx % 50 == 0:
            print(f"Procesando {idx}/{total}...")
        
        lat = row['lat']
        lon = row['lon']
        
        if pd.notna(lat) and pd.notna(lon):
            # Buscar locales cercanos con Overpass
            resultado_osm = buscar_locales_osm(lat, lon, radio_metros=50)
            
            # Verificar dirección con Nominatim
            nominatim = verificar_con_nominatim(lat, lon)
            
            resultados.append({
                'osm_valido': resultado_osm['osm_valido'],
                'osm_total': resultado_osm.get('osm_total', 0),
                'osm_locales_str': str(resultado_osm.get('osm_locales', []))[:500],
                'osm_error': resultado_osm.get('osm_error'),
                'nominatim_direccion': nominatim.get('nominatim_direccion'),
                'nominatim_valido': nominatim.get('nominatim_valido')
            })
        else:
            resultados.append({
                'osm_valido': None,
                'osm_total': 0,
                'osm_locales_str': None,
                'osm_error': 'Sin coordenadas',
                'nominatim_direccion': None,
                'nominatim_valido': None
            })
        
        # Delay para no saturar los servidores públicos
        time.sleep(delay_segundos)
    
    return pd.DataFrame(resultados)


# ============================================
# 6. EJECUTAR PROCESAMIENTO
# ============================================

print("\nProcesando con OpenStreetMap Overpass API...")
print("⚠️  Nota: Este proceso puede tomar varios minutos")
print("   Se recomienda ejecutar en lotes pequeños para pruebas\n")

# Procesar en lotes pequeños para pruebas (ejemplo: primeras 50 filas)
# Si quieres procesar todo, cambia df.iloc[:50] por df
df_prueba = df.iloc[:50].copy()  # Probar con 50 registros primero

resultados_osm = procesar_con_osm(df_prueba, delay_segundos=0.2)

# Agregar resultados
df_prueba = pd.concat([df_prueba, resultados_osm], axis=1)


# ============================================
# 7. RESULTADOS Y ESTADÍSTICAS
# ============================================

print("\n=== RESULTADOS DE VERIFICACIÓN CON OPENSTREETMAP ===")
print(f"Total procesado: {len(df_prueba)}")
print(f"Con coordenadas válidas: {df_prueba['lat'].notna().sum()}")
print(f"Locales encontrados (osm_valido=1): {(df_prueba['osm_valido'] == 1).sum()}")
print(f"Sin locales cercanos (osm_valido=0): {(df_prueba['osm_valido'] == 0).sum()}")
print(f"Errores de API: {(df_prueba['osm_error'].notna()).sum()}")

# Mostrar algunos ejemplos
print("\n=== EJEMPLOS DE RESULTADOS ===")
ejemplos = df_prueba[df_prueba['osm_valido'].notna()].head(10)
for _, row in ejemplos.iterrows():
    print(f"\nEscuela: {row['escuela']}")
    print(f"Coordenadas: ({row['lat']:.6f}, {row['lon']:.6f})")
    print(f"OSM Válido: {'✅ Sí' if row['osm_valido'] == 1 else '❌ No'}")
    if row['osm_total'] > 0:
        print(f"  Locales encontrados: {row['osm_total']}")
    if pd.notna(row['nominatim_direccion']):
        print(f"  Dirección OSM: {row['nominatim_direccion'][:80]}...")


# ============================================
# 8. GUARDAR RESULTADO
# ============================================

df_prueba.to_csv('entorno_alimentario_con_osm.csv', index=False, encoding='utf-8-sig')
print("\n✅ Archivo guardado: entorno_alimentario_con_osm.csv")


# ============================================
# 9. RESUMEN DE COLUMNAS AGREGADAS
# ============================================

print("\n=== NUEVAS COLUMNAS AGREGADAS ===")
nuevas_columnas = ['osm_valido', 'osm_total', 'osm_locales_str', 'osm_error', 'nominatim_direccion', 'nominatim_valido']

for col in nuevas_columnas:
    if col in df_prueba.columns:
        print(f"- {col}: {df_prueba[col].notna().sum()} registros con datos")