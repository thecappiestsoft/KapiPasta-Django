"""Strony błędów w trybie DEBUG (jak żółta strona Django)."""
import os
import sys
import traceback

from django.http import HttpResponseNotFound, HttpResponse
from django.utils.html import escape

CSS = ('<style>html *{padding:0;margin:0}body *{padding:10px 20px}body *{font-weight:normal}body{font:small sans-serif;background:#fff}'
       'h1{font-weight:normal;margin-bottom:.4em}h1 span{font-size:60%;color:#666;font-weight:normal}table{border:none;border-collapse:collapse;width:100%}'
       'td,th{vertical-align:top;padding:2px 3px}th{width:12em;text-align:right;color:#666;padding-right:.5em}#info{background:#f6f6f6}#info ol{margin:0.5em 4em}'
       '#info ol li{font-family:monospace}#summary{background:#ffc}#explanation{background:#eee;border-bottom:0px none}pre.exception_value{font-family:sans-serif;color:#575757;font-size:1.5em;margin:10px 0 10px 0}'
       '#traceback{background:#eee}.frame{margin-bottom:8px}.frame code{display:block;font-family:monospace;background:#fff;padding:6px 10px}.frame .line{background:#ffc}</style>')


def _patterns(resolver, path='', prefix=''):
    """Jak w Django: include, którego prefiks nie pasuje, pokazujemy raz (np. admin/)."""
    from django.urls import URLResolver
    out = []
    for p in resolver.url_patterns:
        if isinstance(p, URLResolver):
            m = p.regex.search(path)
            if m:
                out.extend(_patterns(p, path[m.end():], prefix + p.route))
            else:
                out.append((prefix + p.route, None))
        else:
            out.append((prefix + p.route, p.name))
    return out


def technical_404_response(request, exception):
    from django.conf import settings
    from django.urls import get_resolver, Resolver404
    try:
        error_url = exception.args[0]['path']
        tried = True
    except (IndexError, TypeError, KeyError):
        error_url = request.path_info[1:]
        tried = False
    if not isinstance(exception, Resolver404):
        tried = False
    urlconf = getattr(request, 'urlconf', settings.ROOT_URLCONF)
    reason = '' if isinstance(exception, Resolver404) else str(exception)
    rows = ''
    if tried:
        try:
            pats = _patterns(get_resolver(urlconf), request.path_info.lstrip('/'))
        except Exception:
            pats = []
        if pats:
            rows = '<p>Using the URLconf defined in <code>%s</code>, Django tried these URL patterns, in this order:</p>\n<ol>\n%s\n</ol>\n<p>The current path, <code>%s</code>, didn’t match any of these.</p>' % (
                escape(urlconf), '\n'.join('<li>%s%s</li>' % (escape(r), (' [name=\'%s\']' % escape(n)) if n else '') for r, n in pats), escape(error_url.lstrip('/')))
        else:
            rows = '<p>The current path, <code>%s</code>, didn’t match any of these.</p>' % escape(error_url.lstrip('/'))
    mres = getattr(request, 'resolver_match', None)
    raised = ''
    if mres is not None and not tried:
        f = mres.func
        raised = '<tr><th scope="row">Raised by:</th><td>%s</td></tr>' % escape(getattr(f, '__module__', '') + '.' + getattr(f, '__name__', ''))
    body = ('<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Page not found at %s</title>\n%s\n</head>\n<body>\n'
            '<div id="summary">\n<h1>Page not found <span>(404)</span></h1>\n%s<table class="meta">\n<tr><th scope="row">Request Method:</th><td>%s</td></tr>\n'
            '<tr><th scope="row">Request URL:</th><td>%s</td></tr>\n%s</table>\n</div>\n<div id="info">\n%s\n</div>\n<div id="explanation">\n<p>You’re seeing this error because you have <code>DEBUG = True</code> in your Django settings file. Change that to <code>False</code>, and Django will display a standard 404 page.</p>\n</div>\n</body>\n</html>\n') % (
        escape(request.path_info), CSS, ('<pre class="exception_value">%s</pre>\n' % escape(reason)) if reason else '', escape(request.method),
        escape(request.build_absolute_uri()), raised, rows)
    return HttpResponseNotFound(body)


