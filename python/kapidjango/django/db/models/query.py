"""QuerySet i kompilator SQL (SQLite) – filter/exclude/get/order_by/values/annotate/aggregate/update/delete."""
import copy
import decimal
from collections import namedtuple

from django.core.exceptions import FieldError, FieldDoesNotExist
from .expressions import Q, F, Value, Aggregate, CombinedExpression, OrderBy, Combinable

LOOKUPS = {'exact', 'iexact', 'contains', 'icontains', 'startswith', 'istartswith', 'endswith', 'iendswith',
           'gt', 'gte', 'lt', 'lte', 'in', 'range', 'isnull', 'regex', 'iregex'}
TRANSFORMS = {'year', 'month', 'day', 'week_day', 'iso_week_day', 'quarter', 'hour', 'minute', 'second', 'date', 'time', 'week', 'iso_year', 'lower', 'upper', 'length'}
MAX_GET_RESULTS = 21
REPR_OUTPUT_SIZE = 20

OPS = {'exact': '= %s', 'iexact': "LIKE %s ESCAPE '\\'", 'contains': "LIKE %s ESCAPE '\\'", 'icontains': "LIKE %s ESCAPE '\\'",
       'regex': 'REGEXP %s', 'iregex': "REGEXP '(?i)' || %s", 'gt': '> %s', 'gte': '>= %s', 'lt': '< %s', 'lte': '<= %s',
       'startswith': "LIKE %s ESCAPE '\\'", 'endswith': "LIKE %s ESCAPE '\\'", 'istartswith': "LIKE %s ESCAPE '\\'", 'iendswith': "LIKE %s ESCAPE '\\'"}


def _esc_like(s):
    return str(s).replace('\\', '\\\\').replace('%', '\\%').replace('_', '\\_')


class Join:
    def __init__(self, table, alias, parent_alias, lhs_col, rhs_col, kind='INNER JOIN'):
        self.table, self.alias, self.parent_alias = table, alias, parent_alias
        self.lhs_col, self.rhs_col, self.kind = lhs_col, rhs_col, kind

    def sql(self):
        a = '"%s"' % self.table + ('' if self.alias == self.table else ' %s' % self.alias)
        return '%s %s ON ("%s"."%s" = %s."%s")' % (self.kind, a, self.parent_alias, self.lhs_col, _q(self.alias), self.rhs_col)


def _q(alias):
    return '"%s"' % alias if not alias.startswith('T') or not alias[1:].isdigit() else alias


