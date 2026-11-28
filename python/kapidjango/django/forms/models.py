from django.core.exceptions import ValidationError, ImproperlyConfigured, NON_FIELD_ERRORS, FieldError
from django.utils.translation import gettext
from .fields import ChoiceField, Field
from .forms import BaseForm, DeclarativeFieldsMetaclass
from .widgets import Select, SelectMultiple, HiddenInput, MultipleHiddenInput

ALL_FIELDS = '__all__'


def fields_for_model(model, fields=None, exclude=None, widgets=None, labels=None, help_texts=None, error_messages=None,
                     field_classes=None, formfield_callback=None, localized_fields=None):
    out = {}
    opts = model._meta
    ignored = []
    for f in sorted(opts.concrete_fields + opts.many_to_many):
        if not getattr(f, 'editable', True):
            if fields is not None and f.name in fields and (exclude is None or f.name not in exclude):
                raise FieldError("'%s' cannot be specified for %s model form as it is a non-editable field" % (f.name, model.__name__))
            continue
        if f.primary_key and getattr(f, 'auto_created', False) or (f.primary_key and type(f).__name__ in ('AutoField', 'BigAutoField')):
            continue
        if fields is not None and f.name not in fields:
            continue
        if exclude and f.name in exclude:
            continue
        kw = {}
        if widgets and f.name in widgets:
            kw['widget'] = widgets[f.name]
        if labels and f.name in labels:
            kw['label'] = labels[f.name]
        if help_texts and f.name in help_texts:
            kw['help_text'] = help_texts[f.name]
        if error_messages and f.name in error_messages:
            kw['error_messages'] = error_messages[f.name]
        if field_classes and f.name in field_classes:
            kw['form_class'] = field_classes[f.name]
        if formfield_callback is not None:
            ff = formfield_callback(f, **kw)
        else:
            ff = f.formfield(**kw)
        if ff:
            out[f.name] = ff
    if fields:
        missing = [n for n in fields if n not in out and n not in ignored]
        ordered = {n: out[n] for n in fields if n in out}
        return ordered, missing
    return out, []


class ModelFormOptions:
    def __init__(self, options=None):
        self.model = getattr(options, 'model', None)
        self.fields = getattr(options, 'fields', None)
        self.exclude = getattr(options, 'exclude', None)
        self.widgets = getattr(options, 'widgets', None)
        self.labels = getattr(options, 'labels', None)
        self.help_texts = getattr(options, 'help_texts', None)
        self.error_messages = getattr(options, 'error_messages', None)
        self.field_classes = getattr(options, 'field_classes', None)
        self.localized_fields = getattr(options, 'localized_fields', None)
        if isinstance(self.fields, str) and self.fields != ALL_FIELDS:
            raise TypeError('%s.Meta.fields cannot be a string. Did you mean to type: (%r,)?' % ('ModelForm', self.fields))


class ModelFormMetaclass(DeclarativeFieldsMetaclass):
    def __new__(mcs, name, bases, attrs):
        new = super().__new__(mcs, name, bases, attrs)
        if bases == (BaseModelForm,):
            return new
        opts = new._meta = ModelFormOptions(getattr(new, 'Meta', None))
        if opts.model:
            if opts.fields is None and opts.exclude is None:
                raise ImproperlyConfigured("Creating a ModelForm without either the 'fields' attribute or the 'exclude' attribute is prohibited; form %s needs updating." % name)
            if opts.fields == ALL_FIELDS:
                opts.fields = None
            fields, missing = fields_for_model(opts.model, opts.fields, opts.exclude, opts.widgets, opts.labels,
                                               opts.help_texts, opts.error_messages, opts.field_classes)
            missing = [m for m in missing if m not in new.declared_fields]
            if missing:
                raise FieldError('Unknown field(s) (%s) specified for %s' % (', '.join(missing), opts.model.__name__))
            fields.update(new.declared_fields)
            new.base_fields = fields
        else:
            new.base_fields = new.declared_fields
        return new


def model_to_dict(instance, fields=None, exclude=None):
    opts = instance._meta
    data = {}
    for f in opts.concrete_fields + opts.many_to_many:
        if not getattr(f, 'editable', False):
            continue
        if fields is not None and f.name not in fields:
            continue
        if exclude and f.name in exclude:
            continue
        data[f.name] = f.value_from_object(instance)
    return data


