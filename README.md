# TecnoTech

Gestor de cursos para diseño instruccional: másteres, cursos, índice por temas y epígrafes, checklist, vídeos con nombre y código, anotaciones, calendario de entregas y **gestión de incidencias** con auditoría de PDF.

El diseño sigue el estilo de una web de banca digital: fondo salvia, marco blanco, verde bosque y menta, titulares condensados en mayúsculas (Anton), bosque en niebla bajo cada titular y pie verde con el nombre en grande. Mantiene las animaciones: titulares palabra a palabra, barras que crecen, anillos de progreso, indicador deslizante de pestañas y transiciones entre secciones.

## Qué hace

- **Másteres y cursos**: cada curso pertenece a un máster (o a ninguno) y guarda estado, código, prefijo, palabras objetivo y fecha de entrega. El botón **Crear curso** de la portada pide el máster, los datos y el índice. Dentro de cada máster hay un apartado **Vídeos del máster** con el código y el nombre de todos los vídeos de sus cursos.
- **Importar índice**: pegas el índice tal cual y lo separa en temas y epígrafes (`Tema 1.`, `UD 2:`, `UDI 3`, `Módulo 4`, `1.1.`, `1.1.1`, viñetas…).
- **Índice editable**, **checklist** con plantilla, **vídeos** con código `VID…`, contador de **vídeos dados por la IA**, **anotaciones**, **calendario semanal**, **pendientes** y **búsqueda** con `Ctrl + K`.
- **Incidencias**: el botón **Copiar prompt** da el texto para una conversación nueva de Claude; ahí adjuntas el PDF del curso y Claude responde con todas las incidencias en un bloque que empieza por `CURSO:`. Pegas ese bloque en **Pegar auditoría** y se crea el curso auditado (si la respuesta se cortó, **Añadir incidencias** completa la misma auditoría sin repetir). El lector también entiende el formato antiguo de las auditorías (`I-14 · 4.3 › …`, **Buscar**, **Quitar**, **Poner**). Como alternativa, **Auditar el PDF aquí** sube el PDF y lo audita desde la propia web.
  Además, con la auditoría automática: subes el PDF de un curso y aparece como curso auditado. Claude lee el manual por fragmentos y devuelve cada fallo con el formato de las auditorías: primero los cambios que piden las instrucciones (`I-1`, `I-2`…), después los propios (`P-1`…), agrupados por unidad, con epígrafe, zona, texto para buscar con `Ctrl + F`, párrafo completo a quitar y párrafo completo a poner. Cada incidencia es una tarjeta con su botón **Marcar como corregida**, que queda guardado para todos; **Seguir por donde lo dejé** salta a la primera pendiente. Al final, observaciones generales. Se puede copiar o descargar la auditoría entera en texto.

## Dónde se guardan los datos

- **Web principal: GitHub Pages** (`https://maury3a.github.io/temario/`). Los datos viven en este mismo repositorio, en la rama **`datos`** (carpeta `data/`: `core.json` con másteres, cursos y eventos; `log.json`, `auditorias.json`, `inc-<auditoría>.json`, `papelera.json`). Leerlos puede hacerlo cualquiera; escribir exige una **clave de GitHub** (token) que cada navegador o dispositivo guarda una sola vez. Mientras un navegador no la tenga, la web se ve igual pero muestra un aviso con las instrucciones y sus cambios no se sincronizan; al conectar la clave se fusionan con lo que haya en GitHub (gana lo último editado en cada curso).
- **Cómo crear la clave**: con la cuenta **Maury3a**, crear un *fine-grained personal access token* con acceso solo a `Maury3a/temario` y permiso **Contents: Read and write**. Las instrucciones paso a paso salen en la propia web («Conectar la clave»).
- **Versión dentro de Claude** (el artefacto publicado): sus datos viven en la base de datos del artefacto, aparte de los de GitHub. Aquí funciona además la auditoría automática de PDF.
- **Abriendo `index.html` en local**: también usa GitHub (si hay conexión) y guarda una copia en el `localStorage`.

El repositorio es público, así que los datos de la rama `datos` los puede leer cualquiera que abra el repositorio.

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
| `store.js` | Guardado: GitHub (rama `datos`) o base de datos de Claude, fusión de cambios, papelera |
| `app.js` | Vistas, formularios, acciones, incidencias y auditoría de PDF |

