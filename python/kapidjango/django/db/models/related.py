from django.core.exceptions import ObjectDoesNotExist, FieldError
from .fields import Field, IntegerField, NOT_PROVIDED, _cap

RECURSIVE = 'self'


def resolve_model(field, to):
    from django.apps import apps
    if not isinstance(to, str):
        return to
    if to == RECURSIVE:
        return field.model
    if '.' in to:
        app, name = to.split('.', 1)
    else:
        app, name = field.model._meta.app_label, to
    try:
        return apps.get_model(app, name)
    except LookupError:
        return None


class ForeignObjectRel:
    """Odwrotna strona relacji (Kategoria -> produkty)."""

    def __init__(self, field):
        self.field = field
        self.model = field.model
        self.related_model = field.model
        self.many_to_many = field.many_to_many
        self.one_to_one = field.one_to_one
        self.one_to_many = not field.many_to_many and not field.one_to_one
        self.multiple = not field.one_to_one
        self.is_relation = True
        self.concrete = False
        self.auto_created = True
        self.hidden = (field.related_name or '').endswith('+')

    @property
    def name(self):
        return self.field.related_query_name()

    def get_accessor_name(self):
        if self.field.related_name:
            return self.field.related_name
        if self.field.one_to_one:
            return self.field.model._meta.model_name
        return self.field.model._meta.model_name + '_set'

    def __repr__(self):
        return '<%s: %s.%s>' % ('ManyToOneRel' if self.one_to_many else 'ManyToManyRel' if self.many_to_many else 'OneToOneRel', self.field.model._meta.label_lower, self.field.name)


class RelatedField(Field):
    is_relation = True

    def __init__(self, to, related_name=None, related_query_name=None, limit_choices_to=None, **kw):
        self.to = to
        self.related_name = related_name
        self._related_query_name = related_query_name
        self.limit_choices_to = limit_choices_to
        self._remote = None
        self.linked = False
        super().__init__(**kw)

    def remote_field_model(self):
        if self._remote is None:
            m = resolve_model(self, self.to)
            if m is None:
                to = self.to if isinstance(self.to, str) else self.to.__name__
                raise ValueError("Related model '%s' cannot be resolved" % (to if '.' in to else '%s.%s' % (self.model._meta.app_label, to.lower())))
            self._remote = m
        return self._remote

    @property
    def related_model(self):
        return self.remote_field_model()

    @property
    def remote_field(self):
        return self

    def related_query_name(self):
        return self._related_query_name or (self.related_name if self.related_name and not self.related_name.endswith('+') else None) or self.model._meta.model_name

    def try_link(self):
        if self.linked:
            return True
        m = resolve_model(self, self.to)
        if m is None:
            return False
        self._remote = m
        rel = ForeignObjectRel(self)
        self.rel = rel
        m._meta.related_objects.append(rel)
        if not rel.hidden:
            if self.many_to_many:
                setattr(m, rel.get_accessor_name(), ManyToManyDescriptor(self, reverse=True))
            elif self.one_to_one:
                setattr(m, rel.get_accessor_name(), ReverseOneToOneDescriptor(self))
            else:
                setattr(m, rel.get_accessor_name(), ReverseManyToOneDescriptor(self))
        self.linked = True
        return True


