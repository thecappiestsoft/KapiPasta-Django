// Dział 12: Ciasteczka i sesje – cookies, sesje, koszyk i licznik, komunikaty
const S12_VIEWS = c`from django.http import HttpResponse


def start(request):
    motyw = request.COOKIES.get('motyw', 'jasny')
    return HttpResponse(f'Motyw: {motyw}')


def ustaw(request, motyw):
    odp = HttpResponse(f'Zapisano motyw {motyw}')
    odp.set_cookie('motyw', motyw, max_age=60 * 60 * 24 * 365)
    return odp


def zapomnij(request):
    odp = HttpResponse('Usunięto motyw')
    odp.delete_cookie('motyw')
    return odp
`;
const S12 = APP('sklep', S12_VIEWS, URLS("path('', views.start)", "path('motyw/<slug:motyw>/', views.ustaw)", "path('zapomnij/', views.zapomnij)"));
const CL = c`from django.test import Client
c = Client()
`;

const S12S_VIEWS = c`from django.http import HttpResponse


def start(request):
    licznik = request.session.get('licznik', 0) + 1
    request.session['licznik'] = licznik
    return HttpResponse(f'Odwiedziny w tej sesji: {licznik}')


def imie(request, imie):
    request.session['imie'] = imie
    return HttpResponse(f'Zapamiętano: {imie}')


def kto(request):
    return HttpResponse(f"Cześć, {request.session.get('imie', 'nieznajomy')}!")


def wyloguj(request):
    request.session.flush()
    return HttpResponse('Sesja wyczyszczona')
`;
const S12S = APP('sklep', S12S_VIEWS, URLS("path('', views.start)", "path('imie/<str:imie>/', views.imie)", "path('kto/', views.kto)", "path('wyloguj/', views.wyloguj)"));

const S12K_MODEL = c`from django.db import models


class Produkt(models.Model):
    nazwa = models.CharField(max_length=100)
    cena = models.DecimalField(max_digits=8, decimal_places=2)

    def __str__(self):
        return self.nazwa
`;
const S12K_DB = c`from sklep.models import Produkt
Produkt.objects.create(nazwa='Kawa', cena='18.00')
Produkt.objects.create(nazwa='Herbata', cena='12.00')
Produkt.objects.create(nazwa='Kakao', cena='15.00')
`;
const S12K_VIEWS = c`from django.contrib import messages
from django.shortcuts import render, redirect, get_object_or_404
from django.views.decorators.http import require_POST
from .models import Produkt


def koszyk(request):
    dane = request.session.get('koszyk', {})
    pozycje = []
    suma = 0
    for pk, ile in dane.items():
        p = Produkt.objects.get(pk=pk)
        pozycje.append((p, ile, p.cena * ile))
        suma += p.cena * ile
    return render(request, 'sklep/koszyk.html', {'pozycje': pozycje, 'suma': suma})


@require_POST
def dodaj(request, pk):
    p = get_object_or_404(Produkt, pk=pk)
    dane = request.session.get('koszyk', {})
    dane[str(pk)] = dane.get(str(pk), 0) + 1
    request.session['koszyk'] = dane
    messages.success(request, f'Dodano do koszyka: {p.nazwa}')
    return redirect('koszyk')


@require_POST
def wyczysc(request):
    request.session.pop('koszyk', None)
    messages.info(request, 'Koszyk jest pusty')
    return redirect('koszyk')
`;
const S12K_TPL = c`{% for m in messages %}<p class="{{ m.tags }}">{{ m }}</p>{% endfor %}
<h1>Koszyk</h1>
<ul>
{% for p, ile, wartosc in pozycje %}
  <li>{{ p.nazwa }} × {{ ile }} = {{ wartosc }} zł</li>
{% empty %}
  <li>Pusto</li>
{% endfor %}
</ul>
<p>Razem: {{ suma }} zł</p>
`;
const S12K = APP('sklep', S12K_VIEWS, URLS("path('koszyk/', views.koszyk, name='koszyk')", "path('dodaj/<int:pk>/', views.dodaj, name='dodaj')", "path('wyczysc/', views.wyczysc, name='wyczysc')"), {
  'sklep/models.py': S12K_MODEL,
  'sklep/templates/sklep/koszyk.html': S12K_TPL,
});

