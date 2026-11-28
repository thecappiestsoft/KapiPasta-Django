from django.utils.deprecation import MiddlewareMixin


class MessageMiddleware(MiddlewareMixin):
    def process_request(self, request):
        from .storage.base import SessionStorage
        if not hasattr(request, 'session'):
            from django.core.exceptions import ImproperlyConfigured
            raise ImproperlyConfigured('The session-based temporary message storage requires session middleware to be installed, and come before the message middleware in the MIDDLEWARE list.')
        request._messages = SessionStorage(request)

    def process_response(self, request, response):
        if hasattr(request, '_messages'):
            request._messages.update(response)
        return response
