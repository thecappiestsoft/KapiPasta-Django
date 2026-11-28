"""Serwer deweloperski: pliki statyczne + /kd/<funkcja> (silnik KapiDjango w lokalnym python3).
Strona otwarta jako http://localhost:8765/?kd=local używa silnika z serwera zamiast Pyodide (do testów bez internetu)."""
import json
import os
import sys
import tempfile
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
sys.path.insert(0, os.path.join(ROOT, 'python', 'kapidjango'))
os.environ.setdefault('KAPI_ROOT', os.path.join(tempfile.gettempdir(), 'kapidjango-dev', 'projekt'))
import kapi  # noqa: E402
import threading  # noqa: E402
LOCK = threading.Lock()


class H(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def log_message(self, *a):
        pass

    def do_POST(self):
        if not self.path.startswith('/kd/'):
            self.send_error(404)
            return
        n = int(self.headers.get('Content-Length', 0))
        args = json.loads(self.rfile.read(n) or b'{}')
        with LOCK:
            res = kapi.J(getattr(kapi, self.path[4:]), **args)
        b = res.encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(b)))
        self.end_headers()
        self.wfile.write(b)


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    print('http://localhost:%d/?kd=local' % port)
    ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()
