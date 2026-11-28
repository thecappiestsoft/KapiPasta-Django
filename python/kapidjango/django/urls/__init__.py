import importlib
import re
from urllib.parse import quote

from django.http import Http404

__all__ = ['path', 're_path', 'include', 'reverse', 'reverse_lazy', 'resolve', 'NoReverseMatch', 'Resolver404',
           'register_converter', 'get_resolver', 'URLPattern', 'URLResolver', 'ResolverMatch']


class NoReverseMatch(Exception):
    pass


class Resolver404(Http404):
    pass


# ---------- konwertery ----------
class IntConverter:
    regex = '[0-9]+'

    def to_python(self, v):
        return int(v)

    def to_url(self, v):
        return str(v)


class StringConverter:
    regex = '[^/]+'

    def to_python(self, v):
        return v

    def to_url(self, v):
        return v


class SlugConverter(StringConverter):
    regex = '[-a-zA-Z0-9_]+'


class PathConverter(StringConverter):
    regex = '.+'


class UUIDConverter:
    regex = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'

    def to_python(self, v):
        import uuid
        return uuid.UUID(v)

    def to_url(self, v):
        return str(v)


CONVERTERS = {'int': IntConverter(), 'str': StringConverter(), 'slug': SlugConverter(),
              'path': PathConverter(), 'uuid': UUIDConverter()}


def register_converter(conv, name):
    CONVERTERS[name] = conv()


_PART = re.compile(r'<(?:(?P<conv>[^>:]+):)?(?P<name>[^>]+)>')


def _route_to_regex(route, is_endpoint):
    if route.startswith('/'):
        import warnings
        warnings.warn("Your URL pattern %r has a route beginning with a '/'. Remove this slash." % route)
    parts = ['^']
    convs = {}
    pos = 0
    for m in _PART.finditer(route):
        parts.append(re.escape(route[pos:m.start()]))
        pos = m.end()
        name = m.group('name')
        if not name.isidentifier():
            from django.core.exceptions import ImproperlyConfigured
            raise ImproperlyConfigured("URL route '%s' uses parameter name %r which isn't a valid Python identifier." % (route, name))
        cname = m.group('conv') or 'str'
        if cname not in CONVERTERS:
            from django.core.exceptions import ImproperlyConfigured
            raise ImproperlyConfigured("URL route %r uses invalid converter %r." % (route, cname))
        convs[name] = CONVERTERS[cname]
        parts.append('(?P<%s>%s)' % (name, convs[name].regex))
    parts.append(re.escape(route[pos:]))
    if is_endpoint:
        parts.append(r'\Z')
    return ''.join(parts), convs


class ResolverMatch:
    def __init__(self, func, args, kwargs, url_name=None, app_names=None, namespaces=None, route=''):
        self.func = func
        self.args = args
        self.kwargs = kwargs
        self.url_name = url_name
        self.app_names = [x for x in (app_names or []) if x]
        self.namespaces = [x for x in (namespaces or []) if x]
        self.app_name = ':'.join(self.app_names)
        self.namespace = ':'.join(self.namespaces)
        self.view_name = ':'.join(self.namespaces + [url_name]) if url_name else None
        self.route = route

    def __getitem__(self, i):
        return (self.func, self.args, self.kwargs)[i]

    def __iter__(self):
        return iter((self.func, self.args, self.kwargs))

    def __repr__(self):
        return 'ResolverMatch(func=%s, args=%r, kwargs=%r, url_name=%r)' % (getattr(self.func, '__name__', self.func), self.args, self.kwargs, self.url_name)


class URLPattern:
    def __init__(self, route, callback, kwargs=None, name=None, is_regex=False):
        self.route = route
        self.callback = callback
        self.default_args = kwargs or {}
        self.name = name
        if is_regex:
            self.regex = re.compile(route)
            self.converters = {}
        else:
            r, c = _route_to_regex(route, True)
            self.regex = re.compile(r)
            self.converters = c

    def resolve(self, p):
        m = self.regex.search(p)
        if not m:
            return None
        kw = {k: (self.converters[k].to_python(v) if k in self.converters else v) for k, v in m.groupdict().items() if v is not None}
        args = () if kw or m.groupdict() else m.groups()
        kw.update(self.default_args)
        return ResolverMatch(self.callback, args, kw, self.name, route=self.route)

    def __repr__(self):
        return '<URLPattern %r%s>' % (self.route, ' [name=%r]' % self.name if self.name else '')


class URLResolver:
    def __init__(self, route, urlconf, app_name=None, namespace=None, is_regex=False):
        self.route = route
        self.urlconf_name = urlconf
        self.app_name = app_name
        self.namespace = namespace
        if is_regex:
            self.regex = re.compile(route)
            self.converters = {}
        else:
            r, c = _route_to_regex(route, False)
            self.regex = re.compile(r)
            self.converters = c

    @property
    def urlconf_module(self):
        if isinstance(self.urlconf_name, str):
            return importlib.import_module(self.urlconf_name)
        return self.urlconf_name

    @property
    def url_patterns(self):
        m = self.urlconf_module
        pats = getattr(m, 'urlpatterns', m)
        try:
            iter(pats)
        except TypeError:
            from django.core.exceptions import ImproperlyConfigured
            raise ImproperlyConfigured("The included URLconf '%s' does not appear to have any patterns in it." % self.urlconf_name)
        return pats

    def resolve(self, p, tried=None):
        m = self.regex.search(p)
        if not m:
            return None
        kw = {k: (self.converters[k].to_python(v) if k in self.converters else v) for k, v in m.groupdict().items()}
        rest = p[m.end():]
        for pat in self.url_patterns:
            if isinstance(pat, URLResolver):
                sub = pat.resolve(rest, tried)
            else:
                sub = pat.resolve(rest)
            if tried is not None and sub is None:
                tried.append(self.route + pat.route if isinstance(pat, URLPattern) else self.route + pat.route)
            if sub is not None:
                k2 = dict(kw)
                k2.update(sub.kwargs)
                return ResolverMatch(sub.func, sub.args, k2, sub.url_name,
                                     [self.app_name] + sub.app_names, [self.namespace] + sub.namespaces,
                                     route=self.route + sub.route)
        return None

    def __repr__(self):
        return '<URLResolver %r (%s)>' % (self.urlconf_name, self.route)


