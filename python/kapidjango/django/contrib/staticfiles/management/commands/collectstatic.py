import os
import shutil

from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = 'Collect static files in a single location.'
    requires_system_checks = []

    def add_arguments(self, parser):
        parser.add_argument('--noinput', '--no-input', action='store_false', dest='interactive')
        parser.add_argument('--clear', '-c', action='store_true')
        parser.add_argument('--link', '-l', action='store_true')
        parser.add_argument('--dry-run', '-n', action='store_true')

    def handle(self, **o):
        from django.conf import settings
        from django.core.exceptions import ImproperlyConfigured
        from django.contrib.staticfiles.finders import list_all
        if not settings.STATIC_ROOT:
            raise ImproperlyConfigured("You're using the staticfiles app without having set the STATIC_ROOT setting to a filesystem path.")
        root = str(settings.STATIC_ROOT)
        if o['interactive']:
            self.stdout.write('\nYou have requested to collect static files at the destination\nlocation as specified in your settings:\n\n    %s\n\nThis will overwrite existing files!\nAre you sure you want to do this?\n' % root)
            try:
                c = input("Type 'yes' to continue, or 'no' to cancel: ")
            except EOFError:
                c = 'no'
            if c != 'yes':
                raise CommandError('Collecting static files cancelled.')
        n = 0
        seen = set()
        for rel, full in list_all():
            if rel in seen:
                continue
            seen.add(rel)
            dst = os.path.join(root, rel)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            shutil.copyfile(full, dst)
            n += 1
        self.stdout.write('\n%d static file%s copied to %r.' % (n, '' if n == 1 else 's', root))
