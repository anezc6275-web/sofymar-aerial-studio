"""Pruebas del puente. Sin internet ni gasto; solo escriben en .tmp-pruebas/.

  python3 -B test_puente.py
Tras ejecutar ./iniciar.sh también se prueban los scripts reales del paquete.
"""
import contextlib, glob, io, json, os, shutil, subprocess, sys, threading, unittest, urllib.error, urllib.request
import adaptar, comprobar, puente, simulador

AQUI = os.path.dirname(os.path.abspath(__file__))
TMP = os.path.join(AQUI, ".tmp-pruebas", str(os.getpid()))  # permite ejecutar clases en paralelo
OHS = os.path.join(AQUI, ".paquete") if os.path.isdir(os.path.join(AQUI, ".paquete", "skills")) else ""
BINARIO = b"\x89PNG\r\n\x1a\n\r\n--\x00\xff\r\n"  # incluye saltos que un lector ingenuo corrompería


class Base(unittest.TestCase):
    MAX, INFO = 5, None

    def setUp(self):
        shutil.rmtree(TMP, ignore_errors=True); os.makedirs(TMP)
        self.sim = simulador.Nube(object_info=self.INFO)
        self.iniciar(self.MAX)
        self.err = io.StringIO()
        r = contextlib.redirect_stderr(self.err); r.__enter__()
        self.addCleanup(r.__exit__, None, None, None)

    def iniciar(self, maximo, clave=simulador.CLAVE):
        self.srv = puente.crear_servidor(puente.Nube(self.sim.url, clave, espera_max=3), 0, maximo)
        threading.Thread(target=self.srv.serve_forever, args=(0.02,), daemon=True).start()
        self.url = f"http://127.0.0.1:{self.srv.server_port}"

    def tearDown(self):
        self.srv.shutdown(); self.srv.server_close(); self.sim.cerrar()
        shutil.rmtree(TMP, ignore_errors=True)
        self.assertFalse(self.sim.fuga_de_clave, "la clave llegó al almacenamiento")
        self.assertNotIn(simulador.CLAVE, self.err.getvalue())

    def pedir(self, ruta, obj=None, cab=None, crudo=False):
        datos = json.dumps(obj).encode() if obj is not None else None
        with urllib.request.urlopen(urllib.request.Request(self.url + ruta, datos, cab or {}), timeout=20) as r:
            return r.read() if crudo else json.loads(r.read())

    def falla(self, codigo, *a, **k):
        with self.assertRaises(urllib.error.HTTPError) as c:
            self.pedir(*a, **k)
        self.assertEqual(c.exception.code, codigo)
        return c.exception.reason

    def subir(self, nombre="foto ñ.png", datos=BINARIO):
        cuerpo = (f'--L\r\nContent-Disposition: form-data; name="image"; filename="{nombre}"\r\n'
                  "Content-Type: image/png\r\n\r\n").encode() + datos + b"\r\n--L--\r\n"
        q = urllib.request.Request(self.url + "/upload/image", cuerpo,
                                   {"Content-Type": "multipart/form-data; boundary=L"})
        with urllib.request.urlopen(q) as r:
            return json.loads(r.read())["name"]

    def enviar(self, flujo):
        return self.pedir("/prompt", {"prompt": flujo})["prompt_id"]

    def terminar(self, pid):
        for _ in range(5):
            h = self.pedir("/history/" + pid)
            if h: return h[pid]
        self.fail("no terminó")


GUARDAR = {"9": {"class_type": "SaveImage", "inputs": {"images": ["8", 0]}}}


