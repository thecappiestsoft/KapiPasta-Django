import datetime
import decimal
import json
import uuid as _uuid

from django.core import validators as V
from django.core.exceptions import ValidationError
from django.utils.translation import gettext

NOT_PROVIDED = object()
BLANK_CHOICE_DASH = [('', '---------')]


class Field:
    creation_counter = 0
    empty_strings_allowed = True
    is_relation = False
    many_to_many = False
    many_to_one = False
    one_to_one = False
    concrete = True
    auto_created = False
    sql_type = 'text'
    default_error_messages = {
        'invalid_choice': 'Value %(value)r is not a valid choice.',
        'null': 'This field cannot be null.',
        'blank': 'This field cannot be blank.',
        'unique': '%(model_name)s with this %(field_label)s already exists.',
    }

    def __init__(self, verbose_name=None, name=None, primary_key=False, max_length=None, unique=False, blank=False,
                 null=False, db_index=False, default=NOT_PROVIDED, editable=True, choices=None, help_text='',
                 db_column=None, validators=(), error_messages=None, unique_for_date=None, db_default=NOT_PROVIDED,
                 auto_created=False, serialize=True, db_comment=None, unique_for_month=None, unique_for_year=None, db_tablespace=None, **kw):
        if kw:
            raise TypeError("Field.__init__() got an unexpected keyword argument '%s'" % next(iter(kw)))
        self.verbose_name = verbose_name
        self._verbose_given = verbose_name is not None
        self.auto_created = auto_created
        self.name = name
        self.primary_key = primary_key
        self.max_length = max_length
        self._unique = unique
        self.blank = blank
        self.null = null
        self.db_index = db_index
        self.default = default
        self.editable = editable
        if choices is not None and hasattr(choices, 'choices') and not isinstance(choices, (list, tuple)):
            choices = choices.choices
        self.choices = list(choices) if choices is not None else None
        self.help_text = help_text
        self.db_column = db_column
        self._validators = list(validators)
        self.error_messages = dict(self.default_error_messages)
        self.error_messages.update(error_messages or {})
        self.creation_counter = Field.creation_counter
        Field.creation_counter += 1
        self.model = None
        self.attname = None
        self.column = None

    # --- rejestracja w modelu ---
    def set_attributes_from_name(self, name):
        self.name = self.name or name
        self.attname = self.get_attname()
        self.column = self.db_column or self.attname
        if self.verbose_name is None and self.name:
            self.verbose_name = self.name.replace('_', ' ')

    def get_attname(self):
        return self.name

    def contribute_to_class(self, cls, name):
        self.set_attributes_from_name(name)
        self.model = cls
        cls._meta.add_field(self)
        setattr(cls, self.attname, DeferredAttribute(self))
        if self.choices is not None:
            setattr(cls, 'get_%s_display' % self.name, _make_display(self))

    @property
    def unique(self):
        return self._unique or self.primary_key

    @property
    def validators(self):
        vs = list(self._validators)
        return vs

    def has_default(self):
        return self.default is not NOT_PROVIDED

    def get_default(self):
        if self.has_default():
            return self.default() if callable(self.default) else self.default
        if not self.empty_strings_allowed or self.null:
            return None
        return ''

    # --- konwersje ---
    def to_python(self, value):
        return value

    def get_prep_value(self, value):
        return value

    def get_db_prep_value(self, value):
        return self.get_prep_value(value)

    def from_db_value(self, value):
        return value

    def pre_save(self, instance, add):
        return getattr(instance, self.attname)

    def value_from_object(self, obj):
        return getattr(obj, self.attname)

    def value_to_string(self, obj):
        return str(self.value_from_object(obj))

    def value_to_json(self, obj):
        v = self.value_from_object(obj)
        return v

    # --- walidacja ---
    def run_validators(self, value):
        if value in V.EMPTY_VALUES:
            return
        errors = []
        for v in self.validators:
            try:
                v(value)
            except ValidationError as e:
                errors.extend(e.error_list)
        if errors:
            raise ValidationError(errors)

    def validate(self, value, model_instance):
        if not self.editable:
            return
        if self.choices is not None and value not in V.EMPTY_VALUES:
            flat = []
            for k, v in self.choices:
                if isinstance(v, (list, tuple)):
                    flat.extend(x for x, _ in v)
                else:
                    flat.append(k)
            if value not in flat:
                raise ValidationError(self.error_messages['invalid_choice'], code='invalid_choice', params={'value': value})
        if value is None and not self.null:
            raise ValidationError(gettext(self.error_messages['null']), code='null')
        if not self.blank and value in V.EMPTY_VALUES:
            raise ValidationError(gettext(self.error_messages['blank']), code='blank')

    def clean(self, value, model_instance):
        value = self.to_python(value)
        self.validate(value, model_instance)
        self.run_validators(value)
        return value

    # --- SQL ---
    def db_type(self):
        return self.sql_type

    def db_check(self):
        return None

    def column_sql(self):
        t = self.db_type()
        if t is None:
            return None
        parts = ['"%s"' % self.column, t]
        if self.primary_key:
            parts.append('NOT NULL PRIMARY KEY')
            if isinstance(self, AutoFieldMixin):
                parts.append('AUTOINCREMENT')
        else:
            parts.append('NULL' if self.null else 'NOT NULL')
            if self._unique:
                parts.append('UNIQUE')
        chk = self.db_check()
        if chk:
            parts.append('CHECK (%s)' % chk)
        return ' '.join(parts)

    # --- formularze ---
    def formfield(self, form_class=None, choices_form_class=None, **kw):
        from django import forms
        defaults = {'required': not self.blank, 'label': _cap(self.verbose_name), 'help_text': self.help_text}
        if self.has_default():
            if callable(self.default):
                defaults['initial'] = self.default
                defaults['show_hidden_initial'] = True
            else:
                defaults['initial'] = self.get_default()
        if self.choices is not None:
            include_blank = self.blank or not (self.has_default() or 'initial' in kw)
            defaults['choices'] = (BLANK_CHOICE_DASH if include_blank else []) + list(self.choices)
            defaults['coerce'] = self.to_python
            if self.null:
                defaults['empty_value'] = None
            form_class = choices_form_class or forms.TypedChoiceField
            for k in list(kw):
                if k not in ('coerce', 'empty_value', 'choices', 'required', 'widget', 'label', 'initial', 'help_text', 'error_messages', 'show_hidden_initial', 'disabled'):
                    del kw[k]
        defaults.update(kw)
        if form_class is None:
            form_class = forms.CharField
        return form_class(**defaults)

    # --- migracje ---
    def deconstruct_args(self):
        out = []
        if self.primary_key and not isinstance(self, AutoFieldMixin):
            out.append('primary_key=True')
        if isinstance(self, AutoFieldMixin):
            return ['auto_created=True', 'primary_key=True', 'serialize=False', "verbose_name='ID'"]
        if self.max_length is not None and not isinstance(self, (EmailField, SlugField, URLField, FileField, UUIDField, GenericIPAddressField)):
            out.append('max_length=%r' % self.max_length)
        if self.blank:
            out.append('blank=True')
        if self.null:
            out.append('null=True')
        if self._unique:
            out.append('unique=True')
        if self.has_default() and not callable(self.default):
            out.append('default=%r' % (self.default,))
        if self.choices is not None:
            out.append('choices=%r' % (self.choices,))
        if self.help_text:
            out.append('help_text=%r' % str(self.help_text))
        if self.db_column:
            out.append('db_column=%r' % self.db_column)
        if not self.editable and not getattr(self, 'auto_now', False) and not getattr(self, 'auto_now_add', False):
            out.append('editable=False')
        if self._verbose_given:
            out.append('verbose_name=%r' % str(self.verbose_name))
        if getattr(self, 'upload_to', ''):
            out.append('upload_to=%r' % self.upload_to if isinstance(self.upload_to, str) else 'upload_to=%s.%s' % (self.upload_to.__module__, self.upload_to.__name__))
        for v in self._validators:
            pass
        return out

    def deconstruct_text(self):
        return 'models.%s(%s)' % (type(self).__name__, ', '.join(self.deconstruct_args()))

    def __repr__(self):
        if self.model is not None:
            return '<%s: %s>' % ('django.db.models.fields.' + type(self).__name__, self.name)
        return '<%s>' % ('django.db.models.fields.' + type(self).__name__)

    def __str__(self):
        if self.model is None:
            return repr(self)
        return '%s.%s' % (self.model._meta.label, self.name)

    def __lt__(self, o):
        return self.creation_counter < o.creation_counter

    def __hash__(self):
        return id(self)

    def get_choices(self, include_blank=True, blank_choice=BLANK_CHOICE_DASH):
        return (list(blank_choice) if include_blank else []) + list(self.choices or [])

    @property
    def flatchoices(self):
        out = []
        for k, v in self.choices or []:
            if isinstance(v, (list, tuple)):
                out.extend(v)
            else:
                out.append((k, v))
        return out

    def check(self):
        return []


