import sys, json, re
import os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kapidjango'))
import kapi
def show(r, keys=('out','err','exit')):
    for k in keys:
        if r.get(k) not in (None, ''): print('['+k+']', r[k] if k!='out' else re.sub(r'\x1b\[[0-9;]*m','',r[k]))
files = {}
r = kapi.manage(files, ['django-admin', 'startproject', 'sklep_projekt', '.']); show(r); files = r['files']
print(sorted(files))
r = kapi.manage(files, ['python','manage.py','startapp','sklep']); show(r); files = r['files']
s = files['sklep_projekt/settings.py'].replace("'django.contrib.staticfiles',", "'django.contrib.staticfiles',\n    'sklep',")
files['sklep_projekt/settings.py'] = s
files['sklep/models.py'] = '''from django.db import models

class Kategoria(models.Model):
    nazwa = models.CharField(max_length=50)
    def __str__(self):
        return self.nazwa

class Produkt(models.Model):
    nazwa = models.CharField(max_length=100)
    cena = models.DecimalField(max_digits=8, decimal_places=2)
    kategoria = models.ForeignKey(Kategoria, on_delete=models.CASCADE, related_name='produkty')
    def __str__(self):
        return self.nazwa
'''
files['sklep/views.py'] = '''from django.shortcuts import render, redirect, get_object_or_404
from django.http import HttpResponse
from .models import Produkt, Kategoria
from django import forms

class ProduktForm(forms.ModelForm):
    class Meta:
        model = Produkt
        fields = ['nazwa', 'cena', 'kategoria']

def lista(request):
    produkty = Produkt.objects.order_by('nazwa')
    return render(request, 'sklep/lista.html', {'produkty': produkty})

def szczegoly(request, pk):
    p = get_object_or_404(Produkt, pk=pk)
    return HttpResponse(f"{p.nazwa}: {p.cena} zł")

def dodaj(request):
    if request.method == 'POST':
        form = ProduktForm(request.POST)
        if form.is_valid():
            form.save()
            return redirect('lista')
    else:
        form = ProduktForm()
    return render(request, 'sklep/dodaj.html', {'form': form})
'''
files['sklep/urls.py'] = '''from django.urls import path
from . import views

urlpatterns = [
    path('', views.lista, name='lista'),
    path('produkt/<int:pk>/', views.szczegoly, name='szczegoly'),
    path('dodaj/', views.dodaj, name='dodaj'),
]
'''
files['sklep_projekt/urls.py'] = files['sklep_projekt/urls.py'].replace("from django.urls import path","from django.urls import path, include").replace("path('admin/', admin.site.urls),","path('admin/', admin.site.urls),\n    path('', include('sklep.urls')),")
files['sklep/templates/sklep/baza.html'] = '<!DOCTYPE html><html><head><title>{% block title %}Sklep{% endblock %}</title></head><body>{% block content %}{% endblock %}</body></html>'
files['sklep/templates/sklep/lista.html'] = '''{% extends "sklep/baza.html" %}
{% block title %}Produkty – {{ block.super }}{% endblock %}
{% block content %}<h1>Produkty</h1><ul>{% for p in produkty %}<li><a href="{% url 'szczegoly' p.pk %}">{{ p.nazwa }}</a> {{ p.cena }} zł ({{ p.kategoria }})</li>{% empty %}<li>Brak produktów</li>{% endfor %}</ul>{% if user.is_authenticated %}Witaj {{ user.username }}{% endif %}{% endblock %}'''
files['sklep/templates/sklep/dodaj.html'] = '''<form method="post">{% csrf_token %}{{ form }}<button>Zapisz</button></form>'''
files['sklep/admin.py'] = '''from django.contrib import admin
from .models import Produkt, Kategoria

@admin.register(Produkt)
class ProduktAdmin(admin.ModelAdmin):
    list_display = ['nazwa', 'cena', 'kategoria']
    search_fields = ['nazwa']
admin.site.register(Kategoria)
'''
files['sklep/tests.py'] = '''from django.test import TestCase
from django.urls import reverse
from .models import Produkt, Kategoria

class ListaTest(TestCase):
    @classmethod
    def setUpTestData(cls):
        k = Kategoria.objects.create(nazwa='Owoce')
        Produkt.objects.create(nazwa='Jabłko', cena='2.50', kategoria=k)

    def test_lista(self):
        r = self.client.get(reverse('lista'))
        self.assertEqual(r.status_code, 200)
        self.assertContains(r, 'Jabłko')
        self.assertTemplateUsed(r, 'sklep/lista.html')

    def test_dodaj(self):
        k = Kategoria.objects.first()
        r = self.client.post('/dodaj/', {'nazwa': 'Gruszka', 'cena': '3', 'kategoria': k.pk})
        self.assertRedirects(r, '/')
        self.assertEqual(Produkt.objects.count(), 2)

    def test_404(self):
        self.assertEqual(self.client.get('/produkt/99/').status_code, 404)
'''

def ok(r):
    assert not r.get('err') and r.get('exit', 0) == 0, (r.get('tb') or r.get('err') or r.get('out'))
    return r