class Compiler:
    def __init__(self, query):
        self.query = query
        self.model = query.model
        self.base = self.model._meta.db_table
        self.joins = []
        self.join_map = {}
        self.used = {self.base}

    # --- ścieżki ---
    def _alias(self, table):
        if table not in self.used:
            self.used.add(table)
            return table
        n = len(self.used) + 1
        while 'T%d' % n in self.used:
            n += 1
        a = 'T%d' % n
        self.used.add(a)
        return a

    def _join(self, key, table, parent, lhs, rhs, kind):
        if key in self.join_map:
            j = self.join_map[key]
            if kind == 'INNER JOIN' and j.kind != 'INNER JOIN':
                j.kind = 'INNER JOIN'
            return j.alias
        a = self._alias(table)
        j = Join(table, a, parent, lhs, rhs, kind)
        self.joins.append(j)
        self.join_map[key] = j
        return a

    def find_field(self, model, name):
        opts = model._meta
        if name == 'pk':
            return opts.pk, 'field'
        for f in opts.local_fields:
            if f.name == name:
                return f, 'field'
        for f in opts.local_fields:
            if f.attname == name and f.attname != f.name:
                return f, 'attname'
        for f in opts.local_many_to_many:
            if f.name == name:
                return f, 'm2m'
        for r in opts.related_objects:
            if r.name == name:
                return r, 'reverse'
        return None, None

    def choices(self, model):
        opts = model._meta
        names = [f.name for f in opts.local_fields + opts.local_many_to_many] + [r.name for r in opts.related_objects]
        names += list(self.query.annotations) if model is self.model else []
        return ', '.join(sorted(set(names)))

    def resolve(self, parts, kind='INNER JOIN', allow_lookup=True):
        """-> (alias, field, lookup, transforms). field to pole kolumny (dla relacji: pk tabeli docelowej)."""
        model, alias, path = self.model, self.base, ()
        i = 0
        field = None
        transforms = []
        while i < len(parts):
            name = parts[i]
            f, how = self.find_field(model, name)
            if f is None:
                if field is not None and (name in LOOKUPS or name in TRANSFORMS) and allow_lookup:
                    break
                if i == 0 and name in self.query.annotations:
                    return ('__annotation__', name, parts[i + 1:])
                if field is not None and getattr(field, 'is_relation', False) is False:
                    raise FieldError("Unsupported lookup '%s' for %s or join on the field not permitted." % (name, type(field).__name__))
                raise FieldError("Cannot resolve keyword '%s' into field. Choices are: %s" % (name, self.choices(model)))
            path = path + (name,)
            last = i == len(parts) - 1 or (parts[i + 1] in LOOKUPS or parts[i + 1] in TRANSFORMS) and self.find_field(self._target(f, how), parts[i + 1])[0] is None
            if how in ('field', 'attname') and not f.is_relation:
                field = f
                i += 1
                continue
            if how == 'attname' or (how == 'field' and f.is_relation and last):
                field = f
                i += 1
                continue
            # przejście przez relację
            if how == 'field':
                rm = f.remote_field_model()
                k = kind if not f.null or kind != 'INNER JOIN' else kind
                alias = self._join(path, rm._meta.db_table, alias, f.column, rm._meta.pk.column, 'LEFT OUTER JOIN' if (f.null and kind != 'INNER JOIN') else k)
                model = rm
            elif how == 'reverse':
                rf = f.field
                if rf.many_to_many:
                    mid = self._join(path + ('__m2m',), rf.m2m_db_table(), alias, model._meta.pk.column, rf.m2m_reverse_name(), kind)
                    alias = self._join(path, rf.model._meta.db_table, mid, rf.m2m_column_name(), rf.model._meta.pk.column, kind)
                else:
                    alias = self._join(path, rf.model._meta.db_table, alias, model._meta.pk.column, rf.column, kind)
                model = rf.model
            elif how == 'm2m':
                rm = f.remote_field_model()
                mid = self._join(path + ('__m2m',), f.m2m_db_table(), alias, model._meta.pk.column, f.m2m_column_name(), kind)
                alias = self._join(path, rm._meta.db_table, mid, f.m2m_reverse_name(), rm._meta.pk.column, kind)
                model = rm
            field = model._meta.pk
            i += 1
        rest = parts[i:]
        lookup = 'exact'
        for r in rest:
            if r in TRANSFORMS:
                transforms.append(r)
            elif r in LOOKUPS:
                lookup = r
            else:
                raise FieldError("Unsupported lookup '%s' for %s or join on the field not permitted." % (r, type(field).__name__))
        if len(rest) > 1 and rest[-1] not in LOOKUPS and rest[-1] not in TRANSFORMS:
            raise FieldError("Unsupported lookup '%s'" % rest[-1])
        return alias, field, lookup, transforms

    def _target(self, f, how):
        try:
            if how == 'field' and f.is_relation:
                return f.remote_field_model()
            if how == 'reverse':
                return f.field.model
            if how == 'm2m':
                return f.remote_field_model()
        except Exception:
            pass
        return type('X', (), {'_meta': type('M', (), {'pk': None, 'local_fields': [], 'local_many_to_many': [], 'related_objects': []})()})

    def column_for(self, name, aggregate=False):
        if name in self.query.annotations and '__' not in name:
            s, p = self.query.annotations[name].as_sql(self)
            if p:
                return s % tuple(p)
            return s
        r = self.resolve(name.split('__'), kind='LEFT OUTER JOIN' if aggregate else 'INNER JOIN', allow_lookup=False)
        if r[0] == '__annotation__':
            return self.column_for(r[1])
        alias, field, lookup, tr = r
        return '%s."%s"' % (_q(alias), field.column)

    # --- WHERE ---
    def compile_q(self, q, negated=False):
        parts, params = [], []
        for c in q.children:
            if isinstance(c, Q):
                s, p = self.compile_q(c)
            else:
                s, p = self.compile_lookup(c[0], c[1], q.negated)
            if s:
                parts.append(s)
                params += p
        if not parts:
            return '', []
        sql = (' %s ' % q.connector).join(parts)
        if len(parts) > 1:
            sql = '(%s)' % sql
        if q.negated:
            sql = 'NOT %s' % (sql if sql.startswith('(') else '(%s)' % sql)
        return sql, params

    def _multi(self, parts):
        model = self.model
        for name in parts:
            f, how = self.find_field(model, name)
            if f is None:
                return False
            if how in ('m2m', 'reverse'):
                return True
            if how == 'field' and f.is_relation:
                model = f.remote_field_model()
            else:
                return False
        return False

    def compile_lookup(self, key, value, negated=False):
        if negated and self._multi(key.split('__')):
            sub = QuerySet(self.model).filter(**{key: value}).values('pk')
            sub.query.order_by = []
            ssql, sp = sub._compile_select()
            pk = self.model._meta.pk.column
            return '"%s"."%s" IN (%s)' % (self.base, pk, ssql.replace('SELECT "%s"."%s"' % (self.base, pk), 'SELECT U0."%s"' % pk, 1).replace('FROM "%s"' % self.base, 'FROM "%s" U0' % self.base, 1).replace('"%s".' % self.base, 'U0.')), sp
        r = self.resolve(key.split('__'))
        if r[0] == '__annotation__':
            name, rest = r[1], r[2]
            lookup = rest[-1] if rest else 'exact'
            lhs, lp = self.query.annotations[name].as_sql(self)
            return self._lookup_sql(lhs, lp, None, lookup, value, negated)
        alias, field, lookup, transforms = r
        lhs = '%s."%s"' % (_q(alias), field.column)
        for t in transforms:
            lhs = {'year': "django_date_extract('year', %s)", 'month': "django_date_extract('month', %s)", 'day': "django_date_extract('day', %s)",
                   'week_day': "django_date_extract('week_day', %s)", 'quarter': "django_date_extract('quarter', %s)",
                   'hour': "django_datetime_extract('hour', %s)", 'minute': "django_datetime_extract('minute', %s)",
                   'second': "django_datetime_extract('second', %s)", 'date': "django_datetime_cast_date(%s)",
                   'week': "django_date_extract('week', %s)", 'iso_year': "django_date_extract('iso_year', %s)",
                   'lower': 'LOWER(%s)', 'upper': 'UPPER(%s)', 'length': 'LENGTH(%s)',
                   'time': "django_datetime_cast_time(%s)", 'iso_week_day': "django_date_extract('iso_week_day', %s)"}[t] % lhs
            from .fields import IntegerField, DateField
            field = DateField() if t == 'date' else IntegerField() if t not in ('lower', 'upper', 'time') else None
        return self._lookup_sql(lhs, [], field, lookup, value, negated)

    def _prep(self, field, v):
        from django.db.models import Model
        if isinstance(v, Model):
            v = v.pk
        if field is None:
            if isinstance(v, decimal.Decimal):
                return str(v)
            return v
        try:
            return field.get_prep_value(v)
        except (ValueError, TypeError) as e:
            raise type(e)(str(e))

    def _lookup_sql(self, lhs, lp, field, lookup, value, negated):
        if hasattr(value, 'as_sql'):
            rs, rp = value.as_sql(self)
            if lookup == 'exact':
                return '%s = %s' % (lhs, rs), lp + rp
            return '%s %s' % (lhs, OPS[lookup].replace('%s', rs)), lp + rp
        if hasattr(value, '_compile_select') and lookup == 'in':
            sub, sp = value.values_list('pk', flat=True)._compile_select() if not value._fields else value._compile_select()
            return '%s IN (%s)' % (lhs, sub), lp + sp
        if lookup == 'isnull':
            s = '%s IS %sNULL' % (lhs, '' if value else 'NOT ')
            return s, lp
        if lookup == 'exact' and value is None:
            return '%s IS NULL' % lhs, lp
        if lookup == 'in':
            vals = [self._prep(field, v) for v in value if v is not None]
            if not vals:
                raise EmptyResultSet()
            sql = '%s IN (%s)' % (lhs, ', '.join(['%s'] * len(vals)))
            return self._null_guard(sql, lhs, field, negated), lp + vals
        if lookup == 'range':
            a, b = value
            return '%s BETWEEN %%s AND %%s' % lhs, lp + [self._prep(field, a), self._prep(field, b)]
        if lookup in ('contains', 'icontains'):
            v = '%' + _esc_like(value) + '%'
        elif lookup in ('startswith', 'istartswith'):
            v = _esc_like(value) + '%'
        elif lookup in ('endswith', 'iendswith'):
            v = '%' + _esc_like(value)
        elif lookup == 'iexact':
            v = _esc_like(value)
        elif lookup in ('regex', 'iregex'):
            v = str(value)
        else:
            v = self._prep(field, value)
        sql = '%s %s' % (lhs, OPS[lookup])
        return self._null_guard(sql, lhs, field, negated), lp + [v]

    def _null_guard(self, sql, lhs, field, negated):
        if negated and field is not None and getattr(field, 'null', False):
            return '(%s AND %s IS NOT NULL)' % (sql, lhs)
        return sql


