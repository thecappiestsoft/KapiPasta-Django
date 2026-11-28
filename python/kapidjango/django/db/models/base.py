import copy

from django.core.exceptions import ObjectDoesNotExist, MultipleObjectsReturned, ValidationError, FieldDoesNotExist, NON_FIELD_ERRORS
from .fields import Field, AutoField, BigAutoField, NOT_PROVIDED
from .options import Options


class ModelState:
    def __init__(self):
        self.adding = True
        self.db = None
        self.fields_cache = {}
        self.unsaved_related = {}


class _StateDescriptor:
    def __get__(self, inst, cls=None):
        if inst is None:
            return self
        s = inst.__dict__.get('_state_')
        if s is None:
            s = inst.__dict__['_state_'] = ModelState()
        return s


def _subclass_exception(name, bases, module, parent):
    return type(name, bases, {'__module__': module, '__qualname__': '%s.%s' % (parent.__qualname__, name)})


class ModelBase(type):
    def __new__(mcs, name, bases, attrs, **kwargs):
        parents = [b for b in bases if isinstance(b, ModelBase)]
        if not parents:
            return super().__new__(mcs, name, bases, attrs, **kwargs)
        module = attrs.get('__module__')
        meta = attrs.pop('Meta', None)
        contributable = {}
        plain = {'__module__': module}
        if '__qualname__' in attrs:
            plain['__qualname__'] = attrs['__qualname__']
        for k, v in list(attrs.items()):
            if k in ('__module__', '__qualname__'):
                continue
            if hasattr(v, 'contribute_to_class') and not isinstance(v, type):
                contributable[k] = v
            else:
                plain[k] = v
        new = super().__new__(mcs, name, bases, plain, **kwargs)
        abstract = vars(meta).get('abstract', False) if meta is not None else False
        app_label = getattr(meta, 'app_label', None)
        from django.apps import apps
        if app_label is None and not abstract:
            cfg = apps.get_containing_app_config(module)
            if cfg is None:
                if apps.ready:
                    raise RuntimeError("Model class %s.%s doesn't declare an explicit app_label and isn't in an application in INSTALLED_APPS." % (module, name))
                app_label = module.split('.')[0] if '.' in module else module
            else:
                app_label = cfg.label
        # dziedziczenie Meta z klas abstrakcyjnych
        base_meta = None
        for p in parents:
            if getattr(p, '_meta', None) is not None and p._meta.abstract:
                base_meta = p._meta.meta
        if meta is None and base_meta is not None:
            meta = type('Meta', (base_meta,), {})
            if 'abstract' in vars(base_meta):
                pass
        opts = Options(meta, app_label)
        if abstract:
            opts.abstract = True
        elif meta is not None and getattr(meta, 'abstract', False) and 'abstract' not in vars(meta):
            opts.abstract = False
        opts.contribute_to_class(new, '_meta')
        if not opts.abstract:
            new.DoesNotExist = _subclass_exception('DoesNotExist', tuple(p.DoesNotExist for p in parents if hasattr(p, '_meta') and not p._meta.abstract) or (ObjectDoesNotExist,), module, new)
            new.MultipleObjectsReturned = _subclass_exception('MultipleObjectsReturned', tuple(p.MultipleObjectsReturned for p in parents if hasattr(p, '_meta') and not p._meta.abstract) or (MultipleObjectsReturned,), module, new)
        # pola z klas abstrakcyjnych
        for p in parents:
            pm = getattr(p, '_meta', None)
            if pm is not None and pm.abstract:
                for f in pm.local_fields + pm.local_many_to_many:
                    if f.name not in contributable:
                        nf = copy.copy(f)
                        nf.model = None
                        contributable[f.name] = nf
                for mname, mgr in getattr(p, '_abstract_managers', {}).items():
                    if mname not in contributable:
                        contributable[mname] = copy.copy(mgr)
        # pola po kolei (wg creation_counter), potem reszta
        items = sorted(contributable.items(), key=lambda kv: getattr(kv[1], 'creation_counter', 0))
        for k, v in items:
            v.contribute_to_class(new, k)
        if opts.abstract:
            new.Meta = meta
            new._abstract_managers = {k: v for k, v in contributable.items() if type(v).__name__.endswith('Manager') or hasattr(v, 'get_queryset')}
            return new
        if opts.pk is None:
            from django.conf import settings
            auto = getattr(settings, 'DEFAULT_AUTO_FIELD', 'django.db.models.AutoField') if settings.configured else 'django.db.models.AutoField'
            cfg = apps.app_configs.get(app_label)
            if cfg is not None and getattr(cfg, 'default_auto_field', None):
                auto = cfg.default_auto_field
            fcls = BigAutoField if str(auto).endswith('BigAutoField') else AutoField
            f = fcls(verbose_name='ID', primary_key=True, auto_created=True)
            f.creation_counter = -1
            f.contribute_to_class(new, 'id')
            opts.local_fields.sort()
            opts.pk = f
        if not opts.managers:
            from .manager import Manager
            if 'objects' in vars(new) and not hasattr(vars(new)['objects'], 'get_queryset'):
                raise ValueError("Model %s must specify a custom Manager, because it has a field named 'objects'." % name)
            m = Manager()
            m.contribute_to_class(new, 'objects')
        new._default_manager = opts.managers[0]
        from .manager import Manager as _M
        bm = _M()
        bm.model = new
        bm.name = '_base_manager'
        new._base_manager = bm
        apps.register_model(app_label, new)
        _link_all()
        return new


