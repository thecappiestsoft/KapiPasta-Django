from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = 'Prints the SQL statements for the named migration.'
    output_transaction = True

    def add_arguments(self, parser):
        parser.add_argument('app_label')
        parser.add_argument('migration_name')
        parser.add_argument('--database', default='default')
        parser.add_argument('--backwards', action='store_true')

    def handle(self, *args, **o):
        from django.apps import apps
        from django.db.migrations import engine
        app, name = o['app_label'], o['migration_name']
        if app not in apps.app_configs:
            raise CommandError("App '%s' could not be found. Is it in INSTALLED_APPS?" % app)
        cfg = apps.get_app_config(app)
        migs = engine.load_migrations(cfg)
        match = [m for m in migs if m.name.startswith(name)]
        if not match:
            raise CommandError("Cannot find a migration matching '%s' from app '%s'. Is it in INSTALLED_APPS?" % (name, app))
        m = match[0]
        i = migs.index(m)
        before, after = engine.state_of(app, migs[:i]), engine.state_of(app, migs[:i + 1])
        if o['backwards']:
            before, after = after, before
        out = ['BEGIN;']
        for op in m.operations:
            out.append('--\n-- %s\n--' % op.describe().lstrip('+-~ '))
            sub_before = dict(before)
            sql = engine.migration_sql(app, before, engine_apply(before, app, op))
            before = engine_apply(before, app, op)
            out += [s + ';' for s in sql]
        out.append('COMMIT;')
        return '\n'.join(out)


def engine_apply(state, app, op):
    import copy
    s = {k: {'name': v['name'], 'fields': list(v['fields']), 'options': dict(v['options'])} for k, v in state.items()}
    op.apply(s, app)
    return s
