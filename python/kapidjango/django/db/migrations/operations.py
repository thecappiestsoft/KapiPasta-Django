"""Operacje migracji. W KapiDjango przechowują stan (pola) i potrafią się opisać jak w Django 5."""


class Operation:
    reduces_to_sql = True

    def describe(self):
        return type(self).__name__


class CreateModel(Operation):
    def __init__(self, name, fields, options=None, bases=None, managers=None):
        self.name, self.fields, self.options = name, list(fields), dict(options or {})

    def apply(self, state, app):
        state[(app, self.name.lower())] = {'name': self.name, 'fields': list(self.fields), 'options': dict(self.options)}

    def describe(self):
        return '+ Create model %s' % self.name


class DeleteModel(Operation):
    def __init__(self, name):
        self.name = name

    def apply(self, state, app):
        state.pop((app, self.name.lower()), None)

    def describe(self):
        return '- Delete model %s' % self.name


class AddField(Operation):
    def __init__(self, model_name, name, field, preserve_default=True):
        self.model_name, self.name, self.field, self.preserve_default = model_name, name, field, preserve_default

    def apply(self, state, app):
        m = state[(app, self.model_name.lower())]
        m['fields'] = [f for f in m['fields'] if f[0] != self.name] + [(self.name, self.field)]

    def describe(self):
        return '+ Add field %s to %s' % (self.name, self.model_name)


class RemoveField(Operation):
    def __init__(self, model_name, name):
        self.model_name, self.name = model_name, name

    def apply(self, state, app):
        m = state[(app, self.model_name.lower())]
        m['fields'] = [f for f in m['fields'] if f[0] != self.name]

    def describe(self):
        return '- Remove field %s from %s' % (self.name, self.model_name)


class AlterField(Operation):
    def __init__(self, model_name, name, field, preserve_default=True):
        self.model_name, self.name, self.field = model_name, name, field

    def apply(self, state, app):
        m = state[(app, self.model_name.lower())]
        m['fields'] = [(n, self.field if n == self.name else f) for n, f in m['fields']]

    def describe(self):
        return '~ Alter field %s on %s' % (self.name, self.model_name)


class RenameField(Operation):
    def __init__(self, model_name, old_name, new_name):
        self.model_name, self.old_name, self.new_name = model_name, old_name, new_name

    def apply(self, state, app):
        m = state[(app, self.model_name.lower())]
        m['fields'] = [(self.new_name if n == self.old_name else n, f) for n, f in m['fields']]
        m.setdefault('renames', {})[self.new_name] = self.old_name

    def describe(self):
        return '~ Rename field %s on %s to %s' % (self.old_name, self.model_name, self.new_name)


class RenameModel(Operation):
    def __init__(self, old_name, new_name):
        self.old_name, self.new_name = old_name, new_name

    def apply(self, state, app):
        m = state.pop((app, self.old_name.lower()))
        m['name'] = self.new_name
        state[(app, self.new_name.lower())] = m

    def describe(self):
        return '~ Rename model %s to %s' % (self.old_name, self.new_name)


class AlterModelOptions(Operation):
    reduces_to_sql = False

    def __init__(self, name, options):
        self.name, self.options = name, dict(options)

    def apply(self, state, app):
        m = state[(app, self.name.lower())]
        keep = {k: v for k, v in m['options'].items() if k in ('db_table', 'unique_together', 'abstract')}
        keep.update(self.options)
        m['options'] = keep

    def describe(self):
        return '~ Change Meta options on %s' % self.name


class AlterModelTable(Operation):
    def __init__(self, name, table):
        self.name, self.table = name, table

    def apply(self, state, app):
        state[(app, self.name.lower())]['options']['db_table'] = self.table

    def describe(self):
        return '~ Rename table for %s to %s' % (self.name, self.table)


class AlterUniqueTogether(Operation):
    def __init__(self, name, unique_together):
        self.name, self.unique_together = name, unique_together

    def apply(self, state, app):
        state[(app, self.name.lower())]['options']['unique_together'] = self.unique_together

    def describe(self):
        return '~ Alter unique_together for %s (%d constraint(s))' % (self.name, len(self.unique_together))


class AddIndex(Operation):
    reduces_to_sql = False

    def __init__(self, model_name, index):
        self.model_name, self.index = model_name, index

    def apply(self, state, app):
        pass

    def describe(self):
        return '+ Create index on field(s) of model %s' % self.model_name


class AddConstraint(AddIndex):
    def __init__(self, model_name, constraint):
        self.model_name, self.index = model_name, constraint


class RunPython(Operation):
    reduces_to_sql = False

    def __init__(self, code, reverse_code=None, atomic=None, hints=None, elidable=False):
        self.code, self.reverse_code = code, reverse_code

    def apply(self, state, app):
        pass

    @staticmethod
    def noop(apps, schema_editor):
        pass

    def describe(self):
        return 'Raw Python operation'


class RunSQL(Operation):
    def __init__(self, sql, reverse_sql=None, state_operations=None, hints=None, elidable=False):
        self.sql, self.reverse_sql = sql, reverse_sql

    def apply(self, state, app):
        pass

    def describe(self):
        return 'Raw SQL operation'