def user_frames(tb):
    """Ramki z kodu ucznia (pliki projektu, nie silnik)."""
    out = []
    from django import __file__ as dj
    djdir = os.path.dirname(dj)
    for fr in traceback.extract_tb(tb):
        if fr.filename.startswith(djdir):
            continue
        if fr.filename.startswith('<'):
            continue
        out.append(fr)
    return out


def technical_500_response(request, exc_type, exc_value, tb, status_code=500):
    from django.conf import settings
    frames = traceback.extract_tb(tb) if tb else []
    from django import __file__ as dj
    djdir = os.path.dirname(dj)
    root = getattr(settings, 'BASE_DIR', '') or ''
    rows = []
    for fr in frames:
        f = fr.filename
        if f.startswith(djdir):
            short = 'django' + f[len(djdir):]
            cls = 'django'
        else:
            short = os.path.relpath(f, str(root)) if root else f
            cls = 'user'
        rows.append('<li class="frame %s"><code class="fname">%s</code>, line %d, in %s<code class="line">%s</code></li>' % (cls, escape(short), fr.lineno or 0, escape(fr.name), escape(fr.line or '')))
    loc = ''
    uf = [fr for fr in frames if not fr.filename.startswith(djdir)]
    if uf:
        last = uf[-1]
        loc = '<tr><th scope="row">Exception Location:</th><td><span class="fname">%s</span>, line %d, in %s</td></tr>' % (
            escape(os.path.relpath(last.filename, str(root)) if root else last.filename), last.lineno or 0, escape(last.name))
    import platform
    body = ('<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>%s at %s</title>\n%s\n</head>\n<body>\n<div id="summary">\n'
            '<h1>%s at %s</h1>\n<pre class="exception_value">%s</pre>\n<table class="meta">\n<tr><th scope="row">Request Method:</th><td>%s</td></tr>\n'
            '<tr><th scope="row">Request URL:</th><td>%s</td></tr>\n<tr><th scope="row">Django Version:</th><td>5.1</td></tr>\n'
            '<tr><th scope="row">Exception Type:</th><td>%s</td></tr>\n<tr><th scope="row">Exception Value:</th><td><pre>%s</pre></td></tr>\n%s\n'
            '<tr><th scope="row">Python Version:</th><td>%s</td></tr>\n</table>\n</div>\n<div id="traceback">\n<h2>Traceback</h2>\n<ul class="traceback">%s</ul>\n</div>\n'
            '<div id="explanation">\n<p>You’re seeing this error because you have <code>DEBUG = True</code> in your Django settings file. Change that to <code>False</code>, and Django will display a standard page generated by the handler for this status code.</p>\n</div>\n</body>\n</html>\n') % (
        escape(exc_type.__name__), escape(request.path_info), CSS, escape(exc_type.__name__), escape(request.path_info), escape(str(exc_value)),
        escape(request.method), escape(request.build_absolute_uri()), escape(exc_type.__name__), escape(str(exc_value)), loc,
        platform.python_version(), ''.join(rows))
    r = HttpResponse(body, status=status_code)
    r.kd_exc = (exc_type.__name__, str(exc_value))
    return r


class ExceptionReporter:
    def __init__(self, request, exc_type, exc_value, tb, is_email=False):
        self.request, self.exc_type, self.exc_value, self.tb = request, exc_type, exc_value, tb

    def get_traceback_html(self):
        return technical_500_response(self.request, self.exc_type, self.exc_value, self.tb).content.decode()

    def get_traceback_text(self):
        return ''.join(traceback.format_exception(self.exc_type, self.exc_value, self.tb))
