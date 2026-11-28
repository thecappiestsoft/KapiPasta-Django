// Dział 15: Testy i błędy – TestCase i Client, traceback i strona błędu, debugowanie i DevTools, projekt końcowy
const T15_MODEL = c`from django.db import models


class Zadanie(models.Model):
    tytul = models.CharField(max_length=100)
    zrobione = models.BooleanField(default=False)

    def __str__(self):
        return self.tytul
`;
const T15_VIEWS = c`from django.http import HttpResponse
from .models import Zadanie


def lista(request):
    zadania = Zadanie.objects.filter(zrobione=False)
    return HttpResponse(', '.join(z.tytul for z in zadania) or 'Wszystko zrobione')


def zrob(request, pk):
    Zadanie.objects.filter(pk=pk).update(zrobione=True)
    return HttpResponse('OK')
`;
const T15_TESTS = c`from django.test import TestCase
from .models import Zadanie


class ListaTest(TestCase):
    def setUp(self):
        Zadanie.objects.create(tytul='Kupić kawę')
        Zadanie.objects.create(tytul='Nakarmić kapibarę', zrobione=True)

    def test_pokazuje_niezrobione(self):
        r = self.client.get('/')
        self.assertEqual(r.status_code, 200)
        self.assertContains(r, 'Kupić kawę')
        self.assertNotContains(r, 'Nakarmić')

    def test_pusta_lista(self):
        Zadanie.objects.all().delete()
        self.assertContains(self.client.get('/'), 'Wszystko zrobione')
`;
const T15 = APP('zadania', T15_VIEWS, URLS("path('', views.lista)", "path('<int:pk>/zrob/', views.zrob)"), { 'zadania/models.py': T15_MODEL, 'zadania/tests.py': T15_TESTS });
// uruchamia testy projektu i zwraca wynik (bez czasów – są niedeterministyczne)
const RUN = c`import io, contextlib
from django.test.runner import DiscoverRunner
_runner = DiscoverRunner(verbosity=0)
with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
    _runner.run_tests([])
wynik = _runner.result
`;

const E15_VIEWS = c`from django.http import HttpResponse
from django.shortcuts import render
from .models import Zadanie


def lista(request):
    zadania = Zadanie.objects.filter(zrobione=False)
    return render(request, 'zadania/lista.html', {'zadania': zadania})


def pierwsze(request):
    z = Zadanie.objects.filter(zrobione=False).first()
    return HttpResponse(z.tytul.upper())


def szczegoly(request, pk):
    z = Zadanie.objects.get(pk=pk)
    return HttpResponse(z.tytul)
`;
const E15 = APP('zadania', E15_VIEWS, URLS("path('', views.lista)", "path('pierwsze/', views.pierwsze)", "path('<int:pk>/', views.szczegoly)"), {
  'zadania/models.py': T15_MODEL,
  'zadania/templates/zadania/lista.html': '<ul>{% for z in zadania %}<li>{{ z.tytul }}</li>{% endfor %}</ul>\n',
});
const T15_DB = c`from zadania.models import Zadanie
Zadanie.objects.create(tytul='Kupić kawę')
Zadanie.objects.create(tytul='Nakarmić kapibarę', zrobione=True)
Zadanie.objects.create(tytul='Napisać testy')
`;

const P15_MODEL = c`from django.conf import settings
from django.db import models


class Lista(models.Model):
    nazwa = models.CharField(max_length=60)
    wlasciciel = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='listy')

    def __str__(self):
        return self.nazwa


class Zadanie(models.Model):
    lista = models.ForeignKey(Lista, on_delete=models.CASCADE, related_name='zadania')
    tytul = models.CharField(max_length=100)
    zrobione = models.BooleanField(default=False)

    def __str__(self):
        return self.tytul
`;
const P15_DB = c`from django.contrib.auth.models import User
from zadania.models import Lista, Zadanie
ola = User.objects.create_user('ola', password='kapibara123')
jan = User.objects.create_user('jan', password='kapibara123')
dom = Lista.objects.create(nazwa='Dom', wlasciciel=ola)
Zadanie.objects.create(lista=dom, tytul='Odkurzyć')
Zadanie.objects.create(lista=dom, tytul='Pranie', zrobione=True)
Lista.objects.create(nazwa='Praca', wlasciciel=jan)
`;
const P15 = APP('zadania', VIEWS(''), URLS(), { 'zadania/models.py': P15_MODEL, 'projekt/urls.py': c`from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('konto/', include('django.contrib.auth.urls')),
    path('', include('zadania.urls')),
]
`, 'templates/registration/login.html': '<form method="post">{% csrf_token %}{{ form.as_p }}<button>Zaloguj</button></form>\n' }, { settings: "LOGIN_URL = 'login'\nLOGIN_REDIRECT_URL = '/'\n" });

