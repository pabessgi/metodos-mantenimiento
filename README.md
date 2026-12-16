# Métodos de Trabajo de Mantenimiento (PWA)

Aplicación web progresiva para crear, editar, almacenar y exportar a PDF métodos de trabajo de
mantenimiento industrial, con pasos ilimitados y fotografías por paso. Funciona sin conexión y
guarda todo en el propio dispositivo (IndexedDB); no necesita servidor.

## Requisitos

- Node.js 20 o superior (probado con Node 26 y npm 11).

## Instalación y uso

```bash
npm install          # instalar dependencias
npm run dev          # servidor de desarrollo (http://localhost:5173, también accesible en la red local)
npm run build        # comprobación de tipos + versión de producción en dist/
npm run preview      # servir la versión de producción (http://localhost:4173)
npm run icons        # regenerar los iconos PWA a partir de public/logo.svg
```

> El Service Worker (modo sin conexión e instalación) solo está activo en la versión de producción
> (`npm run build` + `npm run preview`, o desplegada).

## Despliegue

`dist/` es un sitio estático: súbalo a cualquier hosting con **HTTPS** (Netlify, Vercel, GitHub Pages,
IIS, Nginx, un servidor interno…). Usa rutas relativas y navegación por `#`, así que funciona también en
una subcarpeta sin configurar reescrituras.

### GitHub Pages

El repositorio incluye `.github/workflows/deploy.yml`, que compila y publica la app en cada push a
`main`. Para activarlo: en GitHub, **Settings → Pages → Build and deployment → Source: GitHub Actions**.
La app quedará en `https://<usuario>.github.io/<repositorio>/` (con HTTPS, lista para instalar en el móvil).

HTTPS es obligatorio para instalar la PWA, usar el Service Worker y abrir la cámara en móviles
(excepto en `localhost`).

## Instalación en dispositivos

- **Android / Chrome / Edge (escritorio)**: botón «Instalar» de la cabecera o menú del navegador →
  «Instalar aplicación».
- **iPhone / iPad (Safari)**: Compartir → «Añadir a pantalla de inicio» (la app muestra este aviso).

## Funciones

- Pantalla principal con tarjetas (título, código, equipo, fecha, nº de pasos y fotos), búsqueda sin
  distinguir tildes (título, máquina, ubicación, código, departamento, responsable), editar, PDF,
  duplicar (como plantilla, con copia de las fotos) y eliminar con confirmación.
- Datos generales e información del trabajo; selección rápida de EPI, riesgos y medidas preventivas.
- Editor de pasos: numeración automática, título, descripción, observaciones, subir/bajar,
  duplicar, eliminar, contraer/expandir, botón «+ AÑADIR NUEVO PASO».
- Fotografías por paso: cámara del móvil (`capture="environment"`), subida múltiple desde galería,
  arrastrar y soltar en escritorio, miniaturas, visor ampliado, pie de foto, reordenar y eliminar.
  Las fotos se corrigen de orientación (EXIF) y se reducen a 1920 px en JPEG: nítidas en A4 y ligeras.
- Guardado automático (indicador «Guardado / Cambios pendientes / Guardando…»), guardado al salir
  o al pasar la app a segundo plano, aviso del navegador si se intenta cerrar con cambios pendientes.
- Validación de campos obligatorios (título, máquina, responsable, fecha, título de cada paso) antes
  de generar el PDF, con opción de generar igualmente.
- PDF A4 real con jsPDF: portada con datos, materiales y herramientas, EPI, riesgos y medidas,
  desarrollo paso a paso con fotos a su proporción, pies de foto, bloque de firmas, encabezado y
  pie en todas las páginas, «Página X de Y» y fecha de generación. Los títulos no quedan separados
  de su contenido y las fotos nunca se cortan (si casi caben, se reducen para no dejar huecos).
- Vista previa con pdf.js (funciona también en móviles), descargar, compartir con la hoja nativa
  del dispositivo (Web Share API) y regenerar tras modificar el método.
- Copias de seguridad: exportar todo (métodos + fotos) a un `.json` e importarlo en otro dispositivo.
- Aviso de nueva versión de la app y almacenamiento persistente solicitado al navegador.

## Estructura

```
src/
  App.tsx, main.tsx, styles.css
  types.ts                         Modelo de datos
  storage/db.ts                    IndexedDB (métodos e imágenes, cola de escrituras)
  storage/model.ts                 Creación de métodos/pasos y validación
  storage/backup.ts                Exportar / importar copias de seguridad
  components/home/Home.tsx         Pantalla principal
  components/editor/
    MethodEditor.tsx               Editor + guardado automático
    GeneralDataForm.tsx            Datos generales
    WorkInfoForm.tsx               Información del trabajo, EPI, riesgos
    StepsEditor.tsx, StepCard.tsx  Editor de pasos
    PhotoManager.tsx               Gestor de fotografías
  components/pdf/PdfPreview.tsx    Vista previa, descarga y compartir
  components/ui/                   Cabecera, campos, diálogos y avisos
  pdf/generatePdf.ts               Generador PDF (jsPDF)
  pdf/renderPreview.ts             Render de la vista previa (pdf.js)
  pwa/PwaUpdater.tsx               Registro del Service Worker y actualizaciones
  hooks/                           Rutas, URLs de imagen, instalación
  utils/                           Imagen, formato, ids, descargas
vite.config.ts                     Vite + manifest + Service Worker (vite-plugin-pwa / Workbox)
```

## Notas

- Los datos viven en el navegador del dispositivo: borrar los datos del sitio los elimina. Exporte
  copias de seguridad periódicamente o para pasar métodos a otro equipo.
- El PDF usa la fuente Helvetica estándar: admite todos los caracteres del español; símbolos poco
  habituales (≥, →, emojis…) se sustituyen por equivalentes de texto.
