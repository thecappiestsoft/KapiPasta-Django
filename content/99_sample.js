// Przykładowy projekt na placu zabaw (🏖️ → Projekt Django)
SET_SAMPLE(PROJ('sklep', {
  'sklep/models.py': c`from django.db import models


class Produkt(models.Model):
    nazwa = models.CharField(max_length=100)
    cena = models.DecimalField(max_digits=8, decimal_places=2)
    dostepny = models.BooleanField(default=True)

    def __str__(self):
        return self.nazwa
`,
  'sklep/admin.py': c`from django.contrib import admin
from .models import Produkt

admin.site.register(Produkt)
`,
  'sklep/views.py': c`from django.shortcuts import render
from .models import Produkt


def lista(request):
    produkty = Produkt.objects.filter(dostepny=True).order_by('nazwa')
    return render(request, 'sklep/lista.html', {'produkty': produkty})
`,
  'sklep/urls.py': c`from django.urls import path
from . import views

urlpatterns = [
    path('', views.lista, name='lista'),
]
`,
  'sklep/templates/sklep/lista.html': c`<!DOCTYPE html>
<html lang="pl">
<head>
  <meta charset="utf-8">
  <title>Sklep Kapi</title>
</head>
<body>
  <h1>🛒 Sklep Kapi</h1>
  <ul>
  {% for p in produkty %}
    <li>{{ p.nazwa }} – {{ p.cena }} zł</li>
  {% empty %}
    <li>Brak produktów. Dodaj je w panelu <a href="/admin/">/admin/</a>.</li>
  {% endfor %}
  </ul>
</body>
</html>
`,
  'sklep/migrations/__init__.py': '',
  'README.md': c`# Plac zabaw – projekt Django

1. python manage.py makemigrations
2. python manage.py migrate
3. python manage.py createsuperuser
4. python manage.py runserver  → otwórz /admin/ i dodaj produkty
`,
}));
