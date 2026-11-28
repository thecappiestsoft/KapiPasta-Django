import functools


def require_http_methods(methods):
    def dec(func):
        @functools.wraps(func)
        def inner(request, *a, **k):
            if request.method not in methods:
                from django.http import HttpResponseNotAllowed
                return HttpResponseNotAllowed(methods)
            return func(request, *a, **k)
        return inner
    return dec


require_GET = require_http_methods(['GET'])
require_POST = require_http_methods(['POST'])
require_safe = require_http_methods(['GET', 'HEAD'])


def condition(*a, **k):
    return lambda f: f


def etag(f):
    return lambda v: v


def last_modified(f):
    return lambda v: v