class Puente(Base):
    def test_ciclo_completo(self):
        nombre = self.subir()
        pid = self.enviar({"1": {"class_type": "LoadImage", "inputs": {"image": nombre}}, **GUARDAR})
        ref = self.sim.trabajos[pid]["_flujo"]["1"]["inputs"]["image"]
        self.assertEqual(ref["__type"], "core/ASSET")
        self.assertEqual(self.sim.archivos[ref["info"]["id"]][0], BINARIO)
        self.assertEqual(self.pedir("/queue")["queue_pending"], [[0, pid]])
        h = self.terminar(pid)
        self.assertEqual(h["status"]["status_str"], "success")
        f = h["outputs"]["9"]["images"][0]
        self.assertEqual(self.pedir(f"/view?filename={f['filename']}&subfolder={f['subfolder']}", crudo=True), simulador.png())

    def test_sobrevive_a_un_reinicio(self):
        nombre = self.subir(); pid = self.enviar(GUARDAR)
        self.srv.shutdown(); self.srv.server_close(); self.iniciar(5)
        self.enviar({"1": {"class_type": "LoadImage", "inputs": {"image": nombre}}})
        self.assertEqual(self.terminar(pid)["status"]["status_str"], "success")

    def test_texto(self):
        h = self.terminar(self.enviar({"3": {"class_type": "PreviewAny", "inputs": {}}}))
        self.assertEqual(json.loads(h["outputs"]["3"]["text"][0])[0]["text"], "¡hola!")

    def test_nombres_repetidos_no_se_pisan(self):
        h = self.terminar(self.enviar({**GUARDAR, "10": GUARDAR["9"]}))
        self.assertNotEqual(*(h["outputs"][n]["images"][0]["filename"] for n in ("9", "10")))

    def test_error_de_gpu(self):
        h = self.terminar(self.enviar({"7": {"class_type": "FalloSimulado", "inputs": {}}}))
        self.assertEqual(h["status"]["status_str"], "error")
        self.assertIn("Memoria", h["status"]["messages"][0][1]["exception_message"])

    def test_cancelar(self):
        pid = self.enviar(GUARDAR)
        self.pedir("/queue", {"delete": [pid]})
        self.assertEqual(self.sim.trabajos[pid]["status"], "canceled")
        self.assertEqual(self.terminar(pid)["status"]["status_str"], "error")

    # ---- protección del gasto
    def test_solo_lectura_por_defecto(self):
        self.srv.shutdown(); self.srv.server_close(); self.iniciar(0)
        self.assertIn("solo lectura", self.falla(403, "/prompt", {"prompt": GUARDAR}))
        with self.assertRaises(urllib.error.HTTPError): self.subir()
        self.assertEqual(self.sim.peticiones, [])

    def test_suscripcion_inactiva_no_se_reintenta(self):
        self.sim.fallos = [(429, "subscription_inactive", None)]
        self.assertIn("subscription_inactive", self.falla(429, "/history/abc"))
        self.assertEqual(len(self.sim.peticiones), 1)

    def test_limite_de_trabajos(self):
        for _ in range(5): self.enviar(GUARDAR)
        self.falla(403, "/prompt", {"prompt": GUARDAR})
        self.assertEqual(len(self.sim.trabajos), 5)

    def test_no_repite_envios_dudosos(self):
        self.sim.fallos = [(503, "database_unavailable", {"Retry-After": "0"})]
        self.falla(503, "/prompt", {"prompt": GUARDAR})
        self.assertEqual(self.sim.peticiones.count(("POST", "/api/v2/jobs")), 1)

    def test_sin_creditos_no_consume_cupo(self):
        self.sim.fallos = [(402, "insufficient_credits", None)]
        self.assertIn("insufficient_credits", self.falla(402, "/prompt", {"prompt": GUARDAR}))
        for _ in range(5): self.enviar(GUARDAR)

    def test_consultas_si_se_reintentan(self):
        pid = self.enviar(GUARDAR)
        self.sim.fallos = [(429, "rate_limited", {"Retry-After": "0"})]
        self.assertEqual(self.terminar(pid)["status"]["status_str"], "success")

    def test_archivo_sin_subir(self):
        self.falla(400, "/prompt", {"prompt": {"1": {"class_type": "LoadImage", "inputs": {"image": "/ruta/a.png"}}}})
        self.assertEqual(self.sim.trabajos, {})

    def test_audio_de_ejemplo_sin_subir_queda_avisado(self):
        self.falla(400, "/prompt", {"prompt": {"2": {"class_type": "LoadAudio", "inputs": {"audio": "voz.mp3"}}}})
        self.assertIn("'voz.mp3' no se ha subido", self.err.getvalue())

    def test_descarta_claves_de_terceros(self):
        self.pedir("/prompt", {"prompt": GUARDAR, "extra_data": {"api_key_comfy_org": "x"}})
        self.assertEqual([set(e) for e in self.sim.envios], [{"workflow"}])

    # ---- seguridad
    def test_paginas_web_bloqueadas(self):
        self.falla(403, "/prompt", {"prompt": GUARDAR}, {"Origin": "https://ejemplo.com"})
        self.falla(403, "/queue", cab={"Host": "ejemplo.com"})

    def test_identificadores_maliciosos(self):
        self.falla(400, "/history/../../user")
        self.falla(400, "/view?filename=a&subfolder=asset.../../user")
        self.assertEqual(puente._nombre_seguro("../../a.png"), "a.png")

    def test_clave_incorrecta(self):
        self.srv.shutdown(); self.srv.server_close(); self.iniciar(5, "otra")
        self.falla(401, "/prompt", {"prompt": GUARDAR})

    def test_exige_https(self):
        with self.assertRaises(ValueError): puente.Nube("http://ejemplo.com", "x")


