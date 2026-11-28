import os


def _dirs():
    from django.conf import settings
    from django.apps import apps
    out = [str(d) if not isinstance(d, (list, tuple)) else str(d[1]) for d in settings.STATICFILES_DIRS]
    for c in apps.get_app_configs():
        d = os.path.join(c.path, 'static')
        if c.path and os.path.isdir(d):
            out.append(d)
    return out


def find(path, all=False):
    hits = []
    for d in _dirs():
        p = os.path.join(d, path)
        if os.path.isfile(p):
            if not all:
                return p
            hits.append(p)
    return hits if all else None


def list_all():
    for d in _dirs():
        for root, _, files in os.walk(d):
            for f in files:
                full = os.path.join(root, f)
                yield os.path.relpath(full, d).replace('\\', '/'), full
