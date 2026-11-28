import importlib
import os
from . import global_settings


class ImproperlyConfigured(Exception):
    pass


class LazySettings:
    """Ustawienia projektu: wczytywane z modułu DJANGO_SETTINGS_MODULE przy pierwszym użyciu."""

    def __init__(self):
        object.__setattr__(self, '_w', None)

    def _setup(self, module=None):
        w = {k: getattr(global_settings, k) for k in dir(global_settings) if k.isupper()}
        name = module or os.environ.get('DJANGO_SETTINGS_MODULE')
        if name:
            mod = importlib.import_module(name)
            for k in dir(mod):
                if k.isupper():
                    w[k] = getattr(mod, k)
            w['SETTINGS_MODULE'] = name
        object.__setattr__(self, '_w', w)

    def configure(self, **kw):
        w = {k: getattr(global_settings, k) for k in dir(global_settings) if k.isupper()}
        w.update(kw)
        object.__setattr__(self, '_w', w)

    def _reset(self):
        object.__setattr__(self, '_w', None)

    @property
    def configured(self):
        return self._w is not None

    def __getattr__(self, name):
        if self._w is None:
            self._setup()
        if name in self._w:
            return self._w[name]
        raise AttributeError("'Settings' object has no attribute '%s'" % name)

    def __setattr__(self, name, value):
        if self._w is None:
            self._setup()
        self._w[name] = value

    def __delattr__(self, name):
        self._w.pop(name, None)


settings = LazySettings()
