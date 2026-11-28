__unittest = True
import json
from http.cookies import SimpleCookie
from urllib.parse import urlencode, urlsplit, parse_qsl, unquote

from django.http import HttpRequest, QueryDict, MultiValueDict

BOUNDARY = 'BoUnDaRyStRiNg'
MULTIPART_CONTENT = 'multipart/form-data; boundary=%s' % BOUNDARY


class RedirectCycleError(Exception):
    def __init__(self, message, last_response):
        super().__init__(message)
        self.last_response = last_response
        self.redirect_chain = last_response.redirect_chain


class ContextList(list):
    def __getitem__(self, key):
        if isinstance(key, str):
            for c in self:
                if key in c:
                    return c[key]
            raise KeyError(key)
        return super().__getitem__(key)

    def get(self, key, default=None):
        try:
            return self[key]
        except KeyError:
            return default

    def __contains__(self, key):
        try:
            self[key]
        except KeyError:
            return False
        return True

    def keys(self):
        out = set()
        for c in self:
            for d in c.dicts if hasattr(c, 'dicts') else [c]:
                out |= set(d)
        return out


def _items(data):
    if isinstance(data, MultiValueDict):
        for k, l in data.lists():
            for v in l:
                yield k, v
        return
    for k, v in (data.items() if hasattr(data, 'items') else data):
        if isinstance(v, (list, tuple)):
            for x in v:
                yield k, x
        else:
            yield k, v


class RequestFactory:
    def __init__(self, *, json_encoder=None, headers=None, query_params=None, **defaults):
        self.defaults = defaults
        self.headers = headers
        self.cookies = SimpleCookie()
        self.errors = None

    def _base_environ(self, **request):
        return {
            'HTTP_COOKIE': '; '.join(sorted('%s=%s' % (m.key, m.coded_value) for m in self.cookies.values())),
            'PATH_INFO': '/', 'REMOTE_ADDR': '127.0.0.1', 'REQUEST_METHOD': 'GET', 'SCRIPT_NAME': '',
            'SERVER_NAME': 'testserver', 'SERVER_PORT': '80', 'SERVER_PROTOCOL': 'HTTP/1.1',
            'wsgi.url_scheme': 'http', **self.defaults, **request,
        }

    def _build(self, method, path, data=None, content_type=None, secure=False, headers=None, query_params=None, **extra):
        parts = urlsplit(str(path))
        req = HttpRequest()
        req.method = method.upper()
        p = unquote(parts.path) or '/'
        req.path = req.path_info = p
        meta = self._base_environ(**extra)
        meta['REQUEST_METHOD'] = req.method
        meta['PATH_INFO'] = p
        if secure:
            meta['wsgi.url_scheme'] = 'https'
            meta['SERVER_PORT'] = '443'
        for h, v in dict(self.headers or {}, **(headers or {})).items():
            k = h.upper().replace('-', '_')
            meta[k if k in ('CONTENT_TYPE', 'CONTENT_LENGTH') else 'HTTP_' + k] = v
        meta.setdefault('HTTP_HOST', meta.get('SERVER_NAME', 'testserver') if meta.get('SERVER_PORT') in ('80', '443') else '%s:%s' % (meta.get('SERVER_NAME'), meta.get('SERVER_PORT')))
        qs = parts.query
        if method.upper() in ('GET', 'HEAD') and data:
            if not isinstance(data, (dict, list, tuple, MultiValueDict)):
                raise TypeError('GET data must be a dict.')
            extra_q = urlencode([(k, _enc(k, v)) for k, v in _items(data)])
            qs = qs + '&' + extra_q if qs else extra_q
            data = None
        if query_params:
            q2 = urlencode([(k, _enc(k, v)) for k, v in _items(query_params)])
            qs = qs + '&' + q2 if qs else q2
        meta['QUERY_STRING'] = qs
        req.GET = QueryDict(qs)
        req.COOKIES = {m.key: m.value for m in self.cookies.values()}
        req.POST = QueryDict()
        req.FILES = MultiValueDict()
        if data is not None and method.upper() not in ('GET', 'HEAD'):
            if content_type is None:
                content_type = MULTIPART_CONTENT if method.upper() == 'POST' else 'application/octet-stream'
            meta['CONTENT_TYPE'] = content_type
            if content_type.startswith('multipart/form-data'):
                post = QueryDict(mutable=True)
                files = MultiValueDict()
                if isinstance(data, (str, bytes)):
                    raise TypeError('POST data must be a dict for multipart/form-data')
                for k, v in _items(data):
                    if hasattr(v, 'read'):
                        files.appendlist(k, _upload(k, v))
                    else:
                        post.appendlist(k, _enc(k, v))
                post._mutable = False
                req.POST = post
                req.FILES = files
                body = urlencode([(k, v) for k, v in _items(post)]).encode()
                req._body = body
            elif content_type.startswith('application/x-www-form-urlencoded'):
                body = data if isinstance(data, (str, bytes)) else urlencode([(k, _enc(k, v)) for k, v in _items(data)])
                body = body.encode() if isinstance(body, str) else body
                req._body = body
                if method.upper() == 'POST':
                    req.POST = QueryDict(body.decode())
            else:
                if isinstance(data, (dict, list, tuple)) and content_type.startswith('application/json'):
                    from django.core.serializers.json import DjangoJSONEncoder
                    data = json.dumps(data, cls=DjangoJSONEncoder)
                body = data.encode() if isinstance(data, str) else bytes(data)
                req._body = body
            meta['CONTENT_LENGTH'] = str(len(req._body))
        elif content_type:
            meta['CONTENT_TYPE'] = content_type
        req.META = meta
        req.body = getattr(req, '_body', b'')
        req.content_type = (meta.get('CONTENT_TYPE') or '').split(';')[0] or None
        return req

    def get(self, path, data=None, secure=False, *, headers=None, query_params=None, **extra):
        return self._build('GET', path, data, None, secure, headers, query_params, **extra)

    def post(self, path, data=None, content_type=None, secure=False, *, headers=None, query_params=None, **extra):
        return self._build('POST', path, data if data is not None else {}, content_type, secure, headers, query_params, **extra)

    def put(self, path, data='', content_type='application/octet-stream', secure=False, *, headers=None, query_params=None, **extra):
        return self._build('PUT', path, data, content_type, secure, headers, query_params, **extra)

    def patch(self, path, data='', content_type='application/octet-stream', secure=False, *, headers=None, query_params=None, **extra):
        return self._build('PATCH', path, data, content_type, secure, headers, query_params, **extra)

    def delete(self, path, data='', content_type='application/octet-stream', secure=False, *, headers=None, query_params=None, **extra):
        return self._build('DELETE', path, data, content_type, secure, headers, query_params, **extra)

    def head(self, path, data=None, secure=False, *, headers=None, query_params=None, **extra):
        return self._build('HEAD', path, data, None, secure, headers, query_params, **extra)

    def options(self, path, data='', content_type='application/octet-stream', secure=False, *, headers=None, query_params=None, **extra):
        return self._build('OPTIONS', path, data, content_type, secure, headers, query_params, **extra)

    def generic(self, method, path, data='', content_type='application/octet-stream', secure=False, *, headers=None, query_params=None, **extra):
        return self._build(method, path, data, content_type, secure, headers, query_params, **extra)


