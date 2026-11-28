import sys

from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = 'Runs a Python interactive interpreter.'
    requires_system_checks = []

    def add_arguments(self, parser):
        parser.add_argument('--no-startup', action='store_true')
        parser.add_argument('-i', '--interface')
        parser.add_argument('-c', '--command')

    def handle(self, **o):
        code = o.get('command')
        if code:
            exec(code, {'__name__': '__main__'})
            return
        # tryb interaktywny: kolejne linie z wejścia (jak wpisywane w konsoli >>>)
        import code as _code
        console = _code.InteractiveConsole({'__name__': '__main__'})
        self.stdout.write('Python %s\nType "help", "copyright", "credits" or "license" for more information.\n(InteractiveConsole)' % sys.version.split()[0])
        more = False
        while True:
            try:
                line = input('... ' if more else '>>> ')
            except EOFError:
                self.stdout.write('now exiting InteractiveConsole...')
                break
            more = console.push(line)
