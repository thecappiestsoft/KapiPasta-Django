from django.core.management.base import BaseCommand


class Command(BaseCommand):
    requires_system_checks = []

    def handle(self, *a, **o):
        return '5.1' if 'diffsettings' == 'version' else ''
