import copy

from django.core.exceptions import ValidationError, NON_FIELD_ERRORS
from django.utils.html import escape, conditional_escape, format_html
from django.utils.safestring import mark_safe
from .fields import Field, FileField
from .utils import ErrorDict, ErrorList
from .widgets import Media, MultipleHiddenInput, flatatt


def pretty_name(name):
    if not name:
        return ''
    return name.replace('_', ' ').capitalize()


class BoundField:
    def __init__(self, form, field, name):
        self.form, self.field, self.name = form, field, name
        self.html_name = form.add_prefix(name)
        self.html_initial_name = form.add_initial_prefix(name)
        self.label = pretty_name(name) if field.label is None else field.label
        self.help_text = field.help_text or ''

    def __str__(self):
        if self.field.show_hidden_initial:
            return mark_safe(self.as_widget() + self.as_hidden(only_initial=True))
        return self.as_widget()

    def __html__(self):
        return str(self)

    def __iter__(self):
        return iter([])

    def __len__(self):
        return 0

    def __bool__(self):
        return True

    @property
    def subwidgets(self):
        return []

    @property
    def errors(self):
        return self.form.errors.get(self.name, self.form.error_class())

    @property
    def data(self):
        return self.form._widget_data_value(self.field.widget, self.html_name)

    def value(self):
        data = self.initial
        if self.form.is_bound:
            data = self.field.bound_data(self.data, data)
        return self.field.prepare_value(data)

    @property
    def initial(self):
        return self.form.get_initial_for_field(self.field, self.name)

    def build_widget_attrs(self, attrs, widget=None):
        widget = widget or self.field.widget
        attrs = dict(attrs)
        if widget.use_required_attribute(self.initial) and self.field.required and self.form.use_required_attribute:
            attrs['required'] = True
        if self.field.disabled:
            attrs['disabled'] = True
        if self.errors and getattr(widget, 'input_type', None) != 'hidden' and not widget.is_hidden:
            attrs['aria-invalid'] = 'true'
        return attrs

    @property
    def auto_id(self):
        a = self.form.auto_id
        if a and '%s' in str(a):
            return a % self.html_name
        elif a:
            return self.html_name
        return ''

    @property
    def id_for_label(self):
        w = self.field.widget
        idv = w.attrs.get('id') or self.auto_id
        return w.id_for_label(idv)

    def as_widget(self, widget=None, attrs=None, only_initial=False):
        widget = widget or self.field.widget
        if self.field.localize:
            widget.is_localized = True
        attrs = dict(attrs or {})
        attrs = self.build_widget_attrs(attrs, widget)
        if self.auto_id and 'id' not in widget.attrs:
            attrs.setdefault('id', self.html_initial_id if only_initial else self.auto_id)
        if only_initial and self.html_initial_name in self.form.data:
            value = self.form._widget_data_value(self.field.hidden_widget(), self.html_initial_name)
        else:
            value = self.value()
        name = self.html_initial_name if only_initial else self.html_name
        order = ['id']
        out = widget.render(name, value, attrs)
        return mark_safe(out)

    @property
    def html_initial_id(self):
        return self.form.add_initial_prefix(self.auto_id)

    def as_text(self, attrs=None, **kw):
        from .widgets import TextInput
        return self.as_widget(TextInput(), attrs, **kw)

    def as_textarea(self, attrs=None, **kw):
        from .widgets import Textarea
        return self.as_widget(Textarea(), attrs, **kw)

    def as_hidden(self, attrs=None, **kw):
        return self.as_widget(self.field.hidden_widget(), attrs, **kw)

    def label_tag(self, contents=None, attrs=None, label_suffix=None, tag=None):
        contents = contents or self.label
        if label_suffix is None:
            label_suffix = self.field.label_suffix if self.field.label_suffix is not None else self.form.label_suffix
        if label_suffix and contents and str(contents)[-1] not in ':?.!':
            contents = format_html('{}{}', contents, label_suffix)
        widget = self.field.widget
        idv = widget.attrs.get('id') or self.auto_id
        a = dict(attrs or {})
        if idv:
            ifl = widget.id_for_label(idv)
            if ifl:
                a = dict({'for': ifl}, **a)
        if self.field.required and getattr(self.form, 'required_css_class', None):
            a['class'] = (a.get('class', '') + ' ' + self.form.required_css_class).strip()
        return format_html('<{}{}>{}</{}>', tag or 'label', mark_safe(flatatt(a)), contents, tag or 'label')

    def legend_tag(self, contents=None, attrs=None, label_suffix=None):
        return self.label_tag(contents, attrs, label_suffix, tag='legend')

    def css_classes(self, extra_classes=None):
        c = set((extra_classes or '').split())
        if self.errors and getattr(self.form, 'error_css_class', None):
            c.add(self.form.error_css_class)
        if self.field.required and getattr(self.form, 'required_css_class', None):
            c.add(self.form.required_css_class)
        return ' '.join(sorted(c))

    @property
    def is_hidden(self):
        return self.field.widget.is_hidden

    @property
    def widget_type(self):
        import re
        return re.sub(r'widget$|input$', '', type(self.field.widget).__name__.lower())

    @property
    def use_fieldset(self):
        return self.field.widget.use_fieldset


