import copy
import datetime

from django.utils.html import escape, format_html
from django.utils.safestring import mark_safe


def flatatt(attrs):
    out = []
    for k, v in attrs.items():
        if v is True:
            out.append(' %s' % k)
        elif v is False or v is None:
            continue
        else:
            out.append(' %s="%s"' % (k, escape(v)))
    return ''.join(out)


class Media:
    def __init__(self, *a, **k):
        pass

    def __str__(self):
        return ''


class Widget:
    input_type = None
    is_hidden = False
    needs_multipart_form = False
    is_required = False
    supports_microseconds = True
    use_fieldset = False

    def __init__(self, attrs=None):
        self.attrs = {} if attrs is None else dict(attrs)

    def __deepcopy__(self, memo):
        o = copy.copy(self)
        o.attrs = dict(self.attrs)
        memo[id(self)] = o
        return o

    @property
    def media(self):
        return Media()

    def format_value(self, value):
        if value == '' or value is None:
            return None
        from django.utils.formats import localize
        if isinstance(value, (datetime.date, datetime.datetime, datetime.time)):
            return str(value) if not isinstance(value, datetime.datetime) else value.strftime('%Y-%m-%d %H:%M:%S')
        return str(value)

    def build_attrs(self, base, extra=None):
        a = dict(base)
        a.update(extra or {})
        return a

    def get_context(self, name, value, attrs):
        return {'name': name, 'value': self.format_value(value), 'attrs': self.build_attrs(self.attrs, attrs)}

    def render(self, name, value, attrs=None, renderer=None):
        raise NotImplementedError

    def value_from_datadict(self, data, files, name):
        return data.get(name)

    def value_omitted_from_data(self, data, files, name):
        return name not in data

    def id_for_label(self, id_):
        return id_

    def use_required_attribute(self, initial):
        return not self.is_hidden


class Input(Widget):
    template_name = 'input'

    def __init__(self, attrs=None):
        if attrs is not None:
            attrs = dict(attrs)
            self.input_type = attrs.pop('type', self.input_type)
        super().__init__(attrs)

    def render(self, name, value, attrs=None, renderer=None):
        c = self.get_context(name, value, attrs)
        a = {'type': self.input_type, 'name': name}
        if c['value'] is not None:
            a['value'] = c['value']
        a.update(c['attrs'])
        if 'type' in c['attrs']:
            a['type'] = c['attrs']['type']
        # kolejność atrybutów jak w Django: type, name, value, potem attrs
        order = {'type': 0, 'name': 1, 'value': 2}
        a = dict(sorted(a.items(), key=lambda kv: order.get(kv[0], 3)))
        return mark_safe('<input%s>' % flatatt(a))


class TextInput(Input):
    input_type = 'text'


class NumberInput(Input):
    input_type = 'number'


class EmailInput(Input):
    input_type = 'email'


class URLInput(Input):
    input_type = 'url'


class SearchInput(Input):
    input_type = 'search'


class TelInput(Input):
    input_type = 'tel'


class ColorInput(Input):
    input_type = 'color'


class PasswordInput(Input):
    input_type = 'password'

    def __init__(self, attrs=None, render_value=False):
        super().__init__(attrs)
        self.render_value = render_value

    def get_context(self, name, value, attrs):
        if not self.render_value:
            value = None
        return super().get_context(name, value, attrs)


class HiddenInput(Input):
    input_type = 'hidden'
    is_hidden = True


class MultipleHiddenInput(HiddenInput):
    def value_from_datadict(self, data, files, name):
        return data.getlist(name) if hasattr(data, 'getlist') else data.get(name)


class FileInput(Input):
    input_type = 'file'
    needs_multipart_form = True

    def format_value(self, value):
        return None

    def value_from_datadict(self, data, files, name):
        return files.get(name)

    def value_omitted_from_data(self, data, files, name):
        return name not in files

    def use_required_attribute(self, initial):
        return super().use_required_attribute(initial) and not initial


FILE_INPUT_CONTRADICTION = object()


class ClearableFileInput(FileInput):
    clear_checkbox_label = 'Clear'

    def render(self, name, value, attrs=None, renderer=None):
        inp = super().render(name, value, attrs)
        if value and hasattr(value, 'url'):
            return mark_safe('Currently: <a href="%s">%s</a>\n<br>\nChange:\n%s' % (escape(value.url), escape(value), inp))
        return inp

    def value_from_datadict(self, data, files, name):
        upload = super().value_from_datadict(data, files, name)
        if not self.is_required and data.get(name + '-clear'):
            if upload:
                return FILE_INPUT_CONTRADICTION
            return False
        return upload


class DateInput(Input):
    input_type = 'text'
    format_key = 'DATE_INPUT_FORMATS'

    def __init__(self, attrs=None, format=None):
        super().__init__(attrs)
        self.format = format

    def format_value(self, value):
        if isinstance(value, datetime.date):
            return value.strftime(self.format or ('%Y-%m-%d' if self.input_type == 'date' else _dfmt()))
        return super().format_value(value)


def _dfmt():
    from django.utils.formats import lang
    return '%d.%m.%Y' if lang() == 'pl' else '%Y-%m-%d'


class DateTimeInput(DateInput):
    def format_value(self, value):
        if isinstance(value, datetime.datetime):
            return value.strftime(self.format or ('%Y-%m-%dT%H:%M' if self.input_type == 'datetime-local' else (_dfmt() + ' %H:%M:%S')))
        return super().format_value(value)


class TimeInput(DateInput):
    def format_value(self, value):
        if isinstance(value, datetime.time):
            return value.strftime(self.format or '%H:%M:%S')
        return super().format_value(value)


