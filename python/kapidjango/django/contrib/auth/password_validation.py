import re

from django.core.exceptions import ValidationError

COMMON = {'password', '123456', '12345678', 'qwerty', 'haslo', 'haslo123', '123456789', 'admin', 'kapibara', 'abc123', 'password1', '111111', 'zaq12wsx'}


class MinimumLengthValidator:
    def __init__(self, min_length=8):
        self.min_length = min_length

    def validate(self, password, user=None):
        if len(password) < self.min_length:
            raise ValidationError('This password is too short. It must contain at least %(min_length)d characters.' % {'min_length': self.min_length}, code='password_too_short')


class CommonPasswordValidator:
    def validate(self, password, user=None):
        if password.lower().strip() in COMMON:
            raise ValidationError('This password is too common.', code='password_too_common')


class NumericPasswordValidator:
    def validate(self, password, user=None):
        if password.isdigit():
            raise ValidationError('This password is entirely numeric.', code='password_entirely_numeric')


class UserAttributeSimilarityValidator:
    def __init__(self, user_attributes=('username', 'first_name', 'last_name', 'email'), max_similarity=0.7):
        self.attrs = user_attributes

    def validate(self, password, user=None):
        if not user:
            return
        for a in self.attrs:
            v = getattr(user, a, None)
            if v and isinstance(v, str) and (v.lower() in password.lower() or password.lower() in v.lower()) and len(v) > 2:
                raise ValidationError('The password is too similar to the %s.' % a.replace('_', ' '), code='password_too_similar')


def get_default_password_validators():
    from django.conf import settings
    from importlib import import_module
    out = []
    for v in settings.AUTH_PASSWORD_VALIDATORS:
        mod, cls = v['NAME'].rsplit('.', 1)
        out.append(getattr(import_module(mod), cls)(**v.get('OPTIONS', {})))
    return out


def validate_password(password, user=None, password_validators=None):
    errors = []
    for v in password_validators if password_validators is not None else get_default_password_validators():
        try:
            v.validate(password, user)
        except ValidationError as e:
            errors.append(e)
    if errors:
        raise ValidationError(errors)


def password_changed(password, user=None, password_validators=None):
    pass
