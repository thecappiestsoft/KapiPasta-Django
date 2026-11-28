from django.apps import AppConfig


class AdminConfig(AppConfig):
    default_auto_field = 'django.db.models.AutoField'
    name = 'django.contrib.admin'
    verbose_name = 'Administration'

    def ready(self):
        from . import autodiscover
        autodiscover()


SimpleAdminConfig = AdminConfig


def admin_checks(app_configs=None, **kw):
    """Najważniejsze sprawdzenia ModelAdmin (admin.E108, E116, E126) – jak w Django."""
    from django.core.checks import Error
    from django.core.exceptions import FieldDoesNotExist
    from .sites import site
    out = []
    for model, ma in site._registry.items():
        cls = type(ma).__name__
        lbl = '%s.%s' % (model._meta.app_label, cls)
        for attr in ('list_display', 'list_filter', 'search_fields', 'ordering', 'readonly_fields'):
            v = getattr(ma, attr)
            if v is not None and not isinstance(v, (list, tuple)):
                code = {'list_display': 'E107', 'list_filter': 'E112', 'search_fields': 'E126', 'ordering': 'E031', 'readonly_fields': 'E034'}[attr]
                out.append(Error("The value of '%s' must be a list or tuple." % attr, obj=lbl, id='admin.' + code))
        for i, c in enumerate(ma.list_display if isinstance(ma.list_display, (list, tuple)) else []):
            if callable(c) or c == '__str__' or hasattr(ma, c) or hasattr(model, c):
                continue
            try:
                model._meta.get_field(c)
            except FieldDoesNotExist:
                out.append(Error("The value of 'list_display[%d]' refers to '%s', which is not a callable or attribute of '%s', or an attribute, method, or field on '%s'." % (i, c, cls, model._meta.label), obj=lbl, id='admin.E108'))
        for i, c in enumerate(ma.list_filter if isinstance(ma.list_filter, (list, tuple)) else []):
            if not isinstance(c, str):
                continue
            try:
                model._meta.get_field(c)
            except FieldDoesNotExist:
                out.append(Error("The value of 'list_filter[%d]' refers to '%s', which does not refer to a Field." % (i, c), obj=lbl, id='admin.E116'))
    return out


def _register_checks():
    from django.core import checks
    if not any(f is admin_checks for f, _ in checks.REGISTRY):
        checks.register(admin_checks)


_orig_ready = AdminConfig.ready


def _ready(self):
    _orig_ready(self)
    _register_checks()


AdminConfig.ready = _ready