def construct_instance(form, instance, fields=None, exclude=None):
    opts = instance._meta
    cd = form.cleaned_data
    file_fields = []
    for f in opts.concrete_fields:
        if not f.editable or f.primary_key and type(f).__name__ in ('AutoField', 'BigAutoField') or f.name not in cd:
            continue
        if fields is not None and f.name not in fields:
            continue
        if exclude and f.name in exclude:
            continue
        if f.has_default() and form[f.name].field.widget.value_omitted_from_data(form.data, form.files, form.add_prefix(f.name)) and cd.get(f.name) in form[f.name].field.empty_values:
            continue
        if hasattr(f, 'attr_class'):
            file_fields.append(f)
        else:
            v = cd[f.name]
            if f.is_relation:
                setattr(instance, f.name, v)
            else:
                setattr(instance, f.attname, v)
    for f in file_fields:
        v = cd[f.name]
        if v is False:
            setattr(instance, f.attname, None)
        elif v:
            setattr(instance, f.attname, v)
    return instance


class BaseModelForm(BaseForm):
    def __init__(self, data=None, files=None, auto_id='id_%s', prefix=None, initial=None, error_class=None,
                 label_suffix=None, empty_permitted=False, instance=None, use_required_attribute=None, renderer=None):
        opts = self._meta
        if opts.model is None:
            raise ValueError('ModelForm has no model class specified.')
        if instance is None:
            self.instance = opts.model()
            object_data = {}
        else:
            self.instance = instance
            object_data = model_to_dict(instance, opts.fields, opts.exclude)
        if initial is not None:
            object_data.update(initial)
        from .utils import ErrorList
        super().__init__(data, files, auto_id, prefix, object_data, error_class or ErrorList, label_suffix, empty_permitted,
                         use_required_attribute=use_required_attribute, renderer=renderer)
        for f in self.fields.values():
            qs = getattr(f, 'queryset', None)
            if qs is not None:
                f.queryset = qs.all()

    def _get_validation_exclusions(self):
        excl = set()
        for f in self.instance._meta.concrete_fields:
            if f.name not in self.fields:
                excl.add(f.name)
            elif self._meta.fields and f.name not in self._meta.fields:
                excl.add(f.name)
            elif f.name in self._errors:
                excl.add(f.name)
            else:
                ff = self.fields[f.name]
                v = self.cleaned_data.get(f.name)
                if not f.blank and not ff.required and v in ff.empty_values:
                    excl.add(f.name)
        return excl

    def clean(self):
        self._validate_unique = True
        return self.cleaned_data

    def _update_errors(self, errors):
        opts = self._meta
        ed = errors.error_dict if hasattr(errors, 'error_dict') else {NON_FIELD_ERRORS: errors.error_list}
        for f, msgs in ed.items():
            if f == NON_FIELD_ERRORS or f in self.fields:
                key = f
            else:
                key = NON_FIELD_ERRORS
            if opts.error_messages and f in opts.error_messages:
                ems = opts.error_messages[f]
                for m in msgs:
                    if m.code in ems:
                        m.message = ems[m.code]
            self.add_error(None if key == NON_FIELD_ERRORS else key, ValidationError(msgs))

    def _post_clean(self):
        exclude = self._get_validation_exclusions()
        try:
            self.instance = construct_instance(self, self.instance, self._meta.fields, self._meta.exclude)
        except ValidationError as e:
            self._update_errors(e)
        try:
            self.instance.full_clean(exclude=exclude, validate_unique=False)
        except ValidationError as e:
            self._update_errors(e)
        if getattr(self, '_validate_unique', False):
            self.validate_unique()

    def validate_unique(self):
        try:
            self.instance.validate_unique(exclude=self._get_validation_exclusions())
        except ValidationError as e:
            self._update_errors(e)

    def _save_m2m(self):
        cd = self.cleaned_data
        for f in self.instance._meta.many_to_many:
            if f.name not in cd:
                continue
            if self._meta.fields and f.name not in self._meta.fields:
                continue
            if self._meta.exclude and f.name in self._meta.exclude:
                continue
            f.save_form_data(self.instance, cd[f.name])

    def save(self, commit=True):
        if self.errors:
            raise ValueError("The %s could not be %s because the data didn't validate." % (
                self.instance._meta.object_name, 'created' if self.instance._state.adding else 'changed'))
        if commit:
            self.instance.save()
            self._save_m2m()
        else:
            self.save_m2m = self._save_m2m
        return self.instance

    save.alters_data = True


class ModelForm(BaseModelForm, metaclass=ModelFormMetaclass):
    pass


def modelform_factory(model, form=ModelForm, fields=None, exclude=None, **kw):
    attrs = {'model': model}
    if fields is not None:
        attrs['fields'] = fields
    if exclude is not None:
        attrs['exclude'] = exclude
    for k in ('widgets', 'labels', 'help_texts', 'error_messages'):
        if kw.get(k):
            attrs[k] = kw[k]
    Meta = type('Meta', (getattr(form, 'Meta', object),), attrs)
    return type(form)(model.__name__ + 'Form', (form,), {'Meta': Meta})


