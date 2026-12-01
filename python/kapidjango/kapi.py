"""KapiDjango – most między aplikacją (JS) a silnikiem Django w Pythonie.

Ten sam plik działa w przeglądarce (Pyodide) i w tools/build.js (lokalne python3).
Wszystkie funkcje publiczne zwracają słowniki gotowe do zamiany na JSON.
"""
import datetime
import io
import json
import os
import re
import shutil
import sys
import traceback

ROOT = os.environ.get('KAPI_ROOT') or ('/home/pyodide/projekt' if sys.platform == 'emscripten' else '/tmp/kapidjango/projekt')
ENGINE_DIR = os.path.dirname(os.path.abspath(__file__))
FIXED_NOW = datetime.datetime(2026, 3, 14, 12, 0, 0, tzinfo=datetime.timezone.utc)
STEP_LIMIT = 3000000

STATE = {'files': None, 'jar': None, 'log': [], 'migrations': False, 'ready': False, 'server': False, 'cwd': ROOT}


class _Tee(io.TextIOBase):
    """buf – tylko to, co wypisał program (print); disp – widok terminala (z echem wpisanych danych)."""
    def __init__(self, limit=200000):
        self.buf = []
        self.disp = []
        self.n = 0
        self.limit = limit

    def write(self, t):
        t = str(t)
        self.n += len(t)
        if self.n > self.limit:
            raise RuntimeError('Za dużo wypisanego tekstu / Too much output - infinite loop?')
        self.buf.append(t)
        self.disp.append(t)
        return len(t)

    def echo(self, t):
        self.disp.append(t)

    def display(self):
        return ''.join(self.disp)

    def flush(self):
        pass

    def isatty(self):
        return True

    def value(self):
        return ''.join(self.buf)


class _Input:
    def __init__(self, text, echo, mode='script'):
        self.lines = text.split('\n') if text else []
        self.pos = 0
        self.echo = echo
        self.mode = mode

    def __call__(self, prompt=''):
        self.echo.write(str(prompt)) if self.mode == 'term' else self.echo.echo(str(prompt))
        if self.pos >= len(self.lines):
            self.echo.echo('\n')
            raise EOFError('EOF when reading a line')
        v = self.lines[self.pos]
        self.pos += 1
        self.echo.echo(v + '\n')
        return v


# ---------- czyszczenie i projekt ----------
USER_MODS = set()


def _purge():
    """Usuwa z pamięci moduły projektu i moduły Django, które trzymają stan (modele, admin)."""
    for name in list(sys.modules):
        m = sys.modules[name]
        f = getattr(m, '__file__', None) or ''
        if f.startswith(ROOT) or name in USER_MODS:
            del sys.modules[name]
        elif name.startswith('django.contrib.') and not name.endswith(('.hashers', '.signals', '.password_validation')):
            del sys.modules[name]
        elif name.startswith('django.core.management.commands.'):
            del sys.modules[name]
    USER_MODS.clear()


def reset_engine(fixed_time=True, new_db=True):
    if ENGINE_DIR not in sys.path:
        sys.path.insert(0, ENGINE_DIR)
    _purge()
    import importlib
    importlib.invalidate_caches()
    from django.conf import settings
    from django.apps import apps
    settings._reset()
    apps.reset()
    from django.db import connection
    if new_db:
        connection.connect()
    from django.contrib.sessions.backends import base as sb
    if new_db:
        sb.STORE.clear()
    from django.core import mail
    mail.outbox.clear()
    from django.utils import timezone
    timezone.FIXED[0] = FIXED_NOW if fixed_time else None
    from django.template import signals
    signals.LISTENERS.clear()
    if os.environ.get('KAPI_DETERMINISTIC'):
        from django.utils import crypto
        crypto.seed()
    from django.utils import translation
    translation._active = None
    os.environ.pop('DJANGO_SETTINGS_MODULE', None)


def write_files(files, root=ROOT):
    # Nie usuwamy samego katalogu projektu: to bieżący katalog procesu, a system plików
    # Pyodide (Emscripten) nie pozwala usunąć katalogu roboczego (OSError: Resource busy).
    os.makedirs(root, exist_ok=True)
    try:
        os.chdir(os.path.dirname(root) or '/')
    except OSError:
        pass
    for name in os.listdir(root):
        p = os.path.join(root, name)
        if os.path.isdir(p) and not os.path.islink(p):
            shutil.rmtree(p)
        else:
            os.remove(p)
    for rel, text in files.items():
        p = os.path.join(root, rel)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        if isinstance(text, dict) and 'b64' in text:
            import base64
            with open(p, 'wb') as f:
                f.write(base64.b64decode(text['b64']))
        else:
            with open(p, 'w', encoding='utf-8') as f:
                f.write(text)


