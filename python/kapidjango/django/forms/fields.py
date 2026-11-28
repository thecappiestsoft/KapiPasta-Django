import copy
import datetime
import decimal
import re

from django.core import validators as V
from django.core.exceptions import ValidationError
from django.utils.translation import gettext, ngettext
from .widgets import (TextInput, NumberInput, EmailInput, URLInput, PasswordInput, HiddenInput, CheckboxInput,
                      Select, SelectMultiple, Textarea, DateInput, DateTimeInput, TimeInput, ClearableFileInput,
                      NullBooleanSelect, FILE_INPUT_CONTRADICTION, FileInput)

EMPTY_VALUES = V.EMPTY_VALUES


class Field:
    widget = TextInput
    hidden_widget = HiddenInput
    default_validators = []
    default_error_messages = {'required': 'This field is required.'}
    empty_values = list(EMPTY_VALUES)
    creation_counter = 0

    def __init__(self, *, required=True, widget=None, label=None, initial=None, help_text='', error_messages=None,
                 show_hidden_initial=False, validators=(), localize=False, disabled=False, label_suffix=None, template_name=None):
        self.required, self.label, self.initial = required, label, initial
        self.show_hidden_initial = show_hidden_initial
        self.help_text = help_text
        self.disabled = disabled
        self.label_suffix = label_suffix
        self.localize = localize
        widget = widget or self.widget
        if isinstance(widget, type):
            widget = widget()
        else:
            widget = copy.deepcopy(widget)
        widget.is_required = self.required
        extra = self.widget_attrs(widget)
        if extra:
            widget.attrs.update(extra)
        self.widget = widget
        self.creation_counter = Field.creation_counter
        Field.creation_counter += 1
        msgs = {}
        for c in reversed(type(self).__mro__):
            msgs.update(getattr(c, 'default_error_messages', {}))
        msgs.update(error_messages or {})
        self.error_messages = msgs
        self.validators = [*self.default_validators, *validators]

    def prepare_value(self, value):
        return value

    def to_python(self, value):
        return value

    def validate(self, value):
        if value in self.empty_values and self.required:
            raise ValidationError(gettext(self.error_messages['required']), code='required')

    def run_validators(self, value):
        if value in self.empty_values:
            return
        errors = []
        for v in self.validators:
            try:
                v(value)
            except ValidationError as e:
                if hasattr(e, 'code') and e.code in self.error_messages:
                    e.message = self.error_messages[e.code]
                errors.extend(e.error_list)
        if errors:
            raise ValidationError(errors)

    def clean(self, value):
        value = self.to_python(value)
        self.validate(value)
        self.run_validators(value)
        return value

    def bound_data(self, data, initial):
        if self.disabled:
            return initial
        return data

    def widget_attrs(self, widget):
        return {}

    def has_changed(self, initial, data):
        if self.disabled:
            return False
        try:
            data = self.to_python(data)
            if hasattr(self, '_coerce'):
                return self._coerce(data) != self._coerce(initial)
        except ValidationError:
            return True
        i = initial if initial is not None else ''
        d = data if data is not None else ''
        return i != d

    def get_bound_field(self, form, name):
        from .forms import BoundField
        return BoundField(form, self, name)

    def __deepcopy__(self, memo):
        r = copy.copy(self)
        memo[id(self)] = r
        r.widget = copy.deepcopy(self.widget, memo)
        r.error_messages = dict(self.error_messages)
        r.validators = self.validators[:]
        return r


class CharField(Field):
    def __init__(self, *, max_length=None, min_length=None, strip=True, empty_value='', **kw):
        self.max_length, self.min_length, self.strip, self.empty_value = max_length, min_length, strip, empty_value
        super().__init__(**kw)
        if min_length is not None:
            self.validators.append(V.MinLengthValidator(int(min_length)))
        if max_length is not None:
            self.validators.append(V.MaxLengthValidator(int(max_length)))
        self.validators.append(V.ProhibitNullCharactersValidator())

    def to_python(self, value):
        if value not in self.empty_values:
            value = str(value)
            if self.strip:
                value = value.strip()
        if value in self.empty_values:
            return self.empty_value
        return value

    def widget_attrs(self, widget):
        a = {}
        if self.max_length is not None and not widget.is_hidden:
            a['maxlength'] = str(self.max_length)
        if self.min_length is not None and not widget.is_hidden:
            a['minlength'] = str(self.min_length)
        return a


