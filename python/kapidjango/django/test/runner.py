import importlib
import os
import sys
import time
import unittest


class _Result(unittest.TextTestResult):
    pass


class DiscoverRunner:
    def __init__(self, verbosity=1, failfast=False, patterns=None, **kw):
        self.verbosity, self.failfast, self.patterns = verbosity, failfast, patterns

    def build_suite(self, labels):
        from django.apps import apps
        loader = unittest.TestLoader()
        if self.patterns:
            loader.testNamePatterns = ['*%s*' % p if '*' not in p else p for p in self.patterns]
        suite = unittest.TestSuite()
        mods = []
        if labels:
            for l in labels:
                parts = l.split('.')
                for i in range(len(parts), 0, -1):
                    mn = '.'.join(parts[:i])
                    try:
                        m = importlib.import_module(mn)
                    except ImportError:
                        continue
                    rest = parts[i:]
                    if not rest:
                        if hasattr(m, '__path__'):
                            for sub in ('tests',):
                                try:
                                    mods.append(importlib.import_module(mn + '.' + sub))
                                except ModuleNotFoundError:
                                    pass
                        else:
                            mods.append(m)
                    else:
                        obj = m
                        for r in rest:
                            obj = getattr(obj, r)
                        suite.addTests(loader.loadTestsFromName('.'.join(rest), m))
                    break
        else:
            for cfg in apps.get_app_configs():
                if cfg.name.startswith('django.'):
                    continue
                for sub in ('tests',):
                    mn = cfg.name + '.' + sub
                    sys.modules.pop(mn, None)
                    try:
                        m = importlib.import_module(mn)
                    except ModuleNotFoundError as e:
                        if e.name == mn:
                            continue
                        raise
                    if hasattr(m, '__path__'):
                        d = os.path.dirname(m.__file__)
                        for f in sorted(os.listdir(d)):
                            if f.startswith('test') and f.endswith('.py'):
                                mods.append(importlib.import_module(mn + '.' + f[:-3]))
                    else:
                        mods.append(m)
        for m in mods:
            suite.addTests(loader.loadTestsFromModule(m))
        return suite

    def run_tests(self, labels, **kw):
        from django.conf import settings
        suite = self.build_suite(labels)
        n = suite.countTestCases()
        print('Found %d test(s).' % n)
        print("Creating test database for alias 'default'...")
        old_debug = settings.DEBUG
        settings.DEBUG = False
        settings._TESTING = True
        from django.db import connection
        old_raw, old_log = connection.raw, connection.queries_log
        connection.raw = None
        connection.connect()
        from django.db.migrations import engine
        engine.sync_all()
        from django.core.management.base import BaseCommand
        try:
            BaseCommand().check(display_num_errors=True)
        except Exception as e:
            print('%s: %s' % (type(e).__name__, e))
        stream = sys.stdout
        runner = unittest.TextTestRunner(stream=stream, verbosity=max(self.verbosity, 1), failfast=self.failfast)
        t0 = time.time()
        res = runner.run(suite)
        connection.raw.close()
        connection.raw, connection.queries_log = old_raw, old_log
        settings.DEBUG = old_debug
        settings._TESTING = False
        print("Destroying test database for alias 'default'...")
        self.result = res
        return len(res.failures) + len(res.errors)
