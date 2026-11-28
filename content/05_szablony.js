// Dział 5: Szablony – zmienne i filtry, if/for, dziedziczenie i include
const S5_VIEWS = c`from django.shortcuts import render

PACJENCI = [
    {'imie': 'Anna', 'wiek': 34, 'oddzial': 'kardiologia'},
    {'imie': 'Bartek', 'wiek': 7, 'oddzial': 'pediatria'},
    {'imie': 'Celina', 'wiek': 81, 'oddzial': 'kardiologia'},
]


def lista(request):
    return render(request, 'przychodnia/lista.html', {'pacjenci': PACJENCI})


def onas(request):
    return render(request, 'przychodnia/onas.html')
`;
const S5_BASE = c`<!DOCTYPE html>
<html>
<head><title>{% block tytul %}Przychodnia{% endblock %}</title></head>
<body>
<header>Przychodnia Kapi</header>
<main>{% block tresc %}{% endblock %}</main>
{% include 'przychodnia/stopka.html' %}
</body>
</html>
`;
const S5_LISTA = c`{% extends 'przychodnia/baza.html' %}
{% block tytul %}Pacjenci – {{ block.super }}{% endblock %}
{% block tresc %}
<h1>Pacjenci ({{ pacjenci|length }})</h1>
<ul>
{% for p in pacjenci %}
  <li>{{ forloop.counter }}. {{ p.imie }}, {{ p.wiek }} l.</li>
{% empty %}
  <li>Brak pacjentów</li>
{% endfor %}
</ul>
{% endblock %}
`;
const S5_ONAS = c`{% extends 'przychodnia/baza.html' %}
{% block tresc %}<p>Leczymy od 2026 roku.</p>{% endblock %}
`;
const S5_STOPKA = c`<footer>Kontakt: rejestracja@kapi.pl</footer>
`;
const S5 = APP('przychodnia', S5_VIEWS, URLS("path('', views.lista)", "path('onas/', views.onas)"), {
  'przychodnia/templates/przychodnia/baza.html': S5_BASE,
  'przychodnia/templates/przychodnia/lista.html': S5_LISTA,
  'przychodnia/templates/przychodnia/onas.html': S5_ONAS,
  'przychodnia/templates/przychodnia/stopka.html': S5_STOPKA,
});
const S5T = 'przychodnia/templates/przychodnia/';