## Novedades
- **Inicio estilo iOS**: widgets redondeados (Hoy, Anillos, Próxima entrega, Vídeos, Actividad, Cursos por máster, Incidencias, Epígrafes) y **agenda mensual** en lugar de la semanal.
- **Cursos por pestañas**: Checklist, Vídeos, Índice y Anotaciones; solo se ve una a la vez (la pestaña activa se marca en blanco).
- **Checklist reordenable**: arrastra y suelta (con el asa de seis puntos) los elementos de la checklist en la pestaña del curso, en el panel lateral y en Pendientes; con teclado, Alt + ↑/↓ sobre el asa. La plantilla de Ajustes sigue siendo un texto (una tarea por línea).
- **Enlace de EducaLLM**: el generador lo lee del texto de la tarea; se edita en el formulario y en el panel del curso, y aparece como botón «Abrir el curso en EducaLLM» bajo el título de la portada.
- **Panel lateral de curso** (calendario e Inicio) con diseño tipo Asana: una columna con estado, máster, entrega, propietario y proyecto editables; checklist, vídeos, índice y tareas del curso desplegables; pestañas de Anotaciones / Toda la actividad y caja de anotaciones abajo. Claro y oscuro con los colores de la web, y se cierra al pulsar fuera o con Esc.
- El generador de cursos pregunta el propietario con «Sí» marcado por defecto.

- **Eliminar curso desde su página**: botón «Eliminar curso» en la portada de cada curso (pide confirmación y lo manda a la papelera, de donde se restaura con todo su contenido).


- **Generador de cursos**: al pulsar «Crear curso» aparece «¿Quieres usar el generador de cursos?». Pegas el texto de la tarea de la herramienta de trabajo y la web rellena nombre, máster (lo crea si no existe), código de Innotutor, horas y palabras objetivo, proyecto formativo, nº de módulo, alcance, TOP 50, ruta, fecha de entrega, estado, área y facultad. Justo debajo pregunta «¿Sabes qué propietario es?»: con «Sí» escribes la empresa y con «No» el curso queda con «Pendiente» (estas dos, sugeridas por el nombre del curso). Ves lo que ha entendido antes de crear, y puedes «Revisar antes» en el formulario normal o «Crear curso» directamente. El resto de datos de la tarea (tipo, nº de UDIS, fecha cliente, código de producto, observaciones, ID de scormizar) se guardan en una nota del curso.


- **Nueva pantalla de inicio (pestaña «Inicio»)**: home tipo gestor de proyectos con saludo, accesos grandes a Cursos y Tareas, cursos «En marcha» y «Más avanzados» como tarjetas de color, «Mi trabajo» con pestañas (por hacer, incidencias, checklists, hechas), actividad semanal, progreso total, agenda de la semana y un panel de widgets (hoy, gauge de epígrafes, gráfico de actividad, próxima entrega, cursos por máster, incidencias y vídeos). Es la página por defecto; el Panel de siempre sigue en su pestaña.
 (diciembre 2026)

- **Cada curso es una tarea del calendario**: en su fecha de entrega aparece como tarjeta alta con su propio color (de la paleta de 30, sin repetir), el máster, el nombre, el % de progreso y el propietario. Se arrastra para cambiar la fecha, el círculo la marca como terminada y al hacer clic abre el curso. Las tareas sueltas siguen funcionando igual.

- **Calendario y tareas rediseñados**: en la vista mensual (y quincena) las tareas son tarjetas altas con degradado, curso, título, hora y responsable; en la semana, bloques con el mismo diseño y la columna de hoy resaltada. El calendario ocupa todo el ancho (perfil y próximas citas pasan debajo). El panel de la tarea tiene dos columnas: descripción, responsables, proyecto y subtareas a la izquierda; estado, último comentario, fecha y actividad a la derecha.

- **Tareas del calendario más claras**: letras blancas, chips más altos y cuadrados, colores más vivos; el círculo de finalizar solo aparece al pasar el ratón, y las tareas finalizadas se oscurecen y conservan el tick. Corregido: marcar una tarea desde el círculo ahora se guarda aunque el panel esté cerrado.

- **Color propio por tarea**: cada tarea del calendario recibe un color de una paleta de 30 tonos, elegido al azar pero sin repetir: no vuelve a salir un color hasta haber usado los 30. Las tareas anteriores también lo reciben. Se puede volver a colorear por curso o sección en Opciones.

- **Calendario estilo Asana**: los eventos pasan a ser tareas. Botón «Agregar tarea», tareas sin fecha («Sin fecha (n)», se arrastran a un día), buscador, filtros (curso, estado, responsable) y opciones (mostrar finalizadas y entregas, colorear por curso o sección). Al abrir una tarea sale un panel lateral con: marcar como finalizada, responsable, sección, fecha de entrega (y hora opcional), proyecto (curso), descripción, subtareas, comentarios, me gusta, copiar enlace, duplicar y eliminar. Las tareas finalizadas se tachan en el calendario.

- Calendario: se pueden arrastrar eventos y entregas a otro día (mes, bisemana y semana; en la semana también cambia la hora, a tramos de 15 min) y soltarlos sobre el mini calendario. En cada curso hay un selector de fecha de entrega.

