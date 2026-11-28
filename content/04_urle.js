// Dział 4: URL-e – path i konwertery, include i przestrzenie nazw, name, reverse, {% url %}
const U4V = VIEWS(c`def lista(request):
    return HttpResponse('Wszystkie zgłoszenia')


def szczegoly(request, numer):
    return HttpResponse(f'Zgłoszenie {numer} ({type(numer).__name__})')


def kategoria(request, nazwa):
    return HttpResponse(f'Kategoria: {nazwa}')


def plik(request, sciezka):
    return HttpResponse(f'Plik: {sciezka}')


def rok(request, rok, miesiac):
    return HttpResponse(f'Archiwum {miesiac:02d}/{rok}')
`);
const U4 = APP('helpdesk', U4V, URLS("path('', views.lista)", "path('zgloszenie/<int:numer>/', views.szczegoly)", "path('kategoria/<slug:nazwa>/', views.kategoria)", "path('pliki/<path:sciezka>', views.plik)", "path('archiwum/<int:rok>/<int:miesiac>/', views.rok)"));

const U4N = APP('helpdesk', c`from django.http import HttpResponse
from django.shortcuts import redirect
from django.urls import reverse


def lista(request):
    adres = reverse('helpdesk:szczegoly', args=[5])
    return HttpResponse(f'Link do zgłoszenia 5: {adres}')


def szczegoly(request, numer):
    return HttpResponse(f'Zgłoszenie {numer}')


def nowe(request):
    return redirect('helpdesk:szczegoly', numer=42)
`, c`from django.urls import path
from . import views

app_name = 'helpdesk'

urlpatterns = [
    path('', views.lista, name='lista'),
    path('zgloszenie/<int:numer>/', views.szczegoly, name='szczegoly'),
    path('nowe/', views.nowe, name='nowe'),
]
`, {}, { prefix: { helpdesk: 'pomoc/' } });

const U4T = Object.assign({}, U4N, {
  'helpdesk/views.py': c`from django.shortcuts import render


def lista(request):
    zgloszenia = [3, 7, 12]
    return render(request, 'helpdesk/lista.html', {'zgloszenia': zgloszenia})


def szczegoly(request, numer):
    return render(request, 'helpdesk/lista.html', {'zgloszenia': [numer]})


def nowe(request):
    return render(request, 'helpdesk/lista.html', {'zgloszenia': []})
`,
  'helpdesk/templates/helpdesk/lista.html': c`<h1>Zgłoszenia</h1>
<ul>
{% for z in zgloszenia %}
  <li><a href="{% url 'helpdesk:szczegoly' z %}">Zgłoszenie {{ z }}</a></li>
{% endfor %}
</ul>
<a href="{% url 'helpdesk:nowe' %}">Nowe zgłoszenie</a>
`,
});