def read_files(root=ROOT, skip=('__pycache__',)):
    out = {}
    for dp, dn, fn in os.walk(root):
        dn[:] = sorted(d for d in dn if d not in skip)
        for f in sorted(fn):
            if f.endswith('.pyc'):
                continue
            p = os.path.join(dp, f)
            rel = os.path.relpath(p, root).replace('\\', '/')
            try:
                with open(p, encoding='utf-8') as fh:
                    out[rel] = fh.read()
            except UnicodeDecodeError:
                import base64
                with open(p, 'rb') as fh:
                    out[rel] = {'b64': base64.b64encode(fh.read()).decode(), 'size': os.path.getsize(p)}
    return out


def settings_module(files):
    m = files.get('manage.py', '')
    r = re.search(r"DJANGO_SETTINGS_MODULE['\"]\s*,\s*['\"]([\w.]+)['\"]", m)
    if r:
        return r.group(1)
    for k in sorted(files):
        if k.endswith('/settings.py') and k.count('/') == 1:
            return k[:-3].replace('/', '.')
    return None


def setup(files, fixed_time=True, new_db=True):
    """Przygotowuje projekt: zapis plików, settings, django.setup()."""
    reset_engine(fixed_time, new_db)
    write_files(files)
    if ROOT not in sys.path:
        sys.path.insert(0, ROOT)
    os.chdir(ROOT)
    mod = settings_module(files)
    if mod:
        os.environ['DJANGO_SETTINGS_MODULE'] = mod
    STATE['files'] = dict(files)


# ---------- śledzenie kroków (pętle nieskończone) ----------
class StepLimit(Exception):
    pass


def _tracer(limit):
    cnt = [0]

    def lt(frame, ev, arg):
        if ev == 'line':
            cnt[0] += 1
            if cnt[0] > limit:
                raise TimeoutError('Program działa za długo - może pętla nieskończona? / Program runs too long - infinite loop?')
        return lt

    def gt(frame, ev, arg):
        return lt if frame.f_code.co_filename.startswith(ROOT) or frame.f_code.co_filename == '<kod>' else None
    return gt


def _where(tb):
    """Ostatnia ramka w plikach projektu: (plik, linia)."""
    found = None
    while tb is not None:
        f = tb.tb_frame.f_code.co_filename
        if f.startswith(ROOT):
            found = (os.path.relpath(f, ROOT).replace('\\', '/'), tb.tb_lineno)
        elif f == '<kod>':
            found = ('<kod>', tb.tb_lineno)
        tb = tb.tb_next
    return found


def _err(e):
    tb = e.__traceback__
    where = _where(tb)
    if isinstance(e, SyntaxError) and e.filename and str(e.filename).startswith(ROOT):
        where = (os.path.relpath(e.filename, ROOT).replace('\\', '/'), e.lineno)
    td = getattr(e, 'template_debug', None)
    if td and td.get('name') and str(td['name']).startswith(ROOT):
        where = (os.path.relpath(td['name'], ROOT).replace('\\', '/'), td['line'])
    name = type(e).__name__
    msg = str(e)
    return {'etype': name, 'err': '%s: %s' % (name, msg) if msg else name, 'file': where[0] if where else None, 'line': where[1] if where else None,
            'tb': _tb_text(e)}


def _tb_text(e):
    lines = ['Traceback (most recent call last):']
    for fr in traceback.extract_tb(e.__traceback__):
        f = fr.filename
        if f.startswith(ROOT):
            f = os.path.relpath(f, ROOT)
        elif f.startswith(ENGINE_DIR) or f.startswith('<frozen') or '/importlib/' in f:
            continue
        lines.append('  File "%s", line %d, in %s' % (f, fr.lineno, fr.name))
        if fr.line:
            lines.append('    ' + fr.line.strip())
    if isinstance(e, SyntaxError) and e.filename:
        f = os.path.relpath(e.filename, ROOT) if str(e.filename).startswith(ROOT) else e.filename
        lines.append('  File "%s", line %s' % (f, e.lineno))
        if e.text:
            lines.append('    ' + e.text.rstrip())
    lines.append('%s: %s' % (type(e).__name__, e) if str(e) else type(e).__name__)
    return '\n'.join(lines)


