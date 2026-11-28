"""Silnik migracji KapiDjango: wczytywanie plików migracji, wykrywanie zmian, zapis plików i budowa tabel."""
import copy
import datetime
import importlib
import os
import re
import sys

BUILTIN = [('contenttypes', '0001_initial'), ('auth', '0001_initial'), ('admin', '0001_initial'),
           ('admin', '0002_logentry_remove_auto_add'), ('admin', '0003_logentry_add_action_flag_choices'),
           ('contenttypes', '0002_remove_content_type_name'), ('auth', '0002_alter_permission_name_max_length'),
           ('auth', '0003_alter_user_email_max_length'), ('auth', '0004_alter_user_username_opts'),
           ('auth', '0005_alter_user_last_login_null'), ('auth', '0006_require_contenttypes_0002'),
           ('auth', '0007_alter_validators_add_error_messages'), ('auth', '0008_alter_user_username_max_length'),
           ('auth', '0009_alter_user_last_name_max_length'), ('auth', '0010_alter_group_name_max_length'),
           ('auth', '0011_update_proxy_permissions'), ('auth', '0012_alter_user_first_name_max_length'),
           ('sessions', '0001_initial')]
BUILTIN_CREATES = {('contenttypes', '0001_initial'): ['contenttypes'], ('auth', '0001_initial'): ['auth'],
                   ('admin', '0001_initial'): ['admin'], ('sessions', '0001_initial'): ['sessions']}
MIG_RE = re.compile(r'^(\d{4})_(\w+)\.py$')


def _conn():
    from django.db import connection
    return connection


# ---------- tabela django_migrations ----------
def ensure_table():
    c = _conn()
    if 'django_migrations' not in c.table_names():
        c.raw.execute('CREATE TABLE "django_migrations" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "app" varchar(255) NOT NULL, "name" varchar(255) NOT NULL, "applied" datetime NOT NULL)')


def applied():
    ensure_table()
    return {(a, n) for a, n in _conn().raw.execute('SELECT app, name FROM django_migrations').fetchall()}


def record(app, name):
    from django.utils import timezone
    _conn().raw.execute('INSERT INTO django_migrations (app, name, applied) VALUES (?, ?, ?)', (app, name, timezone.now().replace(tzinfo=None).isoformat(' ')))


def unrecord(app, name):
    _conn().raw.execute('DELETE FROM django_migrations WHERE app = ? AND name = ?', (app, name))


# ---------- aplikacje ucznia ----------
def user_apps():
    from django.apps import apps
    return [c for c in apps.get_app_configs() if not c.name.startswith('django.')]


def mig_dir(cfg):
    return os.path.join(cfg.path, 'migrations')


def load_migrations(cfg):
    d = mig_dir(cfg)
    out = []
    if not os.path.isdir(d):
        return out
    for f in sorted(os.listdir(d)):
        m = MIG_RE.match(f)
        if not m:
            continue
        name = f[:-3]
        modname = '%s.migrations.%s' % (cfg.name, name)
        sys.modules.pop(modname, None)
        importlib.invalidate_caches()
        mod = importlib.import_module(modname)
        cls = getattr(mod, 'Migration', None)
        if cls is None:
            from django.core.management.base import CommandError
            raise CommandError("Migration %s in app %s has no Migration class" % (name, cfg.label))
        mg = cls(name, cfg.label)
        out.append(mg)
    return out


def all_migrations():
    """Lista (app, name, Migration|None) w kolejności stosowania."""
    from django.apps import apps
    installed = {c.label for c in apps.get_app_configs()}
    order = [(a, n, None) for a, n in BUILTIN if a in installed and a != 'sessions']
    rest = []
    for cfg in user_apps():
        for m in load_migrations(cfg):
            rest.append((cfg.label, m.name, m))
    if 'sessions' in installed:
        rest.append(('sessions', '0001_initial', None))
    rest.sort(key=lambda x: (x[0], x[1]))
    return order + rest


# ---------- stan ----------
def state_of(app_label, migrations, upto=None):
    state = {}
    for m in migrations:
        for op in m.operations:
            op.apply(state, app_label)
        if upto is not None and m.name == upto:
            break
    return state