class EmptyResultSet(Exception):
    pass


class Query:
    def __init__(self, model):
        self.model = model
        self.where = Q()
        self.order_by = None
        self.low = 0
        self.high = None
        self.distinct = False
        self.annotations = {}
        self.empty = False
        self.default_ordering = True
        self.standard_ordering = True
        self.values_select = None
        self.select_related = ()

    def clone(self):
        q = copy.copy(self)
        q.select_related = tuple(self.select_related)
        q.where = copy.deepcopy(self.where) if self.where.children else Q()
        q.annotations = dict(self.annotations)
        q.order_by = list(self.order_by) if self.order_by is not None else None
        return q

    def __str__(self):
        qs = QuerySet(self.model, self)
        sql, params = qs._compile_select()
        return sql % tuple(_plain(p) for p in params)

    def sql_with_params(self):
        return QuerySet(self.model, self)._compile_select()


def _plain(p):
    return p


class BaseIterable:
    pass


class QuerySet:
    def __init__(self, model=None, query=None, using=None, hints=None):
        self.model = model
        self.query = query or Query(model)
        self._result_cache = None
        self._fields = None
        self._flat = False
        self._named = False
        self._iterable = 'model'
        self._prefetch = []

    def as_manager(cls):
        from .manager import Manager
        m = Manager.from_queryset(cls)()
        return m
    as_manager = classmethod(as_manager)

    # --- klonowanie ---
    def _clone(self):
        c = self.__class__.__new__(self.__class__)
        c.__dict__.update(self.__dict__)
        c.query = self.query.clone()
        c._result_cache = None
        return c

    def _chain(self):
        return self._clone()

    @property
    def db(self):
        return 'default'

    @property
    def ordered(self):
        return bool(self.query.order_by) or (self.query.order_by is None and bool(self.model._meta.ordering)) or bool(self.query.annotations and False)

    def _check_slice(self, op):
        if self.query.low or self.query.high is not None:
            raise TypeError('Cannot %s a query once a slice has been taken.' % op)

    # --- filtrowanie ---
    def all(self):
        return self._clone()

    def filter(self, *args, **kwargs):
        self._check_slice('filter')
        return self._filter_or_exclude(False, args, kwargs)

    def exclude(self, *args, **kwargs):
        self._check_slice('filter')
        return self._filter_or_exclude(True, args, kwargs)

    def _filter_or_exclude(self, negate, args, kwargs):
        c = self._clone()
        for a in args:
            if not isinstance(a, Q):
                raise TypeError("Cannot filter against a non-conditional expression.")
        q = Q(*args, **kwargs)
        if negate:
            q = ~q
        # sprawdzenie poprawności od razu (jak w Django – błąd przy filter())
        comp = Compiler(c.query)
        try:
            comp.compile_q(q)
        except EmptyResultSet:
            pass
        if c.query.where.children:
            c.query.where = c.query.where & q
        else:
            c.query.where = q if q.connector == 'AND' and not q.negated else Q(q)
        return c

    def complex_filter(self, f):
        if isinstance(f, Q):
            return self.filter(f)
        return self.filter(**f)

    def none(self):
        c = self._clone()
        c.query.empty = True
        return c

    def order_by(self, *fields):
        self._check_slice('reorder')
        c = self._clone()
        for f in fields:
            if isinstance(f, str) and f != '?':
                name = f.lstrip('-')
                if name not in c.query.annotations and name != 'pk':
                    Compiler(c.query).resolve(name.split('__'), allow_lookup=False)
        c.query.order_by = list(fields)
        return c

    def reverse(self):
        c = self._clone()
        c.query.standard_ordering = not c.query.standard_ordering
        return c

    def distinct(self, *fields):
        c = self._clone()
        c.query.distinct = True
        return c

    def select_related(self, *fields):
        if fields:
            for f in fields:
                for part in [f.split('__')[0]]:
                    fld, how = Compiler(self.query).find_field(self.model, part)
                    if fld is None or how != 'field' or not fld.is_relation:
                        raise FieldError("Invalid field name(s) given in select_related: '%s'. Choices are: %s" % (part, ', '.join(x.name for x in self.model._meta.local_fields if x.is_relation) or '(none)'))
        c = self._clone()
        if fields:
            paths = []
            for f in fields:
                parts = f.split('__')
                for i in range(1, len(parts) + 1):
                    p = '__'.join(parts[:i])
                    if p not in paths and p not in c.query.select_related:
                        paths.append(p)
            c.query.select_related = tuple(c.query.select_related) + tuple(paths)
        return c

    def prefetch_related(self, *lookups):
        return self._clone()

    def only(self, *fields):
        return self._clone()

    def defer(self, *fields):
        return self._clone()

    def using(self, alias):
        return self._clone()

    def select_for_update(self, **kw):
        return self._clone()

    def extra(self, **kw):
        return self._clone()

    def annotate(self, *args, **kwargs):
        c = self._clone()
        for a in args:
            kwargs[a.default_alias()] = a
        for k, v in kwargs.items():
            if k in [f.name for f in self.model._meta.local_fields]:
                raise ValueError("The annotation '%s' conflicts with a field on the model." % k)
            if not hasattr(v, 'as_sql'):
                raise TypeError('QuerySet.annotate() received non-expression(s): %s.' % v)
            c.query.annotations[k] = v
            if c._fields and k not in c._fields:
                c._fields = tuple(c._fields) + (k,)
        Compiler(c.query)  # walidacja przy kompilacji
        try:
            c._compile_select()
        except EmptyResultSet:
            pass
        return c

    alias = annotate

    # --- SQL ---
    def _select_cols(self, comp):
        cols, kinds = [], []
        params = []
        if self._fields is not None:
            names = list(self._fields) or [f.attname for f in self.model._meta.concrete_fields] + list(self.query.annotations)
            for n in names:
                if n in self.query.annotations:
                    s, p = self.query.annotations[n].as_sql(comp)
                    cols.append(s)
                    params += p
                    kinds.append(('ann', n))
                else:
                    r = comp.resolve(n.split('__'), kind='LEFT OUTER JOIN', allow_lookup=False)
                    alias, field = r[0], r[1]
                    cols.append('%s."%s"' % (_q(alias), field.column))
                    kinds.append(('field', field))
        else:
            for f in self.model._meta.concrete_fields:
                cols.append('"%s"."%s"' % (comp.base, f.column))
                kinds.append(('field', f))
            for n, a in self.query.annotations.items():
                s, p = a.as_sql(comp)
                cols.append(s)
                params += p
                kinds.append(('ann', n))
            for path in getattr(self.query, 'select_related', ()):
                model = self.model
                for part in path.split('__'):
                    model = model._meta.get_field(part).remote_field_model()
                pkname = model._meta.pk.name
                alias = comp.resolve(path.split('__') + [pkname], kind='LEFT OUTER JOIN', allow_lookup=False)[0]
                for f in model._meta.concrete_fields:
                    cols.append('%s."%s"' % (_q(alias), f.column))
                    kinds.append(('sr', path, f, model))
        return cols, kinds, params

    def _order_sql(self, comp):
        ob = self.query.order_by
        if ob is None:
            ob = list(self.model._meta.ordering or []) if self.query.default_ordering else []
        parts = []
        params = []
        for o in ob:
            desc = False
            if isinstance(o, OrderBy):
                s, p = o.expression.as_sql(comp)
                desc = o.descending
                params += p
            elif isinstance(o, Combinable):
                s, p = o.as_sql(comp)
                params += p
            elif o == '?':
                parts.append('RANDOM() ASC')
                continue
            else:
                desc = o.startswith('-')
                n = o.lstrip('-')
                if n in self.query.annotations:
                    s, p = self.query.annotations[n].as_sql(comp)
                    params += p
                else:
                    if n == 'pk':
                        n = self.model._meta.pk.name
                    r = comp.resolve(n.split('__'), kind='LEFT OUTER JOIN', allow_lookup=False)
                    alias, field = r[0], r[1]
                    s = '%s."%s"' % (_q(alias), field.column)
            if not self.query.standard_ordering:
                desc = not desc
            parts.append('%s %s' % (s, 'DESC' if desc else 'ASC'))
        return parts, params

    def _has_agg(self):
        return any(getattr(a, 'is_aggregate', False) or _contains_agg(a) for a in self.query.annotations.values())

    def _compile_select(self, count=False, exists=False, outer=None):
        if self.query.empty:
            raise EmptyResultSet()
        comp = Compiler(self.query)
        where, wp = comp.compile_q(self.query.where)
        cols, kinds, cp = self._select_cols(comp)
        order, op = self._order_sql(comp)
        group = ''
        if self._has_agg():
            if self._fields is not None:
                g = [c for c, k in zip(cols, kinds) if k[0] == 'field']
            else:
                g = ['"%s"."%s"' % (comp.base, f.column) for f in self.model._meta.concrete_fields]
            if g:
                group = ' GROUP BY ' + ', '.join(g)
        sel = 'SELECT %s%s' % ('DISTINCT ' if self.query.distinct else '', ', '.join(cols))
        sql = '%s FROM "%s"' % (sel, comp.base)
        for j in comp.joins:
            sql += ' ' + j.sql()
        if where:
            sql += ' WHERE ' + where
        sql += group
        if order:
            sql += ' ORDER BY ' + ', '.join(order)
        if self.query.high is not None:
            sql += ' LIMIT %d' % (self.query.high - self.query.low)
            if self.query.low:
                sql += ' OFFSET %d' % self.query.low
        elif self.query.low:
            sql += ' LIMIT -1 OFFSET %d' % self.query.low
        self._kinds = kinds
        return sql, cp + wp + op

    def _execute(self):
        from django.db import connection
        try:
            sql, params = self._compile_select()
        except EmptyResultSet:
            return []
        cur = connection.cursor()
        cur.execute(sql, params)
        return cur.fetchall()

    def _convert_row(self, row):
        out = []
        for v, k in zip(row, self._kinds):
            if k[0] == 'field':
                out.append(k[1].from_db_value(v))
            elif k[0] == 'sr':
                out.append(k[2].from_db_value(v))
            else:
                a = self.query.annotations[k[1]]
                conv = getattr(a, 'convert', None)
                if conv:
                    v = conv(v)
                of = getattr(a, 'output_field', None)
                if of is not None and v is not None:
                    v = of.from_db_value(v)
                elif isinstance(a, Aggregate) and v is not None and a.source_name:
                    try:
                        f = Compiler(self.query).resolve(a.source_name.split('__'), allow_lookup=False)[1]
                        if type(f).__name__ == 'DecimalField' and a.name in ('Sum', 'Max', 'Min'):
                            v = f.from_db_value(v)
                        elif type(f).__name__ == 'DecimalField' and a.name == 'Avg':
                            v = decimal.Decimal(str(v))
                        elif a.name == 'Avg':
                            v = float(v)
                        elif type(f).__name__ in ('DateField', 'DateTimeField') and a.name in ('Max', 'Min'):
                            v = f.from_db_value(v)
                    except Exception:
                        pass
                out.append(v)
        return out

    def _fetch_all(self):
        if self._result_cache is not None:
            return
        rows = self._execute()
        res = []
        if self._fields is not None:
            names = list(self._fields) or [f.attname for f in self.model._meta.concrete_fields] + list(self.query.annotations)
            for r in rows:
                vals = self._convert_row(r)
                if self._iterable == 'dict':
                    res.append(dict(zip(names, vals)))
                elif self._flat:
                    res.append(vals[0])
                elif self._named:
                    res.append(namedtuple('Row', [n.replace('__', '_') for n in names])(*vals))
                else:
                    res.append(tuple(vals))
        else:
            fields = self.model._meta.concrete_fields
            n = len(fields)
            for r in rows:
                vals = self._convert_row(r)
                obj = self.model.from_db('default', [f.attname for f in fields], vals[:n])
                rel = {}
                for kd, v in zip(self._kinds[n:], vals[n:]):
                    if kd[0] == 'sr':
                        rel.setdefault(kd[1], (kd[3], [], []))
                        rel[kd[1]][1].append(kd[2].attname)
                        rel[kd[1]][2].append(v)
                    else:
                        setattr(obj, kd[1], v)
                for path in sorted(rel, key=lambda p: p.count('__')):
                    model, names, vs = rel[path]
                    parent = obj
                    *head, last = path.split('__')
                    for h in head:
                        parent = parent._state.fields_cache.get(h)
                        if parent is None:
                            break
                    if parent is None:
                        continue
                    pkv = vs[names.index(model._meta.pk.attname)]
                    parent._state.fields_cache[last] = None if pkv is None else model.from_db('default', names, vs)
                res.append(obj)
        self._result_cache = res

    # --- protokoły Pythona ---
    def __iter__(self):
        self._fetch_all()
        return iter(self._result_cache)

    def __len__(self):
        self._fetch_all()
        return len(self._result_cache)

    def __bool__(self):
        self._fetch_all()
        return bool(self._result_cache)

    def __getitem__(self, k):
        if not isinstance(k, (int, slice)):
            raise TypeError('QuerySet indices must be integers or slices, not %s.' % type(k).__name__)
        if (isinstance(k, int) and k < 0) or (isinstance(k, slice) and ((k.start is not None and k.start < 0) or (k.stop is not None and k.stop < 0))):
            raise ValueError('Negative indexing is not supported.')
        if self._result_cache is not None:
            return self._result_cache[k]
        c = self._clone()
        if isinstance(k, slice):
            if k.step not in (None, 1):
                c._fetch_all()
                return c._result_cache[k] if False else list(c)[k]
            lo = (k.start or 0) + c.query.low
            hi = None
            if k.stop is not None:
                hi = c.query.low + k.stop
                if c.query.high is not None:
                    hi = min(hi, c.query.high)
            c.query.low, c.query.high = lo, hi
            return c
        c.query.low = c.query.low + k
        c.query.high = c.query.low + 1
        res = list(c)
        if not res:
            raise IndexError('list index out of range')
        return res[0]

    def __repr__(self):
        data = list(self[:REPR_OUTPUT_SIZE + 1]) if self._result_cache is None else self._result_cache[:REPR_OUTPUT_SIZE + 1]
        if len(data) > REPR_OUTPUT_SIZE:
            data = data[:REPR_OUTPUT_SIZE]
            return '<%s %s>' % (type(self).__name__, repr(data)[:-1] + ", '...(remaining elements truncated)...']")
        return '<%s %r>' % (type(self).__name__, data)

    def __and__(self, other):
        c = self._clone()
        c.query.where = c.query.where & other.query.where if other.query.where.children else c.query.where
        return c

    def __or__(self, other):
        c = self._clone()
        if not self.query.where.children or not other.query.where.children:
            c.query.where = Q()
        else:
            c.query.where = self.query.where | other.query.where
        return c

    def __deepcopy__(self, memo):
        c = self._clone()
        return c

    def __class_getitem__(cls, *a):
        return cls

    # --- pobieranie ---
    def get(self, *args, **kwargs):
        c = self.filter(*args, **kwargs) if (args or kwargs) else self._clone()
        if not c.query.distinct and c.query.high is None:
            c.query.order_by = []
            c.query.high = MAX_GET_RESULTS
        res = list(c)
        n = len(res)
        if n == 1:
            return res[0]
        if not n:
            raise self.model.DoesNotExist('%s matching query does not exist.' % self.model._meta.object_name)
        raise self.model.MultipleObjectsReturned('get() returned more than one %s -- it returned %s!' % (
            self.model._meta.object_name, n if n < MAX_GET_RESULTS else 'more than %s' % (MAX_GET_RESULTS - 1)))

    def count(self):
        if self._result_cache is not None:
            return len(self._result_cache)
        from django.db import connection
        try:
            if self.query.distinct or self.query.low or self.query.high is not None or self._has_agg() or self._fields is not None and self.query.distinct:
                sql, params = self._compile_select()
                sql = 'SELECT COUNT(*) FROM (%s) subquery' % sql
            else:
                c = self._clone()
                comp = Compiler(c.query)
                where, wp = comp.compile_q(c.query.where)
                if c.query.empty:
                    return 0
                sql = 'SELECT COUNT(*) AS "__count" FROM "%s"' % comp.base
                for j in comp.joins:
                    sql += ' ' + j.sql()
                if where:
                    sql += ' WHERE ' + where
                params = wp
        except EmptyResultSet:
            return 0
        cur = connection.cursor()
        cur.execute(sql, params)
        return cur.fetchone()[0]

    def exists(self):
        if self._result_cache is not None:
            return bool(self._result_cache)
        c = self._clone()
        c.query.order_by = []
        if c.query.high is None:
            c.query.high = c.query.low + 1
        return bool(c._execute())

    def contains(self, obj):
        return self.filter(pk=obj.pk).exists()

    def first(self):
        c = self if self.ordered else self.order_by('pk')
        for o in c[:1]:
            return o
        return None

    def last(self):
        c = self.reverse() if self.ordered else self.order_by('-pk')
        for o in c[:1]:
            return o
        return None

    def _earliest(self, fields, desc):
        if not fields:
            gl = self.model._meta.get_latest_by
            if gl is None:
                raise ValueError("earliest() and latest() require either fields as positional arguments or 'get_latest_by' in the model's Meta.")
            fields = (gl,) if isinstance(gl, str) else tuple(gl)
        c = self._clone()
        c.query.order_by = [('-' if desc ^ f.startswith('-') else '') + f.lstrip('-') for f in fields]
        c.query.high = 1
        res = list(c)
        if not res:
            raise self.model.DoesNotExist('%s matching query does not exist.' % self.model._meta.object_name)
        return res[0]

    def latest(self, *fields):
        return self._earliest(fields, True)

    def earliest(self, *fields):
        return self._earliest(fields, False)

    def in_bulk(self, id_list=None, field_name='pk'):
        qs = self if id_list is None else self.filter(**{'%s__in' % field_name: list(id_list)})
        return {getattr(o, field_name if field_name != 'pk' else 'pk'): o for o in qs}

    def iterator(self, chunk_size=None):
        return iter(self._clone())

    def values(self, *fields, **expressions):
        c = self._clone()
        for k, v in expressions.items():
            c.query.annotations[k] = v if hasattr(v, 'as_sql') else F(v)
        c._fields = tuple(fields) + tuple(expressions)
        c._iterable = 'dict'
        if not fields and not expressions:
            c._fields = ()
        c._validate_fields()
        return c

    def values_list(self, *fields, flat=False, named=False):
        if flat and named:
            raise TypeError("'flat' and 'named' can't be used together.")
        if flat and len(fields) > 1:
            raise TypeError("'flat' is not valid when values_list is called with more than one field.")
        c = self._clone()
        c._fields = tuple(fields)
        c._iterable = 'tuple'
        c._flat, c._named = flat, named
        c._validate_fields()
        return c

    def _validate_fields(self):
        comp = Compiler(self.query)
        for n in self._fields or ():
            if n not in self.query.annotations:
                comp.resolve(n.split('__'), allow_lookup=False)

    def dates(self, field_name, kind, order='ASC'):
        vals = sorted({getattr(o, field_name).replace(day=1) if kind == 'month' else getattr(o, field_name).replace(month=1, day=1) if kind == 'year' else getattr(o, field_name) for o in self if getattr(o, field_name)})
        return vals if order == 'ASC' else list(reversed(vals))

    def aggregate(self, *args, **kwargs):
        for a in args:
            kwargs[a.default_alias()] = a
        from django.db import connection
        if not kwargs:
            return {}
        for k, v in kwargs.items():
            if not getattr(v, 'is_aggregate', False) and not _contains_agg(v):
                raise TypeError('%s is not an aggregate expression' % k)
        c = self._clone()
        c.query.annotations = dict(c.query.annotations)
        comp = Compiler(c.query)
        if c.query.empty:
            return {k: (0 if type(v).__name__ == 'Count' else v.default) for k, v in kwargs.items()}
        exprs, params = [], []
        for k, v in kwargs.items():
            s, p = v.as_sql(comp)
            exprs.append('%s AS "%s"' % (s, k))
            params += p
        where, wp = comp.compile_q(c.query.where)
        if self.query.low or self.query.high is not None or self.query.distinct:
            inner, ip = self._compile_select()
            sub_aggs = []
            for k, v in kwargs.items():
                n = v.source_name or '*'
                sub_aggs.append('%s(%s%s) AS "%s"' % (v.function, 'DISTINCT ' if v.distinct else '', '"%s"' % self.model._meta.get_field(n).column if n != '*' else '*', k))
            sql = 'SELECT %s FROM (%s) subquery' % (', '.join(sub_aggs), inner)
            params = ip
        else:
            sql = 'SELECT %s FROM "%s"' % (', '.join(exprs), comp.base)
            for j in comp.joins:
                sql += ' ' + j.sql()
            if where:
                sql += ' WHERE ' + where
            params = params + wp
        cur = connection.cursor()
        cur.execute(sql, params)
        row = cur.fetchone()
        out = {}
        for (k, v), val in zip(kwargs.items(), row):
            conv = getattr(v, 'convert', None)
            if conv:
                val = conv(val)
            elif val is not None and v.source_name:
                try:
                    f = Compiler(self.query).resolve(v.source_name.split('__'), allow_lookup=False)[1]
                    tn = type(f).__name__
                    if tn == 'DecimalField':
                        val = f.from_db_value(val) if v.name in ('Sum', 'Max', 'Min') else decimal.Decimal(str(val))
                    elif v.name == 'Avg':
                        val = float(val)
                    elif tn in ('DateField', 'DateTimeField') and v.name in ('Max', 'Min'):
                        val = f.from_db_value(val)
                except Exception:
                    pass
            out[k] = val
        return out

    # --- zapis ---
    def create(self, **kwargs):
        obj = self.model(**kwargs)
        obj.save(force_insert=True)
        return obj

    def bulk_create(self, objs, batch_size=None, ignore_conflicts=False, update_conflicts=False, update_fields=None, unique_fields=None):
        objs = list(objs)
        for o in objs:
            o.save(force_insert=True)
        return objs

    def bulk_update(self, objs, fields, batch_size=None):
        n = 0
        for o in objs:
            o.save(update_fields=fields)
            n += 1
        return n

    def get_or_create(self, defaults=None, **kwargs):
        try:
            return self.get(**kwargs), False
        except self.model.DoesNotExist:
            params = {k: v for k, v in kwargs.items() if '__' not in k}
            params.update({k: (v() if callable(v) else v) for k, v in (defaults or {}).items()})
            return self.create(**params), True

    def update_or_create(self, defaults=None, create_defaults=None, **kwargs):
        try:
            obj = self.get(**kwargs)
        except self.model.DoesNotExist:
            params = {k: v for k, v in kwargs.items() if '__' not in k}
            params.update(create_defaults if create_defaults is not None else (defaults or {}))
            return self.create(**params), True
        for k, v in (defaults or {}).items():
            setattr(obj, k, v() if callable(v) else v)
        obj.save()
        return obj, False

    def update(self, **kwargs):
        self._check_slice('update')
        if not kwargs:
            return 0
        from django.db import connection
        sets, params = [], []
        c = self._clone()
        comp = Compiler(c.query)
        comp.base = self.model._meta.db_table
        for k, v in kwargs.items():
            f = self.model._meta.get_field(k)
            if f.many_to_many or not f.concrete:
                raise FieldError('Cannot update model field %r (only non-relations and foreign keys permitted).' % f)
            if hasattr(v, 'as_sql'):
                s, p = v.as_sql(comp)
                sets.append('"%s" = %s' % (f.column, s))
                params += p
            else:
                sets.append('"%s" = %%s' % f.column)
                params.append(f.get_db_prep_value(v))
        for f in self.model._meta.concrete_fields:
            if getattr(f, 'auto_now', False) and f.name not in kwargs:
                sets.append('"%s" = %%s' % f.column)
                params.append(f.get_db_prep_value(f.pre_save(type('O', (), {})(), False)) if False else f.get_db_prep_value(__import__('django.utils.timezone', fromlist=['now']).now()))
        try:
            where, wp = comp.compile_q(c.query.where)
        except EmptyResultSet:
            return 0
        if c.query.empty:
            return 0
        sql = 'UPDATE "%s" SET %s' % (comp.base, ', '.join(sets))
        if comp.joins:
            pk = self.model._meta.pk.column
            inner = 'SELECT "%s"."%s" FROM "%s" %s%s' % (comp.base, pk, comp.base, ' '.join(j.sql() for j in comp.joins), ' WHERE ' + where if where else '')
            sql += ' WHERE "%s"."%s" IN (%s)' % (comp.base, pk, inner)
        elif where:
            sql += ' WHERE ' + where
        cur = connection.cursor()
        cur.execute(sql, params + wp)
        return cur.rowcount

    update.alters_data = True

    def delete(self):
        self._check_slice('delete')
        if self._fields is not None:
            raise TypeError('Cannot call delete() after .values() or .values_list()')
        from .deletion import Collector
        objs = list(self._clone().order_by())
        if not objs:
            return 0, {}
        col = Collector()
        col.collect(objs)
        return col.delete()

    delete.alters_data = True
    queryset_only = True

    def explain(self, **kw):
        sql, params = self._compile_select()
        return 'EXPLAIN ' + sql % tuple(params)


