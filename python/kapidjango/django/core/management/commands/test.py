import sys
import time

from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = 'Discover and run tests in the specified modules or the current directory.'
    requires_system_checks = []

    def add_arguments(self, parser):
        parser.add_argument('args', metavar='test_label', nargs='*')
        parser.add_argument('--noinput', '--no-input', action='store_false', dest='interactive')
        parser.add_argument('--failfast', action='store_true')
        parser.add_argument('--keepdb', action='store_true')
        parser.add_argument('--parallel', nargs='?')
        parser.add_argument('-k', dest='test_name_patterns', action='append')
        parser.add_argument('--tag', action='append')

    def handle(self, *labels, **o):
        from django.test.runner import DiscoverRunner
        r = DiscoverRunner(verbosity=o['verbosity'], failfast=o['failfast'], patterns=o.get('test_name_patterns'))
        failures = r.run_tests(list(labels))
        if failures:
            raise SystemExit(1)