def _cap(s):
    s = str(s or '')
    return s[:1].upper() + s[1:]


def _make_display(field):
    def get_display(self):
        v = getattr(self, field.attname)
        for k, label in field.flatchoices:
            if k == v or (str(k) == str(v) and v is not None):
                return str(label)
        return v
    get_display.__name__ = 'get_%s_display' % field.name
    return get_display


class DeferredAttribute:
    def __init__(self, field):
        self.field = field

    def __get__(self, instance, cls=None):
        if instance is None:
            return self
        d = instance.__dict__
        if self.field.attname not in d:
            if instance.pk is not None:
                instance.refresh_from_db(fields=[self.field.attname])
            else:
                return None
        return d.get(self.field.attname)


# ---------- typy ----------
class AutoFieldMixin:
    empty_strings_allowed = False

    def __init__(self, *a, **kw):
        kw['blank'] = True
        super().__init__(*a, **kw)


class IntegerField(Field):
    empty_strings_allowed = False
    sql_type = 'integer'
    default_error_messages = dict(Field.default_error_messages, invalid='“%(value)s” value must be an integer.')

    def to_python(self, value):
        if value is None:
            return value
        try:
            return int(value)
        except (TypeError, ValueError):
            raise ValidationError(self.error_messages['invalid'], code='invalid', params={'value': value})

    def get_prep_value(self, value):
        if value is None or hasattr(value, 'resolve_expression'):
            return value
        try:
            return int(value)
        except (TypeError, ValueError) as e:
            raise e.__class__("Field '%s' expected a number but got %r." % (self.name, value)) from None

    def formfield(self, **kw):
        from django import forms
        mn = [v.limit_value for v in self.validators if isinstance(v, V.MinValueValidator)]
        mx = [v.limit_value for v in self.validators if isinstance(v, V.MaxValueValidator)]
        d = {'form_class': forms.IntegerField}
        if mn and 'min_value' not in kw and not self.choices:
            d['min_value'] = max(mn)
        if mx and 'max_value' not in kw and not self.choices:
            d['max_value'] = min(mx)
        d.update(kw)
        return super().formfield(**d)


