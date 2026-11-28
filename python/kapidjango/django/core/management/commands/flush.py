from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = 'Removes ALL DATA from the database, including data added during migrations. Does not achieve a "fresh install" state.'

    def add_arguments(self, parser):
        parser.add_argument('--noinput', '--no-input', action='store_false', dest='interactive')
        parser.add_argument('--database', default='default')

    def handle(self, **o):
        if o['interactive']:
            from django.conf import settings
            self.stdout.write('You have requested a flush of the database.\nThis will IRREVERSIBLY DESTROY all data currently in the database,\nand return each table to an empty state.\nAre you sure you want to do this?\n')
            try:
                c = input("    Type 'yes' to continue, or 'no' to cancel: ")
            except EOFError:
                c = 'no'
            if c != 'yes':
                self.stdout.write('Flush cancelled.')
                return
        from django.db import connection
        for t in connection.table_names():
            if t != 'django_migrations':
                connection.raw.execute('DELETE FROM "%s"' % t)
        from django.db.migrations import engine
        engine.post_migrate()
