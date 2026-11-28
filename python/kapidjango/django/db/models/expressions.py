"""Q, F, Value i agregacje (Count, Sum, Avg, Max, Min)."""
import copy


class Q:
    AND = 'AND'
    OR = 'OR'
    XOR = 'XOR'

    def __init__(self, *args, _connector=None, _negated=False, **kwargs):
        self.children = list(args) + sorted(kwargs.items())
        self.connector = _connector or self.AND
        self.negated = _negated

    def _combine(self, other, conn):
        if not isinstance(other, Q):
            raise TypeError(other)
        if not other.children:
            return copy.deepcopy(self)
        if not self.children:
            return copy.deepcopy(other)
        q = Q(_connector=conn)
        q.children = [self, other]
        return q

    def __or__(self, o):
        return self._combine(o, self.OR)

    def __and__(self, o):
        return self._combine(o, self.AND)

    def __xor__(self, o):
        return self._combine(o, self.XOR)

    def __invert__(self):
        q = copy.copy(self)
        q.children = list(self.children)
        q.negated = not self.negated
        return q

    def __repr__(self):
        inner = ', '.join(repr(c) if isinstance(c, Q) else '(%r, %r)' % c for c in self.children)
        s = '(%s: %s)' % (self.connector, inner)
        return '<Q: %s>' % ('(NOT %s)' % s if self.negated else s)

    def __eq__(self, o):
        return isinstance(o, Q) and (self.children, self.connector, self.negated) == (o.children, o.connector, o.negated)


class Combinable:
    def _c(self, op, other, rev=False):
        other = other if hasattr(other, 'as_sql') else Value(other)
        return CombinedExpression(other, op, self) if rev else CombinedExpression(self, op, other)

    def __add__(self, o):
        return self._c('+', o)

    def __sub__(self, o):
        return self._c('-', o)

    def __mul__(self, o):
        return self._c('*', o)

    def __truediv__(self, o):
        return self._c('/', o)

    def __mod__(self, o):
        return self._c('%%', o)

    def __radd__(self, o):
        return self._c('+', o, True)

    def __rsub__(self, o):
        return self._c('-', o, True)

    def __rmul__(self, o):
        return self._c('*', o, True)

    def __rtruediv__(self, o):
        return self._c('/', o, True)

    def __neg__(self):
        return self._c('*', -1)

    def resolve_expression(self, *a, **k):
        return self

    def asc(self, **kw):
        return OrderBy(self, False, **kw)

    def desc(self, **kw):
        return OrderBy(self, True, **kw)


class F(Combinable):
    def __init__(self, name):
        self.name = name

    def as_sql(self, compiler):
        return compiler.column_for(self.name), []

    def __repr__(self):
        return 'F(%s)' % self.name

    def __eq__(self, o):
        return isinstance(o, F) and o.name == self.name

    def __hash__(self):
        return hash(self.name)


class Value(Combinable):
    def __init__(self, value, output_field=None):
        self.value = value
        self.output_field = output_field

    def as_sql(self, compiler):
        v = self.value
        if self.output_field is not None:
            v = self.output_field.get_prep_value(v)
        import decimal
        if isinstance(v, decimal.Decimal):
            v = str(v)
        return '%s', [v]

    def __repr__(self):
        return 'Value(%r)' % (self.value,)


class CombinedExpression(Combinable):
    def __init__(self, lhs, op, rhs, output_field=None):
        self.lhs, self.op, self.rhs = lhs, op, rhs
        self.output_field = output_field

    def as_sql(self, compiler):
        a, pa = self.lhs.as_sql(compiler)
        b, pb = self.rhs.as_sql(compiler)
        return '(%s %s %s)' % (a, self.op, b), pa + pb

    def __repr__(self):
        return '<CombinedExpression: %r %s %r>' % (self.lhs, self.op, self.rhs)


class ExpressionWrapper(Combinable):
    def __init__(self, expression, output_field=None):
        self.expression, self.output_field = expression, output_field

    def as_sql(self, compiler):
        return self.expression.as_sql(compiler)


class OrderBy:
    def __init__(self, expression, descending=False, nulls_first=None, nulls_last=None):
        self.expression, self.descending = expression, descending