def _capture(fn, stdin='', mode='script'):
    """Uruchamia fn z przechwyconym stdout/stderr i input()."""
    import builtins
    out = _Tee()
    old = sys.stdout, sys.stderr, builtins.input
    sys.stdout = sys.stderr = out
    builtins.input = _Input(stdin, out, mode)
    res = {'err': None}
    sys.settrace(_tracer(STEP_LIMIT))
    try:
        r = fn()
        res['ret'] = r
    except SystemExit as e:
        res['exit'] = e.code if isinstance(e.code, int) else (0 if e.code is None else 1)
    except BaseException as e:  # noqa
        res.update(_err(e))
    finally:
        sys.settrace(None)
        sys.stdout, sys.stderr, builtins.input = old
    res['out'] = out.value()
    res['disp'] = out.display()
    return res


def _django_setup():
    import django
    django.setup()


def boot(files, migrations=False, db_setup='', fixed_time=True, new_db=True):
    """Przygotowuje projekt i bazę. migrations=True: baza tylko z wykonanych migracji (terminal)."""
    setup(files, fixed_time, new_db)
    STATE['migrations'] = migrations
    STATE['jar'] = None
    r = _capture(_django_setup)
    if r.get('err'):
        r['phase'] = 'setup'
        return r
    if not migrations:
        def sync():
            from django.db.migrations import engine
            engine.sync_all()
            if db_setup:
                exec(compile(db_setup, '<dane>', 'exec'), {'__name__': '__dane__'})
        r2 = _capture(sync)
        if r2.get('err'):
            r2['phase'] = 'db'
            return r2
    STATE['ready'] = True
    return {'ok': True}


# ---------- terminal: python manage.py ... ----------
def manage(files, argv, stdin='', keep_db=True):
    """Wykonuje polecenie manage.py / django-admin na plikach projektu. Zwraca też nowe pliki."""
    setup(files, new_db=not keep_db)
    STATE['migrations'] = True
    argv = list(argv)
    if argv and argv[0] in ('django-admin', 'django-admin.py'):
        prog = 'django-admin'
        argv = argv[1:]
    else:
        prog = 'manage.py'
        if argv and argv[0] in ('python', 'python3', 'py'):
            argv = argv[1:]
        if argv and argv[0].endswith('manage.py'):
            argv = argv[1:]

    def go():
        from django.core.management import execute_from_command_line
        from django.conf import settings
        if prog == 'manage.py':
            if 'manage.py' not in files:
                print("python: can't open file 'manage.py': [Errno 2] No such file or directory", file=sys.stderr)
                raise SystemExit(2)
            settings.INSTALLED_APPS
        execute_from_command_line([prog] + argv)
    r = _capture(go, stdin, 'term')
    r['out'] = r['disp']
    r['files'] = read_files()
    r['server'] = _server_running()
    r['exit'] = r.get('exit', 1 if r.get('err') else 0)
    return r


def _server_running():
    try:
        from django.core.management.commands.runserver import STATE as S
        return bool(S.get('running'))
    except Exception:
        return False


