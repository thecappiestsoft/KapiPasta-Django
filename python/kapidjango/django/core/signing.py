import base64
import hashlib
import hmac
import json


class BadSignature(Exception):
    pass


class SignatureExpired(BadSignature):
    pass


def _key():
    from django.conf import settings
    return (settings.SECRET_KEY or 'kapi').encode()


def _sig(value, salt=''):
    d = hmac.new(_key() + salt.encode(), value.encode(), hashlib.sha256).digest()
    return base64.urlsafe_b64encode(d).decode().rstrip('=')[:27]


def sign(value, salt=''):
    value = str(value)
    return '%s:%s' % (value, _sig(value, salt))


def unsign(signed, salt=''):
    if ':' not in signed:
        raise BadSignature('No ":" found in value')
    value, sig = signed.rsplit(':', 1)
    if not hmac.compare_digest(sig, _sig(value, salt)):
        raise BadSignature('Signature "%s" does not match' % sig)
    return value


def dumps(obj, salt='django.core.signing'):
    v = base64.urlsafe_b64encode(json.dumps(obj, separators=(',', ':')).encode()).decode().rstrip('=')
    return sign(v, salt)


def loads(s, salt='django.core.signing', max_age=None):
    v = unsign(s, salt)
    return json.loads(base64.urlsafe_b64decode(v + '=' * (-len(v) % 4)))


class Signer:
    def __init__(self, salt=''):
        self.salt = salt

    def sign(self, v):
        return sign(v, self.salt)

    def unsign(self, v):
        return unsign(v, self.salt)
