import datetime

from django.core.management.base import BaseCommand, CommandError

STATE = {'running': False, 'addr': '127.0.0.1', 'port': '8000'}


class Command(BaseCommand):
    help = 'Starts a lightweight web server for development.'
    requires_system_checks = []

    def add_arguments(self, parser):
        parser.add_argument('addrport', nargs='?')
        parser.add_argument('--ipv6', '-6', action='store_true')
        parser.add_argument('--nothreading', action='store_true')
        parser.add_argument('--noreload', action='store_true')
        parser.add_argument('--insecure', action='store_true')
        parser.add_argument('--nostatic', action='store_true')

    def handle(self, *args, **o):
        from django.conf import settings
        if not settings.DEBUG and not settings.ALLOWED_HOSTS:
            raise CommandError('You must set settings.ALLOWED_HOSTS if DEBUG is False.')
        addr, port = '127.0.0.1', '8000'
        ap = o.get('addrport')
        if ap:
            if ':' in ap:
                addr, port = ap.rsplit(':', 1)
                addr = addr or '127.0.0.1'
            else:
                port = ap
            if not port.isdigit():
                raise CommandError('"%s" is not a valid port number or address:port pair.' % ap)
        if not o.get('noreload'):
            self.stdout.write('Watching for file changes with StatReloader')
        self.stdout.write('Performing system checks...\n')
        self.check(display_num_errors=True)
        self.check_migrations()
        from django.utils import timezone
        now = timezone.now()
        try:
            import zoneinfo
            now = now.astimezone(zoneinfo.ZoneInfo(settings.TIME_ZONE))
        except Exception:
            pass
        self.stdout.write(now.strftime('%B %d, %Y - %X'))
        self.stdout.write('Django version 5.1, using settings %r' % settings.SETTINGS_MODULE)
        self.stdout.write('Starting development server at http://%s:%s/' % ('0.0.0.0' if addr == '0' else addr, port))
        self.stdout.write('Quit the server with CONTROL-C.\n')
        STATE.update(running=True, addr=addr, port=port, static=not o.get('nostatic'), insecure=o.get('insecure'))
