from django.utils.html import escape
from django.utils.safestring import mark_safe


class ErrorList(list):
    def __init__(self, initlist=None, error_class=None, renderer=None, field_id=None):
        super().__init__(initlist or [])
        self.error_class = 'errorlist' if error_class is None else 'errorlist %s' % error_class

    def as_data(self):
        from django.core.exceptions import ValidationError
        return ValidationError(list(list.__iter__(self))).error_list

    def get_json_data(self, escape_html=False):
        out = []
        for e in self.as_data():
            m = e.messages[0] if hasattr(e, 'messages') else str(e)
            out.append({'message': escape(m) if escape_html else m, 'code': e.code or ''})
        return out

    def as_json(self, escape_html=False):
        import json
        return json.dumps(self.get_json_data(escape_html))

    def _msgs(self):
        out = []
        for e in list.__iter__(self):
            if hasattr(e, 'messages'):
                out.extend(e.messages)
            else:
                out.append(str(e))
        return out

    def as_ul(self):
        if not self:
            return ''
        return mark_safe('<ul class="%s">%s</ul>' % (self.error_class, ''.join('<li>%s</li>' % escape(m) for m in self._msgs())))

    def as_text(self):
        return '\n'.join('* %s' % m for m in self._msgs())

    def __str__(self):
        return self.as_ul()

    def __html__(self):
        return self.as_ul()

    def __contains__(self, item):
        return item in self._msgs()

    def __eq__(self, other):
        return self._msgs() == list(other)

    def __getitem__(self, i):
        v = list.__getitem__(self, i)
        if hasattr(v, 'messages'):
            return v.messages[0]
        return v

    def __iter__(self):
        return iter(self._msgs())

    def __repr__(self):
        return repr(self._msgs())


class ErrorDict(dict):
    def __init__(self, *a, renderer=None, **k):
        super().__init__(*a, **k)

    def as_data(self):
        return {f: e.as_data() for f, e in self.items()}

    def get_json_data(self, escape_html=False):
        return {f: e.get_json_data(escape_html) for f, e in self.items()}

    def as_json(self, escape_html=False):
        import json
        return json.dumps(self.get_json_data(escape_html))

    def as_ul(self):
        if not self:
            return ''
        return mark_safe('<ul class="errorlist">%s</ul>' % ''.join('<li>%s%s</li>' % (f, e.as_ul()) for f, e in self.items()))

    def as_text(self):
        out = []
        for f, e in self.items():
            out.append('* %s' % f)
            out.append('\n'.join('  * %s' % m for m in e))
        return '\n'.join(out)

    def __str__(self):
        return self.as_ul()

    def __html__(self):
        return self.as_ul()


def flatatt(attrs):
    from .widgets import flatatt as f
    return f(attrs)
