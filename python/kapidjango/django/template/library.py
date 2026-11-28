import functools
import inspect

from django.utils.safestring import mark_safe


class InvalidTemplateLibrary(Exception):
    pass


class Library:
    """template.Library() – rejestrowanie własnych filtrów i tagów (templatetags)."""

    def __init__(self):
        self.filters = {}
        self.tags = {}

    def tag(self, name=None, compile_function=None):
        if name is None and compile_function is None:
            return self.tag
        if callable(name) and compile_function is None:
            self.tags[name.__name__] = name
            return name
        if compile_function is None:
            def dec(f):
                return self.tag(name, f)
            return dec
        self.tags[name] = compile_function
        return compile_function

    def filter(self, name=None, filter_func=None, **flags):
        if name is None and filter_func is None:
            def dec(f):
                return self.filter(f.__name__, f, **flags)
            return dec
        if callable(name) and filter_func is None:
            return self.filter(name.__name__, name, **flags)
        if filter_func is None:
            def dec(f):
                return self.filter(name, f, **flags)
            return dec
        for k in ('is_safe', 'needs_autoescape', 'expects_localtime'):
            if k in flags:
                setattr(filter_func, k, flags[k])
        self.filters[name] = filter_func
        return filter_func

    def simple_tag(self, func=None, takes_context=None, name=None):
        def dec(f):
            from .base import Node, TemplateSyntaxError

            nm = name or f.__name__

            def compile_fn(parser, token):
                bits = token.split_contents()[1:]
                target = None
                if len(bits) >= 2 and bits[-2] == 'as':
                    target = bits[-1]
                    bits = bits[:-2]
                args, kwargs = [], {}
                for b in bits:
                    if '=' in b and not b.startswith(('"', "'")):
                        k, v = b.split('=', 1)
                        kwargs[k] = parser.compile_filter(v)
                    else:
                        args.append(parser.compile_filter(b))
                return SimpleNode(f, takes_context, args, kwargs, target)

            class SimpleNode(Node):
                def __init__(self, fn, tc, args, kwargs, target):
                    self.fn, self.tc, self.args, self.kwargs, self.target = fn, tc, args, kwargs, target

                def render(self, context):
                    a = [x.resolve(context) for x in self.args]
                    k = {n: v.resolve(context) for n, v in self.kwargs.items()}
                    if self.tc:
                        a = [context] + a
                    out = self.fn(*a, **k)
                    if self.target:
                        context[self.target] = out
                        return ''
                    from .base import render_value
                    return render_value(out, context)

            self.tags[nm] = compile_fn
            return f
        if func is None:
            return dec
        if callable(func):
            return dec(func)
        raise ValueError('Invalid arguments provided to simple_tag')

    def inclusion_tag(self, filename, takes_context=False, name=None):
        def dec(f):
            from .base import Node

            nm = name or f.__name__

            def compile_fn(parser, token):
                bits = token.split_contents()[1:]
                return IncNode([parser.compile_filter(b) for b in bits])

            class IncNode(Node):
                def __init__(self, args):
                    self.args = args

                def render(self, context):
                    a = [x.resolve(context) for x in self.args]
                    if takes_context:
                        a = [context] + a
                    d = f(*a)
                    from .loader import get_template
                    t = get_template(filename)
                    with context.push(d):
                        return t.template.nodelist.render(context) if hasattr(t, 'template') else t.render(d)
            self.tags[nm] = compile_fn
            return f
        return dec
