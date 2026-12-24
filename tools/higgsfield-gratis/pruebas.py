#!/usr/bin/env python3
"""Pruebas sin red, sin GPU y sin cuotas: ComfyUI y Kaggle simulados. Requiere ./instalar.sh y ffmpeg."""
import glob, json, os, shutil, socket, subprocess, sys, tempfile, threading, time, unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

AQUI = os.path.dirname(os.path.abspath(__file__))
SK = os.path.join(AQUI, ".paquete/skills")
P = f"prueba-{os.getpid()}"


class Kaggle(BaseHTTPRequestHandler):
    """Imita las rutas del cliente oficial (kagglesdk): POST /v1/<servicio>/<método>."""
    llamadas, pago, usado, status, salida, codigo = [], False, "3600s", "RUNNING", "", 200

    def log_message(self, *a): pass

    def responder(self, b, tipo="application/json", c=200):
        self.send_response(c); self.send_header("Content-Type", tipo); self.send_header("Content-Length", str(len(b)))
        self.end_headers(); self.wfile.write(b)

    def do_GET(self):
        with open(os.path.join(Kaggle.salida, self.path[3:]), "rb") as f: self.responder(f.read(), "application/octet-stream")

    def do_POST(self):
        m = self.path.rsplit("/", 1)[1]; d = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        Kaggle.llamadas.append((m, d))
        if Kaggle.codigo != 200: return self.responder(b'{"error":{"code":401}}', c=Kaggle.codigo)
        r = {}
        if m == "GetAcceleratorQuotaStatistics":
            r = {"gpuQuota": {"timeUsed": Kaggle.usado, "timeReserved": "0s", "totalTimeAllowed": "108000s", "isPayToScaleEnabled": Kaggle.pago}}
        if m == "SaveKernel": r = {"ref": "/code/" + d["slug"].replace("ana/", "real/"), "versionNumber": 1}
        if m == "GetKernelSessionStatus": r = {"status": Kaggle.status}
        if m == "ListKernelSessionOutput":
            base = f"http://127.0.0.1:{self.server.server_port}/d/"
            fs = [os.path.relpath(p, Kaggle.salida) for p in glob.glob(Kaggle.salida + "/**", recursive=True) if os.path.isfile(p)]
            r = {"files": [{"url": base + f, "fileName": f} for f in fs], "log": "fin"}
        self.responder(json.dumps(r).encode())


def correr(*a, **env):
    r = subprocess.run([sys.executable, "-B", *a], cwd=AQUI, capture_output=True, text=True, env={**os.environ, **env})
    return r.returncode, r.stdout + r.stderr


