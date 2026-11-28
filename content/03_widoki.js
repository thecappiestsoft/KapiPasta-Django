// Dział 3: Widoki – HttpResponse, logika Pythona w widoku (zmienne, warunki, pętle, funkcje), JsonResponse, redirect, Http404
const V3 = APP('przychodnia', c`from django.http import HttpResponse


def start(request):
    return HttpResponse('<h1>Przychodnia Kapi</h1><p>Zapraszamy!</p>')


def godziny(request):
    return HttpResponse('Pon–Pt 8:00–18:00', content_type='text/plain')
`, URLS("path('', views.start)", "path('godziny/', views.godziny)"));

const V3L = APP('przychodnia', c`from django.http import HttpResponse

LEKARZE = ['dr Kapi', 'dr Bóbr', 'dr Wydra']


def lekarze(request):
    html = '<ul>'
    for lekarz in LEKARZE:
        html += f'<li>{lekarz}</li>'
    html += '</ul>'
    return HttpResponse(html)


def bmi(request):
    waga = float(request.GET.get('waga', 70))
    wzrost = float(request.GET.get('wzrost', 1.75))
    wynik = round(waga / wzrost ** 2, 1)
    if wynik < 18.5:
        opis = 'niedowaga'
    elif wynik < 25:
        opis = 'waga prawidłowa'
    else:
        opis = 'nadwaga'
    return HttpResponse(f'BMI: {wynik} – {opis}')
`, URLS("path('lekarze/', views.lekarze)", "path('bmi/', views.bmi)"));

const V3J = APP('przychodnia', c`from django.http import JsonResponse, Http404
from django.shortcuts import redirect

PACJENCI = {1: 'Ola Nowak', 2: 'Jan Kowal'}


def start(request):
    return redirect('/pacjenci/')


def pacjenci(request):
    return JsonResponse({'pacjenci': list(PACJENCI.values()), 'liczba': len(PACJENCI)})


def pacjent(request, id):
    if id not in PACJENCI:
        raise Http404('Nie ma takiego pacjenta')
    return JsonResponse({'id': id, 'nazwisko': PACJENCI[id]})
`, URLS("path('', views.start)", "path('pacjenci/', views.pacjenci)", "path('pacjenci/<int:id>/', views.pacjent)"));

