(function () {
  "use strict";

  document.documentElement.classList.add("js");

  var todos = window.PROYECTOS || [];
  // Solo se muestran los proyectos marcados como publicados en proyectos.js
  var proyectos = todos.filter(function (p) { return p.publicado === true; });
  var reducido = window.matchMedia("(prefers-reduced-motion: reduce)");
  var punteroFino = window.matchMedia("(hover: hover) and (pointer: fine)");

  /* ---------- Galería ---------- */
  var galeria = document.getElementById("galeria");

  proyectos.forEach(function (p, i) {
    var num = String(i + 1).padStart(2, "0");
    var li = document.createElement("li");
    li.className = "proyecto revelar";
    li.style.setProperty("--retraso", i * 70 + "ms");
    li.innerHTML =
      '<button type="button" class="proyecto-boton" aria-label="Reproducir ' + escapar(p.titulo) + ", " + escapar(p.categoria) + '">' +
        '<span class="proyecto-medio">' +
          '<img src="' + p.miniatura + '" alt="Fotograma del video ' + escapar(p.titulo) + '" loading="lazy" decoding="async" width="720" height="1280">' +
          '<span class="proyecto-respaldo" aria-hidden="true">' +
            '<span class="proyecto-respaldo-num cristal" data-texto="' + num + '">' + num + "</span>" +
            '<span class="proyecto-respaldo-texto">' + escapar(p.categoria) + "</span>" +
          "</span>" +
          '<span class="proyecto-indice" aria-hidden="true">' + num + " / " + String(proyectos.length).padStart(2, "0") + "</span>" +
          '<span class="proyecto-play" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M8 5.5v13a1 1 0 0 0 1.5.86l10.6-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z"/></svg>' +
            "Reproducir" +
          "</span>" +
        "</span>" +
        '<span class="proyecto-info">' +
          '<span class="proyecto-categoria">' + escapar(p.categoria) + "</span>" +
          '<span class="proyecto-titulo">' + escapar(p.titulo) + "</span>" +
        "</span>" +
      "</button>";

    var medio = li.querySelector(".proyecto-medio");
    var img = li.querySelector("img");
    img.addEventListener("error", function () { medio.classList.add("sin-miniatura"); });
    if (img.complete && img.naturalWidth === 0) medio.classList.add("sin-miniatura");

    li.querySelector(".proyecto-boton").addEventListener("click", function () { abrir(i); });

    // Vista previa silenciosa al pasar el ratón (solo escritorio y sin movimiento reducido)
    var previa = null;
    medio.addEventListener("mouseenter", function () {
      if (!punteroFino.matches || reducido.matches) return;
      if (!previa) {
        previa = document.createElement("video");
        previa.muted = true;
        previa.loop = true;
        previa.playsInline = true;
        previa.preload = "none";
        previa.setAttribute("aria-hidden", "true");
        previa.src = p.video;
        previa.addEventListener("playing", function () { medio.classList.add("previa"); });
        medio.insertBefore(previa, medio.querySelector(".proyecto-indice"));
      }
      var promesa = previa.play();
      if (promesa && promesa.catch) promesa.catch(function () {});
    });
    medio.addEventListener("mouseleave", function () {
      if (!previa) return;
      previa.pause();
      medio.classList.remove("previa");
    });

    galeria.appendChild(li);
  });

  if (proyectos.length) document.getElementById("galeria-bloque").hidden = false;

  /* ---------- Tarjetas de categoría ---------- */
  document.querySelectorAll(".categoria").forEach(function (tarjeta) {
    var grupo = tarjeta.getAttribute("data-grupo");
    var n = proyectos.filter(function (p) { return p.grupo === grupo; }).length;
    var estado = tarjeta.querySelector("[data-estado]");
    if (n && estado) {
      estado.classList.add("activo");
      estado.lastChild.textContent = n + (n === 1 ? " pieza publicada" : " piezas publicadas");
    }

    // Inclinación 3D sutil siguiendo el puntero (solo escritorio, sin movimiento reducido)
    if (!punteroFino.matches || reducido.matches) return;
    var escena = tarjeta.querySelector(".escena");
    tarjeta.addEventListener("pointermove", function (e) {
      var r = tarjeta.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5;
      var y = (e.clientY - r.top) / r.height - 0.5;
      escena.style.setProperty("--giro-x", (-y * 10).toFixed(2) + "deg");
      escena.style.setProperty("--giro-y", (x * 14).toFixed(2) + "deg");
    });
    tarjeta.addEventListener("pointerleave", function () {
      escena.style.setProperty("--giro-x", "0deg");
      escena.style.setProperty("--giro-y", "0deg");
    });
  });

  /* ---------- Reproductor ---------- */
  var dialogo = document.getElementById("reproductor");
  var video = document.getElementById("rep-video");
  var aviso = document.getElementById("rep-aviso");
  var actual = 0;
  var origenFoco = null;

  video.addEventListener("error", function () { if (video.getAttribute("src")) aviso.hidden = false; });

  function cargar(i) {
    actual = (i + proyectos.length) % proyectos.length;
    var p = proyectos[actual];
    aviso.hidden = true;
    video.pause();
    video.poster = p.miniatura;
    video.src = p.video;
    video.setAttribute("aria-label", "Video: " + p.titulo);
    document.getElementById("rep-categoria").textContent = p.categoria;
    document.getElementById("rep-titulo").textContent = p.titulo;
    document.getElementById("rep-descripcion").textContent = p.descripcion;
    var promesa = video.play(); // gesto del usuario: se permite sonido
    if (promesa && promesa.catch) promesa.catch(function () {});
  }

  function abrir(i) {
    origenFoco = document.activeElement;
    if (typeof dialogo.showModal === "function") dialogo.showModal();
    else dialogo.setAttribute("open", "");
    document.body.style.overflow = "hidden";
    cargar(i);
    document.getElementById("rep-cerrar").focus({ preventScroll: true });
  }

  function cerrar() {
    video.pause();
    video.removeAttribute("src");
    video.load();
    if (dialogo.open) {
      if (typeof dialogo.close === "function") dialogo.close();
      else dialogo.removeAttribute("open");
    }
  }

  dialogo.addEventListener("close", function () {
    video.pause();
    document.body.style.overflow = "";
    if (origenFoco && origenFoco.focus) origenFoco.focus({ preventScroll: true });
  });
  document.getElementById("rep-cerrar").addEventListener("click", cerrar);
  document.getElementById("rep-anterior").addEventListener("click", function () { cargar(actual - 1); });
  document.getElementById("rep-siguiente").addEventListener("click", function () { cargar(actual + 1); });
  dialogo.addEventListener("click", function (e) {
    if (e.target === dialogo || e.target.classList.contains("rep-caja")) cerrar();
  });
  dialogo.addEventListener("keydown", function (e) {
    if (e.target === video) return;
    if (e.key === "ArrowRight") cargar(actual + 1);
    if (e.key === "ArrowLeft") cargar(actual - 1);
  });

  /* ---------- Aparición al hacer scroll ---------- */
  var revelables = document.querySelectorAll(".revelar");
  if ("IntersectionObserver" in window && !reducido.matches) {
    var obs = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("visible"); obs.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    revelables.forEach(function (el) { obs.observe(el); });
  } else {
    revelables.forEach(function (el) { el.classList.add("visible"); });
  }

  /* ---------- Menú activo ---------- */
  var enlaces = document.querySelectorAll(".menu a");
  if ("IntersectionObserver" in window) {
    var obsMenu = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        if (!en.isIntersecting) return;
        enlaces.forEach(function (a) {
          a.setAttribute("aria-current", a.getAttribute("href") === "#" + en.target.id ? "true" : "false");
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    document.querySelectorAll("main section[id]").forEach(function (s) { obsMenu.observe(s); });
  }

  /* ---------- Reflejo del cristal que sigue al puntero ---------- */
  if (punteroFino.matches && !reducido.matches) {
    var pendiente = false;
    window.addEventListener("pointermove", function (e) {
      if (pendiente) return;
      pendiente = true;
      requestAnimationFrame(function () {
        var x = (e.clientX / window.innerWidth) * 100;
        var y = (e.clientY / window.innerHeight) * 100;
        document.documentElement.style.setProperty("--luz-x", x.toFixed(1) + "%");
        document.documentElement.style.setProperty("--luz-y", y.toFixed(1) + "%");
        pendiente = false;
      });
    }, { passive: true });
  }

  /* ---------- Timecode decorativo de la portada ---------- */
  var tc = document.getElementById("timecode");
  if (tc && !reducido.matches) {
    var inicio = performance.now();
    var activo = true;
    var obsTc = "IntersectionObserver" in window
      ? new IntersectionObserver(function (e) { activo = e[0].isIntersecting; if (activo) requestAnimationFrame(tick); })
      : null;
    if (obsTc) obsTc.observe(tc);
    function tick(ahora) {
      if (!activo) return;
      var t = (ahora - inicio) / 1000;
      var f = Math.floor((t % 1) * 30);
      var s = Math.floor(t) % 60;
      var m = Math.floor(t / 60) % 60;
      var h = Math.floor(t / 3600);
      tc.textContent = [h, m, s, f].map(function (n) { return String(n).padStart(2, "0"); }).join(":");
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function escapar(t) {
    return String(t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
})();
