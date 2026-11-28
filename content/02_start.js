// Dział 2: Start z Django – instalacja (venv, pip, startproject, runserver), settings.py, aplikacje (startapp)
const S2 = APP('sklep', VIEWS(c`def start(request):
    return HttpResponse('Sklep działa!')
`), URLS("path('', views.start)"));
const S2SET = (extra = '', lang = "'en-us'", tz = "'UTC'") => SETTINGS(['sklep'], extra).replace("LANGUAGE_CODE = 'en-us'", 'LANGUAGE_CODE = ' + lang).replace("TIME_ZONE = 'UTC'", 'TIME_ZONE = ' + tz);
const S2DATE = APP('sklep', c`import datetime
from django.http import HttpResponse
from django.template import Template, Context


def start(request):
    t = Template('Dziś: {{ dzien }}, cena: {{ cena }} zł')
    tekst = t.render(Context({'dzien': datetime.date(2026, 1, 15), 'cena': 12.5}))
    return HttpResponse(tekst)
`, URLS("path('', views.start)"));
const S2PL = Object.assign({}, S2DATE, { 'projekt/settings.py': S2SET('', "'pl'", "'Europe/Warsaw'") });
const S2CFG = APP('sklep', c`from django.conf import settings
from django.http import HttpResponse


def start(request):
    return HttpResponse(f'DEBUG={settings.DEBUG}, język={settings.LANGUAGE_CODE}')
`, URLS("path('', views.start)"));
const S2TWO = PROJ(null, {
  'sklep/__init__.py': '', 'sklep/views.py': VIEWS(c`def start(request):
    return HttpResponse('Sklep')
`), 'sklep/urls.py': URLS("path('', views.start)"),
  'blog/__init__.py': '', 'blog/views.py': VIEWS(c`def start(request):
    return HttpResponse('Blog')
`), 'blog/urls.py': URLS("path('', views.start)"),
  'projekt/urls.py': c`from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('blog/', include('blog.urls')),
    path('', include('sklep.urls')),
]
`,
}, { apps: ['sklep', 'blog'] });
const S2TPL = APP('sklep', c`from django.shortcuts import render


def start(request):
    return render(request, 'sklep/start.html', {'nazwa': 'Kapi'})
`, URLS("path('', views.start)"), { 'sklep/templates/sklep/start.html': '<h1>Sklep {{ nazwa }}</h1>\n' });

