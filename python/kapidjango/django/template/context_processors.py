def request(request):
    return {'request': request}


def debug(request):
    from django.conf import settings
    return {'debug': True} if settings.DEBUG else {}


def csrf(request):
    from django.middleware.csrf import get_token
    return {'csrf_token': get_token(request)}


def static(request):
    from django.conf import settings
    return {'STATIC_URL': settings.STATIC_URL}


def media(request):
    from django.conf import settings
    return {'MEDIA_URL': settings.MEDIA_URL}
