// Dział 9: CRUD – dodawanie, modyfikacja, usuwanie, get_object_or_404, stan aplikacji zależny od danych
const C9_MODEL = c`from django.db import models


class Zgloszenie(models.Model):
    tytul = models.CharField(max_length=100)
    priorytet = models.IntegerField(default=2)
    zamkniete = models.BooleanField(default=False)

    def __str__(self):
        return self.tytul
`;
const C9_VIEWS = c`from django.shortcuts import render, redirect, get_object_or_404
from django.views.decorators.http import require_POST
from .models import Zgloszenie


def lista(request):
    return render(request, 'helpdesk/lista.html', {'zgloszenia': Zgloszenie.objects.all()})


def dodaj(request):
    if request.method == 'POST':
        Zgloszenie.objects.create(tytul=request.POST['tytul'], priorytet=int(request.POST.get('priorytet', 2)))
        return redirect('lista')
    return render(request, 'helpdesk/dodaj.html')


@require_POST
def zamknij(request, pk):
    z = get_object_or_404(Zgloszenie, pk=pk)
    z.zamkniete = True
    z.save()
    return redirect('lista')


@require_POST
def usun(request, pk):
    get_object_or_404(Zgloszenie, pk=pk).delete()
    return redirect('lista')
`;
const C9_LISTA = c`<h1>Zgłoszenia ({{ zgloszenia|length }})</h1>
<ul>
{% for z in zgloszenia %}
  <li>{{ z.tytul }} [{{ z.priorytet }}]
    {% if z.zamkniete %}✔ zamknięte{% else %}
    <form method="post" action="{% url 'zamknij' z.pk %}">{% csrf_token %}<button>Zamknij</button></form>
    {% endif %}
  </li>
{% empty %}
  <li>Brak zgłoszeń</li>
{% endfor %}
</ul>
<a href="{% url 'dodaj' %}">Nowe zgłoszenie</a>
`;
const C9_DODAJ = c`<h1>Nowe zgłoszenie</h1>
<form method="post">
  {% csrf_token %}
  <input name="tytul" required>
  <select name="priorytet">
    <option value="1">niski</option>
    <option value="2" selected>średni</option>
    <option value="3">wysoki</option>
  </select>
  <button>Dodaj</button>
</form>
`;
const C9_URLS = URLS("path('', views.lista, name='lista')", "path('dodaj/', views.dodaj, name='dodaj')", "path('<int:pk>/zamknij/', views.zamknij, name='zamknij')", "path('<int:pk>/usun/', views.usun, name='usun')");
const C9 = APP('helpdesk', C9_VIEWS, C9_URLS, {
  'helpdesk/models.py': C9_MODEL,
  'helpdesk/templates/helpdesk/lista.html': C9_LISTA,
  'helpdesk/templates/helpdesk/dodaj.html': C9_DODAJ,
});
const C9_DB = c`from helpdesk.models import Zgloszenie
Zgloszenie.objects.create(tytul='Drukarka nie drukuje', priorytet=3)
Zgloszenie.objects.create(tytul='Brak internetu', priorytet=3, zamkniete=True)
Zgloszenie.objects.create(tytul='Nowa mysz', priorytet=1)
`;
const C9I = c`from helpdesk.models import Zgloszenie
`;
const SH9 = (l, code, opts, why, o = {}) => SHELL(l, C9, C9I + code, opts, why, Object.assign({ db: C9_DB, show: ['helpdesk/models.py'] }, o));
const POST = (path, data) => ({ method: 'POST', path, data: data || {}, form: true });

