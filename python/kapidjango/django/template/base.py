"""Język szablonów Django (DTL) – podzbiór: zmienne, filtry, tagi if/for/block/extends/include/url/csrf_token/static/with…"""
import re

from django.utils.safestring import SafeData, mark_safe
from django.utils.html import conditional_escape


class TemplateSyntaxError(Exception):
    pass


class TemplateDoesNotExist(Exception):
    def __init__(self, msg, tried=None, backend=None, chain=None):
        super().__init__(msg)
        self.tried = tried or []


class VariableDoesNotExist(Exception):
    pass


TAG_RE = re.compile(r'({%.*?%}|{{.*?}}|{#.*?#})', re.S)


class Token:
    def __init__(self, kind, contents, line):
        self.kind, self.contents, self.lineno = kind, contents, line

    def split_contents(self):
        return smart_split(self.contents)


def smart_split(s):
    out = []
    for m in re.finditer(r'''((?:[^\s'"]*(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')[^\s'"]*)+|\S+)''', s):
        out.append(m.group(0))
    return out


def tokenize(src):
    toks = []
    line = 1
    for i, bit in enumerate(TAG_RE.split(src)):
        if bit:
            if i % 2 == 0:
                toks.append(Token('text', bit, line))
            elif bit.startswith('{{'):
                toks.append(Token('var', bit[2:-2].strip(), line))
            elif bit.startswith('{%'):
                toks.append(Token('block', bit[2:-2].strip(), line))
            else:
                toks.append(Token('comment', '', line))
        line += bit.count('\n')
    return toks


class Context:
    def __init__(self, d=None, autoescape=True):
        self.dicts = [{'True': True, 'False': False, 'None': None}, dict(d or {})]
        self.autoescape = autoescape
        self.render_context = [{}]
        self.template = None
        self.request = None

    def push(self, d=None, **kw):
        n = dict(d or {})
        n.update(kw)
        self.dicts.append(n)
        return _Pop(self)

    def pop(self):
        return self.dicts.pop()

    def __getitem__(self, k):
        for d in reversed(self.dicts):
            if k in d:
                return d[k]
        raise KeyError(k)

    def __setitem__(self, k, v):
        self.dicts[-1][k] = v

    def __contains__(self, k):
        return any(k in d for d in self.dicts)

    def get(self, k, default=None):
        try:
            return self[k]
        except KeyError:
            return default

    def flatten(self):
        out = {}
        for d in self.dicts:
            out.update(d)
        return out

    def update(self, d):
        self.dicts.append(dict(d))
        return _Pop(self)


class _Pop:
    def __init__(self, c):
        self.c = c

    def __enter__(self):
        return self.c

    def __exit__(self, *a):
        self.c.pop()


class RequestContext(Context):
    def __init__(self, request, d=None, **kw):
        super().__init__(d, **kw)
        self.request = request


# ---------- zmienne i filtry ----------
_NUM = re.compile(r'^-?\d+(\.\d+)?$')


class Variable:
    def __init__(self, var):
        self.var = var
        self.literal = None
        self.lookups = None
        self.translate = False
        if _NUM.match(var):
            self.literal = float(var) if '.' in var else int(var)
        elif len(var) >= 2 and var[0] == var[-1] and var[0] in '"\'':
            self.literal = mark_safe(var[1:-1].encode().decode('unicode_escape') if '\\' in var else var[1:-1])
        elif var.startswith('_(') and var.endswith(')'):
            self.literal = mark_safe(var[3:-2])
        else:
            if var.startswith('_') or '._' in var:
                raise TemplateSyntaxError("Variables and attributes may not begin with underscores: '%s'" % var)
            self.lookups = var.split('.')

    def resolve(self, context):
        if self.lookups is None:
            return self.literal
        cur = context
        for i, bit in enumerate(self.lookups):
            try:
                if i == 0:
                    cur = context[bit]
                else:
                    cur = _lookup(cur, bit)
            except (KeyError, AttributeError, IndexError, TypeError, ValueError, VariableDoesNotExist):
                raise VariableDoesNotExist(self.var)
            except Exception as e:
                if getattr(e, 'silent_variable_failure', False):
                    raise VariableDoesNotExist(self.var)
                raise
            if callable(cur) and not isinstance(cur, type):
                if getattr(cur, 'do_not_call_in_templates', False):
                    pass
                elif getattr(cur, 'alters_data', False):
                    cur = ''
                else:
                    try:
                        cur = cur()
                    except TypeError:
                        cur = ''
                    except Exception as e:
                        if getattr(e, 'silent_variable_failure', False):
                            raise VariableDoesNotExist(self.var)
                        raise
        return cur


