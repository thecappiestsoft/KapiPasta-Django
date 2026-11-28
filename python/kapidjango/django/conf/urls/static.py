import re
from urllib.parse import urlsplit

from django.core.exceptions import ImproperlyConfigured
from django.urls import re_path
from django.views.static import serve


def static(prefix, view=serve, **kwargs):
    from django.conf import settings
    if not prefix:
        raise ImproperlyConfigured('Empty static prefix not permitted')
    if not settings.DEBUG or urlsplit(prefix).netloc:
        return []
    return [re_path(r'^%s(?P<path>.*)$' % re.escape(prefix.lstrip('/')), view, kwargs=kwargs)]
