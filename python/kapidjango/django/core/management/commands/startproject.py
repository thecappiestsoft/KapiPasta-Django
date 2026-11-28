import keyword
import os

from django.core.management.base import BaseCommand, CommandError


def _validate(name, what):
    if not name.isidentifier():
        raise CommandError("'%s' is not a valid %s name. Please make sure the name is a valid identifier." % (name, what))
    if keyword.iskeyword(name):
        raise CommandError("'%s' is not a valid %s name. Please make sure the name is a valid identifier." % (name, what))
    import importlib.util
    if importlib.util.find_spec(name) is not None and name not in ('test',):
        try:
            spec = importlib.util.find_spec(name)
            if spec and spec.origin and 'site-packages' not in str(spec.origin) and not os.path.exists(os.path.join(os.getcwd(), name)):
                raise CommandError("'%s' conflicts with the name of an existing Python module and cannot be used as a %s name. Please try another name." % (name, what))
        except (ImportError, ValueError):
            pass


class Command(BaseCommand):
    help = 'Creates a Django project directory structure for the given project name in the current directory or optionally in the given directory.'
    requires_system_checks = []

    def add_arguments(self, parser):
        parser.add_argument('name')
        parser.add_argument('directory', nargs='?')

    def handle(self, **o):
        from django.core.management.templates import project_files
        from django.utils.crypto import get_random_string
        name = o['name']
        _validate(name, 'project')
        target = o['directory']
        base = os.path.abspath(target) if target else os.path.join(os.getcwd(), name)
        if target is None:
            if os.path.exists(base):
                raise CommandError("'%s' already exists" % base)
            os.makedirs(base)
        elif not os.path.isdir(base):
            raise CommandError("Destination directory '%s' does not exist, please create it first." % base)
        secret = 'django-insecure-' + get_random_string(50, 'abcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*(-_=+)')
        for rel, text in project_files(name, secret).items():
            p = os.path.join(base, rel)
            if os.path.exists(p):
                raise CommandError("%s already exists. Overlaying a project into an existing directory won't replace conflicting files." % p)
            os.makedirs(os.path.dirname(p), exist_ok=True)
            with open(p, 'w', encoding='utf-8') as f:
                f.write(text)
