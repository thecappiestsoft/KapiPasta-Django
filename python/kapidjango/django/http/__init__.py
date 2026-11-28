import json as _json
import datetime as _dt
from http import HTTPStatus
from http.cookies import SimpleCookie
from urllib.parse import parse_qsl, urlencode, quote

__all__ = ['HttpRequest', 'QueryDict', 'HttpResponse', 'JsonResponse', 'HttpResponseRedirect',
           'HttpResponsePermanentRedirect', 'HttpResponseNotFound', 'HttpResponseForbidden',
           'HttpResponseBadRequest', 'HttpResponseNotAllowed', 'HttpResponseServerError',
           'HttpResponseGone', 'HttpResponseNotModified', 'Http404', 'FileResponse', 'StreamingHttpResponse']


class Http404(Exception):
    pass


class MultiValueDictKeyError(KeyError):
    pass


class MultiValueDict(dict):
    """Słownik, w którym pod jednym kluczem może być kilka wartości (np. checkboxy)."""

    def __init__(self, items=()):
        super().__init__()
        for k, v in (items.items() if isinstance(items, dict) else items):
            self.appendlist(k, v)

    def __getitem__(self, key):
        try:
            lst = super().__getitem__(key)
        except KeyError:
            raise MultiValueDictKeyError(key)
        return lst[-1] if lst else ''

    def __setitem__(self, key, value):
        super().__setitem__(key, [value])

    def get(self, key, default=None):
        try:
            v = self[key]
        except KeyError:
            return default
        return v

    def getlist(self, key, default=None):
        try:
            return list(super().__getitem__(key))
        except KeyError:
            return [] if default is None else default

    def setlist(self, key, lst):
        super().__setitem__(key, list(lst))

    def appendlist(self, key, value):
        super().setdefault(key, []).append(value)

    def setdefault(self, key, default=None):
        if key not in self:
            self[key] = default
        return self[key]

    def items(self):
        for k in self:
            yield k, self[k]

    def values(self):
        for k in self:
            yield self[k]

    def lists(self):
        return iter(super().items())

    def dict(self):
        return {k: self[k] for k in self}

    def copy(self):
        m = self.__class__()
        for k, l in self.lists():
            m.setlist(k, l)
        return m

    def update(self, other=(), **kw):
        if isinstance(other, MultiValueDict):
            for k, l in other.lists():
                for v in l:
                    self.appendlist(k, v)
        else:
            for k, v in (other.items() if hasattr(other, 'items') else other):
                self.appendlist(k, v)
        for k, v in kw.items():
            self.appendlist(k, v)

    def __repr__(self):
        return '<%s: %r>' % (self.__class__.__name__, dict(super().items()))


class QueryDict(MultiValueDict):
    """request.GET / request.POST – domyślnie tylko do odczytu."""

    def __init__(self, query_string=None, mutable=False):
        super().__init__()
        self._mutable = True
        if isinstance(query_string, bytes):
            query_string = query_string.decode()
        for k, v in parse_qsl(query_string or '', keep_blank_values=True):
            self.appendlist(k, v)
        self._mutable = mutable

    def _chk(self):
        if not self._mutable:
            raise AttributeError('This QueryDict instance is immutable')

    def __setitem__(self, k, v):
        self._chk()
        super().__setitem__(k, v)

    def __delitem__(self, k):
        self._chk()
        super().__delitem__(k)

    def appendlist(self, k, v):
        self._chk()
        super().appendlist(k, v)

    def setlist(self, k, l):
        self._chk()
        super().setlist(k, l)

    def pop(self, k, *d):
        self._chk()
        return super().pop(k, *d)

    def copy(self):
        q = QueryDict(mutable=True)
        for k, l in self.lists():
            q.setlist(k, l)
        return q

    def urlencode(self):
        return urlencode([(k, v) for k, l in self.lists() for v in l])


class HttpHeaders(dict):
    def __init__(self, meta):
        super().__init__()
        for k, v in meta.items():
            if k.startswith('HTTP_'):
                self[k[5:].replace('_', '-').title()] = v
            elif k in ('CONTENT_TYPE', 'CONTENT_LENGTH'):
                self[k.replace('_', '-').title()] = v

    def __getitem__(self, k):
        return super().__getitem__(k.replace('_', '-').title())

    def get(self, k, d=None):
        return super().get(k.replace('_', '-').title(), d)

    def __contains__(self, k):
        return super().__contains__(k.replace('_', '-').title())


