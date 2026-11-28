class SafeData:
    __slots__ = ()

    def __html__(self):
        return self


class SafeString(str, SafeData):
    __slots__ = ()

    def __add__(self, rhs):
        t = super().__add__(rhs)
        return SafeString(t) if isinstance(rhs, SafeData) else t

    def __str__(self):
        return self


SafeText = SafeString


def mark_safe(s):
    if hasattr(s, '__html__') and not isinstance(s, str):
        return s
    if callable(s):
        def w(*a, **k):
            return mark_safe(s(*a, **k))
        return w
    return SafeString(s)
