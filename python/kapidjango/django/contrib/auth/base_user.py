import unicodedata

from django.db import models
from django.contrib.auth.hashers import make_password, check_password, is_password_usable


class BaseUserManager(models.Manager):
    @classmethod
    def normalize_email(cls, email):
        email = email or ''
        try:
            name, domain = email.strip().rsplit('@', 1)
        except ValueError:
            return email
        return name + '@' + domain.lower()

    def make_random_password(self, length=10):
        from django.utils.crypto import get_random_string
        return get_random_string(length)

    def get_by_natural_key(self, username):
        return self.get(**{self.model.USERNAME_FIELD: username})


class AbstractBaseUser(models.Model):
    password = models.CharField('password', max_length=128)
    last_login = models.DateTimeField('last login', blank=True, null=True)
    is_active = True
    REQUIRED_FIELDS = []
    _password = None

    class Meta:
        abstract = True

    def __str__(self):
        return self.get_username()

    def save(self, *a, **k):
        super().save(*a, **k)
        self._password = None

    def get_username(self):
        return getattr(self, self.USERNAME_FIELD)

    def natural_key(self):
        return (self.get_username(),)

    @property
    def is_anonymous(self):
        return False

    @property
    def is_authenticated(self):
        return True

    def set_password(self, raw):
        self.password = make_password(raw)
        self._password = raw

    def check_password(self, raw):
        return check_password(raw, self.password)

    def set_unusable_password(self):
        self.password = make_password(None)

    def has_usable_password(self):
        return is_password_usable(self.password)

    def get_session_auth_hash(self):
        import hashlib
        return hashlib.sha256(('django.contrib.auth' + (self.password or '')).encode()).hexdigest()

    @classmethod
    def get_email_field_name(cls):
        return getattr(cls, 'EMAIL_FIELD', 'email')

    @classmethod
    def normalize_username(cls, username):
        return unicodedata.normalize('NFKC', username) if isinstance(username, str) else username

    def clean(self):
        setattr(self, self.USERNAME_FIELD, self.normalize_username(self.get_username()))