class IntegerField(Field):
    widget = NumberInput
    default_error_messages = {'invalid': 'Enter a whole number.'}
    re_decimal = re.compile(r'\.0*\s*$')

    def __init__(self, *, max_value=None, min_value=None, step_size=None, **kw):
        self.max_value, self.min_value, self.step_size = max_value, min_value, step_size
        if kw.get('localize') and self.widget == NumberInput:
            kw.setdefault('widget', super().widget)
        super().__init__(**kw)
        if max_value is not None:
            self.validators.append(V.MaxValueValidator(max_value))
        if min_value is not None:
            self.validators.append(V.MinValueValidator(min_value))

    def to_python(self, value):
        value = super().to_python(value)
        if value in self.empty_values:
            return None
        try:
            value = int(self.re_decimal.sub('', str(value)))
        except (ValueError, TypeError):
            raise ValidationError(gettext(self.error_messages['invalid']), code='invalid')
        return value

    def widget_attrs(self, widget):
        a = super().widget_attrs(widget)
        if isinstance(widget, NumberInput):
            if self.min_value is not None:
                a['min'] = self.min_value
            if self.max_value is not None:
                a['max'] = self.max_value
            if self.step_size is not None:
                a['step'] = self.step_size
        return a


class FloatField(IntegerField):
    default_error_messages = {'invalid': 'Enter a number.'}

    def to_python(self, value):
        value = Field.to_python(self, value)
        if value in self.empty_values:
            return None
        try:
            from django.utils.formats import get_format
            s = str(value).strip()
            dec = get_format('DECIMAL_SEPARATOR')
            if dec != '.':
                s = s.replace(dec, '.')
            value = float(s)
        except (ValueError, TypeError):
            raise ValidationError(gettext(self.error_messages['invalid']), code='invalid')
        return value

    def validate(self, value):
        super().validate(value)
        if value in self.empty_values:
            return
        import math
        if not math.isfinite(value):
            raise ValidationError(gettext(self.error_messages['invalid']), code='invalid')

    def widget_attrs(self, widget):
        a = super().widget_attrs(widget)
        if isinstance(widget, NumberInput) and 'step' not in widget.attrs:
            a.setdefault('step', 'any')
        return a


class DecimalField(IntegerField):
    default_error_messages = {'invalid': 'Enter a number.'}

    def __init__(self, *, max_value=None, min_value=None, max_digits=None, decimal_places=None, **kw):
        self.max_digits, self.decimal_places = max_digits, decimal_places
        super().__init__(max_value=max_value, min_value=min_value, **kw)
        self.validators.append(V.DecimalValidator(max_digits, decimal_places))

    def to_python(self, value):
        if value in self.empty_values:
            return None
        from django.utils.formats import get_format
        s = str(value).strip()
        dec = get_format('DECIMAL_SEPARATOR')
        if dec != '.':
            s = s.replace(dec, '.')
        try:
            v = decimal.Decimal(s)
        except decimal.DecimalException:
            raise ValidationError(gettext(self.error_messages['invalid']), code='invalid')
        if not v.is_finite():
            raise ValidationError(gettext(self.error_messages['invalid']), code='invalid')
        return v

    def widget_attrs(self, widget):
        a = super().widget_attrs(widget)
        if isinstance(widget, NumberInput) and 'step' not in widget.attrs:
            a['step'] = str(decimal.Decimal(1).scaleb(-self.decimal_places)).lower() if self.decimal_places is not None else 'any'
        return a


class BooleanField(Field):
    widget = CheckboxInput

    def to_python(self, value):
        if isinstance(value, str) and value.lower() in ('false', '0'):
            value = False
        else:
            value = bool(value)
        return super().to_python(value)

    def validate(self, value):
        if not value and self.required:
            raise ValidationError(gettext(self.error_messages['required']), code='required')

    def has_changed(self, initial, data):
        return self.to_python(initial) != self.to_python(data)


class NullBooleanField(BooleanField):
    widget = NullBooleanSelect

    def to_python(self, value):
        if value in (True, 'True', 'true', '1'):
            return True
        if value in (False, 'False', 'false', '0'):
            return False
        return None

    def validate(self, value):
        pass


class EmailField(CharField):
    widget = EmailInput
    default_validators = [V.validate_email]

    def __init__(self, **kw):
        kw.setdefault('max_length', 320)
        super().__init__(strip=True, **kw)