class ModelChoiceIterator:
    def __init__(self, field):
        self.field = field

    def __iter__(self):
        if self.field.empty_label is not None:
            yield ('', self.field.empty_label)
        for o in self.field.queryset:
            yield (o.pk, self.field.label_from_instance(o))

    def __len__(self):
        return self.field.queryset.count() + (1 if self.field.empty_label is not None else 0)


class ModelChoiceField(ChoiceField):
    default_error_messages = {'invalid_choice': 'Select a valid choice. That choice is not one of the available choices.'}
    iterator = ModelChoiceIterator

    def __init__(self, queryset, *, empty_label='---------', required=True, widget=None, label=None, initial=None,
                 help_text='', to_field_name=None, limit_choices_to=None, blank=False, **kw):
        if required and initial is not None:
            self.empty_label = None
        else:
            self.empty_label = empty_label
        Field.__init__(self, required=required, widget=widget, label=label, initial=initial, help_text=help_text, **kw)
        self.to_field_name = to_field_name
        self.queryset = queryset

    @property
    def queryset(self):
        return self._queryset

    @queryset.setter
    def queryset(self, qs):
        self._queryset = None if qs is None else qs.all()
        self.widget.choices = self.iterator(self)

    @property
    def choices(self):
        return list(self.iterator(self)) if self._queryset is not None else []

    @choices.setter
    def choices(self, v):
        pass

    def __deepcopy__(self, memo):
        r = Field.__deepcopy__(self, memo)
        if self._queryset is not None:
            r._queryset = self._queryset.all()
        r.widget.choices = r.iterator(r)
        return r

    def label_from_instance(self, obj):
        return str(obj)

    def prepare_value(self, value):
        if hasattr(value, '_meta'):
            return value.serializable_value(self.to_field_name) if self.to_field_name else value.pk
        return value

    def to_python(self, value):
        if value in self.empty_values:
            return None
        try:
            key = self.to_field_name or 'pk'
            if hasattr(value, '_meta'):
                value = getattr(value, key)
            return self.queryset.get(**{key: value})
        except (ValueError, TypeError, self.queryset.model.DoesNotExist):
            raise ValidationError(gettext(self.error_messages['invalid_choice']), code='invalid_choice', params={'value': value})

    def validate(self, value):
        return Field.validate(self, value)

    def has_changed(self, initial, data):
        i = self.prepare_value(initial)
        d = data
        return str(i if i is not None else '') != str(d if d is not None else '')


class ModelMultipleChoiceField(ModelChoiceField):
    widget = SelectMultiple
    hidden_widget = MultipleHiddenInput
    default_error_messages = {'invalid_list': 'Enter a list of values.',
                              'invalid_choice': 'Select a valid choice. %(value)s is not one of the available choices.',
                              'invalid_pk_value': '“%(pk)s” is not a valid value.'}

    def __init__(self, queryset, **kw):
        super().__init__(queryset, empty_label=None, **kw)

    def to_python(self, value):
        if not value:
            return []
        return list(self._check_values(value))

    def clean(self, value):
        value = self.prepare_value(value)
        if self.required and not value:
            raise ValidationError(gettext('This field is required.'), code='required')
        if not self.required and not value:
            return self.queryset.none()
        if not isinstance(value, (list, tuple)):
            raise ValidationError(self.error_messages['invalid_list'], code='invalid_list')
        qs = self._check_values(value)
        self.run_validators(value)
        return qs

    def _check_values(self, value):
        key = self.to_field_name or 'pk'
        vals = []
        for v in value:
            try:
                self.queryset.filter(**{key: v})
            except (ValueError, TypeError):
                raise ValidationError(self.error_messages['invalid_pk_value'], code='invalid_pk_value', params={'pk': v})
            vals.append(v)
        qs = self.queryset.filter(**{'%s__in' % key: vals})
        found = {str(getattr(o, key)) for o in qs}
        for v in vals:
            if str(v) not in found:
                raise ValidationError(gettext(self.error_messages['invalid_choice']), code='invalid_choice', params={'value': v})
        return qs

    def prepare_value(self, value):
        if hasattr(value, '__iter__') and not isinstance(value, str) and not hasattr(value, '_meta'):
            return [super(ModelMultipleChoiceField, self).prepare_value(v) for v in value]
        return super().prepare_value(value)

    def has_changed(self, initial, data):
        i = {str(x) for x in self.prepare_value(initial or [])}
        d = {str(x) for x in (data or [])}
        return i != d
