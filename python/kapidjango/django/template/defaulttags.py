import datetime

from django.utils.html import escape
from django.utils.safestring import mark_safe
from .base import Node, NodeList, TemplateSyntaxError, VariableDoesNotExist, render_value, TextNode
from .library import Library

register = Library()


def _parse_body(parser, token, ends):
    parser._open = token
    nl = parser.parse(ends)
    return nl


# ---------- if ----------
class _Lit:
    def __init__(self, fe):
        self.fe = fe

    def eval(self, ctx):
        return self.fe.resolve(ctx, ignore_failures=True)


class _Op:
    def __init__(self, op, a, b=None):
        self.op, self.a, self.b = op, a, b

    def eval(self, ctx):
        op = self.op
        try:
            if op == 'or':
                return self.a.eval(ctx) or self.b.eval(ctx)
            if op == 'and':
                return self.a.eval(ctx) and self.b.eval(ctx)
            if op == 'not':
                return not self.a.eval(ctx)
            x, y = self.a.eval(ctx), self.b.eval(ctx)
            if op == 'in':
                return x in y
            if op == 'not in':
                return x not in y
            if op == 'is':
                return x is y
            if op == 'is not':
                return x is not y
            if op == '==':
                return x == y
            if op == '!=':
                return x != y
            if op == '>':
                return x > y
            if op == '>=':
                return x >= y
            if op == '<':
                return x < y
            if op == '<=':
                return x <= y
        except Exception:
            return False


_CMP = ('==', '!=', '>', '>=', '<', '<=', 'in', 'not in', 'is', 'is not')


class IfParser:
    def __init__(self, parser, tokens):
        merged = []
        i = 0
        while i < len(tokens):
            t = tokens[i]
            if t == 'is' and i + 1 < len(tokens) and tokens[i + 1] == 'not':
                merged.append('is not')
                i += 2
                continue
            if t == 'not' and i + 1 < len(tokens) and tokens[i + 1] == 'in':
                merged.append('not in')
                i += 2
                continue
            if t == '=':
                raise TemplateSyntaxError("Could not parse the remainder: '=' from '='")
            merged.append(t)
            i += 1
        self.t = merged
        self.i = 0
        self.parser = parser

    def peek(self):
        return self.t[self.i] if self.i < len(self.t) else None

    def take(self):
        v = self.peek()
        self.i += 1
        return v

    def parse(self):
        e = self.p_or()
        if self.peek() is not None:
            raise TemplateSyntaxError("Unused '%s' at end of if expression." % self.peek())
        return e

    def p_or(self):
        a = self.p_and()
        while self.peek() == 'or':
            self.take()
            a = _Op('or', a, self.p_and())
        return a

    def p_and(self):
        a = self.p_not()
        while self.peek() == 'and':
            self.take()
            a = _Op('and', a, self.p_not())
        return a

    def p_not(self):
        if self.peek() == 'not':
            self.take()
            return _Op('not', self.p_not())
        return self.p_cmp()

    def p_cmp(self):
        a = self.p_atom()
        if self.peek() in _CMP:
            op = self.take()
            b = self.p_atom()
            return _Op(op, a, b)
        return a

    def p_atom(self):
        t = self.take()
        if t is None:
            raise TemplateSyntaxError('Unexpected end of expression in if tag.')
        if t in ('and', 'or') or t in _CMP:
            raise TemplateSyntaxError("Not expecting '%s' in this position in if tag." % t)
        return _Lit(self.parser.compile_filter(t))


class IfNode(Node):
    def __init__(self, conds):
        self.conds = conds

    def render(self, ctx):
        for cond, nl in self.conds:
            if cond is None or cond.eval(ctx):
                return nl.render(ctx)
        return ''

    def get_nodes_by_type(self, t):
        out = [self] if isinstance(self, t) else []
        for _, nl in self.conds:
            out.extend(nl.get_nodes_by_type(t))
        return out


