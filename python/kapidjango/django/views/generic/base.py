from django.core.exceptions import ImproperlyConfigured
from django.http import HttpResponse, HttpResponseNotAllowed, HttpResponseRedirect, HttpResponsePermanentRedirect, HttpResponseGone


class ContextMixin:
    extra_context = None

    def get_context_data(self, **kwargs):
        kwargs.setdefault('view', self)
        if self.extra_context is not None:
            kwargs.update(self.extra_context)
        return kwargs


class View:
    http_method_names = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'trace']

    def __init__(self, **kwargs):
        for k, v in kwargs.items():
            setattr(self, k, v)

    @classmethod
    def as_view(cls, **initkwargs):
        for key in initkwargs:
            if key in cls.http_method_names:
                raise TypeError('The method name %s is not accepted as a keyword argument to %s().' % (key, cls.__name__))
            if not hasattr(cls, key):
                raise TypeError('%s() received an invalid keyword %r. as_view only accepts arguments that are already attributes of the class.' % (cls.__name__, key))

        def view(request, *args, **kwargs):
            self = cls(**initkwargs)
            self.setup(request, *args, **kwargs)
            if not hasattr(self, 'request'):
                raise AttributeError("%s instance has no 'request' attribute. Did you override setup() and forget to call super()?" % cls.__name__)
            return self.dispatch(request, *args, **kwargs)

        view.view_class = cls
        view.view_initkwargs = initkwargs
        view.__doc__ = cls.__doc__
        view.__module__ = cls.__module__
        view.__name__ = cls.__name__
        view.__qualname__ = cls.__qualname__
        view.__dict__.update(cls.dispatch.__dict__)
        return view

    def setup(self, request, *args, **kwargs):
        if hasattr(self, 'get') and not hasattr(self, 'head'):
            self.head = self.get
        self.request = request
        self.args = args
        self.kwargs = kwargs

    def dispatch(self, request, *args, **kwargs):
        if request.method.lower() in self.http_method_names:
            handler = getattr(self, request.method.lower(), self.http_method_not_allowed)
        else:
            handler = self.http_method_not_allowed
        return handler(request, *args, **kwargs)

    def http_method_not_allowed(self, request, *args, **kwargs):
        return HttpResponseNotAllowed(self._allowed_methods())

    def options(self, request, *args, **kwargs):
        r = HttpResponse()
        r.headers['Allow'] = ', '.join(self._allowed_methods())
        r.headers['Content-Length'] = '0'
        return r

    def _allowed_methods(self):
        return [m.upper() for m in self.http_method_names if hasattr(self, m)]


class TemplateResponseMixin:
    template_name = None
    template_engine = None
    response_class = None
    content_type = None

    def render_to_response(self, context, **response_kwargs):
        from django.shortcuts import render
        names = self.get_template_names()
        from django.template.loader import select_template
        from django.http import HttpResponse
        t = select_template(names)
        r = HttpResponse(t.render(context, self.request), content_type=self.content_type, **response_kwargs)
        r.template_name = names
        r.context_data = context
        return r

    def get_template_names(self):
        if self.template_name is None:
            raise ImproperlyConfigured("TemplateResponseMixin requires either a definition of 'template_name' or an implementation of 'get_template_names()'")
        return [self.template_name]


class TemplateView(TemplateResponseMixin, ContextMixin, View):
    def get(self, request, *args, **kwargs):
        context = self.get_context_data(**kwargs)
        return self.render_to_response(context)


class RedirectView(View):
    permanent = False
    url = None
    pattern_name = None
    query_string = False

    def get_redirect_url(self, *args, **kwargs):
        if self.url:
            url = self.url % kwargs
        elif self.pattern_name:
            from django.urls import reverse
            url = reverse(self.pattern_name, args=args, kwargs=kwargs)
        else:
            return None
        qs = self.request.META.get('QUERY_STRING', '')
        if qs and self.query_string:
            url = '%s?%s' % (url, qs)
        return url

    def get(self, request, *args, **kwargs):
        url = self.get_redirect_url(*args, **kwargs)
        if url:
            return HttpResponsePermanentRedirect(url) if self.permanent else HttpResponseRedirect(url)
        return HttpResponseGone()

    head = options = post = delete = put = patch = get