CH({
  id: '03', icon: { informatyk: '🖥️', lekarz: '💊', sprzedawca: '🧾' },
  name: { neutral: T('Widoki', 'Views'), informatyk: T('Konsola widoków', 'The view console'), lekarz: T('Gabinet widoków', 'The view surgery'), sprzedawca: T('Lada z widokami', 'The view counter') },
  topic: T('funkcje widoków i HttpResponse, logika w Pythonie (zmienne, typy, warunki, pętle, funkcje, listy i słowniki), JsonResponse, redirect, Http404', 'view functions and HttpResponse, logic in Python (variables, types, conditions, loops, functions, lists and dicts), JsonResponse, redirect, Http404'),
  outcomes: T('Programuje widoki w Django; stosuje typy proste i złożone, instrukcje sterujące i funkcje języka Python; zwraca odpowiedzi HTML, JSON i przekierowania.', 'Programs Django views; uses simple and compound types, control statements and functions of Python; returns HTML, JSON responses and redirects.'),
  lessons: [
    {
      id: 'widok', title: T('Pierwszy widok i HttpResponse', 'The first view and HttpResponse'),
      theory: T(`<p><b>Widok</b> to funkcja Pythona, która dostaje <code>request</code> i zwraca odpowiedź:</p>
${PRE(`from django.http import HttpResponse


def start(request):
    return HttpResponse('<h1>Przychodnia Kapi</h1><p>Zapraszamy!</p>')


def godziny(request):
    return HttpResponse('Pon–Pt 8:00–18:00', content_type='text/plain')`)}
<ul><li><code>HttpResponse(treść)</code> – domyślnie <code>text/html; charset=utf-8</code> i status 200. Treść może być HTML-em.</li>
<li>Parametry: <code>status=404</code>, <code>content_type='text/plain'</code>, <code>headers={'X-Kapi': 'tak'}</code>.</li>
<li>Nagłówek możesz też ustawić jak w słowniku: <code>odp['Cache-Control'] = 'no-cache'</code>.</li>
<li>Nazwy widoków piszemy małymi literami ze znakiem podkreślenia (<code>lista_pacjentow</code>), a każdy widok podpinamy w urls.py.</li></ul>
<p>Pisanie HTML w napisach szybko robi się niewygodne – w dziale 5 przeniesiemy wygląd do <b>szablonów</b> (<code>render</code>).</p>`,
      `<p>A <b>view</b> is a Python function that gets a <code>request</code> and returns a response:</p>
${PRE(`from django.http import HttpResponse


def start(request):
    return HttpResponse('<h1>Przychodnia Kapi</h1><p>Zapraszamy!</p>')


def godziny(request):
    return HttpResponse('Pon–Pt 8:00–18:00', content_type='text/plain')`)}
<ul><li><code>HttpResponse(content)</code> – by default <code>text/html; charset=utf-8</code> and status 200. The content may be HTML.</li>
<li>Arguments: <code>status=404</code>, <code>content_type='text/plain'</code>, <code>headers={'X-Kapi': 'yes'}</code>.</li>
<li>You can also set a header like in a dict: <code>odp['Cache-Control'] = 'no-cache'</code>.</li>
<li>View names are lowercase with underscores (<code>lista_pacjentow</code>), and each view is wired in urls.py.</li></ul>
<p>Writing HTML in strings quickly gets awkward – in chapter 5 we move the look into <b>templates</b> (<code>render</code>).</p>`),
      ex: [EX(V3, T('HTML z widoku i zwykły tekst (text/plain).', 'HTML from a view and plain text (text/plain).'), { req: ['/', '/godziny/'] })],
      tasks: [
        QZ(1, T('Jaki argument dostaje zawsze funkcja widoku jako pierwszy?', 'Which argument does a view function always get first?'), ['request', 'response', 'self', 'url'], T('Django przekazuje do widoku obiekt żądania <code>request</code>.', 'Django passes the request object <code>request</code> to the view.')),
        QZ(1, T('Z którego modułu importujesz <code>HttpResponse</code>?', 'Which module do you import <code>HttpResponse</code> from?'), ['django.http', 'django.shortcuts', 'django.views', 'django.urls'], T('<code>from django.http import HttpResponse</code>. Skróty jak <code>render</code> i <code>redirect</code> są w <code>django.shortcuts</code>.', '<code>from django.http import HttpResponse</code>. Shortcuts like <code>render</code> and <code>redirect</code> are in <code>django.shortcuts</code>.')),
        RESP(1, V3, '/', ['200 Przychodnia Kapi Zapraszamy!', '200 <h1>Przychodnia Kapi</h1><p>Zapraszamy!</p>', '404', '200 Pon–Pt 8:00–18:00'], T('Przeglądarka wyświetla HTML – tu widać sam tekst nagłówka i akapitu.', 'The browser displays the HTML – here you see the text of the heading and the paragraph.')),
        QZ(1, T('Jaki domyślny typ treści (Content-Type) ma <code>HttpResponse</code>?', 'What is the default Content-Type of <code>HttpResponse</code>?'), ['text/html; charset=utf-8', 'text/plain', 'application/json', 'image/png'], T('Bez <code>content_type</code> odpowiedź jest stroną HTML w UTF-8.', 'Without <code>content_type</code> the response is an HTML page in UTF-8.')),
        FILL(1, T('Uzupełnij widok: ma zwracać tekst „Zapraszamy”.', 'Complete the view: it must return the text “Zapraszamy”.'), { 'przychodnia/views.py': c`from django.http import HttpResponse


def start(request):
    return ___('Zapraszamy')


def godziny(request):
    return HttpResponse('8-18')
` }, ['HttpResponse'], T('Odpowiedź tworzy klasa <code>HttpResponse</code>.', 'The response is created by the <code>HttpResponse</code> class.'), { base: V3, check: c`assertContains(client.get('/'), 'Zapraszamy')` }),
        RESP(2, V3, '/godziny/', ['200 Pon–Pt 8:00–18:00', '404', '200 Przychodnia Kapi Zapraszamy!', '500'], T('Widok <code>godziny</code> zwraca zwykły tekst (<code>text/plain</code>).', 'The <code>godziny</code> view returns plain text (<code>text/plain</code>).')),
        BUG(2, { 'przychodnia/views.py': c`from django.http import HttpResponse


def start(request):
    return HttpResponse('<h1>Przychodnia Kapi</h1>')


def godziny(request)
    return HttpResponse('Pon–Pt 8:00–18:00')
` }, 7, 'def godziny(request):', T('Po nagłówku funkcji <code>def</code> w Pythonie musi być dwukropek.', 'A <code>def</code> header in Python must end with a colon.'), { base: V3 }),
        BUG(2, { 'przychodnia/views.py': c`from django.http import HttpResponse


def start(request):
    return HttpResponse('<h1>Przychodnia Kapi</h1>')


def godziny(request):
return HttpResponse('Pon–Pt 8:00–18:00')
` }, 8, "    return HttpResponse('Pon–Pt 8:00–18:00')", T('Ciało funkcji musi być wcięte (4 spacje). W Pythonie wcięcia wyznaczają bloki kodu.', 'The function body must be indented (4 spaces). In Python, indentation marks code blocks.'), { base: V3 }),
        DJ(2, T('Dodaj widok <code>kontakt</code> pod adresem <code>/kontakt/</code>, który zwraca HTML <code>&lt;h2&gt;Telefon: 123 456 789&lt;/h2&gt;</code>.', 'Add a <code>kontakt</code> view at <code>/kontakt/</code> that returns the HTML <code>&lt;h2&gt;Telefon: 123 456 789&lt;/h2&gt;</code>.'),
          { 'przychodnia/views.py': V3['przychodnia/views.py'], 'przychodnia/urls.py': V3['przychodnia/urls.py'] },
          { 'przychodnia/views.py': V3['przychodnia/views.py'] + c`

def kontakt(request):
    return HttpResponse('<h2>Telefon: 123 456 789</h2>')
`, 'przychodnia/urls.py': URLS("path('', views.start)", "path('godziny/', views.godziny)", "path('kontakt/', views.kontakt)") },
          c`r = client.get('/kontakt/')
assert r.status_code == 200, f'/kontakt/ zwraca {r.status_code}'
assertInHTML('<h2>Telefon: 123 456 789</h2>', r.content.decode())`, T('Funkcja w views.py + <code>path(\'kontakt/\', views.kontakt)</code> w urls.py.', 'A function in views.py + <code>path(\'kontakt/\', views.kontakt)</code> in urls.py.'), { base: V3 }),
        QZ(2, T('Jak dodasz do odpowiedzi nagłówek <code>X-Kapi: tak</code>?', 'How do you add the header <code>X-Kapi: tak</code> to a response?'), ["odp['X-Kapi'] = 'tak'", "odp.header = 'X-Kapi: tak'", "request['X-Kapi'] = 'tak'", "HttpResponse.X_Kapi = 'tak'"], T('Obiekt odpowiedzi działa jak słownik nagłówków; można też podać <code>headers={...}</code> w konstruktorze.', 'The response object works like a dict of headers; you can also pass <code>headers={...}</code> in the constructor.')),
        DJ(3, T('Widok <code>godziny</code> ma zwracać tekst <code>Nieczynne</code> ze statusem <b>503</b> i nagłówkiem <code>Retry-After: 3600</code>.', 'The <code>godziny</code> view must return the text <code>Nieczynne</code> with status <b>503</b> and the header <code>Retry-After: 3600</code>.'),
          { 'przychodnia/views.py': V3['przychodnia/views.py'] },
          { 'przychodnia/views.py': c`from django.http import HttpResponse


def start(request):
    return HttpResponse('<h1>Przychodnia Kapi</h1><p>Zapraszamy!</p>')


def godziny(request):
    odp = HttpResponse('Nieczynne', status=503)
    odp['Retry-After'] = '3600'
    return odp
` },
          c`r = client.get('/godziny/')
assert r.status_code == 503, f'status {r.status_code}'
assert r.content.decode() == 'Nieczynne'
assert r.get('Retry-After') == '3600', 'Brak nagłówka Retry-After: 3600'`, T('Najpierw utwórz odpowiedź, potem ustaw nagłówek jak w słowniku i ją zwróć.', 'Create the response first, then set the header like in a dict and return it.'), { base: V3 }),
        QZ(3, T('Widok kończy się bez <code>return</code>. Co się stanie?', 'A view ends without <code>return</code>. What happens?'), [T('Błąd: widok zwrócił None zamiast HttpResponse', 'An error: the view returned None instead of HttpResponse'), T('Django zwróci pustą stronę 200', 'Django returns an empty 200 page'), T('Django zwróci 404', 'Django returns 404'), T('Django użyje poprzedniej odpowiedzi', 'Django uses the previous response')], T('Funkcja bez return zwraca None, a Django zgłasza <code>ValueError: The view … didn\'t return an HttpResponse object</code>.', 'A function without return returns None, and Django raises <code>ValueError: The view … didn\'t return an HttpResponse object</code>.')),
        BUG(3, { 'przychodnia/views.py': c`from django.http import HttpResponse


def start(request):
    HttpResponse('<h1>Przychodnia Kapi</h1>')


def godziny(request):
    return HttpResponse('Pon–Pt 8:00–18:00')
` }, 4, "return HttpResponse('<h1>Przychodnia Kapi</h1>')", T('Odpowiedź jest tworzona, ale nie zwracana – brakuje <code>return</code>.', 'The response is created but not returned – <code>return</code> is missing.'), { base: V3, cause: true }),
      ],
    },
    {
      id: 'logika', title: T('Logika w widoku: Python', 'Logic in a view: Python'),
      theory: T(`<p>Widok to zwykły kod Pythona. Najczęściej używasz:</p>
${PRE(`imie = 'Kapi'                 # str (tekst)
wiek = 5                      # int (liczba całkowita)
waga = 52.5                   # float (liczba rzeczywista)
zdrowy = True                 # bool
lekarze = ['dr Kapi', 'dr Bóbr']          # list – lista
pacjent = {'imie': 'Ola', 'wiek': 16}     # dict – słownik

if wiek < 18:                 # warunki: if / elif / else
    oddzial = 'pediatria'
elif wiek >= 65:
    oddzial = 'geriatria'
else:
    oddzial = 'ogólny'

for lekarz in lekarze:        # pętla po liście
    print(lekarz)

for i in range(1, 4):         # 1, 2, 3
    print(i)

def bmi(waga, wzrost):        # własna funkcja
    return round(waga / wzrost ** 2, 1)

print(f'{imie} ma {wiek} lat')   # f-string`)}
<ul><li>Operatory: <code>+ - * /</code>, <code>//</code> (dzielenie całkowite), <code>%</code> (reszta), <code>**</code> (potęga), porównania <code>== != &lt; &gt;</code>, logiczne <code>and or not</code>.</li>
<li>Dane z adresu (<code>request.GET</code>) są <b>tekstem</b> – liczby zamieniaj przez <code>int()</code> / <code>float()</code>.</li>
<li>Wbudowane funkcje: <code>len, sum, min, max, sorted, round, str, int</code>.</li></ul>`,
      `<p>A view is ordinary Python code. You use most often:</p>
${PRE(`imie = 'Kapi'                 # str (text)
wiek = 5                      # int (whole number)
waga = 52.5                   # float (real number)
zdrowy = True                 # bool
lekarze = ['dr Kapi', 'dr Bóbr']          # list
pacjent = {'imie': 'Ola', 'wiek': 16}     # dict

if wiek < 18:                 # conditions: if / elif / else
    oddzial = 'pediatria'
elif wiek >= 65:
    oddzial = 'geriatria'
else:
    oddzial = 'ogólny'

for lekarz in lekarze:        # a loop over a list
    print(lekarz)

for i in range(1, 4):         # 1, 2, 3
    print(i)

def bmi(waga, wzrost):        # your own function
    return round(waga / wzrost ** 2, 1)

print(f'{imie} ma {wiek} lat')   # f-string`)}
<ul><li>Operators: <code>+ - * /</code>, <code>//</code> (integer division), <code>%</code> (remainder), <code>**</code> (power), comparisons <code>== != &lt; &gt;</code>, logical <code>and or not</code>.</li>
<li>Data from the address (<code>request.GET</code>) is <b>text</b> – convert numbers with <code>int()</code> / <code>float()</code>.</li>
<li>Built-in functions: <code>len, sum, min, max, sorted, round, str, int</code>.</li></ul>`),
      ex: [
        EX(c`lekarze = ['dr Kapi', 'dr Bóbr', 'dr Wydra']
for i, lekarz in enumerate(lekarze, start=1):
    print(i, lekarz)

wiek = 16
if wiek < 18:
    print('pediatria')
else:
    print('oddział ogólny')

def bmi(waga, wzrost):
    return round(waga / wzrost ** 2, 1)

print('BMI:', bmi(70, 1.75))
`, T('Pętla, warunek i funkcja – zwykły Python.', 'A loop, a condition and a function – plain Python.')),
        EX(V3L, T('Ta sama logika w widokach Django: lista z pętli i BMI z parametrów adresu.', 'The same logic in Django views: a list from a loop and BMI from address parameters.'), { req: ['/lekarze/', '/bmi/?waga=90&wzrost=1.8'] }),
      ],
      tasks: [
        OUT(1, c`wiek = 16
if wiek < 18:
    print('pediatria')
else:
    print('ogólny')
`, ['pediatria', 'ogólny', 'pediatria\nogólny', '16'], T('16 &lt; 18, więc wykonuje się pierwszy blok.', '16 &lt; 18, so the first block runs.')),
        OUT(1, c`for i in range(1, 4):
    print(i * 10)
`, ['10\n20\n30', '0\n10\n20', '10\n20\n30\n40', '1\n2\n3'], T('<code>range(1, 4)</code> daje 1, 2, 3 – koniec zakresu nie wchodzi.', '<code>range(1, 4)</code> gives 1, 2, 3 – the end of the range is excluded.')),
        OUT(1, c`lekarze = ['dr Kapi', 'dr Bóbr']
lekarze.append('dr Wydra')
print(len(lekarze), lekarze[0])
`, ['3 dr Kapi', '2 dr Kapi', '3 dr Wydra', '3 dr Bóbr'], T('<code>append</code> dodaje na koniec; indeksy listy zaczynają się od 0.', '<code>append</code> adds at the end; list indexes start at 0.')),
        OUT(1, c`pacjent = {'imie': 'Ola', 'wiek': 16}
print(pacjent['imie'], pacjent.get('pesel', 'brak'))
`, ['Ola brak', 'Ola None', 'imie pesel', 'Ola 16'], T('<code>get</code> zwraca wartość domyślną, gdy klucza nie ma (zamiast błędu KeyError).', '<code>get</code> returns a default when the key is missing (instead of a KeyError).')),
        OUT(1, c`print(17 // 5, 17 % 5, 2 ** 3)
`, ['3 2 8', '3.4 2 6', '3 2 6', '3.4 2 8'], T('<code>//</code> dzielenie całkowite, <code>%</code> reszta, <code>**</code> potęga.', '<code>//</code> integer division, <code>%</code> remainder, <code>**</code> power.')),
        RESP(2, V3L, '/bmi/?waga=90&wzrost=1.8', ['200 BMI: 27.8 – nadwaga', '200 BMI: 27.8 – waga prawidłowa', '200 BMI: 22.9 – waga prawidłowa', '200 BMI: 50.0 – nadwaga'], T('90 / 1.8² = 27.78 → round(…, 1) = 27.8, a 27.8 ≥ 25.', '90 / 1.8² = 27.78 → round(…, 1) = 27.8, and 27.8 ≥ 25.')),
        OUT(2, c`def rabat(cena, procent=10):
    return cena - cena * procent / 100

print(rabat(200), rabat(200, 25))
`, ['180.0 150.0', '180 150', '190.0 175.0', '20.0 50.0'], T('Parametr <code>procent</code> ma wartość domyślną 10; dzielenie <code>/</code> daje float.', 'The <code>procent</code> parameter defaults to 10; division <code>/</code> gives a float.')),
        OUT(2, c`ceny = [12, 5, 30, 8]
print(sum(ceny), max(ceny), sorted(ceny)[:2])
`, ['55 30 [5, 8]', '55 30 [12, 5]', '4 30 [5, 8]', '55 5 [30, 12]'], T('<code>sorted</code> sortuje rosnąco, <code>[:2]</code> bierze dwa pierwsze.', '<code>sorted</code> sorts ascending, <code>[:2]</code> takes the first two.')),
        CODE(2, T('Program wczytuje wiek pacjenta (<code>input</code>) i wypisuje <code>pediatria</code> dla wieku poniżej 18, <code>geriatria</code> od 65, a w pozostałych przypadkach <code>ogólny</code>.', 'The program reads the patient’s age (<code>input</code>) and prints <code>pediatria</code> for age under 18, <code>geriatria</code> from 65, and <code>ogólny</code> otherwise.'),
          c`wiek = int(input())
`, c`wiek = int(input())
if wiek < 18:
    print('pediatria')
elif wiek >= 65:
    print('geriatria')
else:
    print('ogólny')
`, [{ in: '16', out: 'pediatria' }, { in: '65', out: 'geriatria' }, { in: '30', out: 'ogólny' }, { in: '18', out: 'ogólny' }], T('if / elif / else; uważaj na granice: 18 to już „ogólny”, 65 to „geriatria”.', 'if / elif / else; mind the boundaries: 18 is already “ogólny”, 65 is “geriatria”.')),
        BUG(2, c`waga = input()
wzrost = 1.75
print(round(waga / wzrost ** 2, 1))
`, 0, 'waga = float(input())', T('<code>input()</code> zwraca tekst; dzielenie tekstu przez liczbę to TypeError. Zamień przez <code>float()</code>.', '<code>input()</code> returns text; dividing text by a number is a TypeError. Convert with <code>float()</code>.'), { stdin: '70', cause: true }),
        DJ(3, T('Widok <code>bmi</code> ma zwracać JSON-a? Jeszcze nie – na razie dopisz do odpowiedzi zalecenie: dla niedowagi „Zjedz coś!”, dla nadwagi „Więcej ruchu!”, dla prawidłowej „Tak trzymaj!”, np. <code>BMI: 27.8 – nadwaga. Więcej ruchu!</code>.', 'Should the <code>bmi</code> view return JSON? Not yet – for now add advice: for underweight “Zjedz coś!”, overweight “Więcej ruchu!”, normal “Tak trzymaj!”, e.g. <code>BMI: 27.8 – nadwaga. Więcej ruchu!</code>.'),
          { 'przychodnia/views.py': V3L['przychodnia/views.py'] },
          { 'przychodnia/views.py': V3L['przychodnia/views.py'].replace("        opis = 'niedowaga'", "        opis = 'niedowaga'\n        rada = 'Zjedz coś!'").replace("        opis = 'waga prawidłowa'", "        opis = 'waga prawidłowa'\n        rada = 'Tak trzymaj!'").replace("        opis = 'nadwaga'", "        opis = 'nadwaga'\n        rada = 'Więcej ruchu!'").replace("f'BMI: {wynik} – {opis}'", "f'BMI: {wynik} – {opis}. {rada}'") },
          c`assert client.get('/bmi/?waga=90&wzrost=1.8').content.decode() == 'BMI: 27.8 – nadwaga. Więcej ruchu!'
assert client.get('/bmi/?waga=50&wzrost=1.8').content.decode() == 'BMI: 15.4 – niedowaga. Zjedz coś!'
assert client.get('/bmi/?waga=70&wzrost=1.75').content.decode() == 'BMI: 22.9 – waga prawidłowa. Tak trzymaj!'`, T('W każdej gałęzi if/elif/else ustaw zmienną <code>rada</code>, a potem dopisz ją w f-stringu.', 'Set a <code>rada</code> variable in each if/elif/else branch, then add it to the f-string.'), { base: V3L }),
        CODE(3, T('Napisz funkcję <code>srednia(oceny)</code> zwracającą średnią listy zaokrągloną do 2 miejsc. Program wczytuje oceny oddzielone spacjami i wypisuje średnią.', 'Write a function <code>srednia(oceny)</code> returning the list average rounded to 2 places. The program reads grades separated by spaces and prints the average.'),
          c`def srednia(oceny):
    pass


oceny = [int(x) for x in input().split()]
print(srednia(oceny))
`, c`def srednia(oceny):
    return round(sum(oceny) / len(oceny), 2)


oceny = [int(x) for x in input().split()]
print(srednia(oceny))
`, [{ in: '5 4 3', out: '4.0' }, { in: '6 5 5 4', out: '5.0' }, { in: '2 3 3', out: '2.67' }], T('<code>sum(oceny) / len(oceny)</code>, potem <code>round(…, 2)</code>.', '<code>sum(oceny) / len(oceny)</code>, then <code>round(…, 2)</code>.')),
        BUG(3, c`lekarze = ['dr Kapi', 'dr Bóbr', 'dr Wydra']
for i in range(1, len(lekarze)):
    print(lekarze[i])
`, 1, 'for i in range(len(lekarze)):', T('Indeksy zaczynają się od 0, więc <code>range(1, …)</code> pomija pierwszego lekarza. Jeszcze prościej: <code>for lekarz in lekarze:</code>.', 'Indexes start at 0, so <code>range(1, …)</code> skips the first doctor. Even simpler: <code>for lekarz in lekarze:</code>.'), { noerr: true, expect: 'dr Kapi\ndr Bóbr\ndr Wydra' }),
      ],
    },
    {
      id: 'json', title: T('JsonResponse, redirect i Http404', 'JsonResponse, redirect and Http404'),
      theory: T(`<p>Widok nie musi zwracać HTML-a:</p>
${PRE(`from django.http import JsonResponse, Http404
from django.shortcuts import redirect


def pacjenci(request):                       # JSON – dla aplikacji JS, mobilnych, API
    return JsonResponse({'pacjenci': ['Ola', 'Jan'], 'liczba': 2})


def start(request):                          # przekierowanie 302
    return redirect('/pacjenci/')


def pacjent(request, id):
    if id not in PACJENCI:
        raise Http404('Nie ma takiego pacjenta')   # strona 404
    return JsonResponse({'id': id, 'nazwisko': PACJENCI[id]})`)}
<ul><li><code>JsonResponse(słownik)</code> zamienia dane na JSON i ustawia <code>Content-Type: application/json</code>. Listę zwrócisz z <code>safe=False</code>.</li>
<li><code>redirect(adres)</code> zwraca 302 z nagłówkiem <code>Location</code>; <code>redirect(..., permanent=True)</code> – 301. Zamiast adresu możesz podać nazwę widoku (dział 4).</li>
<li><code>raise Http404(...)</code> przerywa widok i zwraca stronę 404.</li>
<li>W JSON polskie litery zapisane są jako <code>\\u0105</code> itp. – to poprawne, przeglądarka i JavaScript odczytają je dobrze.</li></ul>`,
      `<p>A view does not have to return HTML:</p>
${PRE(`from django.http import JsonResponse, Http404
from django.shortcuts import redirect


def pacjenci(request):                       # JSON – for JS apps, mobile apps, APIs
    return JsonResponse({'pacjenci': ['Ola', 'Jan'], 'liczba': 2})


def start(request):                          # a 302 redirect
    return redirect('/pacjenci/')


def pacjent(request, id):
    if id not in PACJENCI:
        raise Http404('Nie ma takiego pacjenta')   # a 404 page
    return JsonResponse({'id': id, 'nazwisko': PACJENCI[id]})`)}
<ul><li><code>JsonResponse(dict)</code> turns the data into JSON and sets <code>Content-Type: application/json</code>. Return a list with <code>safe=False</code>.</li>
<li><code>redirect(address)</code> returns 302 with a <code>Location</code> header; <code>redirect(..., permanent=True)</code> – 301. Instead of an address you can give a view name (chapter 4).</li>
<li><code>raise Http404(...)</code> stops the view and returns a 404 page.</li>
<li>In JSON, Polish letters are written as <code>\\u0105</code> etc. – that is correct, the browser and JavaScript read them fine.</li></ul>`),
      ex: [EX(V3J, T('JSON z listą pacjentów; spróbuj /pacjenci/1/ i /pacjenci/9/. Strona / przekierowuje. Wyślij też żądanie z Postmana.', 'JSON with a list of patients; try /pacjenci/1/ and /pacjenci/9/. The / page redirects. Send a request from Postman too.'), { req: ['/pacjenci/', '/pacjenci/1/'], postman: true })],
      tasks: [
        QZ(1, T('Jaki Content-Type ustawia <code>JsonResponse</code>?', 'Which Content-Type does <code>JsonResponse</code> set?'), ['application/json', 'text/html', 'text/json; charset=pl', 'application/javascript'], T('JSON ma typ MIME <code>application/json</code>.', 'JSON has the MIME type <code>application/json</code>.')),
        QZ(1, T('Jaki kod statusu zwraca <code>redirect(\'/pacjenci/\')</code>?', 'Which status code does <code>redirect(\'/pacjenci/\')</code> return?'), ['302', '200', '301', '404'], T('Domyślnie tymczasowe przekierowanie 302; z <code>permanent=True</code> – 301.', 'A temporary 302 redirect by default; with <code>permanent=True</code> – 301.')),
        RESP(1, V3J, '/pacjenci/1/', ['200 {"id": 1, "nazwisko": "Ola Nowak"}', '200 {"id": "1", "nazwisko": "Ola Nowak"}', '404', '200 Ola Nowak'], T('<code>&lt;int:id&gt;</code> daje liczbę 1, więc JSON zawiera <code>"id": 1</code> (bez cudzysłowów).', '<code>&lt;int:id&gt;</code> gives the number 1, so the JSON has <code>"id": 1</code> (no quotes).')),
        RESP(1, V3J, '/', ['302', '200 {"pacjenci": ["Ola Nowak", "Jan Kowal"], "liczba": 2}', '301', '404'], T('Widok <code>start</code> tylko przekierowuje – odpowiedź ma status 302 i pustą treść.', 'The <code>start</code> view only redirects – the response has status 302 and an empty body.')),
        FILL(1, T('Uzupełnij: widok ma zwrócić JSON <code>{"status": "ok"}</code>.', 'Fill in: the view must return the JSON <code>{"status": "ok"}</code>.'), { 'przychodnia/views.py': c`from django.http import JsonResponse


def start(request):
    return ___({'status': 'ok'})
` }, ['JsonResponse'], T('<code>JsonResponse</code> zamienia słownik na JSON.', '<code>JsonResponse</code> turns a dict into JSON.'), { base: APP('przychodnia', '', URLS("path('', views.start)")), check: c`assert client.get('/').json() == {'status': 'ok'}` }),
        RESP(2, V3J, '/pacjenci/9/', ['404', '200 {"id": 9, "nazwisko": null}', '500', '302'], T('Pacjenta 9 nie ma w słowniku → <code>raise Http404</code> → strona 404.', 'Patient 9 is not in the dict → <code>raise Http404</code> → a 404 page.')),
        QZ(2, T('Chcesz zwrócić listę <code>[1, 2, 3]</code> jako JSON. Co musisz dodać?', 'You want to return the list <code>[1, 2, 3]</code> as JSON. What must you add?'), ['JsonResponse([1, 2, 3], safe=False)', 'JsonResponse(list=[1, 2, 3])', "JsonResponse([1, 2, 3], content_type='list')", T('Nic – listy działają tak samo jak słowniki', 'Nothing – lists work the same as dicts')], T('Domyślnie JsonResponse przyjmuje tylko słownik (bezpieczniejsze dla starych przeglądarek); <code>safe=False</code> pozwala na listę.', 'By default JsonResponse accepts only a dict (safer for old browsers); <code>safe=False</code> allows a list.')),
        BUG(2, { 'przychodnia/views.py': V3J['przychodnia/views.py'].replace("return JsonResponse({'pacjenci': list(PACJENCI.values()), 'liczba': len(PACJENCI)})", "return JsonResponse(list(PACJENCI.values()))") }, 11, "    return JsonResponse({'pacjenci': list(PACJENCI.values()), 'liczba': len(PACJENCI)})", T('JsonResponse bez <code>safe=False</code> przyjmuje tylko słownik – przekazanie listy zgłasza TypeError.', 'JsonResponse without <code>safe=False</code> accepts only a dict – passing a list raises a TypeError.'), { base: V3J, path: '/pacjenci/' }),
        DJ(2, T('Dodaj adres <code>/pacjenci/szukaj/?q=ola</code> (widok <code>szukaj</code>), który zwraca JSON <code>{"wyniki": [...]}</code> z nazwiskami pacjentów zawierającymi tekst <code>q</code> (bez względu na wielkość liter).', 'Add the address <code>/pacjenci/szukaj/?q=ola</code> (a <code>szukaj</code> view) returning JSON <code>{"wyniki": [...]}</code> with patient names containing the text <code>q</code> (case-insensitive).'),
          { 'przychodnia/views.py': V3J['przychodnia/views.py'], 'przychodnia/urls.py': V3J['przychodnia/urls.py'] },
          { 'przychodnia/views.py': V3J['przychodnia/views.py'] + c`

def szukaj(request):
    q = request.GET.get('q', '').lower()
    wyniki = [n for n in PACJENCI.values() if q in n.lower()]
    return JsonResponse({'wyniki': wyniki})
`, 'przychodnia/urls.py': URLS("path('', views.start)", "path('pacjenci/', views.pacjenci)", "path('pacjenci/szukaj/', views.szukaj)", "path('pacjenci/<int:id>/', views.pacjent)") },
          c`assert client.get('/pacjenci/szukaj/?q=ola').json() == {'wyniki': ['Ola Nowak']}, client.get('/pacjenci/szukaj/?q=ola').content
assert client.get('/pacjenci/szukaj/?q=KOW').json() == {'wyniki': ['Jan Kowal']}
assert client.get('/pacjenci/szukaj/?q=xyz').json() == {'wyniki': []}`, T('Porównuj <code>q.lower()</code> z <code>nazwisko.lower()</code>; listę zbierz pętlą albo listą składaną.', 'Compare <code>q.lower()</code> with <code>name.lower()</code>; collect the list with a loop or a list comprehension.'), { base: V3J }),
        QZ(2, T('Co robi przeglądarka po odpowiedzi 302 z nagłówkiem <code>Location: /pacjenci/</code>?', 'What does the browser do after a 302 response with <code>Location: /pacjenci/</code>?'), [T('Automatycznie wysyła GET na /pacjenci/', 'It automatically sends a GET to /pacjenci/'), T('Wyświetla pustą stronę', 'It shows an empty page'), T('Pokazuje komunikat o błędzie', 'It shows an error message'), T('Ponawia to samo żądanie', 'It repeats the same request')], T('Przekierowanie mówi przeglądarce, żeby poszła pod adres z Location – zwykle metodą GET.', 'A redirect tells the browser to go to the address in Location – usually with GET.')),
        DJ(3, T('Widok <code>pacjent</code> ma przyjmować także parametr <code>?format=tekst</code>: wtedy zwraca zwykły tekst <code>1: Ola Nowak</code> zamiast JSON-a. Dla nieistniejącego pacjenta nadal 404.', 'The <code>pacjent</code> view must also accept <code>?format=tekst</code>: then it returns plain text <code>1: Ola Nowak</code> instead of JSON. A missing patient still gives 404.'),
          { 'przychodnia/views.py': V3J['przychodnia/views.py'] },
          { 'przychodnia/views.py': V3J['przychodnia/views.py'].replace("from django.http import JsonResponse, Http404", "from django.http import JsonResponse, Http404, HttpResponse").replace("    return JsonResponse({'id': id, 'nazwisko': PACJENCI[id]})", "    if request.GET.get('format') == 'tekst':\n        return HttpResponse(f'{id}: {PACJENCI[id]}', content_type='text/plain')\n    return JsonResponse({'id': id, 'nazwisko': PACJENCI[id]})") },
          c`assert client.get('/pacjenci/1/').json() == {'id': 1, 'nazwisko': 'Ola Nowak'}
r = client.get('/pacjenci/1/?format=tekst')
assert r.content.decode() == '1: Ola Nowak', r.content.decode()
assert client.get('/pacjenci/7/?format=tekst').status_code == 404`, T('Najpierw sprawdź 404, potem <code>request.GET.get(\'format\')</code>.', 'Check 404 first, then <code>request.GET.get(\'format\')</code>.'), { base: V3J }),
        BUG(3, { 'przychodnia/views.py': V3J['przychodnia/views.py'].replace("    return redirect('/pacjenci/')", "    return redirect('pacjenci/')") }, 7, "    return redirect('/pacjenci/')", T('Bez ukośnika na początku przeglądarka dostaje adres względny <code>Location: pacjenci/</code>, który z każdej podstrony prowadzi gdzie indziej (np. z /a/b/ do /a/pacjenci/). Adresy w redirect zaczynaj od <code>/</code> albo używaj nazw widoków.', 'Without a leading slash the browser gets a relative address <code>Location: pacjenci/</code>, which leads somewhere else from each subpage (e.g. from /a/b/ to /a/pacjenci/). Start redirect addresses with <code>/</code> or use view names.'), { base: V3J, noerr: true, check: c`r = client.get('/')
assert r['Location'] == '/pacjenci/', 'Przekierowanie prowadzi do ' + r['Location']` }),
        QZ(3, T('Aplikacja mobilna pobiera listę pacjentów z Django. Który typ odpowiedzi jest najlepszy?', 'A mobile app fetches the list of patients from Django. Which response type is best?'), [T('JsonResponse – dane w formacie JSON', 'JsonResponse – data in JSON format'), T('HttpResponse z HTML-em', 'HttpResponse with HTML'), T('redirect na stronę z listą', 'redirect to a page with the list'), T('Http404', 'Http404')], T('Aplikacje (JS, mobilne) potrzebują danych, nie wyglądu – JSON łatwo zamienić na obiekty.', 'Apps (JS, mobile) need data, not the look – JSON is easy to turn into objects.')),
        QZ(3, T('Kiedy lepiej użyć <code>redirect(..., permanent=True)</code> (301) niż zwykłego 302?', 'When is <code>redirect(..., permanent=True)</code> (301) better than a plain 302?'), [T('Gdy adres zmienił się na stałe (np. nowa struktura strony)', 'When the address changed permanently (e.g. a new site structure)'), T('Po wysłaniu formularza', 'After submitting a form'), T('Po zalogowaniu', 'After logging in'), T('Zawsze – 301 jest szybsze', 'Always – 301 is faster')], T('301 zapamiętują przeglądarki i wyszukiwarki. Po formularzach i logowaniu używamy 302, bo cel zależy od sytuacji.', 'Browsers and search engines remember a 301. After forms and logging in we use 302, because the target depends on the situation.')),
      ],
    },
  ],
});
