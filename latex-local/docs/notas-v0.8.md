# LaTeX Local v0.8 para Android

## Novedades

- **Interfaz estilo Overleaf.** Arriba tienes el menú **Archivo / Editar / Insertar / Ver / Formato / Ayuda** con todas las funciones organizadas, y bajo las pestañas de archivo la barra de formato: deshacer/rehacer, selector de estilo (Texto, Título, Sección, Subsección, Subsubsección), **B** negrita, *I* cursiva, U subrayado, tabla, Ω símbolos y ecuaciones, enlace, comentario, etiqueta `\label`, cita `\cite`, referencia `\ref`, imagen y listas. Sin perder nada de antes: las pestañas de proyectos para trabajar con varios LaTeX a la vez, el zoom del PDF, los 34 temas, el editor de ecuaciones y el catálogo de símbolos siguen igual, y sigue habiendo un solo botón **Compilar**.
- **Conmutador Código / Visual.** En la barra de formato, a la derecha: **Código** es el editor de siempre y **Visual** muestra el documento formateado (título, resumen, secciones, listas, ecuaciones, tablas y figuras) para leerlo cómodo. Toca cualquier bloque en Visual y saltas a su línea en el código. Ojo, con honestidad: Visual es de lectura, no un editor WYSIWYG como el de Overleaf; para escribir se usa Código y el resultado final es el PDF de Compilar. Cada proyecto recuerda en qué modo lo dejaste.
- **Plantilla Artículo IEEE.** Nuevo formato `journal` de IEEEtran a dos columnas, con babel en español y los paquetes amsmath, amssymb, graphicx, cite, hyperref, booktabs, array, float y geometry, resumen, palabras clave, tabla y referencias estilo IEEE. La clase IEEEtran no venía en TeX Live extra, así que va incluida en la app (overlay local, igual que babel en español) y compila sin internet.

## Instalación

Descarga `latex-local-v0.8.apk` (Android 8.0 o superior). Actualiza encima de la v0.7 sin desinstalar y sin perder tus proyectos, porque se firma con la misma llave fija. Si tu versión instalada es la v0.6 compilada por GitHub Actions con firma temporal, exporta antes cada proyecto en ZIP, porque al desinstalar se borran.