- Índice: círculo grande con las palabras de media por epígrafe, botón «Copiar índice» (Unidad 1., Unidad 2.…) y sin palabras junto a cada unidad o epígrafe. Vídeos, Índice y Anotaciones vuelven a estar desplegados por defecto.
- Botón «Generar prompt para Claude» en cada curso (índice + palabras de media por epígrafe).
- Tarea de Scormizar: botón para copiar las observaciones y bloque «Tarea de redacción» con su texto fijo y botón de copiar. El día de hoy del mini calendario es un círculo perfecto.

- La tarea de Scormizar pone «Vídeos introducidos en el contenido:» antes de la lista de vídeos.
- En cada curso: orden Checklist, Vídeos, Índice, Anotaciones; Vídeos, Índice y Anotaciones empiezan plegados. El código del vídeo empieza vacío (VID solo como ejemplo gris) y se quita el tema del vídeo y el formato de código de los ajustes.

- **Proyecto formativo** como desplegable (INESEM, Euroinnova, Structuralia) con «＋ Crear nuevo proyecto…»: los que añadas quedan en la lista para todos los cursos. Nuevo campo Propietario.
- La tarea de Scormizar muestra, debajo de las observaciones, todos los datos de la tarea juntos (empresa, área, facultad, Innotutor, nombre de la AF, ruta, proyecto y propietario) con botón «Copiar datos».

- **Horas y palabras por epígrafe**: al crear el curso se piden las horas totales. Se trabaja sobre el 40 % de las horas a 1.200 palabras/hora; ese total se reparte a partes iguales entre unidades y, dentro de cada unidad, entre sus epígrafes (se ve en el Índice una vez importado).
- «Código del curso» pasa a ser «Código de Innotutor» (sin ejemplo) y se quita el prefijo del formulario.

- **Índice de la plataforma**: al pegarlo tal cual (unidades con «12/12 · 9h 23min», epígrafes con «words»), numera las unidades por orden, descarta Introducción/Objetivos/Diagrama/Podcast/Recuerda/Tarjetas/Autoevaluación/Quiero saber más y el bloque «To finish». Cada unidad se muestra como «Unidad N. Título» y el índice lleva arriba el máster y «Módulo N. Curso».
- Quitado el campo «Nombre de la acción formativa» del formulario: es el nombre del curso (se copia desde la ventana de la tarea).

- **Campos completos de la tarea de scormizar**: empresa vinculada, área, facultad, código de Innotutor, ruta y nombre de la acción formativa se piden al crear el curso, y en la ventana de la tarea cada uno tiene su botón de copiar. El proyecto formativo y el propietario van a mano.

- **Vídeos en la tarea de scormizar**: opción «Los vídeos los meto yo en la tarea», que pone bajo «No solicitar tarea de rellenar items» la lista del apartado Vídeos del curso («Nombre —- CÓDIGO») entre separadores.
- **Secciones del curso plegables** (Checklist, Índice, Anotaciones, Vídeos) con un botón a la derecha; se recuerda lo que dejas plegado.

- **Tarea de scormizar material**: botón en cada curso que genera el texto de Observaciones para el equipo de IT (módulo, máster, TOP 50, alcance, vídeos de la IA, indicaciones y estructura del repositorio) y lo copia. El nº de módulo, el alcance y TOP 50 se piden también al crear el curso.

- **Súper prompt de auditoría** renovado: formato estricto que la web lee tarjeta a tarjeta (Quitar/Poner, Cambios, Añadir, epígrafes nuevos). «Copiar prompt» lo copia y, al pasar el ratón, lo muestra.

- **Auditoría de ejemplo**: AFO0295SG (98 cambios, 8 ya marcados) viene cargada en Incidencias; se puede borrar y no vuelve a aparecer.
- **Círculos de cursos** de la portada más arriba, con ventana al pasar el ratón: estado, entrega, progreso, datos y próximas tareas.

- **Botón «+»** arriba a la derecha en todas las páginas: abre «Crear curso» (máster, índice, plantilla de checklist).
- **Modo oscuro**: interruptor luna/sol en la barra superior; se recuerda en cada navegador (`tt.theme`). Por defecto, claro.
- **Calendario**: vista **mensual** por defecto; selector Mensual / Bisemanal / Semanal (se recuerda en `tt.calview`). En el mes, pulsa un día para crear un evento o «+N más» para abrir esa semana.
- **Portada**: los círculos de abajo son ahora **cursos** (progreso en el aro, clic para abrir), más arriba; «Tus cursos» va antes que los gráficos de progreso; a la derecha, **calendario mensual** y debajo el perfil.
- **Incidencias**: el analizador entiende los cambios numerados dentro de una misma incidencia (`**1.** Buscar … → Poner …`), los títulos con «Quitar → Poner», los bloques «Añadir …», las citas en cursiva y los bloques de código con cuatro comillas. Cada cambio pasa a ser su propia tarjeta (I-5, I-5b, I-5c…).