class HttpRequest:
    def __init__(self):
        self.GET = QueryDict(mutable=True)
        self.POST = QueryDict(mutable=True)
        self.COOKIES = {}
        self.META = {}
        self.FILES = MultiValueDict()
        self.path = ''
        self.path_info = ''
        self.method = None
        self.resolver_match = None
        self.content_type = None
        self.body = b''
        self._messages = None

    @property
    def headers(self):
        return HttpHeaders(self.META)

    def get_full_path(self):
        qs = self.META.get('QUERY_STRING', '')
        return self.path + ('?' + qs if qs else '')

    def get_host(self):
        from django.conf import settings
        from django.core.exceptions import DisallowedHost
        host = self.META.get('HTTP_HOST') or 'testserver'
        h = host.split(':')[0]
        allowed = list(settings.ALLOWED_HOSTS)
        if settings.DEBUG and not allowed:
            allowed = ['.localhost', '127.0.0.1', '[::1]', 'localhost', 'testserver']
        if h == 'testserver' and getattr(settings, '_TESTING', False):
            allowed.append('testserver')
        ok = any(a == '*' or a == h or (a.startswith('.') and (h.endswith(a) or h == a[1:])) for a in allowed)
        if not ok:
            raise DisallowedHost("Invalid HTTP_HOST header: '%s'. You may need to add '%s' to ALLOWED_HOSTS." % (host, h))
        return host

    def is_secure(self):
        return self.META.get('wsgi.url_scheme') == 'https'

    @property
    def scheme(self):
        return 'https' if self.is_secure() else 'http'

    def build_absolute_uri(self, location=None):
        loc = location if location is not None else self.get_full_path()
        if loc.startswith('http'):
            return loc
        return '%s://%s%s' % (self.scheme, self.META.get('HTTP_HOST', 'testserver'), loc)

    def get_signed_cookie(self, key, default=None, salt=''):
        from django.core import signing
        v = self.COOKIES.get(key)
        if v is None:
            return default
        try:
            return signing.unsign(v, salt=key + salt)
        except signing.BadSignature:
            return default

    def __repr__(self):
        return "<WSGIRequest: %s '%s'>" % (self.method, self.get_full_path())


class HttpResponseBase:
    status_code = 200

    def __init__(self, content_type=None, status=None, reason=None, charset=None, headers=None):
        if status is not None:
            self.status_code = int(status)
        self.headers = ResponseHeaders(headers or {})
        self.charset = charset or 'utf-8'
        if 'Content-Type' not in self.headers:
            self.headers['Content-Type'] = content_type or 'text/html; charset=utf-8'
        self.cookies = SimpleCookie()
        self._reason = reason
        self.closed = False

    @property
    def reason_phrase(self):
        if self._reason:
            return self._reason
        try:
            return HTTPStatus(self.status_code).phrase
        except ValueError:
            return 'Unknown Status Code'

    def __setitem__(self, k, v):
        self.headers[k] = v

    def __getitem__(self, k):
        return self.headers[k]

    def __delitem__(self, k):
        del self.headers[k]

    def __contains__(self, k):
        return k in self.headers

    has_header = __contains__

    def get(self, k, d=None):
        return self.headers.get(k, d)

    def set_cookie(self, key, value='', max_age=None, expires=None, path='/', domain=None,
                   secure=False, httponly=False, samesite=None):
        self.cookies[key] = value
        c = self.cookies[key]
        if expires is not None:
            if isinstance(expires, _dt.datetime):
                c['expires'] = expires.strftime('%a, %d %b %Y %H:%M:%S GMT')
            else:
                c['expires'] = expires
        if max_age is not None:
            if isinstance(max_age, _dt.timedelta):
                max_age = int(max_age.total_seconds())
            c['max-age'] = int(max_age)
            if not expires:
                from django.utils import timezone
                c['expires'] = (timezone.now() + _dt.timedelta(seconds=int(max_age))).strftime('%a, %d %b %Y %H:%M:%S GMT')
        if path is not None:
            c['path'] = path
        if domain is not None:
            c['domain'] = domain
        if secure:
            c['secure'] = True
        if httponly:
            c['httponly'] = True
        if samesite:
            c['samesite'] = samesite

    def set_signed_cookie(self, key, value, salt='', **kw):
        from django.core import signing
        return self.set_cookie(key, signing.sign(value, salt=key + salt), **kw)

    def delete_cookie(self, key, path='/', domain=None, samesite=None):
        self.set_cookie(key, max_age=0, path=path, domain=domain, expires='Thu, 01 Jan 1970 00:00:00 GMT', samesite=samesite)