def model_state(model):
    fields = []
    for f in model._meta.local_fields + model._meta.local_many_to_many:
        fields.append((f.name, f))
    opts = {}
    o = model._meta
    if o.meta is not None:
        for k in ('verbose_name', 'verbose_name_plural', 'ordering', 'db_table', 'unique_together', 'permissions', 'get_latest_by'):
            if k in vars(o.meta) or (k in dir(o.meta) and not k.startswith('_') and hasattr(o.meta, k)):
                v = getattr(o.meta, k)
                if k == 'unique_together' and v and isinstance(v[0], str):
                    v = [tuple(v)]
                if k == 'unique_together':
                    v = {tuple(x) for x in v}
                opts[k] = v if not isinstance(v, tuple) or k == 'unique_together' else list(v)
    return {'name': model.__name__, 'fields': fields, 'options': opts}


def current_state(cfg):
    st = {}
    for m in cfg.get_models():
        if m._meta.abstract or not m._meta.managed:
            continue
        st[(cfg.label, m._meta.model_name)] = model_state(m)
    return st


def ftext(f):
    try:
        return f.deconstruct_text()
    except Exception:
        return repr(f)


def _norm_opts(o):
    out = {}
    for k, v in o.items():
        if k == 'unique_together':
            v = sorted(tuple(x) for x in v)
            if not v:
                continue
        elif isinstance(v, tuple):
            v = list(v)
        if k in ('ordering', 'permissions') and not v:
            continue
        out[k] = v
    return out


def autodetect(cfg, old):
    new = current_state(cfg)
    ops = []
    from . import operations as O
    for key, ms in new.items():
        if key not in old:
            ops.append(O.CreateModel(ms['name'], [(n, f) for n, f in ms['fields'] if not f.many_to_many] + [(n, f) for n, f in ms['fields'] if f.many_to_many],
                                     {k: v for k, v in _norm_opts(ms['options']).items() if k not in ('unique_together',)}))
            if _norm_opts(ms['options']).get('unique_together'):
                ops.append(O.AlterUniqueTogether(ms['name'].lower(), set(tuple(x) for x in _norm_opts(ms['options'])['unique_together'])))
    for key, ms in old.items():
        if key not in new:
            ops.append(O.DeleteModel(ms['name']))
    for key, ms in new.items():
        if key not in old:
            continue
        of = dict(old[key]['fields'])
        nf = dict(ms['fields'])
        mname = ms['name'].lower()
        for n, f in nf.items():
            if n not in of:
                ops.append(O.AddField(mname, n, f))
            elif ftext(of[n]) != ftext(f):
                ops.append(O.AlterField(mname, n, f))
        for n in of:
            if n not in nf:
                ops.append(O.RemoveField(mname, n))
        oo, no = _norm_opts(old[key]['options']), _norm_opts(ms['options'])
        oa = {k: v for k, v in oo.items() if k not in ('db_table', 'unique_together')}
        na = {k: v for k, v in no.items() if k not in ('db_table', 'unique_together')}
        if oa != na:
            ops.append(O.AlterModelOptions(mname, na))
        if oo.get('unique_together') != no.get('unique_together'):
            ops.append(O.AlterUniqueTogether(mname, set(tuple(x) for x in no.get('unique_together') or [])))
    return ops


def suggest_name(ops, initial):
    if initial:
        return 'initial'
    if len(ops) == 1:
        op = ops[0]
        t = type(op).__name__
        if t == 'CreateModel':
            return op.name.lower()
        if t == 'DeleteModel':
            return 'delete_%s' % op.name.lower()
        if t == 'AddField':
            return '%s_%s' % (op.model_name.lower(), op.name)
        if t == 'RemoveField':
            return 'remove_%s_%s' % (op.model_name.lower(), op.name)
        if t == 'AlterField':
            return 'alter_%s_%s' % (op.model_name.lower(), op.name)
        if t == 'AlterModelOptions':
            return 'alter_%s_options' % op.name.lower()
    if all(type(o).__name__ == 'CreateModel' for o in ops):
        return '_'.join(o.name.lower() for o in ops)[:50]
    from django.utils import timezone
    return 'auto_%s' % timezone.now().strftime('%Y%m%d_%H%M')


