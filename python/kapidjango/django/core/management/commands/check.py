from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = 'Checks the entire Django project for potential problems.'
    requires_system_checks = []

    def add_arguments(self, parser):
        parser.add_argument('args', metavar='app_label', nargs='*')
        parser.add_argument('--tag', '-t', action='append', dest='tags')
        parser.add_argument('--list-tags', action='store_true')
        parser.add_argument('--deploy', action='store_true')
        parser.add_argument('--fail-level', default='ERROR', choices=['CRITICAL', 'ERROR', 'WARNING', 'INFO', 'DEBUG'])
        parser.add_argument('--database', action='append', dest='databases')

    def handle(self, *labels, **o):
        lvl = {'CRITICAL': 50, 'ERROR': 40, 'WARNING': 30, 'INFO': 20, 'DEBUG': 10}[o['fail_level']]
        self.check(display_num_errors=True, include_deployment_checks=o['deploy'], fail_level=lvl)
