// Plantillas de proyecto de LaTeX Local. Todas compilan con el bundle
// texlive-extra + babel en español, sin internet.

const BIB = `@book{knuth1984,
  author    = {Donald E. Knuth},
  title     = {The TeXbook},
  publisher = {Addison-Wesley},
  year      = {1984}
}
@article{ejemplo2026,
  author  = {Apellido, Nombre},
  title   = {Título del artículo de ejemplo},
  journal = {Revista de Ejemplo},
  year    = {2026},
  volume  = {1},
  pages   = {1--10}
}
`;

export const TEMPLATES = [
  {
    id: 'articulo', name: 'Artículo', desc: 'Artículo científico con resumen, secciones, tabla, figura TikZ y bibliografía.',
    files: {
      'main.tex': String.raw`\documentclass[11pt]{article}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage[spanish,es-tabla]{babel}
\usepackage[margin=2.2cm]{geometry}
\usepackage{amsmath,amssymb,booktabs,xcolor,graphicx,hyperref}
\usepackage{tikz}
\usetikzlibrary{babel}
\usepackage[most]{tcolorbox}

\title{Título del artículo}
\author{Nombre Apellido}
\date{\today}

\begin{document}
\maketitle

\begin{abstract}
Resumen breve del trabajo: problema, método y resultado principal.
\end{abstract}

\section{Introducción}
Este documento se compiló \textbf{100\,\% en este dispositivo}, sin
servidor y sin internet. Acentos y signos: á é í ó ú ñ ¡¿

\section{Desarrollo}
La integral $\int_0^1 x^2\,dx = \frac{1}{3}$ y la identidad
$e^{i\pi}+1=0$, como se cita en \cite{knuth1984}.

\begin{table}[h]
\centering
\begin{tabular}{lcr}
\toprule
Concepto & Símbolo & Valor\\
\midrule
Pi & $\pi$ & 3.14159\\
Euler & $e$ & 2.71828\\
\bottomrule
\end{tabular}
\caption{Constantes de ejemplo}
\label{tab:constantes}
\end{table}

\section{Conclusiones}
Texto de cierre. Véase la tabla~\ref{tab:constantes}.

\bibliographystyle{plain}
\bibliography{refs}
\end{document}
`,
      'refs.bib': BIB,
    },
  },
  {
    id: 'informe', name: 'Informe / Tesis', desc: 'Portada, índice, capítulos y bibliografía con BibLaTeX.',
    files: {
      'main.tex': String.raw`\documentclass[12pt]{report}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage[spanish,es-tabla]{babel}
\usepackage[margin=2.5cm]{geometry}
\usepackage{amsmath,booktabs,xcolor,graphicx,hyperref}
\usepackage[backend=biber,style=authoryear]{biblatex}
\addbibresource{refs.bib}

\title{Título del informe}
\author{Nombre Apellido}
\date{\today}

\begin{document}
\maketitle
\tableofcontents

\chapter{Introducción}
Texto del primer capítulo, con una cita \parencite{knuth1984}.

\chapter{Marco teórico}
\section{Antecedentes}
Desarrollo del tema.

\section{Metodología}
Descripción del método.

\chapter{Conclusiones}
Conclusiones del trabajo.

\printbibliography
\end{document}
`,
      'refs.bib': BIB,
    },
  },
  {
    id: 'beamer', name: 'Presentación Beamer', featured: true, desc: 'Diapositivas con tema Madrid, bloques, columnas y TikZ.',
    files: {
      'main.tex': String.raw`\documentclass[aspectratio=169]{beamer}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage[spanish]{babel}
\usepackage{amsmath,booktabs,xcolor,graphicx}
\usepackage{tikz}
\usetikzlibrary{babel}
\usetheme{Madrid}
\usecolortheme{whale}

\title{Título de la presentación}
\subtitle{Subtítulo opcional}
\author{Nombre Apellido}
\institute{Institución}
\date{\today}

\begin{document}

\begin{frame}
\titlepage
\end{frame}

\begin{frame}{Índice}
\tableofcontents
\end{frame}

\section{Introducción}
\begin{frame}{Introducción}
\begin{itemize}
  \item Primer punto importante.
  \item Segundo punto, con matemáticas: $E = mc^2$.
  \item Tercer punto.
\end{itemize}
\end{frame}

\section{Desarrollo}
\begin{frame}{Dos columnas}
\begin{columns}
\begin{column}{0.5\textwidth}
\begin{block}{Idea clave}
Texto del bloque principal de la diapositiva.
\end{block}
\end{column}
\begin{column}{0.5\textwidth}
\centering
\begin{tikzpicture}[scale=0.9]
  \draw[->] (-0.2,0) -- (3.2,0) node[right]{$x$};
  \draw[->] (0,-0.2) -- (0,2.2) node[above]{$y$};
  \draw[thick,blue,domain=0:3,samples=50] plot (\x,{0.22*\x*\x});
\end{tikzpicture}
\end{column}
\end{columns}
\end{frame}

\begin{frame}{Conclusiones}
\begin{alertblock}{Para recordar}
Mensaje final de la presentación.
\end{alertblock}
\end{frame}

\end{document}
`,
    },
  },
  {
    id: 'carta', name: 'Carta formal', desc: 'Carta con remitente, destinatario, asunto y firma.',
    files: {
      'main.tex': String.raw`\documentclass[11pt]{letter}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage[spanish]{babel}
\usepackage[margin=2.5cm]{geometry}

\signature{Nombre Apellido\\Cargo o institución}
\address{Calle Ejemplo 123\\Ciudad, C.P. 00000}

\begin{document}
\begin{letter}{Destinatario\\Empresa o institución\\Ciudad}

\opening{Estimado/a señor/a:}

Por medio de la presente me permito dirigirme a usted para
exponer el motivo de esta carta.

En el segundo párrafo se desarrolla el asunto principal, con
los datos y argumentos necesarios.

Agradezco de antemano su atención y quedo a su disposición
para cualquier aclaración.

\closing{Atentamente,}

\encl{Documento adjunto (opcional)}
\end{letter}
\end{document}
`,
    },
  },
  {
    id: 'cv', name: 'Currículum (CV)', desc: 'CV limpio de una página con secciones y datos de contacto.',
    files: {
      'main.tex': String.raw`\documentclass[11pt]{article}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage[spanish]{babel}
\usepackage[margin=1.8cm]{geometry}
\usepackage{xcolor,hyperref,enumitem,titlesec}
\definecolor{acento}{HTML}{1F6FEB}
\titleformat{\section}{\large\bfseries\color{acento}}{}{0em}{}[\titlerule]
\titlespacing{\section}{0pt}{14pt}{6pt}
\pagestyle{empty}

\begin{document}
\begin{center}
{\Huge\bfseries Nombre Apellido}\\[4pt]
{\color{acento} Profesión o puesto objetivo}\\[4pt]
correo@ejemplo.com \quad\textbullet\quad +52 000 000 0000
\quad\textbullet\quad Ciudad, País
\end{center}

\section{Perfil}
Resumen profesional en dos o tres líneas: experiencia, especialidad
y lo que buscas.

\section{Experiencia}
\textbf{Puesto} — Empresa \hfill 2022 -- Actualidad
\begin{itemize}[leftmargin=*,nosep]
  \item Logro medible con impacto en el equipo o negocio.
  \item Responsabilidad principal del puesto.
\end{itemize}

\textbf{Puesto anterior} — Empresa \hfill 2019 -- 2022
\begin{itemize}[leftmargin=*,nosep]
  \item Logro o proyecto destacado.
\end{itemize}

\section{Educación}
\textbf{Grado académico} — Universidad \hfill 2015 -- 2019

\section{Habilidades}
LaTeX, trabajo en equipo, comunicación, herramientas del área.

\section{Idiomas}
Español (nativo), inglés (intermedio).
\end{document}
`,
    },
  },
  {
    id: 'examen', name: 'Examen', desc: 'Examen con preguntas, puntos y espacio para responder.',
    files: {
      'main.tex': String.raw`\documentclass[11pt]{exam}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage[spanish]{babel}
\usepackage[margin=2cm]{geometry}
\usepackage{amsmath,amssymb,xcolor}
\pointpoints{punto}{puntos}
\renewcommand{\solutiontitle}{\noindent\textbf{Solución:}\enspace}

\begin{document}
\begin{center}
{\Large\bfseries Examen de Matemáticas}\\[4pt]
Nombre: \rule{7cm}{0.4pt} \qquad Fecha: \today\\[4pt]
Instrucciones: responde cada pregunta mostrando tu procedimiento.
\end{center}

\begin{questions}
\question[10] Calcula la derivada de $f(x) = x^3 - 4x^2 + 7x - 2$.
\vspace{3cm}

\question[15] Resuelve la ecuación $x^2 - 5x + 6 = 0$.
\vspace{3cm}

\question[20] Una caja contiene 3 bolas rojas y 5 azules. ¿Cuál es
la probabilidad de sacar una bola roja?
\begin{choices}
  \choice $\frac{3}{5}$
  \CorrectChoice $\frac{3}{8}$
  \choice $\frac{5}{8}$
  \choice $\frac{1}{3}$
\end{choices}
\vspace{2cm}

\question[15] Explica con tus palabras qué significa que una
función sea continua en un punto.
\vspace{4cm}
\end{questions}

\begin{center}
\textbf{Total: \numpoints{} puntos}
\end{center}
\end{document}
`,
    },
  },
  {
    id: 'tarea', name: 'Tarea / Ejercicios', desc: 'Tarea con ejercicios numerados y soluciones en cajas.',
    files: {
      'main.tex': String.raw`\documentclass[11pt]{article}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage[spanish,es-tabla]{babel}
\usepackage[margin=2.2cm]{geometry}
\usepackage{amsmath,amssymb,xcolor,enumitem}
\usepackage[most]{tcolorbox}
\newtcolorbox{solucion}{colback=green!5,colframe=green!50!black,
  title=Solución, fonttitle=\bfseries}

\title{Tarea 1: Ecuaciones diferenciales}
\author{Nombre Apellido}
\date{\today}

\begin{document}
\maketitle

\section*{Ejercicio 1}
Resuelve la ecuación diferencial $y' = 2xy$ con $y(0)=1$.

\begin{solucion}
Separando variables: $\frac{dy}{y} = 2x\,dx$, de donde
$\ln|y| = x^2 + C$ y por tanto $y = e^{x^2}$.
\end{solucion}

\section*{Ejercicio 2}
Calcula $\int_0^1 (3x^2+2x)\,dx$.

\begin{solucion}
$\int_0^1 (3x^2+2x)\,dx = \left[x^3+x^2\right]_0^1 = 2$.
\end{solucion}

\section*{Ejercicio 3}
Demuestra que $\sqrt{2}$ es irracional.

\begin{solucion}
Por contradicción: supón $\sqrt{2} = p/q$ en términos mínimos\ldots
\end{solucion}

\end{document}
`,
    },
  },
  {
    id: 'articulo-cientifico', name: 'Artículo científico', featured: true,
    desc: 'Resumen, palabras clave, metodología, resultados con tabla y figura, discusión y referencias BibLaTeX.',
    files: {
      'main.tex': String.raw`\documentclass[11pt]{article}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage[spanish,es-tabla]{babel}
\usepackage[margin=2.2cm]{geometry}
\usepackage{amsmath,amssymb,booktabs,xcolor,graphicx,hyperref}
\usepackage{tikz}
\usetikzlibrary{babel}
\usepackage[backend=biber,style=numeric]{biblatex}
\addbibresource{refs.bib}

\title{Título del artículo científico}
\author{Nombre Apellido\thanks{Institución, correo@ejemplo.com}}
\date{\today}

\begin{document}
\maketitle

\begin{abstract}
Resumen del trabajo en 150--250 palabras: problema estudiado,
método empleado, resultados principales y conclusión. Debe poder
leerse de forma independiente del resto del artículo.

\medskip
\noindent\textbf{Palabras clave:} palabra uno, palabra dos,
palabra tres, palabra cuatro.
\end{abstract}

\section{Introducción}
Contexto del problema, trabajos previos y objetivo del estudio.
Cita de ejemplo \cite{ejemplo2026} y referencia clásica
\cite{knuth1984}.

\section{Metodología}
Descripción reproducible del procedimiento: materiales, diseño
experimental y análisis estadístico. La ecuación central es
\begin{equation}
  E = mc^2,
  \label{eq:energia}
\end{equation}
donde $E$ es la energía, $m$ la masa y $c$ la velocidad de la luz.

\section{Resultados}
Los resultados principales se resumen en la tabla~\ref{tab:resultados}
y en la figura~\ref{fig:curva}.

\begin{table}[h]
\centering
\begin{tabular}{lcr}
\toprule
Grupo & $n$ & Media $\pm$ DE\\
\midrule
Control & 30 & $10.2 \pm 1.1$\\
Tratamiento & 30 & $14.7 \pm 1.3$\\
\bottomrule
\end{tabular}
\caption{Resultados por grupo}
\label{tab:resultados}
\end{table}

\begin{figure}[h]
\centering
\begin{tikzpicture}[scale=1.1]
  \draw[->] (-0.2,0) -- (4.2,0) node[right]{$x$};
  \draw[->] (0,-0.2) -- (0,2.6) node[above]{$y$};
  \draw[thick,blue,domain=0:4,samples=60] plot (\x,{0.15*\x*\x});
  \node at (3.1,0.6) {$y=0.15x^2$};
\end{tikzpicture}
\caption{Curva de resultados. Sustitúyela por tu gráfica o imagen
con \texttt{\textbackslash includegraphics}.}
\label{fig:curva}
\end{figure}

\section{Discusión}
Interpretación de los resultados, comparación con la literatura,
limitaciones del estudio y trabajo futuro.

\section{Conclusiones}
Conclusión principal en dos o tres frases, sin repetir el resumen.

\printbibliography
\end{document}
`,
      'refs.bib': BIB,
    },
  },
  {
    id: 'libro', name: 'Libro', featured: true,
    desc: 'Portada, índice y capítulos en archivos separados, listos para escribir por partes.',
    files: {
      'main.tex': String.raw`\documentclass[11pt,oneside]{book}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage[spanish,es-tabla]{babel}
\usepackage[margin=2.5cm]{geometry}
\usepackage{amsmath,booktabs,xcolor,graphicx,hyperref}
\usepackage{tikz}
\usetikzlibrary{babel}

\title{Título del libro}
\author{Nombre Apellido}
\date{\today}

\begin{document}

\begin{titlepage}
\begin{center}
\vspace*{3cm}
{\Huge\bfseries Título del libro\par}
\vspace{1.2cm}
{\Large Un subtítulo descriptivo\par}
\vspace{2.5cm}
{\large Nombre Apellido\par}
\vfill
{\large \today\par}
\end{center}
\end{titlepage}

\frontmatter
\tableofcontents

\mainmatter
\include{capitulo1}
\include{capitulo2}

\backmatter
\chapter*{Epílogo}
Texto de cierre del libro.

\bibliographystyle{plain}
\bibliography{refs}
\end{document}
`,
      'capitulo1.tex': String.raw`\chapter{El comienzo}
Primer capítulo del libro. Cada capítulo vive en su propio archivo
(\texttt{capitulo1.tex}, \texttt{capitulo2.tex}), así el proyecto se
mantiene ordenado aunque crezca.

\section{Primera escena}
Texto de la primera sección. Puedes citar con \cite{knuth1984} y
usar matemáticas como $a^2 + b^2 = c^2$.

\section{Desarrollo}
Más texto del capítulo uno.
`,
      'capitulo2.tex': String.raw`\chapter{El desarrollo}
Segundo capítulo. Para añadir más, crea \texttt{capitulo3.tex} en el
explorador y agrega \texttt{\textbackslash include\{capitulo3\}} en
\texttt{main.tex}.

\section{Un giro}
Texto de la sección.

\begin{table}[h]
\centering
\begin{tabular}{lr}
\toprule
Elemento & Cantidad\\
\midrule
Capítulos & 2\\
Páginas & \ldots\\
\bottomrule
\end{tabular}
\caption{Datos del libro}
\end{table}
`,
      'refs.bib': BIB,
    },
  },
  {
    id: 'recetario', name: 'Recetario', featured: true,
    desc: 'Portada, índice y recetas con ingredientes, preparación, tiempos y porciones en cajas de colores.',
    files: {
      'main.tex': String.raw`\documentclass[11pt]{article}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage[spanish,es-tabla]{babel}
\usepackage[margin=2.2cm]{geometry}
\usepackage{xcolor,graphicx,hyperref,enumitem}
\usepackage[most]{tcolorbox}
\definecolor{terracota}{HTML}{C05621}
\definecolor{crema}{HTML}{FFF7E8}
\newtcolorbox{receta}[1]{colback=crema,colframe=terracota,
  title=#1,fonttitle=\bfseries,breakable}

\title{Mi recetario}
\author{Nombre Apellido}
\date{\today}

\begin{document}

\begin{titlepage}
\begin{center}
\vspace*{3cm}
{\Huge\bfseries\color{terracota} Mi recetario\par}
\vspace{1cm}
{\Large Recetas de casa, paso a paso\par}
\vspace{2.5cm}
{\large Nombre Apellido\par}
\vfill
{\large \today\par}
\end{center}
\end{titlepage}

\tableofcontents
\newpage

\section{Platos fuertes}

\begin{receta}{Arroz con pollo}
\textbf{Tiempo:} 45 minutos \quad \textbf{Porciones:} 4 \quad
\textbf{Dificultad:} Fácil

\medskip
\textbf{Ingredientes}
\begin{itemize}[leftmargin=*,nosep]
  \item 2 tazas de arroz
  \item 500 g de pollo en piezas
  \item 1 cebolla y 2 dientes de ajo
  \item 4 tazas de caldo de pollo
  \item Sal, pimienta y comino al gusto
\end{itemize}

\medskip
\textbf{Preparación}
\begin{enumerate}[leftmargin=*,nosep]
  \item Dora el pollo en una olla con un poco de aceite y reserva.
  \item Sofríe la cebolla y el ajo; agrega el arroz y tuesta 2 minutos.
  \item Vierte el caldo, regresa el pollo y sazona.
  \item Tapa y cocina a fuego bajo 20 minutos. Deja reposar 5 minutos.
\end{enumerate}
\end{receta}

\section{Postres}

\begin{receta}{Flan de caramelo}
\textbf{Tiempo:} 1 hora + refrigeración \quad \textbf{Porciones:} 8
\quad \textbf{Dificultad:} Media

\medskip
\textbf{Ingredientes}
\begin{itemize}[leftmargin=*,nosep]
  \item 1 lata de leche condensada
  \item 1 lata de leche evaporada
  \item 5 huevos
  \item 1 cucharada de vainilla
  \item 1 taza de azúcar para el caramelo
\end{itemize}

\medskip
\textbf{Preparación}
\begin{enumerate}[leftmargin=*,nosep]
  \item Derrite el azúcar hasta formar caramelo y cubre el molde.
  \item Licúa las leches, los huevos y la vainilla.
  \item Vierte en el molde y hornea a baño maría a 180\,$^\circ$C
        durante 50 minutos.
  \item Refrigera al menos 4 horas y desmolda.
\end{enumerate}
\end{receta}

\end{document}
`,
    },
  },
  {
    id: 'articulo-ieee', name: 'Artículo IEEE', featured: true,
    desc: 'Formato journal IEEEtran a dos columnas, con babel en español, ecuaciones, tabla booktabs y referencias estilo IEEE.',
    files: {
      'main.tex': String.raw`\documentclass[journal]{IEEEtran}

% ================= PAQUETES =================
\usepackage[utf8]{inputenc}
\usepackage[spanish]{babel}
\usepackage{amsmath}
\usepackage{amssymb}
\usepackage{graphicx}
\usepackage{cite}
\usepackage{hyperref}
\usepackage{booktabs}
\usepackage{array}
\usepackage{float}
\usepackage{geometry}

% ================= TÍTULO Y AUTORES =================
\title{%
  {\small Universidad Autónoma del Estado de México\\
  Facultad de Ciencias\\
  Licenciatura en Física\\[6pt]}
  Título del artículo en formato IEEE}

\author{Nombre Apellido,~\IEEEmembership{Estudiante}
\thanks{Manuscrito recibido el \today. Facultad de Ciencias,
Universidad Autónoma del Estado de México.}}

\markboth{Revista de Ejemplo, Vol.~1, Núm.~1, 2026}%
{Apellido: Título del artículo en formato IEEE}

\begin{document}

\maketitle

\begin{abstract}
Resumen breve del trabajo: el problema estudiado, el método empleado y
el resultado principal, en unas 150 palabras. Este documento usa la
clase \texttt{IEEEtran} en modo \texttt{journal} (dos columnas) y se
compiló 100\,\% en el dispositivo, sin internet.
\end{abstract}

\begin{IEEEkeywords}
palabra clave uno, palabra clave dos, física, formato IEEE
\end{IEEEkeywords}

\section{Introducción}
\IEEEPARstart{E}{n} esta sección se presenta el contexto del problema,
su importancia y el objetivo del trabajo, citando la literatura
previa \cite{knuth1984,ejemplo2026}. Acentos y signos: á é í ó ú ñ ¡¿

\section{Marco teórico}
La ecuación de onda en una dimensión es
\begin{equation}
  \frac{\partial^2 u}{\partial x^2}
  = \frac{1}{v^2}\,\frac{\partial^2 u}{\partial t^2},
  \label{eq:onda}
\end{equation}
donde $v$ es la velocidad de propagación. La energía total del sistema
se escribe como
\begin{equation}
  E = \sum_{i=1}^{n} \frac{1}{2} m_i v_i^2 + U,
  \label{eq:energia}
\end{equation}
y el conjunto de los números reales se denota $\mathbb{R}$.

\section{Metodología}
Describe aquí el procedimiento experimental o numérico, los
instrumentos y las condiciones de medición. La Tabla~\ref{tab:datos}
resume los valores obtenidos.

\begin{table}[!t]
  \caption{Resultados de ejemplo}
  \label{tab:datos}
  \centering
  \begin{tabular}{lcr}
    \toprule
    Magnitud & Símbolo & Valor \\
    \midrule
    Velocidad & $v$ & $3.0\times10^{8}$ m/s \\
    Energía   & $E$ & $1.6\times10^{-19}$ J \\
    Frecuencia & $f$ & $5.0\times10^{14}$ Hz \\
    \bottomrule
  \end{tabular}
\end{table}

\section{Resultados y discusión}
Comenta los resultados de la Tabla~\ref{tab:datos} y compáralos con
lo esperado según la ecuación~\eqref{eq:onda}. Explica las posibles
fuentes de error y su magnitud.

\section{Conclusiones}
Resume las conclusiones principales y el trabajo futuro.

\bibliographystyle{IEEEtran}
\bibliography{refs}

\end{document}
`,
      'refs.bib': BIB,
    },
  },
  {
    id: 'en-blanco', name: 'Documento en blanco', featured: true,
    desc: 'Documento mínimo en español, listo para escribir desde cero.',
    files: {
      'main.tex': String.raw`\documentclass[11pt]{article}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage[spanish,es-tabla]{babel}
\usepackage[margin=2.2cm]{geometry}
\usepackage{amsmath,graphicx,xcolor,hyperref}

\title{Título}
\author{Nombre Apellido}
\date{\today}

\begin{document}
\maketitle

Escribe aquí tu documento.

\end{document}
`,
    },
  },
];