# ---------- przeglądarka: żądanie HTTP ----------
def http(files, method='GET', path='/', data=None, headers=None, cookies=None, content_type=None, migrations=False, db_setup='', fresh=False, body=None, form=False):
    """Żądanie z wbudowanej przeglądarki / Postmana. form=True: POST wysłany z formularza strony (z tokenem CSRF). Baza i ciasteczka zostają między żądaniami."""
    if fresh or STATE.get('files') != files or not STATE.get('ready'):
        b = boot(files, migrations=migrations, db_setup=db_setup, new_db=fresh or not migrations)
        if not b.get('ok'):
            return {'status': 500, 'boot': b, 'body': b.get('tb') or b.get('err') or '', 'headers': [], 'log': ''}
    from django.test import Client
    from http.cookies import SimpleCookie
    if STATE['jar'] is None:
        STATE['jar'] = SimpleCookie()
    c = Client(enforce_csrf_checks=True, raise_request_exception=False, SERVER_NAME='127.0.0.1', SERVER_PORT='8000')
    c.cookies = STATE['jar']
    for k, v in (cookies or {}).items():
        c.cookies[k] = v
    log = _Tee()
    t0 = datetime.datetime.now()
    resp = None

    def go():
        nonlocal resp
        from django.conf import settings
        p = path.split('?')[0]
        st = _static(p)
        if st is not None:
            resp = st
            return
        kw = {}
        if headers:
            kw['headers'] = headers
        m = method.upper()
        nonlocal data
        if form and m == 'POST' and body is None:
            from django.middleware.csrf import _new_secret, _mask
            cn = settings.CSRF_COOKIE_NAME
            sec = c.cookies[cn].value if cn in c.cookies else _new_secret()
            c.cookies[cn] = sec
            data = dict(data or {})
            data.setdefault('csrfmiddlewaretoken', _mask(sec))
        if m == 'GET':
            resp = c.get(path, data, **kw)
        elif m == 'POST':
            if body is not None:
                resp = c.post(path, body, content_type=content_type or 'application/json', **kw)
            else:
                resp = c.post(path, _files_in(data), content_type=content_type, **kw) if content_type and not content_type.startswith('multipart') else c.post(path, _files_in(data), **kw)
        else:
            resp = getattr(c, m.lower())(path, body if body is not None else (data or ''), content_type=content_type or 'application/octet-stream', **kw)
    r = _capture(go)
    STATE['jar'] = c.cookies
    if resp is None:
        return {'status': 500, 'body': r.get('tb') or r.get('err') or '', 'headers': [], 'out': r.get('out', ''), 'err': r.get('err'), 'file': r.get('file'), 'line': r.get('line')}
    ct = resp.get('Content-Type', 'text/html')
    try:
        text = resp.content.decode(resp.charset)
        binary = False
    except UnicodeDecodeError:
        import base64
        text = base64.b64encode(resp.content).decode()
        binary = True
    stamp = FIXED_NOW.strftime('%d/%b/%Y %H:%M:%S')
    line = '[%s] "%s %s HTTP/1.1" %d %d' % (stamp, method.upper(), path, resp.status_code, len(resp.content))
    exc = getattr(resp.wsgi_request, '_kd_exception', None) if hasattr(resp, 'wsgi_request') else None
    out = {'status': resp.status_code, 'reason': resp.reason_phrase, 'headers': [[k, v] for k, v in resp.headers.items()],
           'set_cookies': [m.OutputString() for m in resp.cookies.values()], 'cookies': {k: m.value for k, m in c.cookies.items()},
           'body': text, 'binary': binary, 'ctype': ct, 'log': (r.get('out') or '') + line, 'redirect': resp.get('Location'),
           'templates': [t.name for t in getattr(resp, 'templates', []) if t.name], 'session': _session_of(c)}
    if exc is not None:
        e = _err(exc)
        out.update({'err': e['err'], 'file': e['file'], 'line': e['line'], 'tb': e['tb']})
        out['log'] = (r.get('out') or '') + 'Internal Server Error: %s\n%s\n%s' % (path.split('?')[0], e['tb'], line)
    return out


def _files_in(data):
    """Pliki z formularza przeglądarki: {'plik': {'name':..., 'b64':..., 'type':...}}."""
    if not data:
        return data
    import base64
    from django.core.files.uploadedfile import SimpleUploadedFile
    out = {}
    for k, v in data.items():
        if isinstance(v, dict) and 'b64' in v:
            out[k] = SimpleUploadedFile(v.get('name', 'plik'), base64.b64decode(v['b64']), v.get('type', 'application/octet-stream'))
        else:
            out[k] = v
    return out


