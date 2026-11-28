class ModelAdmin:
    list_display = ('__str__',)
    list_display_links = ()
    list_filter = ()
    list_select_related = False
    list_per_page = 100
    list_max_show_all = 200
    list_editable = ()
    search_fields = ()
    search_help_text = None
    date_hierarchy = None
    save_as = False
    save_on_top = False
    ordering = None
    fields = None
    exclude = None
    fieldsets = None
    form = None
    readonly_fields = ()
    prepopulated_fields = {}
    inlines = []
    actions = []
    empty_value_display = '-'
    raw_id_fields = ()
    filter_horizontal = ()
    autocomplete_fields = ()

    def __init__(self, model, admin_site):
        self.model, self.admin_site = model, admin_site
        self.opts = model._meta

    def __str__(self):
        return '%s.%s' % (self.opts.app_label, type(self).__name__)

    def get_queryset(self, request):
        qs = self.model._default_manager.get_queryset()
        if self.ordering:
            qs = qs.order_by(*self.ordering)
        return qs

    def get_search_results(self, request, queryset, search_term):
        if not search_term or not self.search_fields:
            return queryset, False
        from django.db.models import Q
        q = Q()
        for term in search_term.split():
            sub = Q()
            for f in self.search_fields:
                if f.startswith('^'):
                    sub |= Q(**{f[1:] + '__istartswith': term})
                elif f.startswith('='):
                    sub |= Q(**{f[1:] + '__iexact': term})
                else:
                    sub |= Q(**{f + '__icontains': term})
            q &= sub
        return queryset.filter(q), False

    def has_view_permission(self, request, obj=None):
        o = self.opts
        return request.user.has_perm('%s.view_%s' % (o.app_label, o.model_name)) or self.has_change_permission(request, obj)

    def has_add_permission(self, request):
        return request.user.has_perm('%s.add_%s' % (self.opts.app_label, self.opts.model_name))

    def has_change_permission(self, request, obj=None):
        return request.user.has_perm('%s.change_%s' % (self.opts.app_label, self.opts.model_name))

    def has_delete_permission(self, request, obj=None):
        return request.user.has_perm('%s.delete_%s' % (self.opts.app_label, self.opts.model_name))

    def has_module_permission(self, request):
        return request.user.has_module_perms(self.opts.app_label)

    def get_form(self, request, obj=None, **kw):
        from django.forms.models import modelform_factory
        from django import forms
        exclude = list(self.exclude or []) + list(self.readonly_fields)
        fields = self.fields
        if self.fieldsets:
            fields = [f for _, opts in self.fieldsets for f in opts.get('fields', ())]
        base = self.form or forms.ModelForm
        if fields is None and not exclude:
            return modelform_factory(self.model, form=base, fields='__all__')
        if fields is None:
            return modelform_factory(self.model, form=base, exclude=exclude)
        return modelform_factory(self.model, form=base, fields=[f for f in fields if f not in self.readonly_fields])

    def save_model(self, request, obj, form, change):
        obj.save()

    def delete_model(self, request, obj):
        obj.delete()

    def get_list_display(self, request):
        return self.list_display

    def get_readonly_fields(self, request, obj=None):
        return self.readonly_fields

    def message_user(self, request, message, level=20, extra_tags='', fail_silently=False):
        from django.contrib import messages
        messages.add_message(request, level, message, extra_tags, fail_silently=True)


class InlineModelAdmin:
    model = None
    extra = 3
    fk_name = None


class TabularInline(InlineModelAdmin):
    pass


class StackedInline(InlineModelAdmin):
    pass


def display(function=None, *, boolean=None, ordering=None, description=None, empty_value=None):
    def dec(f):
        if boolean is not None:
            f.boolean = boolean
        if ordering is not None:
            f.admin_order_field = ordering
        if description is not None:
            f.short_description = description
        if empty_value is not None:
            f.empty_value_display = empty_value
        return f
    return dec if function is None else dec(function)


def action(function=None, *, permissions=None, description=None):
    def dec(f):
        if description is not None:
            f.short_description = description
        return f
    return dec if function is None else dec(function)