class AutoField(AutoFieldMixin, IntegerField):
    pass


class BigIntegerField(IntegerField):
    sql_type = 'bigint'


class SmallIntegerField(IntegerField):
    sql_type = 'smallint'


class BigAutoField(AutoFieldMixin, BigIntegerField):
    sql_type = 'integer'


class SmallAutoField(AutoFieldMixin, SmallIntegerField):
    sql_type = 'integer'


class PositiveIntegerField(IntegerField):
    sql_type = 'integer unsigned'

    def db_check(self):
        return '"%s" >= 0' % self.column

    def formfield(self, **kw):
        kw.setdefault('min_value', 0)
        return super().formfield(**kw)


class PositiveSmallIntegerField(PositiveIntegerField):
    sql_type = 'smallint unsigned'


class PositiveBigIntegerField(PositiveIntegerField):
    sql_type = 'bigint unsigned'


class FloatField(Field):
    empty_strings_allowed = False
    sql_type = 'real'
    default_error_messages = dict(Field.default_error_messages, invalid='“%(value)s” value must be a float.')

    def to_python(self, value):
        if value is None:
            return value
        try:
            return float(value)
        except (TypeError, ValueError):
            raise ValidationError(self.error_messages['invalid'], code='invalid', params={'value': value})

    def get_prep_value(self, value):
        if value is None or hasattr(value, 'resolve_expression'):
            return value
        return float(value)

    def formfield(self, **kw):
        from django import forms
        kw.setdefault('form_class', forms.FloatField)
        return super().formfield(**kw)