class ForeignKey(RelatedField):
    many_to_one = True
    empty_strings_allowed = False
    default_error_messages = dict(Field.default_error_messages, invalid='%(model)s instance with %(field)s %(value)r does not exist.')

    def __init__(self, to, on_delete=None, related_name=None, related_query_name=None, limit_choices_to=None,
                 parent_link=False, to_field=None, db_constraint=True, **kw):
        if on_delete is None or not callable(on_delete):
            raise TypeError("ForeignKey.__init__() missing 1 required positional argument: 'on_delete'" if on_delete is None else 'on_delete must be callable.')
        self.on_delete = on_delete
        super().__init__(to, related_name, related_query_name, limit_choices_to, **kw)

    def get_attname(self):
        return '%s_id' % self.name

    def contribute_to_class(self, cls, name):
        self.set_attributes_from_name(name)
        self.model = cls
        cls._meta.add_field(self)
        setattr(cls, self.name, ForwardManyToOneDescriptor(self))
        from .fields import DeferredAttribute
        setattr(cls, self.attname, DeferredAttribute(self))

    def target_field(self):
        return self.remote_field_model()._meta.pk

    def db_type(self):
        t = self.target_field()
        from .fields import AutoFieldMixin
        if isinstance(t, AutoFieldMixin):
            return 'bigint' if t.sql_type in ('bigint',) or type(t).__name__ == 'BigAutoField' else 'integer'
        return t.db_type()

    def column_sql(self):
        s = super().column_sql()
        rm = self.remote_field_model()
        return s + ' REFERENCES "%s" ("%s") DEFERRABLE INITIALLY DEFERRED' % (rm._meta.db_table, rm._meta.pk.column)

    def get_prep_value(self, value):
        if hasattr(value, '_meta'):
            value = value.pk
        return self.target_field().get_prep_value(value)

    def to_python(self, value):
        return self.target_field().to_python(value)

    def from_db_value(self, value):
        return self.target_field().from_db_value(value)

    def get_default(self):
        v = super().get_default()
        if hasattr(v, '_meta'):
            return v.pk
        return v

    def validate(self, value, inst):
        super().validate(value, inst)
        if value is None:
            return
        rm = self.remote_field_model()
        if not rm._base_manager.filter(pk=value).exists():
            from django.core.exceptions import ValidationError
            raise ValidationError(self.error_messages['invalid'], code='invalid', params={'model': rm._meta.verbose_name, 'field': 'id', 'value': value})

    def formfield(self, **kw):
        from django import forms
        d = {'form_class': forms.ModelChoiceField, 'queryset': self.remote_field_model()._default_manager.all()}
        d.update(kw)
        return Field.formfield(self, **d) if False else _fk_formfield(self, d)

    def value_to_json(self, obj):
        return getattr(obj, self.attname)

    def deconstruct_text(self):
        if not isinstance(self.to, str):
            rm = self.to._meta.label_lower
        elif self.to == 'self':
            rm = '%s.%s' % (self.model._meta.app_label, self.model._meta.model_name) if self.model is not None else 'self'
        elif '.' not in self.to:
            rm = '%s.%s' % (self.model._meta.app_label if self.model is not None else '', self.to.lower())
        else:
            rm = self.to.lower()
        args = []
        if self.blank:
            args.append('blank=True')
        if self.null:
            args.append('null=True')
        args.append('on_delete=django.db.models.deletion.%s' % getattr(self.on_delete, '__name__', 'CASCADE'))
        if self.related_name:
            args.append('related_name=%r' % self.related_name)
        args.append('to=%r' % rm)
        return 'models.%s(%s)' % (type(self).__name__, ', '.join(args))


def _fk_formfield(field, d):
    form_class = d.pop('form_class')
    defaults = {'required': not field.blank, 'label': _cap(field.verbose_name), 'help_text': field.help_text}
    if field.has_default():
        defaults['initial'] = field.get_default()
    defaults.update(d)
    return form_class(**defaults)


class OneToOneField(ForeignKey):
    many_to_one = False
    one_to_one = True

    def __init__(self, to, on_delete=None, to_field=None, **kw):
        kw['unique'] = True
        super().__init__(to, on_delete, to_field=to_field, **kw)


class ManyToManyField(RelatedField):
    many_to_many = True
    concrete = False

    def __init__(self, to, related_name=None, related_query_name=None, limit_choices_to=None, symmetrical=None,
                 through=None, through_fields=None, db_table=None, **kw):
        self.through = through
        self._db_table = db_table
        super().__init__(to, related_name, related_query_name, limit_choices_to, **kw)

    def get_attname(self):
        return self.name

    def contribute_to_class(self, cls, name):
        self.set_attributes_from_name(name)
        self.model = cls
        cls._meta.add_field(self, private=False, m2m=True)
        setattr(cls, self.name, ManyToManyDescriptor(self))

    def db_type(self):
        return None

    def column_sql(self):
        return None

    def m2m_db_table(self):
        return self._db_table or '%s_%s' % (self.model._meta.db_table, self.name)

    def m2m_column_name(self):
        n = self.model._meta.model_name
        return ('from_%s_id' if self.remote_field_model() is self.model else '%s_id') % n

    def m2m_reverse_name(self):
        rm = self.remote_field_model()
        n = rm._meta.model_name
        if rm is self.model:
            return 'to_%s_id' % n
        return '%s_id' % n

    def m2m_sql(self):
        rm = self.remote_field_model()
        a = self.m2m_column_name()
        b = self.m2m_reverse_name()
        return 'CREATE TABLE "%s" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "%s" bigint NOT NULL REFERENCES "%s" ("id"), "%s" bigint NOT NULL REFERENCES "%s" ("id"), UNIQUE ("%s", "%s"))' % (
            self.m2m_db_table(), a, self.model._meta.db_table, b, rm._meta.db_table, a, b)

    def value_from_object(self, obj):
        if obj.pk is None:
            return []
        return list(getattr(obj, self.attname).all())

    def formfield(self, **kw):
        from django import forms
        d = {'form_class': forms.ModelMultipleChoiceField, 'queryset': self.remote_field_model()._default_manager.all()}
        d.update(kw)
        return _fk_formfield(self, d)

    def deconstruct_text(self):
        rm = self.to.lower() if isinstance(self.to, str) else self.to._meta.label_lower
        if isinstance(self.to, str) and '.' not in self.to:
            rm = '%s.%s' % (self.model._meta.app_label if self.model is not None else '', self.to.lower())
        args = []
        if self.blank:
            args.append('blank=True')
        if self.related_name:
            args.append('related_name=%r' % self.related_name)
        args.append('to=%r' % rm)
        return 'models.ManyToManyField(%s)' % ', '.join(args)

    def save_form_data(self, instance, data):
        getattr(instance, self.attname).set(data)


