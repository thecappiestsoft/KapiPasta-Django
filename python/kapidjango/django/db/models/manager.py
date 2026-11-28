import inspect

from .query import QuerySet, RawQuerySet


class BaseManager:
    creation_counter = 0
    auto_created = False
    use_in_migrations = False
    _queryset_class = QuerySet

    def __init__(self):
        self.model = None
        self.name = None
        self.creation_counter = BaseManager.creation_counter
        BaseManager.creation_counter += 1

    def contribute_to_class(self, cls, name):
        self.name = self.name or name
        self.model = cls
        setattr(cls, name, ManagerDescriptor(self))
        cls._meta.managers.append(self)

    def get_queryset(self):
        return self._queryset_class(model=self.model)

    def all(self):
        return self.get_queryset()

    def raw(self, raw_query, params=(), translations=None):
        return RawQuerySet(raw_query, self.model, params, translations)

    def __class_getitem__(cls, *a):
        return cls

    @classmethod
    def from_queryset(cls, qs_class, class_name=None):
        attrs = {'_queryset_class': qs_class}
        for name, meth in inspect.getmembers(qs_class, predicate=inspect.isfunction):
            if name.startswith('_') or hasattr(cls, name) or getattr(meth, 'queryset_only', False):
                continue
            attrs[name] = _proxy(name)
        return type(class_name or '%sFrom%s' % (cls.__name__, qs_class.__name__), (cls,), attrs)

    def __repr__(self):
        return '<django.db.models.manager.Manager object at 0x0>' if self.model is None else '<django.db.models.manager.Manager object at 0x0>'

    def __copy__(self):
        m = self.__class__.__new__(self.__class__)
        m.__dict__.update(self.__dict__)
        m.model = None
        return m


def _proxy(name):
    def m(self, *a, **k):
        return getattr(self.get_queryset(), name)(*a, **k)
    m.__name__ = name
    return m


for _n in ['filter', 'exclude', 'get', 'count', 'create', 'get_or_create', 'update_or_create', 'order_by', 'first', 'last',
           'exists', 'values', 'values_list', 'annotate', 'aggregate', 'bulk_create', 'bulk_update', 'none', 'distinct',
           'in_bulk', 'latest', 'earliest', 'select_related', 'prefetch_related', 'only', 'defer', 'reverse', 'iterator',
           'dates', 'update', 'complex_filter', 'using', 'contains', 'alias', 'extra', 'select_for_update', 'explain']:
    setattr(BaseManager, _n, _proxy(_n))


class Manager(BaseManager):
    pass


class ManagerDescriptor:
    def __init__(self, manager):
        self.manager = manager

    def __get__(self, instance, cls=None):
        if instance is not None:
            raise AttributeError("Manager isn't accessible via %s instances" % cls.__name__)
        return self.manager


class RelatedManager(Manager):
    """kategoria.produkt_set (odwrotna strona ForeignKey)."""

    def __init__(self, field, instance):
        super().__init__()
        self.field, self.instance = field, instance
        self.model = field.model

    def _check(self):
        if self.instance.pk is None:
            raise ValueError('%r instance needs to have a primary key value before this relationship can be used.' % self.instance)

    def get_queryset(self):
        self._check()
        return self.model._default_manager.get_queryset().filter(**{self.field.name: self.instance.pk})

    def create(self, **kw):
        self._check()
        kw[self.field.name] = self.instance
        return self.model._default_manager.create(**kw)

    def get_or_create(self, **kw):
        kw[self.field.name] = self.instance
        return self.model._default_manager.get_or_create(**kw)

    def add(self, *objs, bulk=True):
        self._check()
        for o in objs:
            setattr(o, self.field.name, self.instance)
            o.save()

    def remove(self, *objs, bulk=True):
        if not self.field.null:
            raise AttributeError("'RelatedManager' object has no attribute 'remove'")
        for o in objs:
            setattr(o, self.field.name, None)
            o.save()

    def clear(self, bulk=True):
        if not self.field.null:
            raise AttributeError("'RelatedManager' object has no attribute 'clear'")
        self.get_queryset().update(**{self.field.name: None})

    def set(self, objs, bulk=True, clear=False):
        objs = list(objs)
        if self.field.null:
            for o in self.get_queryset():
                if o not in objs:
                    setattr(o, self.field.name, None)
                    o.save()
        self.add(*objs)

    def __repr__(self):
        return '<django.db.models.fields.related_descriptors.create_reverse_many_to_one_manager.<locals>.RelatedManager object at 0x0>'


