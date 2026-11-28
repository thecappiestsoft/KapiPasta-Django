import functools


def csrf_exempt(view):
    @functools.wraps(view)
    def w(*a, **k):
        return view(*a, **k)
    w.csrf_exempt = True
    return w


def csrf_protect(view):
    return view


def ensure_csrf_cookie(view):
    @functools.wraps(view)
    def w(request, *a, **k):
        from django.middleware.csrf import get_token
        get_token(request)
        return view(request, *a, **k)
    return w


requires_csrf_token = csrf_protect