@register.tag('if')
def do_if(parser, token):
    bits = token.split_contents()[1:]
    if not bits:
        raise TemplateSyntaxError("'if' statement requires an argument")
    cond = IfParser(parser, bits).parse()
    nl = _parse_body(parser, token, ('elif', 'else', 'endif'))
    conds = [(cond, nl)]
    tok = parser.next_token()
    while tok.contents.startswith('elif'):
        c = IfParser(parser, tok.split_contents()[1:]).parse()
        nl = _parse_body(parser, tok, ('elif', 'else', 'endif'))
        conds.append((c, nl))
        tok = parser.next_token()
    if tok.contents == 'else':
        nl = _parse_body(parser, tok, ('endif',))
        conds.append((None, nl))
        tok = parser.next_token()
    if tok.contents != 'endif':
        raise TemplateSyntaxError("Malformed template tag at line %d: \"%s\"" % (tok.lineno, tok.contents))
    return IfNode(conds)


# ---------- for ----------
class ForNode(Node):
    child_nodelists = ('nodelist', 'empty')

    def __init__(self, loopvars, seq, reversed_, nodelist, empty):
        self.loopvars, self.seq, self.reversed = loopvars, seq, reversed_
        self.nodelist, self.empty = nodelist, empty

    def render(self, ctx):
        try:
            values = self.seq.resolve(ctx, ignore_failures=True)
        except VariableDoesNotExist:
            values = []
        if values is None:
            values = []
        if not hasattr(values, '__len__'):
            values = list(values)
        if isinstance(values, dict):
            values = list(values)
        n = len(values)
        if n < 1:
            return self.empty.render(ctx) if self.empty else ''
        if self.reversed:
            values = list(reversed(list(values)))
        out = []
        parent = ctx.get('forloop')
        with ctx.push():
            loop = {'parentloop': parent if parent is not None else {}}
            ctx['forloop'] = loop
            for i, item in enumerate(values):
                loop['counter0'] = i
                loop['counter'] = i + 1
                loop['revcounter'] = n - i
                loop['revcounter0'] = n - i - 1
                loop['first'] = i == 0
                loop['last'] = i == n - 1
                if len(self.loopvars) > 1:
                    try:
                        vals = list(item)
                    except TypeError:
                        vals = [item]
                    if len(vals) != len(self.loopvars):
                        raise ValueError('Need %d values to unpack in for loop; got %d. ' % (len(self.loopvars), len(vals)))
                    for k, v in zip(self.loopvars, vals):
                        ctx[k] = v
                else:
                    ctx[self.loopvars[0]] = item
                out.append(str(self.nodelist.render(ctx)))
        return mark_safe(''.join(out))


@register.tag('for')
def do_for(parser, token):
    bits = token.split_contents()
    if len(bits) < 4:
        raise TemplateSyntaxError("'for' statements should have at least four words: %s" % token.contents)
    rev = bits[-1] == 'reversed'
    in_i = -3 if rev else -2
    if bits[in_i] != 'in':
        raise TemplateSyntaxError("'for' statements should use the format 'for x in y': %s" % token.contents)
    loopvars = [v.strip() for v in ' '.join(bits[1:in_i]).split(',') if v.strip()]
    for v in loopvars:
        if ' ' in v or not v:
            raise TemplateSyntaxError("'for' tag received an invalid argument: %s" % token.contents)
    seq = parser.compile_filter(bits[in_i + 1])
    nl = _parse_body(parser, token, ('empty', 'endfor'))
    empty = None
    tok = parser.next_token()
    if tok.contents == 'empty':
        empty = _parse_body(parser, tok, ('endfor',))
        parser.delete_first_token()
    return ForNode(loopvars, seq, rev, nl, empty)


# ---------- dziedziczenie ----------
BLOCK_CONTEXT_KEY = 'block_context'


class BlockContext:
    def __init__(self):
        self.blocks = {}

    def add_blocks(self, blocks):
        for name, b in blocks.items():
            self.blocks.setdefault(name, []).insert(0, b)

    def pop(self, name):
        try:
            return self.blocks[name].pop()
        except (IndexError, KeyError):
            return None

    def push(self, name, b):
        self.blocks[name].append(b)

    def get_block(self, name):
        try:
            return self.blocks[name][-1]
        except (IndexError, KeyError):
            return None


