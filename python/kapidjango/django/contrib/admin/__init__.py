from .options import ModelAdmin, TabularInline, StackedInline, display, action  # noqa
from .sites import AdminSite, site, register, AlreadyRegistered, NotRegistered  # noqa
from .filters import SimpleListFilter  # noqa


def autodiscover():
    import importlib
    from django.apps import apps
    for c in apps.get_app_configs():
        try:
            importlib.import_module(c.name + '.admin')
        except ModuleNotFoundError as e:
            if e.name != c.name + '.admin':
                raise