CH({
  id: '05', icon: { informatyk: '🖼️', lekarz: '📋', sprzedawca: '🏷️' },
  name: { neutral: T('Szablony', 'Templates'), informatyk: T('Ekrany systemu', 'System screens'), lekarz: T('Karty pacjentów', 'Patient charts'), sprzedawca: T('Etykiety i witryny', 'Labels and shop windows') },
  topic: T('Język szablonów Django: zmienne, kropka, filtry, autoescape, if/elif/else, for/empty, forloop, extends, block, block.super, include', 'The Django template language: variables, dot lookup, filters, autoescape, if/elif/else, for/empty, forloop, extends, block, block.super, include'),
  outcomes: T('Tworzy szablony HTML: wyświetla dane z kontekstu, formatuje je filtrami, używa warunków i pętli oraz buduje strony z szablonu bazowego.', 'Builds HTML templates: shows context data, formats it with filters, uses conditions and loops, and builds pages from a base template.'),
  lessons: [
    {
      id: 'zmienne', title: T('Zmienne i filtry', 'Variables and filters'),
      theory: T(`<p>Szablon to HTML z wstawkami. <code>{{ zmienna }}</code> wypisuje wartość z <b>kontekstu</b> (słownika przekazanego do <code>render</code>):</p>
${PRE(`{{ imie }}                 → Anna
{{ pacjent.imie }}         → kropka: klucz słownika, atrybut, metoda bez nawiasów
{{ lista.0 }}              → kropka z liczbą: element listy
{{ imie|upper }}           → ANNA          (filtr po pionowej kresce)
{{ imie|lower|length }}    → 4             (filtry łączysz w łańcuch)
{{ brak|default:"—" }}     → —             (filtr z argumentem po dwukropku)
{{ cena|floatformat:2 }}   → 12.50
{{ tagi|join:", " }}       → a, b, c
{{ opis|truncatechars:10 }}→ Długi tek…
{{ liczba|add:5 }}         → liczba + 5`)}
<ul><li>Nieistniejąca zmienna nie powoduje błędu – wypisuje się pusty napis.</li>
<li>Django <b>escapuje</b> HTML: <code>&lt;b&gt;</code> w danych pojawi się jako tekst, a nie pogrubienie. To ochrona przed XSS. Filtr <code>|safe</code> wyłącza escapowanie – tylko dla zaufanych danych.</li>
<li>W szablonie nie wywołasz funkcji z argumentami – logikę trzymaj w widoku.</li></ul>`,
      `<p>A template is HTML with placeholders. <code>{{ variable }}</code> prints a value from the <b>context</b> (the dict passed to <code>render</code>):</p>
${PRE(`{{ imie }}                 → Anna
{{ pacjent.imie }}         → dot: dict key, attribute, method without parentheses
{{ lista.0 }}              → dot with a number: list item
{{ imie|upper }}           → ANNA          (a filter after the pipe)
{{ imie|lower|length }}    → 4             (filters can be chained)
{{ brak|default:"—" }}     → —             (a filter with an argument after a colon)
{{ cena|floatformat:2 }}   → 12.50
{{ tagi|join:", " }}       → a, b, c
{{ opis|truncatechars:10 }}→ Długi tek…
{{ liczba|add:5 }}         → number + 5`)}
<ul><li>A missing variable does not cause an error – it prints an empty string.</li>
<li>Django <b>escapes</b> HTML: <code>&lt;b&gt;</code> in data shows up as text, not bold. This protects against XSS. The <code>|safe</code> filter turns escaping off – only for trusted data.</li>
<li>You cannot call functions with arguments in a template – keep logic in the view.</li></ul>`),
      ex: [EX(S5, T('Lista pacjentów z szablonu – zobacz kontekst w DevTools.', 'A patient list from a template – see the context in DevTools.'), { req: ['/'] })],
      tasks: [
        TPL(1, '{{ imie|upper }}', "{'imie': 'Kapi'}", ['KAPI', 'Kapi', 'kapi', '{{ imie|upper }}'], T('Filtr <code>upper</code> zamienia litery na wielkie.', 'The <code>upper</code> filter makes letters uppercase.')),
        TPL(1, '{{ pacjent.imie }} ({{ pacjent.wiek }})', "{'pacjent': {'imie': 'Anna', 'wiek': 34}}", ['Anna (34)', '{imie} ({wiek})', ' ()', 'pacjent.imie (pacjent.wiek)'], T('Kropka w szablonie odczytuje klucz słownika.', 'A dot in a template reads a dict key.')),
        TPL(1, 'Lekarz: {{ lekarz|default:"nie przypisano" }}', '{}', ['Lekarz: nie przypisano', 'Lekarz:', 'Lekarz: None', 'Błąd: brak zmiennej lekarz'], T('Brakująca zmienna jest pusta, a <code>default</code> podstawia tekst zastępczy.', 'A missing variable is empty, and <code>default</code> substitutes a fallback.')),
        TPL(1, '{{ produkty|length }} produkty', "{'produkty': ['mleko', 'chleb', 'masło']}", ['3 produkty', '0 produkty', 'mlekochlebmasło produkty', '18 produkty'], T('<code>length</code> zwraca liczbę elementów listy.', '<code>length</code> returns the number of list items.')),
        QZ(1, T('Jak wypisać w szablonie zmienną <code>nazwa</code>?', 'How do you print the <code>nazwa</code> variable in a template?'), ['{{ nazwa }}', '{% nazwa %}', '${nazwa}', '<?= nazwa ?>'], T('Podwójne klamry wypisują wartość; <code>{% %}</code> to tagi (if, for…).', 'Double braces print a value; <code>{% %}</code> are tags (if, for…).')),
        TPL(2, '{{ opis }}', "{'opis': '<b>Promocja</b>'}", ['&lt;b&gt;Promocja&lt;/b&gt;', '<b>Promocja</b>', 'Promocja', T('(nic)', '(nothing)')], T('Autoescape zamienia <code>&lt;</code> i <code>&gt;</code> na encje – przeglądarka pokaże znaczniki jako tekst.', 'Autoescape turns <code>&lt;</code> and <code>&gt;</code> into entities – the browser shows the tags as text.')),
        TPL(2, '{{ cena|floatformat:2 }} zł', "{'cena': 12.5}", ['12.50 zł', '12.5 zł', '13 zł', '12,50 zł'], T('<code>floatformat:2</code> daje dwa miejsca po przecinku (przy LANGUAGE_CODE en-us separatorem jest kropka).', '<code>floatformat:2</code> gives two decimal places (with LANGUAGE_CODE en-us the separator is a dot).')),
        TPL(2, '{{ leki|join:", "|upper }}', "{'leki': ['apap', 'ibuprom']}", ['APAP, IBUPROM', 'apap, ibuprom', "['APAP', 'IBUPROM']", 'APAPIBUPROM'], T('Najpierw <code>join</code> skleja listę, potem <code>upper</code> zmienia wynik.', 'First <code>join</code> glues the list, then <code>upper</code> changes the result.')),
        FILL(2, T('Uzupełnij szablon tak, by wyświetlał pierwszy element listy <code>kolejka</code>, a gdy wiek jest pusty – „?”.', 'Fill in the template so it shows the first item of the <code>kolejka</code> list, and “?” when the age is empty.'), { [S5T + 'onas.html']: c`{% extends 'przychodnia/baza.html' %}
{% block tresc %}Następny: {{ kolejka.___ }}, wiek: {{ wiek|___:"?" }}{% endblock %}
` }, ['0', 'default'], T('Indeks listy po kropce: <code>kolejka.0</code>; tekst zastępczy: <code>default</code>.', 'A list index after a dot: <code>kolejka.0</code>; fallback text: <code>default</code>.'), { base: Object.assign({}, S5, { 'przychodnia/views.py': S5_VIEWS.replace("return render(request, 'przychodnia/onas.html')", "return render(request, 'przychodnia/onas.html', {'kolejka': ['Daria', 'Emil'], 'wiek': None})") }), check: c`assertContains(client.get('/onas/'), 'Następny: Daria, wiek: ?')` }),
        BUG(2, { [S5T + 'lista.html']: S5_LISTA.replace('{{ pacjenci|length }}', '{{ pacjenci|lenght }}') }, 3, '<h1>Pacjenci ({{ pacjenci|length }})</h1>', T('Filtr nazywa się <code>length</code> – literówka w nazwie filtra to TemplateSyntaxError „Invalid filter”.', 'The filter is called <code>length</code> – a typo in a filter name is a TemplateSyntaxError “Invalid filter”.'), { base: S5 }),
        TPL(3, '{{ opis|truncatechars:12 }}', "{'opis': 'Kapibara lubi kąpiele'}", ['Kapibara lu…', 'Kapibara lub', 'Kapibara lubi…', 'Kapibara lubi kąpiele'], T('<code>truncatechars:12</code> daje najwyżej 12 znaków razem z wielokropkiem „…”.', '<code>truncatechars:12</code> gives at most 12 characters including the ellipsis “…”.')),
        TPL(3, '{{ ilosc }} sztuk{{ ilosc|pluralize:"a,i" }}', "{'ilosc': 1}", ['1 sztuka', '1 sztuki', '1 sztuk', '1 sztuka,i'], T('<code>pluralize:"a,i"</code> dopisuje „a” dla 1, a „i” dla innych liczb (polskie formy wymagają więcej, ale to proste rozwiązanie).', '<code>pluralize:"a,i"</code> appends “a” for 1 and “i” for other numbers (Polish forms need more, but this is a simple solution).')),
        DJ(3, T('Widok <code>onas</code> przekazuje <code>notatka</code> z tekstem zawierającym HTML od administratora (zaufane). Wyświetl ją jako HTML (bez escapowania), a pole <code>komentarz</code> od użytkownika – bezpiecznie, z escapowaniem.', 'The <code>onas</code> view passes <code>notatka</code> containing HTML from the administrator (trusted). Show it as HTML (no escaping), and show the user’s <code>komentarz</code> field safely, escaped.'),
          { [S5T + 'onas.html']: c`{% extends 'przychodnia/baza.html' %}
{% block tresc %}
<div>{{ notatka }}</div>
<div>{{ komentarz }}</div>
{% endblock %}
` },
          { [S5T + 'onas.html']: c`{% extends 'przychodnia/baza.html' %}
{% block tresc %}
<div>{{ notatka|safe }}</div>
<div>{{ komentarz }}</div>
{% endblock %}
` },
          c`r = client.get('/onas/')
assertContains(r, '<div><b>Otwarte 8-16</b></div>', html=True)
assertContains(r, '&lt;script&gt;')
assertNotContains(r, '<script>alert(1)</script>')`, T('Tylko <code>notatka</code> dostaje filtr <code>|safe</code>; <code>komentarz</code> zostaw bez zmian.', 'Only <code>notatka</code> gets the <code>|safe</code> filter; leave <code>komentarz</code> as it is.'), { base: Object.assign({}, S5, { 'przychodnia/views.py': S5_VIEWS.replace("return render(request, 'przychodnia/onas.html')", "return render(request, 'przychodnia/onas.html', {\n        'notatka': '<b>Otwarte 8-16</b>',\n        'komentarz': '<script>alert(1)</script>',\n    })") }) }),
      ],
    },
    {
      id: 'ifor', title: T('Warunki i pętle', 'Conditions and loops'),
      theory: T(`<p>Tagi <code>{% ... %}</code> sterują szablonem. Każdy blok trzeba zamknąć (<code>endif</code>, <code>endfor</code>).</p>
${PRE(`{% if wiek >= 18 %}
  dorosły
{% elif wiek >= 13 %}
  nastolatek
{% else %}
  dziecko
{% endif %}

{% if 'kardiologia' in oddzialy and not pilne %} ... {% endif %}

{% for p in pacjenci %}
  {{ forloop.counter }}. {{ p.imie }}{% if not forloop.last %},{% endif %}
{% empty %}
  Brak pacjentów
{% endfor %}`)}
<ul><li>Operatory: <code>== != &lt; &gt; &lt;= &gt;= in not in and or not</code>. Wokół operatorów <b>muszą</b> być spacje.</li>
<li><code>forloop.counter</code> liczy od 1, <code>forloop.counter0</code> od 0; <code>forloop.first</code> i <code>forloop.last</code> mówią, czy to pierwszy/ostatni obrót.</li>
<li><code>{% empty %}</code> wyświetla się, gdy lista jest pusta. <code>{% for k, v in slownik.items %}</code> przechodzi po słowniku.</li></ul>`,
      `<p>Tags <code>{% ... %}</code> control a template. Every block must be closed (<code>endif</code>, <code>endfor</code>).</p>
${PRE(`{% if wiek >= 18 %}
  adult
{% elif wiek >= 13 %}
  teenager
{% else %}
  child
{% endif %}

{% if 'kardiologia' in oddzialy and not pilne %} ... {% endif %}

{% for p in pacjenci %}
  {{ forloop.counter }}. {{ p.imie }}{% if not forloop.last %},{% endif %}
{% empty %}
  No patients
{% endfor %}`)}
<ul><li>Operators: <code>== != &lt; &gt; &lt;= &gt;= in not in and or not</code>. Operators <b>must</b> have spaces around them.</li>
<li><code>forloop.counter</code> counts from 1, <code>forloop.counter0</code> from 0; <code>forloop.first</code> and <code>forloop.last</code> tell you whether it is the first/last pass.</li>
<li><code>{% empty %}</code> shows when the list is empty. <code>{% for k, v in slownik.items %}</code> loops over a dict.</li></ul>`),
      ex: [EX(S5, T('Pętla for z licznikiem i blokiem empty.', 'A for loop with a counter and an empty block.'), { req: ['/'] })],
      tasks: [
        TPL(1, '{% if wiek >= 18 %}dorosły{% else %}dziecko{% endif %}', "{'wiek': 7}", ['dziecko', 'dorosły', 'dorosłydziecko', T('(nic)', '(nothing)')], T('7 &lt; 18, więc wykonuje się gałąź else.', '7 &lt; 18, so the else branch runs.')),
        TPL(1, '{% for x in leki %}[{{ x }}]{% endfor %}', "{'leki': ['A', 'B', 'C']}", ['[A][B][C]', '[ABC]', "['A', 'B', 'C']", '[x][x][x]'], T('Pętla powtarza treść dla każdego elementu.', 'The loop repeats the content for each item.')),
        TPL(1, '{% for x in koszyk %}{{ x }}{% empty %}Koszyk jest pusty{% endfor %}', "{'koszyk': []}", ['Koszyk jest pusty', T('(nic)', '(nothing)'), '[]', 'None'], T('Dla pustej listy wyświetla się blok <code>empty</code>.', 'For an empty list the <code>empty</code> block shows.')),
        QZ(1, T('Którym tagiem kończy się blok pętli?', 'Which tag ends a loop block?'), ['{% endfor %}', '{% end %}', '{% /for %}', '{% done %}'], T('Każdy blok ma swój tag końcowy: endfor, endif, endblock.', 'Every block has its closing tag: endfor, endif, endblock.')),
        TPL(1, '{% for p in pacjenci %}{{ forloop.counter }}{% endfor %}', "{'pacjenci': ['Anna', 'Bartek', 'Celina']}", ['123', '012', 'AnnaBartekCelina', '333'], T('<code>forloop.counter</code> liczy od 1.', '<code>forloop.counter</code> counts from 1.')),
        TPL(2, '{% for x in tagi %}{{ x }}{% if not forloop.last %}, {% endif %}{% endfor %}', "{'tagi': ['serwer', 'sieć', 'drukarka']}", ['serwer, sieć, drukarka', 'serwer, sieć, drukarka, ', 'serwersiećdrukarka', ', serwer, sieć, drukarka'], T('Przecinek nie pojawia się po ostatnim elemencie.', 'There is no comma after the last item.')),
        TPL(2, '{% if wiek >= 65 %}senior{% elif wiek >= 18 %}dorosły{% else %}dziecko{% endif %}', "{'wiek': 34}", ['dorosły', 'senior', 'dziecko', 'seniordorosły'], T('Pierwszy warunek jest fałszywy, drugi prawdziwy – działa elif.', 'The first condition is false, the second true – elif runs.')),
        TPL(2, "{% if 'kawa' in koszyk and not promocja %}Bez rabatu{% else %}Rabat{% endif %}", "{'koszyk': ['kawa', 'mleko'], 'promocja': True}", ['Rabat', 'Bez rabatu', 'Rabat Bez rabatu', T('(nic)', '(nothing)')], T('<code>not promocja</code> jest fałszem, więc całe <code>and</code> jest fałszem.', '<code>not promocja</code> is false, so the whole <code>and</code> is false.')),
        BUG(2, { [S5T + 'lista.html']: S5_LISTA.replace('{% endfor %}', '{% endif %}') }, 9, '{% endfor %}', T('Pętlę <code>for</code> zamyka <code>endfor</code>, a nie <code>endif</code> – Django zgłasza błąd niezamkniętego bloku.', 'A <code>for</code> loop is closed by <code>endfor</code>, not <code>endif</code> – Django reports an unclosed block.'), { base: S5 }),
        FILL(2, T('Uzupełnij pętlę po słowniku <code>ceny</code> (klucz – produkt, wartość – cena).', 'Complete the loop over the <code>ceny</code> dict (key – product, value – price).'), { [S5T + 'onas.html']: c`{% extends 'przychodnia/baza.html' %}
{% block tresc %}{% for nazwa, cena in ceny.___ %}{{ nazwa }}={{ cena }};{% ___ %}{% endblock %}
` }, ['items', 'endfor'], T('Pary klucz–wartość dają <code>ceny.items</code> (bez nawiasów); pętlę zamyka <code>endfor</code>.', 'Key–value pairs come from <code>ceny.items</code> (no parentheses); <code>endfor</code> closes the loop.'), { base: Object.assign({}, S5, { 'przychodnia/views.py': S5_VIEWS.replace("return render(request, 'przychodnia/onas.html')", "return render(request, 'przychodnia/onas.html', {'ceny': {'wizyta': 150, 'usg': 220}})") }), check: c`assertContains(client.get('/onas/'), 'wizyta=150;usg=220;')` }),
        BUG(3, { [S5T + 'lista.html']: S5_LISTA.replace('{% for p in pacjenci %}\n  <li>', '{% for p in pacjenci %}\n  {% if p.wiek>=18 %}<li>').replace(' l.</li>', ' l.</li>{% endif %}') }, 6, '  {% if p.wiek >= 18 %}<li>{{ forloop.counter }}. {{ p.imie }}, {{ p.wiek }} l.</li>{% endif %}', T('W tagu <code>if</code> operator musi być otoczony spacjami: <code>p.wiek &gt;= 18</code>.', 'In an <code>if</code> tag the operator must have spaces around it: <code>p.wiek &gt;= 18</code>.'), { base: S5 }),
        DJ(3, T('Na liście pacjentów oznacz osoby z oddziału kardiologii klasą: <code>&lt;li class="kardio"&gt;</code>, pozostałe zwykłym <code>&lt;li&gt;</code>. Pod listą dopisz „Seniorów: N”, gdzie N to liczba pacjentów w wieku 65+ (policz w widoku i przekaż jako <code>seniorzy</code>).', 'On the patient list mark people from cardiology with a class: <code>&lt;li class="kardio"&gt;</code>, others with a plain <code>&lt;li&gt;</code>. Below the list add “Seniorów: N”, where N is the number of patients aged 65+ (count it in the view and pass it as <code>seniorzy</code>).'),
          { 'przychodnia/views.py': S5_VIEWS, [S5T + 'lista.html']: S5_LISTA },
          { 'przychodnia/views.py': S5_VIEWS.replace("    return render(request, 'przychodnia/lista.html', {'pacjenci': PACJENCI})", "    seniorzy = len([p for p in PACJENCI if p['wiek'] >= 65])\n    return render(request, 'przychodnia/lista.html', {'pacjenci': PACJENCI, 'seniorzy': seniorzy})"),
            [S5T + 'lista.html']: S5_LISTA.replace('  <li>{{ forloop.counter }}', "  <li{% if p.oddzial == 'kardiologia' %} class=\"kardio\"{% endif %}>{{ forloop.counter }}").replace('</ul>\n', '</ul>\n<p>Seniorów: {{ seniorzy }}</p>\n') },
          c`r = client.get('/')
assertContains(r, '<li class="kardio">1. Anna, 34 l.</li>', html=True)
assertContains(r, '<li>2. Bartek, 7 l.</li>', html=True)
assertContains(r, '<li class="kardio">3. Celina, 81 l.</li>', html=True)
assertContains(r, 'Seniorów: 1')
assert r.context['seniorzy'] == 1, 'przekaż seniorzy w kontekście'`, T('W pętli: <code>&lt;li{% if p.oddzial == \'kardiologia\' %} class="kardio"{% endif %}&gt;</code>. W widoku: <code>len([p for p in PACJENCI if p[\'wiek\'] &gt;= 65])</code>.', 'In the loop: <code>&lt;li{% if p.oddzial == \'kardiologia\' %} class="kardio"{% endif %}&gt;</code>. In the view: <code>len([p for p in PACJENCI if p[\'wiek\'] &gt;= 65])</code>.'), { base: S5 }),
        TPL(3, '{% for w in wiersze %}{% cycle "jasny" "ciemny" %} {% endfor %}', "{'wiersze': [1, 2, 3]}", ['jasny ciemny jasny', 'jasny ciemny', 'jasny jasny jasny', 'jasnyciemny jasnyciemny jasnyciemny'], T('<code>cycle</code> wybiera kolejną wartość w każdym obrocie i wraca na początek.', '<code>cycle</code> picks the next value on each pass and starts over.')),
      ],
    },
    {
      id: 'dziedziczenie', title: T('Dziedziczenie i include', 'Inheritance and include'),
      theory: T(`<p>Wspólny układ strony (nagłówek, menu, stopka) trzymasz w <b>szablonie bazowym</b>. Strony go rozszerzają i podmieniają tylko <b>bloki</b>.</p>
${PRE(`<!-- baza.html -->
<title>{% block tytul %}Przychodnia{% endblock %}</title>
<main>{% block tresc %}{% endblock %}</main>
{% include 'przychodnia/stopka.html' %}

<!-- lista.html -->
{% extends 'przychodnia/baza.html' %}            ← musi być pierwszym tagiem
{% block tytul %}Pacjenci – {{ block.super }}{% endblock %}
{% block tresc %}<h1>Pacjenci</h1>...{% endblock %}`)}
<ul><li>Bloku niezdefiniowanego w dziecku zostaje domyślna treść z bazy; <code>{{ block.super }}</code> wstawia treść rodzica.</li>
<li>Tekst poza blokami w szablonie potomnym jest <b>pomijany</b>.</li>
<li><code>{% include 'plik.html' %}</code> wkleja inny szablon (z bieżącym kontekstem); <code>with x=...</code> dodaje zmienne.</li>
<li>Szablony aplikacji leżą w <code>aplikacja/templates/aplikacja/</code> – podkatalog z nazwą aplikacji chroni przed konfliktem nazw. Wspólne szablony projektu – w katalogu z <code>TEMPLATES['DIRS']</code>.</li></ul>`,
      `<p>The common page layout (header, menu, footer) goes into a <b>base template</b>. Pages extend it and replace only the <b>blocks</b>.</p>
${PRE(`<!-- baza.html -->
<title>{% block tytul %}Przychodnia{% endblock %}</title>
<main>{% block tresc %}{% endblock %}</main>
{% include 'przychodnia/stopka.html' %}

<!-- lista.html -->
{% extends 'przychodnia/baza.html' %}            ← must be the first tag
{% block tytul %}Pacjenci – {{ block.super }}{% endblock %}
{% block tresc %}<h1>Pacjenci</h1>...{% endblock %}`)}
<ul><li>A block not defined in the child keeps the default content from the base; <code>{{ block.super }}</code> inserts the parent’s content.</li>
<li>Text outside blocks in a child template is <b>ignored</b>.</li>
<li><code>{% include 'file.html' %}</code> pastes another template (with the current context); <code>with x=...</code> adds variables.</li>
<li>App templates live in <code>app/templates/app/</code> – the subfolder named after the app prevents name clashes. Shared project templates go in a folder from <code>TEMPLATES['DIRS']</code>.</li></ul>`),
      ex: [EX(S5, T('Dwie strony z jednej bazy – porównaj tytuł karty.', 'Two pages from one base – compare the tab title.'), { req: ['/', '/onas/'] })],
      tasks: [
        RESP(1, S5, '/onas/', ['200 Przychodnia Przychodnia Kapi Leczymy od 2026 roku. Kontakt: rejestracja@kapi.pl', '200 Leczymy od 2026 roku.', '200 Przychodnia Kapi Kontakt: rejestracja@kapi.pl', '404'], T('Strona dziedziczy nagłówek, tytuł i stopkę z bazy, a podmienia tylko blok <code>tresc</code>.', 'The page inherits the header, title and footer from the base and replaces only the <code>tresc</code> block.')),
        QZ(1, T('Gdzie musi stać <code>{% extends %}</code> w szablonie potomnym?', 'Where must <code>{% extends %}</code> be in a child template?'), [T('Jako pierwszy tag w pliku', 'As the first tag in the file'), T('Na samym końcu', 'At the very end'), T('W bloku tresc', 'Inside the tresc block'), T('Gdziekolwiek', 'Anywhere')], T('Django wymaga, by extends był pierwszym tagiem szablonu.', 'Django requires extends to be the first tag in the template.')),
        QZ(1, T('Co robi <code>{% include \'stopka.html\' %}</code>?', 'What does <code>{% include \'stopka.html\' %}</code> do?'), [T('Wstawia w tym miejscu wyrenderowany szablon stopka.html', 'Inserts the rendered stopka.html template at this spot'), T('Dziedziczy po stopka.html', 'Inherits from stopka.html'), T('Dodaje link do stopka.html', 'Adds a link to stopka.html'), T('Importuje plik Pythona', 'Imports a Python file')], T('include to „wklej tutaj”, extends to „zbuduj na podstawie”.', 'include means “paste here”, extends means “build on top of”.')),
        QZ(1, T('Pod jaką ścieżką trzymać szablon <code>lista.html</code> aplikacji <code>przychodnia</code>?', 'Where do you keep the <code>lista.html</code> template of the <code>przychodnia</code> app?'), ['przychodnia/templates/przychodnia/lista.html', 'przychodnia/lista.html', 'templates/lista.py', 'przychodnia/views/lista.html'], T('Podkatalog z nazwą aplikacji wewnątrz templates – wtedy w render piszesz <code>\'przychodnia/lista.html\'</code>.', 'A subfolder named after the app inside templates – then in render you write <code>\'przychodnia/lista.html\'</code>.')),
        FILL(1, T('Uzupełnij szablon strony „O nas”, by rozszerzał bazę i wypełniał blok treści.', 'Fill in the “O nas” template so it extends the base and fills the content block.'), { [S5T + 'onas.html']: c`{% ___ 'przychodnia/baza.html' %}
{% block ___ %}<p>Leczymy od 2026 roku.</p>{% endblock %}
` }, ['extends', 'tresc'], T('<code>extends</code> + nazwa bloku z bazy: <code>tresc</code>.', '<code>extends</code> + the block name from the base: <code>tresc</code>.'), { base: S5, check: c`r = client.get('/onas/')
assertContains(r, 'Przychodnia Kapi')
assertContains(r, '<main><p>Leczymy od 2026 roku.</p></main>', html=True)` }),
        RESP(2, S5, '/', ['200 Pacjenci – Przychodnia Przychodnia Kapi Pacjenci (3) 1. Anna, 34 l. 2. Bartek, 7 l. 3. Celina, 81 l. Kontakt: rejestracja@kapi.pl', '200 Pacjenci Przychodnia Kapi Pacjenci (3) 1. Anna, 34 l. 2. Bartek, 7 l. 3. Celina, 81 l. Kontakt: rejestracja@kapi.pl', '200 Pacjenci – {{ block.super }} Przychodnia Kapi Pacjenci (3) Kontakt: rejestracja@kapi.pl', '500'], T('<code>{{ block.super }}</code> dokleja domyślny tytuł z bazy: „Pacjenci – Przychodnia”.', '<code>{{ block.super }}</code> appends the default base title: “Pacjenci – Przychodnia”.')),
        RESP(2, Object.assign({}, S5, { [S5T + 'onas.html']: S5_ONAS + 'Tekst poza blokiem\n' }), '/onas/', ['200 Przychodnia Przychodnia Kapi Leczymy od 2026 roku. Kontakt: rejestracja@kapi.pl', '200 Przychodnia Przychodnia Kapi Leczymy od 2026 roku. Tekst poza blokiem Kontakt: rejestracja@kapi.pl', '200 Tekst poza blokiem', '500'], T('W szablonie z extends liczy się tylko treść bloków – reszta jest pomijana.', 'In a template with extends only block content counts – the rest is ignored.')),
        BUG(2, { [S5T + 'onas.html']: c`{% extends 'przychodnia/base.html' %}
{% block tresc %}<p>Leczymy od 2026 roku.</p>{% endblock %}
` }, 0, "{% extends 'przychodnia/baza.html' %}", T('Plik bazy nazywa się <code>baza.html</code> – Django zgłasza TemplateDoesNotExist.', 'The base file is called <code>baza.html</code> – Django raises TemplateDoesNotExist.'), { base: S5, path: '/onas/' }),
        BUG(2, { [S5T + 'baza.html']: S5_BASE.replace('{% block tresc %}{% endblock %}', '{% block tresc %}{% endblock %}').replace('<title>{% block tytul %}Przychodnia{% endblock %}</title>', '<title>{% block tytul %}Przychodnia{% endblock %}</title>').replace("{% include 'przychodnia/stopka.html' %}", "{% include przychodnia/stopka.html %}") }, 6, "{% include 'przychodnia/stopka.html' %}", T('Nazwę szablonu w include podajemy w cudzysłowie – inaczej Django traktuje ją jak zmienną.', 'The template name in include must be quoted – otherwise Django treats it as a variable.'), { base: S5, path: '/onas/' }),
        TPL(2, "{% include 'karta.html' with imie='Ola' %}", "{}", ['Karta: Ola', 'Karta: ', "{% include 'karta.html' %}", 'Karta: imie'], T('<code>with</code> przekazuje do wklejanego szablonu dodatkową zmienną.', '<code>with</code> passes an extra variable to the included template.'), { tplfiles: { 'karta.html': 'Karta: {{ imie }}' } }),
        DJ(3, T('Dodaj do bazy blok <code>menu</code> z domyślnym linkiem <code>&lt;a href="/"&gt;Pacjenci&lt;/a&gt;</code>. Na stronie „O nas” rozszerz menu (zachowaj link z bazy przez <code>block.super</code>) o <code>&lt;a href="/onas/"&gt;O nas&lt;/a&gt;</code>.', 'Add a <code>menu</code> block to the base with a default link <code>&lt;a href="/"&gt;Pacjenci&lt;/a&gt;</code>. On the “O nas” page extend the menu (keep the base link via <code>block.super</code>) with <code>&lt;a href="/onas/"&gt;O nas&lt;/a&gt;</code>.'),
          { [S5T + 'baza.html']: S5_BASE, [S5T + 'onas.html']: S5_ONAS },
          { [S5T + 'baza.html']: S5_BASE.replace('<header>Przychodnia Kapi</header>\n', '<header>Przychodnia Kapi</header>\n<nav>{% block menu %}<a href="/">Pacjenci</a>{% endblock %}</nav>\n'), [S5T + 'onas.html']: S5_ONAS + '{% block menu %}{{ block.super }} <a href="/onas/">O nas</a>{% endblock %}\n' },
          c`r = client.get('/onas/')
assertContains(r, '<a href="/">Pacjenci</a>', html=True)
assertContains(r, '<a href="/onas/">O nas</a>', html=True)
r2 = client.get('/')
assertContains(r2, '<a href="/">Pacjenci</a>', html=True)
assertNotContains(r2, 'O nas')`, T('W bazie: <code>{% block menu %}&lt;a href="/"&gt;Pacjenci&lt;/a&gt;{% endblock %}</code>; w onas.html: <code>{% block menu %}{{ block.super }} &lt;a ...&gt;O nas&lt;/a&gt;{% endblock %}</code>.', 'In the base: <code>{% block menu %}&lt;a href="/"&gt;Pacjenci&lt;/a&gt;{% endblock %}</code>; in onas.html: <code>{% block menu %}{{ block.super }} &lt;a ...&gt;O nas&lt;/a&gt;{% endblock %}</code>.'), { base: S5 }),
        DJ(3, T('Wydziel wiersz pacjenta do osobnego szablonu <code>przychodnia/wiersz.html</code> i wklej go w pętli przez <code>include</code>. Wiersz ma wyglądać tak samo jak teraz.', 'Move the patient row into a separate template <code>przychodnia/wiersz.html</code> and paste it in the loop with <code>include</code>. The row must look the same as now.'),
          { [S5T + 'lista.html']: S5_LISTA, [S5T + 'wiersz.html']: '' },
          { [S5T + 'lista.html']: S5_LISTA.replace("  <li>{{ forloop.counter }}. {{ p.imie }}, {{ p.wiek }} l.</li>", "  {% include 'przychodnia/wiersz.html' %}"), [S5T + 'wiersz.html']: '<li>{{ forloop.counter }}. {{ p.imie }}, {{ p.wiek }} l.</li>\n' },
          c`r = client.get('/')
assertContains(r, '<li>2. Bartek, 7 l.</li>', html=True)
assertTemplateUsed(r, 'przychodnia/wiersz.html')
assert 'include' in read('przychodnia/templates/przychodnia/lista.html'), 'użyj {% include %} w lista.html'`, T('W lista.html: <code>{% include \'przychodnia/wiersz.html\' %}</code> – include widzi zmienne pętli (p, forloop).', 'In lista.html: <code>{% include \'przychodnia/wiersz.html\' %}</code> – include sees the loop variables (p, forloop).'), { base: S5 }),
        QZ(3, T('Szablon <code>lista.html</code> jest w <code>przychodnia/templates/</code> i w <code>sklep/templates/</code> (bez podkatalogów). Co pokaże <code>render(request, \'lista.html\')</code>?', '<code>lista.html</code> is in <code>przychodnia/templates/</code> and in <code>sklep/templates/</code> (no subfolders). What does <code>render(request, \'lista.html\')</code> show?'), [T('Pierwszy znaleziony – z aplikacji wyżej w INSTALLED_APPS', 'The first one found – from the app higher in INSTALLED_APPS'), T('Ten z aplikacji, z której pochodzi widok', 'The one from the view’s app'), T('Błąd – dwa pliki o tej samej nazwie', 'An error – two files with the same name'), T('Oba, jeden pod drugim', 'Both, one after the other')], T('Django nie wie, z której aplikacji jest widok – dlatego dajemy podkatalog z nazwą aplikacji.', 'Django does not know which app the view is from – that is why we add a subfolder named after the app.')),
        TPL(3, "{% for p in pacjenci %}{% include 'p.html' %}{% endfor %}", "{'pacjenci': ['Ala', 'Ola']}", ['1:Ala 2:Ola ', ':Ala :Ola ', '1:Ala 1:Ola ', "{% include 'p.html' %}"], T('Wklejony szablon dostaje bieżący kontekst – także <code>forloop</code> i zmienną pętli.', 'The included template gets the current context – including <code>forloop</code> and the loop variable.'), { tplfiles: { 'p.html': '{{ forloop.counter }}:{{ p }} ' } }),
      ],
    },
  ],
});