class Textarea(Widget):
    def __init__(self, attrs=None):
        default = {'cols': '40', 'rows': '10'}
        if attrs:
            default.update(attrs)
        super().__init__(default)

    def render(self, name, value, attrs=None, renderer=None):
        c = self.get_context(name, value, attrs)
        a = {'name': name}
        a.update(c['attrs'])
        return mark_safe('<textarea%s>\n%s</textarea>' % (flatatt(a), escape(c['value'] or '')))


class CheckboxInput(Input):
    input_type = 'checkbox'

    def __init__(self, attrs=None, check_test=None):
        super().__init__(attrs)
        self.check_test = check_test or (lambda v: not (v is False or v is None or v == ''))

    def format_value(self, value):
        if value is True or value is False or value is None or value == '':
            return None
        return str(value)

    def get_context(self, name, value, attrs):
        if self.check_test(value):
            attrs = dict(attrs or {})
            attrs['checked'] = True
        return super().get_context(name, value, attrs)

    def value_from_datadict(self, data, files, name):
        if name not in data:
            return False
        v = data.get(name)
        values = {'true': True, 'false': False}
        if isinstance(v, str):
            v = values.get(v.lower(), v)
        return bool(v)

    def value_omitted_from_data(self, data, files, name):
        return False


class ChoiceWidget(Widget):
    allow_multiple_selected = False
    option_inherits_attrs = False

    def __init__(self, attrs=None, choices=()):
        super().__init__(attrs)
        self.choices = list(choices) if isinstance(choices, (list, tuple)) else choices

    def __deepcopy__(self, memo):
        o = super().__deepcopy__(memo)
        o.choices = copy.copy(self.choices) if isinstance(self.choices, list) else self.choices
        return o

    def format_value(self, value):
        if value is None and self.allow_multiple_selected:
            return []
        if not isinstance(value, (tuple, list)):
            value = [value]
        return [str(v) if v is not None else '' for v in value]

    def _opts(self, value):
        sel = set(self.format_value(value))
        for k, label in self.choices:
            if isinstance(label, (list, tuple)):
                for k2, l2 in label:
                    yield str(k2) if k2 is not None else '', l2, (str(k2) in sel)
            else:
                ks = str(k) if k is not None else ''
                yield ks, label, ks in sel

    def value_from_datadict(self, data, files, name):
        if self.allow_multiple_selected:
            try:
                return data.getlist(name)
            except AttributeError:
                return data.get(name)
        return data.get(name)


class Select(ChoiceWidget):
    def render(self, name, value, attrs=None, renderer=None):
        a = {'name': name}
        a.update(self.build_attrs(self.attrs, attrs))
        if self.allow_multiple_selected:
            a['multiple'] = True
        opts = []
        chosen = False
        for k, label, sel in self._opts(value):
            if sel and (self.allow_multiple_selected or not chosen):
                chosen = True
                opts.append('  <option value="%s" selected>%s</option>' % (escape(k), escape(label)))
            else:
                opts.append('  <option value="%s">%s</option>' % (escape(k), escape(label)))
        return mark_safe('<select%s>\n%s\n\n</select>' % (flatatt(a), '\n\n'.join(opts)))

    def use_required_attribute(self, initial):
        if not super().use_required_attribute(initial):
            return False
        if self.allow_multiple_selected:
            return True
        first = next(iter(self.choices), None)
        return first is not None and (first[0] is None or first[0] == '')


class NullBooleanSelect(Select):
    def __init__(self, attrs=None):
        super().__init__(attrs, (('unknown', 'Unknown'), ('true', 'Yes'), ('false', 'No')))

    def format_value(self, value):
        return [{True: 'true', False: 'false', 'true': 'true', 'false': 'false', '2': 'true', '3': 'false'}.get(value, 'unknown')]

    def value_from_datadict(self, data, files, name):
        v = data.get(name)
        return {True: True, 'True': True, 'False': False, False: False, 'true': True, 'false': False, '2': True, '3': False}.get(v)


class SelectMultiple(Select):
    allow_multiple_selected = True

    def value_omitted_from_data(self, data, files, name):
        return False


class RadioSelect(ChoiceWidget):
    input_type = 'radio'
    use_fieldset = True

    def render(self, name, value, attrs=None, renderer=None):
        a = self.build_attrs(self.attrs, attrs)
        base_id = a.pop('id', None)
        a.pop('required', None) if False else None
        rows = []
        for i, (k, label, sel) in enumerate(self._opts(value)):
            ia = {'type': self.input_type, 'name': name, 'value': k}
            ia.update({x: y for x, y in a.items()})
            if base_id:
                ia['id'] = '%s_%d' % (base_id, i)
            if sel:
                ia['checked'] = True
            lab = (' for="%s_%d"' % (base_id, i)) if base_id else ''
            rows.append('<div>\n    <label%s><input%s>\n %s</label>\n\n</div>' % (lab, flatatt(ia), escape(label)))
        idattr = ' id="%s"' % base_id if base_id else ''
        return mark_safe('<div%s>\n%s\n</div>' % (idattr, '\n'.join(rows)))

    def id_for_label(self, id_, index=None):
        return '' if index is None else '%s_%s' % (id_, index)


class CheckboxSelectMultiple(RadioSelect):
    allow_multiple_selected = True
    input_type = 'checkbox'

    def use_required_attribute(self, initial):
        return False

    def value_omitted_from_data(self, data, files, name):
        return False


class SplitDateTimeWidget(Widget):
    pass


class SelectDateWidget(Widget):
    pass