class Func(Combinable):
    function = None
    template = '%(function)s(%(expressions)s)'
    arity = None

    def __init__(self, *expressions, output_field=None, **extra):
        self.source_expressions = [e if hasattr(e, 'as_sql') else F(e) if isinstance(e, str) else Value(e) for e in expressions]
        self.output_field = output_field
        self.extra = extra

    def as_sql(self, compiler):
        parts, params = [], []
        for e in self.source_expressions:
            s, p = e.as_sql(compiler)
            parts.append(s)
            params += p
        d = {'function': self.function, 'expressions': ', '.join(parts)}
        d.update(self.extra)
        return self.template % d, params


class Aggregate(Func):
    name = None
    is_aggregate = True
    convert = None

    def __init__(self, expression, distinct=False, filter=None, default=None, output_field=None, **extra):
        super().__init__(expression, output_field=output_field)
        self.distinct = distinct
        self.filter = filter
        self.default = default

    @property
    def source_name(self):
        e = self.source_expressions[0]
        return e.name if isinstance(e, F) else None

    def default_alias(self):
        n = self.source_name
        if n is None:
            raise TypeError('Complex aggregates require an alias')
        return '%s__%s' % (n, self.name.lower())

    def as_sql(self, compiler):
        e = self.source_expressions[0]
        if isinstance(e, Star):
            inner, params = '*', []
        elif isinstance(e, F):
            inner, params = compiler.column_for(e.name, aggregate=True), []
        else:
            inner, params = e.as_sql(compiler)
        if self.filter is not None:
            w, wp = compiler.compile_q(self.filter)
            inner = 'CASE WHEN %s THEN %s ELSE NULL END' % (w, inner)
            params = wp + params
        s = '%s(%s%s)' % (self.function, 'DISTINCT ' if self.distinct else '', inner)
        if self.default is not None:
            s = 'COALESCE(%s, %%s)' % s
            params = params + [self.default]
        return s, params

    def __repr__(self):
        return '%s(%r%s)' % (type(self).__name__, self.source_expressions[0], ', distinct=True' if self.distinct else '')


class Star:
    def as_sql(self, compiler):
        return '*', []


class Count(Aggregate):
    function = 'COUNT'
    name = 'Count'

    def __init__(self, expression, filter=None, **extra):
        if expression == '*':
            expression = Star()
        super().__init__(expression, filter=filter, **extra)

    def convert(self, v):
        return 0 if v is None else int(v)


class Sum(Aggregate):
    function = 'SUM'
    name = 'Sum'


class Avg(Aggregate):
    function = 'AVG'
    name = 'Avg'


class Max(Aggregate):
    function = 'MAX'
    name = 'Max'


class Min(Aggregate):
    function = 'MIN'
    name = 'Min'


class StdDev(Aggregate):
    function = 'STDDEV_POP'
    name = 'StdDev'


class Variance(Aggregate):
    function = 'VAR_POP'
    name = 'Variance'


class Subquery(Combinable):
    def __init__(self, queryset, output_field=None):
        self.queryset = queryset

    def as_sql(self, compiler):
        s, p = self.queryset._compile_select(outer=compiler)
        return '(%s)' % s, p


class OuterRef(F):
    pass


class Exists(Subquery):
    def as_sql(self, compiler):
        s, p = super().as_sql(compiler)
        return 'EXISTS%s' % s, p


class When:
    def __init__(self, condition=None, then=None, **lookups):
        self.condition = condition if condition is not None else Q(**lookups)
        self.then = then if hasattr(then, 'as_sql') else Value(then)


class Case(Combinable):
    def __init__(self, *cases, default=None, output_field=None):
        self.cases = cases
        self.default = default if hasattr(default, 'as_sql') else Value(default)
        self.output_field = output_field

    def as_sql(self, compiler):
        parts, params = ['CASE'], []
        for w in self.cases:
            c, cp = compiler.compile_q(w.condition)
            t, tp = w.then.as_sql(compiler)
            parts.append('WHEN %s THEN %s' % (c, t))
            params += cp + tp
        d, dp = self.default.as_sql(compiler)
        parts.append('ELSE %s END' % d)
        return ' '.join(parts), params + dp