CH({
  id: '04', icon: { informatyk: '🧭', lekarz: '🗺️', sprzedawca: '🧭' },
  name: { neutral: T('Adresy URL', 'URLs'), informatyk: T('Routing sieci', 'Network routing'), lekarz: T('Mapa szpitala', 'Hospital map'), sprzedawca: T('Alejki sklepu', 'Shop aisles') },
  topic: T('path i konwertery (int, str, slug, path), include, app_name i przestrzenie nazw, name, reverse, redirect po nazwie, {% url %}', 'path and converters (int, str, slug, path), include, app_name and namespaces, name, reverse, redirect by name, {% url %}'),
  outcomes: T('Zarządza adresami URL w Django: projektuje wzorce z parametrami, dzieli je między aplikacje i buduje adresy po nazwie.', 'Manages URLs in Django: designs patterns with parameters, splits them between apps and builds addresses by name.'),
  lessons: [
    {
      id: 'path', title: T('path i konwertery', 'path and converters'),
      theory: T(`<p>Wzorzec adresu zapisujesz w <code>path(trasa, widok, name=...)</code>. Fragmenty w nawiasach ostrych to <b>parametry</b> przekazywane do widoku:</p>
${PRE(`urlpatterns = [
    path('', views.lista),
    path('zgloszenie/<int:numer>/', views.szczegoly),          # tylko cyfry → int
    path('kategoria/<slug:nazwa>/', views.kategoria),            # litery, cyfry, - i _
    path('pliki/<path:sciezka>', views.plik),                    # także ukośniki
    path('archiwum/<int:rok>/<int:miesiac>/', views.rok),        # kilka parametrów
]

def szczegoly(request, numer):      # nazwa argumentu = nazwa z <...>
    ...`)}
<ul><li><code>str</code> (domyślny) – wszystko oprócz <code>/</code>; <code>int</code> – cyfry, do widoku trafia liczba; <code>slug</code> – <code>[-a-zA-Z0-9_]</code>; <code>path</code> – razem z <code>/</code>; <code>uuid</code> – identyfikator UUID.</li>
<li>Trasa <b>nie zaczyna się</b> od <code>/</code>, a zwykle kończy się <code>/</code>.</li>
<li>Gdy adres nie pasuje do konwertera (np. <code>/zgloszenie/abc/</code>), Django szuka dalej, a w końcu zwraca 404.</li></ul>`,
      `<p>You write an address pattern with <code>path(route, view, name=...)</code>. Parts in angle brackets are <b>parameters</b> passed to the view:</p>
${PRE(`urlpatterns = [
    path('', views.lista),
    path('zgloszenie/<int:numer>/', views.szczegoly),          # digits only → int
    path('kategoria/<slug:nazwa>/', views.kategoria),            # letters, digits, - and _
    path('pliki/<path:sciezka>', views.plik),                    # slashes too
    path('archiwum/<int:rok>/<int:miesiac>/', views.rok),        # several parameters
]

def szczegoly(request, numer):      # argument name = name inside <...>
    ...`)}
<ul><li><code>str</code> (default) – anything except <code>/</code>; <code>int</code> – digits, the view gets a number; <code>slug</code> – <code>[-a-zA-Z0-9_]</code>; <code>path</code> – including <code>/</code>; <code>uuid</code> – a UUID identifier.</li>
<li>A route <b>does not start</b> with <code>/</code> and usually ends with <code>/</code>.</li>
<li>When an address does not fit the converter (e.g. <code>/zgloszenie/abc/</code>), Django keeps looking and finally returns 404.</li></ul>`),
      ex: [EX(U4, T('Konwertery w akcji – zobacz typ parametru.', 'Converters in action – see the parameter type.'), { req: ['/zgloszenie/7/', '/kategoria/drukarki-laserowe/', '/pliki/raporty/2026/marzec.pdf', '/archiwum/2026/3/'] })],
      tasks: [
        RESP(1, U4, '/zgloszenie/7/', ['200 Zgłoszenie 7 (int)', '200 Zgłoszenie 7 (str)', '200 Zgłoszenie numer (int)', '404'], T('Konwerter <code>int</code> zamienia „7” na liczbę 7, więc typ to int.', 'The <code>int</code> converter turns “7” into the number 7, so the type is int.')),
        QZ(1, T('Który konwerter dopasuje także ukośniki, np. <code>raporty/2026/plik.pdf</code>?', 'Which converter also matches slashes, e.g. <code>raporty/2026/plik.pdf</code>?'), ['path', 'str', 'slug', 'int'], T('<code>path</code> to <code>str</code> razem z ukośnikami.', '<code>path</code> is <code>str</code> including slashes.')),
        QZ(1, T('Jak nazywa się argument widoku dla wzorca <code>\'pacjent/&lt;int:pk&gt;/\'</code>?', 'What is the view argument called for the pattern <code>\'pacjent/&lt;int:pk&gt;/\'</code>?'), ['pk', 'int', 'pacjent', 'id'], T('Nazwa po dwukropku staje się nazwą argumentu: <code>def widok(request, pk)</code>.', 'The name after the colon becomes the argument name: <code>def view(request, pk)</code>.')),
        RESP(1, U4, '/kategoria/drukarki-laserowe/', ['200 Kategoria: drukarki-laserowe', '404', '200 Kategoria: drukarki laserowe', '200 Kategoria: nazwa'], T('Slug to litery, cyfry, myślniki i podkreślenia – pasuje.', 'A slug is letters, digits, hyphens and underscores – it matches.')),
        QZ(1, T('Który wzorzec jest zapisany poprawnie?', 'Which pattern is written correctly?'), ["path('produkt/<int:id>/', views.produkt)", "path('/produkt/<int:id>/', views.produkt)", "path('produkt/{id}/', views.produkt)", "path('produkt/:id/', views.produkt)"], T('Bez ukośnika na początku, parametr w <code>&lt;typ:nazwa&gt;</code>.', 'No leading slash, the parameter in <code>&lt;type:name&gt;</code>.')),
        RESP(2, U4, '/pliki/raporty/2026/marzec.pdf', ['200 Plik: raporty/2026/marzec.pdf', '404', '200 Plik: marzec.pdf', '200 Plik: raporty'], T('Konwerter <code>path</code> łapie całą resztę adresu, razem z ukośnikami.', 'The <code>path</code> converter catches the whole rest of the address, slashes included.')),
        RESP(2, U4, '/archiwum/2026/3/', ['200 Archiwum 03/2026', '200 Archiwum 3/2026', '200 Archiwum 2026/03', '404'], T('<code>{miesiac:02d}</code> dopisuje zero z przodu do dwóch cyfr – działa, bo miesiac jest liczbą.', '<code>{miesiac:02d}</code> pads with a leading zero to two digits – works because miesiac is a number.')),
        RESP(2, U4, '/kategoria/drukarki laserowe/', ['404', '200 Kategoria: drukarki laserowe', '200 Kategoria: drukarki', '500'], T('Spacja nie należy do znaków sluga, więc wzorzec nie pasuje i nic innego też – 404.', 'A space is not a slug character, so the pattern does not match and nothing else does – 404.')),
        BUG(2, { 'helpdesk/urls.py': URLS("path('', views.lista)", "path('zgloszenie/<int:nr>/', views.szczegoly)", "path('kategoria/<slug:nazwa>/', views.kategoria)") }, 5, "    path('zgloszenie/<int:numer>/', views.szczegoly),", T('Widok ma argument <code>numer</code>, a wzorzec przekazuje <code>nr</code> – Python zgłasza TypeError o nieoczekiwanym argumencie.', 'The view has a <code>numer</code> argument, but the pattern passes <code>nr</code> – Python raises a TypeError about an unexpected argument.'), { base: U4, path: '/zgloszenie/1/', cause: true }),
        FILL(2, T('Uzupełnij wzorzec tak, by <code>/produkt/12/</code> trafiało do widoku <code>produkt(request, id)</code> z liczbą.', 'Complete the pattern so <code>/produkt/12/</code> reaches the view <code>produkt(request, id)</code> with a number.'), { 'sklep/urls.py': c`from django.urls import path
from . import views

urlpatterns = [
    path('produkt/<___:___>/', views.produkt),
]
` }, ['int', 'id'], T('Typ i nazwa: <code>&lt;int:id&gt;</code>.', 'Type and name: <code>&lt;int:id&gt;</code>.'), { base: APP('sklep', VIEWS(c`def produkt(request, id):
    return HttpResponse(f'Produkt {id + 1000}')
`), ''), check: c`assertContains(client.get('/produkt/12/'), 'Produkt 1012')` }),
        DJ(3, T('Dodaj adres <code>/zgloszenie/&lt;numer&gt;/&lt;akcja&gt;/</code> (akcja jako slug) obsługiwany przez widok <code>akcja</code>, który dla <code>/zgloszenie/7/zamknij/</code> zwraca „zamknij zgłoszenie 7”.', 'Add the address <code>/zgloszenie/&lt;numer&gt;/&lt;akcja&gt;/</code> (the action as a slug) handled by an <code>akcja</code> view that returns “zamknij zgłoszenie 7” for <code>/zgloszenie/7/zamknij/</code>.'),
          { 'helpdesk/views.py': U4V, 'helpdesk/urls.py': U4['helpdesk/urls.py'] },
          { 'helpdesk/views.py': U4V + c`

def akcja(request, numer, akcja):
    return HttpResponse(f'{akcja} zgłoszenie {numer}')
`, 'helpdesk/urls.py': U4['helpdesk/urls.py'].replace("    path('kategoria/", "    path('zgloszenie/<int:numer>/<slug:akcja>/', views.akcja),\n    path('kategoria/") },
          c`assertContains(client.get('/zgloszenie/7/zamknij/'), 'zamknij zgłoszenie 7')
assertContains(client.get('/zgloszenie/12/przypisz/'), 'przypisz zgłoszenie 12')
assert client.get('/zgloszenie/x/zamknij/').status_code == 404, 'numer ma być liczbą (int)'`, T('Dwa parametry: <code>\'zgloszenie/&lt;int:numer&gt;/&lt;slug:akcja&gt;/\'</code>, widok <code>def akcja(request, numer, akcja)</code>.', 'Two parameters: <code>\'zgloszenie/&lt;int:numer&gt;/&lt;slug:akcja&gt;/\'</code>, view <code>def akcja(request, numer, akcja)</code>.'), { base: U4 }),
        QZ(3, T('Przy wzorcach <code>path(\'&lt;str:x&gt;/\', views.a)</code> i <code>path(\'&lt;int:y&gt;/\', views.b)</code> (w tej kolejności) który widok obsłuży <code>/5/</code>?', 'With the patterns <code>path(\'&lt;str:x&gt;/\', views.a)</code> and <code>path(\'&lt;int:y&gt;/\', views.b)</code> (in this order), which view handles <code>/5/</code>?'), [T('a – str też pasuje do „5”', 'a – str also matches “5”'), T('b – int jest dokładniejszy', 'b – int is more specific'), T('błąd – dwa pasujące wzorce', 'an error – two matching patterns'), T('żaden – 404', 'neither – 404')], T('Pierwszy pasujący wygrywa, a <code>str</code> pasuje do cyfr. Dokładniejsze wzorce wpisuj wyżej.', 'The first match wins, and <code>str</code> matches digits. Put more specific patterns higher.')),
        DJ(3, T('Widok <code>rok</code> ma zwracać 404 (przez <code>Http404</code>) dla miesiąca spoza zakresu 1–12.', 'The <code>rok</code> view must return 404 (via <code>Http404</code>) for a month outside 1–12.'),
          { 'helpdesk/views.py': U4V },
          { 'helpdesk/views.py': U4V.replace('from django.http import HttpResponse', 'from django.http import HttpResponse, Http404').replace("def rok(request, rok, miesiac):\n", "def rok(request, rok, miesiac):\n    if not 1 <= miesiac <= 12:\n        raise Http404('Zły miesiąc')\n") },
          c`assertContains(client.get('/archiwum/2026/3/'), 'Archiwum 03/2026')
assert client.get('/archiwum/2026/13/').status_code == 404, 'miesiąc 13 powinien dać 404'
assert client.get('/archiwum/2026/0/').status_code == 404, 'miesiąc 0 powinien dać 404'`, T('Sprawdź <code>if not 1 &lt;= miesiac &lt;= 12: raise Http404(...)</code>.', 'Check <code>if not 1 &lt;= miesiac &lt;= 12: raise Http404(...)</code>.'), { base: U4 }),
      ],
    },
    {
      id: 'include', title: T('include i przestrzenie nazw', 'include and namespaces'),
      theory: T(`<p>Każda aplikacja ma własne <code>urls.py</code>, a projekt dołącza je przez <code>include</code> z <b>prefiksem</b>:</p>
${PRE(`# projekt/urls.py
urlpatterns = [
    path('admin/', admin.site.urls),
    path('pomoc/', include('helpdesk.urls')),     # /pomoc/... → helpdesk
    path('sklep/', include('sklep.urls')),        # /sklep/... → sklep
]

# helpdesk/urls.py
app_name = 'helpdesk'                     # przestrzeń nazw
urlpatterns = [
    path('', views.lista, name='lista'),                               # /pomoc/
    path('zgloszenie/<int:numer>/', views.szczegoly, name='szczegoly'),  # /pomoc/zgloszenie/5/
]`)}
<ul><li>Prefiks z projektu i trasa z aplikacji są <b>sklejane</b>: <code>'pomoc/' + 'zgloszenie/5/'</code>.</li>
<li><code>app_name</code> tworzy <b>przestrzeń nazw</b> – dwie aplikacje mogą mieć adres o nazwie <code>lista</code>, a rozróżnisz je jako <code>helpdesk:lista</code> i <code>sklep:lista</code>.</li>
<li>Prefiks możesz zmienić w jednym miejscu, a linki budowane po nazwie (następna lekcja) dalej działają.</li></ul>`,
      `<p>Each app has its own <code>urls.py</code>, and the project attaches them with <code>include</code> and a <b>prefix</b>:</p>
${PRE(`# projekt/urls.py
urlpatterns = [
    path('admin/', admin.site.urls),
    path('pomoc/', include('helpdesk.urls')),     # /pomoc/... → helpdesk
    path('sklep/', include('sklep.urls')),        # /sklep/... → sklep
]

# helpdesk/urls.py
app_name = 'helpdesk'                     # the namespace
urlpatterns = [
    path('', views.lista, name='lista'),                               # /pomoc/
    path('zgloszenie/<int:numer>/', views.szczegoly, name='szczegoly'),  # /pomoc/zgloszenie/5/
]`)}
<ul><li>The project prefix and the app route are <b>joined</b>: <code>'pomoc/' + 'zgloszenie/5/'</code>.</li>
<li><code>app_name</code> creates a <b>namespace</b> – two apps can have an address named <code>lista</code>, and you tell them apart as <code>helpdesk:lista</code> and <code>sklep:lista</code>.</li>
<li>You can change the prefix in one place, and links built by name (next lesson) keep working.</li></ul>`),
      ex: [EX(U4N, T('Aplikacja helpdesk pod prefiksem /pomoc/.', 'The helpdesk app under the /pomoc/ prefix.'), { req: ['/pomoc/', '/pomoc/zgloszenie/5/'] })],
      tasks: [
        RESP(1, U4N, '/pomoc/zgloszenie/5/', ['200 Zgłoszenie 5', '404', '200 Link do zgłoszenia 5: /pomoc/zgloszenie/5/', '302'], T('<code>pomoc/</code> + <code>zgloszenie/&lt;int:numer&gt;/</code> = /pomoc/zgloszenie/5/.', '<code>pomoc/</code> + <code>zgloszenie/&lt;int:numer&gt;/</code> = /pomoc/zgloszenie/5/.')),
        RESP(1, U4N, '/zgloszenie/5/', ['404', '200 Zgłoszenie 5', '302', '500'], T('Bez prefiksu <code>pomoc/</code> żaden wzorzec nie pasuje.', 'Without the <code>pomoc/</code> prefix no pattern matches.')),
        QZ(1, T('Co ustawia zmienna <code>app_name</code> w urls.py aplikacji?', 'What does the <code>app_name</code> variable in an app’s urls.py set?'), [T('Przestrzeń nazw adresów (np. helpdesk:lista)', 'The URL namespace (e.g. helpdesk:lista)'), T('Nazwę aplikacji w INSTALLED_APPS', 'The app name in INSTALLED_APPS'), T('Tytuł strony', 'The page title'), T('Prefiks adresu', 'The address prefix')], T('Prefiks ustala projekt w <code>include</code>; <code>app_name</code> grupuje nazwy adresów.', 'The prefix is set by the project in <code>include</code>; <code>app_name</code> groups the address names.')),
        QZ(1, T('Pod jakim adresem działa wzorzec <code>path(\'cennik/\', ...)</code> z aplikacji dołączonej przez <code>path(\'sklep/\', include(\'sklep.urls\'))</code>?', 'At which address does the pattern <code>path(\'cennik/\', ...)</code> from an app attached with <code>path(\'sklep/\', include(\'sklep.urls\'))</code> work?'), ['/sklep/cennik/', '/cennik/', '/cennik/sklep/', '/sklep.urls/cennik/'], T('Prefiks i trasa są sklejane w kolejności: projekt, potem aplikacja.', 'The prefix and the route are joined in order: the project, then the app.')),
        QZ(1, T('Ile razy może wystąpić <code>include</code> w głównym urls.py?', 'How many times can <code>include</code> appear in the main urls.py?'), [T('Dowolnie wiele – raz dla każdej aplikacji', 'Any number – once per app'), T('Tylko raz', 'Only once'), T('Tylko dwa razy (admin i aplikacja)', 'Only twice (admin and the app)'), T('Ani razu – adresy wpisuje się tylko w projekcie', 'Never – addresses go only in the project')], T('Każda aplikacja może mieć własny prefiks i swój urls.py.', 'Each app can have its own prefix and its own urls.py.')),
        FILL(2, T('Uzupełnij: adresy aplikacji <code>helpdesk</code> mają działać pod <code>/pomoc/</code>.', 'Fill in: the <code>helpdesk</code> app addresses must work under <code>/pomoc/</code>.'), { 'projekt/urls.py': c`from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('___', include('___')),
]
` }, ['pomoc/', 'helpdesk.urls'], T('Prefiks kończy się ukośnikiem, a include dostaje ścieżkę modułu <code>helpdesk.urls</code>.', 'The prefix ends with a slash, and include gets the module path <code>helpdesk.urls</code>.'), { base: U4N, check: c`assertContains(client.get('/pomoc/zgloszenie/3/'), 'Zgłoszenie 3')` }),
        BUG(2, { 'projekt/urls.py': c`from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('pomoc/', include(helpdesk.urls)),
]
` }, 5, "    path('pomoc/', include('helpdesk.urls')),", T('Nazwę modułu podajemy jako tekst w cudzysłowie – bez niego Python szuka zmiennej <code>helpdesk</code>.', 'The module name is given as a quoted string – without quotes Python looks for a <code>helpdesk</code> variable.'), { base: U4N }),
        RESP(2, Object.assign({}, U4N, { 'projekt/urls.py': U4N['projekt/urls.py'].replace("path('pomoc/', include('helpdesk.urls'))", "path('it/pomoc/', include('helpdesk.urls'))") }), '/it/pomoc/zgloszenie/9/', ['200 Zgłoszenie 9', '404', '200 Link do zgłoszenia 5: /it/pomoc/zgloszenie/5/', '302'], T('Prefiks może mieć kilka części – liczy się sklejony adres.', 'A prefix may have several parts – what counts is the joined address.')),
        QZ(2, T('Dwie aplikacje mają adres o nazwie <code>lista</code>. Jak odróżnić je w <code>reverse</code>?', 'Two apps have an address named <code>lista</code>. How do you tell them apart in <code>reverse</code>?'), ["reverse('sklep:lista') i reverse('helpdesk:lista')", "reverse('lista', app='sklep')", "reverse('sklep.lista')", T('Nie da się – nazwy muszą być różne', 'You cannot – names must be different')], T('Przestrzeń nazw (app_name) + dwukropek + nazwa adresu.', 'Namespace (app_name) + colon + address name.')),
        BUG(2, { 'helpdesk/urls.py': U4N['helpdesk/urls.py'].replace("    path('zgloszenie/<int:numer>/', views.szczegoly, name='szczegoly'),\n", "    path('zgloszenie/<int:numer>/', views.szczegoly, name='szczegoly')\n") }, 7, "    path('zgloszenie/<int:numer>/', views.szczegoly, name='szczegoly'),", T('Między elementami listy musi być przecinek – bez niego Python widzi wywołanie <code>path(...)(...)</code> albo błąd składni.', 'There must be a comma between list items – without it Python sees a syntax error.'), { base: U4N }),
        DJ(3, T('Projekt ma aplikację <code>helpdesk</code> pod <code>/pomoc/</code>. Przenieś ją pod <code>/serwis/</code>, a pod starym adresem <code>/pomoc/</code> zostaw przekierowanie 301 na <code>/serwis/</code> (użyj <code>RedirectView</code> albo własnego widoku).', 'The project has the <code>helpdesk</code> app under <code>/pomoc/</code>. Move it to <code>/serwis/</code>, and at the old <code>/pomoc/</code> leave a 301 redirect to <code>/serwis/</code> (use <code>RedirectView</code> or your own view).'),
          { 'projekt/urls.py': U4N['projekt/urls.py'] },
          { 'projekt/urls.py': c`from django.contrib import admin
from django.urls import path, include
from django.views.generic import RedirectView

urlpatterns = [
    path('admin/', admin.site.urls),
    path('pomoc/', RedirectView.as_view(url='/serwis/', permanent=True)),
    path('serwis/', include('helpdesk.urls')),
]
` },
          c`assertContains(client.get('/serwis/zgloszenie/4/'), 'Zgłoszenie 4')
r = client.get('/pomoc/')
assert r.status_code == 301, f'/pomoc/ zwraca {r.status_code}, a powinno 301'
assert r['Location'] == '/serwis/', r['Location']`, T('<code>path(\'pomoc/\', RedirectView.as_view(url=\'/serwis/\', permanent=True))</code> i zmiana prefiksu include.', '<code>path(\'pomoc/\', RedirectView.as_view(url=\'/serwis/\', permanent=True))</code> and change the include prefix.'), { base: U4N }),
        QZ(3, T('Dlaczego warto trzymać adresy każdej aplikacji w jej własnym urls.py?', 'Why keep each app’s addresses in its own urls.py?'), [T('Aplikację można przenieść do innego projektu i podpiąć pod dowolny prefiks', 'The app can be moved to another project and attached under any prefix'), T('Bo Django nie pozwala na więcej niż 10 adresów w jednym pliku', 'Because Django allows at most 10 addresses in one file'), T('Bo wtedy strona działa szybciej', 'Because then the site is faster'), T('Bo admin wymaga osobnych plików', 'Because the admin requires separate files')], T('Aplikacje Django są modułami wielokrotnego użytku – adresy też.', 'Django apps are reusable modules – their addresses too.')),
        RESP(3, U4N, '/pomoc/', ['200 Link do zgłoszenia 5: /pomoc/zgloszenie/5/', '200 Link do zgłoszenia 5: zgloszenie/5/', '200 Link do zgłoszenia 5: /zgloszenie/5/', '404'], T('<code>reverse</code> zwraca pełny adres – razem z prefiksem z projektu.', '<code>reverse</code> returns the full address – including the project prefix.')),
      ],
    },
    {
      id: 'reverse', title: T('name, reverse i {% url %}', 'name, reverse and {% url %}'),
      theory: T(`<p>Adresów nie wpisujemy na sztywno – budujemy je z <b>nazwy</b>. Gdy zmienisz trasę w urls.py, linki zmienią się same.</p>
${PRE(`# urls.py
path('zgloszenie/<int:numer>/', views.szczegoly, name='szczegoly'),

# w Pythonie
from django.urls import reverse
reverse('helpdesk:szczegoly', args=[5])            # '/pomoc/zgloszenie/5/'
reverse('helpdesk:szczegoly', kwargs={'numer': 5})  # to samo

# przekierowanie po nazwie
return redirect('helpdesk:szczegoly', numer=42)

# w szablonie
<a href="{% url 'helpdesk:szczegoly' z %}">Zgłoszenie {{ z }}</a>`)}
<p>Gdy nazwa nie istnieje albo brakuje argumentu, Django zgłasza <code>NoReverseMatch</code> – w szablonie pokaże linię z <code>{% url %}</code>.</p>`,
      `<p>We do not hard-code addresses – we build them from a <b>name</b>. When you change a route in urls.py, the links change by themselves.</p>
${PRE(`# urls.py
path('zgloszenie/<int:numer>/', views.szczegoly, name='szczegoly'),

# in Python
from django.urls import reverse
reverse('helpdesk:szczegoly', args=[5])            # '/pomoc/zgloszenie/5/'
reverse('helpdesk:szczegoly', kwargs={'numer': 5})  # the same

# redirect by name
return redirect('helpdesk:szczegoly', numer=42)

# in a template
<a href="{% url 'helpdesk:szczegoly' z %}">Zgłoszenie {{ z }}</a>`)}
<p>When a name does not exist or an argument is missing, Django raises <code>NoReverseMatch</code> – in a template it points to the line with <code>{% url %}</code>.</p>`),
      ex: [EX(U4T, T('Linki w szablonie z {% url %} – kliknij je w przeglądarce.', 'Links in a template with {% url %} – click them in the browser.'), { req: ['/pomoc/'] })],
      tasks: [
        QZ(1, T('Do czego służy argument <code>name=\'szczegoly\'</code> w <code>path</code>?', 'What is the <code>name=\'szczegoly\'</code> argument in <code>path</code> for?'), [T('Pozwala budować adres po nazwie (reverse, {% url %})', 'It lets you build the address by name (reverse, {% url %})'), T('Ustawia tytuł strony', 'It sets the page title'), T('Nazywa funkcję widoku', 'It names the view function'), T('Ustawia nazwę tabeli w bazie', 'It sets the database table name')], T('Nazwa adresu to jego identyfikator w projekcie.', 'The address name is its identifier in the project.')),
        QZ(1, T('Co wyrenderuje <code>{% url \'helpdesk:szczegoly\' 3 %}</code>, gdy helpdesk jest dołączony pod <code>pomoc/</code>?', 'What does <code>{% url \'helpdesk:szczegoly\' 3 %}</code> render when helpdesk is attached under <code>pomoc/</code>?'), ['/pomoc/zgloszenie/3/', 'helpdesk:szczegoly/3', '/zgloszenie/3/', 'zgloszenie/3'], T('{% url %} zamienia nazwę i argument na pełny adres, z prefiksem /pomoc/.', '{% url %} turns the name and argument into the full address, with the /pomoc/ prefix.')),
        RESP(1, U4N, '/pomoc/nowe/', ['302', '200 Zgłoszenie 42', '404', '301'], T('Widok <code>nowe</code> robi <code>redirect</code> – status 302.', 'The <code>nowe</code> view does a <code>redirect</code> – status 302.')),
        QZ(1, T('Co zwraca <code>reverse(\'helpdesk:szczegoly\', args=[5])</code>?', 'What does <code>reverse(\'helpdesk:szczegoly\', args=[5])</code> return?'), [T('Napis z adresem, np. /pomoc/zgloszenie/5/', 'A string with the address, e.g. /pomoc/zgloszenie/5/'), T('Odpowiedź HttpResponse', 'An HttpResponse'), T('Funkcję widoku', 'The view function'), T('Przekierowanie 302', 'A 302 redirect')], T('<code>reverse</code> tylko buduje adres; przekierowanie robi <code>redirect</code>.', '<code>reverse</code> only builds the address; <code>redirect</code> does the redirect.')),
        FILL(1, T('Uzupełnij link do listy zgłoszeń w szablonie (adres ma nazwę <code>lista</code> w przestrzeni <code>helpdesk</code>).', 'Complete the link to the ticket list in the template (the address is named <code>lista</code> in the <code>helpdesk</code> namespace).'), { 'helpdesk/templates/helpdesk/lista.html': c`<h1>Zgłoszenia</h1>
<a href="{% ___ 'helpdesk:___' %}">Wszystkie</a>
` }, ['url', 'lista'], T('<code>{% url \'przestrzeń:nazwa\' %}</code>.', '<code>{% url \'namespace:name\' %}</code>.'), { base: U4T, check: c`assertContains(client.get('/pomoc/'), 'href="/pomoc/"')` }),
        RESP(2, U4T, '/pomoc/', ['200 Zgłoszenia Zgłoszenie 3 Zgłoszenie 7 Zgłoszenie 12 Nowe zgłoszenie', '200 Zgłoszenia Nowe zgłoszenie', '500', '200 Zgłoszenie 3 Zgłoszenie 7 Zgłoszenie 12'], T('Pętla tworzy trzy linki, a na końcu jest link „Nowe zgłoszenie”.', 'The loop creates three links, and the “Nowe zgłoszenie” link is at the end.')),
        BUG(2, { 'helpdesk/templates/helpdesk/lista.html': U4T['helpdesk/templates/helpdesk/lista.html'].replace("{% url 'helpdesk:nowe' %}", "{% url 'helpdesk:nowy' %}") }, 6, `<a href="{% url 'helpdesk:nowe' %}">Nowe zgłoszenie</a>`, T('Adres nazywa się <code>nowe</code>, a nie <code>nowy</code> – Django zgłasza NoReverseMatch i wskazuje linię szablonu.', 'The address is called <code>nowe</code>, not <code>nowy</code> – Django raises NoReverseMatch and points to the template line.'), { base: U4T, path: '/pomoc/' }),
        BUG(2, { 'helpdesk/templates/helpdesk/lista.html': U4T['helpdesk/templates/helpdesk/lista.html'].replace("{% url 'helpdesk:szczegoly' z %}", "{% url 'helpdesk:szczegoly' %}") }, 3, `  <li><a href="{% url 'helpdesk:szczegoly' z %}">Zgłoszenie {{ z }}</a></li>`, T('Adres <code>szczegoly</code> wymaga numeru – bez argumentu reverse nie umie go zbudować.', 'The <code>szczegoly</code> address needs a number – without the argument reverse cannot build it.'), { base: U4T, path: '/pomoc/' }),
        FILL(2, T('Uzupełnij widok: przekieruj na szczegóły zgłoszenia 42 po nazwie adresu.', 'Fill in the view: redirect to ticket 42 details by the address name.'), { 'helpdesk/views.py': U4N['helpdesk/views.py'].replace("    return redirect('helpdesk:szczegoly', numer=42)", "    return ___('helpdesk:___', numer=42)") }, ['redirect', 'szczegoly'], T('<code>redirect</code> przyjmuje nazwę adresu i jego argumenty.', '<code>redirect</code> accepts an address name and its arguments.'), { base: U4N, check: c`r = client.get('/pomoc/nowe/')
assert r.status_code == 302 and r['Location'] == '/pomoc/zgloszenie/42/', r['Location']` }),
        QZ(2, T('Dlaczego <code>{% url \'helpdesk:lista\' %}</code> jest lepsze niż <code>href="/pomoc/"</code>?', 'Why is <code>{% url \'helpdesk:lista\' %}</code> better than <code>href="/pomoc/"</code>?'), [T('Po zmianie trasy w urls.py link nadal będzie poprawny', 'After changing the route in urls.py the link stays correct'), T('Strona ładuje się szybciej', 'The page loads faster'), T('Link działa bez serwera', 'The link works without a server'), T('Tylko tak link jest bezpieczny', 'Only then is the link secure')], T('Adres jest zapisany w jednym miejscu – w urls.py.', 'The address is written in one place – urls.py.')),
        DJ(3, T('Widok <code>lista</code> ma zwracać tekst z linkami do zgłoszeń 1, 2 i 3 zbudowanymi przez <code>reverse</code>, oddzielonymi spacją: <code>/pomoc/zgloszenie/1/ /pomoc/zgloszenie/2/ /pomoc/zgloszenie/3/</code>.', 'The <code>lista</code> view must return text with links to tickets 1, 2 and 3 built with <code>reverse</code>, separated by spaces: <code>/pomoc/zgloszenie/1/ /pomoc/zgloszenie/2/ /pomoc/zgloszenie/3/</code>.'),
          { 'helpdesk/views.py': U4N['helpdesk/views.py'] },
          { 'helpdesk/views.py': U4N['helpdesk/views.py'].replace("    adres = reverse('helpdesk:szczegoly', args=[5])\n    return HttpResponse(f'Link do zgłoszenia 5: {adres}')", "    linki = [reverse('helpdesk:szczegoly', args=[n]) for n in [1, 2, 3]]\n    return HttpResponse(' '.join(linki))") },
          c`assert client.get('/pomoc/').content.decode() == '/pomoc/zgloszenie/1/ /pomoc/zgloszenie/2/ /pomoc/zgloszenie/3/', client.get('/pomoc/').content.decode()`, T('Lista składana z <code>reverse</code> i <code>\' \'.join(...)</code>.', 'A list comprehension with <code>reverse</code> and <code>\' \'.join(...)</code>.'), { base: U4N }),
        DJ(3, T('Dodaj do szablonu link „Poprzednie” prowadzący do zgłoszenia o numerze o 1 mniejszym (np. ze strony zgłoszenia 7 do 6). Widok <code>szczegoly</code> przekazuje <code>numer</code> w kontekście.', 'Add a “Poprzednie” link to the template leading to the ticket with a number 1 lower (e.g. from ticket 7 to 6). The <code>szczegoly</code> view passes <code>numer</code> in the context.'),
          { 'helpdesk/views.py': U4T['helpdesk/views.py'].replace("{'zgloszenia': [numer]}", "{'zgloszenia': [numer], 'numer': numer}"), 'helpdesk/templates/helpdesk/lista.html': U4T['helpdesk/templates/helpdesk/lista.html'] },
          { 'helpdesk/views.py': U4T['helpdesk/views.py'].replace("{'zgloszenia': [numer]}", "{'zgloszenia': [numer], 'numer': numer}"), 'helpdesk/templates/helpdesk/lista.html': U4T['helpdesk/templates/helpdesk/lista.html'] + "{% if numer %}<a href=\"{% url 'helpdesk:szczegoly' numer|add:'-1' %}\">Poprzednie</a>{% endif %}\n" },
          c`assertContains(client.get('/pomoc/zgloszenie/7/'), '<a href="/pomoc/zgloszenie/6/">Poprzednie</a>', html=True)
assertNotContains(client.get('/pomoc/'), 'Poprzednie')`, T('Filtr <code>add:\'-1\'</code> odejmuje 1: <code>{% url \'helpdesk:szczegoly\' numer|add:\'-1\' %}</code>; dodaj warunek <code>{% if numer %}</code>.', 'The <code>add:\'-1\'</code> filter subtracts 1: <code>{% url \'helpdesk:szczegoly\' numer|add:\'-1\' %}</code>; add an <code>{% if numer %}</code> condition.'), { base: U4T }),
        BUG(3, { 'helpdesk/views.py': U4N['helpdesk/views.py'].replace("redirect('helpdesk:szczegoly', numer=42)", "redirect('szczegoly', numer=42)") }, 15, "    return redirect('helpdesk:szczegoly', numer=42)", T('Aplikacja ma <code>app_name</code>, więc nazwa adresu wymaga przestrzeni: <code>helpdesk:szczegoly</code>. Bez niej Django zgłasza NoReverseMatch.', 'The app has <code>app_name</code>, so the address name needs the namespace: <code>helpdesk:szczegoly</code>. Without it Django raises NoReverseMatch.'), { base: U4N, path: '/pomoc/nowe/' }),
        QZ(3, T('Co robi <code>reverse_lazy</code> i kiedy jest potrzebne?', 'What does <code>reverse_lazy</code> do and when is it needed?'), [T('Buduje adres dopiero przy użyciu – np. w atrybutach klas wczytywanych przed urls.py', 'It builds the address only when used – e.g. in class attributes loaded before urls.py'), T('Działa wolniej, ale bezpieczniej', 'It is slower but safer'), T('Buduje adres względny', 'It builds a relative address'), T('Zwraca przekierowanie 301', 'It returns a 301 redirect')], T('Atrybut <code>success_url = reverse_lazy(...)</code> w widokach klasowych (dział 11) jest liczony, zanim adresy są gotowe – stąd wersja „leniwa”.', 'The <code>success_url = reverse_lazy(...)</code> attribute in class-based views (chapter 11) is evaluated before addresses are ready – hence the “lazy” version.')),
      ],
    },
  ],
});