class DeclarativeFieldsMetaclass(type):
    def __new__(mcs, name, bases, attrs):
        declared = [(k, attrs.pop(k)) for k, v in list(attrs.items()) if isinstance(v, Field)]
        new = super().__new__(mcs, name, bases, attrs)
        fields = {}
        for base in reversed(new.__mro__):
            if hasattr(base, 'declared_fields'):
                fields.update(base.declared_fields)
            for attr, v in base.__dict__.items():
                if v is None and attr in fields:
                    fields.pop(attr)
        for k, v in declared:
            fields[k] = v
        new.base_fields = fields
        new.declared_fields = fields
        return new


class BaseForm:
    default_renderer = None
    field_order = None
    prefix = None
    use_required_attribute = True
    template_name_div = 'django/forms/div.html'
    error_css_class = None
    required_css_class = None

    def __init__(self, data=None, files=None, auto_id='id_%s', prefix=None, initial=None, error_class=ErrorList,
                 label_suffix=None, empty_permitted=False, field_order=None, use_required_attribute=None, renderer=None):
        self.is_bound = data is not None or files is not None
        from django.http import MultiValueDict
        self.data = MultiValueDict() if data is None else data
        self.files = MultiValueDict() if files is None else files
        self.auto_id = auto_id
        if prefix is not None:
            self.prefix = prefix
        self.initial = initial or {}
        self.error_class = error_class
        self.label_suffix = label_suffix if label_suffix is not None else ':'
        self.empty_permitted = empty_permitted
        self._errors = None
        self.fields = copy.deepcopy(self.base_fields)
        self._bound_fields_cache = {}
        self.order_fields(self.field_order if field_order is None else field_order)
        if use_required_attribute is not None:
            self.use_required_attribute = use_required_attribute

    def order_fields(self, order):
        if order is None:
            return
        fields = {}
        for k in order:
            try:
                fields[k] = self.fields.pop(k)
            except KeyError:
                pass
        fields.update(self.fields)
        self.fields = fields

    def __repr__(self):
        if self._errors is None:
            is_valid = 'Unknown'
        else:
            is_valid = self.is_bound and not self._errors
        return '<%s bound=%s, valid=%s, fields=(%s)>' % (type(self).__name__, self.is_bound, is_valid, ';'.join(self.fields))

    def __iter__(self):
        for name in self.fields:
            yield self[name]

    def __getitem__(self, name):
        try:
            field = self.fields[name]
        except KeyError:
            raise KeyError("Key '%s' not found in '%s'. Choices are: %s." % (name, type(self).__name__, ', '.join(sorted(self.fields))))
        if name not in self._bound_fields_cache:
            self._bound_fields_cache[name] = field.get_bound_field(self, name)
        return self._bound_fields_cache[name]

    @property
    def errors(self):
        if self._errors is None:
            self.full_clean()
        return self._errors

    def is_valid(self):
        return self.is_bound and not self.errors

    def add_prefix(self, name):
        return '%s-%s' % (self.prefix, name) if self.prefix else name

    def add_initial_prefix(self, name):
        return 'initial-%s' % self.add_prefix(name)

    def _widget_data_value(self, widget, html_name):
        return widget.value_from_datadict(self.data, self.files, html_name)

    def get_initial_for_field(self, field, name):
        v = self.initial.get(name, field.initial)
        if callable(v):
            v = v()
        import datetime
        if isinstance(v, (datetime.datetime, datetime.time)) and not field.widget.supports_microseconds:
            v = v.replace(microsecond=0)
        return v

    def non_field_errors(self):
        return self.errors.get(NON_FIELD_ERRORS, self.error_class(error_class='nonfield'))

    def add_error(self, field, error):
        if not isinstance(error, ValidationError):
            error = ValidationError(error)
        if hasattr(error, 'error_dict'):
            if field is not None:
                raise TypeError("The argument `field` must be `None` when the `error` argument contains errors for multiple fields.")
            error = error.error_dict
        else:
            error = {field or NON_FIELD_ERRORS: error.error_list}
        for f, lst in error.items():
            if f not in self.errors:
                if f != NON_FIELD_ERRORS and f not in self.fields:
                    raise ValueError("'%s' has no field named '%s'." % (type(self).__name__, f))
                self._errors[f] = self.error_class(error_class='nonfield') if f == NON_FIELD_ERRORS else self.error_class()
            self._errors[f].extend(lst)
            if f in self.cleaned_data:
                del self.cleaned_data[f]

    def has_error(self, field, code=None):
        errs = self.errors.get(field)
        if not errs:
            return False
        if code is None:
            return True
        return any(getattr(e, 'code', None) == code for e in list.__iter__(errs))

    def full_clean(self):
        self._errors = ErrorDict()
        if not self.is_bound:
            return
        self.cleaned_data = {}
        if self.empty_permitted and not self.has_changed():
            return
        self._clean_fields()
        self._clean_form()
        self._post_clean()

    def _clean_fields(self):
        for name, bf in ((n, self[n]) for n in self.fields):
            field = bf.field
            value = bf.initial if field.disabled else bf.data
            try:
                if isinstance(field, FileField):
                    value = field.clean(value, bf.initial)
                else:
                    value = field.clean(value)
                self.cleaned_data[name] = value
                if hasattr(self, 'clean_%s' % name):
                    value = getattr(self, 'clean_%s' % name)()
                    self.cleaned_data[name] = value
            except ValidationError as e:
                self.add_error(name, e)

    def _clean_form(self):
        try:
            cd = self.clean()
        except ValidationError as e:
            self.add_error(None, e)
        else:
            if cd is not None:
                self.cleaned_data = cd

    def _post_clean(self):
        pass

    def clean(self):
        return self.cleaned_data

    def has_changed(self):
        return bool(self.changed_data)

    @property
    def changed_data(self):
        out = []
        for name, f in self.fields.items():
            bf = self[name]
            if f.has_changed(bf.initial, bf.data):
                out.append(name)
        return out

    @property
    def media(self):
        return Media()

    def is_multipart(self):
        return any(f.widget.needs_multipart_form for f in self.fields.values())

    def hidden_fields(self):
        return [f for f in self if f.is_hidden]

    def visible_fields(self):
        return [f for f in self if not f.is_hidden]

    # ---- renderowanie ----
    def _row_parts(self, bf):
        errors = bf.errors
        help_ = '<span class="helptext"%s>%s</span>' % ((' id="%s_helptext"' % bf.auto_id) if bf.auto_id else '', bf.help_text) if bf.help_text else ''
        return errors, help_

    def as_div(self):
        rows, hidden = [], []
        top = list(self.non_field_errors())
        for bf in self:
            if bf.is_hidden:
                hidden.append(str(bf))
                for e in bf.errors:
                    top.append('(Hidden field %s) %s' % (bf.name, e))
                continue
            errors, help_ = self._row_parts(bf)
            cls = bf.css_classes()
            cattr = ' class="%s"' % cls if cls else ''
            if bf.use_fieldset:
                row = '<div%s>\n  <fieldset>\n    %s\n    %s%s\n    %s\n  </fieldset>\n</div>' % (cattr, bf.legend_tag(), help_, str(errors), bf)
            else:
                row = '<div%s>\n    %s\n%s%s\n%s\n</div>' % (cattr, bf.label_tag() if bf.label else '', help_, str(errors), bf)
            rows.append(row)
        out = ''
        if top:
            out += str(self.error_class(top, error_class='nonfield'))
        out += '\n'.join(rows)
        if hidden:
            if rows:
                out = out[:-len('</div>')] + ''.join(hidden) + '</div>'
            else:
                out += ''.join(hidden)
        return mark_safe(out)

    def as_p(self):
        rows, hidden = [], []
        top = list(self.non_field_errors())
        for bf in self:
            if bf.is_hidden:
                hidden.append(str(bf))
                continue
            errors, help_ = self._row_parts(bf)
            e = str(errors)
            rows.append(('%s\n' % e if e else '') + '<p>\n    %s\n    %s\n    %s\n</p>' % (bf.label_tag() if bf.label else '', bf, help_))
        out = (str(self.error_class(top, error_class='nonfield')) + '\n' if top else '') + '\n'.join(rows) + ''.join(hidden)
        return mark_safe(out)

    def as_ul(self):
        rows = []
        for bf in self:
            if bf.is_hidden:
                rows.append(str(bf))
                continue
            errors, help_ = self._row_parts(bf)
            rows.append('<li>%s%s %s%s</li>' % (str(errors), bf.label_tag() if bf.label else '', bf, help_))
        return mark_safe('\n'.join(rows))

    def as_table(self):
        rows = []
        for bf in self:
            if bf.is_hidden:
                rows.append(str(bf))
                continue
            errors, help_ = self._row_parts(bf)
            rows.append('<tr>\n    <th>%s</th>\n    <td>\n      %s\n      %s\n      %s\n    </td>\n  </tr>' % (bf.label_tag() if bf.label else '', str(errors), bf, help_ and '<br>' + help_))
        return mark_safe('\n'.join(rows))

    def render(self, template_name=None, context=None, renderer=None):
        return self.as_div()

    def __str__(self):
        return self.as_div()

    def __html__(self):
        return self.as_div()


class Form(BaseForm, metaclass=DeclarativeFieldsMetaclass):
    pass
