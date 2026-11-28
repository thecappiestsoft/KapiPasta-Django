from .base import TemplateDoesNotExist, Context, RequestContext
from .engine import Engine


class BackendTemplate:
    """Szablon zwracany przez get_template(): render(context: dict, request=None)."""

    def __init__(self, template):
        self.template = template
        self.origin = template.origin
        self.name = template.name

    def render(self, context=None, request=None):
        return self.template.render(make_context(context, request, self.template.engine))


def make_context(context, request=None, engine=None):
    if context is not None and not isinstance(context, dict):
        raise TypeError('context must be a dict rather than %s.' % context.__class__.__name__)
    if request is None:
        return Context(context or {})
    c = RequestContext(request)
    procs = (engine or Engine.get_default()).context_processors
    from importlib import import_module
    builtin = {}
    builtin['csrf_token'] = _csrf(request)
    for p in procs:
        mod, fn = p.rsplit('.', 1)
        try:
            f = getattr(import_module(mod), fn)
        except (ImportError, AttributeError):
            from django.core.exceptions import ImproperlyConfigured
            raise ImproperlyConfigured("Context processor '%s' could not be imported." % p)
        builtin.update(f(request) or {})
    c.dicts.insert(1, builtin)
    c.dicts[-1].update(context or {})
    return c


class _LazyToken:
    def __init__(self, request):
        self.request = request
        self.v = None

    def __str__(self):
        if self.v is None:
            from django.middleware.csrf import get_token
            try:
                self.v = get_token(self.request)
            except Exception:
                self.v = 'NOTPROVIDED'
        return self.v

    __html__ = __str__

    def __eq__(self, o):
        return str(self) == str(o)

    def __hash__(self):
        return hash(str(self))

    def __bool__(self):
        return True


def _csrf(request):
    return _LazyToken(request)


def get_template(name, using=None):
    return BackendTemplate(Engine.get_default().get_template(name))


def select_template(names, using=None):
    if isinstance(names, str):
        raise TypeError('select_template() takes an iterable of template names but got a string: %r. Use get_template() if you want to load a single template by name.' % names)
    tried = []
    for n in names:
        try:
            return get_template(n)
        except TemplateDoesNotExist as e:
            tried.extend(e.tried)
    raise TemplateDoesNotExist(', '.join(names), tried=tried)


def render_to_string(template_name, context=None, request=None, using=None):
    if isinstance(template_name, (list, tuple)):
        t = select_template(template_name)
    else:
        t = get_template(template_name)
    return t.render(context, request)