def _contains_agg(e):
    if getattr(e, 'is_aggregate', False):
        return True
    for a in ('lhs', 'rhs', 'expression'):
        x = getattr(e, a, None)
        if x is not None and _contains_agg(x):
            return True
    for x in getattr(e, 'source_expressions', []):
        if _contains_agg(x):
            return True
    return False


class EmptyQuerySet:
    pass


class RawQuerySet:
    def __init__(self, raw_query, model=None, params=(), translations=None):
        self.raw_query, self.model, self.params = raw_query, model, list(params or [])
        self.translations = translations or {}

    def __iter__(self):
        from django.db import connection
        cur = connection.cursor()
        cur.execute(self.raw_query, self.params if self.params else None)
        cols = [self.translations.get(d[0], d[0]) for d in cur.description]
        fields = {f.column: f for f in self.model._meta.concrete_fields}
        pkc = self.model._meta.pk.column
        if pkc not in cols:
            from django.core.exceptions import FieldDoesNotExist
            raise FieldDoesNotExist('Raw query must include the primary key')
        for row in cur.fetchall():
            obj = self.model.from_db('default', [], [])
            for c, v in zip(cols, row):
                if c in fields:
                    obj.__dict__[fields[c].attname] = fields[c].from_db_value(v)
                else:
                    setattr(obj, c, v)
            yield obj

    def __getitem__(self, k):
        return list(self)[k]

    def __len__(self):
        return len(list(self))

    def __repr__(self):
        return '<RawQuerySet: %s>' % (self.raw_query % tuple(self.params) if self.params else self.raw_query)

    @property
    def columns(self):
        from django.db import connection
        cur = connection.cursor()
        cur.execute(self.raw_query, self.params if self.params else None)
        return [d[0] for d in cur.description]
