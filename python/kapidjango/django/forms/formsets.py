from .forms import Form
from .fields import IntegerField
from .widgets import HiddenInput


class ManagementForm(Form):
    TOTAL_FORMS = IntegerField(widget=HiddenInput)
    INITIAL_FORMS = IntegerField(widget=HiddenInput)
    MIN_NUM_FORMS = IntegerField(required=False, widget=HiddenInput)
    MAX_NUM_FORMS = IntegerField(required=False, widget=HiddenInput)


class BaseFormSet:
    def __init__(self, data=None, files=None, auto_id='id_%s', prefix=None, initial=None):
        self.is_bound = data is not None
        self.data, self.files = data or {}, files or {}
        self.prefix = prefix or 'form'
        self.initial = initial or []
        self.auto_id = auto_id

    @property
    def management_form(self):
        if self.is_bound:
            return ManagementForm(self.data, prefix=self.prefix)
        return ManagementForm(prefix=self.prefix, initial={'TOTAL_FORMS': self.total_form_count(), 'INITIAL_FORMS': len(self.initial), 'MIN_NUM_FORMS': 0, 'MAX_NUM_FORMS': 1000})

    def total_form_count(self):
        if self.is_bound:
            return int(self.data.get('%s-TOTAL_FORMS' % self.prefix, 0))
        return len(self.initial) + self.extra

    @property
    def forms(self):
        out = []
        for i in range(self.total_form_count()):
            kw = {'prefix': '%s-%d' % (self.prefix, i), 'auto_id': self.auto_id}
            if self.is_bound:
                kw['data'] = self.data
                kw['files'] = self.files
            if i < len(self.initial):
                kw['initial'] = self.initial[i]
            if i >= len(self.initial):
                kw['empty_permitted'] = True
            out.append(self.form(**kw))
        return out

    def __iter__(self):
        return iter(self.forms)

    def is_valid(self):
        return self.is_bound and all(f.is_valid() for f in self.forms)

    @property
    def cleaned_data(self):
        return [f.cleaned_data for f in self.forms]

    @property
    def errors(self):
        return [f.errors for f in self.forms]


def formset_factory(form, formset=BaseFormSet, extra=1, can_order=False, can_delete=False, max_num=None, min_num=None, validate_max=False, validate_min=False, absolute_max=None):
    return type(form.__name__ + 'FormSet', (formset,), {'form': form, 'extra': extra})
