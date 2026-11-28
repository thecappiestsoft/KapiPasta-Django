from django.core.exceptions import ImproperlyConfigured
from django.core.paginator import Paginator, InvalidPage
from django.http import Http404
from .base import ContextMixin, TemplateResponseMixin, View


class MultipleObjectMixin(ContextMixin):
    allow_empty = True
    queryset = None
    model = None
    paginate_by = None
    paginate_orphans = 0
    context_object_name = None
    paginator_class = Paginator
    page_kwarg = 'page'
    ordering = None

    def get_queryset(self):
        if self.queryset is not None:
            qs = self.queryset
            if hasattr(qs, '_clone'):
                qs = qs.all()
        elif self.model is not None:
            qs = self.model._default_manager.all()
        else:
            raise ImproperlyConfigured('%(cls)s is missing a QuerySet. Define %(cls)s.model, %(cls)s.queryset, or override %(cls)s.get_queryset().' % {'cls': type(self).__name__})
        ordering = self.get_ordering()
        if ordering:
            if isinstance(ordering, str):
                ordering = (ordering,)
            qs = qs.order_by(*ordering)
        return qs

    def get_ordering(self):
        return self.ordering

    def paginate_queryset(self, queryset, page_size):
        paginator = self.paginator_class(queryset, page_size, orphans=self.paginate_orphans, allow_empty_first_page=self.allow_empty)
        page = self.kwargs.get(self.page_kwarg) or self.request.GET.get(self.page_kwarg) or 1
        try:
            n = int(page)
        except ValueError:
            if page == 'last':
                n = paginator.num_pages
            else:
                raise Http404('Page is not “last”, nor can it be converted to an int.')
        try:
            p = paginator.page(n)
            return paginator, p, p.object_list, p.has_other_pages()
        except InvalidPage as e:
            raise Http404('Invalid page (%(page_number)s): %(message)s' % {'page_number': n, 'message': str(e)})

    def get_paginate_by(self, queryset):
        return self.paginate_by

    def get_context_object_name(self, object_list):
        if self.context_object_name:
            return self.context_object_name
        if hasattr(object_list, 'model'):
            return '%s_list' % object_list.model._meta.model_name
        return None

    def get_context_data(self, *, object_list=None, **kwargs):
        qs = object_list if object_list is not None else self.object_list
        page_size = self.get_paginate_by(qs)
        name = self.get_context_object_name(qs)
        if page_size:
            paginator, page, qs, is_paginated = self.paginate_queryset(qs, page_size)
            ctx = {'paginator': paginator, 'page_obj': page, 'is_paginated': is_paginated, 'object_list': qs}
        else:
            ctx = {'paginator': None, 'page_obj': None, 'is_paginated': False, 'object_list': qs}
        if name is not None:
            ctx[name] = qs
        ctx.update(kwargs)
        return super().get_context_data(**ctx)


class BaseListView(MultipleObjectMixin, View):
    def get(self, request, *args, **kwargs):
        self.object_list = self.get_queryset()
        if not self.allow_empty and not self.object_list:
            raise Http404('Empty list and “%s.allow_empty” is False.' % type(self).__name__)
        return self.render_to_response(self.get_context_data())


class MultipleObjectTemplateResponseMixin(TemplateResponseMixin):
    template_name_suffix = '_list'

    def get_template_names(self):
        try:
            names = super().get_template_names()
        except ImproperlyConfigured:
            names = []
        if hasattr(self.object_list, 'model'):
            o = self.object_list.model._meta
            names.append('%s/%s%s.html' % (o.app_label, o.model_name, self.template_name_suffix))
        elif not names:
            raise ImproperlyConfigured("%s requires either a 'template_name' attribute or a get_queryset() method that returns a QuerySet." % type(self).__name__)
        return names


class ListView(MultipleObjectTemplateResponseMixin, BaseListView):
    pass
