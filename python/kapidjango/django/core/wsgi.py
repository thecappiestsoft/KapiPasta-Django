def get_wsgi_application():
    import django
    django.setup()
    from django.core.handlers.base import BaseHandler
    return BaseHandler()