CH({
  id: '15', icon: { informatyk: '🧪', lekarz: '🔬', sprzedawca: '✅' },
  name: { neutral: T('Testy i błędy', 'Tests and errors'), informatyk: T('Testy i diagnostyka', 'Tests and diagnostics'), lekarz: T('Badania kontrolne', 'Check-ups'), sprzedawca: T('Kontrola jakości', 'Quality control') },
  topic: T('TestCase, setUp, self.client, asercje (assertEqual, assertContains, assertRedirects, assertTemplateUsed, assertNumQueries), manage.py test, czytanie tracebacku i żółtej strony błędu, typowe wyjątki Django, print, logging, breakpoint/pdb, DevTools (Sieć, Konsola), liczba zapytań SQL (N+1), projekt końcowy', 'TestCase, setUp, self.client, assertions (assertEqual, assertContains, assertRedirects, assertTemplateUsed, assertNumQueries), manage.py test, reading a traceback and the yellow error page, common Django exceptions, print, logging, breakpoint/pdb, DevTools (Network, Console), SQL query count (N+1), a final project'),
  outcomes: T('Testuje aplikację Django, znajduje i usuwa błędy na podstawie komunikatów, debugera i narzędzi przeglądarki oraz łączy poznane elementy w kompletną aplikację.', 'Tests a Django app, finds and fixes bugs using error messages, the debugger and browser tools, and combines what was learned into a complete application.'),
  lessons: [
    {
      id: 'testcase', title: T('TestCase i Client', 'TestCase and Client'),
      theory: T(`<p>Test automatyczny to kod, który sprawdza Twój kod. Django uruchamia testy na <b>osobnej, pustej bazie</b>, a każdy test zaczyna od czystego stanu.</p>
${PRE(`# zadania/tests.py
from django.test import TestCase

class ListaTest(TestCase):
    def setUp(self):                         # przed KAŻDYM testem
        Zadanie.objects.create(tytul='Kupić kawę')

    def test_pokazuje_niezrobione(self):     # nazwa musi zaczynać się od test
        r = self.client.get('/')             # przeglądarka testowa
        self.assertEqual(r.status_code, 200)
        self.assertContains(r, 'Kupić kawę')

python manage.py test                        # wszystkie testy
python manage.py test zadania.tests.ListaTest.test_pusta_lista   # jeden test`)}
<p>Przydatne asercje: <code>assertEqual</code>, <code>assertTrue</code>, <code>assertContains</code> / <code>assertNotContains</code>, <code>assertRedirects</code>, <code>assertTemplateUsed</code>, <code>assertFormError</code>, <code>assertNumQueries</code>. Zalogujesz się w teście przez <code>self.client.login(...)</code> albo <code>self.client.force_login(user)</code>.</p>
<p>Wynik: kropka = test zaliczony, <code>F</code> = asercja nie przeszła (failure), <code>E</code> = wyjątek w teście (error).</p>`,
      `<p>An automated test is code that checks your code. Django runs tests on a <b>separate, empty database</b>, and every test starts from a clean state.</p>
${PRE(`# zadania/tests.py
from django.test import TestCase

class ListaTest(TestCase):
    def setUp(self):                         # before EVERY test
        Zadanie.objects.create(tytul='Kupić kawę')

    def test_pokazuje_niezrobione(self):     # the name must start with test
        r = self.client.get('/')             # a test browser
        self.assertEqual(r.status_code, 200)
        self.assertContains(r, 'Kupić kawę')

python manage.py test                        # all tests
python manage.py test zadania.tests.ListaTest.test_pusta_lista   # one test`)}
<p>Useful assertions: <code>assertEqual</code>, <code>assertTrue</code>, <code>assertContains</code> / <code>assertNotContains</code>, <code>assertRedirects</code>, <code>assertTemplateUsed</code>, <code>assertFormError</code>, <code>assertNumQueries</code>. Log in inside a test with <code>self.client.login(...)</code> or <code>self.client.force_login(user)</code>.</p>
<p>The result: a dot = a passed test, <code>F</code> = an assertion failed (failure), <code>E</code> = an exception in the test (error).</p>`),
      ex: [EX(T15, T('Uruchom testy w terminalu i zobacz wynik.', 'Run the tests in the terminal and see the result.'), { cmd: ['python manage.py test'], req: [] })],
      tasks: [
        SHELL(1, T15, RUN + c`print(wynik.testsRun, len(wynik.failures), len(wynik.errors))`, ['2 0 0', '1 0 0', '2 1 0', '0 0 0'], T('Dwie metody zaczynające się od <code>test</code> – oba testy przechodzą.', 'Two methods starting with <code>test</code> – both tests pass.'), { show: ['zadania/tests.py', 'zadania/views.py'] }),
        QZ(1, T('Od czego musi zaczynać się nazwa metody testowej?', 'What must a test method name start with?'), ['test', 'check', 'assert', T('Dowolnie', 'Anything')], T('Runner szuka metod <code>test*</code> w plikach <code>test*.py</code>.', 'The runner looks for <code>test*</code> methods in <code>test*.py</code> files.')),
        QZ(1, T('Na jakiej bazie działają testy Django?', 'Which database do Django tests use?'), [T('Na osobnej bazie testowej tworzonej i usuwanej przy każdym uruchomieniu', 'A separate test database created and destroyed on every run'), T('Na bazie produkcyjnej', 'The production database'), T('Na db.sqlite3 z danymi programisty', 'db.sqlite3 with the developer’s data'), T('Bez bazy', 'No database')], T('Dlatego dane testowe przygotowujesz w <code>setUp</code>.', 'That is why you prepare test data in <code>setUp</code>.')),
        QZ(1, T('Kiedy wykonuje się metoda <code>setUp</code>?', 'When does the <code>setUp</code> method run?'), [T('Przed każdym testem w klasie', 'Before every test in the class'), T('Raz przed wszystkimi testami', 'Once before all tests'), T('Po każdym teście', 'After every test'), T('Tylko gdy test się nie powiedzie', 'Only when a test fails')], T('Każdy test dostaje świeże dane. Raz dla klasy działa <code>setUpTestData</code>.', 'Every test gets fresh data. Once per class is <code>setUpTestData</code>.')),
        SHELL(2, Object.assign({}, T15, { 'zadania/views.py': T15_VIEWS.replace("filter(zrobione=False)", "all()") }), RUN + c`print(wynik.testsRun, len(wynik.failures), len(wynik.errors))`, ['2 1 0', '2 0 0', '2 0 1', '2 2 0'], T('Widok pokazuje też zrobione zadania – <code>assertNotContains</code> w pierwszym teście nie przechodzi (failure).', 'The view also shows done tasks – <code>assertNotContains</code> in the first test fails (a failure).'), { show: ['zadania/views.py', 'zadania/tests.py'] }),
        SHELL(2, Object.assign({}, T15, { 'zadania/tests.py': T15_TESTS.replace("        Zadanie.objects.all().delete()\n", "        Zadania.objects.all().delete()\n") }), RUN + c`print(wynik.testsRun, len(wynik.failures), len(wynik.errors))`, ['2 0 1', '2 1 0', '1 0 0', '2 0 0'], T('Literówka w teście (NameError) to <b>error</b>, a nie failure – test się wysypał, zanim cokolwiek sprawdził.', 'A typo in the test (NameError) is an <b>error</b>, not a failure – the test crashed before checking anything.'), { show: ['zadania/tests.py'] }),
        FILL(2, T('Uzupełnij test: po wejściu na <code>/1/zrob/</code> zadanie 1 ma być zrobione.', 'Complete the test: after visiting <code>/1/zrob/</code> task 1 must be done.'), { 'zadania/tests.py': c`from django.test import TestCase
from .models import Zadanie


class ZrobTest(TestCase):
    def test_zrob(self):
        z = Zadanie.objects.create(tytul='Kupić kawę')
        self.___.get(f'/{z.pk}/zrob/')
        z.refresh_from_db()
        self.___(z.zrobione)
` }, ['client', 'assertTrue'], T('<code>self.client.get(...)</code>, odświeżenie obiektu i <code>assertTrue</code>.', '<code>self.client.get(...)</code>, refresh the object and <code>assertTrue</code>.'), { base: T15, check: RUN + c`assert wynik.testsRun == 1 and wynik.wasSuccessful(), f'testy: {wynik.testsRun}, błędy: {wynik.failures + wynik.errors}'` }),
        BUG(2, { 'zadania/tests.py': T15_TESTS.replace('    def test_pusta_lista(self):', '    def pusta_lista(self):') }, 15, '    def test_pusta_lista(self):', T('Metoda bez przedrostka <code>test</code> nie jest uruchamiana – runner znajduje tylko jeden test.', 'A method without the <code>test</code> prefix is not run – the runner finds only one test.'), { base: T15, noerr: true, check: RUN + c`assert wynik.testsRun == 2, f'uruchomiono {wynik.testsRun} test(y), a są dwa'` }),
        DJ(3, T('Napisz w <code>zadania/tests.py</code> klasę <code>ZrobTest</code> z dwoma testami: <code>test_zrob_oznacza</code> (po GET <code>/&lt;pk&gt;/zrob/</code> zadanie jest zrobione i znika z listy) oraz <code>test_zrob_inne_bez_zmian</code> (inne zadanie zostaje niezrobione).', 'Write a <code>ZrobTest</code> class in <code>zadania/tests.py</code> with two tests: <code>test_zrob_oznacza</code> (after GET <code>/&lt;pk&gt;/zrob/</code> the task is done and disappears from the list) and <code>test_zrob_inne_bez_zmian</code> (another task stays not done).'),
          { 'zadania/tests.py': T15_TESTS },
          { 'zadania/tests.py': T15_TESTS + c`

class ZrobTest(TestCase):
    def setUp(self):
        self.a = Zadanie.objects.create(tytul='Kawa')
        self.b = Zadanie.objects.create(tytul='Herbata')

    def test_zrob_oznacza(self):
        self.client.get(f'/{self.a.pk}/zrob/')
        self.a.refresh_from_db()
        self.assertTrue(self.a.zrobione)
        self.assertNotContains(self.client.get('/'), 'Kawa')

    def test_zrob_inne_bez_zmian(self):
        self.client.get(f'/{self.a.pk}/zrob/')
        self.b.refresh_from_db()
        self.assertFalse(self.b.zrobione)
` },
          RUN + c`assert wynik.wasSuccessful(), 'twoje testy nie przechodzą: ' + str([str(t) for t, _ in wynik.failures + wynik.errors])
assert wynik.testsRun == 4, f'oczekiwano 4 testów (2 stare + 2 nowe), jest {wynik.testsRun}'
src = read('zadania/tests.py')
assert 'class ZrobTest' in src and 'def test_zrob_oznacza' in src and 'def test_zrob_inne_bez_zmian' in src
# test musi łapać błąd: zepsuty widok (zaznacza wszystkie zadania) ma oblać nowe testy
src = read('zadania/views.py').replace('Zadanie.objects.filter(pk=pk).update(zrobione=True)', 'Zadanie.objects.update(zrobione=True)')
open(ROOT + '/zadania/views.py', 'w', encoding='utf-8').write(src)
import sys, importlib
for m in ['zadania.views', 'zadania.urls', 'projekt.urls']:
    importlib.reload(sys.modules[m]) if m in sys.modules else importlib.import_module(m)
from django.urls import clear_url_caches
clear_url_caches()
` + RUN + c`assert not wynik.wasSuccessful(), 'twoje testy nie wykryły zepsutego widoku, który zaznacza wszystkie zadania'`, T('W <code>setUp</code> utwórz dwa zadania; w testach <code>self.client.get(...)</code>, <code>refresh_from_db()</code>, <code>assertTrue</code> / <code>assertFalse</code> i <code>assertNotContains</code>.', 'In <code>setUp</code> create two tasks; in the tests <code>self.client.get(...)</code>, <code>refresh_from_db()</code>, <code>assertTrue</code> / <code>assertFalse</code> and <code>assertNotContains</code>.'), { base: T15 }),
        QZ(3, T('Widok <code>zrob</code> zmienia dane przez GET. Jaki test najlepiej to wyłapie, zanim poprawisz widok na POST?', 'The <code>zrob</code> view changes data via GET. Which test best catches this before you change the view to POST?'), [T('Test, że GET zwraca 405 i nie zmienia zadania', 'A test that GET returns 405 and does not change the task'), T('Test, że strona ładuje się poniżej sekundy', 'A test that the page loads in under a second'), T('Test, że tytuł ma mniej niż 100 znaków', 'A test that the title is under 100 characters'), T('Takiego testu nie da się napisać', 'Such a test cannot be written')], T('Najpierw test, który nie przechodzi, potem poprawka – tak działa TDD.', 'First a failing test, then the fix – that is how TDD works.')),
      ],
    },
    {
      id: 'traceback', title: T('Traceback i strona błędu', 'Tracebacks and the error page'),
      theory: T(`<p>Gdy widok zgłosi wyjątek, przy <code>DEBUG = True</code> Django pokazuje <b>żółtą stronę błędu</b>, a w terminalu runservera – <b>traceback</b>. Czytaj go od dołu:</p>
${PRE(`Traceback (most recent call last):
  File ".../django/core/handlers/base.py", line 197, in _get_response
  File "/projekt/zadania/views.py", line 13, in pierwsze      ← ostatnia linia z TWOJEGO kodu
    return HttpResponse(z.tytul.upper())
AttributeError: 'NoneType' object has no attribute 'tytul'    ← typ i opis błędu`)}
<table class="ctx"><tr><th>wyjątek</th><th>zwykle oznacza</th></tr>
<tr><td>NameError</td><td>literówka w nazwie, brak importu</td></tr>
<tr><td>AttributeError: 'NoneType'…</td><td>zmienna jest None (np. <code>.first()</code> bez wyniku)</td></tr>
<tr><td>DoesNotExist</td><td><code>get()</code> nic nie znalazł – użyj <code>get_object_or_404</code></td></tr>
<tr><td>TemplateDoesNotExist</td><td>zła ścieżka szablonu lub brak katalogu w DIRS/APP_DIRS</td></tr>
<tr><td>NoReverseMatch</td><td>zła nazwa adresu lub brak argumentu w <code>{% url %}</code></td></tr>
<tr><td>OperationalError: no such table</td><td>brak migracji</td></tr>
<tr><td>IntegrityError</td><td>naruszenie NOT NULL / UNIQUE / klucza obcego</td></tr></table>
<p>Żółta strona pokazuje też zmienne lokalne każdej ramki, dane żądania i ustawienia – dlatego na produkcji DEBUG musi być wyłączony.</p>`,
      `<p>When a view raises an exception, with <code>DEBUG = True</code> Django shows a <b>yellow error page</b>, and the runserver terminal shows a <b>traceback</b>. Read it from the bottom:</p>
${PRE(`Traceback (most recent call last):
  File ".../django/core/handlers/base.py", line 197, in _get_response
  File "/projekt/zadania/views.py", line 13, in pierwsze      ← the last line from YOUR code
    return HttpResponse(z.tytul.upper())
AttributeError: 'NoneType' object has no attribute 'tytul'    ← the error type and description`)}
<table class="ctx"><tr><th>exception</th><th>usually means</th></tr>
<tr><td>NameError</td><td>a typo in a name, a missing import</td></tr>
<tr><td>AttributeError: 'NoneType'…</td><td>the variable is None (e.g. <code>.first()</code> with no result)</td></tr>
<tr><td>DoesNotExist</td><td><code>get()</code> found nothing – use <code>get_object_or_404</code></td></tr>
<tr><td>TemplateDoesNotExist</td><td>a wrong template path or a missing folder in DIRS/APP_DIRS</td></tr>
<tr><td>NoReverseMatch</td><td>a wrong address name or a missing argument in <code>{% url %}</code></td></tr>
<tr><td>OperationalError: no such table</td><td>missing migrations</td></tr>
<tr><td>IntegrityError</td><td>a NOT NULL / UNIQUE / foreign key violation</td></tr></table>
<p>The yellow page also shows each frame’s local variables, the request data and settings – which is why DEBUG must be off in production.</p>`),
      ex: [EX(E15, T('Otwórz w przeglądarce /99/ – przeczytaj żółtą stronę i traceback w logu serwera.', 'Open /99/ in the browser – read the yellow page and the traceback in the server log.'), { req: ['/', '/1/'], db: T15_DB })],
      tasks: [
        RESP(1, E15, '/99/', ['500', '404', '200', '302'], T('<code>Zadanie.objects.get(pk=99)</code> zgłasza DoesNotExist – nieobsłużony wyjątek to 500.', '<code>Zadanie.objects.get(pk=99)</code> raises DoesNotExist – an unhandled exception is 500.'), { db: T15_DB }),
        QZ(1, T('Od której strony najlepiej czytać traceback?', 'Which end of a traceback should you read first?'), [T('Od dołu – typ błędu, a nad nim ostatnia linia z mojego kodu', 'From the bottom – the error type, and above it the last line from my code'), T('Od góry – pierwsza linia mówi wszystko', 'From the top – the first line says it all'), T('Ze środka', 'From the middle'), T('Nie trzeba czytać – wystarczy status 500', 'No need – the 500 status is enough')], T('Ramki z kodu Django zwykle pomijasz – błąd jest w Twoim pliku.', 'You usually skip frames from Django code – the bug is in your file.')),
        QZ(1, T('Błąd <code>AttributeError: \'NoneType\' object has no attribute \'tytul\'</code>. Co jest najczęstszą przyczyną?', 'The error <code>AttributeError: \'NoneType\' object has no attribute \'tytul\'</code>. What is the most common cause?'), [T('Zmienna, z której czytasz .tytul, ma wartość None (np. first() nic nie znalazło)', 'The variable you read .tytul from is None (e.g. first() found nothing)'), T('Model nie ma pola tytul', 'The model has no tytul field'), T('Brak migracji', 'Missing migrations'), T('Zły szablon', 'A wrong template')], T('Gdyby modelowi brakowało pola, typ obiektu w komunikacie byłby Zadanie, a nie NoneType.', 'If the model lacked the field, the object type in the message would be Zadanie, not NoneType.')),
        QZ(1, T('Komunikat <code>OperationalError: no such table: zadania_zadanie</code> – co zrobić?', 'The message <code>OperationalError: no such table: zadania_zadanie</code> – what should you do?'), ['python manage.py makemigrations && python manage.py migrate', 'python manage.py collectstatic', T('Zmienić DEBUG na False', 'Set DEBUG to False'), T('Usunąć models.py', 'Delete models.py')], T('Tabela nie istnieje w bazie – trzeba ją utworzyć migracją.', 'The table does not exist in the database – create it with a migration.')),
        BUG(2, { 'zadania/views.py': E15_VIEWS }, 12, '    return HttpResponse(z.tytul.upper() if z else \'Brak zadań\')', T('Gdy nie ma niezrobionych zadań, <code>first()</code> zwraca None. Obsłuż ten przypadek.', 'When there are no unfinished tasks, <code>first()</code> returns None. Handle that case.'), { base: E15, db: c`from zadania.models import Zadanie
Zadanie.objects.create(tytul='Stare', zrobione=True)
`, path: '/pierwsze/' }),
        BUG(2, { 'zadania/views.py': E15_VIEWS.replace("'zadania/lista.html'", "'lista.html'") }, 7, "    return render(request, 'zadania/lista.html', {'zadania': zadania})", T('Szablon leży w <code>zadania/templates/zadania/</code>, więc nazwa to <code>zadania/lista.html</code> – TemplateDoesNotExist pokazuje listę sprawdzonych ścieżek.', 'The template is in <code>zadania/templates/zadania/</code>, so the name is <code>zadania/lista.html</code> – TemplateDoesNotExist lists the paths it tried.'), { base: E15, db: T15_DB }),
        BUG(2, { 'zadania/views.py': E15_VIEWS.replace('from django.shortcuts import render\n', '') }, 6, "    return render(request, 'zadania/lista.html', {'zadania': zadania})", T('NameError: name \'render\' is not defined – brakuje importu. Kliknij linię, w której błąd wystąpił (dopisz import albo użyj pełnej ścieżki).', 'NameError: name \'render\' is not defined – the import is missing. Click the line where the error happened (add the import or use the full path).'), { base: E15, db: T15_DB, fix: "    from django.shortcuts import render; return render(request, 'zadania/lista.html', {'zadania': zadania})" }),
        SHELL(2, E15, c`from django.test import Client
c = Client(raise_request_exception=False)
r = c.get('/99/')
print(r.status_code, type(r.wsgi_request._kd_exception).__name__ if hasattr(r.wsgi_request, '_kd_exception') else 'DoesNotExist')`, ['500 DoesNotExist', '404 Http404', '500 KeyError', '200 None'], T('Django łapie wyjątek widoku i zamienia go na odpowiedź 500.', 'Django catches the view’s exception and turns it into a 500 response.'), { db: T15_DB, show: ['zadania/views.py'] }),
        DJ(3, T('Popraw wszystkie trzy widoki tak, by nie dawały błędu 500: <code>szczegoly</code> – 404 dla brakującego zadania, <code>pierwsze</code> – tekst „Brak zadań”, gdy nie ma niezrobionych, a <code>lista</code> działa przy pustej bazie.', 'Fix all three views so they do not give a 500 error: <code>szczegoly</code> – 404 for a missing task, <code>pierwsze</code> – the text “Brak zadań” when there are no unfinished ones, and <code>lista</code> works with an empty database.'),
          { 'zadania/views.py': E15_VIEWS },
          { 'zadania/views.py': E15_VIEWS.replace('from django.shortcuts import render', 'from django.shortcuts import render, get_object_or_404').replace("    return HttpResponse(z.tytul.upper())", "    if z is None:\n        return HttpResponse('Brak zadań')\n    return HttpResponse(z.tytul.upper())").replace("    z = Zadanie.objects.get(pk=pk)", "    z = get_object_or_404(Zadanie, pk=pk)") },
          c`assert client.get('/99/').status_code == 404
assertContains(client.get('/1/'), 'Kupić kawę')
assertContains(client.get('/pierwsze/'), 'KUPIĆ KAWĘ')
from zadania.models import Zadanie
Zadanie.objects.update(zrobione=True)
assertContains(client.get('/pierwsze/'), 'Brak zadań')
Zadanie.objects.all().delete()
assert client.get('/').status_code == 200`, T('<code>get_object_or_404</code> w <code>szczegoly</code>; w <code>pierwsze</code> sprawdź <code>if z is None</code>.', '<code>get_object_or_404</code> in <code>szczegoly</code>; in <code>pierwsze</code> check <code>if z is None</code>.'), { base: E15, db: T15_DB }),
        QZ(3, T('Na żółtej stronie błędu widać sekcję „Settings” z hasłem do bazy w postaci <code>********</code>. Dlaczego mimo to nie wolno włączać DEBUG na produkcji?', 'The yellow error page shows a “Settings” section with the database password as <code>********</code>. Why must DEBUG still not be on in production?'), [T('Strona pokazuje kod źródłowy, zmienne lokalne (np. dane klientów) i strukturę projektu – maskowane są tylko wybrane klucze', 'The page shows source code, local variables (e.g. customer data) and the project structure – only selected keys are masked'), T('Bo strona jest brzydka', 'Because the page is ugly'), T('Bo DEBUG spowalnia bazę dwukrotnie', 'Because DEBUG makes the database twice as slow'), T('Można, jeśli hasła są ukryte', 'You can, if passwords are hidden')], T('Django maskuje ustawienia z nazwami typu PASSWORD, SECRET, KEY, TOKEN – ale nie Twoje zmienne.', 'Django masks settings with names like PASSWORD, SECRET, KEY, TOKEN – but not your variables.')),
        QZ(3, T('<code>IntegrityError: NOT NULL constraint failed: zadania_zadanie.lista_id</code> – co poszło źle?', '<code>IntegrityError: NOT NULL constraint failed: zadania_zadanie.lista_id</code> – what went wrong?'), [T('Zapisano zadanie bez listy (ForeignKey lista jest wymagany)', 'A task was saved without a list (the lista ForeignKey is required)'), T('Lista ma za długą nazwę', 'The list name is too long'), T('Brak tabeli zadania_zadanie', 'The zadania_zadanie table is missing'), T('Zły szablon', 'A wrong template')], T('Nazwa kolumny w komunikacie wskazuje pole: <code>lista_id</code> = ForeignKey <code>lista</code>.', 'The column name in the message points to the field: <code>lista_id</code> = the <code>lista</code> ForeignKey.')),
      ],
    },
    {
      id: 'debug', title: T('Debugowanie i DevTools', 'Debugging and DevTools'),
      theory: T(`<p>Gdy nie ma wyjątku, a wynik jest zły, sprawdź, co naprawdę dzieje się w kodzie:</p>
<ul><li><b>print / logging</b> – <code>print(request.POST)</code> trafia do terminala runservera. Lepiej <code>logger = logging.getLogger(__name__)</code> i <code>logger.debug(...)</code> – logi zostają na produkcji.</li>
<li><b>Debuger</b> – <code>breakpoint()</code> zatrzymuje program; w terminalu (pdb): <code>p zmienna</code>, <code>n</code> (następna linia), <code>s</code> (wejdź do funkcji), <code>c</code> (dalej). W PyCharmie / VS Code stawiasz czerwoną kropkę przy numerze linii i uruchamiasz serwer w trybie Debug.</li>
<li><b>DevTools przeglądarki</b> (F12): <i>Sieć</i> – status, nagłówki, dane formularza i ciasteczka każdego żądania; <i>Konsola</i> – błędy JavaScript; <i>Elementy</i> – gotowy HTML (czy szablon wygenerował to, co myślisz).</li>
<li><b>Zapytania SQL</b> – zbyt wiele zapytań na jedną stronę (problem <b>N+1</b>) wyłapiesz przez <code>assertNumQueries</code> albo django-debug-toolbar.</li></ul>
${PRE(`# N+1: jedno zapytanie po zadania + po jednym na każdą listę
for z in Zadanie.objects.all():
    print(z.lista.nazwa)
# 1 zapytanie z JOIN
for z in Zadanie.objects.select_related('lista'):
    print(z.lista.nazwa)`)}`,
      `<p>When there is no exception but the result is wrong, check what really happens in the code:</p>
<ul><li><b>print / logging</b> – <code>print(request.POST)</code> goes to the runserver terminal. Better: <code>logger = logging.getLogger(__name__)</code> and <code>logger.debug(...)</code> – logs stay in production.</li>
<li><b>A debugger</b> – <code>breakpoint()</code> stops the program; in the terminal (pdb): <code>p variable</code>, <code>n</code> (next line), <code>s</code> (step into), <code>c</code> (continue). In PyCharm / VS Code you set a red dot next to the line number and run the server in Debug mode.</li>
<li><b>Browser DevTools</b> (F12): <i>Network</i> – the status, headers, form data and cookies of each request; <i>Console</i> – JavaScript errors; <i>Elements</i> – the final HTML (did the template generate what you think).</li>
<li><b>SQL queries</b> – too many queries per page (the <b>N+1</b> problem) can be caught with <code>assertNumQueries</code> or django-debug-toolbar.</li></ul>
${PRE(`# N+1: one query for the tasks + one per list
for z in Zadanie.objects.all():
    print(z.lista.nazwa)
# 1 query with a JOIN
for z in Zadanie.objects.select_related('lista'):
    print(z.lista.nazwa)`)}`),
      ex: [EX(T15, T('Kliknij żądanie w zakładce Sieć w DevTools i obejrzyj nagłówki.', 'Click a request in the DevTools Network tab and look at the headers.'), { req: ['/'], db: T15_DB })],
      tasks: [
        QZ(1, T('Gdzie zobaczysz wynik <code>print()</code> umieszczonego w widoku?', 'Where do you see the output of a <code>print()</code> placed in a view?'), [T('W terminalu, w którym działa runserver', 'In the terminal where runserver runs'), T('Na stronie w przeglądarce', 'On the page in the browser'), T('W konsoli DevTools', 'In the DevTools console'), T('W bazie danych', 'In the database')], T('Kod widoku działa na serwerze, a nie w przeglądarce.', 'View code runs on the server, not in the browser.')),
        QZ(1, T('Która zakładka DevTools pokaże status odpowiedzi i dane wysłane formularzem?', 'Which DevTools tab shows the response status and the data sent by a form?'), [T('Sieć (Network)', 'Network'), T('Konsola (Console)', 'Console'), T('Elementy (Elements)', 'Elements'), T('Źródła (Sources)', 'Sources')], T('Kliknij żądanie, a zobaczysz nagłówki, payload i odpowiedź.', 'Click a request to see the headers, payload and response.')),
        QZ(1, T('Co robi <code>breakpoint()</code> w kodzie widoku?', 'What does <code>breakpoint()</code> do in view code?'), [T('Zatrzymuje program i uruchamia debuger, w którym podejrzysz zmienne', 'It stops the program and starts a debugger where you can inspect variables'), T('Kończy działanie serwera', 'It shuts down the server'), T('Zgłasza błąd 500', 'It raises a 500 error'), T('Zapisuje log', 'It writes a log')], T('W pdb: <code>p zmienna</code>, <code>n</code>, <code>c</code>. Nie zostawiaj go w kodzie produkcyjnym.', 'In pdb: <code>p variable</code>, <code>n</code>, <code>c</code>. Do not leave it in production code.')),
        QZ(1, T('Szablon wyświetla pustą listę, choć w bazie są dane. Od czego zacząć?', 'A template shows an empty list although there is data in the database. Where do you start?'), [T('Sprawdzić kontekst (DevTools Django / print w widoku): czy nazwa zmiennej w szablonie zgadza się z kluczem w kontekście', 'Check the context (Django DevTools / print in the view): does the template variable name match the context key'), T('Przeinstalować Django', 'Reinstall Django'), T('Usunąć bazę', 'Delete the database'), T('Wyłączyć autoescape', 'Turn off autoescape')], T('Literówka w nazwie zmiennej nie daje błędu – szablon cicho wstawia pusty tekst.', 'A typo in a variable name gives no error – the template silently inserts an empty string.')),
        SHELL(2, P15, c`from django.db import connection
from django.test.utils import CaptureQueriesContext
from zadania.models import Zadanie
with CaptureQueriesContext(connection) as q:
    nazwy = [z.lista.nazwa for z in Zadanie.objects.all()]
print(len(q.captured_queries))
with CaptureQueriesContext(connection) as q:
    nazwy = [z.lista.nazwa for z in Zadanie.objects.select_related('lista')]
print(len(q.captured_queries))`, ['3\n1', '1\n1', '2\n1', '3\n3'], T('Bez select_related: 1 zapytanie o zadania + 1 na każde z 2 zadań = 3. Z JOIN – jedno.', 'Without select_related: 1 query for the tasks + 1 per each of the 2 tasks = 3. With a JOIN – one.'), { db: P15_DB, show: ['zadania/models.py'] }),
        SHELL(2, T15, c`import logging
from django.test import Client
log = logging.getLogger('zadania')
log.setLevel(logging.INFO)
log.addHandler(logging.StreamHandler(__import__('sys').stdout))
log.debug('szczegóły')
log.info('Wejście na listę')
log.warning('Uwaga')`, ['Wejście na listę\nUwaga', 'szczegóły\nWejście na listę\nUwaga', 'Uwaga', T('(nic)', '(nothing)')], T('Poziom INFO przepuszcza INFO i wyższe (WARNING, ERROR) – DEBUG jest pomijany.', 'The INFO level lets INFO and higher (WARNING, ERROR) through – DEBUG is skipped.')),
        BUG(2, { 'zadania/views.py': T15_VIEWS.replace("    zadania = Zadanie.objects.filter(zrobione=False)", "    zadania = Zadanie.objects.exclude(zrobione=False)") }, 5, '    zadania = Zadanie.objects.filter(zrobione=False)', T('<code>exclude(zrobione=False)</code> odrzuca niezrobione – lista pokazuje odwrotność. Gdy wynik jest „dziwny”, wypisz SQL: <code>print(zadania.query)</code> pokaże <code>WHERE NOT ...</code>.', '<code>exclude(zrobione=False)</code> drops the unfinished ones – the list shows the opposite. When a result looks “odd”, print the SQL: <code>print(zadania.query)</code> shows <code>WHERE NOT ...</code>.'), { base: T15, db: T15_DB, noerr: true, check: c`assert client.get('/').content.decode() == 'Kupić kawę, Napisać testy', client.get('/').content.decode()` }),
        FILL(2, T('Uzupełnij test: strona listy ma wykonać dokładnie jedno zapytanie SQL.', 'Complete the test: the list page must run exactly one SQL query.'), { 'zadania/tests.py': c`from django.test import TestCase
from .models import Zadanie


class WydajnoscTest(TestCase):
    def test_jedno_zapytanie(self):
        Zadanie.objects.create(tytul='A')
        Zadanie.objects.create(tytul='B')
        with self.___(1):
            self.___.get('/')
` }, ['assertNumQueries', 'client'], T('<code>with self.assertNumQueries(1):</code> i żądanie przez <code>self.client</code>.', '<code>with self.assertNumQueries(1):</code> and a request through <code>self.client</code>.'), { base: T15, check: RUN + c`assert wynik.testsRun == 1 and wynik.wasSuccessful(), [str(e) for _, e in wynik.failures + wynik.errors]` }),
        DJ(3, T('Widok <code>listy</code> (adres <code>/listy/</code>, tylko dla zalogowanych) wypisuje listy zalogowanego użytkownika jako „Nazwa (zrobione/wszystkie)”, np. „Dom (1/2)”, oddzielone „ | ”. Ma wykonać <b>najwyżej 2 zapytania SQL</b> niezależnie od liczby list (licz w bazie przez annotate z <code>Count</code> i <code>filter=Q(...)</code>).', 'The <code>listy</code> view (address <code>/listy/</code>, logged-in users only) prints the logged-in user’s lists as “Name (done/all)”, e.g. “Dom (1/2)”, separated by “ | ”. It must run <b>at most 2 SQL queries</b> regardless of the number of lists (count in the database with annotate, <code>Count</code> and <code>filter=Q(...)</code>).'),
          { 'zadania/views.py': VIEWS(''), 'zadania/urls.py': URLS() },
          { 'zadania/views.py': c`from django.contrib.auth.decorators import login_required
from django.db.models import Count, Q
from django.http import HttpResponse


@login_required
def listy(request):
    qs = request.user.listy.annotate(wszystkie=Count('zadania'), zrobione=Count('zadania', filter=Q(zadania__zrobione=True))).order_by('nazwa')
    return HttpResponse(' | '.join(f'{l.nazwa} ({l.zrobione}/{l.wszystkie})' for l in qs))
`, 'zadania/urls.py': URLS("path('listy/', views.listy, name='listy')") },
          c`from django.contrib.auth.models import User
from zadania.models import Lista, Zadanie
ola = User.objects.get(username='ola')
for i in range(5):
    l = Lista.objects.create(nazwa=f'Z{i}', wlasciciel=ola)
    Zadanie.objects.create(lista=l, tytul='x', zrobione=i % 2 == 0)
client.force_login(ola)
from django.db import connection
from django.test.utils import CaptureQueriesContext
with CaptureQueriesContext(connection) as q:
    t = client.get('/listy/').content.decode()
assert t.startswith('Dom (1/2) | Z0 (1/1) | Z1 (0/1)'), t
assert 'Praca' not in t, 'tylko listy zalogowanego użytkownika'
n = len([x for x in q.captured_queries if 'zadania_' in x['sql']])
assert n <= 1, f'widok wykonał {n} zapytań o listy/zadania – użyj annotate'
assert client.get('/listy/').status_code == 200
from django.test import Client
assert Client().get('/listy/').status_code == 302`, T('<code>request.user.listy.annotate(wszystkie=Count(\'zadania\'), zrobione=Count(\'zadania\', filter=Q(zadania__zrobione=True)))</code> – zliczanie w jednym zapytaniu.', '<code>request.user.listy.annotate(wszystkie=Count(\'zadania\'), zrobione=Count(\'zadania\', filter=Q(zadania__zrobione=True)))</code> – counting in one query.'), { base: P15, db: P15_DB }),
        QZ(3, T('Formularz po wysłaniu „nic nie robi” – strona się odświeża, dane nie trafiają do bazy, błędu brak. Co sprawdzić najpierw w DevTools?', 'A form “does nothing” after submitting – the page reloads, the data does not reach the database, no error. What do you check first in DevTools?'), [T('W zakładce Sieć: metodę i status żądania (np. GET zamiast POST, 403 CSRF, 200 z formularzem i błędami) oraz wysłane pola', 'In the Network tab: the request method and status (e.g. GET instead of POST, 403 CSRF, 200 with the form and errors) and the fields sent'), T('Kolory CSS', 'CSS colours'), T('Konsolę JavaScript', 'The JavaScript console'), T('Rozmiar okna', 'The window size')], T('Najczęściej: brak <code>method="post"</code>, inne <code>name</code> pola niż w formularzu Django albo nieważny formularz bez wyświetlonych błędów.', 'Most often: missing <code>method="post"</code>, a field <code>name</code> different from the Django form, or an invalid form without displayed errors.')),
      ],
    },
    {
      id: 'projekt', title: T('Projekt końcowy', 'Final project'),
      theory: T(`<p>Na egzaminie budujesz kompletną aplikację: model, migracje, widoki, szablony, formularz i logowanie. Ten projekt to <b>lista zadań</b> z kontami użytkowników:</p>
${PRE(`zadania/
  models.py     Lista(nazwa, wlasciciel → User), Zadanie(lista → Lista, tytul, zrobione)
  forms.py      ZadanieForm (ModelForm)
  views.py      listy, lista (szczegóły), dodaj zadanie, oznacz jako zrobione
  urls.py       app_name = 'zadania', nazwy adresów
  templates/zadania/ ...
  tests.py      testy najważniejszych ścieżek`)}
<p>Plan pracy:</p>
<ol><li>Model i migracje (<code>makemigrations</code>, <code>migrate</code>), rejestracja w adminie.</li>
<li>Widoki tylko dla zalogowanych, każdy pokazuje <b>wyłącznie dane użytkownika</b> (<code>filter(wlasciciel=request.user)</code>, 404 dla cudzych).</li>
<li>Formularz dodawania (ModelForm, POST, csrf_token, redirect po zapisie).</li>
<li>Zmiany danych tylko przez POST, komunikaty <code>messages</code>.</li>
<li>Testy: gość → logowanie, cudza lista → 404, dodawanie zapisuje, POST zmienia stan.</li></ol>`,
      `<p>At the exam you build a complete app: a model, migrations, views, templates, a form and login. This project is a <b>to-do list</b> with user accounts:</p>
${PRE(`zadania/
  models.py     Lista(nazwa, wlasciciel → User), Zadanie(lista → Lista, tytul, zrobione)
  forms.py      ZadanieForm (ModelForm)
  views.py      listy, lista (details), add a task, mark as done
  urls.py       app_name = 'zadania', address names
  templates/zadania/ ...
  tests.py      tests of the main paths`)}
<p>Work plan:</p>
<ol><li>A model and migrations (<code>makemigrations</code>, <code>migrate</code>), admin registration.</li>
<li>Views for logged-in users only, each showing <b>only the user’s data</b> (<code>filter(wlasciciel=request.user)</code>, 404 for others’).</li>
<li>An add form (ModelForm, POST, csrf_token, redirect after saving).</li>
<li>Data changes only via POST, <code>messages</code> notifications.</li>
<li>Tests: guest → login, someone else’s list → 404, adding saves, POST changes state.</li></ol>`),
      ex: [EX(P15, T('Startowy projekt: modele Lista i Zadanie, logowanie (ola / kapibara123). Dalej budujesz Ty.', 'The starting project: Lista and Zadanie models, login (ola / kapibara123). You build the rest.'), { req: ['/konto/login/'], db: P15_DB })],
      tasks: [
        QZ(1, T('Od czego zacząć budowę aplikacji z listami zadań?', 'Where do you start building the to-do list app?'), [T('Od modeli i migracji – widoki i formularze opierają się na strukturze danych', 'From models and migrations – views and forms rely on the data structure'), T('Od CSS', 'From CSS'), T('Od testów wdrożenia', 'From deployment tests'), T('Od panelu admina', 'From the admin panel')], T('Potem urls, widoki i szablony, na końcu formularze i testy.', 'Then urls, views and templates, finally forms and tests.')),
        QZ(1, T('Jak w widoku pobrać tylko listy zalogowanego użytkownika?', 'How do you fetch only the logged-in user’s lists in a view?'), ['Lista.objects.filter(wlasciciel=request.user)', 'Lista.objects.all()', "Lista.objects.get(wlasciciel='ola')", 'request.session.listy'], T('Albo przez related_name: <code>request.user.listy.all()</code>.', 'Or via related_name: <code>request.user.listy.all()</code>.')),
        SHELL(1, P15, c`from django.contrib.auth.models import User
print([str(l) for l in User.objects.get(username='ola').listy.all()], User.objects.get(username='jan').listy.count())`, ["['Dom'] 1", "['Dom', 'Praca'] 2", "[] 0", "['Praca'] 1"], T('Ola ma listę Dom, Jan – jedną listę (Praca).', 'Ola has the Dom list, Jan – one list (Praca).'), { db: P15_DB, show: ['zadania/models.py'] }),
        DJ(2, T('Dodaj aplikacji <code>urls.py</code> z <code>app_name = \'zadania\'</code> i widok <code>listy</code> (adres <code>\'\'</code>, nazwa <code>listy</code>, tylko dla zalogowanych), który renderuje <code>zadania/listy.html</code> z listami użytkownika: każda jako link <code>{% url \'zadania:lista\' l.pk %}</code>. Dodaj też widok <code>lista</code> (adres <code>&lt;int:pk&gt;/</code>, nazwa <code>lista</code>) pokazujący nazwę listy i jej zadania – cudza lista daje 404.', 'Add an app <code>urls.py</code> with <code>app_name = \'zadania\'</code> and a <code>listy</code> view (address <code>\'\'</code>, name <code>listy</code>, logged-in only) that renders <code>zadania/listy.html</code> with the user’s lists: each as a link <code>{% url \'zadania:lista\' l.pk %}</code>. Also add a <code>lista</code> view (address <code>&lt;int:pk&gt;/</code>, name <code>lista</code>) showing the list name and its tasks – someone else’s list gives 404.'),
          { 'zadania/views.py': VIEWS(''), 'zadania/urls.py': URLS(), 'zadania/templates/zadania/listy.html': '', 'zadania/templates/zadania/lista.html': '' },
          { 'zadania/views.py': c`from django.contrib.auth.decorators import login_required
from django.shortcuts import render, get_object_or_404
from .models import Lista


@login_required
def listy(request):
    return render(request, 'zadania/listy.html', {'listy': request.user.listy.all()})


@login_required
def lista(request, pk):
    l = get_object_or_404(Lista, pk=pk, wlasciciel=request.user)
    return render(request, 'zadania/lista.html', {'lista': l})
`, 'zadania/urls.py': c`from django.urls import path
from . import views

app_name = 'zadania'

urlpatterns = [
    path('', views.listy, name='listy'),
    path('<int:pk>/', views.lista, name='lista'),
]
`, 'zadania/templates/zadania/listy.html': c`<h1>Moje listy</h1>
<ul>{% for l in listy %}<li><a href="{% url 'zadania:lista' l.pk %}">{{ l.nazwa }}</a></li>{% empty %}<li>Brak list</li>{% endfor %}</ul>
`, 'zadania/templates/zadania/lista.html': c`<h1>{{ lista.nazwa }}</h1>
<ul>{% for z in lista.zadania.all %}<li>{{ z.tytul }}{% if z.zrobione %} ✔{% endif %}</li>{% endfor %}</ul>
` },
          c`assert client.get('/').status_code == 302, 'gość → logowanie'
client.login(username='ola', password='kapibara123')
r = client.get('/')
assertContains(r, '<a href="/1/">Dom</a>', html=True)
assertNotContains(r, 'Praca')
r = client.get('/1/')
assertContains(r, 'Odkurzyć'); assertContains(r, 'Pranie')
assert client.get('/2/').status_code == 404, 'lista Jana ma dać 404'
from django.urls import reverse
assert reverse('zadania:lista', args=[1]) == '/1/'`, T('<code>get_object_or_404(Lista, pk=pk, wlasciciel=request.user)</code> zapewnia 404 dla cudzych list; w szablonie listy pętla po <code>lista.zadania.all</code>.', '<code>get_object_or_404(Lista, pk=pk, wlasciciel=request.user)</code> gives 404 for others’ lists; in the list template loop over <code>lista.zadania.all</code>.'), { base: P15, db: P15_DB }),
        DJ(2, T('Dodaj formularz <code>ZadanieForm</code> (ModelForm z polem <code>tytul</code>) i widok <code>dodaj</code> (adres <code>&lt;int:pk&gt;/dodaj/</code>, nazwa <code>dodaj</code>, tylko zalogowani, tylko własna lista – inaczej 404): GET pokazuje formularz, poprawny POST zapisuje zadanie w tej liście (<code>commit=False</code>), dodaje komunikat „Dodano zadanie” i przekierowuje na <code>/&lt;pk&gt;/</code>.', 'Add a <code>ZadanieForm</code> (a ModelForm with the <code>tytul</code> field) and a <code>dodaj</code> view (address <code>&lt;int:pk&gt;/dodaj/</code>, name <code>dodaj</code>, logged-in only, own list only – otherwise 404): GET shows the form, a valid POST saves the task in that list (<code>commit=False</code>), adds the message “Dodano zadanie” and redirects to <code>/&lt;pk&gt;/</code>.'),
          { 'zadania/forms.py': '', 'zadania/views.py': VIEWS(''), 'zadania/urls.py': URLS(), 'zadania/templates/zadania/dodaj.html': '' },
          { 'zadania/forms.py': c`from django import forms
from .models import Zadanie


class ZadanieForm(forms.ModelForm):
    class Meta:
        model = Zadanie
        fields = ['tytul']
`, 'zadania/views.py': c`from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.http import HttpResponse
from django.shortcuts import render, redirect, get_object_or_404
from .forms import ZadanieForm
from .models import Lista


@login_required
def lista(request, pk):
    l = get_object_or_404(Lista, pk=pk, wlasciciel=request.user)
    return HttpResponse(', '.join(z.tytul for z in l.zadania.all()))


@login_required
def dodaj(request, pk):
    l = get_object_or_404(Lista, pk=pk, wlasciciel=request.user)
    form = ZadanieForm(request.POST or None)
    if form.is_valid():
        z = form.save(commit=False)
        z.lista = l
        z.save()
        messages.success(request, 'Dodano zadanie')
        return redirect('lista', pk=l.pk)
    return render(request, 'zadania/dodaj.html', {'form': form, 'lista': l})
`, 'zadania/urls.py': URLS("path('<int:pk>/', views.lista, name='lista')", "path('<int:pk>/dodaj/', views.dodaj, name='dodaj')"), 'zadania/templates/zadania/dodaj.html': c`<h1>Nowe zadanie: {{ lista.nazwa }}</h1>
<form method="post">{% csrf_token %}{{ form.as_p }}<button>Dodaj</button></form>
` },
          c`from zadania.models import Zadanie
client.login(username='ola', password='kapibara123')
r = client.get('/1/dodaj/')
assertContains(r, 'name="tytul"')
assertContains(r, 'csrfmiddlewaretoken')
r = client.post('/1/dodaj/', {'tytul': 'Umyć okna'})
assertRedirects(r, '/1/', fetch_redirect_response=False)
assert Zadanie.objects.filter(tytul='Umyć okna', lista_id=1).exists()
from django.contrib.messages import get_messages
assert [str(m) for m in get_messages(r.wsgi_request)] == ['Dodano zadanie']
assert client.post('/2/dodaj/', {'tytul': 'Cudze'}).status_code == 404
assert not Zadanie.objects.filter(tytul='Cudze').exists()
assert client.post('/1/dodaj/', {'tytul': ''}).status_code == 200`, T('W widoku: <code>get_object_or_404(Lista, pk=pk, wlasciciel=request.user)</code>, <code>form.save(commit=False)</code>, ustaw <code>z.lista</code>, <code>z.save()</code>, <code>messages.success</code>, <code>redirect</code>.', 'In the view: <code>get_object_or_404(Lista, pk=pk, wlasciciel=request.user)</code>, <code>form.save(commit=False)</code>, set <code>z.lista</code>, <code>z.save()</code>, <code>messages.success</code>, <code>redirect</code>.'), { base: P15, db: P15_DB }),
        QZ(2, T('Dlaczego pole <code>lista</code> nie jest w <code>fields</code> formularza ZadanieForm?', 'Why is the <code>lista</code> field not in the ZadanieForm <code>fields</code>?'), [T('Listę ustala serwer z adresu i sprawdza właściciela – użytkownik mógłby podać cudzą', 'The server sets the list from the address and checks the owner – a user could submit someone else’s'), T('Bo ModelForm nie obsługuje ForeignKey', 'Because ModelForm does not support ForeignKey'), T('Bo lista jest opcjonalna', 'Because the list is optional'), T('Bez powodu', 'For no reason')], T('Przypomnienie z działu 10: nie ufaj polom, które może zmienić użytkownik.', 'A reminder from chapter 10: do not trust fields the user can change.')),
        DJ(3, T('Dodaj akcję <code>zrob/&lt;int:pk&gt;/</code> (nazwa <code>zrob</code>, tylko POST i tylko zalogowani) przełączającą <code>zrobione</code> zadania (True ↔ False). Zadanie z cudzej listy – 404. Po akcji przekieruj na stronę listy zadania.', 'Add an action <code>zrob/&lt;int:pk&gt;/</code> (name <code>zrob</code>, POST only and logged-in only) that toggles a task’s <code>zrobione</code> (True ↔ False). A task from someone else’s list – 404. After the action redirect to the task’s list page.'),
          { 'zadania/views.py': VIEWS(''), 'zadania/urls.py': URLS() },
          { 'zadania/views.py': c`from django.contrib.auth.decorators import login_required
from django.http import HttpResponse
from django.shortcuts import redirect, get_object_or_404
from django.views.decorators.http import require_POST
from .models import Lista, Zadanie


@login_required
def lista(request, pk):
    l = get_object_or_404(Lista, pk=pk, wlasciciel=request.user)
    return HttpResponse(', '.join(z.tytul for z in l.zadania.all()))


@require_POST
@login_required
def zrob(request, pk):
    z = get_object_or_404(Zadanie, pk=pk, lista__wlasciciel=request.user)
    z.zrobione = not z.zrobione
    z.save()
    return redirect('lista', pk=z.lista_id)
` , 'zadania/urls.py': URLS("path('<int:pk>/', views.lista, name='lista')", "path('zrob/<int:pk>/', views.zrob, name='zrob')") },
          c`from zadania.models import Zadanie, Lista
from django.contrib.auth.models import User
client.login(username='ola', password='kapibara123')
assertRedirects(client.post('/zrob/1/'), '/1/', fetch_redirect_response=False)
assert Zadanie.objects.get(pk=1).zrobione
client.post('/zrob/1/')
assert not Zadanie.objects.get(pk=1).zrobione, 'drugie kliknięcie cofa'
assert client.get('/zrob/1/').status_code == 405
z = Zadanie.objects.create(lista=Lista.objects.get(nazwa='Praca'), tytul='Raport')
assert client.post(f'/zrob/{z.pk}/').status_code == 404
from django.test import Client
r = Client().post('/zrob/1/')
assert r.status_code == 302 and '/konto/login/' in r['Location']`, T('<code>get_object_or_404(Zadanie, pk=pk, lista__wlasciciel=request.user)</code> – warunek przez relację; <code>z.zrobione = not z.zrobione</code>.', '<code>get_object_or_404(Zadanie, pk=pk, lista__wlasciciel=request.user)</code> – a condition across the relation; <code>z.zrobione = not z.zrobione</code>.'), { base: P15, db: P15_DB }),
        BUG(3, { 'zadania/views.py': c`from django.contrib.auth.decorators import login_required
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from .models import Lista


@login_required
def lista(request, pk):
    l = get_object_or_404(Lista, pk=pk)
    return HttpResponse(', '.join(z.tytul for z in l.zadania.all()) or 'Pusta lista')
`, 'zadania/urls.py': URLS("path('<int:pk>/', views.lista, name='lista')") }, 8, '    l = get_object_or_404(Lista, pk=pk, wlasciciel=request.user)', T('Brak warunku właściciela – zalogowana Ola zobaczy listę Jana, zmieniając numer w adresie (IDOR).', 'The owner condition is missing – a logged-in Ola sees Jan’s list by changing the number in the address (IDOR).'), { base: P15, db: P15_DB, noerr: true, check: c`client.login(username='ola', password='kapibara123')
assert client.get('/2/').status_code == 404, 'cudza lista ma dać 404'` }),
        DJ(3, T('Napisz testy projektu w <code>zadania/tests.py</code> (klasa <code>ProjektTest</code>, co najmniej 3 testy): gość jest odsyłany na logowanie, cudza lista daje 404, a własna pokazuje zadania. Testy mają przejść na poprawnym widoku i <b>wykryć</b> błąd IDOR (widok bez warunku właściciela).', 'Write project tests in <code>zadania/tests.py</code> (a <code>ProjektTest</code> class, at least 3 tests): a guest is sent to login, someone else’s list gives 404, and one’s own shows the tasks. The tests must pass on the correct view and <b>detect</b> the IDOR bug (a view without the owner condition).'),
          { 'zadania/tests.py': c`from django.test import TestCase
` },
          { 'zadania/tests.py': c`from django.contrib.auth.models import User
from django.test import TestCase
from .models import Lista, Zadanie


class ProjektTest(TestCase):
    def setUp(self):
        self.ola = User.objects.create_user('ola', password='haslo-testowe-1')
        jan = User.objects.create_user('jan', password='haslo-testowe-1')
        self.dom = Lista.objects.create(nazwa='Dom', wlasciciel=self.ola)
        Zadanie.objects.create(lista=self.dom, tytul='Odkurzyć')
        self.praca = Lista.objects.create(nazwa='Praca', wlasciciel=jan)

    def test_gosc_logowanie(self):
        r = self.client.get(f'/{self.dom.pk}/')
        self.assertEqual(r.status_code, 302)
        self.assertIn('/konto/login/', r['Location'])

    def test_cudza_lista_404(self):
        self.client.force_login(self.ola)
        self.assertEqual(self.client.get(f'/{self.praca.pk}/').status_code, 404)

    def test_wlasna_lista(self):
        self.client.force_login(self.ola)
        self.assertContains(self.client.get(f'/{self.dom.pk}/'), 'Odkurzyć')
` },
          RUN + c`assert wynik.testsRun >= 3, f'za mało testów: {wynik.testsRun}'
assert wynik.wasSuccessful(), 'testy nie przechodzą na poprawnym widoku: ' + str([str(e)[:300] for _, e in wynik.failures + wynik.errors])
src = read('zadania/views.py').replace(', wlasciciel=request.user', '')
open(ROOT + '/zadania/views.py', 'w', encoding='utf-8').write(src)
import sys, importlib
for m in ['zadania.views', 'zadania.urls', 'projekt.urls']:
    importlib.reload(sys.modules[m]) if m in sys.modules else importlib.import_module(m)
from django.urls import clear_url_caches
clear_url_caches()
` + RUN + c`assert not wynik.wasSuccessful(), 'twoje testy nie wykryły błędu IDOR (widok bez sprawdzania właściciela)'`, T('W <code>setUp</code> dwóch użytkowników i ich listy; testy: <code>self.client.get(...)</code> bez logowania → 302, <code>force_login</code> + cudza lista → 404, własna → <code>assertContains</code>.', 'In <code>setUp</code> two users and their lists; tests: <code>self.client.get(...)</code> without login → 302, <code>force_login</code> + another’s list → 404, own → <code>assertContains</code>.'), { base: Object.assign({}, P15, { 'zadania/views.py': c`from django.contrib.auth.decorators import login_required
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from .models import Lista


@login_required
def lista(request, pk):
    l = get_object_or_404(Lista, pk=pk, wlasciciel=request.user)
    return HttpResponse(', '.join(z.tytul for z in l.zadania.all()) or 'Pusta lista')
`, 'zadania/urls.py': URLS("path('<int:pk>/', views.lista, name='lista')") }), db: P15_DB }),
      ],
    },
  ],
});
