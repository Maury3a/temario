# TecnoTech

Gestor de cursos para diseño instruccional: másteres, cursos, índice por temas y epígrafes, checklist, vídeos con nombre y código, anotaciones, calendario de entregas y **gestión de incidencias** con auditoría de PDF.

El diseño sigue el estilo de una web de banca digital: fondo salvia, marco blanco, verde bosque y menta, titulares condensados en mayúsculas (Anton), bosque en niebla bajo cada titular y pie verde con el nombre en grande. Mantiene las animaciones: titulares palabra a palabra, barras que crecen, anillos de progreso, indicador deslizante de pestañas y transiciones entre secciones.

## Qué hace

- **Másteres y cursos**: cada curso pertenece a un máster (o a ninguno) y guarda estado, código, prefijo, palabras objetivo y fecha de entrega.
- **Importar índice**: pegas el índice tal cual y lo separa en temas y epígrafes (`Tema 1.`, `UD 2:`, `UDI 3`, `Módulo 4`, `1.1.`, `1.1.1`, viñetas…).
- **Índice editable**, **checklist** con plantilla, **vídeos** con código `VID…`, contador de **vídeos dados por la IA**, **anotaciones**, **calendario semanal**, **pendientes** y **búsqueda** con `Ctrl + K`.
- **Incidencias**: el botón **Copiar prompt** da el texto para una conversación nueva de Claude; ahí adjuntas el PDF del curso y Claude responde con todas las incidencias en un bloque que empieza por `CURSO:`. Pegas ese bloque en **Pegar auditoría** y se crea el curso auditado (si la respuesta se cortó, **Añadir incidencias** completa la misma auditoría sin repetir). El lector también entiende el formato antiguo de las auditorías (`I-14 · 4.3 › …`, **Buscar**, **Quitar**, **Poner**). Como alternativa, **Auditar el PDF aquí** sube el PDF y lo audita desde la propia web.
  Además, con la auditoría automática: subes el PDF de un curso y aparece como curso auditado. Claude lee el manual por fragmentos y devuelve cada fallo con el formato de las auditorías: primero los cambios que piden las instrucciones (`I-1`, `I-2`…), después los propios (`P-1`…), agrupados por unidad, con epígrafe, zona, texto para buscar con `Ctrl + F`, párrafo completo a quitar y párrafo completo a poner. Cada incidencia es una tarjeta con su botón **Marcar como corregida**, que queda guardado para todos; **Seguir por donde lo dejé** salta a la primera pendiente. Al final, observaciones generales. Se puede copiar o descargar la auditoría entera en texto.

## Dónde se guardan los datos

- **Dentro de Claude** (el artefacto publicado): en la base de datos del artefacto. Todo el que abre la web con permiso de **Colaborador** o superior ve y edita los mismos datos; con permiso de Lector solo puede verlos. La primera vez se suben los datos que hubiera en el navegador o, si no hay, los de `seed.js`.
- **GitHub Pages** (`maury3a.github.io/temario`) redirige a la versión de Claude, para que los datos sean siempre los mismos en todos los navegadores y dispositivos.
- **Fuera de Claude** (abriendo `index.html` en local): en el `localStorage` del navegador.

**Nada se borra.** Lo que se elimina (másteres, cursos, temas, epígrafes, tareas, vídeos, notas, eventos, índices reemplazados) va a la **Papelera** (en Ajustes o en el pie de página) y se puede restaurar. Importar una copia `.json` combina, nunca reemplaza.

## Usarlo fuera de Claude

HTML, CSS y JavaScript sin compilación. Abre `index.html` o publícalo con GitHub Pages (**Settings → Pages**, rama `main`, carpeta raíz). El lector de PDF (pdf.js) se carga desde cdnjs solo al auditar.

## Estructura

| Archivo | Contenido |
| --- | --- |
| `index.html` | Estructura: barra superior con pestañas, cabecera, hoja de contenido y pie |
| `styles.css` | Estilos, tema claro y oscuro, animaciones y diseño adaptable |
| `seed.js` | Datos iniciales (másteres, cursos, vídeos, checklist) |
| `data.js` | Modelo de datos, estadísticas e importador de índices |
| `store.js` | Guardado: base de datos compartida en Claude o navegador, papelera |
| `app.js` | Vistas, formularios, acciones, incidencias y auditoría de PDF |
