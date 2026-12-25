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
    id: 'beamer', name: 'Presentación Beamer', desc: 'Diapositivas con tema Madrid, bloques, columnas y TikZ.',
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
];