def _make(route, view, kwargs=None, name=None, is_regex=False):
    if isinstance(view, (list, tuple)):
        urlconf, app_name, namespace = view
        return URLResolver(route, urlconf, app_name, namespace, is_regex)
    if callable(view):
        return URLPattern(route, view, kwargs, name, is_regex)
    if hasattr(view, 'as_view'):
        raise TypeError('view must be a callable, pass %s.as_view(), not %s.' % (view.__name__, view.__name__))
    raise TypeError('view must be a callable or a list/tuple in the case of include().')


def path(route, view, kwargs=None, name=None):
    return _make(route, view, kwargs, name)


def re_path(route, view, kwargs=None, name=None):
    return _make(route, view, kwargs, name, True)


def include(arg, namespace=None):
    app_name = None
    if isinstance(arg, tuple):
        urlconf, app_name = arg
    else:
        urlconf = arg
    mod = importlib.import_module(urlconf) if isinstance(urlconf, str) else urlconf
    app_name = getattr(mod, 'app_name', app_name)
    if namespace and not app_name:
        from django.core.exceptions import ImproperlyConfigured
        raise ImproperlyConfigured('Specifying a namespace in include() without providing an app_name is not supported.')
    return (mod, app_name, namespace or app_name)


def get_resolver(urlconf=None):
    from django.conf import settings
    return URLResolver('', urlconf or settings.ROOT_URLCONF)


def resolve(p, urlconf=None):
    tried = []
    m = get_resolver(urlconf).resolve(p.lstrip('/') if p.startswith('/') else p, tried)
    if m is None:
        raise Resolver404({'path': p, 'tried': tried})
    return m


def _collect(resolver, prefix='', prefconv=None, ns=(), out=None):
    out = [] if out is None else out
    for pat in resolver.url_patterns:
        if isinstance(pat, URLResolver):
            n = ns + ((pat.namespace,) if pat.namespace else ())
            c = dict(prefconv or {})
            c.update(pat.converters)
            _collect(pat, prefix + pat.route, c, n, out)
        else:
            c = dict(prefconv or {})
            c.update(pat.converters)
            out.append((':'.join(ns + (pat.name,)) if pat.name else None, prefix + pat.route, c, pat, ns))
    return out


def reverse(viewname, urlconf=None, args=None, kwargs=None, current_app=None, query=None):
    args = list(args or [])
    kwargs = dict(kwargs or {})
    cands = []
    for name, route, convs, pat, ns in _collect(get_resolver(urlconf)):
        if (name == viewname) or (callable(viewname) and pat.callback == viewname):
            cands.append((route, convs, pat))
    if ':' in str(viewname) and not cands:
        nsname = str(viewname).split(':')[0]
        known = {n for _, _, _, _, nss in _collect(get_resolver(urlconf)) for n in nss}
        if nsname not in known:
            raise NoReverseMatch("'%s' is not a registered namespace" % nsname)
    for route, convs, pat in cands:
        params = [m.group('name') for m in _PART.finditer(route)]
        if args and kwargs:
            raise ValueError("Don't mix *args and **kwargs in call to reverse()!")
        vals = dict(zip(params, args)) if args else dict(kwargs)
        if set(vals) != set(params) or (args and len(args) != len(params)):
            continue
        url = route
        ok = True
        for m in reversed(list(_PART.finditer(route))):
            n = m.group('name')
            conv = convs.get(n, CONVERTERS['str'])
            s = conv.to_url(vals[n])
            if not re.fullmatch(conv.regex, str(s)):
                ok = False
                break
            url = url[:m.start()] + quote(str(s), safe='/~:@') + url[m.end():]
        if ok:
            res = '/' + url
            if query:
                from urllib.parse import urlencode
                res += '?' + urlencode(query)
            return res
    if cands:
        given = ("arguments '%s'" % (tuple(args),)) if args else ("keyword arguments '%s'" % kwargs) if kwargs else 'no arguments'
        pats = ', '.join("'%s'" % _rx(r) for r, _, _ in cands)
        raise NoReverseMatch("Reverse for '%s' with %s not found. %d pattern(s) tried: [%s]" % (viewname, given, len(cands), pats))
    raise NoReverseMatch("Reverse for '%s' not found. '%s' is not a valid view function or pattern name." % (getattr(viewname, '__name__', viewname), getattr(viewname, '__name__', viewname)))


def _rx(route):
    r, _ = _route_to_regex(route, True)
    return r.replace(r'\Z', '\\Z')


class _Lazy:
    def __init__(self, *a, **k):
        self.a, self.k = a, k

    def __str__(self):
        return reverse(*self.a, **self.k)

    def __eq__(self, o):
        return str(self) == str(o)

    def __hash__(self):
        return hash(str(self))

    def __getattr__(self, n):
        return getattr(str(self), n)


def reverse_lazy(*a, **k):
    return _Lazy(*a, **k)


def clear_url_caches():
    """Jak w Django; KapiDjango buduje resolver przy każdym żądaniu, więc nie ma czego czyścić."""
    return None
