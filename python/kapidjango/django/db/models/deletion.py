from django.db import IntegrityError


class ProtectedError(IntegrityError):
    def __init__(self, msg, protected_objects):
        self.protected_objects = protected_objects
        super().__init__(msg, protected_objects)


class RestrictedError(IntegrityError):
    def __init__(self, msg, restricted_objects):
        self.restricted_objects = restricted_objects
        super().__init__(msg, restricted_objects)


def CASCADE(collector, field, sub_objs):
    collector.collect(sub_objs, source=field)


def PROTECT(collector, field, sub_objs):
    sub = list(sub_objs)
    if sub:
        raise ProtectedError(
            "Cannot delete some instances of model '%s' because they are referenced through protected foreign keys: '%s.%s'." % (
                field.remote_field_model()._meta.object_name, field.model._meta.object_name, field.name), set(sub))


def RESTRICT(collector, field, sub_objs):
    sub = list(sub_objs)
    if sub:
        raise RestrictedError(
            "Cannot delete some instances of model '%s' because they are referenced through restricted foreign keys: '%s.%s'." % (
                field.remote_field_model()._meta.object_name, field.model._meta.object_name, field.name), set(sub))


def SET_NULL(collector, field, sub_objs):
    collector.add_field_update(field, None, sub_objs)


def SET_DEFAULT(collector, field, sub_objs):
    collector.add_field_update(field, field.get_default(), sub_objs)


def SET(value):
    def set_on_delete(collector, field, sub_objs):
        collector.add_field_update(field, value() if callable(value) else value, sub_objs)
    return set_on_delete


def DO_NOTHING(collector, field, sub_objs):
    pass


class Collector:
    def __init__(self):
        self.data = {}      # model -> list of instances (w kolejności)
        self.updates = []   # (field, value, objs)
        self.m2m = []

    def add(self, objs):
        new = []
        for o in objs:
            lst = self.data.setdefault(type(o), [])
            if all(x.pk != o.pk for x in lst):
                lst.append(o)
                new.append(o)
        return new

    def add_field_update(self, field, value, objs):
        objs = list(objs)
        if objs:
            self.updates.append((field, value, objs))

    def collect(self, objs, source=None):
        new = self.add(list(objs))
        if not new:
            return
        model = type(new[0])
        from django.apps import apps
        for rel in model._meta.related_objects:
            f = rel.field
            if f.many_to_many:
                continue
            sub = f.model._base_manager.filter(**{'%s__in' % f.name: [o.pk for o in new]})
            f.on_delete(self, f, sub)

    def delete(self):
        from django.db import connection
        from django.db.models import signals
        total = 0
        counts = {}
        cur = connection.cursor()
        for field, value, objs in self.updates:
            ids = [o.pk for o in objs]
            cur.execute('UPDATE "%s" SET "%s" = %%s WHERE "%s" IN (%s)' % (field.model._meta.db_table, field.column, field.model._meta.pk.column, ', '.join(['%s'] * len(ids))), [value] + ids)
        for model in reversed(list(self.data)):
            objs = self.data[model]
            for o in objs:
                signals.pre_delete.send(sender=model, instance=o)
            for f in model._meta.many_to_many:
                t = f.m2m_db_table()
                ids = [o.pk for o in objs]
                cur.execute('DELETE FROM "%s" WHERE "%s" IN (%s)' % (t, f.m2m_column_name(), ', '.join(['%s'] * len(ids))), ids)
            for rel in model._meta.related_objects:
                if rel.field.many_to_many:
                    f = rel.field
                    ids = [o.pk for o in objs]
                    cur.execute('DELETE FROM "%s" WHERE "%s" IN (%s)' % (f.m2m_db_table(), f.m2m_reverse_name(), ', '.join(['%s'] * len(ids))), ids)
        for model in reversed(list(self.data)):
            objs = self.data[model]
            ids = [o.pk for o in objs]
            cur.execute('DELETE FROM "%s" WHERE "%s" IN (%s)' % (model._meta.db_table, model._meta.pk.column, ', '.join(['%s'] * len(ids))), ids)
            n = cur.rowcount
            total += n
            counts[model._meta.label] = counts.get(model._meta.label, 0) + n
            for o in objs:
                signals.post_delete.send(sender=model, instance=o)
                setattr(o, model._meta.pk.attname, None)
        return total, counts
