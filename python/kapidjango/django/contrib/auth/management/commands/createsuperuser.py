import getpass
import os

from django.core.management.base import BaseCommand, CommandError
from django.core.exceptions import ValidationError


class Command(BaseCommand):
    help = 'Used to create a superuser.'
    requires_migrations_checks = True

    def add_arguments(self, parser):
        parser.add_argument('--username')
        parser.add_argument('--email')
        parser.add_argument('--noinput', '--no-input', action='store_false', dest='interactive')
        parser.add_argument('--database', default='default')

    def handle(self, *args, **o):
        from django.contrib.auth import get_user_model
        from django.contrib.auth.password_validation import validate_password
        U = get_user_model()
        username, email = o.get('username'), o.get('email')
        if not o['interactive']:
            username = username or os.environ.get('DJANGO_SUPERUSER_USERNAME')
            email = email or os.environ.get('DJANGO_SUPERUSER_EMAIL', '')
            password = os.environ.get('DJANGO_SUPERUSER_PASSWORD')
            if not username:
                raise CommandError('You must use --username with --noinput.')
            if U.objects.filter(username=username).exists():
                raise CommandError('Error: That username is already taken.')
            U.objects.create_superuser(username, email, password)
            self.stdout.write('Superuser created successfully.')
            return
        try:
            while not username:
                username = input('Username (leave blank to use \'kapi\'): ').strip() or 'kapi'
                if U.objects.filter(username=username).exists():
                    self.stderr.write('Error: That username is already taken.')
                    username = None
            if email is None:
                email = input('Email address: ').strip()
            while True:
                password = input('Password: ')
                password2 = input('Password (again): ')
                if password != password2:
                    self.stderr.write("Error: Your passwords didn't match.")
                    continue
                if password.strip() == '':
                    self.stderr.write("Error: Blank passwords aren't allowed.")
                    continue
                try:
                    validate_password(password2, U(username=username, email=email))
                except ValidationError as e:
                    self.stderr.write('\n'.join(e.messages))
                    ans = input('Bypass password validation and create user anyway? [y/N]: ')
                    if ans.lower() != 'y':
                        continue
                break
        except EOFError:
            self.stderr.write('\nOperation cancelled.')
            raise SystemExit(1)
        U.objects.create_superuser(username, email, password)
        self.stdout.write('Superuser created successfully.')
