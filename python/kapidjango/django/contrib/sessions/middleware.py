import time
from importlib import import_module

from django.utils.deprecation import MiddlewareMixin


class SessionMiddleware(MiddlewareMixin):
    def __init__(self, get_response=None):
        super().__init__(get_response)
        from .backends.base import SessionStore
        self.SessionStore = SessionStore

    def process_request(self, request):
        from django.conf import settings
        key = request.COOKIES.get(settings.SESSION_COOKIE_NAME)
        request.session = self.SessionStore(key)

    def process_response(self, request, response):
        from django.conf import settings
        try:
            accessed = request.session.accessed
            modified = request.session.modified
            empty = request.session.is_empty()
        except AttributeError:
            return response
        name = settings.SESSION_COOKIE_NAME
        if name in request.COOKIES and empty:
            response.delete_cookie(name, path='/', samesite='Lax')
        else:
            if accessed:
                v = response.headers.get('Vary')
                response.headers['Vary'] = (v + ', Cookie') if v and 'Cookie' not in v else (v or 'Cookie')
            if (modified or settings.SESSION_SAVE_EVERY_REQUEST) and not empty:
                if request.session.get_expire_at_browser_close():
                    max_age = None
                else:
                    max_age = request.session.get_expiry_age()
                if response.status_code < 500:
                    request.session.save()
                    response.set_cookie(name, request.session.session_key, max_age=max_age, path='/',
                                        secure=settings.SESSION_COOKIE_SECURE or None,
                                        httponly=settings.SESSION_COOKIE_HTTPONLY or None, samesite='Lax')
        return response