class DecimalField(Field):
    empty_strings_allowed = False
    sql_type = 'decimal'
    default_error_messages = dict(Field.default_error_messages, invalid='“%(value)s” value must be a decimal number.')

    def __init__(self, verbose_name=None, name=None, max_digits=None, decimal_places=None, **kw):
        self.max_digits, self.decimal_places = max_digits, decimal_places
        super().__init__(verbose_name, name, **kw)

    @property
    def validators(self):
        return [V.DecimalValidator(self.max_digits, self.decimal_places)] + list(self._validators)

    def to_python(self, value):
        if value is None:
            return value
        if isinstance(value, float):
            return decimal.Context(prec=self.max_digits or 28).create_decimal_from_float(value)
        try:
            return decimal.Decimal(str(value))
        except (decimal.InvalidOperation, TypeError, ValueError):
            raise ValidationError(self.error_messages['invalid'], code='invalid', params={'value': value})

    def get_prep_value(self, value):
        if value is None or hasattr(value, 'resolve_expression'):
            return value
        v = self.to_python(value)
        if self.decimal_places is not None:
            try:
                v = v.quantize(decimal.Decimal(1).scaleb(-self.decimal_places), context=decimal.Context(prec=self.max_digits or 28))
            except decimal.InvalidOperation:
                pass
        return v

    def from_db_value(self, value):
        if value is None:
            return None
        if isinstance(value, float):
            d = decimal.Context(prec=15).create_decimal_from_float(value)
        else:
            d = decimal.Decimal(str(value))
        if self.decimal_places is not None:
            try:
                return d.quantize(decimal.Decimal(1).scaleb(-self.decimal_places), context=decimal.Context(prec=self.max_digits or 28))
            except decimal.InvalidOperation:
                return d
        return d

    def value_to_json(self, obj):
        v = self.value_from_object(obj)
        return None if v is None else str(v)

    def deconstruct_args(self):
        out = ['decimal_places=%r' % self.decimal_places, 'max_digits=%r' % self.max_digits]
        return out + super().deconstruct_args()

    def formfield(self, **kw):
        from django import forms
        d = {'max_digits': self.max_digits, 'decimal_places': self.decimal_places, 'form_class': forms.DecimalField}
        d.update(kw)
        return super().formfield(**d)

    def check(self):
        errs = []
        if self.decimal_places is None:
            errs.append(('fields.E130', "DecimalFields must define a 'decimal_places' attribute."))
        if self.max_digits is None:
            errs.append(('fields.E132', "DecimalFields must define a 'max_digits' attribute."))
        return errs


class BooleanField(Field):
    empty_strings_allowed = False
    sql_type = 'bool'
    default_error_messages = dict(Field.default_error_messages, invalid='“%(value)s” value must be either True or False.')

    def __init__(self, *a, **kw):
        if 'default' in kw and kw.get('null') is not True:
            kw['blank'] = True
        super().__init__(*a, **kw)

    def to_python(self, value):
        if self.null and value in V.EMPTY_VALUES:
            return None
        if value in (True, False):
            return bool(value)
        if value in ('t', 'True', '1', 'on'):
            return True
        if value in ('f', 'False', '0'):
            return False
        raise ValidationError(self.error_messages['invalid'], code='invalid', params={'value': value})

    def get_prep_value(self, value):
        if value is None or hasattr(value, 'resolve_expression'):
            return value
        return bool(self.to_python(value))

    def from_db_value(self, value):
        return None if value is None else bool(value)

    def formfield(self, **kw):
        from django import forms
        if self.choices is not None:
            include_blank = not (self.has_default() or 'initial' in kw)
            d = {'choices': self.get_choices(include_blank=include_blank)}
        else:
            d = {'form_class': forms.NullBooleanField if self.null else forms.BooleanField}
            if not self.null:
                d['required'] = False
        d.update(kw)
        return super().formfield(**d)


class CharField(Field):
    sql_type = 'varchar'

    def __init__(self, *a, **kw):
        super().__init__(*a, **kw)

    @property
    def validators(self):
        vs = list(self._validators)
        if self.max_length is not None:
            vs.insert(0, V.MaxLengthValidator(self.max_length))
        return vs

    def db_type(self):
        return 'varchar(%s)' % self.max_length if self.max_length is not None else 'varchar'

    def to_python(self, value):
        if isinstance(value, str) or value is None:
            return value
        return str(value)

    def get_prep_value(self, value):
        if value is None or hasattr(value, 'resolve_expression'):
            return value
        return str(value)

    def formfield(self, **kw):
        d = {'max_length': self.max_length}
        if self.null:
            d['empty_value'] = None
        d.update(kw)
        return super().formfield(**d)

    def check(self):
        if self.max_length is None:
            return [('fields.E120', "CharFields must define a 'max_length' attribute.")]
        if not isinstance(self.max_length, int) or isinstance(self.max_length, bool) or self.max_length <= 0:
            return [('fields.E121', "'max_length' must be a positive integer.")]
        return []