class BlockNode(Node):
    def __init__(self, name, nodelist):
        self.name, self.nodelist = name, nodelist

    def render(self, ctx):
        bc = ctx.render_context[-1].get(BLOCK_CONTEXT_KEY)
        with ctx.push():
            if bc is None:
                ctx['block'] = self
                return self.nodelist.render(ctx)
            push = block = bc.pop(self.name)
            if block is None:
                block = self
            block = type(self)(block.name, block.nodelist)
            block.context = ctx
            ctx['block'] = block
            res = block.nodelist.render(ctx)
            if push is not None:
                bc.push(self.name, push)
        return res

    def super(self):
        bc = self.context.render_context[-1].get(BLOCK_CONTEXT_KEY)
        if bc and bc.get_block(self.name) is not None:
            return mark_safe(self.render(self.context))
        return ''


@register.tag('block')
def do_block(parser, token):
    bits = token.contents.split()
    if len(bits) != 2:
        raise TemplateSyntaxError("'block' tag takes only one argument")
    name = bits[1]
    seen = parser.extra.setdefault('blocks', set())
    if name in seen:
        raise TemplateSyntaxError("'block' tag with name '%s' appears more than once" % name)
    seen.add(name)
    nl = _parse_body(parser, token, ('endblock',))
    end = parser.next_token()
    eb = end.contents.split()
    if len(eb) > 1 and eb[1] != name:
        raise TemplateSyntaxError("'endblock' tag with name '%s' does not match 'block' tag with name '%s'" % (eb[1], name))
    return BlockNode(name, nl)


class ExtendsNode(Node):
    def __init__(self, nodelist, parent_name):
        self.nodelist, self.parent_name = nodelist, parent_name
        self.blocks = {n.name: n for n in nodelist.get_nodes_by_type(BlockNode)}

    def render(self, ctx):
        name = self.parent_name.resolve(ctx)
        from .loader import get_template
        parent = get_template(name) if isinstance(name, str) else name
        parent = getattr(parent, 'template', parent)
        rc = ctx.render_context[-1]
        if BLOCK_CONTEXT_KEY not in rc:
            rc[BLOCK_CONTEXT_KEY] = BlockContext()
        bc = rc[BLOCK_CONTEXT_KEY]
        bc.add_blocks(self.blocks)
        for node in parent.nodelist:
            if not isinstance(node, TextNode):
                if not isinstance(node, ExtendsNode):
                    bc.add_blocks({n.name: n for n in parent.nodelist.get_nodes_by_type(BlockNode)})
                break
        from . import signals
        signals.rendered(parent, ctx)
        ctx.render_context.append(rc)
        try:
            return parent.nodelist.render(ctx)
        finally:
            ctx.render_context.pop()


@register.tag('extends')
def do_extends(parser, token):
    bits = token.split_contents()
    if len(bits) != 2:
        raise TemplateSyntaxError("'extends' takes one argument")
    parent = parser.compile_filter(bits[1])
    nl = parser.parse()
    for n in nl:
        if isinstance(n, ExtendsNode):
            raise TemplateSyntaxError("'extends' cannot appear more than once in the same template")
    for i, n in enumerate(nl):
        if not isinstance(n, TextNode) and n.token is not token:
            pass
    return ExtendsNode(nl, parent)


class IncludeNode(Node):
    def __init__(self, name, extra, only):
        self.name, self.extra, self.only = name, extra, only

    def render(self, ctx):
        from .loader import get_template
        name = self.name.resolve(ctx)
        t = get_template(name) if isinstance(name, str) else name
        t = getattr(t, 'template', t)
        values = {k: v.resolve(ctx) for k, v in self.extra.items()}
        if self.only:
            from .base import Context
            c = Context(values, autoescape=ctx.autoescape)
            c.request = ctx.request
            return t.render(c)
        with ctx.push(values):
            from . import signals
            signals.rendered(t, ctx)
            return t.nodelist.render(ctx)


