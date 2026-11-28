from importlib import import_module

from django.core.exceptions import PermissionDenied, ImproperlyConfigured
from django.middleware.csrf import rotate_token
from .signals import user_logged_in, user_logged_out, user_login_failed

SESSION_KEY = '_auth_user_id'
BACKEND_SESSION_KEY = '_auth_user_backend'
HASH_SESSION_KEY = '_auth_user_hash'
REDIRECT_FIELD_NAME = 'next'


def load_backend(path):
    mod, cls = path.rsplit('.', 1)
    return getattr(import_module(mod), cls)()


def _backends(return_tuples=False):
    from django.conf import settings
    out = []
    for p in settings.AUTHENTICATION_BACKENDS:
        b = load_backend(p)
        out.append((b, p) if return_tuples else b)
    if not out:
        raise ImproperlyConfigured('No authentication backends have been defined. Does AUTHENTICATION_BACKENDS contain anything?')
    return out


def get_backends():
    return _backends()


def authenticate(request=None, **credentials):
    for backend, path in _backends(return_tuples=True):
        try:
            user = backend.authenticate(request, **credentials)
        except PermissionDenied:
            break
        except TypeError:
            continue
        if user is None:
            continue
        user.backend = path
        return user
    user_login_failed.send(sender=__name__, credentials={k: ('********************' if 'pass' in k.lower() else v) for k, v in credentials.items()}, request=request)
    return None


def login(request, user, backend=None):
    session_auth_hash = ''
    if user is None:
        user = request.user
    if hasattr(user, 'get_session_auth_hash'):
        session_auth_hash = user.get_session_auth_hash()
    if SESSION_KEY in request.session:
        if str(request.session[SESSION_KEY]) != str(user.pk):
            request.session.flush()
    else:
        request.session.cycle_key()
    backend = backend or getattr(user, 'backend', None)
    if backend is None:
        bs = _backends(return_tuples=True)
        if len(bs) == 1:
            backend = bs[0][1]
        else:
            raise ValueError('You have multiple authentication backends configured and therefore must provide the `backend` argument or set the `backend` attribute on the user.')
    elif not isinstance(backend, str):
        raise TypeError('backend must be a dotted import path string (got %r).' % backend)
    request.session[SESSION_KEY] = str(user.pk)
    request.session[BACKEND_SESSION_KEY] = backend
    request.session[HASH_SESSION_KEY] = session_auth_hash
    if hasattr(request, 'user'):
        request.user = user
    rotate_token(request)
    user_logged_in.send(sender=user.__class__, request=request, user=user)


def logout(request):
    user = getattr(request, 'user', None)
    if not getattr(user, 'is_authenticated', True):
        user = None
    user_logged_out.send(sender=user.__class__, request=request, user=user)
    request.session.flush()
    if hasattr(request, 'user'):
        from .models import AnonymousUser
        request.user = AnonymousUser()


def get_user_model():
    from django.conf import settings
    from django.apps import apps
    try:
        return apps.get_model(settings.AUTH_USER_MODEL)
    except ValueError:
        raise ImproperlyConfigured("AUTH_USER_MODEL must be of the form 'app_label.model_name'")
    except LookupError:
        raise ImproperlyConfigured("AUTH_USER_MODEL refers to model '%s' that has not been installed" % settings.AUTH_USER_MODEL)


def get_user(request):
    from .models import AnonymousUser
    user = None
    try:
        uid = request.session[SESSION_KEY]
        path = request.session[BACKEND_SESSION_KEY]
    except KeyError:
        pass
    else:
        from django.conf import settings
        if path in settings.AUTHENTICATION_BACKENDS:
            backend = load_backend(path)
            user = backend.get_user(uid)
            if hasattr(user, 'get_session_auth_hash'):
                h = request.session.get(HASH_SESSION_KEY)
                if not h or h != user.get_session_auth_hash():
                    request.session.flush()
                    user = None
    return user or AnonymousUser()


def update_session_auth_hash(request, user):
    request.session.cycle_key()
    if hasattr(user, 'get_session_auth_hash') and request.user == user:
        request.session[HASH_SESSION_KEY] = user.get_session_auth_hash()
