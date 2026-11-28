class UniqueConstraint:
    def __init__(self, *expressions, fields=(), name=None, condition=None, **kw):
        self.fields, self.name = tuple(fields), name


class CheckConstraint:
    def __init__(self, *, check=None, condition=None, name=None, **kw):
        self.check, self.name = check or condition, name


class Index:
    def __init__(self, *expressions, fields=(), name=None, **kw):
        self.fields, self.name = fields, name