def _link_all():
    from django.apps import apps
    for label, ms in apps.all_models.items():
        for m in ms.values():
            for f in m._meta.local_fields + m._meta.local_many_to_many:
                if f.is_relation and not getattr(f, 'linked', True):
                    f.try_link()


class Model(metaclass=ModelBase):
    _state = _StateDescriptor()

    def __init__(self, *args, **kwargs):
        opts = self._meta
        if opts.abstract:
            raise TypeError('Abstract models cannot be instantiated.')
        from . import signals
        signals.pre_init.send(sender=type(self), args=args, kwargs=kwargs)
        fields = opts.concrete_fields
        if len(args) > len(fields):
            raise IndexError('Number of args exceeds number of fields')
        for f, v in zip(fields, args):
            self.__dict__[f.attname] = v
        names = {f.name: f for f in fields}
        attnames = {f.attname: f for f in fields}
        done = {f.attname for f in fields[:len(args)]}
        for k, v in kwargs.items():
            if k in names and names[k].is_relation:
                setattr(self, k, v)
                done.add(names[k].attname)
            elif k in attnames:
                self.__dict__[k] = v if not hasattr(attnames[k], 'attr_class') else v
                done.add(k)
            elif k == 'pk':
                self.__dict__[opts.pk.attname] = v
                done.add(opts.pk.attname)
            else:
                m2m = [f.name for f in opts.many_to_many]
                if k in m2m:
                    raise TypeError('Direct assignment to the forward side of a many-to-many set is prohibited. Use %s.set() instead.' % k)
                prop = getattr(type(self), k, None)
                if isinstance(prop, property) and prop.fset is not None:
                    setattr(self, k, v)
                    continue
                raise TypeError("%s() got unexpected keyword arguments: '%s'" % (type(self).__name__, k))
        for f in fields:
            if f.attname not in done:
                self.__dict__[f.attname] = f.get_default()
        signals.post_init.send(sender=type(self), instance=self)

    @classmethod
    def from_db(cls, db, field_names, values):
        obj = cls.__new__(cls)
        for n, v in zip(field_names, values):
            obj.__dict__[n] = v
        obj._state.adding = False
        obj._state.db = 'default'
        return obj

    def _get_pk(self):
        return getattr(self, self._meta.pk.attname)

    def _set_pk(self, v):
        setattr(self, self._meta.pk.attname, v)

    pk = property(_get_pk, _set_pk)

    def __str__(self):
        return '%s object (%s)' % (type(self).__name__, self.pk)

    def __repr__(self):
        return '<%s: %s>' % (type(self).__name__, self)

    def __eq__(self, other):
        if not isinstance(other, Model):
            return NotImplemented
        if self._meta.label != other._meta.label:
            return False
        if self.pk is None:
            return self is other
        return self.pk == other.pk

    def __hash__(self):
        if self.pk is None:
            raise TypeError('Model instances without primary key value are unhashable')
        return hash(self.pk)

    def __reduce__(self):
        return (_unpickle, (self._meta.label, self.__dict__))

    def _prepare_related_fields_for_save(self, operation_name):
        for name, obj in list(self._state.unsaved_related.items()):
            if obj.pk is None:
                raise ValueError("%s() prohibited to prevent data loss due to unsaved related object '%s'." % (operation_name, name))
            f = self._meta.get_field(name)
            self.__dict__[f.attname] = obj.pk
            self._state.unsaved_related.pop(name)

    def save(self, force_insert=False, force_update=False, using=None, update_fields=None):
        from . import signals
        from django.db import connection
        self._prepare_related_fields_for_save('save')
        opts = self._meta
        cls = type(self)
        signals.pre_save.send(sender=cls, instance=self, raw=False, using='default', update_fields=update_fields)
        add = self._state.adding
        pkf = opts.pk
        pk = self.pk
        cur = connection.cursor()
        fields = [f for f in opts.concrete_fields if not f.primary_key or pk is not None]
        if update_fields is not None:
            ufs = set(update_fields)
            fields = [f for f in fields if f.name in ufs or f.attname in ufs]
        updated = False
        if pk is not None and not force_insert:
            vals = [(f, f.get_db_prep_value(f.pre_save(self, False))) for f in fields if not f.primary_key]
            if vals:
                sets = ', '.join('"%s" = %%s' % f.column for f, _ in vals)
                cur.execute('UPDATE "%s" SET %s WHERE "%s" = %%s' % (opts.db_table, sets, pkf.column), [v for _, v in vals] + [pkf.get_prep_value(pk)])
                updated = cur.rowcount > 0
            else:
                updated = cls._base_manager.filter(pk=pk).exists()
            if force_update and not updated:
                from django.db import DatabaseError
                raise DatabaseError('Forced update did not affect any rows.')
        if not updated:
            if update_fields is not None and pk is not None:
                from django.db import DatabaseError
                raise DatabaseError('Save with update_fields did not affect any rows.')
            ins = [f for f in opts.concrete_fields if not (f.primary_key and pk is None)]
            vals = [f.get_db_prep_value(f.pre_save(self, True)) for f in ins]
            if ins:
                cur.execute('INSERT INTO "%s" (%s) VALUES (%s)' % (opts.db_table, ', '.join('"%s"' % f.column for f in ins), ', '.join(['%s'] * len(ins))), vals)
            else:
                cur.execute('INSERT INTO "%s" DEFAULT VALUES' % opts.db_table)
            if pk is None:
                setattr(self, pkf.attname, cur.lastrowid)
            add = True
        self._state.adding = False
        self._state.db = 'default'
        signals.post_save.send(sender=cls, instance=self, created=not updated, update_fields=update_fields, raw=False, using='default')

    save.alters_data = True

    def delete(self, using=None, keep_parents=False):
        if self.pk is None:
            raise ValueError("%s object can't be deleted because its %s attribute is set to None." % (self._meta.object_name, self._meta.pk.attname))
        from .deletion import Collector
        c = Collector()
        c.collect([self])
        return c.delete()

    delete.alters_data = True

    def refresh_from_db(self, using=None, fields=None, from_queryset=None):
        found = list(type(self)._base_manager.filter(pk=self.pk).order_by()[:1])
        fresh = found[0] if found else None
        if fresh is None:
            raise type(self).DoesNotExist('%s matching query does not exist.' % self._meta.object_name)
        for f in self._meta.concrete_fields:
            if fields is None or f.attname in fields or f.name in fields:
                self.__dict__[f.attname] = fresh.__dict__[f.attname]
        if fields is None:
            self._state.fields_cache.clear()

    def serializable_value(self, field_name):
        try:
            f = self._meta.get_field(field_name)
        except FieldDoesNotExist:
            return getattr(self, field_name)
        return getattr(self, f.attname)

    # ---- walidacja ----
    def clean(self):
        pass

    def clean_fields(self, exclude=None):
        exclude = set(exclude or [])
        errors = {}
        for f in self._meta.concrete_fields:
            if f.name in exclude:
                continue
            raw = getattr(self, f.attname)
            if f.blank and raw in (None, '', [], (), {}):
                continue
            if isinstance(raw, Model):
                raw = raw.pk
            try:
                v = f.clean(raw if not hasattr(raw, 'field') else raw, self)
                if not hasattr(f, 'attr_class'):
                    setattr(self, f.attname, v)
            except ValidationError as e:
                errors[f.name] = e.error_list
        if errors:
            raise ValidationError(errors)

    def validate_unique(self, exclude=None):
        exclude = set(exclude or [])
        errors = {}
        cls = type(self)
        for f in self._meta.concrete_fields:
            if f.name in exclude or not f.unique or f.primary_key:
                continue
            v = getattr(self, f.attname)
            if v is None or (v == '' and f.empty_strings_allowed):
                continue
            qs = cls._default_manager.filter(**{f.attname: v})
            if self.pk is not None:
                qs = qs.exclude(pk=self.pk)
            if qs.exists():
                from django.utils.translation import gettext
                msg = gettext(f.error_messages['unique']) % {'model_name': str(self._meta.verbose_name).capitalize(), 'field_label': f.verbose_name}
                errors.setdefault(f.name, []).append(ValidationError(msg, code='unique'))
        for group in self._meta.unique_together:
            if any(n in exclude for n in group):
                continue
            kw = {}
            for n in group:
                f = self._meta.get_field(n)
                kw[f.attname] = getattr(self, f.attname)
            qs = cls._default_manager.filter(**kw)
            if self.pk is not None:
                qs = qs.exclude(pk=self.pk)
            if qs.exists():
                labels = ' and '.join(str(self._meta.get_field(n).verbose_name).capitalize() for n in group)
                errors.setdefault(NON_FIELD_ERRORS, []).append(ValidationError('%s with this %s already exists.' % (str(self._meta.verbose_name).capitalize(), labels), code='unique_together'))
        if errors:
            raise ValidationError(errors)

    def validate_constraints(self, exclude=None):
        pass

    def full_clean(self, exclude=None, validate_unique=True, validate_constraints=True):
        errors = {}
        exclude = set(exclude or [])
        try:
            self.clean_fields(exclude)
        except ValidationError as e:
            errors = _merge(errors, e)
        try:
            self.clean()
        except ValidationError as e:
            errors = _merge(errors, e)
        if validate_unique:
            for n in errors:
                if n != NON_FIELD_ERRORS:
                    exclude.add(n)
            try:
                self.validate_unique(exclude)
            except ValidationError as e:
                errors = _merge(errors, e)
        if errors:
            raise ValidationError(errors)

    def get_deferred_fields(self):
        return {f.attname for f in self._meta.concrete_fields if f.attname not in self.__dict__}


def _merge(errors, e):
    if hasattr(e, 'error_dict'):
        for k, v in e.error_dict.items():
            errors.setdefault(k, []).extend(v)
    else:
        errors.setdefault(NON_FIELD_ERRORS, []).extend(e.error_list)
    return errors


def _unpickle(label, d):
    from django.apps import apps
    m = apps.get_model(label)
    o = m.__new__(m)
    o.__dict__.update(d)
    return o
