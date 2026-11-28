import functools


def never_cache(view):
    @functools.wraps(view)
    def w(request, *a, **k):
        r = view(request, *a, **k)
        r.headers['Cache-Control'] = 'max-age=0, no-cache, no-store, must-revalidate, private'
        r.headers['Expires'] = 'Thu, 01 Jan 1970 00:00:00 GMT'
        return r
    return w


def cache_page(timeout, **kw):
    return lambda v: v


def cache_control(**kw):
    def dec(view):
        @functools.wraps(view)
        def w(request, *a, **k):
            r = view(request, *a, **k)
            r.headers['Cache-Control'] = ', '.join(k.replace('_', '-') if v is True else '%s=%s' % (k.replace('_', '-'), v) for k, v in kw.items())
            return r
        return w
    return dec
