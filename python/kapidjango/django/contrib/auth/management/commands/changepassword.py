from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = "Change a user's password for django.contrib.auth."
    requires_migrations_checks = True

    def add_arguments(self, parser):
        parser.add_argument('username', nargs='?')

    def handle(self, *a, **o):
        from django.contrib.auth import get_user_model
        U = get_user_model()
        username = o['username'] or 'kapi'
        try:
            u = U.objects.get(username=username)
        except U.DoesNotExist:
            raise CommandError("user '%s' does not exist" % username)
        self.stdout.write("Changing password for user '%s'" % u)
        try:
            p1 = input('Password: ')
            p2 = input('Password (again): ')
        except EOFError:
            raise CommandError('Aborting password change.')
        if p1 != p2:
            raise CommandError("Passwords do not match. Aborting.")
        u.set_password(p1)
        u.save()
        return "Password changed successfully for user '%s'" % u
