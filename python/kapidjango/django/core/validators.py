import re

from django.core.exceptions import ValidationError
from django.utils.translation import gettext, ngettext

EMPTY_VALUES = (None, '', [], (), {})


class BaseValidator:
    message = 'Ensure this value is %(limit_value)s (it is %(show_value)s).'
    code = 'limit_value'

    def __init__(self, limit_value, message=None):
        self.limit_value = limit_value
        if message:
            self.message = message

    def clean(self, x):
        return x

    def compare(self, a, b):
        return a is not b

    def _msg(self, cleaned):
        return gettext(self.message)

    def __call__(self, value):
        cleaned = self.clean(value)
        lim = self.limit_value() if callable(self.limit_value) else self.limit_value
        if self.compare(cleaned, lim):
            params = {'limit_value': lim, 'show_value': cleaned, 'value': value}
            raise ValidationError(self._msg(cleaned), code=self.code, params=params)

    def __eq__(self, o):
        return type(self) is type(o) and self.limit_value == o.limit_value


class MaxValueValidator(BaseValidator):
    message = 'Ensure this value is less than or equal to %(limit_value)s.'
    code = 'max_value'

    def compare(self, a, b):
        return a > b


class MinValueValidator(BaseValidator):
    message = 'Ensure this value is greater than or equal to %(limit_value)s.'
    code = 'min_value'

    def compare(self, a, b):
        return a < b


class MinLengthValidator(BaseValidator):
    code = 'min_length'

    def compare(self, a, b):
        return a < b

    def clean(self, x):
        return len(x)

    def _msg(self, cleaned):
        if self.message is not BaseValidator.message and self.message != MinLengthValidator.message:
            return self.message
        return ngettext('Ensure this value has at least %(limit_value)d character (it has %(show_value)d).',
                        'Ensure this value has at least %(limit_value)d characters (it has %(show_value)d).', self.limit_value)


class MaxLengthValidator(BaseValidator):
    code = 'max_length'

    def compare(self, a, b):
        return a > b

    def clean(self, x):
        return len(x)

    def _msg(self, cleaned):
        if self.message is not BaseValidator.message and self.message != MaxLengthValidator.message:
            return self.message
        return ngettext('Ensure this value has at most %(limit_value)d character (it has %(show_value)d).',
                        'Ensure this value has at most %(limit_value)d characters (it has %(show_value)d).', self.limit_value)


class RegexValidator:
    regex = ''
    message = 'Enter a valid value.'
    code = 'invalid'
    inverse_match = False
    flags = 0

    def __init__(self, regex=None, message=None, code=None, inverse_match=None, flags=None):
        if regex is not None:
            self.regex = regex
        if message is not None:
            self.message = message
        if code is not None:
            self.code = code
        if inverse_match is not None:
            self.inverse_match = inverse_match
        if flags is not None:
            self.flags = flags
        if isinstance(self.regex, str):
            self.regex = re.compile(self.regex, self.flags)

    def __call__(self, value):
        found = bool(self.regex.search(str(value)))
        if found == self.inverse_match:
            raise ValidationError(gettext(self.message), code=self.code, params={'value': value})


class EmailValidator:
    message = 'Enter a valid email address.'
    code = 'invalid'
    _re = re.compile(r"^[-!#$%&'*+/=?^_`{}|~0-9A-Za-z]+(\.[-!#$%&'*+/=?^_`{}|~0-9A-Za-z]+)*@([A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$")

    def __init__(self, message=None, code=None, allowlist=None):
        if message:
            self.message = message
        if code:
            self.code = code

    def __call__(self, value):
        if not value or '@' not in str(value) or not self._re.match(str(value)) and not re.match(r'^[^@\s]+@localhost$', str(value)):
            raise ValidationError(gettext(self.message), code=self.code, params={'value': value})


validate_email = EmailValidator()


class URLValidator(RegexValidator):
    regex = re.compile(r'^(?:http|ftp)s?://(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}\.?(?::\d+)?(?:[/?#][^\s]*)?$|^(?:http|ftp)s?://(?:localhost|\d{1,3}(?:\.\d{1,3}){3})(?::\d+)?(?:[/?#][^\s]*)?$', re.I)
    message = 'Enter a valid URL.'

    def __init__(self, schemes=None, **kw):
        super().__init__(**kw)


validate_slug = RegexValidator(r'^[-a-zA-Z0-9_]+\Z', 'Enter a valid “slug” consisting of letters, numbers, underscores or hyphens.')
validate_integer = RegexValidator(r'^-?\d+\Z', 'Enter a valid integer.')


class FileExtensionValidator:
    message = 'File extension “%(extension)s” is not allowed. Allowed extensions are: %(allowed_extensions)s.'
    code = 'invalid_extension'

    def __init__(self, allowed_extensions=None, message=None, code=None):
        self.allowed = [e.lower() for e in allowed_extensions] if allowed_extensions else None
        if message:
            self.message = message

    def __call__(self, value):
        name = getattr(value, 'name', str(value))
        ext = name.rsplit('.', 1)[-1].lower() if '.' in name else ''
        if self.allowed is not None and ext not in self.allowed:
            raise ValidationError(self.message, code=self.code, params={'extension': ext, 'allowed_extensions': ', '.join(self.allowed), 'value': value})


class ProhibitNullCharactersValidator:
    def __call__(self, value):
        if '\x00' in str(value):
            raise ValidationError('Null characters are not allowed.')


class DecimalValidator:
    def __init__(self, max_digits, decimal_places):
        self.max_digits, self.decimal_places = max_digits, decimal_places

    def __call__(self, value):
        t = value.as_tuple()
        if t.exponent in ('n', 'N', 'F'):
            raise ValidationError('Enter a number.', code='invalid')
        if t.exponent >= 0:
            digits = len(t.digits) + t.exponent
            decimals = 0
        else:
            digits = max(len(t.digits), -t.exponent)
            decimals = -t.exponent
        whole = digits - decimals
        if self.max_digits is not None and digits > self.max_digits:
            raise ValidationError('Ensure that there are no more than %(max)s digits in total.' % {'max': self.max_digits}, code='max_digits')
        if self.decimal_places is not None and decimals > self.decimal_places:
            raise ValidationError('Ensure that there are no more than %(max)s decimal places.' % {'max': self.decimal_places}, code='max_decimal_places')
        if self.max_digits is not None and self.decimal_places is not None and whole > self.max_digits - self.decimal_places:
            raise ValidationError('Ensure that there are no more than %(max)s digits before the decimal point.' % {'max': self.max_digits - self.decimal_places}, code='max_whole_digits')
