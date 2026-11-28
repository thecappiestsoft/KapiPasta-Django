"""Ochrona CSRF: ciasteczko csrftoken + ukryte pole csrfmiddlewaretoken w formularzu POST."""
import string

from django.utils.crypto import get_random_string, constant_time_compare
from django.utils.deprecation import MiddlewareMixin

CSRF_SECRET_LENGTH = 32
CSRF_TOKEN_LENGTH = 2 * CSRF_SECRET_LENGTH
CSRF_ALLOWED_CHARS = string.ascii_letters + string.digits
REASON_NO_REFERER = 'Referer checking failed - no Referer.'
REASON_NO_CSRF_COOKIE = 'CSRF cookie not set.'
REASON_CSRF_TOKEN_MISSING = 'CSRF token missing.'
REASON_BAD_ORIGIN = 'Origin checking failed - %s does not match any trusted origins.'


def _mask(secret):
    mask = get_random_string(CSRF_SECRET_LENGTH, CSRF_ALLOWED_CHARS)
    c = CSRF_ALLOWED_CHARS
    pairs = zip((c.index(x) for x in secret), (c.index(x) for x in mask))
    return mask + ''.join(c[(x + y) % len(c)] for x, y in pairs)


def _unmask(token):
    mask, tok = token[:CSRF_SECRET_LENGTH], token[CSRF_SECRET_LENGTH:]
    c = CSRF_ALLOWED_CHARS
    pairs = zip((c.index(x) for x in tok), (c.index(x) for x in mask))
    return ''.join(c[x - y] for x, y in pairs)


def _new_secret():
    return get_random_string(CSRF_SECRET_LENGTH, CSRF_ALLOWED_CHARS)


def get_token(request):
    if 'CSRF_COOKIE' in request.META:
        secret = request.META['CSRF_COOKIE']
        request.META['CSRF_COOKIE_NEEDS_UPDATE'] = True
    else:
        secret = _new_secret()
        request.META['CSRF_COOKIE'] = secret
        request.META['CSRF_COOKIE_NEEDS_UPDATE'] = True
    return _mask(secret)


def rotate_token(request):
    request.META.update({'CSRF_COOKIE': _new_secret(), 'CSRF_COOKIE_NEEDS_UPDATE': True})


class InvalidTokenFormat(Exception):
    def __init__(self, reason):
        self.reason = reason


def _check_format(token):
    if len(token) not in (CSRF_TOKEN_LENGTH, CSRF_SECRET_LENGTH):
        raise InvalidTokenFormat('has incorrect length')
    if any(ch not in CSRF_ALLOWED_CHARS for ch in token):
        raise InvalidTokenFormat('has invalid characters')


def _secret_of(token):
    return _unmask(token) if len(token) == CSRF_TOKEN_LENGTH else token


class CsrfViewMiddleware(MiddlewareMixin):
    def process_request(self, request):
        from django.conf import settings
        c = request.COOKIES.get(settings.CSRF_COOKIE_NAME)
        if c:
            try:
                _check_format(c)
                request.META['CSRF_COOKIE'] = _secret_of(c)
            except InvalidTokenFormat:
                pass

    def _reject(self, request, reason):
        from django.views.csrf import csrf_failure
        return csrf_failure(request, reason=reason)

    def process_view(self, request, callback, args, kwargs):
        if getattr(request, 'csrf_processing_done', False):
            return None
        if getattr(callback, 'csrf_exempt', False):
            return None
        if request.method in ('GET', 'HEAD', 'OPTIONS', 'TRACE'):
            return None
        if getattr(request, '_dont_enforce_csrf_checks', False):
            return None
        from django.conf import settings
        origin = request.META.get('HTTP_ORIGIN')
        if origin is not None:
            good = '%s://%s' % (request.scheme, request.META.get('HTTP_HOST', 'testserver'))
            if origin != good and origin not in settings.CSRF_TRUSTED_ORIGINS:
                return self._reject(request, REASON_BAD_ORIGIN % origin)
        secret = request.META.get('CSRF_COOKIE')
        if not secret:
            return self._reject(request, REASON_NO_CSRF_COOKIE)
        tok = ''
        if request.method == 'POST':
            tok = request.POST.get('csrfmiddlewaretoken', '')
        if not tok:
            tok = request.META.get('HTTP_X_CSRFTOKEN', '')
        if not tok:
            return self._reject(request, REASON_CSRF_TOKEN_MISSING)
        try:
            _check_format(tok)
        except InvalidTokenFormat as e:
            return self._reject(request, 'CSRF token from %s %s.' % ('POST' if request.POST.get('csrfmiddlewaretoken') else "the 'X-Csrftoken' HTTP header", e.reason))
        if not constant_time_compare(_secret_of(tok), secret):
            return self._reject(request, 'CSRF token from %s incorrect.' % ('POST' if request.POST.get('csrfmiddlewaretoken') else "the 'X-Csrftoken' HTTP header"))
        request.csrf_processing_done = True
        return None

    def process_response(self, request, response):
        from django.conf import settings
        if request.META.get('CSRF_COOKIE_NEEDS_UPDATE'):
            response.set_cookie(settings.CSRF_COOKIE_NAME, request.META['CSRF_COOKIE'], max_age=31449600, path='/',
                                secure=settings.CSRF_COOKIE_SECURE or None, httponly=settings.CSRF_COOKIE_HTTPONLY or None, samesite='Lax')
            request.META['CSRF_COOKIE_NEEDS_UPDATE'] = False
        return response