class Pruebas(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.t = tempfile.mkdtemp()
        ff = lambda *a: subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", *a], check=True)
        ff("testsrc=s=1200x900", "-frames:v", "1", cls.t + "/f.jpg"); ff("sine=440:d=6.3", cls.t + "/a.m4a")
        cls.s = ThreadingHTTPServer(("127.0.0.1", 0), Kaggle); threading.Thread(target=cls.s.serve_forever, daemon=True).start()
        cls.env = {"KAGGLE_PRUEBAS_URL": f"http://127.0.0.1:{cls.s.server_port}", "KAGGLE_USUARIO": "ana"}
        cls.res = {
            "casa": correr("crear.py", P + "-casa", "inmueble", "--foto", cls.t + "/f.jpg:dolly-in", "--foto", cls.t + "/f.jpg:pan-right", "--mejorar",
                           "--narracion", "Bienvenido a su hogar.", "--musica", "calm piano"),
            "anuncio": correr("crear.py", P + "-anuncio", "anuncio", "--escena", "a steel watch:beauty-arc:drops slide", "--vertical"),
            "avatar": correr("crear.py", P + "-avatar", "avatar", "--foto", cls.t + "/f.jpg", "--audio", cls.t + "/a.m4a")}

    @classmethod
    def tearDownClass(cls):
        cls.s.shutdown(); shutil.rmtree(cls.t)
        for d in glob.glob(f"{AQUI}/trabajos/{P}-*"): shutil.rmtree(d)

    def setUp(self):
        Kaggle.llamadas, Kaggle.pago, Kaggle.usado, Kaggle.status, Kaggle.codigo = [], False, "3600s", "RUNNING", 200

    def flujo(self, x, trabajo):
        with open(f"{AQUI}/trabajos/{P}-{x}/paquete/{P}-{x}-google-colab/workflows/draft/{trabajo}.api.json") as f: return json.load(f)

    def test_plantillas(self):
        for r in self.res.values(): self.assertEqual(r[0], 0, r[1])
        self.assertNotIn("still", self.res["casa"][1])       # la foto real no se regenera
        self.assertIn("s01_still", self.res["anuncio"][1])
        self.assertIn("s02_extra1: post.upscale", self.res["casa"][1])
        with open(f"{AQUI}/trabajos/{P}-casa/kaggle.ipynb") as f: self.assertIn("7200", f.read())
        self.assertEqual(int(self.flujo("anuncio", "s01_video")["17"]["inputs"]["height"]), 832)
        w = self.flujo("avatar", "s01_video")
        self.assertEqual(w["8"]["inputs"]["num_frames"], 177)   # 7 s a 25 fps, 4n+1
        self.assertFalse([v for n in w.values() for v in n["inputs"].values() if isinstance(v, str) and "\\" in v])
        self.assertEqual(self.flujo("casa", "voiceover")["1"]["inputs"]["language"], "Spanish (es)")

    def test_errores_no_dejan_restos(self):
        for a in (["inmueble", "--foto", self.t + "/f.jpg:volar-raro"], ["inmueble"], ["avatar", "--foto", self.t + "/f.jpg"]):
            c, s = correr("crear.py", P + "-mal", *a); self.assertEqual(c, 1, s); self.assertNotIn("Traceback", s)
            self.assertFalse(os.path.exists(f"{AQUI}/trabajos/{P}-mal"))

    def test_envio_bloqueado(self):
        k = lambda *a, **e: correr("kaggle.py", "enviar", P + "-anuncio", *a, **{**self.env, **e})
        c, s = k(); self.assertEqual(c, 1); self.assertIn("BLOQUEADO", s); self.assertEqual(Kaggle.llamadas, [])
        Kaggle.pago = True; self.assertIn("activado el pago", k("--autorizado")[1])
        Kaggle.pago = False; Kaggle.usado = "100000s"; self.assertIn("h gratis", k("--autorizado")[1])
        Kaggle.codigo = 401; self.assertIn("token", k("--autorizado")[1])
        self.assertNotIn("SaveKernel", [m for m, _ in Kaggle.llamadas])
        Kaggle.usado, Kaggle.codigo = "0s", 200
        c, s = k("--autorizado"); self.assertEqual(c, 0, s)
        d = dict(Kaggle.llamadas)["SaveKernel"]
        self.assertTrue(d["isPrivate"]); self.assertEqual(d["machineShape"], "NvidiaTeslaT4"); self.assertLessEqual(d["sessionTimeoutSeconds"], 18000)
        with open(f"{AQUI}/trabajos/{P}-anuncio/kaggle.json") as f: self.assertEqual(json.load(f)["ref"], f"real/ohs-{P}-anuncio")
        n = len(Kaggle.llamadas); self.assertIn("Ya se envió", k("--autorizado")[1]); self.assertEqual(len(Kaggle.llamadas), n)

    def test_cuaderno_completo(self):
        """Ejecuta el cuaderno con ComfyUI simulado, recoge por el Kaggle simulado y monta el corto."""
        with socket.socket() as q: q.bind(("127.0.0.1", 0)); puerto = q.getsockname()[1]
        m = subprocess.Popen([sys.executable, "-B", SK + "/google-colab-runner/tests/mock_comfy.py", "--port", str(puerto)], stdout=subprocess.PIPE)
        self.addCleanup(lambda: (m.kill(), m.wait(), m.stdout.close()))
        for _ in range(100):
            with socket.socket() as q:
                if q.connect_ex(("127.0.0.1", puerto)) == 0: break
            time.sleep(.1)
        with open(f"{AQUI}/trabajos/{P}-casa/kaggle.ipynb") as f: c = ["".join(x["source"]) for x in json.load(f)["cells"]]
        self.assertNotIn("google.colab", "".join(c[i] for i in (0, 2, 3, 5, 6, 7))); self.assertNotIn("/content", "".join(c))
        w = self.t + "/working"; os.makedirs(w)
        # Se omiten detectar GPU, instalar, descargar modelos y arrancar ComfyUI: necesitan Kaggle real.
        py = "\n".join([c[0], c[1], "import subprocess; CHOSEN = 'draft'; open(f'{ROOT}/comfyui.log', 'w').close()",
                        c[6].replace('"--tier"', f'"--url", "http://127.0.0.1:{puerto}", "--tier"').replace('["python"', f'["{sys.executable}"'), c[7]])
        py = py.replace("/tmp/ohs", self.t + "/ohs").replace("/kaggle/working", w)
        with open(self.t + "/cuaderno.py", "w") as f: f.write(py)
        r = subprocess.run([sys.executable, "-B", self.t + "/cuaderno.py"], capture_output=True, text=True); self.assertEqual(r.returncode, 0, r.stdout[-1500:] + r.stderr[-1500:])
        with open(f"{AQUI}/trabajos/{P}-casa/kaggle.json", "w") as f: json.dump({"ref": f"ana/ohs-{P}-casa"}, f)
        Kaggle.salida = w
        self.assertIn("no ha terminado", correr("kaggle.py", "recoger", P + "-casa", **self.env)[1])
        Kaggle.status = "COMPLETE"
        k, s = correr("kaggle.py", "recoger", P + "-casa", **self.env); self.assertEqual(k, 0, s)
        with open(f"{AQUI}/trabajos/{P}-casa/manifest.json") as f: man = json.load(f)
        base = f"{AQUI}/trabajos/{P}-casa/"
        clips = [base + x["video"]["attempts"][-1]["file"] for x in man["shots"]]
        voz = [p for p in glob.glob(base + "resultado/outputs/voiceover*/**", recursive=True) if os.path.isfile(p)]; self.assertTrue(voz)
        k, s = correr(SK + "/film-assembly/scripts/assemble.py", "--clips", *clips, "--narration", voz[0], "--aspect", "16:9",
                      "--out", self.t + "/corto.mp4", "--run"); self.assertEqual(k, 0, s[-800:])
        self.assertGreater(os.path.getsize(self.t + "/corto.mp4"), 10000)


if __name__ == "__main__": unittest.main()
