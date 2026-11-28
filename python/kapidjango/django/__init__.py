"""KapiDjango – lekki podzbiór Django 5.x w czystym Pythonie (dla KapiPasta - Django).
Importy jak w prawdziwym Django: from django.db import models, from django.shortcuts import render ..."""
VERSION = (5, 1, 0, 'final', 0)
__version__ = '5.1'


def get_version():
    return __version__


def setup(set_prefix=True):
    from django.apps import apps
    from django.conf import settings
    apps.populate(settings.INSTALLED_APPS)