plain = lambda s: re.sub(r'\x1b\[[0-9;]*m', '', s)
r = ok(kapi.manage(files, ['python','manage.py','runserver'])); assert 'You have 18 unapplied migration(s)' in r['out']
r = ok(kapi.manage(files, ['python','manage.py','makemigrations'])); files = r['files']; assert '+ Create model Produkt' in plain(r['out'])
assert "to='sklep.kategoria'" in files['sklep/migrations/0001_initial.py']
r = ok(kapi.manage(files, ['python','manage.py','makemigrations'])); assert 'No changes detected' in r['out']
r = ok(kapi.manage(files, ['python','manage.py','migrate'])); files = r['files']; assert 'Applying sklep.0001_initial... OK' in plain(r['out'])
r = ok(kapi.manage(files, ['python','manage.py','createsuperuser'], stdin='admin\nadmin@x.pl\nKapibara123!\nKapibara123!\n')); assert 'Superuser created successfully.' in r['out']
r = ok(kapi.manage(files, ['python','manage.py','shell','-c','from sklep.models import *; k=Kategoria.objects.create(nazwa="Owoce"); Produkt.objects.create(nazwa="Jabłko", cena="2.5", kategoria=k); print(Produkt.objects.count())'])); assert r['out'].strip() == '1'
r = ok(kapi.manage(files, ['python','manage.py','test'])); assert 'Ran 3 tests' in r['out'] and '\nOK\n' in r['out'], r['out']
# zmiana modelu bez makemigrations
f2 = dict(files); f2['sklep/models.py'] = f2['sklep/models.py'].replace("    def __str__(self):\n        return self.nazwa\n\nclass Produkt", "    opis = models.TextField(blank=True)\n    def __str__(self):\n        return self.nazwa\n\nclass Produkt")
r = ok(kapi.manage(f2, ['python','manage.py','migrate'])); assert "have changes that are not yet reflected" in plain(r['out'])
r = kapi.manage(f2, ['python','manage.py','shell','-c','from sklep.models import Kategoria; print(Kategoria.objects.first().opis)']); assert 'no such column' in (r.get('err') or ''), r
r = ok(kapi.manage(f2, ['python','manage.py','makemigrations'])); f2 = r['files']; assert '+ Add field opis to kategoria' in plain(r['out']) and 'sklep/migrations/0002_kategoria_opis.py' in f2
r = ok(kapi.manage(f2, ['python','manage.py','migrate'])); assert 'Applying sklep.0002_kategoria_opis... OK' in plain(r['out'])
r = ok(kapi.manage(f2, ['python','manage.py','shell','-c','from sklep.models import Kategoria; print(repr(Kategoria.objects.first().opis), Kategoria.objects.count())'])); assert r['out'].strip() == "'' 1", r['out']
files = f2
# przeglądarka
r = kapi.http(files, 'GET', '/', migrations=True); assert r['status'] == 200 and 'Jabłko' in r['body'], r
r = kapi.http(files, 'GET', '/dodaj', migrations=True); assert r['status'] == 301 and r['redirect'] == '/dodaj/'
r = kapi.http(files, 'GET', '/dodaj/', migrations=True); tok = re.search(r'name="csrfmiddlewaretoken" value="(\w+)"', r['body']).group(1)
r = kapi.http(files, 'POST', '/dodaj/', data={'nazwa':'Śliwka','cena':'4.20','kategoria':'1'}, migrations=True); assert r['status'] == 403
r = kapi.http(files, 'POST', '/dodaj/', data={'nazwa':'Śliwka','cena':'4.20','kategoria':'1','csrfmiddlewaretoken':tok}, migrations=True); assert r['status'] == 302
r = kapi.http(files, 'POST', '/dodaj/', data={'nazwa':'','cena':'x','kategoria':'1','csrfmiddlewaretoken':tok}, migrations=True); assert r['body'].count('errorlist') == 2
r = kapi.http(files, 'GET', '/nie-ma/', migrations=True); assert r['status'] == 404 and 'admin/' in r['body'] and "[name=&#x27;lista&#x27;]" in r['body'] or "[name='lista']" in r['body']
r = kapi.http(files, 'GET', '/admin/', migrations=True); assert r['status'] == 302
r = kapi.http(files, 'GET', '/admin/login/?next=/admin/', migrations=True); tok = re.search(r'name="csrfmiddlewaretoken" value="(\w+)"', r['body']).group(1)
r = kapi.http(files, 'POST', '/admin/login/?next=/admin/', data={'username':'admin','password':'Kapibara123!','csrfmiddlewaretoken':tok, 'next':'/admin/'}, migrations=True); assert r['status'] == 302 and r['redirect'] == '/admin/'
r = kapi.http(files, 'GET', '/admin/sklep/produkt/', migrations=True); assert r['status'] == 200 and 'Śliwka' in r['body']
r = kapi.http(files, 'GET', '/', migrations=True); assert 'Witaj admin' in r['body']
# sprawdzenie zadania
r = kapi.check(files, "r = client.get('/')\nassert r.status_code == 200\nassertContains(r, 'Brak produktów')", db_setup='')
assert r['ok'], r
r = kapi.check(files, "assert client.get('/').status_code == 404, 'Strona główna powinna działać'")
assert not r['ok'] and r['msg'] == 'Strona główna powinna działać', r
# błąd w widoku – plik i linia
f3 = dict(files); f3['sklep/views.py'] = f3['sklep/views.py'].replace("produkty = Produkt.objects.order_by('nazwa')", "produkty = Produkt.objects.order_by('nazwa')\n    x = produktyy")
r = kapi.check(f3, "client.get('/')")
assert r['err'] == "NameError: name 'produktyy' is not defined" and r['file'] == 'sklep/views.py' and r['line'] == 13, r
print('ENGINE OK')
