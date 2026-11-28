import importlib
import os

from django.core.exceptions import ImproperlyConfigured


class AppConfig:
    name = None
    label = None
    verbose_name = None
    default_auto_field = None
    default = True

    def __init__(self, app_name=None, app_module=None):
        if app_name:
            self.name = app_name
        if self.label is None:
            self.label = self.name.rpartition('.')[2]
        if not self.label.isidentifier():
            raise ImproperlyConfigured("The app label '%s' is not a valid Python identifier." % self.label)
        self.module = app_module
        self.verbose_name = self.verbose_name or self.label.title()
        self.path = os.path.dirname(app_module.__file__) if app_module and getattr(app_module, '__file__', None) else ''
        self.models_module = None
        self.models = {}

    def ready(self):
        pass

    def get_models(self):
        return list(self.models.values())

    def get_model(self, name):
        try:
            return self.models[name.lower()]
        except KeyError:
            from django.core.exceptions import LookupError_
            raise LookupError("App '%s' doesn't have a '%s' model." % (self.label, name))

    def __repr__(self):
        return '<%s: %s>' % (self.__class__.__name__, self.label)


class Apps:
    def __init__(self):
        self.reset()

    def reset(self):
        self.app_configs = {}
        self.all_models = {}
        self.ready = False
        self.loading = False

    def populate(self, installed):
        if self.ready or self.loading:
            return
        self.loading = True
        try:
            for entry in installed:
                cfg = self._make(entry)
                if cfg.label in self.app_configs:
                    raise ImproperlyConfigured('Application labels aren\'t unique, duplicates: %s' % cfg.label)
                self.app_configs[cfg.label] = cfg
                cfg.models = self.all_models.setdefault(cfg.label, {})
            for cfg in self.app_configs.values():
                mn = cfg.name + '.models'
                try:
                    cfg.models_module = importlib.import_module(mn)
                except ModuleNotFoundError as e:
                    if e.name != mn:
                        raise
            self.ready = True
            for cfg in self.app_configs.values():
                cfg.ready()
        finally:
            self.loading = False

    def _make(self, entry):
        try:
            mod = importlib.import_module(entry)
        except ModuleNotFoundError as e:
            if '.' in entry:
                mp, cls_name = entry.rsplit('.', 1)
                try:
                    m = importlib.import_module(mp)
                except ModuleNotFoundError:
                    raise e
                cls = getattr(m, cls_name, None)
                if cls is None:
                    raise e
                if not (isinstance(cls, type) and issubclass(cls, AppConfig)):
                    raise ImproperlyConfigured("'%s' isn't a subclass of AppConfig." % entry)
                if cls.name is None:
                    raise ImproperlyConfigured("'%s' must supply a name attribute." % entry)
                return cls(cls.name, importlib.import_module(cls.name))
            raise
        # moduł aplikacji – szukamy apps.py z domyślnym AppConfig
        try:
            am = importlib.import_module(entry + '.apps')
            cands = [v for v in vars(am).values() if isinstance(v, type) and issubclass(v, AppConfig) and v is not AppConfig and v.name == entry]
            if cands:
                return cands[0](entry, mod)
        except ModuleNotFoundError as e:
            if e.name != entry + '.apps':
                raise
        return AppConfig(entry, mod)

    def get_app_configs(self):
        return list(self.app_configs.values())

    def get_app_config(self, label):
        try:
            return self.app_configs[label]
        except KeyError:
            raise LookupError("No installed app with label '%s'." % label)

    def is_installed(self, name):
        return any(c.name == name for c in self.app_configs.values())

    def get_models(self):
        out = []
        for label, ms in self.all_models.items():
            if label in self.app_configs or not self.ready:
                out.extend(ms.values())
        return out

    def get_model(self, app_label, model_name=None):
        if model_name is None:
            app_label, model_name = app_label.split('.')
        try:
            return self.all_models[app_label][model_name.lower()]
        except KeyError:
            raise LookupError("App '%s' doesn't have a '%s' model." % (app_label, model_name))

    def register_model(self, label, model):
        self.all_models.setdefault(label, {})[model._meta.model_name] = model

    def get_containing_app_config(self, module):
        best = None
        for c in self.app_configs.values():
            if module == c.name or module.startswith(c.name + '.'):
                if best is None or len(c.name) > len(best.name):
                    best = c
        return best


apps = Apps()