def _deps(cfg, ops, prev):
    deps = set()
    if prev:
        deps.add((cfg.label, prev))
    for op in ops:
        fields = []
        if type(op).__name__ == 'CreateModel':
            fields = [f for _, f in op.fields]
        elif hasattr(op, 'field'):
            fields = [op.field]
        for f in fields:
            if f.is_relation:
                to = f.to if isinstance(f.to, str) else f.to._meta.label
                if to == 'self':
                    continue
                app = to.split('.')[0] if '.' in to else cfg.label
                if app == 'auth':
                    deps.add(('__setting__', 'AUTH_USER_MODEL'))
                elif app != cfg.label:
                    deps.add((app, '__first__'))
    return deps


def write_migration(cfg, ops, number, name, prev):
    from django.utils import timezone
    lines = ['# Generated by Django 5.1 on %s' % timezone.now().strftime('%Y-%m-%d %H:%M'), '']
    body = '\n'.join(_op_text(o, cfg) for o in ops)
    imports = []
    if 'django.db.models.deletion' in body:
        imports.append('import django.db.models.deletion')
    deps = _deps(cfg, ops, prev)
    if ('__setting__', 'AUTH_USER_MODEL') in deps:
        imports.append('from django.conf import settings')
    lines += imports
    lines.append('from django.db import migrations, models')
    lines += ['', '', 'class Migration(migrations.Migration):', '']
    if number == 1:
        lines += ['    initial = True', '']
    lines.append('    dependencies = [')
    for d in sorted(deps):
        if d == ('__setting__', 'AUTH_USER_MODEL'):
            lines.append('        migrations.swappable_dependency(settings.AUTH_USER_MODEL),')
        else:
            lines.append('        (%r, %r),' % d)
    lines.append('    ]')
    lines += ['', '    operations = [', body, '    ]', '']
    d = mig_dir(cfg)
    os.makedirs(d, exist_ok=True)
    init = os.path.join(d, '__init__.py')
    if not os.path.exists(init):
        open(init, 'w').close()
    fname = '%04d_%s.py' % (number, name)
    text = '\n'.join(lines)
    text = text.replace("to='auth.user'", 'to=settings.AUTH_USER_MODEL')
    with open(os.path.join(d, fname), 'w', encoding='utf-8') as f:
        f.write(text)
    return fname


def _op_text(op, cfg):
    t = type(op).__name__
    ind = '        '
    if t == 'CreateModel':
        s = ind + 'migrations.CreateModel(\n' + ind + "    name=%r,\n" % op.name + ind + '    fields=[\n'
        for n, f in op.fields:
            s += ind + '        (%r, %s),\n' % (n, ftext(f))
        s += ind + '    ],\n'
        if op.options:
            s += ind + '    options={\n'
            for k, v in op.options.items():
                s += ind + '        %r: %r,\n' % (k, v)
            s += ind + '    },\n'
        return s + ind + '),'
    if t == 'DeleteModel':
        return ind + 'migrations.DeleteModel(\n' + ind + '    name=%r,\n' % op.name + ind + '),'
    if t in ('AddField', 'AlterField'):
        return (ind + 'migrations.%s(\n' % t + ind + '    model_name=%r,\n' % op.model_name + ind + '    name=%r,\n' % op.name
                + ind + '    field=%s,\n' % ftext(op.field) + (ind + '    preserve_default=False,\n' if not getattr(op, 'preserve_default', True) else '') + ind + '),')
    if t == 'RemoveField':
        return ind + 'migrations.RemoveField(\n' + ind + '    model_name=%r,\n' % op.model_name + ind + '    name=%r,\n' % op.name + ind + '),'
    if t == 'AlterModelOptions':
        return ind + 'migrations.AlterModelOptions(\n' + ind + '    name=%r,\n' % op.name + ind + '    options=%r,\n' % op.options + ind + '),'
    if t == 'AlterUniqueTogether':
        return ind + 'migrations.AlterUniqueTogether(\n' + ind + '    name=%r,\n' % op.name + ind + '    unique_together=%r,\n' % (op.unique_together,) + ind + '),'
    return ind + '# %s' % op.describe()


# ---------- SQL ze stanu ----------
class _StubMeta:
    def __init__(self, app, ms):
        self.app_label = app
        self.model_name = ms['name'].lower()
        self.object_name = ms['name']
        self.db_table = ms['options'].get('db_table') or '%s_%s' % (app, self.model_name)
        self.label = '%s.%s' % (app, ms['name'])
        self.label_lower = self.label.lower()