class ResponseHeaders(dict):
    def __init__(self, d):
        super().__init__()
        for k, v in d.items():
            self[k] = v

    @staticmethod
    def _k(k):
        return '-'.join(p.capitalize() for p in str(k).split('-'))

    def __setitem__(self, k, v):
        super().__setitem__(self._k(k), str(v))

    def __getitem__(self, k):
        return super().__getitem__(self._k(k))

    def __delitem__(self, k):
        super().pop(self._k(k), None)

    def __contains__(self, k):
        return super().__contains__(self._k(k))

    def get(self, k, d=None):
        return super().get(self._k(k), d)

    def setdefault(self, k, v):
        if k not in self:
            self[k] = v


class HttpResponse(HttpResponseBase):
    streaming = False

    def __init__(self, content=b'', *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.content = content

    @property
    def content(self):
        return self._content

    @content.setter
    def content(self, value):
        if isinstance(value, (bytes, bytearray)):
            self._content = bytes(value)
        elif isinstance(value, str):
            self._content = value.encode(self.charset)
        elif hasattr(value, '__iter__') and not isinstance(value, (dict,)):
            self._content = b''.join(x if isinstance(x, bytes) else str(x).encode(self.charset) for x in value)
        else:
            self._content = str(value).encode(self.charset)

    @property
    def text(self):
        return self._content.decode(self.charset, 'replace')

    def write(self, s):
        self._content += s.encode(self.charset) if isinstance(s, str) else s

    def __repr__(self):
        return '<%s status_code=%d, "%s">' % (self.__class__.__name__, self.status_code, self.headers.get('Content-Type'))


class StreamingHttpResponse(HttpResponse):
    streaming = True

    def __init__(self, streaming_content=(), *a, **k):
        super().__init__(b''.join(x if isinstance(x, bytes) else str(x).encode() for x in streaming_content), *a, **k)

    @property
    def streaming_content(self):
        return iter([self.content])


class FileResponse(StreamingHttpResponse):
    def __init__(self, f=b'', as_attachment=False, filename='', *a, **k):
        name = filename or getattr(f, 'name', '') or ''
        data = f.read() if hasattr(f, 'read') else f
        if hasattr(f, 'close'):
            try:
                f.close()
            except Exception:
                pass
        if isinstance(data, str):
            data = data.encode()
        import mimetypes
        import os
        ct = k.pop('content_type', None) or mimetypes.guess_type(name)[0] or 'application/octet-stream'
        super().__init__([data], *a, content_type=ct, **k)
        if name:
            base = os.path.basename(name)
            self.headers['Content-Disposition'] = ('attachment; ' if as_attachment else 'inline; ') + 'filename="%s"' % base
        elif as_attachment:
            self.headers['Content-Disposition'] = 'attachment'
        self.headers['Content-Length'] = len(data)


class HttpResponseRedirectBase(HttpResponse):
    allowed_schemes = ['http', 'https', 'ftp']

    def __init__(self, redirect_to, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self['Location'] = quote(str(redirect_to), safe="/#%[]=:;$&()+,!?*@'~")

    url = property(lambda self: self['Location'])


class HttpResponseRedirect(HttpResponseRedirectBase):
    status_code = 302


class HttpResponsePermanentRedirect(HttpResponseRedirectBase):
    status_code = 301


class HttpResponseNotModified(HttpResponse):
    status_code = 304


class HttpResponseBadRequest(HttpResponse):
    status_code = 400


class HttpResponseNotFound(HttpResponse):
    status_code = 404


class HttpResponseForbidden(HttpResponse):
    status_code = 403


class HttpResponseNotAllowed(HttpResponse):
    status_code = 405

    def __init__(self, permitted_methods, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self['Allow'] = ', '.join(permitted_methods)


class HttpResponseGone(HttpResponse):
    status_code = 410


class HttpResponseServerError(HttpResponse):
    status_code = 500


class JsonResponse(HttpResponse):
    def __init__(self, data, encoder=None, safe=True, json_dumps_params=None, **kwargs):
        if safe and not isinstance(data, dict):
            raise TypeError('In order to allow non-dict objects to be serialized set the safe parameter to False.')
        from django.core.serializers.json import DjangoJSONEncoder
        kwargs.setdefault('content_type', 'application/json')
        params = dict(json_dumps_params or {})
        params.setdefault('ensure_ascii', True)
        super().__init__(content=_json.dumps(data, cls=encoder or DjangoJSONEncoder, **params), **kwargs)
