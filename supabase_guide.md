# 🚀 Alertave / Venezuela-AID v2.0 — Guía de Arquitectura en Nube (Supabase)

Alertave / Venezuela-AID v2.0 ha evolucionado hacia una **arquitectura de consenso comunitario descentralizado**. Funciona de manera 100% estática sin conexión (usando `localStorage`) o conectada en tiempo real a **Supabase** para sincronizar masivamente reportes en toda la región sin cuellos de botella administrativos.

---

## 🏛️ Novedades de la Arquitectura v2.0

### 1. Consenso Comunitario Descentralizado (Sin Cuellos de Botella)
En la versión 1.0, los reportes dependían de la aprobación manual en una cola de triaje por parte de administradores. En **v2.0**, eliminamos este cuello de botella centralizado:
* **Publicación Inmediata:** Los reportes creados por la ciudadanía nacen públicos y activos (`triage_status = 'Public'`), permitiendo una respuesta inmediata en situaciones de crisis.
* **Autocuración Comunitaria:** Los ciudadanos corroboran visualizaciones, actualizan estados y votan en tiempo real. Un reporte se mantiene visible públicamente mientras no sea marcado como duplicado absorbido (`merged_into_id IS NULL`) y mantenga un nivel bajo de reportes de abuso (`flags < 3`).
* **Puntuación de Verificación (`verification_score`):** Cada reporte inicia con una puntuación base de 1, que aumenta con verificaciones comunitarias y disminuye con alertas de información falsa.

### 2. Tokens de Navegador Anónimos y Resistentes a Sybil
Para proteger la identidad y seguridad de los ciudadanos venezolanos sin exigir registros ni correos electrónicos, el sistema implementa **tokens de navegador anónimos (`user_token`)**:
* Cada cliente genera un token criptográfico local resistente a ataques Sybil.
* Este token valida de forma segura la autoría en votaciones y eventos de la línea de tiempo sin exponer datos personales ni permitir la manipulación masiva de votos por un mismo actor.

### 3. Eschema SQL Expandido (v2.0)
La tabla principal `reports` ha sido rediseñada con nuevas columnas clave para el contexto humanitario y de emergencias en Venezuela:
* **`cedula` (TEXT):** Cédula de identidad venezolana opcional (ej. `V-12345678`, `E-12345678`) para facilitar la búsqueda en hospitales y centros de detención.
* **`status` (ENUM ampliado):** Ahora incluye `'Detained'` (Detenido) y `'Released'` (Liberado), además de `'Missing'`, `'Found'`, `'Safe'`, `'Hospitalized'` y `'Deceased'`, cubriendo traslados y liberaciones (ej. El Helicoide, Yare).
* **`verification_score`, `upvotes`, `flags` (INTEGER):** Métricas cuantitativas de confianza comunitaria.
* **`timeline` (JSONB):** Historial cronológico de eventos (`sighting`, `status_change`, `corroboration`) adjuntos a un reporte, con fotos, marcas de tiempo y tokens de autor.
* **`merged_into_id` y `potential_duplicates` (JSONB/TEXT):** Sistema de gestión y fusión de fichas duplicadas para mantener el mapa limpio.

---

## ⚙️ Funciones RPC de PostgreSQL para el Consenso

Para garantizar la integridad transaccional y permitir interacciones seguras desde clientes anónimos sin otorgar permisos de escritura directos a columnas arbitrarias, v2.0 implementa **3 funciones RPC (Remote Procedure Calls)** en Supabase con `SECURITY DEFINER`:

### 1. `vote_on_report(report_id TEXT, vote_type TEXT, user_token TEXT)`
* **Propósito:** Registra un voto de confianza (`upvote`) o una alerta de abuso (`flag`) desde un cliente verificado por token.
* **Lógica:** Incrementa de forma atómica el contador correspondiente y recalcula `verification_score = 1 + upvotes - flags`.
* **Retorno:** Devuelve la nueva puntuación de verificación (`INTEGER`).

### 2. `add_timeline_event(report_id TEXT, event_data JSONB)`
* **Propósito:** Permite a la comunidad adjuntar nuevos avistamientos o actualizaciones de estado al historial cronológico de un reporte.
* **Lógica:** Concatena de manera segura el objeto de evento (`id`, `timestamp`, `type`, `content`, `photoUrl`, `authorToken`) al arreglo JSONB de la columna `timeline`.
* **Retorno:** Devuelve el arreglo `timeline` actualizado (`JSONB`).

### 3. `suggest_merge(source_id TEXT, target_id TEXT, user_token TEXT)`
* **Propósito:** Permite reportar fichas sospechosas de ser duplicadas sin eliminar datos.
* **Lógica:** Añade el `target_id` al arreglo JSONB `potential_duplicates` del reporte original solo si no existe previamente (operador `@>`).
* **Retorno:** Devuelve la lista actualizada de duplicados sugeridos (`JSONB`).

---

## 🛠️ Pasos Rápidos de Configuración en Supabase

### 1️⃣ Crear el Proyecto en Supabase
1. Ingresa a [https://supabase.com](https://supabase.com) y crea una cuenta o inicia sesión.
2. Haz clic en **"New Project"**, nómbralo `Alertave - v2`, asigna una contraseña y selecciona la región más cercana.

### 2️⃣ Ejecutar el Script SQL de v2.0
1. En el panel izquierdo de Supabase, entra a **"SQL Editor"**.
2. Abre el archivo local [supabase_setup.sql](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/supabase_setup.sql) de tu repositorio.
3. Copia y pega todo el código en el editor y haz clic en **"Run"**.
   * *Se crearán automáticamente las tablas, las políticas RLS abiertas al público (donde `merged_into_id IS NULL` y `flags < 3`), las funciones RPC y los datos semilla (incluyendo los casos de ejemplo de detenciones y liberaciones).*

### 3️⃣ Conectar las Credenciales en tu Aplicación
1. En Supabase, ve a ⚙️ **"Project Settings"** -> **"API"**.
2. Copia tu **Project URL** y la llave **anon / public key**.
3. En tu proyecto, edita el archivo [config.js](file:///Users/fridayos/Desktop/FRIDAY_OS/Venezuela-AID/config.js) y activa Supabase:
```javascript
  supabase: {
    enabled: true,
    url: "https://tu-proyecto.supabase.co",
    anonKey: "eyJhbGciOiJIUzI1NiIsIn..."
  }
```

---

## 🎉 Resiliencia y Flujo de Trabajo
Con la v2.0 en marcha, cualquier ciudadano puede publicar, verificar, corroborar y actualizar reportes en segundos. Si la conectividad a internet falla en una zona de desastre, el frontend desciende sin errores al modo `localStorage`, garantizando una operatividad continua e ininterrumpida para salvar vidas.