CH({
  id: '09', icon: { informatyk: '🛠️', lekarz: '🩺', sprzedawca: '🛒' },
  name: { neutral: T('CRUD', 'CRUD'), informatyk: T('Obsługa zgłoszeń', 'Ticket handling'), lekarz: T('Rejestracja wizyt', 'Appointment desk'), sprzedawca: T('Obsługa zamówień', 'Order handling') },
  topic: T('Tworzenie (create, save), odczyt, modyfikacja (save, update, get_or_create, update_or_create), usuwanie (delete), get_object_or_404, require_POST, wzorzec POST–przekierowanie–GET, wygląd strony zależny od danych', 'Create (create, save), read, update (save, update, get_or_create, update_or_create), delete, get_object_or_404, require_POST, the POST–redirect–GET pattern, a page that depends on data'),
  outcomes: T('Tworzy aplikację wykonującą pełny cykl CRUD na danych w bazie i zmieniającą wygląd strony w zależności od ich stanu.', 'Builds an app that performs the full CRUD cycle on database data and changes the page depending on its state.'),
  lessons: [
    {
      id: 'dodawanie', title: T('Dodawanie rekordów', 'Adding records'),
      theory: T(`<p><b>CRUD</b> to cztery operacje na danych: Create, Read, Update, Delete. Nowy rekord tworzysz na dwa sposoby:</p>
${PRE(`Zgloszenie.objects.create(tytul='Brak internetu', priorytet=3)   # INSERT od razu

z = Zgloszenie(tytul='Nowa mysz')    # obiekt tylko w Pythonie (z.pk is None)
z.priorytet = 1
z.save()                             # INSERT – teraz z.pk ma numer`)}
<p>W aplikacji dane przychodzą z formularza metodą <b>POST</b>. Po zapisie <b>przekieruj</b> użytkownika (wzorzec POST–Redirect–GET) – odświeżenie strony nie doda wtedy rekordu drugi raz:</p>
${PRE(`def dodaj(request):
    if request.method == 'POST':
        Zgloszenie.objects.create(tytul=request.POST['tytul'],
                                  priorytet=int(request.POST.get('priorytet', 2)))
        return redirect('lista')                 # 302 → GET /
    return render(request, 'helpdesk/dodaj.html')   # GET: pusty formularz`)}
<p>Dane z <code>request.POST</code> to zawsze <b>teksty</b> – liczby zamieniaj przez <code>int()</code>. Walidację zrobimy wygodniej formularzami Django (dział 10).</p>`,
      `<p><b>CRUD</b> is the four data operations: Create, Read, Update, Delete. You create a new record in two ways:</p>
${PRE(`Zgloszenie.objects.create(tytul='Brak internetu', priorytet=3)   # INSERT right away

z = Zgloszenie(tytul='Nowa mysz')    # an object only in Python (z.pk is None)
z.priorytet = 1
z.save()                             # INSERT – now z.pk has a number`)}
<p>In an app, data comes from a form via <b>POST</b>. After saving, <b>redirect</b> the user (the POST–Redirect–GET pattern) – then refreshing the page does not add the record a second time:</p>
${PRE(`def dodaj(request):
    if request.method == 'POST':
        Zgloszenie.objects.create(tytul=request.POST['tytul'],
                                  priorytet=int(request.POST.get('priorytet', 2)))
        return redirect('lista')                 # 302 → GET /
    return render(request, 'helpdesk/dodaj.html')   # GET: an empty form`)}
<p>Data from <code>request.POST</code> is always <b>text</b> – convert numbers with <code>int()</code>. We will validate more conveniently with Django forms (chapter 10).</p>`),
      ex: [EX(C9, T('Dodaj zgłoszenie w przeglądarce i zobacz w DevTools: POST, potem 302 i GET.', 'Add a ticket in the browser and see in DevTools: POST, then 302 and GET.'), { req: ['/', '/dodaj/'], db: C9_DB })],
      tasks: [
        RESP(1, C9, POST('/dodaj/', { tytul: 'Monitor miga', priorytet: '2' }), ['302', '200 Zgłoszenia (4)', '201', '404'], T('Po zapisie widok przekierowuje na listę – status 302.', 'After saving the view redirects to the list – status 302.'), { db: C9_DB }),
        SH9(1, c`z = Zgloszenie(tytul='Klawiatura')
print(z.pk)
z.save()
print(z.pk)`, ['None\n4', '4\n4', 'None\nNone', '0\n4'], T('Przed save() obiektu nie ma w bazie, więc nie ma klucza; po zapisie dostaje kolejny numer (4).', 'Before save() the object is not in the database, so it has no key; after saving it gets the next number (4).')),
        QZ(1, T('Dlaczego po zapisaniu danych z formularza robimy <code>redirect</code>?', 'Why do we <code>redirect</code> after saving form data?'), [T('Odświeżenie strony nie wyśle POST ponownie i nie doda duplikatu', 'Refreshing the page will not resend the POST and add a duplicate'), T('Bo render nie działa po POST', 'Because render does not work after POST'), T('Bo tak szybciej', 'Because it is faster'), T('Bo baza wymaga przekierowania', 'Because the database requires a redirect')], T('Wzorzec POST–Redirect–GET.', 'The POST–Redirect–GET pattern.')),
        QZ(1, T('Jaki typ ma <code>request.POST[\'priorytet\']</code> dla wartości 3 z formularza?', 'What type is <code>request.POST[\'priorytet\']</code> for the value 3 from a form?'), [T('str – tekst „3”', 'str – the text “3”'), 'int', 'float', 'bool'], T('Wszystko z formularza HTML to tekst – zamień przez int().', 'Everything from an HTML form is text – convert with int().')),
        SH9(2, c`Zgloszenie.objects.create(tytul='Wolny komputer')
print(Zgloszenie.objects.count(), Zgloszenie.objects.last().priorytet)`, ['4 2', '3 2', '4 None', '4 0'], T('create od razu zapisuje; brakujący priorytet bierze default=2.', 'create saves right away; the missing priority takes default=2.')),
        FILL(2, T('Uzupełnij widok dodawania: zapisz zgłoszenie i przekieruj na listę.', 'Fill in the add view: save the ticket and redirect to the list.'), { 'helpdesk/views.py': C9_VIEWS.replace("        Zgloszenie.objects.create(tytul=request.POST['tytul'], priorytet=int(request.POST.get('priorytet', 2)))\n        return redirect('lista')", "        Zgloszenie.objects.___(tytul=request.___['tytul'], priorytet=int(request.POST.get('priorytet', 2)))\n        return ___('lista')") }, ['create', 'POST', 'redirect'], T('<code>objects.create</code>, dane z <code>request.POST</code>, potem <code>redirect</code>.', '<code>objects.create</code>, data from <code>request.POST</code>, then <code>redirect</code>.'), { base: C9, db: C9_DB, check: c`from helpdesk.models import Zgloszenie
r = client.post('/dodaj/', {'tytul': 'Skaner', 'priorytet': '1'})
assertRedirects(r, '/')
z = Zgloszenie.objects.last()
assert z.tytul == 'Skaner' and z.priorytet == 1` }),
        BUG(2, { 'helpdesk/views.py': C9_VIEWS.replace("        return redirect('lista')\n    return render(request, 'helpdesk/dodaj.html')", "        return render(request, 'helpdesk/lista.html', {'zgloszenia': Zgloszenie.objects.all()})\n    return render(request, 'helpdesk/dodaj.html')") }, 12, "        return redirect('lista')", T('Po zapisie widok renderuje listę zamiast przekierować – odświeżenie (F5) wyśle formularz jeszcze raz i doda duplikat.', 'After saving the view renders the list instead of redirecting – a refresh (F5) resends the form and adds a duplicate.'), { base: C9, db: C9_DB, noerr: true, check: c`r = client.post('/dodaj/', {'tytul': 'Skaner'})
assert r.status_code == 302, f'po POST oczekiwano przekierowania 302, a jest {r.status_code}'` }),
        RESP(2, C9, POST('/dodaj/', {}), ['500', '302', '200', '400'], T('Brak pola <code>tytul</code> w POST – <code>request.POST[\'tytul\']</code> zgłasza MultiValueDictKeyError, a nieobsłużony wyjątek to błąd serwera 500. Bezpieczniej: <code>request.POST.get(\'tytul\', \'\')</code> i sprawdzenie wartości.', 'No <code>tytul</code> field in POST – <code>request.POST[\'tytul\']</code> raises MultiValueDictKeyError, and an unhandled exception is a 500 server error. Safer: <code>request.POST.get(\'tytul\', \'\')</code> and checking the value.'), { db: C9_DB }),
        DJ(3, T('Widok <code>dodaj</code> nie może zapisać zgłoszenia z pustym tytułem (także same spacje) ani z priorytetem spoza 1–3. Wtedy ma ponownie wyświetlić formularz (status 200) z komunikatem „Popraw dane”.', 'The <code>dodaj</code> view must not save a ticket with an empty title (spaces only count as empty) or a priority outside 1–3. Then it must show the form again (status 200) with the message “Popraw dane”.'),
          { 'helpdesk/views.py': C9_VIEWS, 'helpdesk/templates/helpdesk/dodaj.html': C9_DODAJ },
          { 'helpdesk/views.py': C9_VIEWS.replace("        Zgloszenie.objects.create(tytul=request.POST['tytul'], priorytet=int(request.POST.get('priorytet', 2)))\n        return redirect('lista')\n    return render(request, 'helpdesk/dodaj.html')", "        tytul = request.POST.get('tytul', '').strip()\n        priorytet = request.POST.get('priorytet', '2')\n        if tytul and priorytet in ('1', '2', '3'):\n            Zgloszenie.objects.create(tytul=tytul, priorytet=int(priorytet))\n            return redirect('lista')\n        return render(request, 'helpdesk/dodaj.html', {'blad': 'Popraw dane'})\n    return render(request, 'helpdesk/dodaj.html')"), 'helpdesk/templates/helpdesk/dodaj.html': C9_DODAJ.replace('<h1>Nowe zgłoszenie</h1>\n', '<h1>Nowe zgłoszenie</h1>\n{% if blad %}<p class="blad">{{ blad }}</p>{% endif %}\n') },
          c`from helpdesk.models import Zgloszenie
assertContains(client.post('/dodaj/', {'tytul': '   '}), 'Popraw dane')
assertContains(client.post('/dodaj/', {'tytul': 'Ekran', 'priorytet': '7'}), 'Popraw dane')
assertContains(client.post('/dodaj/', {'tytul': 'Ekran', 'priorytet': 'abc'}), 'Popraw dane')
assert Zgloszenie.objects.count() == 3, 'błędne dane nie mogą trafić do bazy'
assertRedirects(client.post('/dodaj/', {'tytul': ' Ekran ', 'priorytet': '3'}), '/')
assert Zgloszenie.objects.last().tytul == 'Ekran', 'zapisz tytuł bez spacji z brzegów'
assertNotContains(client.get('/dodaj/'), 'Popraw dane')`, T('Pobierz dane przez <code>.get(..., \'\')</code>, sprawdź <code>tytul.strip()</code> i <code>priorytet in (\'1\', \'2\', \'3\')</code>; przy błędzie <code>render</code> z <code>{\'blad\': \'Popraw dane\'}</code>, a w szablonie <code>{% if blad %}</code>.', 'Read data with <code>.get(..., \'\')</code>, check <code>tytul.strip()</code> and <code>priorytet in (\'1\', \'2\', \'3\')</code>; on error <code>render</code> with <code>{\'blad\': \'Popraw dane\'}</code>, and in the template <code>{% if blad %}</code>.'), { base: C9, db: C9_DB }),
        SH9(3, c`Zgloszenie.objects.bulk_create([Zgloszenie(tytul=f'Komputer {i}') for i in range(1, 4)])
print(Zgloszenie.objects.filter(tytul__startswith='Komputer').count(), Zgloszenie.objects.count())`, ['3 6', '1 4', '3 3', '0 3'], T('<code>bulk_create</code> wstawia kilka wierszy jednym zapytaniem: 3 nowe + 3 stare = 6.', '<code>bulk_create</code> inserts several rows in one query: 3 new + 3 old = 6.')),
      ],
    },
    {
      id: 'modyfikacja', title: T('Modyfikacja rekordów', 'Updating records'),
      theory: T(`<p>Aby zmienić rekord: pobierz go, zmień atrybuty i wywołaj <code>save()</code> (UPDATE). Dla wielu rekordów naraz – <code>update()</code> na QuerySecie:</p>
${PRE(`z = Zgloszenie.objects.get(pk=1)
z.zamkniete = True
z.save()                                 # UPDATE ... WHERE id = 1
z.save(update_fields=['zamkniete'])      # tylko ta kolumna

Zgloszenie.objects.filter(priorytet=1).update(priorytet=2)   # zwraca liczbę zmienionych

obj, nowy = Zgloszenie.objects.get_or_create(tytul='Mysz')       # pobierz albo utwórz
obj, nowy = Zgloszenie.objects.update_or_create(
    tytul='Mysz', defaults={'priorytet': 3})                       # zmień albo utwórz`)}
<ul><li><code>update()</code> nie wywołuje <code>save()</code> ani sygnałów – jest szybsze, ale omija logikę w metodzie save modelu.</li>
<li>Zmiana w Pythonie bez <code>save()</code> <b>nie trafia</b> do bazy.</li>
<li>Akcje zmieniające dane wysyłaj metodą <b>POST</b> (przycisk w formularzu), nigdy linkiem GET – przeglądarki i roboty otwierają linki same.</li></ul>`,
      `<p>To change a record: fetch it, change its attributes and call <code>save()</code> (UPDATE). For many records at once – <code>update()</code> on a QuerySet:</p>
${PRE(`z = Zgloszenie.objects.get(pk=1)
z.zamkniete = True
z.save()                                 # UPDATE ... WHERE id = 1
z.save(update_fields=['zamkniete'])      # only this column

Zgloszenie.objects.filter(priorytet=1).update(priorytet=2)   # returns the number changed

obj, nowy = Zgloszenie.objects.get_or_create(tytul='Mysz')       # fetch or create
obj, nowy = Zgloszenie.objects.update_or_create(
    tytul='Mysz', defaults={'priorytet': 3})                       # change or create`)}
<ul><li><code>update()</code> does not call <code>save()</code> or signals – it is faster, but skips logic in the model’s save method.</li>
<li>A change in Python without <code>save()</code> <b>does not reach</b> the database.</li>
<li>Send data-changing actions with <b>POST</b> (a button in a form), never with a GET link – browsers and bots open links by themselves.</li></ul>`),
      ex: [EX(C9, T('Kliknij „Zamknij” przy zgłoszeniu – POST zmienia rekord i wraca na listę.', 'Click “Zamknij” next to a ticket – POST changes the record and returns to the list.'), { req: ['/'], db: C9_DB })],
      tasks: [
        SH9(1, c`z = Zgloszenie.objects.get(pk=1)
z.priorytet = 1
print(Zgloszenie.objects.get(pk=1).priorytet)`, ['3', '1', 'None', '2'], T('Bez <code>save()</code> zmiana jest tylko w obiekcie w pamięci – baza ma dalej 3.', 'Without <code>save()</code> the change is only in the object in memory – the database still has 3.')),
        SH9(1, c`print(Zgloszenie.objects.filter(zamkniete=False).update(priorytet=2))`, ['2', '3', '1', 'None'], T('<code>update()</code> zwraca liczbę zmienionych wierszy – otwarte są dwa.', '<code>update()</code> returns the number of rows changed – two are open.')),
        RESP(1, C9, '/1/zamknij/', ['405', '302', '200', '404'], T('<code>@require_POST</code> odrzuca GET kodem 405 Method Not Allowed.', '<code>@require_POST</code> rejects GET with 405 Method Not Allowed.'), { db: C9_DB }),
        QZ(1, T('Którą metodą zapisać zmiany w pobranym obiekcie <code>z</code>?', 'Which method saves changes in a fetched object <code>z</code>?'), ['z.save()', 'z.update()', 'z.commit()', 'Zgloszenie.objects.save(z)'], T('save() na obiekcie robi UPDATE (albo INSERT, gdy obiekt jest nowy).', 'save() on an object does an UPDATE (or INSERT when the object is new).')),
        SH9(2, c`obj, nowy = Zgloszenie.objects.get_or_create(tytul='Nowa mysz')
print(obj.pk, nowy)
obj, nowy = Zgloszenie.objects.get_or_create(tytul='Kabel HDMI')
print(obj.pk, nowy)`, ['3 False\n4 True', '4 True\n5 True', '3 True\n4 True', '3 False\n4 False'], T('Pierwsze zgłoszenie już istnieje (nowy=False), drugie powstaje (nowy=True).', 'The first ticket already exists (nowy=False), the second is created (nowy=True).')),
        RESP(2, C9, POST('/1/zamknij/'), ['302', '405', '200 Zgłoszenia (3)', '404'], T('POST przechodzi przez require_POST, zapisuje zmianę i przekierowuje.', 'POST passes require_POST, saves the change and redirects.'), { db: C9_DB }),
        FILL(2, T('Uzupełnij widok zamykania zgłoszenia.', 'Fill in the ticket-closing view.'), { 'helpdesk/views.py': C9_VIEWS.replace("    z.zamkniete = True\n    z.save()", "    z.___ = True\n    z.___()") }, ['zamkniete', 'save'], T('Ustaw atrybut i zapisz obiekt.', 'Set the attribute and save the object.'), { base: C9, db: C9_DB, check: c`from helpdesk.models import Zgloszenie
client.post('/3/zamknij/')
assert Zgloszenie.objects.get(pk=3).zamkniete` }),
        BUG(2, { 'helpdesk/views.py': C9_VIEWS.replace("    z.zamkniete = True\n    z.save()\n", "    z.zamkniete = True\n") }, 19, "    z.zamkniete = True\n    z.save()", T('Brakuje <code>z.save()</code> – zmiana jest tylko w pamięci, zgłoszenie dalej jest otwarte.', '<code>z.save()</code> is missing – the change is only in memory, the ticket stays open.'), { base: C9, db: C9_DB, noerr: true, check: c`from helpdesk.models import Zgloszenie
client.post('/1/zamknij/')
assert Zgloszenie.objects.get(pk=1).zamkniete, 'zgłoszenie 1 nie zostało zamknięte w bazie'` }),
        DJ(3, T('Dodaj akcję <code>/&lt;pk&gt;/pilne/</code> (tylko POST, nazwa <code>pilne</code>), która podnosi priorytet o 1, ale najwyżej do 3, i wraca na listę. Użyj <code>F()</code>, aby zmiana była liczona w bazie.', 'Add an action <code>/&lt;pk&gt;/pilne/</code> (POST only, name <code>pilne</code>) that raises the priority by 1, but at most to 3, and returns to the list. Use <code>F()</code> so the change is computed in the database.'),
          { 'helpdesk/views.py': C9_VIEWS, 'helpdesk/urls.py': C9_URLS },
          { 'helpdesk/views.py': C9_VIEWS.replace('from .models import Zgloszenie', 'from django.db.models import F\nfrom .models import Zgloszenie') + c`

@require_POST
def pilne(request, pk):
    get_object_or_404(Zgloszenie, pk=pk)
    Zgloszenie.objects.filter(pk=pk, priorytet__lt=3).update(priorytet=F('priorytet') + 1)
    return redirect('lista')
`, 'helpdesk/urls.py': C9_URLS.replace("]\n", "    path('<int:pk>/pilne/', views.pilne, name='pilne'),\n]\n") },
          c`from helpdesk.models import Zgloszenie
assertRedirects(client.post('/3/pilne/'), '/')
assert Zgloszenie.objects.get(pk=3).priorytet == 2
client.post('/3/pilne/'); client.post('/3/pilne/')
assert Zgloszenie.objects.get(pk=3).priorytet == 3, 'priorytet nie może przekroczyć 3'
assert client.get('/3/pilne/').status_code == 405, 'tylko POST'
assert client.post('/99/pilne/').status_code == 404
assert 'F(' in read('helpdesk/views.py'), 'użyj F()'`, T('<code>Zgloszenie.objects.filter(pk=pk, priorytet__lt=3).update(priorytet=F(\'priorytet\') + 1)</code>; wcześniej <code>get_object_or_404</code> dla 404.', '<code>Zgloszenie.objects.filter(pk=pk, priorytet__lt=3).update(priorytet=F(\'priorytet\') + 1)</code>; before that <code>get_object_or_404</code> for 404.'), { base: C9, db: C9_DB }),
        SH9(3, c`obj, nowy = Zgloszenie.objects.update_or_create(tytul='Nowa mysz', defaults={'priorytet': 3})
print(obj.pk, nowy, obj.priorytet, Zgloszenie.objects.count())`, ['3 False 3 3', '4 True 3 4', '3 True 3 3', '3 False 1 3'], T('Rekord o tym tytule istnieje, więc jest aktualizowany (nowy=False) wartościami z defaults.', 'A record with this title exists, so it is updated (nowy=False) with the values from defaults.')),
        QZ(3, T('Dlaczego przycisk „Zamknij” jest w formularzu POST, a nie linkiem <code>&lt;a href="/1/zamknij/"&gt;</code>?', 'Why is the “Zamknij” button in a POST form instead of a link <code>&lt;a href="/1/zamknij/"&gt;</code>?'), [T('GET nie powinien zmieniać danych – linki otwierają roboty i podgląd przeglądarki, a POST chroni token CSRF', 'GET must not change data – links are opened by bots and browser prefetch, and POST is protected by the CSRF token'), T('Bo link nie przekaże numeru zgłoszenia', 'Because a link cannot pass the ticket number'), T('Bo przyciski są ładniejsze', 'Because buttons look nicer'), T('Bo GET jest wolniejszy', 'Because GET is slower')], T('Zasada HTTP: GET jest „bezpieczny” – tylko czyta.', 'An HTTP rule: GET is “safe” – it only reads.')),
      ],
    },
    {
      id: 'usuwanie', title: T('Usuwanie i get_object_or_404', 'Deleting and get_object_or_404'),
      theory: T(`<p>Rekord usuwasz metodą <code>delete()</code> – na obiekcie albo na całym QuerySecie:</p>
${PRE(`Zgloszenie.objects.get(pk=2).delete()        # (1, {'helpdesk.Zgloszenie': 1})
Zgloszenie.objects.filter(zamkniete=True).delete()   # wiele naraz
Zgloszenie.objects.all().delete()            # wszystko – ostrożnie!`)}
<p>Gdy w adresie jest numer rekordu, który nie istnieje, użytkownik powinien dostać <b>404</b>, a nie błąd 500. Robi to skrót <code>get_object_or_404</code>:</p>
${PRE(`from django.shortcuts import get_object_or_404
from django.views.decorators.http import require_POST

@require_POST                     # GET → 405
def usun(request, pk):
    z = get_object_or_404(Zgloszenie, pk=pk)    # brak → Http404
    z.delete()
    return redirect('lista')`)}
<p>Podobnie <code>get_list_or_404(Model, warunki)</code> zwraca listę albo 404, gdy jest pusta. Przed usunięciem w prawdziwej aplikacji zwykle pokazuje się stronę potwierdzenia.</p>`,
      `<p>You delete a record with <code>delete()</code> – on an object or on a whole QuerySet:</p>
${PRE(`Zgloszenie.objects.get(pk=2).delete()        # (1, {'helpdesk.Zgloszenie': 1})
Zgloszenie.objects.filter(zamkniete=True).delete()   # many at once
Zgloszenie.objects.all().delete()            # everything – careful!`)}
<p>When the address holds the number of a record that does not exist, the user should get <b>404</b>, not a 500 error. The <code>get_object_or_404</code> shortcut does this:</p>
${PRE(`from django.shortcuts import get_object_or_404
from django.views.decorators.http import require_POST

@require_POST                     # GET → 405
def usun(request, pk):
    z = get_object_or_404(Zgloszenie, pk=pk)    # missing → Http404
    z.delete()
    return redirect('lista')`)}
<p>Similarly <code>get_list_or_404(Model, conditions)</code> returns a list, or 404 when it is empty. In a real app a confirmation page is usually shown before deleting.</p>`),
      ex: [EX(C9, T('Spróbuj POST na /2/usun/ w Postmanie, a potem na /99/usun/.', 'Try POST to /2/usun/ in Postman, then to /99/usun/.'), { req: ['/'], db: C9_DB, postman: true })],
      tasks: [
        SH9(1, c`print(Zgloszenie.objects.get(pk=2).delete())`, ["(1, {'helpdesk.Zgloszenie': 1})", 'True', '1', 'None'], T('delete() zwraca krotkę: liczba usuniętych i słownik z podziałem na modele.', 'delete() returns a tuple: the number deleted and a dict per model.')),
        RESP(1, C9, POST('/99/usun/'), ['404', '500', '302', '200'], T('<code>get_object_or_404</code> zamienia brak rekordu na 404.', '<code>get_object_or_404</code> turns a missing record into 404.'), { db: C9_DB }),
        QZ(1, T('Co zrobi <code>get_object_or_404(Zgloszenie, pk=5)</code>, gdy nie ma zgłoszenia 5?', 'What does <code>get_object_or_404(Zgloszenie, pk=5)</code> do when there is no ticket 5?'), [T('Zgłosi Http404 – użytkownik zobaczy stronę 404', 'Raise Http404 – the user sees a 404 page'), T('Zwróci None', 'Return None'), T('Utworzy zgłoszenie 5', 'Create ticket 5'), T('Zgłosi DoesNotExist – błąd 500', 'Raise DoesNotExist – a 500 error')], T('To skrót za try/except DoesNotExist + raise Http404.', 'It is a shortcut for try/except DoesNotExist + raise Http404.')),
        SH9(1, c`Zgloszenie.objects.filter(zamkniete=True).delete()
print(Zgloszenie.objects.count())`, ['2', '3', '1', '0'], T('Usunięto jedno zamknięte zgłoszenie – zostają dwa.', 'One closed ticket was deleted – two remain.')),
        RESP(2, C9, '/2/usun/', ['405', '302', '404', '200'], T('Usuwanie przez GET blokuje <code>@require_POST</code>.', 'Deleting via GET is blocked by <code>@require_POST</code>.'), { db: C9_DB }),
        FILL(2, T('Uzupełnij widok usuwania: 404 dla brakującego zgłoszenia, tylko metoda POST.', 'Fill in the delete view: 404 for a missing ticket, POST only.'), { 'helpdesk/views.py': C9_VIEWS.replace("@require_POST\ndef usun(request, pk):\n    get_object_or_404(Zgloszenie, pk=pk).delete()", "@___\ndef usun(request, pk):\n    ___(Zgloszenie, pk=pk).delete()") }, ['require_POST', 'get_object_or_404'], T('Dekorator <code>require_POST</code> i skrót <code>get_object_or_404</code>.', 'The <code>require_POST</code> decorator and the <code>get_object_or_404</code> shortcut.'), { base: C9, db: C9_DB, check: c`from helpdesk.models import Zgloszenie
assert client.get('/1/usun/').status_code == 405
assert client.post('/9/usun/').status_code == 404
client.post('/1/usun/')
assert not Zgloszenie.objects.filter(pk=1).exists()` }),
        BUG(2, { 'helpdesk/views.py': C9_VIEWS.replace("    get_object_or_404(Zgloszenie, pk=pk).delete()", "    Zgloszenie.objects.get(pk=pk).delete()") }, 26, '    get_object_or_404(Zgloszenie, pk=pk).delete()', T('<code>objects.get</code> dla brakującego numeru zgłasza DoesNotExist, czyli błąd 500. Użyj <code>get_object_or_404</code>.', '<code>objects.get</code> for a missing number raises DoesNotExist, i.e. a 500 error. Use <code>get_object_or_404</code>.'), { base: C9, db: C9_DB, act: c`client.post('/99/usun/')` }),
        BUG(2, { 'helpdesk/views.py': C9_VIEWS.replace("    get_object_or_404(Zgloszenie, pk=pk).delete()", "    Zgloszenie.objects.all().delete()") }, 26, '    get_object_or_404(Zgloszenie, pk=pk).delete()', T('<code>objects.all().delete()</code> usuwa wszystkie zgłoszenia, a nie to z adresu.', '<code>objects.all().delete()</code> deletes all tickets, not the one from the address.'), { base: C9, db: C9_DB, noerr: true, check: c`from helpdesk.models import Zgloszenie
client.post('/2/usun/')
assert Zgloszenie.objects.count() == 2, f'zostało {Zgloszenie.objects.count()} zgłoszeń, a powinny 2'` }),
        DJ(3, T('Zamień usuwanie na dwa kroki: GET <code>/&lt;pk&gt;/usun/</code> pokazuje stronę „Usunąć „TYTUŁ”?” z formularzem POST i przyciskiem „Tak, usuń”, a dopiero POST usuwa i przekierowuje na listę. Dla brakującego numeru – 404.', 'Turn deleting into two steps: GET <code>/&lt;pk&gt;/usun/</code> shows a page “Usunąć „TITLE”?” with a POST form and a “Tak, usuń” button, and only POST deletes and redirects to the list. For a missing number – 404.'),
          { 'helpdesk/views.py': C9_VIEWS, 'helpdesk/templates/helpdesk/usun.html': '' },
          { 'helpdesk/views.py': C9_VIEWS.replace("@require_POST\ndef usun(request, pk):\n    get_object_or_404(Zgloszenie, pk=pk).delete()\n    return redirect('lista')", "def usun(request, pk):\n    z = get_object_or_404(Zgloszenie, pk=pk)\n    if request.method == 'POST':\n        z.delete()\n        return redirect('lista')\n    return render(request, 'helpdesk/usun.html', {'z': z})"), 'helpdesk/templates/helpdesk/usun.html': c`<h1>Usunąć „{{ z.tytul }}”?</h1>
<form method="post">
  {% csrf_token %}
  <button>Tak, usuń</button>
</form>
` },
          c`from helpdesk.models import Zgloszenie
r = client.get('/1/usun/')
assertContains(r, 'Usunąć „Drukarka nie drukuje”?')
assertContains(r, 'method="post"')
assert Zgloszenie.objects.filter(pk=1).exists(), 'GET nie może usuwać'
assertRedirects(client.post('/1/usun/'), '/')
assert not Zgloszenie.objects.filter(pk=1).exists()
assert client.get('/9/usun/').status_code == 404`, T('Usuń <code>@require_POST</code>; najpierw <code>get_object_or_404</code>, potem <code>if request.method == \'POST\'</code>: delete + redirect, w przeciwnym razie render potwierdzenia.', 'Remove <code>@require_POST</code>; first <code>get_object_or_404</code>, then <code>if request.method == \'POST\'</code>: delete + redirect, otherwise render the confirmation.'), { base: C9, db: C9_DB }),
        QZ(3, T('Produkt ma <code>ForeignKey(Kategoria, on_delete=models.PROTECT)</code>. Co się stanie przy <code>kategoria.delete()</code>, gdy ma produkty?', 'A product has <code>ForeignKey(Kategoria, on_delete=models.PROTECT)</code>. What happens on <code>kategoria.delete()</code> when it has products?'), [T('ProtectedError – nic nie zostanie usunięte', 'ProtectedError – nothing is deleted'), T('Usunie kategorię i produkty', 'It deletes the category and the products'), T('Usunie tylko kategorię', 'It deletes only the category'), T('Ustawi produktom kategorię NULL', 'It sets the products’ category to NULL')], T('Widok powinien złapać ProtectedError i pokazać komunikat zamiast błędu 500.', 'The view should catch ProtectedError and show a message instead of a 500 error.')),
      ],
    },
    {
      id: 'zalezne', title: T('Strona zależna od danych', 'A page that depends on data'),
      theory: T(`<p>Ta sama strona wygląda inaczej w zależności od danych: pusta lista ma komunikat, zamknięte zgłoszenie nie ma przycisku, pilne jest wyróżnione, a licznik pokazuje, ile zostało pracy.</p>
${PRE(`<!-- lista.html -->
<p>Otwarte: {{ otwarte }} z {{ zgloszenia|length }}</p>
{% for z in zgloszenia %}
  <li class="{% if z.priorytet == 3 %}pilne{% endif %}">
    {{ z.tytul }}
    {% if z.zamkniete %}✔ zamknięte
    {% else %}<form method="post" action="{% url 'zamknij' z.pk %}">...</form>{% endif %}
  </li>
{% empty %}
  <li>Brak zgłoszeń</li>
{% endfor %}`)}
<ul><li>Liczby i stany licz w widoku (<code>count()</code>, <code>exists()</code>, <code>aggregate</code>) i przekazuj w kontekście.</li>
<li>Ukrycie przycisku to wygoda, a nie zabezpieczenie: <b>widok</b> też musi odrzucić niedozwoloną akcję (np. ponowne zamknięcie – status 400 lub komunikat).</li></ul>`,
      `<p>The same page looks different depending on data: an empty list has a message, a closed ticket has no button, an urgent one is highlighted, and a counter shows how much work is left.</p>
${PRE(`<!-- lista.html -->
<p>Otwarte: {{ otwarte }} z {{ zgloszenia|length }}</p>
{% for z in zgloszenia %}
  <li class="{% if z.priorytet == 3 %}pilne{% endif %}">
    {{ z.tytul }}
    {% if z.zamkniete %}✔ zamknięte
    {% else %}<form method="post" action="{% url 'zamknij' z.pk %}">...</form>{% endif %}
  </li>
{% empty %}
  <li>Brak zgłoszeń</li>
{% endfor %}`)}
<ul><li>Compute numbers and states in the view (<code>count()</code>, <code>exists()</code>, <code>aggregate</code>) and pass them in the context.</li>
<li>Hiding a button is a convenience, not protection: the <b>view</b> must also reject a forbidden action (e.g. closing again – status 400 or a message).</li></ul>`),
      ex: [EX(C9, T('Zamknij wszystkie zgłoszenia i zobacz, jak zmienia się strona.', 'Close all tickets and watch the page change.'), { req: ['/'], db: C9_DB })],
      tasks: [
        RESP(1, C9, '/', ['200 Zgłoszenia (3) Drukarka nie drukuje [3] Zamknij Brak internetu [3] ✔ zamknięte Nowa mysz [1] Zamknij Nowe zgłoszenie', '200 Zgłoszenia (3) Drukarka nie drukuje [3] Zamknij Brak internetu [3] Zamknij Nowa mysz [1] Zamknij Nowe zgłoszenie', '200 Zgłoszenia (0) Brak zgłoszeń Nowe zgłoszenie', '200 Zgłoszenia (2) Drukarka nie drukuje [3] Zamknij Nowa mysz [1] Zamknij Nowe zgłoszenie'], T('Zamknięte zgłoszenie nie ma przycisku – zamiast niego jest znaczek ✔.', 'A closed ticket has no button – there is a ✔ mark instead.'), { db: C9_DB }),
        RESP(1, C9, '/', ['200 Zgłoszenia (0) Brak zgłoszeń Nowe zgłoszenie', '200 Zgłoszenia () Nowe zgłoszenie', '404', '500'], T('Pusta baza: działa blok <code>{% empty %}</code>.', 'An empty database: the <code>{% empty %}</code> block runs.')),
        QZ(1, T('Gdzie najlepiej policzyć liczbę otwartych zgłoszeń do pokazania na stronie?', 'Where is the best place to count open tickets to show on the page?'), [T('W widoku: Zgloszenie.objects.filter(zamkniete=False).count()', 'In the view: Zgloszenie.objects.filter(zamkniete=False).count()'), T('W szablonie pętlą z licznikiem', 'In the template with a counting loop'), T('W JavaScripcie przeglądarki', 'In browser JavaScript'), T('W urls.py', 'In urls.py')], T('Baza policzy to jednym COUNT, a szablon tylko wyświetla.', 'The database counts it with one COUNT, and the template just displays it.')),
        FILL(2, T('Uzupełnij szablon: przycisk „Zamknij” tylko dla otwartych zgłoszeń.', 'Fill in the template: the “Zamknij” button only for open tickets.'), { 'helpdesk/templates/helpdesk/lista.html': C9_LISTA.replace('{% if z.zamkniete %}', '{% ___ z.___ %}') }, ['if', 'zamkniete'], T('Warunek na polu logicznym: <code>{% if z.zamkniete %}</code>.', 'A condition on the boolean field: <code>{% if z.zamkniete %}</code>.'), { base: C9, db: C9_DB, check: c`r = client.get('/')
assert r.content.decode().count('<button>Zamknij</button>') == 2
assertContains(r, '✔ zamknięte', count=1)` }),
        BUG(2, { 'helpdesk/templates/helpdesk/lista.html': C9_LISTA.replace('{% if z.zamkniete %}', '{% if not z.zamkniete %}') }, 4, '    {% if z.zamkniete %}✔ zamknięte{% else %}', T('Warunek jest odwrócony – otwarte zgłoszenia mają ✔, a zamknięte przycisk.', 'The condition is inverted – open tickets get ✔, and closed ones the button.'), { base: C9, db: C9_DB, noerr: true, check: c`r = client.get('/')
assert r.content.decode().count('<button>Zamknij</button>') == 2, 'przycisk ma mieć każde otwarte zgłoszenie'` }),
        RESP(2, Object.assign({}, C9, { 'helpdesk/views.py': C9_VIEWS.replace("{'zgloszenia': Zgloszenie.objects.all()}", "{'zgloszenia': Zgloszenie.objects.filter(zamkniete=False).order_by('-priorytet')}") }), '/', ['200 Zgłoszenia (2) Drukarka nie drukuje [3] Zamknij Nowa mysz [1] Zamknij Nowe zgłoszenie', '200 Zgłoszenia (3) Drukarka nie drukuje [3] Zamknij Brak internetu [3] ✔ zamknięte Nowa mysz [1] Zamknij Nowe zgłoszenie', '200 Zgłoszenia (2) Nowa mysz [1] Zamknij Drukarka nie drukuje [3] Zamknij Nowe zgłoszenie', '200 Zgłoszenia (0) Brak zgłoszeń Nowe zgłoszenie'], T('Widok przekazuje tylko otwarte zgłoszenia, od najpilniejszego.', 'The view passes only open tickets, most urgent first.'), { db: C9_DB }),
        DJ(3, T('Na liście dodaj nad <code>&lt;ul&gt;</code> akapit „Otwarte: N z M” (N – otwarte, M – wszystkie; policz w widoku). Gdy wszystkie są zamknięte (i jest co najmniej jedno), zamiast licznika pokaż „Wszystko zrobione! 🎉”.', 'On the list add a paragraph above <code>&lt;ul&gt;</code> “Otwarte: N z M” (N – open, M – all; count in the view). When all are closed (and there is at least one), show “Wszystko zrobione! 🎉” instead of the counter.'),
          { 'helpdesk/views.py': C9_VIEWS, 'helpdesk/templates/helpdesk/lista.html': C9_LISTA },
          { 'helpdesk/views.py': C9_VIEWS.replace("    return render(request, 'helpdesk/lista.html', {'zgloszenia': Zgloszenie.objects.all()})", "    zgloszenia = Zgloszenie.objects.all()\n    otwarte = zgloszenia.filter(zamkniete=False).count()\n    return render(request, 'helpdesk/lista.html', {'zgloszenia': zgloszenia, 'otwarte': otwarte, 'wszystkie': zgloszenia.count()})"), 'helpdesk/templates/helpdesk/lista.html': C9_LISTA.replace('<ul>\n', '{% if wszystkie and not otwarte %}<p>Wszystko zrobione! 🎉</p>{% else %}<p>Otwarte: {{ otwarte }} z {{ wszystkie }}</p>{% endif %}\n<ul>\n') },
          c`from helpdesk.models import Zgloszenie
assertContains(client.get('/'), '<p>Otwarte: 2 z 3</p>', html=True)
Zgloszenie.objects.update(zamkniete=True)
r = client.get('/')
assertContains(r, 'Wszystko zrobione! 🎉')
assertNotContains(r, 'Otwarte:')
Zgloszenie.objects.all().delete()
assertContains(client.get('/'), 'Otwarte: 0 z 0')`, T('W widoku: <code>otwarte = ...filter(zamkniete=False).count()</code>, <code>wszystkie = ...count()</code>. W szablonie: <code>{% if wszystkie and not otwarte %}</code>.', 'In the view: <code>otwarte = ...filter(zamkniete=False).count()</code>, <code>wszystkie = ...count()</code>. In the template: <code>{% if wszystkie and not otwarte %}</code>.'), { base: C9, db: C9_DB }),
        DJ(3, T('Widok <code>zamknij</code> nie może zamknąć zgłoszenia, które już jest zamknięte: wtedy zwraca status 400 i tekst „Już zamknięte”. Ukrycie przycisku w szablonie nie wystarczy – ktoś może wysłać POST ręcznie.', 'The <code>zamknij</code> view must not close a ticket that is already closed: then it returns status 400 and the text “Już zamknięte”. Hiding the button in the template is not enough – someone can send a POST by hand.'),
          { 'helpdesk/views.py': C9_VIEWS },
          { 'helpdesk/views.py': C9_VIEWS.replace('from django.shortcuts import', 'from django.http import HttpResponseBadRequest\nfrom django.shortcuts import').replace("    z = get_object_or_404(Zgloszenie, pk=pk)\n    z.zamkniete = True", "    z = get_object_or_404(Zgloszenie, pk=pk)\n    if z.zamkniete:\n        return HttpResponseBadRequest('Już zamknięte')\n    z.zamkniete = True") },
          c`r = client.post('/2/zamknij/')
assertContains(r, 'Już zamknięte', status_code=400)
assertRedirects(client.post('/1/zamknij/'), '/')
assertContains(client.post('/1/zamknij/'), 'Już zamknięte', status_code=400)`, T('<code>if z.zamkniete: return HttpResponseBadRequest(\'Już zamknięte\')</code> (albo <code>HttpResponse(..., status=400)</code>).', '<code>if z.zamkniete: return HttpResponseBadRequest(\'Już zamknięte\')</code> (or <code>HttpResponse(..., status=400)</code>).'), { base: C9, db: C9_DB }),
        QZ(3, T('Przycisk „Usuń” jest ukryty dla zgłoszeń o priorytecie 3. Czy to wystarczy, aby nikt ich nie usunął?', 'The “Usuń” button is hidden for priority 3 tickets. Is that enough so nobody deletes them?'), [T('Nie – trzeba to sprawdzić także w widoku, bo żądanie POST można wysłać bez strony (np. Postmanem)', 'No – it must also be checked in the view, because a POST can be sent without the page (e.g. with Postman)'), T('Tak – bez przycisku nie da się wysłać formularza', 'Yes – without the button the form cannot be sent'), T('Tak, jeśli jest token CSRF', 'Yes, if there is a CSRF token'), T('Tak, jeśli DEBUG = False', 'Yes, if DEBUG = False')], T('Interfejs to tylko podpowiedź – reguły pilnuje serwer.', 'The interface is just a hint – the server enforces the rules.')),
      ],
    },
  ],
});
