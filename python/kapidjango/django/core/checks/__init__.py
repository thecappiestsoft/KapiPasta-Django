"""System checks (python manage.py check)."""

DEBUG, INFO, WARNING, ERROR, CRITICAL = 10, 20, 30, 40, 50
REGISTRY = []


class CheckMessage:
    def __init__(self, level, msg, hint=None, obj=None, id=None):
        self.level, self.msg, self.hint, self.obj, self.id = level, msg, hint, obj, id

    def __str__(self):
        obj = '?' if self.obj is None else str(self.obj)
        h = '\n\tHINT: %s' % self.hint if self.hint else ''
        return '%s: (%s) %s%s' % (obj, self.id, self.msg, h)

    def is_serious(self, level=ERROR):
        return self.level >= level

    def __repr__(self):
        return '<%s: level=%r, msg=%r, hint=%r, obj=%r, id=%r>' % (type(self).__name__, self.level, self.msg, self.hint, self.obj, self.id)

    def __eq__(self, o):
        return isinstance(o, CheckMessage) and (self.level, self.msg, self.id) == (o.level, o.msg, o.id)


class Debug(CheckMessage):
    def __init__(self, *a, **k):
        super().__init__(DEBUG, *a, **k)


class Info(CheckMessage):
    def __init__(self, *a, **k):
        super().__init__(INFO, *a, **k)


class Warning(CheckMessage):
    def __init__(self, *a, **k):
        super().__init__(WARNING, *a, **k)


class Error(CheckMessage):
    def __init__(self, *a, **k):
        super().__init__(ERROR, *a, **k)


class Critical(CheckMessage):
    def __init__(self, *a, **k):
        super().__init__(CRITICAL, *a, **k)


class Tags:
    admin = 'admin'
    models = 'models'
    urls = 'urls'
    security = 'security'
    templates = 'templates'
    database = 'database'


def register(*tags, deploy=False):
    def inner(f):
        REGISTRY.append((f, deploy))
        return f
    if len(tags) == 1 and callable(tags[0]):
        f = tags[0]
        REGISTRY.append((f, False))
        return f
    return inner


def run_checks(deploy=False):
    from .builtin import builtin_checks
    out = builtin_checks(deploy)
    for f, dep in REGISTRY:
        if dep and not deploy:
            continue
        out.extend(f(app_configs=None) or [])
    return out