class EmailField(CharField):
    def __init__(self, *a, **kw):
        kw.setdefault('max_length', 254)
        super().__init__(*a, **kw)

    @property
    def validators(self):
        return super().validators + [V.validate_email]

    def formfield(self, **kw):
        from django import forms
        kw.setdefault('form_class', forms.EmailField)
        return super().formfield(**kw)

    def deconstruct_args(self):
        out = super().deconstruct_args()
        if self.max_length != 254:
            out.insert(0, 'max_length=%r' % self.max_length)
        return out


class SlugField(CharField):
    def __init__(self, *a, allow_unicode=False, **kw):
        kw.setdefault('max_length', 50)
        kw.setdefault('db_index', True)
        super().__init__(*a, **kw)

    @property
    def validators(self):
        return super().validators + [V.validate_slug]

    def formfield(self, **kw):
        from django import forms
        kw.setdefault('form_class', forms.SlugField)
        return super().formfield(**kw)


class URLField(CharField):
    def __init__(self, *a, **kw):
        kw.setdefault('max_length', 200)
        super().__init__(*a, **kw)

    @property
    def validators(self):
        return super().validators + [V.URLValidator()]

    def formfield(self, **kw):
        from django import forms
        kw.setdefault('form_class', forms.URLField)
        return super().formfield(**kw)


class TextField(Field):
    sql_type = 'text'

    def to_python(self, value):
        if isinstance(value, str) or value is None:
            return value
        return str(value)

    def get_prep_value(self, value):
        if value is None or hasattr(value, 'resolve_expression'):
            return value
        return str(value)

    def formfield(self, **kw):
        from django import forms
        d = {'max_length': self.max_length}
        if not self.choices:
            d['widget'] = forms.Textarea
        d.update(kw)
        return super().formfield(**d)


class UUIDField(Field):
    sql_type = 'char(32)'
    empty_strings_allowed = False

    def __init__(self, *a, **kw):
        kw['max_length'] = 32
        super().__init__(*a, **kw)

    def to_python(self, value):
        if value is None or isinstance(value, _uuid.UUID):
            return value
        return _uuid.UUID(str(value))

    def get_prep_value(self, value):
        if value is None:
            return None
        return self.to_python(value).hex

    def from_db_value(self, value):
        return None if value is None else _uuid.UUID(value)


class JSONField(Field):
    sql_type = 'text'
    empty_strings_allowed = False

    def get_prep_value(self, value):
        if value is None:
            return None
        return json.dumps(value)

    def from_db_value(self, value):
        if value is None:
            return None
        return json.loads(value)


def _parse_date(value):
    if isinstance(value, datetime.datetime):
        return value.date()
    if isinstance(value, datetime.date):
        return value
    return datetime.date.fromisoformat(str(value)[:10])


class DateField(Field):
    empty_strings_allowed = False
    sql_type = 'date'
    default_error_messages = dict(Field.default_error_messages,
                                  invalid='“%(value)s” value has an invalid date format. It must be in YYYY-MM-DD format.',
                                  invalid_date='“%(value)s” value has the correct format (YYYY-MM-DD) but it is an invalid date.')

    def __init__(self, verbose_name=None, name=None, auto_now=False, auto_now_add=False, **kw):
        self.auto_now, self.auto_now_add = auto_now, auto_now_add
        if auto_now or auto_now_add:
            kw['editable'] = False
            kw['blank'] = True
        super().__init__(verbose_name, name, **kw)

    def to_python(self, value):
        if value is None:
            return value
        if isinstance(value, datetime.datetime):
            return value.date()
        if isinstance(value, datetime.date):
            return value
        import re
        if not re.match(r'^\d{4}-\d{1,2}-\d{1,2}$', str(value)):
            raise ValidationError(self.error_messages['invalid'], code='invalid', params={'value': value})
        try:
            y, m, d = (int(x) for x in str(value).split('-'))
            return datetime.date(y, m, d)
        except ValueError:
            raise ValidationError(self.error_messages['invalid_date'], code='invalid_date', params={'value': value})

    def get_prep_value(self, value):
        if value is None or hasattr(value, 'resolve_expression'):
            return value
        return self.to_python(value).isoformat()

    def from_db_value(self, value):
        return None if value is None else _parse_date(value)

    def pre_save(self, instance, add):
        if self.auto_now or (self.auto_now_add and add):
            from django.utils import timezone
            v = timezone.now().date() if type(self) is DateField else timezone.now()
            setattr(instance, self.attname, v)
            return v
        return super().pre_save(instance, add)

    def value_to_json(self, obj):
        v = self.value_from_object(obj)
        return v.isoformat() if v else v

    def formfield(self, **kw):
        from django import forms
        kw.setdefault('form_class', forms.DateField)
        return super().formfield(**kw)

    def deconstruct_args(self):
        out = []
        if self.auto_now:
            out.append('auto_now=True')
        if self.auto_now_add:
            out.append('auto_now_add=True')
        return out + [a for a in super().deconstruct_args() if a != 'blank=True' or not (self.auto_now or self.auto_now_add)]