def _enc(k, v):
    if v is None:
        raise TypeError("Cannot encode None for key '%s' as POST data. Did you mean to pass an empty string or omit the value?" % k)
    if isinstance(v, bytes):
        return v.decode()
    return str(v)


def _upload(field, f):
    from django.core.files.uploadedfile import InMemoryUploadedFile, UploadedFile
    import io
    import mimetypes
    import os
    if isinstance(f, UploadedFile):
        try:
            f.seek(0)
        except Exception:
            pass
        data = f.read()
        ct = getattr(f, 'content_type', None)
    else:
        try:
            f.seek(0)
        except Exception:
            pass
        data = f.read()
        ct = None
    if isinstance(data, str):
        data = data.encode()
    name = os.path.basename(getattr(f, 'name', None) or field)
    ct = ct or mimetypes.guess_type(name)[0] or 'application/octet-stream'
    return InMemoryUploadedFile(io.BytesIO(data), field, name, ct, len(data), None)


class Client(RequestFactory):
    def __init__(self, enforce_csrf_checks=False, raise_request_exception=True, *, headers=None, query_params=None, **defaults):
        super().__init__(headers=headers, query_params=query_params, **defaults)
        self.enforce_csrf_checks = enforce_csrf_checks
        self.raise_request_exception = raise_request_exception
        self.exc_info = None
        self.extra = None
        self._handler = None

    def _get_handler(self):
        from django.core.handlers.base import BaseHandler
        return BaseHandler(raise_exceptions=self.raise_request_exception)

    def _send(self, request):
        from django.template import signals
        if not self.enforce_csrf_checks:
            request._dont_enforce_csrf_checks = True
        captured = []

        def on_render(t, ctx):
            captured.append((t, ctx))
        signals.LISTENERS.append(on_render)
        try:
            response = self._get_handler().get_response(request)
        finally:
            signals.LISTENERS.remove(on_render)
        response.client = self
        response.wsgi_request = request
        response.request = dict(request.META)
        response.templates = [t for t, _ in captured]
        ctxs = ContextList()
        for t, c in captured:
            if not any(c is x for x in ctxs):
                ctxs.append(c)
        response.context = ctxs[0] if len(ctxs) == 1 else (ctxs if ctxs else None)
        response.json = lambda **kw: _json(response, **kw)
        try:
            from django.urls import resolve
            response.resolver_match = resolve(request.path_info)
        except Exception:
            response.resolver_match = None
        # ciasteczka
        for k, m in response.cookies.items():
            if m['max-age'] == 0 or m['max-age'] == '0' or str(m['expires']).startswith('Thu, 01 Jan 1970'):
                self.cookies.pop(k, None)
            else:
                self.cookies[k] = m.value
        return response

    def request(self, **req):
        r = self._build(req.pop('REQUEST_METHOD', 'GET'), req.pop('PATH_INFO', '/'), **req)
        return self._send(r)

    def _do(self, method, path, data=None, content_type=None, follow=False, secure=False, headers=None, query_params=None, **extra):
        req = self._build(method, path, data, content_type, secure, headers, query_params, **extra)
        response = self._send(req)
        if follow:
            response = self._follow(response, data=data, content_type=content_type, headers=headers, **extra)
        return response

    def get(self, path, data=None, follow=False, secure=False, *, headers=None, query_params=None, **extra):
        return self._do('GET', path, data, None, follow, secure, headers, query_params, **extra)

    def post(self, path, data=None, content_type=None, follow=False, secure=False, *, headers=None, query_params=None, **extra):
        return self._do('POST', path, data if data is not None else {}, content_type, follow, secure, headers, query_params, **extra)

    def head(self, path, data=None, follow=False, secure=False, *, headers=None, query_params=None, **extra):
        return self._do('HEAD', path, data, None, follow, secure, headers, query_params, **extra)

    def options(self, path, data='', content_type='application/octet-stream', follow=False, secure=False, *, headers=None, query_params=None, **extra):
        return self._do('OPTIONS', path, data, content_type, follow, secure, headers, query_params, **extra)

    def put(self, path, data='', content_type='application/octet-stream', follow=False, secure=False, *, headers=None, query_params=None, **extra):
        return self._do('PUT', path, data, content_type, follow, secure, headers, query_params, **extra)

    def patch(self, path, data='', content_type='application/octet-stream', follow=False, secure=False, *, headers=None, query_params=None, **extra):
        return self._do('PATCH', path, data, content_type, follow, secure, headers, query_params, **extra)

    def delete(self, path, data='', content_type='application/octet-stream', follow=False, secure=False, *, headers=None, query_params=None, **extra):
        return self._do('DELETE', path, data, content_type, follow, secure, headers, query_params, **extra)

    def _follow(self, response, data=None, content_type=None, headers=None, **extra):
        response.redirect_chain = []
        n = 0
        while response.status_code in (301, 302, 303, 307, 308):
            url = response['Location']
            chain = response.redirect_chain
            if (url, response.status_code) in chain:
                raise RedirectCycleError('Redirect loop detected.', last_response=response)
            chain.append((url, response.status_code))
            parts = urlsplit(url)
            if parts.netloc and parts.netloc not in ('testserver',):
                break
            path = parts.path or '/'
            if not path.startswith('/'):
                from urllib.parse import urljoin
                path = urljoin(response.request['PATH_INFO'], path)
            if response.status_code in (307, 308):
                m = response.request['REQUEST_METHOD']
                response = self._do(m, path + ('?' + parts.query if parts.query else ''), data, content_type, False, headers=headers, **extra)
            else:
                response = self._do('GET', path + ('?' + parts.query if parts.query else ''), None, None, False, headers=headers)
            response.redirect_chain = chain
            n += 1
            if n > 20:
                raise RedirectCycleError('Too many redirects.', last_response=response)
        if not hasattr(response, 'redirect_chain'):
            response.redirect_chain = []
        return response

    # --- sesja i logowanie ---
    @property
    def session(self):
        from django.conf import settings
        from django.contrib.sessions.backends.base import SessionStore
        key = self.cookies.get(settings.SESSION_COOKIE_NAME)
        if key:
            return SessionStore(key.value)
        s = SessionStore()
        s.save()
        self.cookies[settings.SESSION_COOKIE_NAME] = s.session_key
        return s

    def login(self, **credentials):
        from django.contrib.auth import authenticate
        user = authenticate(**credentials)
        if user:
            self._login(user)
            return True
        return False

    def force_login(self, user, backend=None):
        from django.conf import settings
        if backend is None:
            backend = settings.AUTHENTICATION_BACKENDS[0]
        user.backend = backend
        self._login(user, backend)

    def _login(self, user, backend=None):
        from django.contrib.auth import login
        from django.conf import settings
        from django.contrib.sessions.backends.base import SessionStore
        req = HttpRequest()
        req.META = {'SERVER_NAME': 'testserver', 'HTTP_HOST': 'testserver'}
        key = self.cookies.get(settings.SESSION_COOKIE_NAME)
        req.session = SessionStore(key.value if key else None)
        login(req, user, backend)
        req.session.save()
        self.cookies[settings.SESSION_COOKIE_NAME] = req.session.session_key

    def logout(self):
        from django.conf import settings
        from django.contrib.sessions.backends.base import SessionStore
        key = self.cookies.get(settings.SESSION_COOKIE_NAME)
        if key:
            SessionStore(key.value).delete()
        self.cookies = SimpleCookie()


def _json(response, **kw):
    ct = response.get('Content-Type', '')
    if not ct.startswith('application/json') and '+json' not in ct:
        raise ValueError('Content-Type header is "%s", not "application/json"' % ct)
    return json.loads(response.content.decode(response.charset), **kw)