def _static(p):
    """runserver z DEBUG=True serwuje /static/ z katalogów static aplikacji (django.contrib.staticfiles)."""
    from django.conf import settings
    from django.apps import apps
    url = settings.STATIC_URL
    if not url or not settings.DEBUG or not apps.is_installed('django.contrib.staticfiles'):
        return None
    url = '/' + url.lstrip('/')
    if not p.startswith(url):
        return None
    from django.contrib.staticfiles import finders
    from django.http import FileResponse, HttpResponseNotFound
    rel = p[len(url):]
    f = finders.find(rel)
    if not f:
        from django.views.debug import technical_404_response
        from django.http import Http404
        from django.test.client import RequestFactory
        req = RequestFactory().get(p)
        return technical_404_response(req, Http404("'%s' could not be found" % rel))
    import mimetypes
    r = FileResponse(open(f, 'rb'), content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
    r.templates = []
    r.wsgi_request = None
    return r


def _session_of(c):
    try:
        from django.conf import settings
        from django.contrib.sessions.backends.base import STORE
        k = c.cookies.get(settings.SESSION_COOKIE_NAME)
        if not k:
            return None
        d = STORE.get(k.value)
        return d[0] if d else None
    except Exception:
        return None


# ---------- baza (podgląd) ----------
def db_dump(limit=200):
    try:
        from django.db import connection
        out = []
        for t in connection.table_names():
            cur = connection.raw.execute('SELECT * FROM "%s" LIMIT %d' % (t, limit))
            cols = [d[0] for d in cur.description]
            rows = [[_cell(v) for v in r] for r in cur.fetchall()]
            n = connection.raw.execute('SELECT COUNT(*) FROM "%s"' % t).fetchone()[0]
            out.append({'table': t, 'cols': cols, 'rows': rows, 'count': n})
        return {'tables': out}
    except Exception as e:
        return {'tables': [], 'err': str(e)}


def db_sql(sql):
    from django.db import connection
    try:
        cur = connection.raw.execute(sql)
        if cur.description:
            return {'cols': [d[0] for d in cur.description], 'rows': [[_cell(v) for v in r] for r in cur.fetchmany(500)]}
        return {'cols': [], 'rows': [], 'changed': cur.rowcount}
    except Exception as e:
        return {'err': '%s: %s' % (type(e).__name__, e)}


def _cell(v):
    if isinstance(v, bytes):
        return '<BLOB %d B>' % len(v)
    return v


# ---------- sprawdzanie zadań ----------
CHECK_HELP = '''
from django.test import Client as _C
client = _C()
'''


def check(files, script, db_setup='', migrations=False, stdin=''):
    """Uruchamia skrypt sprawdzający zadanie (asercje). Zwraca {ok, msg|err}."""
    b = boot(files, migrations=migrations, db_setup=db_setup)
    if not b.get('ok'):
        return {'ok': False, 'phase': b.get('phase'), 'err': b.get('err'), 'file': b.get('file'), 'line': b.get('line'), 'tb': b.get('tb'), 'out': b.get('out', '')}
    from django.test import Client
    from django.test import SimpleTestCase
    from django.conf import settings
    settings._TESTING = True
    tc = SimpleTestCase()
    g = {'__name__': '__check__', 'client': Client(), 'Client': Client, 'tc': tc, 'files': files, 'read': lambda p: open(os.path.join(ROOT, p), encoding='utf-8').read(),
         'exists': lambda p: os.path.exists(os.path.join(ROOT, p)), 'ROOT': ROOT}
    for n in ('assertContains', 'assertNotContains', 'assertRedirects', 'assertTemplateUsed', 'assertFormError', 'assertInHTML', 'assertJSONEqual', 'assertHTMLEqual'):
        g[n] = getattr(tc, n)

    def go():
        exec(compile(script, '<sprawdzenie>', 'exec'), g)
    r = _capture(go, stdin)
    if r.get('err'):
        if r['etype'] == 'AssertionError':
            msg = r['err'][len('AssertionError: '):] if r['err'].startswith('AssertionError: ') else ''
            if len(msg) > 400:
                msg = msg[:400] + ' …'
            return {'ok': False, 'msg': msg or 'Wynik nie zgadza się z oczekiwanym. / The result does not match.', 'out': r['out']}
        return {'ok': False, 'err': r['err'], 'file': r.get('file'), 'line': r.get('line'), 'tb': r.get('tb'), 'out': r['out']}
    return {'ok': True, 'out': r['out']}


def run_script(code, stdin='', files=None):
    """Zwykły skrypt Pythona (np. w lekcjach o logice widoków). files – dodatkowe moduły."""
    reset_engine()
    write_files(files or {})
    if ROOT not in sys.path:
        sys.path.insert(0, ROOT)
    os.chdir(ROOT)
    g = {'__name__': '__main__'}

    def go():
        exec(compile(code, '<kod>', 'exec'), g)
    r = _capture(go, stdin)
    if isinstance(r.get('err'), str) and r.get('file') is None and r.get('etype') == 'SyntaxError':
        pass
    return r


def render_template(src, context_code='{}', settings_kw=None, files=None):
    """Quiz „co wyrenderuje szablon”: Template(src).render(Context(ctx)); files – dodatkowe szablony (include/extends)."""
    reset_engine()
    from django.conf import settings
    dirs = []
    if files:
        import tempfile
        d = tempfile.mkdtemp(prefix='kdtpl')
        for name, body in files.items():
            fp = os.path.join(d, name)
            os.makedirs(os.path.dirname(fp), exist_ok=True)
            with open(fp, 'w', encoding='utf-8') as f:
                f.write(body)
        dirs.append(d)
    settings.configure(**(settings_kw or {}), INSTALLED_APPS=[], TEMPLATES=[{'BACKEND': 'django.template.backends.django.DjangoTemplates', 'DIRS': dirs}])
    import django
    django.setup()

    def go():
        from django.template import Template, Context
        ctx = eval(context_code, {'datetime': datetime, 'Decimal': __import__('decimal').Decimal})
        return Template(src).render(Context(ctx))
    r = _capture(go)
    if 'ret' in r:
        r['html'] = str(r.pop('ret'))
    return r


def J(fn, *a, **k):
    """Wywołanie z JS: zwraca JSON."""
    try:
        res = fn(*a, **k)
    except BaseException as e:  # noqa
        res = {'internal': True, 'err': '%s: %s' % (type(e).__name__, e), 'tb': traceback.format_exc()}
    return json.dumps(res, default=str)
