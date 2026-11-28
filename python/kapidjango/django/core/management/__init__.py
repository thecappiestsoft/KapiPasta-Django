import importlib
import os
import sys

from .base import BaseCommand, CommandError, SystemCheckError, _Exit

BUILTIN = {
    'check': 'django.core.management.commands', 'runserver': 'django.core.management.commands',
    'makemigrations': 'django.core.management.commands', 'migrate': 'django.core.management.commands',
    'showmigrations': 'django.core.management.commands', 'sqlmigrate': 'django.core.management.commands',
    'shell': 'django.core.management.commands', 'test': 'django.core.management.commands',
    'startapp': 'django.core.management.commands', 'startproject': 'django.core.management.commands',
    'flush': 'django.core.management.commands', 'dumpdata': 'django.core.management.commands',
    'loaddata': 'django.core.management.commands', 'version': 'django.core.management.commands',
    'help': 'django.core.management.commands', 'diffsettings': 'django.core.management.commands',
    'createsuperuser': 'django.contrib.auth.management.commands', 'changepassword': 'django.contrib.auth.management.commands',
    'collectstatic': 'django.contrib.staticfiles.management.commands', 'clearsessions': 'django.contrib.sessions.management.commands',
    'sqlflush': 'django.core.management.commands', 'dbshell': 'django.core.management.commands',
}
NEED_APP = {'createsuperuser': 'django.contrib.auth', 'changepassword': 'django.contrib.auth', 'collectstatic': 'django.contrib.staticfiles', 'clearsessions': 'django.contrib.sessions'}


def get_commands():
    from django.apps import apps
    out = {}
    for name, mod in BUILTIN.items():
        if name in NEED_APP and apps.ready and not apps.is_installed(NEED_APP[name]):
            continue
        out[name] = mod
    if apps.ready:
        for cfg in apps.get_app_configs():
            d = os.path.join(cfg.path, 'management', 'commands')
            if cfg.path and os.path.isdir(d):
                for f in os.listdir(d):
                    if f.endswith('.py') and not f.startswith('_'):
                        out[f[:-3]] = cfg.name + '.management.commands'
    return out


def load_command_class(pkg, name):
    sys.modules.pop('%s.%s' % (pkg, name), None)
    m = importlib.import_module('%s.%s' % (pkg, name))
    return m.Command()


def call_command(command_name, *args, **options):
    from django.apps import apps
    cmds = get_commands()
    if isinstance(command_name, BaseCommand):
        cmd = command_name
    else:
        if command_name not in cmds:
            raise CommandError('Unknown command: %r' % command_name)
        cmd = load_command_class(cmds[command_name], command_name)
    parser = cmd.create_parser('', command_name)
    parse_args = [str(a) for a in args]
    for k, v in options.items():
        pass
    defaults = parser.parse_args(parse_args)
    defaults = dict(vars(defaults), **options)
    if 'stdout' in options:
        from .base import OutputWrapper
        cmd.stdout = OutputWrapper(options['stdout'])
    if 'stderr' in options:
        from .base import OutputWrapper
        cmd.stderr = OutputWrapper(options['stderr'])
    a = defaults.pop('args', ())
    if 'skip_checks' not in options:
        defaults['skip_checks'] = True
    return cmd.execute(*a, **defaults)


class ManagementUtility:
    def __init__(self, argv=None):
        self.argv = argv or sys.argv[:]
        self.prog_name = os.path.basename(self.argv[0]) if self.argv else 'manage.py'
        if self.prog_name == '__main__.py':
            self.prog_name = 'python -m django'

    def main_help_text(self):
        cmds = sorted(get_commands())
        return ("\nType '%s help <subcommand>' for help on a specific subcommand.\n\nAvailable subcommands:\n\n" % self.prog_name) + '\n'.join('    %s' % c for c in cmds)

    def execute(self):
        try:
            sub = self.argv[1]
        except IndexError:
            sub = 'help'
        from django.conf import settings
        from django.apps import apps
        if sub not in ('startproject', 'version', '--version'):
            try:
                settings.INSTALLED_APPS
            except ImportError as e:
                raise
            import django
            django.setup()
        if sub in ('help', '--help', '-h'):
            if len(self.argv) > 2:
                cmds = get_commands()
                c = self.argv[2]
                if c in cmds:
                    load_command_class(cmds[c], c).print_help(self.prog_name, c)
                    return
            print(self.main_help_text())
            return
        if sub in ('version', '--version'):
            print('5.1')
            return
        cmds = get_commands()
        if sub not in cmds:
            import difflib
            poss = difflib.get_close_matches(sub, cmds)
            sys.stderr.write("Unknown command: %r" % sub)
            if poss:
                sys.stderr.write('. Did you mean %s?' % poss[0])
            sys.stderr.write("\nType '%s help' for usage.\n" % self.prog_name)
            raise SystemExit(1)
        cmd = load_command_class(cmds[sub], sub)
        try:
            cmd.run_from_argv(self.argv)
        except SystemCheckError as e:
            sys.stderr.write('%s: %s\n' % (type(e).__name__, e))
            raise SystemExit(1)
        except CommandError as e:
            sys.stderr.write('%s: %s\n' % (type(e).__name__, e) if not str(e).startswith('Error:') else '%s\n' % e)
            raise SystemExit(e.returncode)
        except _Exit as e:
            if e.code:
                raise SystemExit(e.code)


def execute_from_command_line(argv=None):
    ManagementUtility(argv).execute()