class ManyRelatedManager(Manager):
    """produkt.tagi (ManyToMany) – add/remove/set/clear."""

    def __init__(self, field, instance, reverse=False):
        super().__init__()
        self.field, self.instance, self.reverse = field, instance, reverse
        self.model = field.model if reverse else field.remote_field_model()
        if instance.pk is None:
            raise ValueError('"%r" needs to have a value for field "id" before this many-to-many relationship can be used.' % instance)
        if reverse:
            self.src_col, self.dst_col = field.m2m_reverse_name(), field.m2m_column_name()
        else:
            self.src_col, self.dst_col = field.m2m_column_name(), field.m2m_reverse_name()

    def _ids(self):
        from django.db import connection
        cur = connection.cursor()
        cur.execute('SELECT "%s" FROM "%s" WHERE "%s" = %%s' % (self.dst_col, self.field.m2m_db_table(), self.src_col), [self.instance.pk])
        return [r[0] for r in cur.fetchall()]

    def get_queryset(self):
        if self.reverse:
            return self.model._default_manager.get_queryset().filter(**{self.field.name: self.instance.pk})
        return self.model._default_manager.get_queryset().filter(**{self.field.related_query_name(): self.instance.pk})

    def _pk(self, o):
        if hasattr(o, '_meta'):
            if o.pk is None:
                raise ValueError('Cannot add "%r": instance is on database "default", value is on database "None"' % o)
            return o.pk
        return o

    def add(self, *objs, through_defaults=None):
        from django.db import connection
        from .signals import m2m_changed
        have = set(self._ids())
        cur = connection.cursor()
        new = []
        for o in objs:
            pk = self._pk(o)
            if pk not in have:
                cur.execute('INSERT INTO "%s" ("%s", "%s") VALUES (%%s, %%s)' % (self.field.m2m_db_table(), self.src_col, self.dst_col), [self.instance.pk, pk])
                have.add(pk)
                new.append(pk)
        m2m_changed.send(sender=self.field.model, instance=self.instance, action='post_add', pk_set=set(new), reverse=self.reverse, model=self.model)

    def remove(self, *objs):
        from django.db import connection
        cur = connection.cursor()
        for o in objs:
            cur.execute('DELETE FROM "%s" WHERE "%s" = %%s AND "%s" = %%s' % (self.field.m2m_db_table(), self.src_col, self.dst_col), [self.instance.pk, self._pk(o)])

    def clear(self):
        from django.db import connection
        cur = connection.cursor()
        cur.execute('DELETE FROM "%s" WHERE "%s" = %%s' % (self.field.m2m_db_table(), self.src_col), [self.instance.pk])

    def set(self, objs, clear=False, through_defaults=None):
        objs = list(objs)
        want = [self._pk(o) for o in objs]
        if clear:
            self.clear()
            self.add(*want)
            return
        have = set(self._ids())
        self.remove(*[x for x in have if x not in want])
        self.add(*[x for x in want if x not in have])

    def create(self, **kw):
        o = self.model._default_manager.create(**kw)
        self.add(o)
        return o

    def __repr__(self):
        return '<django.db.models.fields.related_descriptors.create_forward_many_to_many_manager.<locals>.ManyRelatedManager object at 0x0>'