def _lookup(cur, bit):
    try:
        return cur[bit]
    except (TypeError, KeyError, AttributeError, IndexError, ValueError):
        pass
    if hasattr(cur, bit) or not bit.lstrip('-').isdigit():
        return getattr(cur, bit)
    return cur[int(bit)]


class FilterExpression:
    def __init__(self, token, parser):
        self.token = token
        parts = _split_filters(token)
        v0 = parts[0].strip()
        if v0 and v0[0] not in '\'"' and not v0.startswith('_('):
            import re as _re
            m = _re.match(r'-?[\w.]+', v0)
            if not m or m.end() != len(v0):
                rest = v0[m.end():] if m else v0
                raise TemplateSyntaxError("Could not parse the remainder: '%s' from '%s'" % (rest, token))
        self.var = Variable(v0) if v0 else None
        if self.var is None:
            raise TemplateSyntaxError("Empty variable tag")
        self.filters = []
        for p in parts[1:]:
            if ':' in p:
                name, arg = p.split(':', 1)
                arg = Variable(arg.strip())
            else:
                name, arg = p, None
            name = name.strip()
            f = parser.find_filter(name)
            self.filters.append((f, arg))

    def resolve(self, context, ignore_failures=False):
        try:
            obj = self.var.resolve(context)
        except VariableDoesNotExist:
            obj = None if ignore_failures else ''
        for f, arg in self.filters:
            a = []
            if arg is not None:
                try:
                    a = [arg.resolve(context)]
                except VariableDoesNotExist:
                    a = ['']
            if getattr(f, 'needs_autoescape', False):
                obj = f(obj, *a, autoescape=context.autoescape)
            else:
                was_safe = isinstance(obj, SafeData)
                obj = f(obj, *a)
                if was_safe and getattr(f, 'is_safe', False) and isinstance(obj, str):
                    obj = mark_safe(obj)
        return obj


def _split_filters(s):
    parts, cur, q = [], '', None
    for ch in s:
        if q:
            cur += ch
            if ch == q:
                q = None
        elif ch in '"\'':
            q = ch
            cur += ch
        elif ch == '|':
            parts.append(cur)
            cur = ''
        else:
            cur += ch
    parts.append(cur)
    return parts


def render_value(value, context):
    if value is None:
        value = 'None'
    if isinstance(value, bool):
        value = str(value)
    if context.autoescape:
        if hasattr(value, '__html__'):
            return str(value.__html__())
        return str(conditional_escape(_s(value)))
    return _s(value)


def _s(v):
    from django.utils.formats import localize
    return localize(v)


# ---------- węzły ----------
class Node:
    token = None
    child_nodelists = ('nodelist',)

    def render(self, context):
        return ''

    def get_nodes_by_type(self, t):
        out = [self] if isinstance(self, t) else []
        for a in self.child_nodelists:
            nl = getattr(self, a, None)
            if nl:
                out.extend(nl.get_nodes_by_type(t))
        return out


class NodeList(list):
    def render(self, context):
        out = []
        for n in self:
            try:
                out.append(str(n.render(context)))
            except Exception as e:
                if not hasattr(e, 'template_debug') and getattr(n, 'token', None) is not None:
                    e.template_debug = {'name': getattr(n, 'origin', None), 'line': n.token.lineno}
                raise
        return mark_safe(''.join(out))

    def get_nodes_by_type(self, t):
        out = []
        for n in self:
            out.extend(n.get_nodes_by_type(t))
        return out


class TextNode(Node):
    def __init__(self, s):
        self.s = s

    def render(self, context):
        return self.s