class DateTimeField(DateField):
    sql_type = 'datetime'
    default_error_messages = dict(Field.default_error_messages,
                                  invalid='“%(value)s” value has an invalid format. It must be in YYYY-MM-DD HH:MM[:ss[.uuuuuu]][TZ] format.')

    def to_python(self, value):
        if value is None:
            return value
        if isinstance(value, datetime.datetime):
            return value
        if isinstance(value, datetime.date):
            from django.utils import timezone
            return datetime.datetime(value.year, value.month, value.day, tzinfo=timezone.utc)
        try:
            v = datetime.datetime.fromisoformat(str(value).replace('Z', '+00:00'))
        except ValueError:
            raise ValidationError(self.error_messages['invalid'], code='invalid', params={'value': value})
        if v.tzinfo is None:
            v = v.replace(tzinfo=datetime.timezone.utc)
        return v

    def get_prep_value(self, value):
        if value is None or hasattr(value, 'resolve_expression'):
            return value
        v = self.to_python(value)
        if v.tzinfo is not None:
            v = v.astimezone(datetime.timezone.utc).replace(tzinfo=None)
        return v.isoformat(' ')

    def from_db_value(self, value):
        if value is None:
            return None
        v = value if isinstance(value, datetime.datetime) else datetime.datetime.fromisoformat(str(value))
        from django.conf import settings
        if getattr(settings, 'USE_TZ', True) and v.tzinfo is None:
            v = v.replace(tzinfo=datetime.timezone.utc)
        return v

    def formfield(self, **kw):
        from django import forms
        kw.setdefault('form_class', forms.DateTimeField)
        return super().formfield(**kw)


class TimeField(Field):
    empty_strings_allowed = False
    sql_type = 'time'

    def to_python(self, value):
        if value is None or isinstance(value, datetime.time):
            return value
        return datetime.time.fromisoformat(str(value))

    def get_prep_value(self, value):
        if value is None:
            return value
        return self.to_python(value).isoformat()

    def from_db_value(self, value):
        return None if value is None else datetime.time.fromisoformat(value)

    def formfield(self, **kw):
        from django import forms
        kw.setdefault('form_class', forms.TimeField)
        return super().formfield(**kw)


class DurationField(Field):
    empty_strings_allowed = False
    sql_type = 'bigint'

    def get_prep_value(self, value):
        if value is None:
            return None
        return int(value.total_seconds() * 1000000)

    def from_db_value(self, value):
        return None if value is None else datetime.timedelta(microseconds=value)


class GenericIPAddressField(CharField):
    def __init__(self, *a, protocol='both', unpack_ipv4=False, **kw):
        kw['max_length'] = 39
        super().__init__(*a, **kw)

    def db_type(self):
        return 'char(39)'