@unittest.skipUnless(OHS, "ejecuta antes ./iniciar.sh")
class PaqueteReal(Base):
    MAX = 1000
    SK = os.path.join(OHS, "skills")
    INFO = {"NodoPrueba": {}, "SaveImage": {}, "LoadImage": {}}

    def script(self, ruta, *a):
        r = subprocess.run([sys.executable, "-B", os.path.join(self.SK, ruta), *a], capture_output=True, text=True,
                           cwd=TMP, env={**os.environ, "COMFY_API_KEY": "ignorada-por-el-puente"})
        return r

    def test_cliente_sin_modificar(self):
        foto, flujo = os.path.join(TMP, "f.png"), os.path.join(TMP, "w.json")
        with open(foto, "wb") as f: f.write(BINARIO)
        with open(flujo, "w") as f: json.dump({"1": {"class_type": "LoadImage", "inputs": {"image": "x"}}, **GUARDAR}, f)
        c = "comfyui-connect/scripts/comfy_client.py"
        nombre = json.loads(self.script(c, "--url", self.url, "upload", foto).stdout)["name"]
        r = self.script(c, "--url", self.url, "run", flujo, "--set", f"1.image={nombre}", "--out", os.path.join(TMP, "s"))
        r = json.loads(r.stdout)
        self.assertEqual(r["status"], "done")
        with open(r["files"][0], "rb") as f: self.assertEqual(f.read(), simulador.png())

    def test_preflight_sin_modificar(self):
        for clase, listo in (("NodoPrueba", True), ("NodoAusente", False)):
            flujo = os.path.join(TMP, clase + ".json")
            with open(flujo, "w") as f: json.dump({"1": {"class_type": clase, "inputs": {}}}, f)
            r = json.loads(self.script("comfyui-preflight/scripts/preflight.py", "--url", self.url, flujo).stdout)
            self.assertEqual(r["ready"], listo)
        self.assertEqual(self.sim.peticiones.count(("GET", "/api/object_info")), 1)  # caché

    def test_todos_los_flujos_del_paquete(self):
        self.sim.info, n = {}, 0
        nombre = self.subir()
        for ruta in sorted(glob.glob(os.path.join(self.SK, "*", "workflows", "**", "*.json"), recursive=True)):
            with open(ruta) as f: w = json.load(f)
            if "nodes" in w or not w or not all(isinstance(x, dict) and "class_type" in x for x in w.values()):
                continue  # formato de interfaz o archivo auxiliar
            for x in w.values():
                for k in x.get("inputs", {}):
                    if k in puente.CAMPOS_MEDIOS and puente.CARGA_MEDIOS.match(x["class_type"]): x["inputs"][k] = nombre
            with self.subTest(os.path.relpath(ruta, self.SK)):
                self.assertEqual(self.terminar(self.enviar(w))["status"]["status_str"], "success"); n += 1
        sys.__stderr__.write(f"\n  [{n} flujos del paquete enviados al simulador] "); self.assertGreater(n, 50)

    @unittest.skipUnless(shutil.which("ffmpeg"), "requiere ffmpeg")
    def test_director_produce_un_corto(self):
        """El director real, sin modificar, hace un plano con voz y monta el MP4 final."""
        def ff(nombre, *a):
            ruta = os.path.join(TMP, nombre)
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *a, ruta], check=True)
            with open(ruta, "rb") as f: return f.read()
        self.sim.medios["mp4"] = ff("a.mp4", "-f", "lavfi", "-i", "testsrc=s=512x288:r=24:d=5", "-pix_fmt", "yuv420p")
        self.sim.medios["wav"] = ff("a.wav", "-f", "lavfi", "-i", "sine=440:d=3")
        self.sim.info = {}
        for ruta in glob.glob(os.path.join(self.SK, "*", "workflows", "**", "*.json"), recursive=True):
            with open(ruta) as f: w = json.load(f)
            for x in w.values() if isinstance(w, dict) else ():
                if isinstance(x, dict) and "class_type" in x: self.sim.info[x["class_type"]] = {}
        with open(os.path.join(self.SK, "video-director/references/examples/story-short-30s.manifest.json")) as f:
            m = json.load(f)
        m["shots"], m["tier"], m["post"] = m["shots"][:1], "draft", []
        m["brief"]["length_s"] = 5; m["brief"]["deliverables"] = ["16:9"]
        m["target"] = {**m["target"], "kind": "comfy_cloud", "url": self.url, "vram_gb": 16}
        m["gates"] = {k: "auto" for k in m["gates"]}
        m["audio"]["sfx"] = []; m["audio"].pop("music"); m["assembly"]["exports"] = []
        # Sin muestra de voz el director omite la narración sin avisar; aquí se aporta una.
        m["audio"]["voiceover"]["params"] = {"voice": os.path.join(TMP, "a.wav")}
        man = os.path.join(TMP, "m.json")
        with open(man, "w") as f: json.dump(m, f)
        os.environ["VLM_ENDPOINT"] = "http://127.0.0.1:9/v1"; self.addCleanup(os.environ.pop, "VLM_ENDPOINT")
        r = self.script("video-director/scripts/direct.py", "run", man, "--url", self.url)
        self.assertEqual(r.returncode, 0, r.stdout[-3000:] + r.stderr[-3000:] + self.err.getvalue())
        final = os.path.join(TMP, m["id"], m["id"] + ".mp4")
        info = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,width,height:format=duration",
                                          "-of", "json", final], capture_output=True, text=True, check=True).stdout)
        self.assertEqual({x["codec_type"] for x in info["streams"]}, {"video", "audio"})
        with open(man) as f: m = json.load(f)
        self.assertEqual(m["cost"]["renders"], len(self.sim.trabajos))
        refs = json.dumps(self.sim.envios)
        self.assertIn("core/ASSET", refs)
        self.assertEqual(self.err.getvalue(), "")  # ningún rechazo oculto
        sys.__stderr__.write(f"\n  [corto de {float(info['format']['duration']):.1f} s; {len(self.sim.trabajos)} trabajos simulados] ")


