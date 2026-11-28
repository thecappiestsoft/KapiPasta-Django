from django.db.models.expressions import Func, Value, F


class Lower(Func):
    function = 'LOWER'


class Upper(Func):
    function = 'UPPER'


class Length(Func):
    function = 'LENGTH'


class Coalesce(Func):
    function = 'COALESCE'


class Concat(Func):
    def as_sql(self, compiler):
        parts, params = [], []
        for e in self.source_expressions:
            s, p = e.as_sql(compiler)
            parts.append('COALESCE(%s, \'\')' % s)
            params += p
        return '(%s)' % ' || '.join(parts), params


class Round(Func):
    function = 'ROUND'

    def __init__(self, expression, precision=0, **extra):
        super().__init__(expression, Value(precision), **extra)


class Abs(Func):
    function = 'ABS'


class Now(Func):
    template = 'CURRENT_TIMESTAMP'


class ExtractYear(Func):
    template = "CAST(strftime('%%%%Y', %(expressions)s) AS INTEGER)"


class ExtractMonth(Func):
    template = "CAST(strftime('%%%%m', %(expressions)s) AS INTEGER)"


class Cast(Func):
    template = 'CAST(%(expressions)s AS %(db_type)s)'

    def __init__(self, expression, output_field):
        super().__init__(expression, output_field=output_field, db_type=output_field.db_type())
