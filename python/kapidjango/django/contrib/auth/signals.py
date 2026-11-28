from django.db.models.signals import Signal

user_logged_in = Signal()
user_login_failed = Signal()
user_logged_out = Signal()