class URLField(CharField):
    widget = URLInput
    default_error_messages = {'invalid': 'Enter a valid URL.'}
    default_validators = [V.URLValidator()]

    def __init__(self, *, assume_scheme=None, **kw):
        super().__init__(strip=True, **kw)

    def to_python(self, value):
        value = super().to_python(value)
        if value and '://' not in value:
            value = 'http://' + value
        return value


class SlugField(CharField):
    default_validators = [V.validate_slug]


class RegexField(CharField):
    def __init__(self, regex, **kw):
        super().__init__(**kw)
        self.validators.append(V.RegexValidator(regex))


def _date_formats():
    from django.utils.formats import lang
    if lang() == 'pl':
        return ['%d.%m.%Y', '%d.%m.%y', '%y-%m-%d', '%Y-%m-%d']
    return ['%Y-%m-%d', '%m/%d/%Y', '%m/%d/%y', '%b %d %Y', '%b %d, %Y', '%d %b %Y', '%d %b, %Y', '%B %d %Y', '%B %d, %Y', '%d %B %Y', '%d %B, %Y']


class BaseTemporalField(Field):
    def to_python(self, value):
        value = str(value).strip()
        for fmt in self.input_formats():
            try:
                return self.strptime(value, fmt)
            except (ValueError, TypeError):
                continue
        raise ValidationError(gettext(self.error_messages['invalid']), code='invalid')


class DateField(BaseTemporalField):
    widget = DateInput
    default_error_messages = {'invalid': 'Enter a valid date.'}

    def __init__(self, *, input_formats=None, **kw):
        self._formats = input_formats
        super().__init__(**kw)

    def input_formats(self):
        return self._formats or _date_formats()

    def to_python(self, value):
        if value in self.empty_values:
            return None
        if isinstance(value, datetime.datetime):
            return value.date()
        if isinstance(value, datetime.date):
            return value
        return super().to_python(value)

    def strptime(self, value, fmt):
        return datetime.datetime.strptime(value, fmt).date()


class DateTimeField(BaseTemporalField):
    widget = DateTimeInput
    default_error_messages = {'invalid': 'Enter a valid date/time.'}

    def __init__(self, *, input_formats=None, **kw):
        self._formats = input_formats
        super().__init__(**kw)

    def input_formats(self):
        base = self._formats or [f + ' %H:%M:%S' for f in _date_formats()[:2]] + [f + ' %H:%M' for f in _date_formats()[:2]] + _date_formats()
        return base

    def to_python(self, value):
        if value in self.empty_values:
            return None
        if isinstance(value, datetime.datetime):
            return value
        if isinstance(value, datetime.date):
            return datetime.datetime(value.year, value.month, value.day, tzinfo=datetime.timezone.utc)
        try:
            v = datetime.datetime.fromisoformat(str(value).strip())
        except ValueError:
            v = super().to_python(value)
        if v.tzinfo is None:
            v = v.replace(tzinfo=datetime.timezone.utc)
        return v

    def strptime(self, value, fmt):
        return datetime.datetime.strptime(value, fmt)


class TimeField(BaseTemporalField):
    widget = TimeInput
    default_error_messages = {'invalid': 'Enter a valid time.'}

    def input_formats(self):
        return ['%H:%M:%S', '%H:%M:%S.%f', '%H:%M']

    def to_python(self, value):
        if value in self.empty_values:
            return None
        if isinstance(value, datetime.time):
            return value
        return super().to_python(value)

    def strptime(self, value, fmt):
        return datetime.datetime.strptime(value, fmt).time()


class CallableChoiceIterator:
    def __init__(self, f):
        self.f = f

    def __iter__(self):
        yield from self.f()


class ChoiceField(Field):
    widget = Select
    default_error_messages = {'invalid_choice': 'Select a valid choice. %(value)s is not one of the available choices.'}

    def __init__(self, *, choices=(), **kw):
        super().__init__(**kw)
        self.choices = choices

    @property
    def choices(self):
        return self._choices

    @choices.setter
    def choices(self, value):
        if hasattr(value, 'choices') and not isinstance(value, (list, tuple)):
            value = value.choices
        if callable(value):
            value = list(CallableChoiceIterator(value))
        self._choices = self.widget.choices = list(value)

    def __deepcopy__(self, memo):
        r = super().__deepcopy__(memo)
        r._choices = copy.deepcopy(self._choices, memo)
        return r

    def to_python(self, value):
        if value in self.empty_values:
            return ''
        return str(value)

    def validate(self, value):
        super().validate(value)
        if value and not self.valid_value(value):
            raise ValidationError(gettext(self.error_messages['invalid_choice']), code='invalid_choice', params={'value': value})

    def valid_value(self, value):
        tv = str(value)
        for k, v in self.choices:
            if isinstance(v, (list, tuple)):
                for k2, _ in v:
                    if value == k2 or tv == str(k2):
                        return True
            elif value == k or tv == str(k):
                return True
        return False


