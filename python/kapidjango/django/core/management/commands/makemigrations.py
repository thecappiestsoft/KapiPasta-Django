import os
import sys

from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = 'Creates new migration(s) for apps.'

    def add_arguments(self, parser):
        parser.add_argument('args', metavar='app_label', nargs='*')
        parser.add_argument('--dry-run', action='store_true')
        parser.add_argument('--merge', action='store_true')
        parser.add_argument('--empty', action='store_true')
        parser.add_argument('--noinput', '--no-input', action='store_false', dest='interactive')
        parser.add_argument('-n', '--name')
        parser.add_argument('--check', action='store_true', dest='check_changes')
        parser.add_argument('--scriptable', action='store_true')
        parser.add_argument('--update', action='store_true')

    def handle(self, *labels, **o):
        from django.apps import apps
        from django.db.migrations import engine
        cfgs = engine.user_apps()
        if labels:
            bad = [l for l in labels if l not in apps.app_configs]
            if bad:
                for l in bad:
                    self.stderr.write("App '%s' could not be found. Is it in INSTALLED_APPS?" % l)
                raise SystemExit(2)
            cfgs = [apps.get_app_config(l) for l in labels]
        changes = {}
        for cfg in cfgs:
            migs = engine.load_migrations(cfg)
            old = engine.state_of(cfg.label, migs)
            if o['empty']:
                ops = []
            else:
                ops = engine.autodetect(cfg, old)
                if not ops:
                    continue
            ops = self._questions(cfg, old, ops, o)
            changes[cfg] = (migs, ops)
        if not changes:
            if labels and len(labels) == 1:
                self.stdout.write("No changes detected in app '%s'" % labels[0])
            elif labels:
                self.stdout.write("No changes detected in apps '%s'" % "', '".join(labels))
            else:
                self.stdout.write('No changes detected')
            return
        if o['check_changes']:
            raise SystemExit(1)
        for cfg, (migs, ops) in changes.items():
            n = len(migs) + 1
            last = migs[-1].name if migs else None
            name = o['name'] or engine.suggest_name(ops, n == 1)
            self.stdout.write(self.style.MIGRATE_HEADING("Migrations for '%s':" % cfg.label))
            fname = '%04d_%s.py' % (n, name)
            rel = os.path.join(cfg.label if os.path.basename(cfg.path) == cfg.label else os.path.relpath(cfg.path), 'migrations', fname)
            self.stdout.write('  %s' % self.style.MIGRATE_LABEL(rel.replace('\\', '/')))
            for op in ops:
                self.stdout.write('    %s' % op.describe())
            if not o['dry_run']:
                engine.write_migration(cfg, ops, n, name, last)

    def _questions(self, cfg, old, ops, o):
        from django.db.models.fields import NOT_PROVIDED
        out = []
        for op in ops:
            t = type(op).__name__
            if t == 'AddField' and not op.field.null and not op.field.has_default() and not op.field.many_to_many and not getattr(op.field, 'auto_now', False) and not getattr(op.field, 'auto_now_add', False) and not (op.field.blank and op.field.empty_strings_allowed):
                self.stdout.write("It is impossible to add a non-nullable field '%s' to %s without specifying a default. This is because the database needs something to populate existing rows.\n"
                                  "Please select a fix:\n 1) Provide a one-off default now (will be set on all existing rows with a null value for this column)\n"
                                  " 2) Quit and manually define a default value in models.py." % (op.name, op.model_name))
                choice = self._ask('Select an option: ', o)
                if choice != '1':
                    raise SystemExit(3)
                self.stdout.write("Please enter the default value as valid Python.\nThe datetime and django.utils.timezone modules are available, so it is possible to provide e.g. timezone.now as a value.\nType 'exit' to exit this prompt")
                val = self._ask('>>> ', o)
                if val in ('exit', None):
                    raise SystemExit(3)
                import datetime
                from django.utils import timezone
                v = eval(val, {'datetime': datetime, 'timezone': timezone})
                import copy
                f = copy.copy(op.field)
                f.default = v
                op = type(op)(op.model_name, op.name, f, preserve_default=False)
            out.append(op)
        return out

    def _ask(self, prompt, o):
        if not o.get('interactive', True):
            return None
        try:
            v = input(prompt)
        except EOFError:
            self.stdout.write('')
            return None
        return v.strip()
