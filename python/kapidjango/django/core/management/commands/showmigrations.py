from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = 'Shows all available migrations for the current project'

    def add_arguments(self, parser):
        parser.add_argument('app_label', nargs='*')
        parser.add_argument('--list', '-l', action='store_const', dest='format', const='list')
        parser.add_argument('--plan', '-p', action='store_const', dest='format', const='plan')
        parser.add_argument('--database', default='default')

    def handle(self, *args, **o):
        from django.db.migrations import engine
        done = engine.applied()
        allm = engine.all_migrations()
        labels = o['app_label'] or sorted({a for a, n, m in allm})
        if o.get('format') == 'plan':
            for a, n, m in allm:
                self.stdout.write('[%s]  %s.%s' % ('X' if (a, n) in done else ' ', a, n))
            return
        for l in labels:
            self.stdout.write(self.style.MIGRATE_LABEL(l))
            ms = [(a, n) for a, n, m in allm if a == l]
            if not ms:
                self.stdout.write(' (no migrations)')
            for a, n in sorted(ms, key=lambda x: x[1]):
                self.stdout.write(' [%s] %s' % ('X' if (a, n) in done else ' ', n))