@register.tag('include')
def do_include(parser, token):
    bits = token.split_contents()
    if len(bits) < 2:
        raise TemplateSyntaxError("'include' tag takes at least one argument")
    extra, only = {}, False
    rest = bits[2:]
    if 'only' in rest:
        only = True
        rest.remove('only')
    if rest and rest[0] == 'with':
        for b in rest[1:]:
            k, v = b.split('=', 1)
            extra[k] = parser.compile_filter(v)
    return IncludeNode(parser.compile_filter(bits[1]), extra, only)


# ---------- url, csrf, static ----------
class URLNode(Node):
    def __init__(self, view, args, kwargs, asvar):
        self.view, self.args, self.kwargs, self.asvar = view, args, kwargs, asvar

    def render(self, ctx):
        from django.urls import reverse, NoReverseMatch
        name = self.view.resolve(ctx)
        args = [a.resolve(ctx) for a in self.args]
        kwargs = {k: v.resolve(ctx) for k, v in self.kwargs.items()}
        try:
            url = reverse(name, args=args, kwargs=kwargs)
        except NoReverseMatch:
            if self.asvar is None:
                raise
            url = ''
        if self.asvar:
            ctx[self.asvar] = url
            return ''
        return escape(url) if ctx.autoescape else url


@register.tag('url')
def do_url(parser, token):
    bits = token.split_contents()
    if len(bits) < 2:
        raise TemplateSyntaxError("'url' takes at least one argument, a URL pattern name.")
    view = parser.compile_filter(bits[1])
    args, kwargs, asvar = [], {}, None
    rest = bits[2:]
    if len(rest) >= 2 and rest[-2] == 'as':
        asvar = rest[-1]
        rest = rest[:-2]
    for b in rest:
        if '=' in b and not b.startswith(('"', "'")):
            k, v = b.split('=', 1)
            kwargs[k] = parser.compile_filter(v)
        else:
            args.append(parser.compile_filter(b))
    return URLNode(view, args, kwargs, asvar)


class CsrfTokenNode(Node):
    def render(self, ctx):
        tok = ctx.get('csrf_token')
        if tok:
            tok = str(tok)
            if tok == 'NOTPROVIDED':
                return ''
            return mark_safe('<input type="hidden" name="csrfmiddlewaretoken" value="%s">' % escape(tok))
        return ''


@register.tag('csrf_token')
def do_csrf(parser, token):
    return CsrfTokenNode()


class StaticNode(Node):
    def __init__(self, path, asvar):
        self.path, self.asvar = path, asvar

    def render(self, ctx):
        from django.templatetags.static import static
        url = static(self.path.resolve(ctx))
        if self.asvar:
            ctx[self.asvar] = url
            return ''
        return escape(url)


def do_static(parser, token):
    if not parser.extra.get('static'):
        raise TemplateSyntaxError("Invalid block tag on line %d: 'static'. Did you forget to register or load this tag?" % token.lineno)
    bits = token.split_contents()
    if len(bits) < 2:
        raise TemplateSyntaxError("'static' takes at least one argument (path to file)")
    asvar = bits[3] if len(bits) == 4 and bits[2] == 'as' else None
    return StaticNode(parser.compile_filter(bits[1]), asvar)


register.tags['static'] = do_static

LIBS = {'static': {'static'}, 'humanize': set(), 'i18n': {'trans', 'translate', 'blocktrans', 'blocktranslate'}, 'l10n': set(), 'tz': set()}


class LoadNode(Node):
    pass


@register.tag('load')
def do_load(parser, token):
    bits = token.contents.split()
    names = bits[1:]
    if 'from' in names:
        names = names[names.index('from') + 1:]
    for lib in names:
        if lib == 'static':
            parser.extra['static'] = True
        elif lib in LIBS:
            if lib == 'humanize':
                from django.contrib.humanize.templatetags import humanize
                parser.add_library(humanize.register)
            continue
        else:
            from django.template.engine import find_library
            l = find_library(lib)
            if l is None:
                raise TemplateSyntaxError("'%s' is not a registered tag library. Must be one of:\nstatic" % lib)
            parser.add_library(l)
    return LoadNode()