# ---------- pliki ----------
class FieldFile:
    def __init__(self, instance, field, name):
        self.instance, self.field, self.name = instance, field, name or None
        self._committed = True
        self._file = None

    def __bool__(self):
        return bool(self.name)

    def __str__(self):
        return self.name or ''

    def __eq__(self, o):
        return (self.name or None) == (getattr(o, 'name', o) or None)

    def __hash__(self):
        return hash(self.name)

    def __repr__(self):
        return '<%s: %s>' % (type(self).__name__, self or 'None')

    def _require(self):
        if not self:
            raise ValueError("The '%s' attribute has no file associated with it." % self.field.name)

    @property
    def storage(self):
        return self.field.storage

    @property
    def url(self):
        self._require()
        return self.storage.url(self.name)

    @property
    def path(self):
        self._require()
        return self.storage.path(self.name)

    @property
    def size(self):
        self._require()
        if self._file is not None and not self._committed:
            return self._file.size
        return self.storage.size(self.name)

    def open(self, mode='rb'):
        self._require()
        self._file = self.storage.open(self.name, mode)
        return self._file

    def read(self, *a):
        if self._file is None or getattr(self._file, 'closed', False):
            self.open()
        return self._file.read(*a)

    def close(self):
        if self._file is not None:
            self._file.close()

    def save(self, name, content, save=True):
        name = self.field.generate_filename(self.instance, name)
        self.name = self.storage.save(name, content)
        setattr(self.instance, self.field.attname, self.name)
        self._committed = True
        if save:
            self.instance.save()

    def delete(self, save=True):
        if not self:
            return
        self.storage.delete(self.name)
        self.name = None
        setattr(self.instance, self.field.attname, None)
        if save:
            self.instance.save()


class ImageFieldFile(FieldFile):
    @property
    def width(self):
        return 0

    @property
    def height(self):
        return 0


class FileDescriptor:
    def __init__(self, field):
        self.field = field

    def __get__(self, instance, cls=None):
        if instance is None:
            return self
        v = instance.__dict__.get(self.field.attname)
        if isinstance(v, FieldFile) and v.instance is instance:
            return v
        from django.core.files import File
        if isinstance(v, File) or (hasattr(v, 'read') and not isinstance(v, (str, FieldFile))):
            ff = self.field.attr_class(instance, self.field, getattr(v, 'name', None))
            ff._file = v
            ff._committed = False
        elif isinstance(v, FieldFile):
            ff = self.field.attr_class(instance, self.field, v.name)
            ff._file, ff._committed = v._file, v._committed
        else:
            ff = self.field.attr_class(instance, self.field, v)
        instance.__dict__[self.field.attname] = ff
        return ff

    def __set__(self, instance, value):
        instance.__dict__[self.field.attname] = value


class FileField(Field):
    attr_class = FieldFile
    sql_type = 'varchar'

    def __init__(self, verbose_name=None, name=None, upload_to='', storage=None, **kw):
        self.upload_to = upload_to
        self._storage = storage
        kw.setdefault('max_length', 100)
        super().__init__(verbose_name, name, **kw)

    @property
    def storage(self):
        if self._storage is not None:
            return self._storage() if callable(self._storage) and isinstance(self._storage, type) else self._storage
        from django.core.files.storage import default_storage
        return default_storage

    def db_type(self):
        return 'varchar(%s)' % self.max_length

    def contribute_to_class(self, cls, name):
        super().contribute_to_class(cls, name)
        setattr(cls, self.attname, FileDescriptor(self))

    def generate_filename(self, instance, filename):
        import os
        from django.utils import timezone
        if callable(self.upload_to):
            return self.upload_to(instance, filename)
        d = timezone.now().strftime(str(self.upload_to)) if self.upload_to else ''
        return os.path.normpath(os.path.join(d, os.path.basename(filename))).replace('\\', '/')

    def pre_save(self, instance, add):
        f = getattr(instance, self.attname)
        if f and not f._committed and f._file is not None:
            f.save(f.name, f._file, save=False)
        return f

    def get_prep_value(self, value):
        if value is None:
            return None
        return str(getattr(value, 'name', value) or '')

    def value_to_json(self, obj):
        return str(self.value_from_object(obj))

    def validate(self, value, inst):
        super().validate(value.name if isinstance(value, FieldFile) else value, inst)

    def run_validators(self, value):
        if not value:
            return
        super().run_validators(value)

    def formfield(self, **kw):
        from django import forms
        kw.setdefault('form_class', forms.FileField)
        kw.setdefault('max_length', self.max_length)
        return super().formfield(**kw)


class ImageField(FileField):
    attr_class = ImageFieldFile

    def __init__(self, verbose_name=None, name=None, width_field=None, height_field=None, **kw):
        super().__init__(verbose_name, name, **kw)

    def formfield(self, **kw):
        from django import forms
        kw.setdefault('form_class', forms.ImageField)
        return super().formfield(**kw)


class FilePathField(CharField):
    pass


class BinaryField(Field):
    sql_type = 'BLOB'