class VariableNode(Node):
    def __init__(self, fe):
        self.fe = fe

    def render(self, context):
        return render_value(self.fe.resolve(context), context)


class Parser:
    def __init__(self, tokens, libraries=None, origin=None):
        from .defaulttags import register as T
        from .defaultfilters import register as F
        self.tokens = list(reversed(tokens))
        self.tags = dict(T.tags)
        self.filters = dict(F.filters)
        self.libraries = libraries or {}
        self.origin = origin
        self.extra = {}

    def parse(self, parse_until=None):
        try:
            return self._parse(parse_until)
        except TemplateSyntaxError as e:
            if not hasattr(e, 'template_debug'):
                tok = getattr(self, '_cur', None)
                e.template_debug = {'name': self.origin, 'line': tok.lineno if tok else 1}
            raise

    def _parse(self, parse_until=None):
        nl = NodeList()
        while self.tokens:
            tok = self.tokens.pop()
            self._cur = tok
            if tok.kind == 'text':
                nl.append(TextNode(tok.contents))
            elif tok.kind == 'var':
                if not tok.contents:
                    raise TemplateSyntaxError('Empty variable tag on line %d' % tok.lineno)
                n = VariableNode(FilterExpression(tok.contents, self))
                n.token = tok
                n.origin = self.origin
                nl.append(n)
            elif tok.kind == 'block':
                cmd = tok.contents.split()[0] if tok.contents else ''
                if parse_until and cmd in parse_until:
                    self.tokens.append(tok)
                    return nl
                if not cmd:
                    raise TemplateSyntaxError('Empty block tag on line %d' % tok.lineno)
                if cmd not in self.tags:
                    if parse_until:
                        raise TemplateSyntaxError("Invalid block tag on line %d: '%s', expected %s. Did you forget to register or load this tag?" % (tok.lineno, cmd, ' or '.join("'%s'" % p for p in parse_until)))
                    raise TemplateSyntaxError("Invalid block tag on line %d: '%s'. Did you forget to register or load this tag?" % (tok.lineno, cmd))
                n = self.tags[cmd](self, tok)
                n.token = tok
                n.origin = self.origin
                self._cur = tok
                nl.append(n)
        if parse_until:
            e = TemplateSyntaxError('Unclosed tag%s. Looking for one of: %s.' % (self._ctx(), ', '.join(parse_until)))
            if getattr(self, '_open', None) is not None:
                e.template_debug = {'name': self.origin, 'line': self._open.lineno}
            raise e
        return nl

    def _ctx(self):
        return " on line %d: '%s'" % (self._open.lineno, self._open.contents.split()[0]) if getattr(self, '_open', None) else ''

    def next_token(self):
        return self.tokens.pop()

    def delete_first_token(self):
        self.tokens.pop()

    def skip_past(self, end):
        while self.tokens:
            t = self.tokens.pop()
            if t.kind == 'block' and t.contents == end:
                return
        raise TemplateSyntaxError('Unclosed tag, expected %s' % end)

    def compile_filter(self, s):
        return FilterExpression(s, self)

    def find_filter(self, name):
        if name in self.filters:
            return self.filters[name]
        raise TemplateSyntaxError("Invalid filter: '%s'" % name)

    def add_library(self, lib):
        self.tags.update(lib.tags)
        self.filters.update(lib.filters)


class Template:
    def __init__(self, template_string, origin=None, name=None, engine=None):
        from .engine import Engine
        self.engine = engine or Engine.get_default()
        self.source = str(template_string)
        self.name = name
        self.origin = origin
        p = Parser(tokenize(self.source), origin=origin)
        p.engine = self.engine
        p.template_name = name
        self.nodelist = p.parse()

    def render(self, context=None, request=None):
        if context is None:
            context = Context()
        elif isinstance(context, dict):
            context = Context(context)
        if request is not None:
            context.request = request
        old = context.template
        if old is None:
            context.template = self
        from . import signals
        signals.rendered(self, context)
        try:
            return self.nodelist.render(context)
        finally:
            if old is None:
                context.template = None

    def __repr__(self):
        return '<Template %r>' % (self.name or self.source[:20])