class TypedChoiceField(ChoiceField):
    def __init__(self, *, coerce=lambda v: v, empty_value='', **kw):
        self.coerce, self.empty_value = coerce, empty_value
        super().__init__(**kw)

    def _coerce(self, value):
        if value == self.empty_value or value in self.empty_values:
            return self.empty_value
        try:
            return self.coerce(value)
        except (ValueError, TypeError, ValidationError):
            raise ValidationError(gettext(self.error_messages['invalid_choice']), code='invalid_choice', params={'value': value})

    def clean(self, value):
        return self._coerce(super().clean(value))


class MultipleChoiceField(ChoiceField):
    hidden_widget = HiddenInput
    widget = SelectMultiple
    default_error_messages = {'invalid_list': 'Enter a list of values.'}

    def to_python(self, value):
        if not value:
            return []
        if not isinstance(value, (list, tuple)):
            raise ValidationError(self.error_messages['invalid_list'], code='invalid_list')
        return [str(v) for v in value]

    def validate(self, value):
        if self.required and not value:
            raise ValidationError(gettext(self.error_messages['required']), code='required')
        for v in value:
            if not self.valid_value(v):
                raise ValidationError(gettext(self.error_messages['invalid_choice']), code='invalid_choice', params={'value': v})


class TypedMultipleChoiceField(MultipleChoiceField):
    def __init__(self, *, coerce=lambda v: v, **kw):
        self.coerce = coerce
        self.empty_value = kw.pop('empty_value', [])
        super().__init__(**kw)

    def clean(self, value):
        return [self.coerce(v) for v in super().clean(value)]


class FileField(Field):
    widget = ClearableFileInput
    default_error_messages = {
        'invalid': 'No file was submitted. Check the encoding type on the form.',
        'missing': 'No file was submitted.',
        'empty': 'The submitted file is empty.',
        'contradiction': 'Please either submit a file or check the clear checkbox, not both.',
    }

    def __init__(self, *, max_length=None, allow_empty_file=False, **kw):
        self.max_length, self.allow_empty_file = max_length, allow_empty_file
        super().__init__(**kw)

    def to_python(self, data):
        if data in self.empty_values:
            return None
        try:
            name, size = data.name, data.size
        except AttributeError:
            raise ValidationError(gettext(self.error_messages['invalid']), code='invalid')
        if not name:
            raise ValidationError(gettext(self.error_messages['invalid']), code='invalid')
        if not self.allow_empty_file and not size:
            raise ValidationError(gettext(self.error_messages['empty']), code='empty')
        return data

    def clean(self, data, initial=None):
        if data is FILE_INPUT_CONTRADICTION:
            raise ValidationError(self.error_messages['contradiction'], code='contradiction')
        if data is False:
            if not self.required:
                return False
            data = None
        if not data and initial:
            return initial
        return super().clean(data)

    def bound_data(self, data, initial):
        return initial if data in (None, FILE_INPUT_CONTRADICTION) else data

    def has_changed(self, initial, data):
        return not self.disabled and data is not None


class ImageField(FileField):
    default_error_messages = {'invalid_image': 'Upload a valid image. The file you uploaded was either not an image or a corrupted image.'}

    def to_python(self, data):
        f = super().to_python(data)
        if f is None:
            return None
        name = f.name.lower()
        if not name.endswith(('.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp')):
            raise ValidationError(self.error_messages['invalid_image'], code='invalid_image')
        return f

    def widget_attrs(self, widget):
        a = super().widget_attrs(widget)
        if isinstance(widget, FileInput) and 'accept' not in widget.attrs:
            a['accept'] = 'image/*'
        return a


class GenericIPAddressField(CharField):
    pass


class JSONField(CharField):
    widget = Textarea

    def to_python(self, value):
        import json
        if value in self.empty_values:
            return None
        if isinstance(value, (list, dict, int, float)):
            return value
        try:
            return json.loads(value)
        except json.JSONDecodeError:
            raise ValidationError('Enter a valid JSON.', code='invalid')


class UUIDField(CharField):
    pass


class DurationField(Field):
    pass
