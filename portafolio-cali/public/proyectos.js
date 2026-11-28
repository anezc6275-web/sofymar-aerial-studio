/*
 * PROYECTOS DEL PORTAFOLIO
 * ------------------------------------------------------------
 * Para cambiar un proyecto, edita sus textos aquí.
 * Para añadir uno nuevo, copia un bloque { ... } y cambia:
 *   - video:     ruta del video optimizado en public/videos/
 *   - miniatura: ruta de la imagen en public/images/
 *
 *   - grupo:     "suplementos", "empresas" o "fitness" (para el contador de cada categoría)
 *   - publicado: true para que aparezca en la web (déjalo en false hasta tener el video)
 *
 * Mientras ningún proyecto esté publicado, la sección muestra solo las
 * tarjetas de categoría y la galería de videos permanece oculta.
 *
 * Los títulos y descripciones son provisionales y neutros:
 * no atribuyen clientes, marcas, resultados ni beneficios.
 * Revísalos después de ver cada video completo.
 */
window.PROYECTOS = [
  {
    id: "publicidad-eb5-inversion",
    grupo: "empresas",
    publicado: false,
    titulo: "Inversión EB-5",
    categoria: "Publicidad para empresas",
    descripcion:
      "Pieza vertical con presentador a cámara, tipografía animada y textos de apoyo para redes sociales.",
    video: "videos/publicidad-eb5-inversion.mp4",
    miniatura: "images/publicidad-eb5-inversion.jpg",
  },
  {
    id: "publicidad-eb5-estatus",
    grupo: "empresas",
    publicado: false,
    titulo: "Ajuste de estatus",
    categoria: "Publicidad para empresas",
    descripcion:
      "Video vertical con presentador, titulares en pantalla y ritmo de edición pensado para retener la atención.",
    video: "videos/publicidad-eb5-estatus.mp4",
    miniatura: "images/publicidad-eb5-estatus.jpg",
  },
  {
    id: "fitness-lethanfit",
    grupo: "fitness",
    publicado: false,
    titulo: "Entrenamiento y evento deportivo",
    categoria: "Fitness / deportivo",
    descripcion:
      "Contenido de gimnasio con demostración de ejercicio y promoción de un evento deportivo.",
    video: "videos/fitness-lethanfit.mp4",
    miniatura: "images/fitness-lethanfit.jpg",
  },
  {
    id: "publicidad-suplemento",
    grupo: "suplementos",
    publicado: false,
    titulo: "Presentación de producto",
    categoria: "Publicidad de suplementos",
    descripcion:
      "Presentadora con producto, planos de preparación de la bebida y gráficos de apoyo.",
    video: "videos/publicidad-suplemento.mp4",
    miniatura: "images/publicidad-suplemento.jpg",
  },
  {
    id: "contenido-modelos-ia-fitness",
    grupo: "fitness",
    publicado: false,
    titulo: "Moda deportiva con modelos digitales",
    categoria: "Contenido fitness",
    descripcion:
      "Video explicativo con demostración de modelos digitales de ropa deportiva y planos del equipo de grabación.",
    video: "videos/contenido-modelos-ia-fitness.mp4",
    miniatura: "images/contenido-modelos-ia-fitness.jpg",
  },
];
