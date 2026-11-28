// Pomocnicze funkcje do treści kursu KapiPasta - Django (PL + EN w jednym pliku).
// Teksty: T('polski', 'English') albo krótko w jednym napisie «polski|English».
// Kod: c`...` (String.raw) – \n zostaje jako \n w kodzie Pythona; `\`` daje `, a `\${` daje ${.
// Po zmianach: node tools/build.js   (sprawdza KAŻDE zadanie silnikiem KapiDjango i zapisuje js/data/course.js)
/* eslint-disable no-unused-vars */
const Q_OUT = T('Co wypisze program?', 'What will the program print?');
const Q_RESP = T('Co odpowie serwer? (status i tekst strony)', 'What will the server respond? (status and page text)');
const Q_TPL = T('Co wyrenderuje szablon?', 'What will the template render?');
const Q_BUG = T('Program zgłasza błąd. Kliknij linię z błędem.', 'The program reports an error. Click the line with the bug.');
const Q_LOGIC = T('Program działa, ale daje zły wynik. Kliknij linię z błędem.', 'The program runs but gives a wrong result. Click the line with the bug.');
const arr2 = a => a.map(x => (Array.isArray(x) ? x : [x]));

/* ---------- projekt Django ----------
   APP = nazwa aplikacji (sklep / przychodnia / helpdesk). PROJ(app, pliki) dokłada resztę projektu:
   manage.py, projekt/settings.py (z aplikacją w INSTALLED_APPS), projekt/urls.py (include, gdy aplikacja ma urls.py). */
const SETTINGS = (apps, extra = '') => c`from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = 'django-insecure-kapipasta-tylko-do-nauki'

DEBUG = True

ALLOWED_HOSTS = []

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
` + apps.map(a => `    '${a}',\n`).join('') + c`]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'projekt.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [BASE_DIR / 'templates'],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': BASE_DIR / 'db.sqlite3',
    }
}

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

STATIC_URL = 'static/'
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'
` + extra;
const MANAGE = c`#!/usr/bin/env python
import os
import sys


def main():
    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'projekt.settings')
    from django.core.management import execute_from_command_line
    execute_from_command_line(sys.argv)


if __name__ == '__main__':
    main()
`;
// pliki „w tle” projektu (ukryte w edytorze, widoczne w drzewie projektu)
function PROJ(app, files = {}, o = {}) {
  const apps = o.apps || (app ? [app] : []);
  const base = { 'manage.py': MANAGE, 'projekt/__init__.py': '', 'projekt/settings.py': SETTINGS(apps, o.settings || '') };
  for (const a of apps) {
    base[a + '/__init__.py'] = '';
    if (!((a + '/apps.py') in files)) base[a + '/apps.py'] = `from django.apps import AppConfig\n\n\nclass ${a[0].toUpperCase() + a.slice(1)}Config(AppConfig):\n    default_auto_field = 'django.db.models.BigAutoField'\n    name = '${a}'\n`;
    if (!((a + '/models.py') in files)) base[a + '/models.py'] = 'from django.db import models\n';
  }
  if (!('projekt/urls.py' in files)) {
    const inc = apps.filter(a => (a + '/urls.py') in files);
    base['projekt/urls.py'] = `from django.contrib import admin\nfrom django.urls import path${inc.length ? ', include' : ''}\n\nurlpatterns = [\n    path('admin/', admin.site.urls),\n${inc.map(a => `    path('${o.prefix && o.prefix[a] !== undefined ? o.prefix[a] : ''}', include('${a}.urls')),\n`).join('')}]\n`;
  }
  return Object.assign(base, files);
}

/* ---------- zadania ----------
   l = poziom 1 (podstawowe) / 2 (średnie) / 3 (zaawansowane); pierwsza opcja quizu jest poprawna (build to sprawdza, w aplikacji opcje są mieszane). */