@unittest.skipUnless(OHS, "ejecuta antes ./iniciar.sh")
class DesdeElIphone(Base):
    """Arranque, comprobación y clip de una foto, como se usarán desde la app."""
    MAX = 0

    def setUp(self):
        super().setUp()
        self.sim.info = self.catalogo()

    @staticmethod
    def catalogo():
        """Catálogo con los nodos y modelos de las rutas básicas ya adaptadas."""
        info = {}
        for _, ruta in comprobar.BASICAS:
            for n in comprobar.leer(os.path.join(OHS, "skills", ruta)).values():
                req = info.setdefault(n["class_type"], {"input": {"required": {}}})["input"]["required"]
                for k, v in n["inputs"].items():
                    if isinstance(v, str) and comprobar.PESO.search(v): req.setdefault(k, [[]])[0].append(v)
        return info

    def ejecutar(self, *a, clave=simulador.CLAVE, **env):
        return subprocess.run(a, capture_output=True, text=True, cwd=AQUI, timeout=60,
                              env={**os.environ, "COMFY_API_KEY": clave, "COMFY_NUBE": self.sim.url, **env})

    def py(self, *a, **k):
        return self.ejecutar(sys.executable, "-B", *a, **k)

    def solo_lecturas(self):
        self.assertEqual([p for p in self.sim.peticiones if p[0] != "GET"], [])

    def test_adaptacion(self):
        copia = os.path.join(TMP, "p")
        for f in (adaptar.FLUJO, adaptar.RUTAS):
            os.makedirs(os.path.dirname(os.path.join(copia, f)))
            with open(os.path.join(copia, f), "wb") as s:
                s.write(subprocess.run(["git", "-C", OHS, "show", "HEAD:" + f], capture_output=True, check=True).stdout)
        antes = comprobar.leer(os.path.join(copia, adaptar.FLUJO))
        adaptar.adaptar(copia); uno = comprobar.leer(os.path.join(copia, adaptar.FLUJO))
        adaptar.adaptar(copia)
        self.assertEqual(uno, comprobar.leer(os.path.join(copia, adaptar.FLUJO)))
        self.assertEqual({k for k in antes if antes[k] != uno[k]}, set(adaptar.CARGADORES))
        self.assertNotIn("gguf", json.dumps(uno).lower())
        with open(os.path.join(copia, adaptar.RUTAS)) as f: self.assertEqual(f.read().count("366.frames_number"), 1)

    def test_comprobar_todo_listo(self):
        r = self.py("comprobar.py")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(r.stdout.count("✅"), 7); self.solo_lecturas()

    def test_comprobar_detecta_faltas(self):
        del self.sim.info["FL_ChatterboxMultilingualTTS"]
        self.sim.info["UNETLoader"]["input"]["required"]["unet_name"][0].clear()
        self.sim.info["CheckpointLoaderSimple"]["input"]["required"] = {}
        r = self.py("comprobar.py")
        self.assertEqual(r.returncode, 1)
        for x in ("Falta el nodo: FL_Chatterbox", "Falta el modelo: ltx-2.5-22b", "Sin confirmar: stable-audio"):
            self.assertIn(x, r.stdout)
        self.solo_lecturas()

    def test_comprobar_sin_clave(self):
        r = self.py("comprobar.py", clave="")
        self.assertEqual(r.returncode, 2); self.assertIn("no reconoce la clave", r.stdout)

    def test_recorrido_completo(self):
        with contextlib.closing(__import__("socket").socket()) as s:
            s.bind(("127.0.0.1", 0)); puerto = str(s.getsockname()[1])
        url = f"http://127.0.0.1:{puerto}"
        foto = os.path.join(TMP, "foto.jpg")
        subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=s=4032x3024", "-frames:v", "1", foto], check=True)
        clip = ("clip.py", foto, "true", "--segundos", "3", "--url", url)
        previas = set(glob.glob(os.path.join(AQUI, "salidas", "*")))
        self.addCleanup(self.ejecutar, "./iniciar.sh", "detener")
        # 1. solo lectura: ni siquiera con --autorizado se puede gastar
        r = self.ejecutar("./iniciar.sh", PUERTO=puerto); self.assertIn("solo lectura", r.stdout, r.stderr)
        self.assertIn("Solo es el plan", self.py(*clip).stdout)
        self.assertIn("no permite más trabajos", self.py(*clip, "--autorizado").stderr)
        self.solo_lecturas()
        # 2. con permiso para uno: genera uno y se bloquea
        self.ejecutar("./iniciar.sh", "1", PUERTO=puerto)
        r = self.py(*clip, "--autorizado")
        for d in set(glob.glob(os.path.join(AQUI, "salidas", "*"))) - previas: self.addCleanup(shutil.rmtree, d)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn(".mp4", r.stdout); self.assertIn("42 s", r.stdout)
        w = self.sim.envios[0]["workflow"]
        self.assertEqual((w["356"]["inputs"]["length"], w["366"]["inputs"]["frames_number"], w["364"]["inputs"]["text"]), (73, 73, "true"))
        self.assertIn("no permite más trabajos", self.py(*clip, "--autorizado").stderr)
        self.assertEqual(len(self.sim.trabajos), 1)

    def test_foto_heic(self):
        foto = os.path.join(TMP, "a.heic")
        with open(foto, "wb") as f: f.write(b"\0\0\0\x18ftypheic")
        self.assertIn("HEIC", self.py("clip.py", foto, "x").stderr)


if __name__ == "__main__":
    unittest.main(verbosity=2)