# ---------- pozostałe ----------
class WithNode(Node):
    def __init__(self, extra, nodelist):
        self.extra, self.nodelist = extra, nodelist

    def render(self, ctx):
        with ctx.push(**{k: v.resolve(ctx) for k, v in self.extra.items()}):
            return self.nodelist.render(ctx)


@register.tag('with')
def do_with(parser, token):
    bits = token.split_contents()[1:]
    extra = {}
    if len(bits) == 3 and bits[1] == 'as':
        extra[bits[2]] = parser.compile_filter(bits[0])
    else:
        for b in bits:
            if '=' not in b:
                raise TemplateSyntaxError("'with' expected at least one variable assignment")
            k, v = b.split('=', 1)
            extra[k] = parser.compile_filter(v)
    nl = _parse_body(parser, token, ('endwith',))
    parser.delete_first_token()
    return WithNode(extra, nl)


class CommentNode(Node):
    def render(self, ctx):
        return ''


@register.tag('comment')
def do_comment(parser, token):
    parser.skip_past('endcomment')
    return CommentNode()


class VerbatimNode(Node):
    def __init__(self, s):
        self.s = s

    def render(self, ctx):
        return self.s


@register.tag('verbatim')
def do_verbatim(parser, token):
    out = []
    while parser.tokens:
        t = parser.next_token()
        if t.kind == 'block' and t.contents == 'endverbatim':
            break
        out.append({'text': t.contents, 'var': '{{ %s }}' % t.contents, 'block': '{%% %s %%}' % t.contents, 'comment': ''}[t.kind])
    return VerbatimNode(''.join(out))


class SpacelessNode(Node):
    def __init__(self, nl):
        self.nodelist = nl

    def render(self, ctx):
        import re
        return mark_safe(re.sub(r'>\s+<', '><', str(self.nodelist.render(ctx)).strip()))


@register.tag('spaceless')
def do_spaceless(parser, token):
    nl = _parse_body(parser, token, ('endspaceless',))
    parser.delete_first_token()
    return SpacelessNode(nl)


class CycleNode(Node):
    def __init__(self, values, asvar=None, silent=False):
        self.values, self.asvar, self.silent = values, asvar, silent

    def render(self, ctx):
        rc = ctx.render_context[-1]
        i = rc.get(self, 0)
        rc[self] = i + 1
        v = self.values[i % len(self.values)].resolve(ctx)
        if self.asvar:
            ctx.dicts[1][self.asvar] = v
        return '' if self.silent else render_value(v, ctx)


@register.tag('cycle')
def do_cycle(parser, token):
    bits = token.split_contents()[1:]
    asvar, silent = None, False
    if len(bits) > 2 and bits[-1] == 'silent':
        silent = True
        bits = bits[:-1]
    if len(bits) > 2 and bits[-2] == 'as':
        asvar = bits[-1]
        bits = bits[:-2]
    return CycleNode([parser.compile_filter(b) for b in bits], asvar, silent)


class FirstOfNode(Node):
    def __init__(self, vars_, asvar):
        self.vars, self.asvar = vars_, asvar

    def render(self, ctx):
        for v in self.vars:
            x = v.resolve(ctx, ignore_failures=True)
            if x:
                r = render_value(x, ctx)
                if self.asvar:
                    ctx[self.asvar] = r
                    return ''
                return r
        return ''


@register.tag('firstof')
def do_firstof(parser, token):
    bits = token.split_contents()[1:]
    asvar = None
    if len(bits) >= 2 and bits[-2] == 'as':
        asvar = bits[-1]
        bits = bits[:-2]
    return FirstOfNode([parser.compile_filter(b) for b in bits], asvar)


