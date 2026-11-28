from urllib.parse import quote, urljoin


def static(path):
    from django.conf import settings
    from django.core.exceptions import ImproperlyConfigured
    if settings.STATIC_URL is None:
        raise ImproperlyConfigured("You're using the staticfiles app without having set the required STATIC_URL setting.")
    base = settings.STATIC_URL
    if not base.startswith(('/', 'http')):
        base = '/' + base
    return urljoin(base, quote(str(path)))
