import contextlib


class _Atomic(contextlib.ContextDecorator):
    depth = [0]

    def __init__(self, using=None, savepoint=True, durable=False):
        pass

    def __enter__(self):
        name = 'kd%d' % self.depth[0]
        self.depth[0] += 1
        self._name = name
        _c().raw.execute('SAVEPOINT %s' % name)
        return self

    def __exit__(self, et, ev, tb):
        self.depth[0] -= 1
        if et is None:
            _c().raw.execute('RELEASE SAVEPOINT %s' % self._name)
        else:
            _c().raw.execute('ROLLBACK TO SAVEPOINT %s' % self._name)
            _c().raw.execute('RELEASE SAVEPOINT %s' % self._name)
        return False


def atomic(using=None, savepoint=True, durable=False):
    if callable(using):
        return _Atomic()(using)
    return _Atomic()


def on_commit(func, using=None, robust=False):
    func()


def _c():
    from django.db import connection
    return connection
