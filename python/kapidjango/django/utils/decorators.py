import functools


def method_decorator(decorator, name=''):
    def deco(obj):
        if isinstance(obj, type):
            orig = getattr(obj, name)
            setattr(obj, name, method_decorator(decorator)(orig))
            return obj

        @functools.wraps(obj)
        def _wrapper(self, *args, **kwargs):
            bound = functools.partial(obj, self)
            decs = decorator if isinstance(decorator, (list, tuple)) else [decorator]
            f = bound
            for d in reversed(decs):
                f = d(f)
            return f(*args, **kwargs)
        return _wrapper
    return deco
