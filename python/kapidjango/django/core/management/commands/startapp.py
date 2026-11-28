import os

from django.core.management.base import BaseCommand, CommandError
from .startproject import _validate


class Command(BaseCommand):
    help = 'Creates a Django app directory structure for the given app name in the current directory or optionally in the given directory.'
    requires_system_checks = []

    def add_arguments(self, parser):
        parser.add_argument('name')
        parser.add_argument('directory', nargs='?')

    def handle(self, **o):
        from django.core.management.templates import app_files
        name = o['name']
        _validate(name, 'app')
        base = os.path.abspath(o['directory']) if o['directory'] else os.getcwd()
        if not o['directory'] and os.path.exists(os.path.join(base, name)):
            raise CommandError("'%s' already exists" % os.path.join(base, name))
        for rel, text in app_files(name).items():
            p = os.path.join(base, rel) if not o['directory'] else os.path.join(base, rel.split('/', 1)[1])
            os.makedirs(os.path.dirname(p), exist_ok=True)
            with open(p, 'w', encoding='utf-8') as f:
                f.write(text)
