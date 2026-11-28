import base64
import hashlib
import secrets

from django.utils.crypto import constant_time_compare, get_random_string

UNUSABLE_PASSWORD_PREFIX = '!'
# Prawdziwe Django 5.1 używa 870000 iteracji. W przeglądarce byłoby to za wolne,
# więc KapiDjango liczy mniej (format zapisu jest taki sam: algorytm$iteracje$sól$skrót).
ITERATIONS = 1000


def make_password(password, salt=None, hasher='default'):
    if password is None:
        return UNUSABLE_PASSWORD_PREFIX + get_random_string(40)
    if not isinstance(password, (bytes, str)):
        raise TypeError('Password must be a string or bytes, got %s.' % type(password).__qualname__)
    salt = salt or get_random_string(22)
    h = hashlib.pbkdf2_hmac('sha256', str(password).encode(), salt.encode(), ITERATIONS)
    return 'pbkdf2_sha256$%d$%s$%s' % (ITERATIONS, salt, base64.b64encode(h).decode().strip())


def check_password(password, encoded, setter=None, preferred='default'):
    if password is None or not is_password_usable(encoded):
        return False
    try:
        algo, it, salt, hsh = encoded.split('$', 3)
    except ValueError:
        if encoded.startswith('md5$'):
            return False
        return False
    if algo != 'pbkdf2_sha256':
        if algo == 'md5':
            return constant_time_compare(hashlib.md5((salt + password).encode()).hexdigest(), hsh)
        return False
    h = hashlib.pbkdf2_hmac('sha256', str(password).encode(), salt.encode(), int(it))
    return constant_time_compare(base64.b64encode(h).decode().strip(), hsh)


def is_password_usable(encoded):
    return encoded is None or not encoded.startswith(UNUSABLE_PASSWORD_PREFIX)


def identify_hasher(encoded):
    return type('PBKDF2PasswordHasher', (), {'algorithm': encoded.split('$')[0]})()


class PBKDF2PasswordHasher:
    algorithm = 'pbkdf2_sha256'
    iterations = ITERATIONS


class MD5PasswordHasher:
    algorithm = 'md5'
