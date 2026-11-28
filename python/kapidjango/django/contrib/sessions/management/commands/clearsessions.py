from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = 'Can be run as a cronjob or directly to clean out expired sessions.'

    def handle(self, **o):
        from django.contrib.sessions.backends.base import SessionStore
        SessionStore.clear_expired()