class NowNode(Node):
    def __init__(self, fmt, asvar):
        self.fmt, self.asvar = fmt, asvar

    def render(self, ctx):
        from django.utils import timezone
        from .defaultfilters import date
        v = date(timezone.now(), self.fmt)
        if self.asvar:
            ctx[self.asvar] = v
            return ''
        return v


@register.tag('now')
def do_now(parser, token):
    bits = token.split_contents()
    asvar = bits[-1] if len(bits) == 4 and bits[-2] == 'as' else None
    return NowNode(bits[1][1:-1], asvar)


class AutoEscapeNode(Node):
    def __init__(self, on, nl):
        self.on, self.nodelist = on, nl

    def render(self, ctx):
        old = ctx.autoescape
        ctx.autoescape = self.on
        try:
            return self.nodelist.render(ctx)
        finally:
            ctx.autoescape = old


@register.tag('autoescape')
def do_autoescape(parser, token):
    arg = token.contents.split()[1]
    if arg not in ('on', 'off'):
        raise TemplateSyntaxError("'autoescape' argument should be 'on' or 'off'")
    nl = _parse_body(parser, token, ('endautoescape',))
    parser.delete_first_token()
    return AutoEscapeNode(arg == 'on', nl)


class FilterNode(Node):
    def __init__(self, fe, nl):
        self.fe, self.nodelist = fe, nl

    def render(self, ctx):
        out = self.nodelist.render(ctx)
        with ctx.push(var=out):
            return render_value(self.fe.resolve(ctx), ctx)


@register.tag('filter')
def do_filter(parser, token):
    _, rest = token.contents.split(None, 1)
    fe = parser.compile_filter('var|%s' % rest)
    nl = _parse_body(parser, token, ('endfilter',))
    parser.delete_first_token()
    return FilterNode(fe, nl)


class IfChangedNode(Node):
    def __init__(self, nl, else_, exprs):
        self.nodelist, self.else_, self.exprs = nl, else_, exprs

    def render(self, ctx):
        rc = ctx.render_context[-1]
        key = (self, id(ctx.get('forloop')))
        cur = [e.resolve(ctx, True) for e in self.exprs] if self.exprs else str(self.nodelist.render(ctx))
        if rc.get(key) != cur:
            rc[key] = cur
            return self.nodelist.render(ctx)
        return self.else_.render(ctx) if self.else_ else ''


@register.tag('ifchanged')
def do_ifchanged(parser, token):
    exprs = [parser.compile_filter(b) for b in token.split_contents()[1:]]
    nl = _parse_body(parser, token, ('else', 'endifchanged'))
    t = parser.next_token()
    else_ = None
    if t.contents == 'else':
        else_ = _parse_body(parser, t, ('endifchanged',))
        parser.delete_first_token()
    return IfChangedNode(nl, else_, exprs)


class TransNode(Node):
    def __init__(self, fe):
        self.fe = fe

    def render(self, ctx):
        return render_value(self.fe.resolve(ctx), ctx)


@register.tag('translate')
def do_trans(parser, token):
    bits = token.split_contents()
    return TransNode(parser.compile_filter(bits[1]))


register.tags['trans'] = do_trans


@register.tag('templatetag')
def do_templatetag(parser, token):
    m = {'openblock': '{%', 'closeblock': '%}', 'openvariable': '{{', 'closevariable': '}}', 'openbrace': '{', 'closebrace': '}', 'opencomment': '{#', 'closecomment': '#}'}
    return VerbatimNode(m[token.contents.split()[1]])


class WidthRatioNode(Node):
    def __init__(self, a, b, c):
        self.a, self.b, self.c = a, b, c

    def render(self, ctx):
        try:
            v = float(self.a.resolve(ctx)) / float(self.b.resolve(ctx)) * float(self.c.resolve(ctx))
            return str(round(v))
        except (ZeroDivisionError, ValueError, TypeError):
            return '0'


@register.tag('widthratio')
def do_widthratio(parser, token):
    b = token.split_contents()
    return WidthRatioNode(parser.compile_filter(b[1]), parser.compile_filter(b[2]), parser.compile_filter(b[3]))
