from django.http import HttpResponse, HttpResponseRedirect, HttpResponsePermanentRedirect, Http404
from django.template import loader


def render(request, template_name, context=None, content_type=None, status=None, using=None):
    content = loader.render_to_string(template_name, context, request, using=using)
    return HttpResponse(content, content_type, status)


def redirect(to, *args, permanent=False, preserve_request=False, **kwargs):
    cls = HttpResponsePermanentRedirect if permanent else HttpResponseRedirect
    return cls(resolve_url(to, *args, **kwargs))


def resolve_url(to, *args, **kwargs):
    if hasattr(to, 'get_absolute_url'):
        return to.get_absolute_url()
    to = str(to) if not isinstance(to, str) and type(to).__name__ == '_Lazy' else to
    if isinstance(to, str) and to.startswith(('./', '../')):
        return to
    from django.urls import reverse, NoReverseMatch
    try:
        return reverse(to, args=args, kwargs=kwargs)
    except NoReverseMatch:
        if callable(to):
            raise
        if '/' not in to and '.' not in to:
            raise
    return to


def _get_queryset(klass):
    if hasattr(klass, '_default_manager'):
        return klass._default_manager.all()
    return klass


def get_object_or_404(klass, *args, **kwargs):
    qs = _get_queryset(klass)
    if not hasattr(qs, 'get'):
        n = klass.__name__ if isinstance(klass, type) else klass.__class__.__name__
        raise ValueError("First argument to get_object_or_404() must be a Model, Manager, or QuerySet, not '%s'." % n)
    try:
        return qs.get(*args, **kwargs)
    except qs.model.DoesNotExist:
        raise Http404('No %s matches the given query.' % qs.model._meta.object_name)


def get_list_or_404(klass, *args, **kwargs):
    qs = _get_queryset(klass)
    obj_list = list(qs.filter(*args, **kwargs))
    if not obj_list:
        raise Http404('No %s matches the given query.' % qs.model._meta.object_name)
    return obj_list
