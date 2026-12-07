# Temario

Gestor de cursos para diseño instruccional: másteres, cursos, índice por temas y epígrafes, checklist, vídeos con nombre y código, anotaciones y calendario de entregas.

La interfaz parte del panel educativo «Octavia» (menú lateral, panel central y panel derecho de perfil) adaptada a azul marino, blanco y negro, con sus animaciones: entrada del menú, apertura del marco, títulos que aparecen palabra a palabra, barras que crecen, anillos de progreso y transiciones entre secciones.

## Qué hace

- **Másteres y cursos**: cada curso pertenece a un máster (o a ninguno) y guarda estado (en curso o terminado), código, prefijo, palabras objetivo y fecha de entrega.
- **Importar índice**: pegas el índice tal cual (Word, PDF, correo) y lo separa en temas y epígrafes. Reconoce `Tema 1.`, `UD 2:`, `Unidad didáctica 3 –`, `Módulo 4`, `1.1.`, `1.1.1`, viñetas y líneas sin numerar, y quita puntos guía y números de página. Si reimportas un índice, conserva los epígrafes ya marcados que coincidan.
- **Índice editable**: marca epígrafes como hechos, edita títulos con un clic, añade o borra temas y epígrafes.
- **Checklist por curso** con plantilla configurable en Ajustes. Una URL al final de una tarea se convierte en enlace.
- **Vídeos de la videoteca** con código (`VID…`), tema, estado (pendiente o insertado), enlace y notas. Pulsa el código para copiarlo.
- **Vídeos dados por la IA**: un contador por curso.
- **Anotaciones** por curso, con notas fijadas.
- **Calendario semanal** con eventos por curso y las fechas de entrega.
- **Pendientes**: todo lo que falta en cada curso.
- **Búsqueda** con `Ctrl + K` en cursos, epígrafes, vídeos y notas.
- **Deshacer** tras borrar o reemplazar.

## Datos iniciales

`seed.js` trae los másteres, cursos, vídeos y checklist de partida. Solo se cargan la primera vez que se abre la app en un navegador (o si lo que había eran datos de ejemplo). Si borras `seed.js`, la app arranca con datos de ejemplo.

## Dónde se guardan los datos

En el `localStorage` del navegador. No hay servidor ni cuenta. Desde **Copia de seguridad** puedes descargar o copiar un `.json` e importarlo en otro equipo o navegador. Conviene exportar de vez en cuando.

## Usarlo

Es HTML, CSS y JavaScript sin dependencias ni compilación. Abre `index.html` en el navegador o publícalo con GitHub Pages:

1. Sube estos archivos a un repositorio.
2. En **Settings → Pages**, elige la rama `main` y la carpeta raíz.
3. La app quedará en `https://<usuario>.github.io/<repositorio>/`.

## Estructura

| Archivo | Contenido |
| --- | --- |
| `index.html` | Estructura, menú lateral e iconos |
| `styles.css` | Estilos, tema claro y oscuro, animaciones y diseño adaptable |
| `seed.js` | Datos iniciales (másteres, cursos, vídeos, checklist) |
| `data.js` | Modelo de datos, guardado, estadísticas, importador de índices y datos de ejemplo |
| `app.js` | Vistas, formularios, acciones y animaciones |

