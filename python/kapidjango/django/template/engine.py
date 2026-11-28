import importlib
import os

from .base import Template, TemplateDoesNotExist, Context


def _conf():
    from django.conf import settings
    t = settings.TEMPLATES or []
    for c in t:
        if c.get('BACKEND', '').endswith('DjangoTemplates'):
            return c
    return None


class Engine:
    _default = None

    def __init__(self, dirs=None, app_dirs=False, context_processors=None, libraries=None, builtins=None, debug=False):
        self.dirs = list(dirs or [])
        self.app_dirs = app_dirs
        self.context_processors = list(context_processors or [])
        self.libraries = libraries or {}
        self.debug = debug
        self.cache = {}

    @classmethod
    def get_default(cls):
        c = _conf()
        if c is None:
            return cls()
        opts = c.get('OPTIONS', {})
        return cls([str(d) for d in c.get('DIRS', [])], c.get('APP_DIRS', False), opts.get('context_processors', []), opts.get('libraries', {}))

    def template_dirs(self):
        dirs = list(self.dirs)
        if self.app_dirs:
            from django.apps import apps
            for cfg in apps.get_app_configs():
                d = os.path.join(cfg.path, 'templates')
                if os.path.isdir(d):
                    dirs.append(d)
        return dirs

    def find_template(self, name):
        tried = []
        for d in self.template_dirs():
            p = os.path.normpath(os.path.join(d, name))
            tried.append(p)
            if os.path.isfile(p):
                with open(p, encoding='utf-8') as f:
                    return f.read(), p
        raise TemplateDoesNotExist(name, tried=tried)

    def get_template(self, name):
        src, origin = self.find_template(name)
        return Template(src, origin=origin, name=name, engine=self)

    def from_string(self, s):
        return Template(s, engine=self)


def find_library(name):
    """Szuka modułu <aplikacja>.templatetags.<name> w zainstalowanych aplikacjach."""
    from django.apps import apps
    for cfg in apps.get_app_configs():
        mn = cfg.name + '.templatetags.' + name
        try:
            m = importlib.import_module(mn)
        except ModuleNotFoundError as e:
            if e.name and (e.name == mn or mn.startswith(e.name + '.')):
                continue
            raise
        if hasattr(m, 'register'):
            return m.register
    c = _conf()
    if c:
        libs = c.get('OPTIONS', {}).get('libraries', {})
        if name in libs:
            return importlib.import_module(libs[name]).register
    return None
