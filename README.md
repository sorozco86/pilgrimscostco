# Pilgrim’s Consumer Insights Dashboard

Dashboard web estático generado a partir de `p-c.xlsx`.

## Publicación en Netlify

### Opción rápida
1. Descomprimir `pilgrims-dashboard-netlify.zip`.
2. Ingresar a Netlify.
3. Abrir **Sites** y usar **Deploy manually**.
4. Arrastrar la carpeta `pilgrims-dashboard` completa.

### Estructura
- `index.html`: página principal.
- `assets/styles.css`: diseño responsive.
- `assets/app.js`: filtros, cálculos, gráficos y exportación.
- `assets/data.js`: las 200 encuestas procesadas y embebidas.
- `netlify.toml`: configuración de publicación y seguridad.

No requiere servidor, base de datos, proceso de build ni dependencias externas.

## Filtros
- Estado
- Tienda
- Decisión de compra ante otro color
- Sexo
- Edad mínima y máxima

## Metodología
Las respuestas abiertas fueron codificadas mediante reglas de palabras clave para generar temas y sentimiento. La lectura es descriptiva y direccional.


## Novedades
- Se eliminó la referencia visual a fechas de levantamiento en el dashboard.
- Se agregó mapa georreferenciado con pines por tienda.
- Se agregó mapa de calor basado en latitud y longitud.