CH({
  id: '02', icon: { informatyk: '🚀', lekarz: '🩺', sprzedawca: '📦' },
  name: { neutral: T('Start z Django', 'Getting started with Django'), informatyk: T('Instalacja serwera', 'Server installation'), lekarz: T('Otwarcie przychodni', 'Opening the clinic'), sprzedawca: T('Otwarcie sklepu', 'Opening the shop') },
  topic: T('venv i pip, django-admin startproject, manage.py runserver, settings.py, INSTALLED_APPS, startapp i struktura aplikacji', 'venv and pip, django-admin startproject, manage.py runserver, settings.py, INSTALLED_APPS, startapp and the app structure'),
  outcomes: T('Instaluje framework Django, tworzy projekt i aplikacje, uruchamia serwer deweloperski i konfiguruje projekt w settings.py.', 'Installs the Django framework, creates a project and apps, runs the development server and configures the project in settings.py.'),
  lessons: [
    {
      id: 'instalacja', title: T('Instalacja i pierwszy projekt', 'Installation and the first project'),
      theory: T(`<p>Django instalujemy w <b>środowisku wirtualnym</b> (venv) – osobnym folderze z Pythonem i bibliotekami tylko dla tego projektu:</p>
${PRE(`python -m venv venv                  # utwórz środowisko w folderze venv
venv\\Scripts\\activate                # Windows (PowerShell / cmd)
source venv/bin/activate             # Linux / macOS
pip install django                   # zainstaluj Django
pip freeze > requirements.txt        # zapisz listę bibliotek
django-admin startproject projekt .  # utwórz projekt w bieżącym folderze (kropka!)
python manage.py runserver           # serwer deweloperski: http://127.0.0.1:8000/`)}
<p><code>startproject</code> tworzy:</p>
${PRE(`manage.py              ← narzędzie do poleceń (runserver, migrate, startapp…)
projekt/
    __init__.py
    settings.py        ← ustawienia projektu
    urls.py            ← główna mapa adresów
    asgi.py, wsgi.py   ← punkty wejścia dla serwera produkcyjnego`)}
<p>W PyCharm projekt Django tworzysz kreatorem (<i>New Project → Django</i>), a terminal jest na dole okna. <code>runserver</code> sam przeładowuje się po zapisaniu pliku. Zatrzymujesz go klawiszami <b>Ctrl+C</b>. Inny port: <code>python manage.py runserver 8001</code>.</p>`,
      `<p>We install Django in a <b>virtual environment</b> (venv) – a separate folder with Python and libraries just for this project:</p>
${PRE(`python -m venv venv                  # create an environment in the venv folder
venv\\Scripts\\activate                # Windows (PowerShell / cmd)
source venv/bin/activate             # Linux / macOS
pip install django                   # install Django
pip freeze > requirements.txt        # save the list of libraries
django-admin startproject projekt .  # create the project in the current folder (the dot!)
python manage.py runserver           # development server: http://127.0.0.1:8000/`)}
<p><code>startproject</code> creates:</p>
${PRE(`manage.py              ← the command tool (runserver, migrate, startapp…)
projekt/
    __init__.py
    settings.py        ← project settings
    urls.py            ← the main address map
    asgi.py, wsgi.py   ← entry points for a production server`)}
<p>In PyCharm you create a Django project with the wizard (<i>New Project → Django</i>), and the terminal is at the bottom of the window. <code>runserver</code> reloads itself after you save a file. You stop it with <b>Ctrl+C</b>. Another port: <code>python manage.py runserver 8001</code>.</p>`),
      ex: [
        EX({}, T('Tak wygląda tworzenie projektu w terminalu. Na placu zabaw (🏖️) wpiszesz te polecenia sam.', 'This is how you create a project in the terminal. In the playground (🏖️) you type these commands yourself.'), { cmd: ['django-admin startproject projekt .', 'python manage.py check'], req: [] }),
      ],
      tasks: [
        QZ(1, T('Po co tworzy się środowisko wirtualne (venv)?', 'Why do we create a virtual environment (venv)?'), [T('Żeby biblioteki projektu były oddzielone od innych projektów', 'To keep the project’s libraries separate from other projects'), T('Żeby Django działało szybciej', 'To make Django run faster'), T('Żeby nie trzeba było instalować Pythona', 'So you do not have to install Python'), T('Żeby baza danych była szyfrowana', 'To encrypt the database')], T('Każdy projekt ma własne wersje bibliotek i nie psuje innych projektów.', 'Each project has its own library versions and does not break other projects.')),
        QZ(1, T('Którym poleceniem zainstalujesz Django?', 'Which command installs Django?'), ['pip install django', 'python install django', 'django-admin install', 'python manage.py install django'], T('Biblioteki Pythona instaluje menedżer pakietów <code>pip</code>.', 'Python libraries are installed with the <code>pip</code> package manager.')),
        QZ(1, T('Którym poleceniem utworzysz nowy projekt Django?', 'Which command creates a new Django project?'), ['django-admin startproject projekt', 'python manage.py startapp projekt', 'pip install projekt', 'python manage.py runserver projekt'], T('<code>django-admin startproject</code> tworzy projekt; <code>startapp</code> – aplikację w istniejącym projekcie.', '<code>django-admin startproject</code> creates a project; <code>startapp</code> – an app in an existing project.')),
        QZ(1, T('Pod jakim adresem domyślnie działa <code>python manage.py runserver</code>?', 'At which address does <code>python manage.py runserver</code> run by default?'), ['http://127.0.0.1:8000/', 'http://localhost:80/', 'https://127.0.0.1:443/', 'http://127.0.0.1:5000/'], T('Serwer deweloperski słucha na 127.0.0.1 (localhost), port 8000.', 'The development server listens on 127.0.0.1 (localhost), port 8000.')),
        QZ(1, T('Do czego służy plik <code>manage.py</code>?', 'What is the <code>manage.py</code> file for?'), [T('Do uruchamiania poleceń projektu (runserver, migrate, startapp…)', 'To run project commands (runserver, migrate, startapp…)'), T('Do definiowania modeli', 'To define models'), T('Do przechowywania haseł użytkowników', 'To store user passwords'), T('Do pisania szablonów HTML', 'To write HTML templates')], T('<code>manage.py</code> to narzędzie wiersza poleceń, które zna ustawienia Twojego projektu.', '<code>manage.py</code> is a command-line tool that knows your project’s settings.')),
        QZ(2, T('W jakiej kolejności wykonasz polecenia, zaczynając od pustego folderu?', 'In what order do you run the commands, starting from an empty folder?'), [T('venv → activate → pip install django → startproject → runserver', 'venv → activate → pip install django → startproject → runserver'), T('startproject → pip install django → venv → runserver', 'startproject → pip install django → venv → runserver'), T('runserver → startproject → pip install django', 'runserver → startproject → pip install django'), T('pip install django → runserver → startproject', 'pip install django → runserver → startproject')], T('Najpierw środowisko i biblioteka, potem projekt, na końcu serwer.', 'First the environment and the library, then the project, finally the server.')),
        FILL(2, T('Uzupełnij polecenie tworzące środowisko wirtualne w folderze <code>venv</code>.', 'Complete the command that creates a virtual environment in the <code>venv</code> folder.'), 'python -m ___ venv', ['venv'], T('Moduł <code>venv</code> uruchamiamy przez <code>python -m</code>.', 'We run the <code>venv</code> module with <code>python -m</code>.'), { run: false, file: 'terminal' }),
        QZ(2, T('Co oznacza kropka w <code>django-admin startproject projekt .</code>?', 'What does the dot in <code>django-admin startproject projekt .</code> mean?'), [T('Utwórz projekt w bieżącym folderze (bez dodatkowego folderu nadrzędnego)', 'Create the project in the current folder (without an extra parent folder)'), T('Utwórz ukryty projekt', 'Create a hidden project'), T('Koniec polecenia', 'The end of the command'), T('Użyj domyślnych ustawień', 'Use the default settings')], T('Bez kropki Django tworzy folder <code>projekt/</code>, a w nim drugi <code>projekt/</code> i manage.py.', 'Without the dot Django creates a <code>projekt/</code> folder containing another <code>projekt/</code> and manage.py.')),
        FILL(2, T('Uzupełnij polecenie zapisujące listę zainstalowanych bibliotek do pliku.', 'Complete the command that saves the list of installed libraries to a file.'), 'pip ___ > requirements.txt', ['freeze'], T('<code>pip freeze</code> wypisuje biblioteki z wersjami; <code>pip install -r requirements.txt</code> instaluje je na innym komputerze.', '<code>pip freeze</code> prints libraries with versions; <code>pip install -r requirements.txt</code> installs them on another computer.'), { run: false, file: 'terminal' }),
        QZ(2, T('Jak zatrzymać działający <code>runserver</code> w terminalu?', 'How do you stop a running <code>runserver</code> in the terminal?'), ['Ctrl+C', 'Ctrl+S', 'Ctrl+Z i Enter', T('Zamknąć przeglądarkę', 'Close the browser')], T('Ctrl+C przerywa działający program w terminalu.', 'Ctrl+C interrupts a running program in the terminal.')),
        QZ(3, T('Jak aktywujesz środowisko <code>venv</code> w Windows?', 'How do you activate the <code>venv</code> environment on Windows?'), ['venv\\Scripts\\activate', 'source venv/bin/activate', 'python venv activate', 'pip activate venv'], T('W Windows skrypt jest w <code>Scripts</code>, w Linuksie/macOS – w <code>bin</code> i uruchamia się go przez <code>source</code>.', 'On Windows the script is in <code>Scripts</code>, on Linux/macOS – in <code>bin</code>, run with <code>source</code>.')),
        QZ(3, T('Port 8000 jest zajęty. Jak uruchomisz serwer na porcie 8001?', 'Port 8000 is busy. How do you run the server on port 8001?'), ['python manage.py runserver 8001', 'python manage.py runserver --port=8001', 'django-admin runserver 8001', 'pip install port 8001'], T('Port (lub adres:port) podajesz jako argument runserver.', 'You give the port (or address:port) as an argument to runserver.')),
        QZ(3, T('Który plik wskazuje serwerowi produkcyjnemu (np. gunicorn) aplikację Django?', 'Which file points a production server (e.g. gunicorn) to the Django application?'), ['projekt/wsgi.py', 'manage.py', 'projekt/urls.py', 'requirements.txt'], T('Serwery WSGI importują obiekt <code>application</code> z <code>wsgi.py</code> (ASGI – z <code>asgi.py</code>).', 'WSGI servers import the <code>application</code> object from <code>wsgi.py</code> (ASGI – from <code>asgi.py</code>).')),
      ],
    },
    {
      id: 'ustawienia', title: T('Projekt i settings.py', 'The project and settings.py'),
      theory: T(`<p>Plik <code>projekt/settings.py</code> to zwykły moduł Pythona ze stałymi pisanymi WIELKIMI literami:</p>
${PRE(`BASE_DIR = Path(__file__).resolve().parent.parent   # folder projektu
SECRET_KEY = 'django-insecure-…'    # tajny klucz (podpisy, sesje) – nie publikuj!
DEBUG = True                         # strony błędów ze szczegółami – tylko na komputerze ucznia
ALLOWED_HOSTS = []                   # przy DEBUG = False: ['mojsklep.pl']
INSTALLED_APPS = [...]               # zainstalowane aplikacje (wbudowane + Twoje)
MIDDLEWARE = [...]                   # warstwy pośrednie
ROOT_URLCONF = 'projekt.urls'        # główny plik adresów
TEMPLATES = [...]                    # gdzie szukać szablonów
DATABASES = {'default': {'ENGINE': 'django.db.backends.sqlite3', 'NAME': BASE_DIR / 'db.sqlite3'}}
LANGUAGE_CODE = 'en-us'              # 'pl' – polskie komunikaty, daty i przecinek w liczbach
TIME_ZONE = 'UTC'                    # 'Europe/Warsaw'
STATIC_URL = 'static/'`)}
<p>W kodzie ustawienia czytasz przez <code>from django.conf import settings</code>, np. <code>settings.DEBUG</code>. Możesz dodać własne stałe (np. <code>NAZWA_SKLEPU = 'Kapi'</code>).</p>
<p>Po zmianie <code>LANGUAGE_CODE</code> na <code>'pl'</code> szablony pokazują daty po polsku („15 stycznia 2026”) i liczby z przecinkiem (12,5).</p>`,
      `<p>The <code>projekt/settings.py</code> file is a normal Python module with constants written in CAPITALS:</p>
${PRE(`BASE_DIR = Path(__file__).resolve().parent.parent   # the project folder
SECRET_KEY = 'django-insecure-…'    # secret key (signatures, sessions) – do not publish!
DEBUG = True                         # detailed error pages – only on the student’s computer
ALLOWED_HOSTS = []                   # with DEBUG = False: ['myshop.com']
INSTALLED_APPS = [...]               # installed apps (built-in + yours)
MIDDLEWARE = [...]                   # middleware layers
ROOT_URLCONF = 'projekt.urls'        # the main address file
TEMPLATES = [...]                    # where to look for templates
DATABASES = {'default': {'ENGINE': 'django.db.backends.sqlite3', 'NAME': BASE_DIR / 'db.sqlite3'}}
LANGUAGE_CODE = 'en-us'              # 'pl' – Polish messages, dates and a decimal comma
TIME_ZONE = 'UTC'                    # 'Europe/Warsaw'
STATIC_URL = 'static/'`)}
<p>In code you read settings through <code>from django.conf import settings</code>, e.g. <code>settings.DEBUG</code>. You can add your own constants (e.g. <code>NAZWA_SKLEPU = 'Kapi'</code>).</p>
<p>After changing <code>LANGUAGE_CODE</code> to <code>'pl'</code>, templates show dates in Polish (“15 stycznia 2026”) and numbers with a comma (12,5).</p>`),
      ex: [
        EX(S2DATE, T('Ustawienia domyślne: język en-us.', 'Default settings: en-us.'), { req: ['/'] }),
        EX(S2PL, T('Ten sam widok po zmianie LANGUAGE_CODE na pl – data i liczba po polsku.', 'The same view after changing LANGUAGE_CODE to pl – a Polish date and number.'), { req: ['/'], show: ['projekt/settings.py', 'sklep/views.py'] }),
      ],
      tasks: [
        QZ(1, T('Co oznacza ustawienie <code>DEBUG = True</code>?', 'What does the <code>DEBUG = True</code> setting mean?'), [T('Tryb deweloperski: szczegółowe strony błędów', 'Development mode: detailed error pages'), T('Strona działa szybciej', 'The site works faster'), T('Wyłączona baza danych', 'The database is turned off'), T('Włączone HTTPS', 'HTTPS is turned on')], T('Przy DEBUG Django pokazuje kod i zmienne przy błędzie. Na serwerze produkcyjnym musi być <code>False</code>.', 'With DEBUG Django shows the code and variables on an error. On a production server it must be <code>False</code>.')),
        QZ(1, T('Do czego służy lista <code>INSTALLED_APPS</code>?', 'What is the <code>INSTALLED_APPS</code> list for?'), [T('Wymienia aplikacje, z których składa się projekt', 'It lists the apps the project is made of'), T('Wymienia zainstalowane programy w systemie', 'It lists the programs installed in the system'), T('Wymienia użytkowników panelu admina', 'It lists the admin panel users'), T('Wymienia adresy URL', 'It lists the URLs')], T('Django szuka modeli, szablonów i poleceń tylko w aplikacjach z tej listy.', 'Django looks for models, templates and commands only in apps from this list.')),
        QZ(1, T('Które ustawienie wskazuje główny plik adresów URL?', 'Which setting points to the main URL file?'), ['ROOT_URLCONF', 'BASE_DIR', 'STATIC_URL', 'WSGI_APPLICATION'], T('<code>ROOT_URLCONF = \'projekt.urls\'</code> – od tego pliku zaczyna się dopasowanie adresów.', '<code>ROOT_URLCONF = \'projekt.urls\'</code> – address matching starts from this file.')),
        RESP(1, S2CFG, '/', ['200 DEBUG=True, język=en-us', '200 DEBUG=False, język=en-us', '200 DEBUG=True, język=pl', '500'], T('Projekt ma ustawienia z <code>startproject</code>: DEBUG = True i LANGUAGE_CODE = \'en-us\'.', 'The project has the <code>startproject</code> settings: DEBUG = True and LANGUAGE_CODE = \'en-us\'.')),
        QZ(1, T('Jak w widoku odczytasz ustawienie <code>DEBUG</code>?', 'How do you read the <code>DEBUG</code> setting in a view?'), ['from django.conf import settings; settings.DEBUG', 'import settings; DEBUG', 'request.DEBUG', 'os.environ.DEBUG'], T('Zawsze przez <code>django.conf.settings</code> – to obiekt z aktualnymi ustawieniami projektu.', 'Always through <code>django.conf.settings</code> – an object with the current project settings.')),
        RESP(2, S2PL, '/', ['200 Dziś: 15 stycznia 2026, cena: 12,5 zł', '200 Dziś: Jan. 15, 2026, cena: 12.5 zł', '200 Dziś: 2026-01-15, cena: 12.5 zł', '200 Dziś: 15.01.2026, cena: 12,5 zł'], T('Z <code>LANGUAGE_CODE = \'pl\'</code> data ma polski format „j E Y”, a liczba – przecinek dziesiętny.', 'With <code>LANGUAGE_CODE = \'pl\'</code> the date has the Polish “j E Y” format and the number a decimal comma.'), { show: ['projekt/settings.py', 'sklep/views.py'] }),
        RESP(2, S2DATE, '/', ['200 Dziś: Jan. 15, 2026, cena: 12.5 zł', '200 Dziś: 15 stycznia 2026, cena: 12,5 zł', '200 Dziś: 2026-01-15, cena: 12.5 zł', '200 Dziś: January 15, 2026, cena: 12.50 zł'], T('Domyślnie (en-us) data ma format „N j, Y”, czyli „Jan. 15, 2026”.', 'By default (en-us) the date has the “N j, Y” format, i.e. “Jan. 15, 2026”.')),
        DJ(2, T('Zmień ustawienia projektu na język polski (<code>pl</code>) i strefę czasową <code>Europe/Warsaw</code>.', 'Change the project settings to Polish (<code>pl</code>) and the <code>Europe/Warsaw</code> time zone.'), { 'projekt/settings.py': S2SET() }, { 'projekt/settings.py': S2SET('', "'pl'", "'Europe/Warsaw'") },
          c`from django.conf import settings
assert settings.LANGUAGE_CODE == 'pl', f'LANGUAGE_CODE = {settings.LANGUAGE_CODE!r}'
assert settings.TIME_ZONE == 'Europe/Warsaw', f'TIME_ZONE = {settings.TIME_ZONE!r}'
assertContains(client.get('/'), 'stycznia')`, T('Zmień dwie linie: <code>LANGUAGE_CODE</code> i <code>TIME_ZONE</code>.', 'Change two lines: <code>LANGUAGE_CODE</code> and <code>TIME_ZONE</code>.'), { base: S2DATE }),
        FILL(2, T('Uzupełnij ustawienia serwera produkcyjnego: wyłącz tryb deweloperski i zezwól na domenę <code>sklepkapi.pl</code>.', 'Complete the production settings: turn off development mode and allow the <code>sklepkapi.pl</code> domain.'), { 'projekt/settings.py': S2SET().replace('DEBUG = True', 'DEBUG = ___').replace('ALLOWED_HOSTS = []', "ALLOWED_HOSTS = ['___']") }, ['False', 'sklepkapi.pl'], T('Na produkcji <code>DEBUG = False</code>, a <code>ALLOWED_HOSTS</code> wymienia domeny, pod którymi działa strona.', 'In production <code>DEBUG = False</code>, and <code>ALLOWED_HOSTS</code> lists the domains the site runs under.'), { base: S2, check: c`from django.conf import settings
assert settings.DEBUG is False
assert 'sklepkapi.pl' in settings.ALLOWED_HOSTS
assertContains(client.get('/', headers={'host': 'sklepkapi.pl'}), 'Sklep działa!')` }),
        BUG(2, { 'projekt/settings.py': S2SET().replace("    'django.contrib.staticfiles',\n", "    'django.contrib.staticfiles'\n") }, 16, "    'django.contrib.staticfiles',", T('Brak przecinka sklejał dwa napisy w jeden: <code>\'django.contrib.staticfiles\' \'sklep\'</code> → nieistniejący moduł.', 'A missing comma glued two strings into one: <code>\'django.contrib.staticfiles\' \'sklep\'</code> → a module that does not exist.'), { base: S2, cause: true }),
        QZ(3, T('Dlaczego <code>SECRET_KEY</code> nie może trafić do publicznego repozytorium?', 'Why must <code>SECRET_KEY</code> not get into a public repository?'), [T('Służy do podpisywania sesji i tokenów – znając go, można je podrobić', 'It signs sessions and tokens – knowing it, they can be forged'), T('Zawiera hasło do bazy danych', 'It contains the database password'), T('Jest potrzebny tylko w trybie DEBUG', 'It is needed only in DEBUG mode'), T('Django go nie używa', 'Django does not use it')], T('Klucz trzymaj poza kodem (np. w zmiennej środowiskowej) i generuj nowy dla serwera produkcyjnego.', 'Keep the key outside the code (e.g. in an environment variable) and generate a new one for the production server.')),
        DJ(3, T('Dodaj w settings.py własne ustawienie <code>NAZWA_SKLEPU = \'Kapi Market\'</code> i użyj go w widoku: strona ma pokazać „Witaj w Kapi Market!”.', 'Add your own setting <code>NAZWA_SKLEPU = \'Kapi Market\'</code> to settings.py and use it in the view: the page must show “Witaj w Kapi Market!”.'),
          { 'projekt/settings.py': S2SET(), 'sklep/views.py': VIEWS(c`def start(request):
    return HttpResponse('Witaj!')
`) },
          { 'projekt/settings.py': S2SET("\nNAZWA_SKLEPU = 'Kapi Market'\n"), 'sklep/views.py': c`from django.conf import settings
from django.http import HttpResponse


def start(request):
    return HttpResponse(f'Witaj w {settings.NAZWA_SKLEPU}!')
` },
          c`from django.conf import settings
assert getattr(settings, 'NAZWA_SKLEPU', None) == 'Kapi Market', 'Brak ustawienia NAZWA_SKLEPU'
assert client.get('/').content.decode() == 'Witaj w Kapi Market!', client.get('/').content.decode()
with tc.settings(NAZWA_SKLEPU='Inny'):
    assert client.get('/').content.decode() == 'Witaj w Inny!', 'Widok ma czytać nazwę z settings, a nie wpisaną na sztywno'`, T('<code>from django.conf import settings</code>, potem <code>settings.NAZWA_SKLEPU</code>.', '<code>from django.conf import settings</code>, then <code>settings.NAZWA_SKLEPU</code>.'), { base: S2 }),
        QZ(3, T('Gdzie domyślnie zapisuje się baza SQLite nowego projektu?', 'Where is the SQLite database of a new project saved by default?'), [T('W pliku db.sqlite3 w folderze projektu (BASE_DIR)', 'In the db.sqlite3 file in the project folder (BASE_DIR)'), T('W pamięci przeglądarki', 'In the browser’s memory'), T('W pliku settings.py', 'In settings.py'), T('Na serwerze Django w internecie', 'On a Django server on the internet')], T('<code>\'NAME\': BASE_DIR / \'db.sqlite3\'</code> – SQLite to jeden plik obok manage.py.', '<code>\'NAME\': BASE_DIR / \'db.sqlite3\'</code> – SQLite is one file next to manage.py.')),
      ],
    },
    {
      id: 'aplikacje', title: T('Aplikacje: startapp', 'Apps: startapp'),
      theory: T(`<p><b>Projekt</b> to cała strona (ustawienia, główne adresy). <b>Aplikacja</b> to moduł z jedną funkcją: sklep, blog, konta użytkowników. Projekt składa się z wielu aplikacji.</p>
${PRE(`python manage.py startapp sklep`)}
${PRE(`sklep/
    __init__.py
    admin.py        ← rejestracja modeli w panelu admina
    apps.py         ← konfiguracja aplikacji (SklepConfig)
    migrations/     ← migracje bazy danych
    models.py       ← modele (tabele)
    tests.py        ← testy
    views.py        ← widoki`)}
<p>Nową aplikację trzeba <b>zarejestrować</b> w <code>INSTALLED_APPS</code>, a jej adresy dołączyć do projektu:</p>
${PRE(`# projekt/settings.py
INSTALLED_APPS = [
    ...,
    'sklep',
]

# sklep/urls.py  (ten plik tworzysz sam)
from django.urls import path
from . import views

urlpatterns = [
    path('', views.start),
]

# projekt/urls.py
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('', include('sklep.urls')),
]`)}
<p>Szablony aplikacji trzymaj w <code>sklep/templates/sklep/</code> – Django znajdzie je tylko, gdy aplikacja jest w <code>INSTALLED_APPS</code>.</p>`,
      `<p>A <b>project</b> is the whole site (settings, main addresses). An <b>app</b> is a module with one job: a shop, a blog, user accounts. A project is made of many apps.</p>
${PRE(`python manage.py startapp sklep`)}
${PRE(`sklep/
    __init__.py
    admin.py        ← registering models in the admin panel
    apps.py         ← app configuration (SklepConfig)
    migrations/     ← database migrations
    models.py       ← models (tables)
    tests.py        ← tests
    views.py        ← views`)}
<p>A new app must be <b>registered</b> in <code>INSTALLED_APPS</code>, and its addresses attached to the project:</p>
${PRE(`# projekt/settings.py
INSTALLED_APPS = [
    ...,
    'sklep',
]

# sklep/urls.py  (you create this file yourself)
from django.urls import path
from . import views

urlpatterns = [
    path('', views.start),
]

# projekt/urls.py
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('', include('sklep.urls')),
]`)}
<p>Keep app templates in <code>sklep/templates/sklep/</code> – Django finds them only when the app is in <code>INSTALLED_APPS</code>.</p>`),
      ex: [
        EX({}, T('startproject, potem startapp: zobacz, jakie pliki powstały.', 'startproject, then startapp: see which files were created.'), { cmd: ['django-admin startproject projekt .', 'python manage.py startapp sklep'], req: [] }),
        EX(S2TWO, T('Dwie aplikacje w jednym projekcie: /blog/ i /.', 'Two apps in one project: /blog/ and /.'), { req: ['/', '/blog/'] }),
      ],
      tasks: [
        QZ(1, T('Którym poleceniem utworzysz aplikację <code>sklep</code>?', 'Which command creates the <code>sklep</code> app?'), ['python manage.py startapp sklep', 'django-admin startproject sklep', 'pip install sklep', 'python manage.py createapp sklep'], T('Aplikacje tworzy <code>startapp</code>, wywołane przez manage.py w istniejącym projekcie.', 'Apps are created by <code>startapp</code>, run through manage.py in an existing project.')),
        QZ(1, T('Czym różni się projekt od aplikacji w Django?', 'How is a project different from an app in Django?'), [T('Projekt to cała strona, aplikacja – jej moduł (np. sklep, blog)', 'A project is the whole site, an app – one of its modules (e.g. shop, blog)'), T('To to samo', 'They are the same'), T('Aplikacja zawiera wiele projektów', 'An app contains many projects'), T('Projekt to baza danych, a aplikacja to strona', 'A project is the database, an app is the site')], T('Jeden projekt, wiele aplikacji; aplikację można przenieść do innego projektu.', 'One project, many apps; an app can be moved to another project.')),
        QZ(1, T('Gdzie rejestrujesz nową aplikację, żeby Django ją widziało?', 'Where do you register a new app so Django sees it?'), [T('W INSTALLED_APPS w settings.py', 'In INSTALLED_APPS in settings.py'), T('W urls.py aplikacji', 'In the app’s urls.py'), T('W admin.py', 'In admin.py'), T('W requirements.txt', 'In requirements.txt')], T('Bez wpisu w <code>INSTALLED_APPS</code> Django nie znajdzie modeli ani szablonów aplikacji.', 'Without an entry in <code>INSTALLED_APPS</code> Django will not find the app’s models or templates.')),
        QZ(1, T('Którego pliku <b>nie</b> tworzy <code>startapp</code>? (trzeba go dodać samemu)', 'Which file does <code>startapp</code> <b>not</b> create? (you add it yourself)'), ['urls.py', 'views.py', 'models.py', 'admin.py'], T('Plik <code>urls.py</code> aplikacji tworzysz ręcznie i dołączasz przez <code>include</code>.', 'You create the app’s <code>urls.py</code> by hand and attach it with <code>include</code>.')),
        RESP(1, S2TWO, '/blog/', ['200 Blog', '200 Sklep', '404', '200 Blog Sklep'], T('Prefiks <code>blog/</code> z projekt/urls.py prowadzi do blog/urls.py, gdzie <code>\'\'</code> pasuje do reszty adresu.', 'The <code>blog/</code> prefix in projekt/urls.py leads to blog/urls.py, where <code>\'\'</code> matches the rest of the address.')),
        DJ(2, T('Aplikacja <code>sklep</code> ma gotowe widoki i urls.py, ale strona główna zwraca 404. Dołącz adresy sklepu w <code>projekt/urls.py</code>.', 'The <code>sklep</code> app has views and urls.py ready, but the home page returns 404. Attach the shop addresses in <code>projekt/urls.py</code>.'),
          { 'projekt/urls.py': c`from django.contrib import admin
from django.urls import path

urlpatterns = [
    path('admin/', admin.site.urls),
]
` },
          { 'projekt/urls.py': c`from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('', include('sklep.urls')),
]
` },
          c`r = client.get('/')
assert r.status_code == 200, f'Strona główna zwraca {r.status_code}'
assertContains(r, 'Sklep działa!')`, T('Zaimportuj <code>include</code> i dodaj <code>path(\'\', include(\'sklep.urls\'))</code>.', 'Import <code>include</code> and add <code>path(\'\', include(\'sklep.urls\'))</code>.'), { base: S2 }),
        FILL(2, T('Dołącz adresy aplikacji <code>blog</code> pod prefiksem <code>blog/</code>.', 'Attach the <code>blog</code> app addresses under the <code>blog/</code> prefix.'), { 'projekt/urls.py': c`from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('blog/', ___('blog.urls')),
    path('', include('sklep.urls')),
]
` }, ['include'], T('<code>include(\'aplikacja.urls\')</code> dołącza listę adresów z innego pliku.', '<code>include(\'app.urls\')</code> attaches a list of addresses from another file.'), { base: S2TWO, check: c`assertContains(client.get('/blog/'), 'Blog')` }),
        BUG(2, { 'projekt/urls.py': c`from django.contrib import admin
from django.urls import path

urlpatterns = [
    path('admin/', admin.site.urls),
    path('', include('sklep.urls')),
]
` }, 1, 'from django.urls import path, include', T('<code>include</code> trzeba zaimportować razem z <code>path</code>.', '<code>include</code> must be imported together with <code>path</code>.'), { base: S2, cause: true }),
        QZ(2, T('Gdzie powinny leżeć szablony aplikacji <code>sklep</code>?', 'Where should the <code>sklep</code> app templates be?'), ['sklep/templates/sklep/', 'templates.py', 'sklep/views/templates/', 'projekt/settings/templates/'], T('Podfolder z nazwą aplikacji chroni przed konfliktem nazw szablonów różnych aplikacji (np. dwa pliki start.html).', 'A subfolder named after the app prevents clashes between templates of different apps (e.g. two start.html files).')),
        QZ(2, T('Do czego służy folder <code>migrations/</code> w aplikacji?', 'What is the <code>migrations/</code> folder in an app for?'), [T('Przechowuje pliki zmian struktury bazy danych', 'It stores files with changes to the database structure'), T('Przechowuje kopie zapasowe bazy', 'It stores database backups'), T('Zawiera szablony e-maili', 'It contains e-mail templates'), T('Zawiera pliki statyczne', 'It contains static files')], T('Migracje opisują, jak zmienić tabele w bazie po zmianach w models.py (dział 7).', 'Migrations describe how to change the database tables after changes in models.py (chapter 7).')),
        DJ(3, T('Utwórz w projekcie aplikację <code>blog</code> (pliki <code>blog/__init__.py</code>, <code>blog/views.py</code>, <code>blog/urls.py</code> – użyj „＋ Plik”), zarejestruj ją i podłącz pod <code>/blog/</code>. Strona <code>/blog/</code> ma pokazać „Wpisy bloga”.', 'Create a <code>blog</code> app in the project (files <code>blog/__init__.py</code>, <code>blog/views.py</code>, <code>blog/urls.py</code> – use “＋ File”), register it and attach it at <code>/blog/</code>. The <code>/blog/</code> page must show “Wpisy bloga”.'),
          { 'projekt/settings.py': S2SET(), 'projekt/urls.py': S2['projekt/urls.py'] },
          { 'projekt/settings.py': S2SET().replace("    'sklep',\n", "    'sklep',\n    'blog',\n"), 'projekt/urls.py': c`from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('blog/', include('blog.urls')),
    path('', include('sklep.urls')),
]
`, 'blog/__init__.py': '', 'blog/views.py': VIEWS(c`def lista(request):
    return HttpResponse('Wpisy bloga')
`), 'blog/urls.py': URLS("path('', views.lista)") },
          c`from django.conf import settings
assert 'blog' in settings.INSTALLED_APPS, 'Dodaj blog do INSTALLED_APPS'
r = client.get('/blog/')
assert r.status_code == 200, f'/blog/ zwraca {r.status_code}'
assertContains(r, 'Wpisy bloga')
assertContains(client.get('/'), 'Sklep działa!')`, T('Trzy nowe pliki aplikacji, wpis w INSTALLED_APPS i <code>path(\'blog/\', include(\'blog.urls\'))</code>.', 'Three new app files, an INSTALLED_APPS entry and <code>path(\'blog/\', include(\'blog.urls\'))</code>.'), { base: S2 }),
        BUG(3, { 'projekt/settings.py': S2SET().replace("    'sklep',\n", '') }, 16, "    'django.contrib.staticfiles', 'sklep',", T('Aplikacji <code>sklep</code> nie ma w INSTALLED_APPS, więc Django nie szuka szablonów w <code>sklep/templates/</code> – <code>render</code> zgłasza TemplateDoesNotExist.', 'The <code>sklep</code> app is not in INSTALLED_APPS, so Django does not look for templates in <code>sklep/templates/</code> – <code>render</code> raises TemplateDoesNotExist.'), { base: S2TPL, cause: true }),
        QZ(3, T('Do czego służy polecenie <code>python manage.py check</code>?', 'What is the <code>python manage.py check</code> command for?'), [T('Sprawdza projekt pod kątem błędów konfiguracji', 'It checks the project for configuration errors'), T('Sprawdza, czy są nowe wersje Django', 'It checks for new Django versions'), T('Uruchamia testy jednostkowe', 'It runs unit tests'), T('Sprawdza pisownię w szablonach', 'It checks spelling in templates')], T('<code>check</code> uruchamia „system checks” (modele, adresy, admin). Z <code>--deploy</code> sprawdza też bezpieczeństwo wdrożenia.', '<code>check</code> runs the “system checks” (models, URLs, admin). With <code>--deploy</code> it also checks deployment security.')),
        QZ(3, T('W <code>sklep/apps.py</code> jest klasa <code>SklepConfig</code> z <code>name = \'sklep\'</code>. Co oznacza <code>name</code>?', 'In <code>sklep/apps.py</code> there is a <code>SklepConfig</code> class with <code>name = \'sklep\'</code>. What does <code>name</code> mean?'), [T('Ścieżkę modułu Pythona aplikacji (jak w INSTALLED_APPS)', 'The Python module path of the app (as in INSTALLED_APPS)'), T('Tytuł strony w przeglądarce', 'The page title in the browser'), T('Nazwę tabeli w bazie', 'The database table name'), T('Nazwę użytkownika admina', 'The admin user name')], T('<code>name</code> to pełna ścieżka importu aplikacji; z niej Django tworzy etykietę (label) używaną np. w nazwach tabel <code>sklep_produkt</code>.', '<code>name</code> is the full import path of the app; Django makes the label from it, used e.g. in table names like <code>sklep_produkt</code>.')),
      ],
    },
  ],
});
