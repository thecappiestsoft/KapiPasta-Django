from django.core.exceptions import FieldDoesNotExist

DEFAULT_NAMES = ('verbose_name', 'verbose_name_plural', 'db_table', 'ordering', 'unique_together', 'permissions',
                 'get_latest_by', 'abstract', 'app_label', 'default_permissions', 'proxy', 'indexes', 'constraints',
                 'managed', 'default_related_name', 'base_manager_name', 'default_manager_name', 'index_together',
                 'db_table_comment', 'required_db_features', 'select_on_save', 'order_with_respect_to', 'swappable')


def _camel_to_words(n):
    import re
    return re.sub(r'(((?<=[a-z])[A-Z])|([A-Z](?![A-Z]|$)))', r' \1', n).lower().strip()


class Options:
    def __init__(self, meta, app_label=None):
        self.meta = meta
        self.local_fields = []
        self.local_many_to_many = []
        self.related_objects = []
        self.verbose_name = None
        self.verbose_name_plural = None
        self.db_table = ''
        self.ordering = []
        self.unique_together = []
        self.permissions = []
        self.default_permissions = ('add', 'change', 'delete', 'view')
        self.get_latest_by = None
        self.abstract = False
        self.app_label = app_label
        self.proxy = False
        self.managed = True
        self.constraints = []
        self.indexes = []
        self.pk = None
        self.model = None
        self.managers = []
        self.default_related_name = None
        self.parents = {}
        self.swapped = None
        if meta:
            for k, v in vars(meta).items():
                if not k.startswith('_') and k not in DEFAULT_NAMES:
                    raise TypeError("'class Meta' got invalid attribute(s): %s" % k)
            for k in DEFAULT_NAMES:
                if k == 'abstract' and k not in vars(meta):
                    continue
                if hasattr(meta, k):
                    setattr(self, k, getattr(meta, k))
        if self.unique_together and isinstance(self.unique_together[0], str):
            self.unique_together = [tuple(self.unique_together)]

    def contribute_to_class(self, cls, name):
        self.model = cls
        self.object_name = cls.__name__
        self.model_name = self.object_name.lower()
        if self.verbose_name is None:
            self.verbose_name = _camel_to_words(self.object_name)
        if self.verbose_name_plural is None:
            self.verbose_name_plural = str(self.verbose_name) + 's'
        if not self.db_table:
            self.db_table = '%s_%s' % (self.app_label, self.model_name)
        cls._meta = self

    @property
    def label(self):
        return '%s.%s' % (self.app_label, self.object_name)

    @property
    def label_lower(self):
        return '%s.%s' % (self.app_label, self.model_name)

    def add_field(self, field, private=False, m2m=False):
        if m2m or field.many_to_many:
            self.local_many_to_many.append(field)
            self.local_many_to_many.sort()
        else:
            self.local_fields.append(field)
            self.local_fields.sort()
        if field.primary_key and self.pk is None:
            self.pk = field

    @property
    def fields(self):
        return list(self.local_fields) + list(self.local_many_to_many) if False else list(self.local_fields)

    @property
    def concrete_fields(self):
        return [f for f in self.local_fields]

    @property
    def many_to_many(self):
        return list(self.local_many_to_many)

    def get_fields(self, include_hidden=False):
        return [r for r in self.related_objects if include_hidden or not r.hidden] + list(self.local_fields) + list(self.local_many_to_many)

    def get_field(self, name):
        for f in self.local_fields + self.local_many_to_many:
            if f.name == name or f.attname == name:
                return f
        for r in self.related_objects:
            if r.name == name:
                return r
        raise FieldDoesNotExist("%s has no field named '%s'" % (self.object_name, name))

    def get_parent_list(self):
        return []

    @property
    def editable_fields(self):
        return [f for f in self.local_fields + self.local_many_to_many if f.editable and not f.primary_key]

    def __repr__(self):
        return '<Options for %s>' % self.object_name

    @property
    def app_config(self):
        from django.apps import apps
        return apps.app_configs.get(self.app_label)
