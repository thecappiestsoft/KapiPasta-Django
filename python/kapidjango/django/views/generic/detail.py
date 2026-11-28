from django.core.exceptions import ImproperlyConfigured
from django.http import Http404
from .base import ContextMixin, TemplateResponseMixin, View


class SingleObjectMixin(ContextMixin):
    model = None
    queryset = None
    slug_field = 'slug'
    context_object_name = None
    slug_url_kwarg = 'slug'
    pk_url_kwarg = 'pk'
    query_pk_and_slug = False

    def get_object(self, queryset=None):
        if queryset is None:
            queryset = self.get_queryset()
        pk = self.kwargs.get(self.pk_url_kwarg)
        slug = self.kwargs.get(self.slug_url_kwarg)
        if pk is not None:
            queryset = queryset.filter(pk=pk)
        if slug is not None and (pk is None or self.query_pk_and_slug):
            queryset = queryset.filter(**{self.get_slug_field(): slug})
        if pk is None and slug is None:
            raise AttributeError('Generic detail view %s must be called with either an object pk or a slug in the URLconf.' % type(self).__name__)
        try:
            return queryset.get()
        except queryset.model.DoesNotExist:
            raise Http404('No %(verbose_name)s found matching the query' % {'verbose_name': queryset.model._meta.verbose_name})

    def get_queryset(self):
        if self.queryset is None:
            if self.model:
                return self.model._default_manager.all()
            raise ImproperlyConfigured('%(cls)s is missing a QuerySet. Define %(cls)s.model, %(cls)s.queryset, or override %(cls)s.get_queryset().' % {'cls': type(self).__name__})
        return self.queryset.all()

    def get_slug_field(self):
        return self.slug_field

    def get_context_object_name(self, obj):
        if self.context_object_name:
            return self.context_object_name
        if hasattr(obj, '_meta'):
            return obj._meta.model_name
        return None

    def get_context_data(self, **kwargs):
        ctx = {}
        if getattr(self, 'object', None):
            ctx['object'] = self.object
            n = self.get_context_object_name(self.object)
            if n:
                ctx[n] = self.object
        ctx.update(kwargs)
        return super().get_context_data(**ctx)


class BaseDetailView(SingleObjectMixin, View):
    def get(self, request, *args, **kwargs):
        self.object = self.get_object()
        return self.render_to_response(self.get_context_data(object=self.object))


class SingleObjectTemplateResponseMixin(TemplateResponseMixin):
    template_name_field = None
    template_name_suffix = '_detail'

    def get_template_names(self):
        try:
            names = super().get_template_names()
        except ImproperlyConfigured:
            names = []
            obj = getattr(self, 'object', None)
            if obj is not None and hasattr(obj, '_meta'):
                o = obj._meta
            elif getattr(self, 'model', None) is not None:
                o = self.model._meta
            else:
                o = None
            if o is not None:
                names.append('%s/%s%s.html' % (o.app_label, o.model_name, self.template_name_suffix))
            if not names:
                raise
        return names


class DetailView(SingleObjectTemplateResponseMixin, BaseDetailView):
    pass