def _target(f, app):
    from django.apps import apps
    to = f.to if isinstance(f.to, str) else f.to._meta.label
    if to == 'self':
        return None
    if to == 'AUTH_USER_MODEL':
        to = 'auth.User'
    a, n = (to.split('.', 1) if '.' in to else (app, to))
    try:
        m = apps.get_model(a, n)
        return m._meta.db_table, type(m._meta.pk).__name__
    except LookupError:
        return '%s_%s' % (a, n.lower()), 'BigAutoField'


def _prep_fields(app, ms):
    meta = _StubMeta(app, ms)
    out = []
    for n, f in ms['fields']:
        g = copy.copy(f)
        g.name = None
        g.set_attributes_from_name(n)
        out.append(g)
    return meta, out


def _col_sql(meta, f, app, table_self):
    if f.many_to_many:
        return None
    if f.is_relation:
        tgt = _target(f, app) or (table_self, 'BigAutoField')
        t = 'bigint' if tgt[1] == 'BigAutoField' else 'integer'
        s = '"%s" %s %s%s REFERENCES "%s" ("id") DEFERRABLE INITIALLY DEFERRED' % (f.column, t, 'NULL' if f.null else 'NOT NULL', ' UNIQUE' if f._unique else '', tgt[0])
        return s
    return f.column_sql()


def create_sql_from_state(app, ms):
    meta, fields = _prep_fields(app, ms)
    cols = [c for c in (_col_sql(meta, f, app, meta.db_table) for f in fields) if c]
    ut = ms['options'].get('unique_together') or []
    if ut and isinstance(list(ut)[0], str):
        ut = [tuple(ut)]
    extra = ''
    for g in ut:
        cmap = {f.name: f.column for f in fields}
        extra += ', UNIQUE (%s)' % ', '.join('"%s"' % cmap.get(x, x) for x in g)
    out = ['CREATE TABLE "%s" (%s%s)' % (meta.db_table, ', '.join(cols), extra)]
    for f in fields:
        if f.many_to_many:
            out.append(_m2m_sql(app, meta, f))
    return meta.db_table, out


def _m2m_sql(app, meta, f):
    tgt = _target(f, app) or (meta.db_table, 'BigAutoField')
    tname = tgt[0].split('_', 1)[1] if '_' in tgt[0] else tgt[0]
    a = '%s_id' % meta.model_name
    b = '%s_id' % tname
    if tgt[0] == meta.db_table:
        a, b = 'from_%s_id' % meta.model_name, 'to_%s_id' % meta.model_name
    table = f._db_table or '%s_%s' % (meta.db_table, f.name)
    return 'CREATE TABLE "%s" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "%s" bigint NOT NULL REFERENCES "%s" ("id") DEFERRABLE INITIALLY DEFERRED, "%s" bigint NOT NULL REFERENCES "%s" ("id") DEFERRABLE INITIALLY DEFERRED, UNIQUE ("%s", "%s"))' % (
        table, a, meta.db_table, b, tgt[0], a, b)


def _m2m_tables(app, ms):
    meta, fields = _prep_fields(app, ms)
    return {f._db_table or '%s_%s' % (meta.db_table, f.name): _m2m_sql(app, meta, f) for f in fields if f.many_to_many}


