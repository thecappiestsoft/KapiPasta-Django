import argparse
import os
import sys


class CommandError(Exception):
    def __init__(self, *args, returncode=1, **kw):
        self.returncode = returncode
        super().__init__(*args, **kw)


class SystemCheckError(CommandError):
    pass


class CommandParser(argparse.ArgumentParser):
    def __init__(self, *, missing_args_message=None, called_from_command_line=None, **kw):
        self.missing_args_message = missing_args_message
        super().__init__(**kw)

    def error(self, message):
        raise CommandError('Error: %s' % message)

    def exit(self, status=0, message=None):
        if message:
            sys.stderr.write(message)
        raise _Exit(status)


class _Exit(Exception):
    def __init__(self, code):
        self.code = code


ANSI = {'SUCCESS': '\x1b[32;1m', 'ERROR': '\x1b[31;1m', 'WARNING': '\x1b[33;1m', 'NOTICE': '\x1b[31m', 'MIGRATE_HEADING': '\x1b[36;1m',
        'MIGRATE_LABEL': '\x1b[1m', 'SQL_KEYWORD': '\x1b[32;1m', 'SQL_TABLE': '\x1b[1m', 'HTTP_INFO': '', 'HTTP_SUCCESS': '',
        'HTTP_REDIRECT': '\x1b[32m', 'HTTP_NOT_MODIFIED': '\x1b[36m', 'HTTP_BAD_REQUEST': '\x1b[31;1m', 'HTTP_NOT_FOUND': '\x1b[33m',
        'HTTP_SERVER_ERROR': '\x1b[35;1m', 'ERROR_OUTPUT': '\x1b[31;1m', 'SQL_FIELD': '\x1b[32;1m', 'SQL_COLTYPE': '\x1b[32m'}


class Style:
    def __getattr__(self, name):
        code = ANSI.get(name, '')

        def f(text):
            return '%s%s\x1b[0m' % (code, text) if code else str(text)
        return f


class OutputWrapper:
    def __init__(self, out, ending='\n'):
        self._out = out
        self.ending = ending
        self.style_func = None

    def write(self, msg='', style_func=None, ending=None):
        ending = self.ending if ending is None else ending
        if ending and not msg.endswith(ending):
            msg += ending
        self._out.write(msg)

    def flush(self):
        pass

    def isatty(self):
        return True


class BaseCommand:
    help = ''
    output_transaction = False
    requires_migrations_checks = False
    requires_system_checks = '__all__'
    stealth_options = ()
    suppressed_base_arguments = set()

    def __init__(self, stdout=None, stderr=None, no_color=False, force_color=False):
        self.stdout = OutputWrapper(stdout or sys.stdout)
        self.stderr = OutputWrapper(stderr or sys.stderr)
        self.style = Style()

    def create_parser(self, prog_name, subcommand, **kw):
        p = CommandParser(prog='%s %s' % (os.path.basename(prog_name), subcommand), description=self.help or None, add_help=True)
        p.add_argument('-v', '--verbosity', default=1, type=int, choices=[0, 1, 2, 3])
        p.add_argument('--settings')
        p.add_argument('--pythonpath')
        p.add_argument('--traceback', action='store_true')
        p.add_argument('--no-color', action='store_true')
        p.add_argument('--force-color', action='store_true')
        p.add_argument('--skip-checks', action='store_true')
        self.add_arguments(p)
        return p

    def add_arguments(self, parser):
        pass

    def print_help(self, prog_name, subcommand):
        self.create_parser(prog_name, subcommand).print_help()

    def run_from_argv(self, argv):
        p = self.create_parser(argv[0], argv[1])
        opts = p.parse_args(argv[2:])
        cmd_options = vars(opts)
        args = cmd_options.pop('args', ())
        return self.execute(*args, **cmd_options)

    def execute(self, *args, **options):
        if self.requires_system_checks and not options.get('skip_checks'):
            self.check()
        if self.requires_migrations_checks:
            self.check_migrations()
        out = self.handle(*args, **options)
        if out:
            self.stdout.write(out)
        return out

    def check(self, app_configs=None, tags=None, display_num_errors=False, include_deployment_checks=False, fail_level=40, databases=None):
        from django.core import checks
        msgs = checks.run_checks(deploy=include_deployment_checks)
        serious = [m for m in msgs if m.is_serious(fail_level)]
        visible = msgs
        header, body = '', ''
        if visible:
            by = {}
            for m in visible:
                by.setdefault(m.level, []).append(m)
            parts = []
            for lvl, label in ((50, 'CRITICALS'), (40, 'ERRORS'), (30, 'WARNINGS'), (20, 'INFOS'), (10, 'DEBUGS')):
                if lvl in by:
                    lines = '\n'.join(sorted(str(m) for m in by[lvl]))
                    parts.append('%s:\n%s' % (label, self.style.ERROR(lines) if lvl >= 40 else self.style.WARNING(lines)))
            body = '\n\n'.join(parts)
        n = len(visible)
        if serious:
            raise SystemCheckError('System check identified some issues:\n\n' + body + '\n\nSystem check identified %s (0 silenced).' % ('%d issue%s' % (n, 's' if n != 1 else '')))
        if visible:
            msg = 'System check identified some issues:\n\n' + body + '\n\nSystem check identified %d issue%s (0 silenced).' % (n, 's' if n != 1 else '')
            self.stderr.write(msg)
        elif display_num_errors:
            self.stdout.write('System check identified no issues (0 silenced).')

    def check_migrations(self):
        from django.db.migrations import engine
        done = engine.applied()
        plan = [(a, n) for a, n, m in engine.all_migrations() if (a, n) not in done]
        if plan:
            apps_ = sorted({a for a, n in plan})
            self.stdout.write(self.style.NOTICE(
                '\nYou have %d unapplied migration(s). Your project may not work properly until you apply the migrations for app(s): %s.' % (len(plan), ', '.join(apps_))))
            self.stdout.write(self.style.NOTICE("Run 'python manage.py migrate' to apply them."))

    def handle(self, *args, **options):
        raise NotImplementedError('subclasses of BaseCommand must provide a handle() method')


class AppCommand(BaseCommand):
    def add_arguments(self, parser):
        parser.add_argument('args', metavar='app_label', nargs='+')

    def handle(self, *labels, **options):
        from django.apps import apps
        out = []
        for l in labels:
            r = self.handle_app_config(apps.get_app_config(l), **options)
            if r:
                out.append(r)
        return '\n'.join(out)


class LabelCommand(BaseCommand):
    label = 'label'

    def add_arguments(self, parser):
        parser.add_argument('args', metavar=self.label, nargs='+')

    def handle(self, *labels, **options):
        out = []
        for l in labels:
            r = self.handle_label(l, **options)
            if r:
                out.append(r)
        return '\n'.join(out)
