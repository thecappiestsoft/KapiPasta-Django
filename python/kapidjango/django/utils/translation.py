_active = None


def gettext(s):
    from .messages_pl import PL
    from .formats import lang
    if lang() == 'pl':
        return PL.get(s, s)
    return s


def ngettext(singular, plural, n):
    from .messages_pl import plural_pl, PL
    from .formats import lang
    if lang() == 'pl':
        forms = PL.get((singular, plural))
        if forms:
            return forms[plural_pl(n)]
    return singular if n == 1 else plural


class _Lazy(str):
    pass


def gettext_lazy(s):
    return s


ugettext_lazy = _ = gettext_lazy
pgettext_lazy = lambda c, s: s  # noqa: E731


def activate(code):
    global _active
    _active = code


def deactivate():
    global _active
    _active = None


def get_language():
    from django.conf import settings
    return _active or settings.LANGUAGE_CODE


class override:
    def __init__(self, code):
        self.code = code

    def __enter__(self):
        global _active
        self.old = _active
        _active = self.code

    def __exit__(self, *a):
        global _active
        _active = self.old
