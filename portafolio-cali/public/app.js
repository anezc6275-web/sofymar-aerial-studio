(function () {
  "use strict";

  document.documentElement.classList.add("js");

  var todos = window.PROYECTOS || [];
  // Solo se muestran los proyectos marcados como publicados en proyectos.js
  var proyectos = todos.filter(function (p) { return p.publicado === true; });
  var reducido = window.matchMedia("(prefers-reduced-motion: reduce)");
  var punteroFino = window.matchMedia("(hover: hover) and (pointer: fine)");
  var hayIO = "IntersectionObserver" in window;

  /* =========================================================
     Galería de videos (oculta hasta que haya proyectos publicados)
     ========================================================= */
  var galeria = document.getElementById("galeria");

  proyectos.forEach(function (p, i) {
    var num = String(i + 1).padStart(2, "0");
    var li = document.createElement("li");
    li.className = "proyecto";
    li.setAttribute("data-revelar", "arriba");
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

  /* =========================================================
     Tarjetas de categoría: contador e inclinación 3D
     ========================================================= */
  document.querySelectorAll(".categoria").forEach(function (tarjeta) {
    var grupo = tarjeta.getAttribute("data-grupo");
    var n = proyectos.filter(function (p) { return p.grupo === grupo; }).length;
    var estado = tarjeta.querySelector("[data-estado]");
    if (n && estado) {
      estado.classList.add("activo");
      estado.lastChild.textContent = n + (n === 1 ? " pieza publicada" : " piezas publicadas");
    }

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

  /* =========================================================
     Reproductor
     ========================================================= */
  var dialogo = document.getElementById("reproductor");
  var video = document.getElementById("rep-video");
  var aviso = document.getElementById("rep-aviso");
  var actual = 0;
  var origenFoco = null;

  video.addEventListener("error", function () { if (video.getAttribute("src")) aviso.hidden = false; });

  function cargar(i) {
    if (!proyectos.length) return;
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

  /* =========================================================
     Entradas al hacer scroll (izquierda, derecha, abajo, línea)
     Solo opacity/transform → fluido en Safari.
     ========================================================= */
  var revelables = Array.prototype.slice.call(document.querySelectorAll("[data-revelar]"));

  revelables.forEach(function (el) {
    var retraso;
    if (el.closest(".hero")) {
      // Portada: acompaña al nombre mientras se escribe
      var orden = { izq: 0, der: 1, linea: 2 };
      retraso = el.classList.contains("hero-etiqueta") ? 150 : 900 + (orden[el.getAttribute("data-revelar")] || 0) * 160;
    } else {
      // Escalonado entre hermanos que se revelan juntos
      var hermanos = Array.prototype.filter.call(el.parentElement.children, function (h) { return h.hasAttribute("data-revelar"); });
      retraso = Math.min(hermanos.indexOf(el), 5) * 120;
    }
    el.style.setProperty("--retraso", retraso + "ms");
    el.querySelectorAll(".escalon").forEach(function (h, i) { h.style.setProperty("--i", i); });
  });

  function mostrar(el) {
    el.classList.add("visible");
    // Terminada la entrada, el elemento recupera sus transiciones propias (hover, etc.)
    var espera = parseInt(el.style.getPropertyValue("--retraso"), 10) || 0;
    setTimeout(function () { el.removeAttribute("data-revelar"); }, espera + 2600);
  }

  if (hayIO && !reducido.matches) {
    var obsRevelar = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        if (en.isIntersecting) { mostrar(en.target); obsRevelar.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    revelables.forEach(function (el) { obsRevelar.observe(el); });
    // Al llegar al final de la página, mostrar lo que quede (el pie nunca supera el margen del observador)
    var alFinal = function () {
      if (window.innerHeight + window.scrollY < document.documentElement.scrollHeight - 4) return;
      document.querySelectorAll("[data-revelar]:not(.visible)").forEach(function (el) { mostrar(el); obsRevelar.unobserve(el); });
    };
    window.addEventListener("scroll", alFinal, { passive: true });
  } else {
    revelables.forEach(function (el) { el.classList.add("visible"); el.removeAttribute("data-revelar"); });
  }

  /* =========================================================
     Títulos escritos letra a letra
     - Letras negras: cada una entra con opacity/transform y un retraso propio.
     - Palabras de cristal: no se parten (Safari perdería el relleno de cristal);
       una máscara avanza letra a letra medida sobre el texto real.
     ========================================================= */
  var titulos = Array.prototype.slice.call(document.querySelectorAll(".titulo-animado"));
  var MS_LETRA = 34;

  function prepararTitulo(h) {
    if (!h.hasAttribute("aria-label")) h.setAttribute("aria-label", h.textContent.replace(/\s+/g, " ").trim());
    var pasos = [];
    (function recorrer(nodo) {
      Array.prototype.slice.call(nodo.childNodes).forEach(function (hijo) {
        if (hijo.nodeType === 3) {
          if (!hijo.textContent.trim()) return;
          var frag = document.createDocumentFragment();
          hijo.textContent.split(/(\s+)/).forEach(function (trozo) {
            if (!trozo) return;
            if (/^\s+$/.test(trozo)) { frag.appendChild(document.createTextNode(" ")); return; }
            var palabra = document.createElement("span");
            palabra.className = "palabra";
            palabra.setAttribute("aria-hidden", "true");
            Array.from(trozo).forEach(function (c) {
              var letra = document.createElement("span");
              letra.className = "letra";
              letra.textContent = c;
              palabra.appendChild(letra);
              pasos.push({ tipo: "letra", el: letra });
            });
            frag.appendChild(palabra);
          });
          hijo.parentNode.replaceChild(frag, hijo);
        } else if (hijo.nodeType === 1) {
          if (hijo.classList.contains("cristal")) pasos.push({ tipo: "cristal", el: hijo });
          else if (hijo.tagName !== "BR") recorrer(hijo);
        }
      });
    })(h);
    h._pasos = pasos;
  }

  function escribirCristal(el, retraso) {
    var texto = el.firstChild;
    var hecho = function () { el.classList.add("escrito"); destello(el, 120); };
    if (!texto || texto.nodeType !== 3 || typeof el.animate !== "function") {
      setTimeout(hecho, retraso);
      return 300;
    }
    var caja = el.getBoundingClientRect();
    var ancho = caja.width;
    var rango = document.createRange();
    var bordes = [];
    var primeraLinea = null;
    var unaLinea = true;
    for (var i = 0; i < texto.length; i++) {
      rango.setStart(texto, i);
      rango.setEnd(texto, i + 1);
      var r = rango.getBoundingClientRect();
      if (primeraLinea === null) primeraLinea = r.top;
      else if (Math.abs(r.top - primeraLinea) > r.height * 0.5) unaLinea = false;
      bordes.push(r.right - caja.left);
    }
    var tamFuente = parseFloat(getComputedStyle(el).fontSize) || 40;
    var ranura = Math.max(55, Math.min(125, tamFuente * 0.9)); // ms por letra, proporcional al tamaño
    var total = ranura * bordes.length;
    var animacion;

    if (unaLinea) {
      var ins = function (derecha) { return "inset(-40% " + derecha.toFixed(1) + "px -40% -10%)"; };
      var claves = [{ offset: 0, clipPath: ins(ancho) }];
      var previo = ancho;
      bordes.forEach(function (b, j) {
        claves.push({ offset: (j * ranura) / total, clipPath: ins(previo) });
        previo = Math.max(ancho - b, 0);
        claves.push({ offset: (j * ranura + ranura * 0.6) / total, clipPath: ins(previo) });
      });
      claves.push({ offset: 1, clipPath: ins(-ancho * 0.1) });
      animacion = el.animate(claves, { duration: total, delay: retraso, easing: "linear", fill: "both" });
    } else {
      // Palabra partida en varias líneas: aparición suave sin máscara
      total = 700;
      animacion = el.animate(
        [{ clipPath: "none", opacity: 0, transform: "translate3d(0,0.2em,0)" }, { clipPath: "none", opacity: 1, transform: "none" }],
        { duration: total, delay: retraso, easing: "cubic-bezier(0.16,1,0.3,1)", fill: "both" }
      );
    }
    animacion.onfinish = function () { hecho(); animacion.cancel(); };
    return total;
  }

  function escribir(h) {
    var t = h.classList.contains("hero-titulo") ? 250 : 0;
    h._pasos.forEach(function (paso) {
      if (paso.tipo === "letra") {
        paso.el.style.setProperty("--d", t + "ms");
        t += MS_LETRA;
      } else {
        t += escribirCristal(paso.el, t) * 0.92;
      }
    });
    // Fijar el estado inicial antes de activar las transiciones (Safari)
    void h.offsetWidth;
    h.classList.add("escribiendo");
  }

  if (!reducido.matches) {
    titulos.forEach(prepararTitulo);
    var iniciarTitulos = function () {
      if (iniciarTitulos.hecho) return;
      iniciarTitulos.hecho = true;
      if (!hayIO) { titulos.forEach(escribir); return; }
      var obsTitulos = new IntersectionObserver(function (entradas) {
        entradas.forEach(function (en) {
          if (en.isIntersecting) { escribir(en.target); obsTitulos.unobserve(en.target); }
        });
      }, { rootMargin: "0px 0px -10% 0px", threshold: 0.25 });
      titulos.forEach(function (h) { obsTitulos.observe(h); });
    };
    // Medir con la tipografía definitiva (sin esperar más de 1,2 s)
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(iniciarTitulos);
    setTimeout(iniciarTitulos, 1200);
  } else {
    document.querySelectorAll(".titulo-animado .cristal").forEach(function (c) { c.classList.add("escrito"); });
  }

  /* =========================================================
     Reflejos de cristal continuos
     Cada pocos segundos un reflejo recorre UNA palabra de cristal visible.
     Solo se repinta esa palabra durante 1,9 s: ligero para el iPhone.
     ========================================================= */
  var cristales = Array.prototype.slice.call(document.querySelectorAll(".titulo-animado .cristal"));
  var visibles = new Set();
  var ultimo = new Map();

  function destello(el, retraso) {
    if (reducido.matches) return;
    setTimeout(function () {
      if (el.classList.contains("destello")) return;
      ultimo.set(el, performance.now());
      el.classList.add("destello");
      setTimeout(function () { el.classList.remove("destello"); }, 2000);
      // En la portada, la luz cruza las dos palabras como un solo reflejo
      var hermano = el.closest(".hero-titulo") && el.nextElementSibling;
      if (hermano && hermano.classList.contains("cristal") && hermano.classList.contains("escrito")) destello(hermano, 220);
    }, retraso || 0);
  }

  if (hayIO && !reducido.matches) {
    var obsCristal = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        if (en.isIntersecting) visibles.add(en.target);
        else visibles.delete(en.target);
      });
    }, { threshold: 0.5 });
    cristales.forEach(function (c) { obsCristal.observe(c); });

    (function ciclo() {
      setTimeout(ciclo, 2600 + Math.random() * 2400);
      if (document.hidden) return;
      var ahora = performance.now();
      var elegido = null;
      visibles.forEach(function (c) {
        if (!c.classList.contains("escrito") || c.classList.contains("destello")) return;
        // La segunda palabra de la portada se ilumina junto con la primera
        if (c.closest(".hero-titulo") && c.previousElementSibling && c.previousElementSibling.classList.contains("cristal")) return;
        var hace = ahora - (ultimo.get(c) || 0);
        if (hace > 6500 && (!elegido || hace > ahora - (ultimo.get(elegido) || 0))) elegido = c;
      });
      if (elegido) destello(elegido, 0);
    })();
  }

  /* =========================================================
     Paralaje suave del nombre en la portada
     ========================================================= */
  var heroTitulo = document.getElementById("hero-titulo");
  if (heroTitulo && !reducido.matches) {
    var pendienteScroll = false;
    window.addEventListener("scroll", function () {
      if (pendienteScroll) return;
      pendienteScroll = true;
      requestAnimationFrame(function () {
        // El nombre sube un poco más rápido que la página: se aleja de la frase, nunca la pisa
        var y = Math.min(window.scrollY, window.innerHeight);
        heroTitulo.style.setProperty("--paralaje", (-y * 0.08).toFixed(1) + "px");
        pendienteScroll = false;
      });
    }, { passive: true });
  }

  /* =========================================================
     Menú activo
     ========================================================= */
  var enlaces = document.querySelectorAll(".menu a");
  if (hayIO) {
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

  /* =========================================================
     Reflejo del cristal que sigue al puntero (escritorio)
     ========================================================= */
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

  /* =========================================================
     Timecode decorativo de la portada
     ========================================================= */
  var tc = document.getElementById("timecode");
  if (tc && !reducido.matches) {
    var inicio = performance.now();
    var activo = true;
    var tick = function (ahora) {
      if (!activo) return;
      var t = (ahora - inicio) / 1000;
      var f = Math.floor((t % 1) * 30);
      var s = Math.floor(t) % 60;
      var m = Math.floor(t / 60) % 60;
      var h = Math.floor(t / 3600);
      tc.textContent = [h, m, s, f].map(function (n) { return String(n).padStart(2, "0"); }).join(":");
      requestAnimationFrame(tick);
    };
    if (hayIO) {
      new IntersectionObserver(function (e) {
        var antes = activo;
        activo = e[0].isIntersecting;
        if (activo && !antes) requestAnimationFrame(tick);
      }).observe(tc);
    }
    requestAnimationFrame(tick);
  }

  function escapar(t) {
    return String(t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
})();
