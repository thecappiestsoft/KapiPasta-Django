from django.core.exceptions import ImproperlyConfigured
from django.utils.deprecation import MiddlewareMixin


class _LazyUser:
    pass


class AuthenticationMiddleware(MiddlewareMixin):
    def process_request(self, request):
        if not hasattr(request, 'session'):
            raise ImproperlyConfigured(
                "The Django authentication middleware requires session middleware to be installed. Edit your MIDDLEWARE setting to insert "
                "'django.contrib.sessions.middleware.SessionMiddleware' before 'django.contrib.auth.middleware.AuthenticationMiddleware'.")
        from . import get_user
        request.user = get_user(request)


class LoginRequiredMiddleware(MiddlewareMixin):
    def process_view(self, request, view_func, view_args, view_kwargs):
        if request.user.is_authenticated or not getattr(view_func, 'login_required', True):
            return None
        from django.conf import settings
        from django.contrib.auth.views import redirect_to_login
        return redirect_to_login(request.get_full_path(), settings.LOGIN_URL)