// „co wypisze” – zwykły skrypt Pythona
const OUT = (l, code, opts, why, o = {}) => Object.assign({ t: 'quiz', l, q: Q_OUT, code, opts, a: 0, out: true, kind: 'py', why }, o);
// zwykły quiz z pytaniem (o.code – fragment kodu do pokazania, nie jest uruchamiany)
const QZ = (l, q, opts, why, o = {}) => Object.assign({ t: 'quiz', l, q, opts, a: 0, why }, o);
// „co wyrenderuje szablon” – tpl = kod szablonu, ctx = słownik Pythona jako tekst, np. "{'imie': 'Kapi'}"
const TPL = (l, tpl, ctx, opts, why, o = {}) => Object.assign({ t: 'quiz', l, q: Q_TPL, tpl, ctx, opts, a: 0, kind: 'tpl', why }, o);
// „co odpowie serwer” – files = projekt (PROJ), req = '/ścieżka' albo { method, path, data }; opcja: '200 Tekst strony'
const RESP = (l, files, req, opts, why, o = {}) => Object.assign({ t: 'quiz', l, q: Q_RESP, files, req, opts, a: 0, kind: 'dj', why }, o);
// „co wypisze shell” – kod wykonany w projekcie (python manage.py shell), o.db – dane w bazie
const SHELL = (l, files, code, opts, why, o = {}) => Object.assign({ t: 'quiz', l, q: Q_OUT, files, code, opts, a: 0, kind: 'shell', why }, o);
// uzupełnianie luk ___ ; ans: ['x', ['y', 'y2']]; o.expect – wynik skryptu, o.check – skrypt sprawdzający projekt
const FILL = (l, q, code, ans, why, o = {}) => Object.assign({ t: 'fill', l, q, code, ans: arr2(ans), why, kind: typeof code === 'string' ? 'py' : 'dj' }, o);
// znajdź błąd: line = numer linii od 0 w pliku o.file (projekt) albo w skrypcie; o.noerr – błąd logiczny (+ o.expect / o.check)
// o.act – skrypt wywołujący błąd w projekcie (domyślnie client.get(o.path || '/'))
const BUG = (l, code, line, fix, why, o = {}) => Object.assign({ t: 'bug', l, q: o.noerr ? Q_LOGIC : Q_BUG, code, line, fix, why, kind: typeof code === 'string' ? 'py' : 'dj' }, o);
// pisanie skryptu Pythona: tests = [{ in: 'wejście', out: 'oczekiwany wynik' }]
const CODE = (l, q, start, sol, tests, hint, o = {}) => Object.assign({ t: 'code', l, q, start, sol, tests, hint, kind: 'py' }, o);
// zadanie Django: start/sol = pliki projektu (tylko te, które uczeń zmienia), check = skrypt (client.get/post, asercje), o.base = reszta projektu
const DJ = (l, q, start, sol, check, hint, o = {}) => Object.assign({ t: 'code', l, q, start, sol, check, hint, kind: 'dj' }, o);
// przykład w teorii: kod (skrypt) albo pliki projektu + scena z Kapi; o.req = ścieżki do otwarcia w przeglądarce, o.cmd = polecenia terminala
const EX = (code, cap, o = {}) => Object.assign(typeof code === 'string' ? { code, kind: 'py' } : { files: code, kind: 'dj' }, { scene: Object.assign({ s: 'say', cap }, o.scene || {}) }, o);

/* ---------- skróty do pisania treści ---------- */
// blok kodu w teorii (HTML jest escapowany, więc można pisać szablony Django i znaczniki)
const PRE = s => '<pre>' + String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</pre>';
const CODEI = s => '<code>' + String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</code>';
// projekt z jedną aplikacją: views.py + urls.py (+ inne pliki)
const APP = (app, views, urls, other = {}, o = {}) => PROJ(app, Object.assign({ [app + '/views.py']: views, [app + '/urls.py']: urls }, other), o);
const URLS = (...routes) => `from django.urls import path\nfrom . import views\n\nurlpatterns = [\n${routes.map(r => `    ${r},\n`).join('')}]\n`;
// widok tekstowy: '' -> HttpResponse
const VIEWS = body => `from django.http import HttpResponse\n\n\n${body}`;
