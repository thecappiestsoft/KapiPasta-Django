import functools


class override_settings:
    def __init__(self, **kwargs):
        self.options = kwargs

    def enable(self):
        from django.conf import settings
        self.old = {}
        for k, v in self.options.items():
            self.old[k] = getattr(settings, k, _MISSING)
            setattr(settings, k, v)

    def disable(self):
        from django.conf import settings
        for k, v in self.old.items():
            if v is _MISSING:
                try:
                    delattr(settings, k)
                except Exception:
                    pass
            else:
                setattr(settings, k, v)

    def __enter__(self):
        self.enable()
        return self

    def __exit__(self, *a):
        self.disable()

    def __call__(self, obj):
        if isinstance(obj, type):
            orig_setup = obj.setUp
            orig_teardown = obj.tearDown
            me = self

            def setUp(s):
                me.enable()
                orig_setup(s)

            def tearDown(s):
                try:
                    orig_teardown(s)
                finally:
                    me.disable()
            obj.setUp = setUp
            obj.tearDown = tearDown
            return obj

        @functools.wraps(obj)
        def inner(*a, **k):
            with self:
                return obj(*a, **k)
        return inner


_MISSING = object()


class modify_settings(override_settings):
    def __init__(self, **kwargs):
        from django.conf import settings
        opts = {}
        for name, ops in kwargs.items():
            cur = list(getattr(settings, name, []))
            for action, items in ops.items():
                if isinstance(items, str):
                    items = [items]
                if action == 'append':
                    cur += [i for i in items if i not in cur]
                elif action == 'prepend':
                    cur = [i for i in items if i not in cur] + cur
                elif action == 'remove':
                    cur = [i for i in cur if i not in items]
            opts[name] = cur
        super().__init__(**opts)


def tag(*tags):
    def dec(obj):
        obj.tags = set(tags)
        return obj
    return dec


class CaptureQueriesContext:
    def __init__(self, connection=None):
        from django.db import connection as c
        self.connection = connection or c

    def __enter__(self):
        self.start = len(self.connection.queries_log)
        return self

    def __exit__(self, *a):
        self.end = len(self.connection.queries_log)

    @property
    def captured_queries(self):
        return self.connection.queries_log[self.start:getattr(self, 'end', len(self.connection.queries_log))]

    def __len__(self):
        return len(self.captured_queries)


def setup_test_environment(debug=None):
    pass


def teardown_test_environment():
    pass