CH({
  id: '12', icon: { informatyk: '🍪', lekarz: '🗂️', sprzedawca: '🛒' },
  name: { neutral: T('Ciasteczka i sesje', 'Cookies and sessions'), informatyk: T('Stan użytkownika', 'User state'), lekarz: T('Karta wizyty', 'Visit card'), sprzedawca: T('Koszyk klienta', 'Customer cart') },
  topic: T('Ciasteczka (set_cookie, request.COOKIES, delete_cookie, max_age, httponly, samesite, podpisane ciasteczka), sesje (request.session, get, pop, flush, modified, django_session), koszyk i licznik w sesji, framework messages', 'Cookies (set_cookie, request.COOKIES, delete_cookie, max_age, httponly, samesite, signed cookies), sessions (request.session, get, pop, flush, modified, django_session), a cart and a counter in the session, the messages framework'),
  outcomes: T('Zarządza stanem aplikacji internetowej: zapisuje dane w ciasteczkach i sesji, buduje koszyk i licznik oraz przekazuje komunikaty między żądaniami.', 'Manages web app state: stores data in cookies and the session, builds a cart and a counter, and passes messages between requests.'),
  lessons: [
    {
      id: 'cookies', title: T('Ciasteczka', 'Cookies'),
      theory: T(`<p>HTTP jest <b>bezstanowe</b> – serwer nie pamięta poprzednich żądań. <b>Ciasteczko</b> (cookie) to mały tekst, który serwer każe przeglądarce zapamiętać i odsyłać przy każdym kolejnym żądaniu do tej strony.</p>
${PRE(`def ustaw(request, motyw):
    odp = HttpResponse('Zapisano')
    odp.set_cookie('motyw', motyw,
                   max_age=60 * 60 * 24 * 365,   # sekundy; bez tego: do zamknięcia przeglądarki
                   httponly=True,                 # niewidoczne dla JavaScriptu
                   samesite='Lax')                # nie wysyłaj z obcych stron
    return odp                                   # nagłówek Set-Cookie

def start(request):
    motyw = request.COOKIES.get('motyw', 'jasny')   # odczyt (zawsze tekst)

odp.delete_cookie('motyw')                       # usunięcie`)}
<ul><li>Ciasteczko leży u użytkownika – może je <b>odczytać i zmienić</b>. Nie trzymaj w nim haseł, cen ani uprawnień.</li>
<li><code>set_signed_cookie</code> / <code>get_signed_cookie</code> dodają podpis z SECRET_KEY: zmianę wartości wykryjesz, ale treść dalej jest jawna.</li>
<li>Ciasteczka podejrzysz w DevTools (zakładka Ciasteczka).</li></ul>`,
      `<p>HTTP is <b>stateless</b> – the server does not remember earlier requests. A <b>cookie</b> is a small text the server tells the browser to remember and send back with every later request to that site.</p>
${PRE(`def ustaw(request, motyw):
    odp = HttpResponse('Zapisano')
    odp.set_cookie('motyw', motyw,
                   max_age=60 * 60 * 24 * 365,   # seconds; without it: until the browser closes
                   httponly=True,                 # invisible to JavaScript
                   samesite='Lax')                # do not send from other sites
    return odp                                   # the Set-Cookie header

def start(request):
    motyw = request.COOKIES.get('motyw', 'jasny')   # reading (always text)

odp.delete_cookie('motyw')                       # deleting`)}
<ul><li>A cookie lives on the user’s side – they can <b>read and change</b> it. Do not keep passwords, prices or permissions in it.</li>
<li><code>set_signed_cookie</code> / <code>get_signed_cookie</code> add a signature with SECRET_KEY: you detect a changed value, but the content is still readable.</li>
<li>You can inspect cookies in DevTools (the Cookies tab).</li></ul>`),
      ex: [EX(S12, T('Ustaw motyw, wróć na stronę główną i zajrzyj do zakładki Ciasteczka w DevTools.', 'Set a theme, go back to the home page and look at the Cookies tab in DevTools.'), { req: ['/', '/motyw/ciemny/', '/'] })],
      tasks: [
        RESP(1, S12, '/', ['200 Motyw: jasny', '200 Motyw: ciemny', '200 Motyw:', '500'], T('Bez ciasteczka <code>COOKIES.get</code> zwraca wartość domyślną.', 'Without the cookie <code>COOKIES.get</code> returns the default.')),
        SHELL(1, S12, CL + c`c.get('/motyw/ciemny/')
print(c.get('/').content.decode())`, ['Motyw: ciemny', 'Motyw: jasny', 'Zapisano motyw ciemny', 'Motyw: None'], T('Klient (jak przeglądarka) odsyła zapamiętane ciasteczko przy kolejnym żądaniu.', 'The client (like a browser) sends the stored cookie back with the next request.')),
        QZ(1, T('Gdzie przechowywane jest ciasteczko?', 'Where is a cookie stored?'), [T('W przeglądarce użytkownika', 'In the user’s browser'), T('W bazie danych serwera', 'In the server database'), T('W pliku settings.py', 'In settings.py'), T('W pamięci serwera WWW', 'In the web server memory')], T('Dlatego użytkownik może je odczytać i zmienić.', 'That is why the user can read and change it.')),
        QZ(1, T('Którym nagłówkiem odpowiedzi serwer każe zapisać ciasteczko?', 'Which response header tells the browser to save a cookie?'), ['Set-Cookie', 'Cookie', 'Location', 'Content-Type'], T('Przeglądarka odsyła je potem w nagłówku żądania <code>Cookie</code>.', 'The browser later sends it back in the <code>Cookie</code> request header.')),
        QZ(1, T('Co oznacza <code>httponly=True</code> przy ciasteczku?', 'What does <code>httponly=True</code> on a cookie mean?'), [T('JavaScript na stronie nie odczyta ciasteczka (ochrona przed kradzieżą przez XSS)', 'JavaScript on the page cannot read the cookie (protection against theft via XSS)'), T('Ciasteczko działa tylko przez HTTP, nie HTTPS', 'The cookie works only over HTTP, not HTTPS'), T('Ciasteczko jest szyfrowane', 'The cookie is encrypted'), T('Ciasteczko wygasa po godzinie', 'The cookie expires after an hour')], T('Ciasteczko sesji Django ma httponly domyślnie.', 'Django’s session cookie is httponly by default.')),
        SHELL(2, S12, CL + c`c.get('/motyw/ciemny/')
c.get('/zapomnij/')
print(c.get('/').content.decode())`, ['Motyw: jasny', 'Motyw: ciemny', 'Usunięto motyw', 'Motyw:'], T('<code>delete_cookie</code> każe przeglądarce usunąć ciasteczko – wraca wartość domyślna.', '<code>delete_cookie</code> tells the browser to remove the cookie – the default comes back.')),
        SHELL(2, S12, CL + c`r = c.get('/motyw/ciemny/')
print(r.cookies['motyw']['max-age'])`, ['31536000', '365', '3600', "''"], T('60 · 60 · 24 · 365 = 31 536 000 sekund – rok.', '60 · 60 · 24 · 365 = 31,536,000 seconds – a year.')),
        FILL(2, T('Uzupełnij widok: zapamiętaj wybrany motyw w ciasteczku i odczytaj go na stronie głównej.', 'Fill in the view: remember the chosen theme in a cookie and read it on the home page.'), { 'sklep/views.py': S12_VIEWS.replace("    motyw = request.COOKIES.get('motyw', 'jasny')", "    motyw = request.___.get('motyw', 'jasny')").replace("    odp.set_cookie('motyw', motyw, max_age=60 * 60 * 24 * 365)", "    odp.___('motyw', motyw, max_age=60 * 60 * 24 * 365)") }, ['COOKIES', 'set_cookie'], T('Odczyt: <code>request.COOKIES</code>; zapis: <code>odp.set_cookie</code>.', 'Reading: <code>request.COOKIES</code>; writing: <code>odp.set_cookie</code>.'), { base: S12, check: c`client.get('/motyw/morski/')
assertContains(client.get('/'), 'Motyw: morski')` }),
        BUG(2, { 'sklep/views.py': S12_VIEWS.replace("    odp = HttpResponse(f'Zapisano motyw {motyw}')\n    odp.set_cookie('motyw', motyw, max_age=60 * 60 * 24 * 365)\n    return odp", "    odp = HttpResponse(f'Zapisano motyw {motyw}')\n    request.COOKIES['motyw'] = motyw\n    return odp") }, 10, "    odp.set_cookie('motyw', motyw, max_age=60 * 60 * 24 * 365)", T('<code>request.COOKIES</code> to tylko to, co przysłała przeglądarka – zmiana nic nie zapisze. Ciasteczko ustawia się na <b>odpowiedzi</b>: <code>odp.set_cookie</code>.', '<code>request.COOKIES</code> is just what the browser sent – changing it saves nothing. A cookie is set on the <b>response</b>: <code>odp.set_cookie</code>.'), { base: S12, noerr: true, check: c`client.get('/motyw/ciemny/')
assertContains(client.get('/'), 'Motyw: ciemny')` }),
        SHELL(2, S12, CL + c`c.cookies['motyw'] = '<b>hack</b>'
print(c.get('/').content.decode())`, ['Motyw: <b>hack</b>', 'Motyw: jasny', 'Motyw: &lt;b&gt;hack&lt;/b&gt;', '400'], T('Użytkownik może wpisać w ciasteczko cokolwiek. HttpResponse z f-stringiem niczego nie escapuje – w szablonie z autoescape byłoby bezpiecznie.', 'The user can put anything in a cookie. An HttpResponse with an f-string escapes nothing – a template with autoescape would be safe.')),
        DJ(3, T('Widok <code>ustaw</code> ma przyjmować tylko motywy <code>jasny</code>, <code>ciemny</code>, <code>morski</code> (inne – status 400 „Nieznany motyw”, bez ciasteczka). Ciasteczko ma być <code>httponly</code> i <code>samesite=\'Lax\'</code>. Widok <code>start</code> ma też ignorować nieznane wartości z ciasteczka (wtedy „jasny”).', 'The <code>ustaw</code> view must accept only the themes <code>jasny</code>, <code>ciemny</code>, <code>morski</code> (others – status 400 “Nieznany motyw”, no cookie). The cookie must be <code>httponly</code> and <code>samesite=\'Lax\'</code>. The <code>start</code> view must also ignore unknown values from the cookie (then “jasny”).'),
          { 'sklep/views.py': S12_VIEWS },
          { 'sklep/views.py': S12_VIEWS.replace("from django.http import HttpResponse\n", "from django.http import HttpResponse\n\nMOTYWY = ['jasny', 'ciemny', 'morski']\n").replace("    motyw = request.COOKIES.get('motyw', 'jasny')\n", "    motyw = request.COOKIES.get('motyw', 'jasny')\n    if motyw not in MOTYWY:\n        motyw = 'jasny'\n").replace("    odp = HttpResponse(f'Zapisano motyw {motyw}')\n    odp.set_cookie('motyw', motyw, max_age=60 * 60 * 24 * 365)", "    if motyw not in MOTYWY:\n        return HttpResponse('Nieznany motyw', status=400)\n    odp = HttpResponse(f'Zapisano motyw {motyw}')\n    odp.set_cookie('motyw', motyw, max_age=60 * 60 * 24 * 365, httponly=True, samesite='Lax')") },
          c`r = client.get('/motyw/rozowy/')
assertContains(r, 'Nieznany motyw', status_code=400)
assert 'motyw' not in r.cookies, 'dla złego motywu nie ustawiaj ciasteczka'
r = client.get('/motyw/morski/')
m = r.cookies['motyw']
assert m['httponly'], 'httponly=True'
assert m['samesite'] == 'Lax', 'samesite=Lax'
assertContains(client.get('/'), 'Motyw: morski')
client.cookies['motyw'] = '<script>'
assertContains(client.get('/'), 'Motyw: jasny')`, T('Lista <code>MOTYWY</code>; w <code>ustaw</code> sprawdź <code>motyw not in MOTYWY</code> → 400, w <code>set_cookie</code> dodaj <code>httponly=True, samesite=\'Lax\'</code>; w <code>start</code> zamień nieznaną wartość na „jasny”.', 'A <code>MOTYWY</code> list; in <code>ustaw</code> check <code>motyw not in MOTYWY</code> → 400, add <code>httponly=True, samesite=\'Lax\'</code> to <code>set_cookie</code>; in <code>start</code> replace an unknown value with “jasny”.'), { base: S12 }),
        SHELL(3, S12, c`from django.http import HttpResponse, HttpRequest
odp = HttpResponse()
odp.set_signed_cookie('rabat', '10')
wartosc = odp.cookies['rabat'].value
print(wartosc.startswith('10:'))
req = HttpRequest()
req.COOKIES['rabat'] = '50' + wartosc[2:]
print(req.get_signed_cookie('rabat', default='odrzucone'))`, ['True\nodrzucone', 'True\n50', 'False\n10', 'True\n10'], T('Podpisane ciasteczko to „wartość:podpis”. Zmiana wartości unieważnia podpis, więc <code>get_signed_cookie</code> zwraca default.', 'A signed cookie is “value:signature”. Changing the value invalidates the signature, so <code>get_signed_cookie</code> returns the default.')),
        QZ(3, T('Sklep zapisuje w ciasteczku <code>cena_koszyka=120</code> i na jej podstawie pobiera opłatę. Co jest nie tak?', 'A shop stores <code>cena_koszyka=120</code> in a cookie and charges based on it. What is wrong?'), [T('Klient może zmienić ciasteczko na cena_koszyka=1 – cenę zawsze licz na serwerze', 'The customer can change the cookie to cena_koszyka=1 – always compute the price on the server'), T('Ciasteczka nie obsługują liczb', 'Cookies do not support numbers'), T('Ciasteczko jest za duże', 'The cookie is too large'), T('Nic, ciasteczka są bezpieczne', 'Nothing, cookies are safe')], T('Dane, którym trzeba ufać, trzymaj w sesji albo bazie, a nie w ciasteczku.', 'Keep data you must trust in the session or database, not in a cookie.')),
      ],
    },
    {
      id: 'sesje', title: T('Sesje', 'Sessions'),
      theory: T(`<p><b>Sesja</b> trzyma dane użytkownika <b>na serwerze</b> (domyślnie w tabeli <code>django_session</code>). Przeglądarka dostaje tylko losowy identyfikator w ciasteczku <code>sessionid</code>.</p>
${PRE(`request.session['imie'] = 'Ola'                 # zapis (jak słownik)
request.session.get('imie', 'nieznajomy')       # odczyt z domyślną
request.session.pop('imie', None)               # usunięcie klucza
'imie' in request.session                       # sprawdzenie
request.session.flush()                         # usuń całą sesję (np. przy wylogowaniu)
request.session.set_expiry(3600)                # wygaśnięcie po godzinie bezczynności`)}
<ul><li>Sesję obsługuje <code>SessionMiddleware</code> i aplikacja <code>django.contrib.sessions</code> (są w nowym projekcie).</li>
<li>Wartości muszą dać się zapisać jako JSON: liczby, teksty, listy, słowniki (nie obiekty modeli – zapisuj ich <code>pk</code>).</li>
<li>Każdy użytkownik (przeglądarka) ma <b>własną</b> sesję.</li></ul>`,
      `<p>A <b>session</b> keeps user data <b>on the server</b> (by default in the <code>django_session</code> table). The browser gets only a random identifier in the <code>sessionid</code> cookie.</p>
${PRE(`request.session['imie'] = 'Ola'                 # writing (like a dict)
request.session.get('imie', 'nieznajomy')       # reading with a default
request.session.pop('imie', None)               # removing a key
'imie' in request.session                       # checking
request.session.flush()                         # delete the whole session (e.g. on logout)
request.session.set_expiry(3600)                # expire after an hour of inactivity`)}
<ul><li>Sessions are handled by <code>SessionMiddleware</code> and the <code>django.contrib.sessions</code> app (both are in a new project).</li>
<li>Values must be JSON-serializable: numbers, strings, lists, dicts (not model objects – store their <code>pk</code>).</li>
<li>Each user (browser) has their <b>own</b> session.</li></ul>`),
      ex: [EX(S12S, T('Odśwież stronę kilka razy – licznik rośnie. Zawartość sesji widać w DevTools.', 'Refresh the page a few times – the counter grows. The session contents show in DevTools.'), { req: ['/', '/', '/imie/Ola/', '/kto/'] })],
      tasks: [
        RESP(1, S12S, '/', ['200 Odwiedziny w tej sesji: 1', '200 Odwiedziny w tej sesji: 0', '200 Odwiedziny w tej sesji:', '500'], T('Nowa sesja: <code>get(\'licznik\', 0) + 1</code> = 1.', 'A new session: <code>get(\'licznik\', 0) + 1</code> = 1.')),
        SHELL(1, S12S, CL + c`for _ in range(3):
    r = c.get('/')
print(r.content.decode())`, ['Odwiedziny w tej sesji: 3', 'Odwiedziny w tej sesji: 1', 'Odwiedziny w tej sesji: 0', 'Odwiedziny w tej sesji: 4'], T('Ta sama przeglądarka (klient) – ta sama sesja; licznik rośnie.', 'The same browser (client) – the same session; the counter grows.')),
        SHELL(1, S12S, c`from django.test import Client
ola, jan = Client(), Client()
ola.get('/'); ola.get('/')
print(jan.get('/').content.decode())`, ['Odwiedziny w tej sesji: 1', 'Odwiedziny w tej sesji: 3', 'Odwiedziny w tej sesji: 2', 'Odwiedziny w tej sesji: 0'], T('Każdy klient ma osobną sesję (osobny sessionid).', 'Each client has its own session (its own sessionid).')),
        QZ(1, T('Co przeglądarka przechowuje przy sesji Django?', 'What does the browser store for a Django session?'), [T('Tylko identyfikator sesji w ciasteczku sessionid', 'Only the session ID in the sessionid cookie'), T('Wszystkie dane sesji', 'All session data'), T('Hasło użytkownika', 'The user’s password'), T('Nic', 'Nothing')], T('Dane są na serwerze, więc użytkownik ich nie zmieni.', 'The data is on the server, so the user cannot change it.')),
        QZ(1, T('Jak odczytać z sesji klucz <code>imie</code> z wartością domyślną „gość”?', 'How do you read the <code>imie</code> key from the session with the default “gość”?'), ["request.session.get('imie', 'gość')", "request.COOKIES['imie']", "session('imie', 'gość')", "request.GET.get('imie', 'gość')"], T('Sesja działa jak słownik.', 'The session works like a dict.')),
        SHELL(2, S12S, CL + c`c.get('/imie/Ola/')
c.get('/wyloguj/')
print(c.get('/kto/').content.decode())`, ['Cześć, nieznajomy!', 'Cześć, Ola!', 'Sesja wyczyszczona', 'Cześć, None!'], T('<code>flush()</code> usuwa całą sesję – imienia już nie ma.', '<code>flush()</code> deletes the whole session – the name is gone.')),
        SHELL(2, S12S, CL + c`c.get('/imie/Ola/')
print('sessionid' in c.cookies, 'Ola' in c.cookies['sessionid'].value)`, ['True False', 'True True', 'False False', 'False True'], T('Ciasteczko <code>sessionid</code> zawiera losowy klucz, a nie dane sesji.', 'The <code>sessionid</code> cookie holds a random key, not the session data.')),
        FILL(2, T('Uzupełnij widoki: zapamiętaj imię w sesji i odczytaj je.', 'Fill in the views: remember the name in the session and read it.'), { 'sklep/views.py': S12S_VIEWS.replace("    request.session['imie'] = imie", "    request.___['imie'] = imie").replace("request.session.get('imie', 'nieznajomy')", "request.session.___('imie', 'nieznajomy')") }, ['session', 'get'], T('<code>request.session[...] = ...</code> i <code>request.session.get(...)</code>.', '<code>request.session[...] = ...</code> and <code>request.session.get(...)</code>.'), { base: S12S, check: c`client.get('/imie/Jan/')
assertContains(client.get('/kto/'), 'Cześć, Jan!')` }),
        BUG(2, { 'sklep/views.py': S12S_VIEWS.replace("    licznik = request.session.get('licznik', 0) + 1\n    request.session['licznik'] = licznik", "    licznik = request.session.get('licznik', 0) + 1") }, 4, "    licznik = request.session.get('licznik', 0) + 1\n    request.session['licznik'] = licznik", T('Nowa wartość nie jest zapisywana z powrotem do sesji – licznik zawsze pokazuje 1.', 'The new value is not written back to the session – the counter always shows 1.'), { base: S12S, noerr: true, check: c`client.get('/')
assertContains(client.get('/'), 'Odwiedziny w tej sesji: 2')` }),
        BUG(2, { 'sklep/views.py': S12S_VIEWS.replace("    return HttpResponse(f\"Cześć, {request.session.get('imie', 'nieznajomy')}!\")", "    return HttpResponse(f\"Cześć, {request.session['imie']}!\")") }, 15, "    return HttpResponse(f\"Cześć, {request.session.get('imie', 'nieznajomy')}!\")", T('Gdy w sesji nie ma klucza, <code>session[\'imie\']</code> zgłasza KeyError. Użyj <code>get</code> z wartością domyślną.', 'When the key is not in the session, <code>session[\'imie\']</code> raises KeyError. Use <code>get</code> with a default.'), { base: S12S, path: '/kto/' }),
        DJ(3, T('Dodaj adres <code>ostatnie/&lt;str:nazwa&gt;/</code>: zapamiętuje w sesji listę ostatnio oglądanych produktów (najnowszy pierwszy, bez powtórzeń, najwyżej 3) i zwraca je oddzielone przecinkiem i spacją.', 'Add the address <code>ostatnie/&lt;str:nazwa&gt;/</code>: it stores in the session a list of recently viewed products (newest first, no repeats, at most 3) and returns them separated by comma and space.'),
          { 'sklep/views.py': S12S_VIEWS, 'sklep/urls.py': S12S['sklep/urls.py'] },
          { 'sklep/views.py': S12S_VIEWS + c`

def ostatnie(request, nazwa):
    lista = request.session.get('ostatnie', [])
    if nazwa in lista:
        lista.remove(nazwa)
    lista.insert(0, nazwa)
    request.session['ostatnie'] = lista[:3]
    return HttpResponse(', '.join(lista[:3]))
`, 'sklep/urls.py': URLS("path('', views.start)", "path('imie/<str:imie>/', views.imie)", "path('kto/', views.kto)", "path('wyloguj/', views.wyloguj)", "path('ostatnie/<str:nazwa>/', views.ostatnie)") },
          c`for n in ['kawa', 'herbata', 'kakao']:
    r = client.get(f'/ostatnie/{n}/')
assert r.content.decode() == 'kakao, herbata, kawa', r.content.decode()
assert client.get('/ostatnie/kawa/').content.decode() == 'kawa, kakao, herbata'
assert client.get('/ostatnie/yerba/').content.decode() == 'yerba, kawa, kakao'
from django.test import Client
assert Client().get('/ostatnie/mleko/').content.decode() == 'mleko', 'inny użytkownik ma własną listę'`, T('<code>lista = request.session.get(\'ostatnie\', [])</code>, usuń powtórkę, <code>insert(0, nazwa)</code>, zapisz <code>lista[:3]</code> z powrotem do sesji.', '<code>lista = request.session.get(\'ostatnie\', [])</code>, remove the repeat, <code>insert(0, nazwa)</code>, write <code>lista[:3]</code> back to the session.'), { base: S12S }),
        QZ(3, T('Dlaczego nie zapisuje się w sesji całego obiektu <code>Produkt</code>?', 'Why do you not store a whole <code>Produkt</code> object in the session?'), [T('Sesja jest zapisywana jako JSON – obiekt modelu się nie zserializuje; zapisuj pk i pobieraj obiekt z bazy', 'The session is saved as JSON – a model object will not serialize; store the pk and fetch the object from the database'), T('Bo sesja ma limit 10 znaków', 'Because the session is limited to 10 characters'), T('Bo obiekt zostanie usunięty z bazy', 'Because the object would be deleted from the database'), T('Bo to wolniejsze od ciasteczek', 'Because it is slower than cookies')], T('Do tego dane w bazie mogą się zmienić – kopia w sesji byłaby nieaktualna.', 'Also database data may change – a copy in the session would be stale.')),
        QZ(3, T('Kiedy wywołać <code>request.session.flush()</code>?', 'When should you call <code>request.session.flush()</code>?'), [T('Przy wylogowaniu – usuwa dane i zmienia klucz sesji', 'On logout – it deletes the data and changes the session key'), T('Przy każdym żądaniu', 'On every request'), T('Po zapisaniu danych do sesji', 'After saving data to the session'), T('Nigdy – sesje kasują się same', 'Never – sessions delete themselves')], T('<code>logout()</code> z django.contrib.auth robi flush za Ciebie.', '<code>logout()</code> from django.contrib.auth does the flush for you.')),
      ],
    },
    {
      id: 'koszyk', title: T('Koszyk, licznik i komunikaty', 'Cart, counter and messages'),
      theory: T(`<p>Koszyk sklepu to typowe dane w sesji: słownik <b>id produktu → liczba sztuk</b>. Ceny i nazwy pobierasz zawsze z bazy.</p>
${PRE(`@require_POST
def dodaj(request, pk):
    p = get_object_or_404(Produkt, pk=pk)
    dane = request.session.get('koszyk', {})
    dane[str(pk)] = dane.get(str(pk), 0) + 1   # klucze JSON to teksty!
    request.session['koszyk'] = dane           # przypisanie = sesja wie o zmianie
    messages.success(request, f'Dodano do koszyka: {p.nazwa}')
    return redirect('koszyk')`)}
<ul><li>Gdy zmieniasz zagnieżdżony obiekt bez przypisania (<code>request.session['koszyk']['1'] = 5</code>), Django tego nie zauważy – ustaw <code>request.session.modified = True</code>.</li>
<li><b>messages</b> trzymają komunikat (w sesji lub ciasteczku) do następnego wyświetlenia – idealne po przekierowaniu. Poziomy: <code>debug, info, success, warning, error</code>; w szablonie <code>{{ m.tags }}</code> daje nazwę poziomu.</li></ul>`,
      `<p>A shop cart is typical session data: a dict <b>product id → quantity</b>. Always take prices and names from the database.</p>
${PRE(`@require_POST
def dodaj(request, pk):
    p = get_object_or_404(Produkt, pk=pk)
    dane = request.session.get('koszyk', {})
    dane[str(pk)] = dane.get(str(pk), 0) + 1   # JSON keys are strings!
    request.session['koszyk'] = dane           # assignment = the session knows about the change
    messages.success(request, f'Dodano do koszyka: {p.nazwa}')
    return redirect('koszyk')`)}
<ul><li>When you change a nested object without assignment (<code>request.session['koszyk']['1'] = 5</code>), Django will not notice – set <code>request.session.modified = True</code>.</li>
<li><b>messages</b> keep a message (in the session or a cookie) until it is shown – ideal after a redirect. Levels: <code>debug, info, success, warning, error</code>; in a template <code>{{ m.tags }}</code> gives the level name.</li></ul>`),
      ex: [EX(S12K, T('Dodawaj produkty POST-em (Postman: /dodaj/1/) i oglądaj koszyk oraz sesję.', 'Add products with POST (Postman: /dodaj/1/) and watch the cart and the session.'), { req: ['/koszyk/'], db: S12K_DB, postman: true })],
      tasks: [
        RESP(1, S12K, '/koszyk/', ['200 Koszyk Pusto Razem: 0 zł', '200 Koszyk Razem: zł', '500', '404'], T('Pusta sesja – pusty słownik koszyka, suma 0.', 'An empty session – an empty cart dict, total 0.'), { db: S12K_DB }),
        SHELL(1, S12K, CL + c`c.post('/dodaj/1/'); c.post('/dodaj/1/'); c.post('/dodaj/2/')
print(c.session['koszyk'])`, ["{'1': 2, '2': 1}", "{1: 2, 2: 1}", "['1', '1', '2']", "{'1': 1, '2': 1}"], T('Klucze to teksty (JSON), wartości – liczba sztuk.', 'Keys are strings (JSON), values – quantities.'), { db: S12K_DB, show: ['sklep/views.py'] }),
        SHELL(1, S12K, CL + c`c.post('/dodaj/1/'); c.post('/dodaj/3/')
print(c.get('/koszyk/').content.decode().count('<li>'))`, ['2', '1', '3', '0'], T('Dwa różne produkty – dwie pozycje w koszyku.', 'Two different products – two cart items.'), { db: S12K_DB, show: ['sklep/views.py'] }),
        QZ(1, T('Dlaczego w koszyku w sesji trzymamy id produktu, a cenę bierzemy z bazy?', 'Why does the session cart store the product id and take the price from the database?'), [T('Cena może się zmienić, a dane w bazie są jedynym wiarygodnym źródłem', 'The price may change, and database data is the only trustworthy source'), T('Bo sesja nie przyjmuje liczb dziesiętnych', 'Because the session does not accept decimals'), T('Bo sesja jest u klienta', 'Because the session is on the client'), T('Bo tak jest szybciej', 'Because it is faster')], T('Zasada: w sesji – co i ile, w bazie – za ile.', 'The rule: in the session – what and how many, in the database – how much.')),
        QZ(1, T('Jaki komunikat utworzy <code>messages.warning(request, \'Mało sztuk\')</code> w szablonie z <code>class="{{ m.tags }}"</code>?', 'What does <code>messages.warning(request, \'Mało sztuk\')</code> produce in a template with <code>class="{{ m.tags }}"</code>?'), ['<p class="warning">Mało sztuk</p>', '<p class="">Mało sztuk</p>', '<p class="30">Mało sztuk</p>', '<p class="messages">Mało sztuk</p>'], T('<code>tags</code> to nazwa poziomu komunikatu.', '<code>tags</code> is the message level name.')),
        SHELL(2, S12K, CL + c`c.post('/dodaj/1/'); c.post('/dodaj/2/'); c.post('/dodaj/2/')
r = c.get('/koszyk/')
print(r.context['suma'])`, ['42.00', '30.00', '45.00', '3'], T('Kawa 18.00 + 2 × Herbata 12.00 = 42.00.', 'Kawa 18.00 + 2 × Herbata 12.00 = 42.00.'), { db: S12K_DB, show: ['sklep/views.py'] }),
        SHELL(2, S12K, CL + c`r = c.post('/dodaj/2/', follow=True)
print([str(m) for m in r.context['messages']])
print(len(list(c.get('/koszyk/').context['messages'])))`, ["['Dodano do koszyka: Herbata']\n0", "['Dodano do koszyka: Herbata']\n1", '[]\n0', "['Herbata']\n0"], T('Po przekierowaniu komunikat jest pokazany raz, a przy następnym wejściu już go nie ma.', 'After the redirect the message is shown once, and on the next visit it is gone.'), { db: S12K_DB, show: ['sklep/views.py'] }),
        FILL(2, T('Uzupełnij widok czyszczenia koszyka.', 'Fill in the cart-clearing view.'), { 'sklep/views.py': S12K_VIEWS.replace("    request.session.pop('koszyk', None)\n    messages.info(request, 'Koszyk jest pusty')", "    request.session.___('koszyk', None)\n    messages.___(request, 'Koszyk jest pusty')") }, ['pop', 'info'], T('<code>session.pop(klucz, None)</code> usuwa klucz bez błędu; komunikat <code>messages.info</code>.', '<code>session.pop(key, None)</code> removes the key without an error; the message is <code>messages.info</code>.'), { base: S12K, db: S12K_DB, check: c`client.post('/dodaj/1/')
r = client.post('/wyczysc/', follow=True)
assertContains(r, '<p class="info">Koszyk jest pusty</p>', html=True)
assertContains(r, 'Pusto')` }),
        BUG(2, { 'sklep/views.py': S12K_VIEWS.replace("    dane[str(pk)] = dane.get(str(pk), 0) + 1", "    dane[pk] = dane.get(pk, 0) + 1") }, 21, "    dane[str(pk)] = dane.get(str(pk), 0) + 1", T('Sesja zapisuje się jako JSON, a klucze JSON są tekstami – po zapisie <code>1</code> zamienia się w <code>\'1\'</code>, więc <code>dane.get(pk)</code> z liczbą nigdy go nie znajdzie i licznik się nie zwiększa.', 'The session is saved as JSON, and JSON keys are strings – after saving <code>1</code> becomes <code>\'1\'</code>, so <code>dane.get(pk)</code> with a number never finds it and the count does not grow.'), { base: S12K, db: S12K_DB, noerr: true, check: c`client.post('/dodaj/1/'); client.post('/dodaj/1/')
assertContains(client.get('/koszyk/'), 'Kawa × 2')` }),
        QZ(2, T('Widok robi <code>request.session[\'koszyk\'][\'1\'] = 5</code> i nic więcej. Co się stanie z koszykiem?', 'A view does <code>request.session[\'koszyk\'][\'1\'] = 5</code> and nothing more. What happens to the cart?'), [T('Zmiana może nie zostać zapisana – Django nie widzi zmian wewnątrz zagnieżdżonego słownika', 'The change may not be saved – Django does not see changes inside a nested dict'), T('Zapisze się zawsze', 'It is always saved'), T('Koszyk zostanie usunięty', 'The cart is deleted'), T('Błąd KeyError', 'A KeyError')], T('Pomaga <code>request.session.modified = True</code> albo ponowne przypisanie <code>request.session[\'koszyk\'] = dane</code>.', 'Fix it with <code>request.session.modified = True</code> or reassigning <code>request.session[\'koszyk\'] = dane</code>.')),
        DJ(3, T('Dodaj akcję <code>usun/&lt;pk&gt;/</code> (POST, nazwa <code>usun</code>), która zmniejsza liczbę sztuk produktu o 1, a przy 0 usuwa pozycję. Zmieniaj słownik w sesji <b>bez</b> ponownego przypisania – ustaw <code>request.session.modified = True</code>. Gdy produktu nie ma w koszyku – <code>messages.warning</code> „Tego produktu nie ma w koszyku”.', 'Add an action <code>usun/&lt;pk&gt;/</code> (POST, name <code>usun</code>) that lowers the product quantity by 1 and removes the item at 0. Change the dict in the session <b>without</b> reassigning – set <code>request.session.modified = True</code>. When the product is not in the cart – <code>messages.warning</code> “Tego produktu nie ma w koszyku”.'),
          { 'sklep/views.py': S12K_VIEWS, 'sklep/urls.py': S12K['sklep/urls.py'] },
          { 'sklep/views.py': S12K_VIEWS + c`

@require_POST
def usun(request, pk):
    dane = request.session.setdefault('koszyk', {})
    k = str(pk)
    if k not in dane:
        messages.warning(request, 'Tego produktu nie ma w koszyku')
        return redirect('koszyk')
    dane[k] -= 1
    if dane[k] <= 0:
        del dane[k]
    request.session.modified = True
    return redirect('koszyk')
`, 'sklep/urls.py': URLS("path('koszyk/', views.koszyk, name='koszyk')", "path('dodaj/<int:pk>/', views.dodaj, name='dodaj')", "path('wyczysc/', views.wyczysc, name='wyczysc')", "path('usun/<int:pk>/', views.usun, name='usun')") },
          c`client.post('/dodaj/1/'); client.post('/dodaj/1/'); client.post('/dodaj/2/')
assertRedirects(client.post('/usun/1/'), '/koszyk/', fetch_redirect_response=False)
assert client.session['koszyk'] == {'1': 1, '2': 1}, client.session['koszyk']
client.post('/usun/1/')
assert client.session['koszyk'] == {'2': 1}, client.session['koszyk']
r = client.post('/usun/3/', follow=True)
assertContains(r, '<p class="warning">Tego produktu nie ma w koszyku</p>', html=True)
assert client.get('/usun/2/').status_code == 405
assert 'modified' in read('sklep/views.py')`, T('Pobierz słownik z sesji, zmień <code>dane[k] -= 1</code>, przy 0 <code>del dane[k]</code>, na koniec <code>request.session.modified = True</code>.', 'Get the dict from the session, change <code>dane[k] -= 1</code>, at 0 <code>del dane[k]</code>, finally <code>request.session.modified = True</code>.'), { base: S12K, db: S12K_DB }),
        DJ(3, T('Dodaj licznik produktów w koszyku widoczny na każdej stronie: <b>procesor kontekstu</b> <code>sklep.context_processors.koszyk</code> zwracający <code>{\'w_koszyku\': N}</code> (suma sztuk), dopisany do <code>TEMPLATES</code> w settings.py. W szablonie koszyka wyświetl „W koszyku: N”.', 'Add a cart item counter visible on every page: a <b>context processor</b> <code>sklep.context_processors.koszyk</code> returning <code>{\'w_koszyku\': N}</code> (total quantity), added to <code>TEMPLATES</code> in settings.py. In the cart template show “W koszyku: N”.'),
          { 'sklep/context_processors.py': '', 'projekt/settings.py': SETTINGS(['sklep']), 'sklep/templates/sklep/koszyk.html': S12K_TPL },
          { 'sklep/context_processors.py': c`def koszyk(request):
    dane = request.session.get('koszyk', {})
    return {'w_koszyku': sum(dane.values())}
`, 'projekt/settings.py': SETTINGS(['sklep']).replace("                'django.contrib.messages.context_processors.messages',\n", "                'django.contrib.messages.context_processors.messages',\n                'sklep.context_processors.koszyk',\n"), 'sklep/templates/sklep/koszyk.html': S12K_TPL + '<p>W koszyku: {{ w_koszyku }}</p>\n' },
          c`assertContains(client.get('/koszyk/'), 'W koszyku: 0')
client.post('/dodaj/1/'); client.post('/dodaj/1/'); client.post('/dodaj/3/')
assertContains(client.get('/koszyk/'), 'W koszyku: 3')
from django.conf import settings
assert 'sklep.context_processors.koszyk' in settings.TEMPLATES[0]['OPTIONS']['context_processors']
assert 'w_koszyku' not in read('sklep/views.py'), 'licznik ma pochodzić z procesora kontekstu, nie z widoku'`, T('Funkcja <code>koszyk(request)</code> zwraca słownik; jej ścieżkę <code>\'sklep.context_processors.koszyk\'</code> dopisz do listy <code>context_processors</code>.', 'The <code>koszyk(request)</code> function returns a dict; add its path <code>\'sklep.context_processors.koszyk\'</code> to the <code>context_processors</code> list.'), { base: S12K, db: S12K_DB }),
        SHELL(3, S12K, c`from django.test import Client
c = Client()
c.post('/dodaj/1/')
s = c.session
s['koszyk']['1'] = 99
print(c.session['koszyk'])`, ["{'1': 1}", "{'1': 99}", '{}', "{'1': 100}"], T('<code>c.session</code> daje kopię sesji. Zmiana bez <code>save()</code> nie trafia do bazy – podobnie w widoku zmiana zagnieżdżona bez <code>modified = True</code>.', '<code>c.session</code> gives a copy of the session. A change without <code>save()</code> does not reach the database – just like a nested change in a view without <code>modified = True</code>.'), { db: S12K_DB, show: ['sklep/views.py'] }),
        QZ(3, T('Gdzie domyślnie framework <code>messages</code> trzyma komunikaty między żądaniami?', 'Where does the <code>messages</code> framework keep messages between requests by default?'), [T('W ciasteczku, a gdy się nie zmieści – w sesji (FallbackStorage)', 'In a cookie, and when it does not fit – in the session (FallbackStorage)'), T('W bazie w osobnej tabeli', 'In a separate database table'), T('W pamięci serwera', 'In server memory'), T('W adresie URL', 'In the URL')], T('Dlatego komunikat przetrwa przekierowanie, a po wyświetleniu znika.', 'That is why a message survives a redirect and disappears after being shown.')),
      ],
    },
  ],
});
