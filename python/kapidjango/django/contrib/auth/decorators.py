import functools
from urllib.parse import urlsplit

from django.core.exceptions import PermissionDenied
from . import REDIRECT_FIELD_NAME


def user_passes_test(test_func, login_url=None, redirect_field_name=REDIRECT_FIELD_NAME):
    def decorator(view_func):
        @functools.wraps(view_func)
        def _wrapped(request, *args, **kwargs):
            if test_func(request.user):
                return view_func(request, *args, **kwargs)
            from django.conf import settings
            from django.shortcuts import resolve_url
            from .views import redirect_to_login
            path = request.build_absolute_uri()
            resolved = resolve_url(login_url or settings.LOGIN_URL)
            ls, ln = urlsplit(resolved)[:2]
            cs, cn = urlsplit(path)[:2]
            if (not ls or ls == cs) and (not ln or ln == cn):
                path = request.get_full_path()
            return redirect_to_login(path, resolved, redirect_field_name)
        return _wrapped
    return decorator


def login_required(function=None, redirect_field_name=REDIRECT_FIELD_NAME, login_url=None):
    actual = user_passes_test(lambda u: u.is_authenticated, login_url=login_url, redirect_field_name=redirect_field_name)
    if function:
        return actual(function)
    return actual


def login_not_required(view):
    view.login_required = False
    return view


def permission_required(perm, login_url=None, raise_exception=False):
    def check_perms(user):
        perms = (perm,) if isinstance(perm, str) else perm
        if user.has_perms(perms):
            return True
        if raise_exception:
            raise PermissionDenied
        return False
    return user_passes_test(check_perms, login_url=login_url)
