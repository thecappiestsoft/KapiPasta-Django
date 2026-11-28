import functools


def xframe_options_exempt(view):
    @functools.wraps(view)
    def w(*a, **k):
        r = view(*a, **k)
        r.xframe_options_exempt = True
        return r
    return w