def migration_sql(app, before, after):
    """SQL potrzebny do przejścia ze stanu before do after (dla jednej aplikacji)."""
    sql = []
    for key, ms in after.items():
        if key not in before:
            sql += create_sql_from_state(app, ms)[1]
    for key, ms in before.items():
        if key not in after:
            meta, _ = _prep_fields(app, ms)
            for t in _m2m_tables(app, ms):
                sql.append('DROP TABLE "%s"' % t)
            sql.append('DROP TABLE "%s"' % meta.db_table)
    for key, ms in after.items():
        if key not in before:
            continue
        b = before[key]
        bt = {n: ftext(f) for n, f in b['fields']}
        at = {n: ftext(f) for n, f in ms['fields']}
        bopts = _norm_opts(b['options']).get('unique_together')
        aopts = _norm_opts(ms['options']).get('unique_together')
        renames = ms.get('renames', {})
        bm2m, am2m = _m2m_tables(app, b), _m2m_tables(app, ms)
        for t, s in am2m.items():
            if t not in bm2m:
                sql.append(s)
        for t in bm2m:
            if t not in am2m:
                sql.append('DROP TABLE "%s"' % t)
        bconc = {n for n, f in b['fields'] if not f.many_to_many}
        aconc = {n for n, f in ms['fields'] if not f.many_to_many}
        changed = bconc != aconc or any(bt.get(n) != at.get(n) for n in aconc) or bopts != aopts or renames
        if not changed:
            continue
        meta, afields = _prep_fields(app, ms)
        _, bfields = _prep_fields(app, b)
        tmp = 'new__' + meta.db_table
        cols = [c for c in (_col_sql(meta, f, app, meta.db_table) for f in afields) if c]
        sql.append('CREATE TABLE "%s" (%s)' % (tmp, ', '.join(cols)))
        bcols = {f.name: f.column for f in bfields if not f.many_to_many}
        ins, sel = [], []
        for f in afields:
            if f.many_to_many:
                continue
            src = renames.get(f.name, f.name)
            if src in bcols:
                ins.append('"%s"' % f.column)
                sel.append('"%s"' % bcols[src])
            elif not f.null and not f.primary_key:
                d = f.get_default()
                v = f.get_db_prep_value(d) if d is not None else ('' if f.empty_strings_allowed else 0)
                ins.append('"%s"' % f.column)
                sel.append("'%s'" % str(v).replace("'", "''") if isinstance(v, str) else str(int(v) if isinstance(v, bool) else v))
        sql.append('INSERT INTO "%s" (%s) SELECT %s FROM "%s"' % (tmp, ', '.join(ins), ', '.join(sel), meta.db_table))
        sql.append('DROP TABLE "%s"' % meta.db_table)
        sql.append('ALTER TABLE "%s" RENAME TO "%s"' % (tmp, meta.db_table))
    return sql


def builtin_sql(app):
    from django.apps import apps
    from django.db.schema import create_sql
    cfg = apps.app_configs.get(app)
    if cfg is None:
        return []
    out = []
    if app == 'sessions':
        return ['CREATE TABLE "django_session" ("session_key" varchar(40) NOT NULL PRIMARY KEY, "session_data" text NOT NULL, "expire_date" datetime NOT NULL)']
    for m in cfg.get_models():
        out += create_sql(m)
    return out


def apply_one(app, name, mig, run=True):
    """Zwraca listę SQL; gdy run – wykonuje."""
    from django.apps import apps
    if mig is None:
        sql = builtin_sql(app) if (app, name) in BUILTIN_CREATES else []
    else:
        cfg = apps.get_app_config(app)
        migs = load_migrations(cfg)
        names = [m.name for m in migs]
        i = names.index(name)
        before = state_of(app, migs[:i])
        after = state_of(app, migs[:i + 1])
        sql = migration_sql(app, before, after)
        for op in mig.operations:
            if type(op).__name__ == 'RunSQL':
                sql += [op.sql] if isinstance(op.sql, str) else list(op.sql)
    if run:
        c = _conn()
        c.raw.execute('PRAGMA foreign_keys = OFF')
        try:
            for s in sql:
                c.raw.execute(s)
            if mig is not None:
                for op in mig.operations:
                    if type(op).__name__ == 'RunPython':
                        op.code(apps, None)
            record(app, name)
        finally:
            c.raw.execute('PRAGMA foreign_keys = ON')
    return sql


def post_migrate():
    from django.apps import apps
    if apps.is_installed('django.contrib.auth') and apps.is_installed('django.contrib.contenttypes'):
        c = _conn()
        if 'auth_permission' in c.table_names():
            from django.contrib.auth.management import create_permissions
            ms = [m for m in apps.get_models() if m._meta.db_table in c.table_names()]
            create_permissions(ms)


def sync_all():
    """Baza „jak po migrate” zbudowana wprost z bieżących modeli (baza testowa)."""
    from django.apps import apps
    from django.db.schema import sync_models
    ensure_table()
    c = _conn()
    models = [m for m in apps.get_models()]
    sync_models(models)
    if apps.is_installed('django.contrib.sessions') and 'django_session' not in c.table_names():
        c.raw.execute(builtin_sql('sessions')[0])
    have = applied()
    for a, n, m in all_migrations():
        if (a, n) not in have:
            record(a, n)
    post_migrate()


def pending_changes():
    """Aplikacje, w których modele różnią się od ostatniej migracji."""
    out = []
    for cfg in user_apps():
        migs = load_migrations(cfg)
        if not cfg.get_models():
            continue
        if autodetect(cfg, state_of(cfg.label, migs)):
            out.append(cfg.label)
    return out
