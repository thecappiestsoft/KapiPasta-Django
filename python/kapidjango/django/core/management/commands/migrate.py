from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = 'Updates database schema. Manages both apps with migrations and those without.'

    def add_arguments(self, parser):
        parser.add_argument('app_label', nargs='?')
        parser.add_argument('migration_name', nargs='?')
        parser.add_argument('--noinput', '--no-input', action='store_false', dest='interactive')
        parser.add_argument('--database', default='default')
        parser.add_argument('--fake', action='store_true')
        parser.add_argument('--fake-initial', action='store_true')
        parser.add_argument('--plan', action='store_true')
        parser.add_argument('--run-syncdb', action='store_true')
        parser.add_argument('--check', action='store_true', dest='check_unapplied')
        parser.add_argument('--prune', action='store_true')

    def handle(self, *args, **o):
        from django.apps import apps
        from django.db.migrations import engine
        app = o.get('app_label')
        target = o.get('migration_name')
        if app and app not in apps.app_configs:
            raise CommandError("No installed app with label '%s'." % app)
        allm = engine.all_migrations()
        if app and not any(a == app for a, n, m in allm):
            raise CommandError("App '%s' does not have migrations." % app)
        done = engine.applied()
        if target == 'zero':
            plan = [(a, n, m) for a, n, m in reversed(allm) if a == app and (a, n) in done]
            self.stdout.write(self.style.MIGRATE_HEADING('Operations to perform:'))
            self.stdout.write('  Unapply all migrations: %s' % app)
            self.stdout.write(self.style.MIGRATE_HEADING('Running migrations:'))
            if not plan:
                self.stdout.write('  No migrations to apply.')
            for a, n, m in plan:
                self._unapply(a, n, m)
            return
        if target:
            names = [n for a, n, m in allm if a == app]
            match = [n for n in names if n.startswith(target)]
            if not match:
                raise CommandError("Cannot find a migration matching '%s' from app '%s'." % (target, app))
            target = match[0]
            idx = names.index(target)
            back = [(a, n, m) for a, n, m in reversed(allm) if a == app and (a, n) in done and names.index(n) > idx]
            if back:
                self.stdout.write(self.style.MIGRATE_HEADING('Operations to perform:'))
                self.stdout.write('  Target specific migration: %s, from %s' % (target, app))
                self.stdout.write(self.style.MIGRATE_HEADING('Running migrations:'))
                for a, n, m in back:
                    self._unapply(a, n, m)
                return
        plan = []
        for a, n, m in allm:
            if (a, n) in done:
                continue
            if app and a != app:
                continue
            plan.append((a, n, m))
            if target and a == app and n == target:
                break
        if o['check_unapplied']:
            if plan:
                raise SystemExit(1)
            return
        if o['plan']:
            self.stdout.write('Planned operations:')
            if not plan:
                self.stdout.write('  No planned migration operations.')
            for a, n, m in plan:
                self.stdout.write('%s.%s' % (a, n))
                for op in (m.operations if m else []):
                    self.stdout.write('    ' + op.describe().lstrip('+-~ '))
            return
        self.stdout.write(self.style.MIGRATE_HEADING('Operations to perform:'))
        labels = sorted({a for a, n, m in allm})
        if app and target:
            self.stdout.write('  Target specific migration: %s, from %s' % (target, app))
        elif app:
            self.stdout.write('  Apply all migrations: %s' % app)
        else:
            self.stdout.write('  Apply all migrations: %s' % ', '.join(labels))
        self.stdout.write(self.style.MIGRATE_HEADING('Running migrations:'))
        if not plan:
            self.stdout.write('  No migrations to apply.')
            pend = engine.pending_changes()
            if pend:
                self.stdout.write(self.style.NOTICE(
                    "  Your models in app(s): %s have changes that are not yet reflected in a migration, and so won't be applied." % ', '.join("'%s'" % p for p in pend)))
                self.stdout.write(self.style.NOTICE("  Run 'manage.py makemigrations' to make new migrations, and then re-run 'manage.py migrate' to apply them."))
        for a, n, m in plan:
            self.stdout.write('  Applying %s.%s...' % (a, n), ending='')
            if o['fake']:
                engine.record(a, n)
                self.stdout.write(self.style.SUCCESS(' FAKED'))
                continue
            engine.apply_one(a, n, m)
            self.stdout.write(self.style.SUCCESS(' OK'))
        if plan:
            pend = engine.pending_changes()
            if pend:
                self.stdout.write(self.style.NOTICE(
                    "  Your models in app(s): %s have changes that are not yet reflected in a migration, and so won't be applied." % ', '.join("'%s'" % p for p in pend)))
                self.stdout.write(self.style.NOTICE("  Run 'manage.py makemigrations' to make new migrations, and then re-run 'manage.py migrate' to apply them."))
        engine.post_migrate()

    def _unapply(self, a, n, m):
        from django.db.migrations import engine
        from django.apps import apps
        self.stdout.write('  Unapplying %s.%s...' % (a, n), ending='')
        if m is not None:
            cfg = apps.get_app_config(a)
            migs = engine.load_migrations(cfg)
            names = [x.name for x in migs]
            i = names.index(n)
            sql = engine.migration_sql(a, engine.state_of(a, migs[:i + 1]), engine.state_of(a, migs[:i]))
            c = engine._conn()
            c.raw.execute('PRAGMA foreign_keys = OFF')
            for s in sql:
                c.raw.execute(s)
            c.raw.execute('PRAGMA foreign_keys = ON')
        engine.unrecord(a, n)
        self.stdout.write(self.style.SUCCESS(' OK'))