# ---------- deskryptory ----------
class ForwardManyToOneDescriptor:
    def __init__(self, field):
        self.field = field

    def __get__(self, instance, cls=None):
        if instance is None:
            return self
        cache = instance._state.fields_cache
        val = getattr(instance, self.field.attname)
        c = cache.get(self.field.name)
        if c is not None and c.pk == val:
            return c
        if val is None:
            if not self.field.null:
                raise self.RelatedObjectDoesNotExist('%s has no %s.' % (type(instance).__name__, self.field.name))
            return None
        rm = self.field.remote_field_model()
        try:
            obj = rm._base_manager.get(pk=val)
        except rm.DoesNotExist:
            raise self.RelatedObjectDoesNotExist('%s has no %s.' % (type(instance).__name__, self.field.name))
        cache[self.field.name] = obj
        return obj

    @property
    def RelatedObjectDoesNotExist(self):
        rm = self.field.remote_field_model()
        return type('RelatedObjectDoesNotExist', (rm.DoesNotExist, AttributeError), {'__module__': self.field.model.__module__})

    def __set__(self, instance, value):
        rm = self.field.remote_field_model()
        if value is not None and not isinstance(value, rm):
            raise ValueError('Cannot assign "%r": "%s.%s" must be a "%s" instance.' % (value, type(instance).__name__, self.field.name, rm._meta.object_name))
        if value is not None and value.pk is None:
            instance._state.unsaved_related[self.field.name] = value
        else:
            instance._state.unsaved_related.pop(self.field.name, None)
        instance.__dict__[self.field.attname] = value.pk if value is not None else None
        if value is None:
            instance._state.fields_cache.pop(self.field.name, None)
        else:
            instance._state.fields_cache[self.field.name] = value


class ReverseOneToOneDescriptor:
    def __init__(self, field):
        self.field = field

    def __get__(self, instance, cls=None):
        if instance is None:
            return self
        try:
            return self.field.model._base_manager.get(**{self.field.name: instance.pk})
        except self.field.model.DoesNotExist:
            raise type('RelatedObjectDoesNotExist', (self.field.model.DoesNotExist, AttributeError), {})(
                '%s has no %s.' % (type(instance).__name__, self.field.rel.get_accessor_name()))


class ReverseManyToOneDescriptor:
    def __init__(self, field):
        self.field = field

    def __get__(self, instance, cls=None):
        if instance is None:
            return self
        from .manager import RelatedManager
        return RelatedManager(self.field, instance)

    def __set__(self, instance, value):
        raise TypeError('Direct assignment to the reverse side of a related set is prohibited. Use %s.set() instead.' % self.field.rel.get_accessor_name())


class ManyToManyDescriptor:
    def __init__(self, field, reverse=False):
        self.field, self.reverse = field, reverse

    def __get__(self, instance, cls=None):
        if instance is None:
            return self
        from .manager import ManyRelatedManager
        return ManyRelatedManager(self.field, instance, self.reverse)

    def __set__(self, instance, value):
        name = self.field.rel.get_accessor_name() if self.reverse else self.field.name
        raise TypeError('Direct assignment to the %s side of a many-to-many set is prohibited. Use %s.set() instead.' % ('reverse' if self.reverse else 'forward', name))
