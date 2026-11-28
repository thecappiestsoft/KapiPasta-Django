"""Serwer weryfikacji dla tools/build.js: czyta żądania JSON (linia po linii) i uruchamia silnik KapiDjango.
To ten sam kod (python/kapidjango/kapi.py), który działa w przeglądarce w Pyodide."""
import json
import os
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'python', 'kapidjango'))
os.environ.setdefault('KAPI_ROOT', os.path.join(tempfile.gettempdir(), 'kapidjango-build-%d' % os.getpid(), 'projekt'))
os.environ['KAPI_DETERMINISTIC'] = '1'
OUT = sys.__stdout__
import kapi  # noqa: E402

for line in sys.stdin:
    line = line.strip()
    if not line:
        continue
    req = json.loads(line)
    fn = getattr(kapi, req['fn'])
    res = kapi.J(fn, **req.get('args', {}))
    OUT.write(json.dumps({'id': req['id'], 'r': json.loads(res)}) + '\n')
    OUT.flush()
