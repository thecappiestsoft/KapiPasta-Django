"""Obsługa żądania: middleware -> URL -> widok -> odpowiedź (jak django.core.handlers.base)."""
import sys
import traceback
from importlib import import_module

from django.core.exceptions import PermissionDenied, SuspiciousOperation, BadRequest, ImproperlyConfigured, DisallowedHost
from django.http import Http404, HttpResponse, HttpResponseNotFound, HttpResponseForbidden, HttpResponseBadRequest, HttpResponseServerError


def import_string(path):
    try:
        mod, cls = path.rsplit('.', 1)
    except ValueError:
        raise ImportError("%s doesn't look like a module path" % path)
    m = import_module(mod)
    try:
        return getattr(m, cls)
    except AttributeError:
        raise ImportError('Module "%s" does not define a "%s" attribute/class' % (mod, cls))


class BaseHandler:
    def __init__(self, raise_exceptions=False):
        self.raise_exceptions = raise_exceptions
        self._view_middleware = []
        self._exception_middleware = []
        self._template_response_middleware = []
        self.load_middleware()

    def load_middleware(self):
        from django.conf import settings
        handler = self._get_response_safe
        for path in reversed(list(settings.MIDDLEWARE)):
            mw = import_string(path)
            inst = mw(handler)
            if hasattr(inst, 'process_view'):
                self._view_middleware.insert(0, inst.process_view)
            if hasattr(inst, 'process_template_response'):
                self._template_response_middleware.append(inst.process_template_response)
            if hasattr(inst, 'process_exception'):
                self._exception_middleware.append(inst.process_exception)
            handler = _guard(inst, self)
        self._chain = handler

    def get_response(self, request):
        response = self._chain(request)
        response._resource_closers = []
        return response

    def _get_response_safe(self, request):
        try:
            return self._get_response(request)
        except Exception as e:
            return self.exception_response(request, e)

    def _get_response(self, request):
        from django.urls import get_resolver, Resolver404
        urlconf = getattr(request, 'urlconf', None)
        resolver = get_resolver(urlconf)
        tried = []
        p = request.path_info
        m = resolver.resolve(p[1:] if p.startswith('/') else p, tried)
        if m is None:
            raise Resolver404({'path': request.path_info, 'tried': tried})
        request.resolver_match = m
        callback, args, kwargs = m.func, m.args, m.kwargs
        response = None
        for mw in self._view_middleware:
            response = mw(request, callback, args, kwargs)
            if response:
                break
        if response is None:
            try:
                response = callback(request, *args, **kwargs)
            except Exception as e:
                response = self.process_exception_by_middleware(e, request)
                if response is None:
                    raise
        if response is None:
            name = callback.__module__ + '.' + getattr(callback, '__qualname__', getattr(callback, '__name__', str(callback)))
            if hasattr(callback, 'view_class'):
                name = callback.__module__ + '.' + callback.view_class.__qualname__
            raise ValueError("The view %s didn't return an HttpResponse object. It returned None instead." % name)
        for mw in self._template_response_middleware:
            if hasattr(response, 'render'):
                response = mw(request, response)
        return response

    def process_exception_by_middleware(self, exception, request):
        for mw in self._exception_middleware:
            r = mw(request, exception)
            if r:
                return r
        return None

    def exception_response(self, request, exc):
        from django.conf import settings
        from django.views import debug
        if isinstance(exc, Http404):
            if settings.DEBUG:
                return debug.technical_404_response(request, exc)
            return _handler(request, 404, exc)
        if isinstance(exc, PermissionDenied):
            return _handler(request, 403, exc)
        if isinstance(exc, (BadRequest, SuspiciousOperation)):
            if settings.DEBUG and not isinstance(exc, DisallowedHost):
                return debug.technical_500_response(request, *sys.exc_info(), status_code=400)
            if isinstance(exc, DisallowedHost) and settings.DEBUG:
                return debug.technical_500_response(request, *sys.exc_info(), status_code=400)
            return _handler(request, 400, exc)
        # inne wyjątki
        signals_got_request_exception(request, exc)
        if self.raise_exceptions:
            raise exc
        if settings.DEBUG:
            return debug.technical_500_response(request, *sys.exc_info())
        return _handler(request, 500, exc)


def signals_got_request_exception(request, exc):
    request._kd_exception = exc


def _guard(mw, handler):
    def inner(request):
        try:
            return mw(request)
        except Exception as e:
            return handler.exception_response(request, e)
    return inner


def _handler(request, status, exc):
    """Obsługa handler404/403/400/500 z ROOT_URLCONF albo szablonów 404.html itd."""
    from django.conf import settings
    from django.urls import get_resolver
    try:
        urlconf = get_resolver(getattr(request, 'urlconf', None)).urlconf_module
        custom = getattr(urlconf, 'handler%d' % status, None)
    except Exception:
        custom = None
    if custom is not None:
        if isinstance(custom, str):
            custom = import_string(custom)
        if status == 500:
            return custom(request)
        return custom(request, exc)
    from django.views import defaults
    return {404: defaults.page_not_found, 403: defaults.permission_denied, 400: defaults.bad_request}[status](request, exc) if status != 500 else defaults.server_error(request)
