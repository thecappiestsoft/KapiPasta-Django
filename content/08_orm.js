// Dział 8: Zapytania ORM – all/filter/exclude/get, lookupy, order_by, Q, F, agregacje, ForeignKey i ManyToMany
const O8_MODEL = c`from django.db import models


class Kategoria(models.Model):
    nazwa = models.CharField(max_length=50)

    def __str__(self):
        return self.nazwa


class Tag(models.Model):
    nazwa = models.CharField(max_length=30)

    def __str__(self):
        return self.nazwa


class Produkt(models.Model):
    nazwa = models.CharField(max_length=100)
    kategoria = models.ForeignKey(Kategoria, on_delete=models.CASCADE, related_name='produkty')
    cena = models.DecimalField(max_digits=8, decimal_places=2)
    stan = models.IntegerField(default=0)
    aktywny = models.BooleanField(default=True)
    tagi = models.ManyToManyField(Tag, blank=True, related_name='produkty')

    def __str__(self):
        return self.nazwa
`;
const O8_DB = c`from sklep.models import Kategoria, Produkt, Tag
nap = Kategoria.objects.create(nazwa='Napoje')
pie = Kategoria.objects.create(nazwa='Pieczywo')
nab = Kategoria.objects.create(nazwa='Nabiał')
eko = Tag.objects.create(nazwa='eko')
promo = Tag.objects.create(nazwa='promocja')
woda = Produkt.objects.create(nazwa='Woda', kategoria=nap, cena='2.00', stan=50)
Produkt.objects.create(nazwa='Sok', kategoria=nap, cena='6.50', stan=0)
chleb = Produkt.objects.create(nazwa='Chleb', kategoria=pie, cena='5.50', stan=20)
Produkt.objects.create(nazwa='Bułka', kategoria=pie, cena='0.80', stan=100)
Produkt.objects.create(nazwa='Mleko', kategoria=nab, cena='3.20', stan=0, aktywny=False)
ser = Produkt.objects.create(nazwa='Ser', kategoria=nab, cena='12.90', stan=8)
woda.tagi.add(promo)
chleb.tagi.add(eko)
ser.tagi.add(eko, promo)
`;
const O8_VIEWS = c`from django.http import HttpResponse
from .models import Produkt


def lista(request):
    produkty = Produkt.objects.all()
    return HttpResponse(', '.join(p.nazwa for p in produkty))
`;
const O8 = APP('sklep', O8_VIEWS, URLS("path('', views.lista)"), { 'sklep/models.py': O8_MODEL });
const O8I = c`from sklep.models import Kategoria, Produkt, Tag
`;
const SH = (l, code, opts, why, o = {}) => SHELL(l, O8, O8I + code, opts, why, Object.assign({ db: O8_DB, show: ['sklep/models.py'] }, o));

CH({
  id: '08', icon: { informatyk: '🔎', lekarz: '🔬', sprzedawca: '🧾' },
  name: { neutral: T('Zapytania ORM', 'ORM queries'), informatyk: T('Zapytania do bazy', 'Database queries'), lekarz: T('Wyszukiwanie w kartotece', 'Searching the records'), sprzedawca: T('Szukanie w magazynie', 'Searching the stock') },
  topic: T('QuerySet: all, filter, exclude, get, first, count, exists; lookupy (__gt, __lte, __icontains, __startswith, __in, __range), order_by, wycinki, values, Q, F, aggregate i annotate (Count, Sum, Avg, Min, Max), ForeignKey, related_name, ManyToMany, zapytania przez relacje', 'QuerySet: all, filter, exclude, get, first, count, exists; lookups (__gt, __lte, __icontains, __startswith, __in, __range), order_by, slicing, values, Q, F, aggregate and annotate (Count, Sum, Avg, Min, Max), ForeignKey, related_name, ManyToMany, queries across relations'),
  outcomes: T('Pobiera dane z bazy przez ORM Django: filtruje, sortuje, liczy statystyki i korzysta z relacji między tabelami.', 'Fetches data from the database with the Django ORM: filters, sorts, computes statistics and uses relations between tables.'),
  lessons: [
    {
      id: 'filtr', title: T('all, filter, exclude, get', 'all, filter, exclude, get'),
      theory: T(`<p>Każdy model ma menedżera <code>objects</code>, który zwraca <b>QuerySet</b> – leniwe zapytanie SQL wykonywane dopiero przy użyciu (pętla, list, print, count):</p>
${PRE(`Produkt.objects.all()                       # wszystkie wiersze
Produkt.objects.filter(aktywny=True)        # WHERE aktywny = 1
Produkt.objects.exclude(stan=0)             # WHERE NOT stan = 0
Produkt.objects.filter(aktywny=True, stan=0)   # kilka warunków = AND
Produkt.objects.filter(aktywny=True).exclude(stan=0)   # łańcuch

Produkt.objects.get(pk=3)                   # dokładnie JEDEN obiekt
Produkt.objects.filter(stan=0).first()      # pierwszy albo None
Produkt.objects.filter(stan=0).count()      # liczba (SELECT COUNT)
Produkt.objects.filter(nazwa='Kawa').exists()  # True / False`)}
<ul><li><code>get</code> zgłasza <code>Produkt.DoesNotExist</code>, gdy nic nie pasuje, i <code>MultipleObjectsReturned</code>, gdy pasuje więcej niż jeden.</li>
<li>Kod w <code>python manage.py shell</code> działa na prawdziwej bazie projektu – dobre miejsce do prób.</li></ul>`,
      `<p>Every model has an <code>objects</code> manager that returns a <b>QuerySet</b> – a lazy SQL query run only when used (loop, list, print, count):</p>
${PRE(`Produkt.objects.all()                       # all rows
Produkt.objects.filter(aktywny=True)        # WHERE aktywny = 1
Produkt.objects.exclude(stan=0)             # WHERE NOT stan = 0
Produkt.objects.filter(aktywny=True, stan=0)   # several conditions = AND
Produkt.objects.filter(aktywny=True).exclude(stan=0)   # chaining

Produkt.objects.get(pk=3)                   # exactly ONE object
Produkt.objects.filter(stan=0).first()      # the first one or None
Produkt.objects.filter(stan=0).count()      # a number (SELECT COUNT)
Produkt.objects.filter(nazwa='Kawa').exists()  # True / False`)}
<ul><li><code>get</code> raises <code>Produkt.DoesNotExist</code> when nothing matches and <code>MultipleObjectsReturned</code> when more than one does.</li>
<li>Code in <code>python manage.py shell</code> runs on the project’s real database – a good place to experiment.</li></ul>`),
      ex: [EX(O8, T('Sklep z sześcioma produktami – zajrzyj do podglądu bazy i SQL.', 'A shop with six products – look at the database viewer and the SQL.'), { req: ['/'], db: O8_DB })],
      tasks: [
        SH(1, c`print(Produkt.objects.count())`, ['6', '3', '0', '5'], T('W bazie jest sześć produktów.', 'There are six products in the database.')),
        SH(1, c`for p in Produkt.objects.filter(stan=0):
    print(p.nazwa)`, ['Sok\nMleko', 'Woda\nChleb\nBułka\nSer', 'Sok', 'Mleko'], T('Stan 0 mają Sok i Mleko.', 'Sok and Mleko have stock 0.')),
        SH(1, c`print(Produkt.objects.get(pk=3))`, ['Chleb', 'Sok', 'Produkt object (3)', '3'], T('Trzeci utworzony produkt to Chleb; print używa __str__.', 'The third created product is Chleb; print uses __str__.')),
        QZ(1, T('Która metoda zwraca dokładnie jeden obiekt (a nie QuerySet)?', 'Which method returns exactly one object (not a QuerySet)?'), ['get()', 'filter()', 'all()', 'exclude()'], T('filter, exclude i all zwracają QuerySet – nawet z jednym elementem.', 'filter, exclude and all return a QuerySet – even with one item.')),
        SH(2, c`print(Produkt.objects.filter(aktywny=True).exclude(stan=0).count())`, ['4', '5', '6', '2'], T('Aktywne: wszystkie oprócz Mleka (5), bez stanu 0 odpada jeszcze Sok → 4.', 'Active: all but Mleko (5), excluding stock 0 also removes Sok → 4.')),
        SH(2, c`print(Produkt.objects.filter(stan=0, aktywny=True))`, ['<QuerySet [<Produkt: Sok>]>', '<QuerySet [<Produkt: Sok>, <Produkt: Mleko>]>', 'Sok', '[Sok]'], T('Dwa warunki w filter łączy AND – tylko Sok jest jednocześnie aktywny i bez towaru.', 'Two conditions in filter are joined with AND – only Sok is both active and out of stock.')),
        BUG(2, { 'sklep/views.py': c`from django.http import HttpResponse
from .models import Produkt


def lista(request):
    produkty = Produkt.objects.get(aktywny=True)
    return HttpResponse(', '.join(p.nazwa for p in produkty))
` }, 5, '    produkty = Produkt.objects.filter(aktywny=True)', T('<code>get</code> oczekuje jednego wyniku, a aktywnych produktów jest pięć – MultipleObjectsReturned. Do listy używaj <code>filter</code>.', '<code>get</code> expects one result, but there are five active products – MultipleObjectsReturned. Use <code>filter</code> for a list.'), { base: O8, db: O8_DB }),
        FILL(2, T('Uzupełnij widok: pokaż produkty, które są dostępne (stan różny od 0).', 'Fill in the view: show the products that are available (stock other than 0).'), { 'sklep/views.py': O8_VIEWS.replace('Produkt.objects.all()', 'Produkt.objects.___(___=0)') }, ['exclude', 'stan'], T('<code>exclude(stan=0)</code> odrzuca produkty bez towaru.', '<code>exclude(stan=0)</code> drops out-of-stock products.'), { base: O8, db: O8_DB, check: c`assert client.get('/').content.decode() == 'Woda, Chleb, Bułka, Ser', client.get('/').content.decode()` }),
        DJ(3, T('Dodaj adres <code>/produkt/&lt;nazwa&gt;/</code>, który wyszukuje produkt po nazwie i zwraca „Woda: 2.00 zł, stan 50”. Gdy produktu nie ma – status 404 (bez wyjątku 500).', 'Add the address <code>/produkt/&lt;nazwa&gt;/</code> that finds a product by name and returns “Woda: 2.00 zł, stan 50”. When the product does not exist – status 404 (no 500 exception).'),
          { 'sklep/views.py': O8_VIEWS, 'sklep/urls.py': O8['sklep/urls.py'] },
          { 'sklep/views.py': O8_VIEWS.replace('from django.http import HttpResponse', 'from django.http import HttpResponse, Http404') + c`

def produkt(request, nazwa):
    try:
        p = Produkt.objects.get(nazwa=nazwa)
    except Produkt.DoesNotExist:
        raise Http404('Nie ma takiego produktu')
    return HttpResponse(f'{p.nazwa}: {p.cena} zł, stan {p.stan}')
`, 'sklep/urls.py': URLS("path('', views.lista)", "path('produkt/<str:nazwa>/', views.produkt)") },
          c`assertContains(client.get('/produkt/Woda/'), 'Woda: 2.00 zł, stan 50')
assertContains(client.get('/produkt/Ser/'), 'Ser: 12.90 zł, stan 8')
assert client.get('/produkt/Kawa/').status_code == 404, 'brak produktu → 404'`, T('<code>try: p = Produkt.objects.get(nazwa=nazwa)</code> / <code>except Produkt.DoesNotExist: raise Http404</code> (albo <code>get_object_or_404</code>).', '<code>try: p = Produkt.objects.get(nazwa=nazwa)</code> / <code>except Produkt.DoesNotExist: raise Http404</code> (or <code>get_object_or_404</code>).'), { base: O8, db: O8_DB }),
        SH(3, c`qs = Produkt.objects.filter(stan=0)
print(qs.count())
Produkt.objects.create(nazwa='Kefir', kategoria_id=3, cena='4.00')
print(qs.count())`, ['2\n3', '2\n2', '3\n3', '2\n0'], T('QuerySet jest leniwy: każde <code>count()</code> wysyła nowe zapytanie, więc widzi nowy Kefir (stan domyślnie 0).', 'A QuerySet is lazy: each <code>count()</code> sends a new query, so it sees the new Kefir (stock 0 by default).')),
      ],
    },
    {
      id: 'lookupy', title: T('Lookupy, sortowanie, Q i F', 'Lookups, ordering, Q and F'),
      theory: T(`<p>Po nazwie pola i <b>dwóch podkreślnikach</b> dopisujesz <b>lookup</b> – rodzaj porównania:</p>
${PRE(`filter(cena__gt=5)              # >      (gte >=, lt <, lte <=)
filter(nazwa__icontains='ser')  # LIKE '%ser%' bez względu na wielkość liter
filter(nazwa__startswith='S')   # zaczyna się od
filter(pk__in=[1, 3, 5])        # IN (...)
filter(cena__range=(2, 6))      # BETWEEN 2 AND 6
filter(opis__isnull=True)       # IS NULL

order_by('cena')                # rosnąco;  order_by('-cena') – malejąco
order_by('kategoria', '-cena')  # kilka kluczy
Produkt.objects.all()[:3]       # LIMIT 3
values_list('nazwa', flat=True) # same wartości zamiast obiektów`)}
<p><code>Q</code> pozwala łączyć warunki przez OR (<code>|</code>), AND (<code>&amp;</code>) i NOT (<code>~</code>). <code>F</code> odwołuje się do <b>innego pola</b> tego samego wiersza:</p>
${PRE(`from django.db.models import Q, F
Produkt.objects.filter(Q(stan=0) | Q(cena__gt=10))     # bez towaru LUB drogie
Produkt.objects.filter(~Q(aktywny=True))                # NOT
Produkt.objects.update(cena=F('cena') * 2)              # w SQL: cena = cena * 2`)}`,
      `<p>After a field name and <b>two underscores</b> you add a <b>lookup</b> – the kind of comparison:</p>
${PRE(`filter(cena__gt=5)              # >      (gte >=, lt <, lte <=)
filter(nazwa__icontains='ser')  # LIKE '%ser%' ignoring case
filter(nazwa__startswith='S')   # starts with
filter(pk__in=[1, 3, 5])        # IN (...)
filter(cena__range=(2, 6))      # BETWEEN 2 AND 6
filter(opis__isnull=True)       # IS NULL

order_by('cena')                # ascending;  order_by('-cena') – descending
order_by('kategoria', '-cena')  # several keys
Produkt.objects.all()[:3]       # LIMIT 3
values_list('nazwa', flat=True) # plain values instead of objects`)}
<p><code>Q</code> lets you join conditions with OR (<code>|</code>), AND (<code>&amp;</code>) and NOT (<code>~</code>). <code>F</code> refers to <b>another field</b> of the same row:</p>
${PRE(`from django.db.models import Q, F
Produkt.objects.filter(Q(stan=0) | Q(cena__gt=10))     # out of stock OR expensive
Produkt.objects.filter(~Q(aktywny=True))                # NOT
Produkt.objects.update(cena=F('cena') * 2)              # in SQL: cena = cena * 2`)}`),
      ex: [EX(O8, T('Spróbuj w terminalu: python manage.py shell, a potem zapytania z lekcji.', 'Try in the terminal: python manage.py shell, then the queries from the lesson.'), { req: ['/'], db: O8_DB })],
      tasks: [
        SH(1, c`print(list(Produkt.objects.filter(cena__gt=5).values_list('nazwa', flat=True)))`, ["['Sok', 'Chleb', 'Ser']", "['Ser']", "['Woda', 'Bułka', 'Mleko']", "['Sok', 'Chleb', 'Mleko', 'Ser']"], T('Ponad 5 zł kosztują Sok (6.50), Chleb (5.50) i Ser (12.90).', 'Sok (6.50), Chleb (5.50) and Ser (12.90) cost more than 5 zł.')),
        SH(1, c`for p in Produkt.objects.order_by('-cena')[:2]:
    print(p.nazwa, p.cena)`, ['Ser 12.90\nSok 6.50', 'Bułka 0.80\nWoda 2.00', 'Woda 2.00\nSok 6.50', 'Ser 12.90'], T('Malejąco po cenie i dwa pierwsze wyniki.', 'Descending by price and the first two results.')),
        SH(1, c`print(Produkt.objects.filter(nazwa__icontains='o').count())`, ['3', '2', '1', '6'], T('Litera „o” jest w nazwach: Woda, Sok, Mleko.', 'The letter “o” is in: Woda, Sok, Mleko.')),
        QZ(1, T('Jak zapisać warunek „cena mniejsza lub równa 3”?', 'How do you write the condition “price less than or equal to 3”?'), ['filter(cena__lte=3)', 'filter(cena<=3)', 'filter(cena__le=3)', "filter('cena <= 3')"], T('lt – mniejsze, lte – mniejsze lub równe (less than or equal).', 'lt – less than, lte – less than or equal.')),
        SH(2, c`from django.db.models import Q
qs = Produkt.objects.filter(Q(stan=0) | Q(cena__gt=10))
print(sorted(p.nazwa for p in qs))`, ["['Mleko', 'Ser', 'Sok']", "['Ser']", "['Mleko', 'Sok']", '[]'], T('OR: bez towaru (Sok, Mleko) albo droższe niż 10 zł (Ser).', 'OR: out of stock (Sok, Mleko) or more than 10 zł (Ser).')),
        SH(2, c`print(list(Produkt.objects.filter(cena__range=(2, 6)).order_by('cena').values_list('nazwa', flat=True)))`, ["['Woda', 'Mleko', 'Chleb']", "['Mleko', 'Chleb']", "['Woda', 'Mleko', 'Chleb', 'Sok']", "['Chleb', 'Mleko', 'Woda']"], T('range włącza krańce: 2.00 (Woda) też się liczy; Sok za 6.50 już nie.', 'range includes the ends: 2.00 (Woda) counts too; Sok at 6.50 does not.')),
        FILL(2, T('Uzupełnij widok: produkty, których nazwa zaczyna się na „S”, alfabetycznie.', 'Fill in the view: products whose name starts with “S”, alphabetically.'), { 'sklep/views.py': O8_VIEWS.replace('Produkt.objects.all()', "Produkt.objects.filter(___='S').___('nazwa')") }, ['nazwa__startswith', 'order_by'], T('<code>nazwa__startswith=\'S\'</code> i <code>order_by(\'nazwa\')</code>.', '<code>nazwa__startswith=\'S\'</code> and <code>order_by(\'nazwa\')</code>.'), { base: O8, db: O8_DB, check: c`assert client.get('/').content.decode() == 'Ser, Sok', client.get('/').content.decode()` }),
        BUG(2, { 'sklep/views.py': O8_VIEWS.replace('Produkt.objects.all()', 'Produkt.objects.filter(cena_gt=5)') }, 5, '    produkty = Produkt.objects.filter(cena__gt=5)', T('Lookup oddziela się <b>dwoma</b> podkreślnikami: <code>cena__gt</code>. Z jednym Django szuka pola <code>cena_gt</code> i zgłasza FieldError.', 'A lookup is separated by <b>two</b> underscores: <code>cena__gt</code>. With one, Django looks for a field <code>cena_gt</code> and raises FieldError.'), { base: O8, db: O8_DB }),
        DJ(3, T('Dodaj adres <code>/szukaj/?q=...</code>: zwraca nazwy aktywnych produktów (alfabetycznie, oddzielone przecinkiem i spacją), których nazwa zawiera <code>q</code> bez względu na wielkość liter. Bez <code>q</code> – wszystkie aktywne.', 'Add the address <code>/szukaj/?q=...</code>: it returns names of active products (alphabetically, separated by comma and space) whose name contains <code>q</code>, ignoring case. Without <code>q</code> – all active ones.'),
          { 'sklep/views.py': O8_VIEWS, 'sklep/urls.py': O8['sklep/urls.py'] },
          { 'sklep/views.py': O8_VIEWS + c`

def szukaj(request):
    q = request.GET.get('q', '')
    produkty = Produkt.objects.filter(aktywny=True, nazwa__icontains=q).order_by('nazwa')
    return HttpResponse(', '.join(p.nazwa for p in produkty))
`, 'sklep/urls.py': URLS("path('', views.lista)", "path('szukaj/', views.szukaj)") },
          c`assert client.get('/szukaj/', {'q': 'O'}).content.decode() == 'Sok, Woda', client.get('/szukaj/', {'q': 'O'}).content.decode()
assert client.get('/szukaj/', {'q': 'ser'}).content.decode() == 'Ser'
assert client.get('/szukaj/').content.decode() == 'Bułka, Chleb, Ser, Sok, Woda', client.get('/szukaj/').content.decode()`, T('<code>request.GET.get(\'q\', \'\')</code>, potem <code>filter(aktywny=True, nazwa__icontains=q).order_by(\'nazwa\')</code> – pusty q pasuje do wszystkiego.', '<code>request.GET.get(\'q\', \'\')</code>, then <code>filter(aktywny=True, nazwa__icontains=q).order_by(\'nazwa\')</code> – an empty q matches everything.'), { base: O8, db: O8_DB }),
        SH(3, c`from django.db.models import F
Produkt.objects.filter(kategoria__nazwa='Pieczywo').update(cena=F('cena') + 1)
print(Produkt.objects.get(nazwa='Bułka').cena)`, ['1.80', '0.80', '1', '2.60'], T('<code>F(\'cena\') + 1</code> podnosi cenę w samym SQL: 0.80 → 1.80.', '<code>F(\'cena\') + 1</code> raises the price in SQL itself: 0.80 → 1.80.')),
        QZ(3, T('Dlaczego <code>update(stan=F(\'stan\') - 1)</code> jest lepsze od <code>p.stan = p.stan - 1; p.save()</code> przy wielu kupujących naraz?', 'Why is <code>update(stan=F(\'stan\') - 1)</code> better than <code>p.stan = p.stan - 1; p.save()</code> with many buyers at once?'), [T('Odejmowanie dzieje się w bazie jednym poleceniem – dwie równoczesne sprzedaże nie nadpiszą się', 'The subtraction happens in the database in one statement – two simultaneous sales do not overwrite each other'), T('Bo save() nie działa z liczbami', 'Because save() does not work with numbers'), T('Bo F jest szybsze w Pythonie', 'Because F is faster in Python'), T('Nie ma różnicy', 'There is no difference')], T('Przy odczycie w Pythonie dwa procesy mogą odczytać stan 5 i oba zapisać 4 – zginie jedna sprzedaż (race condition).', 'Reading in Python, two processes may read stock 5 and both write 4 – one sale is lost (a race condition).')),
      ],
    },
    {
      id: 'agregacje', title: T('Agregacje', 'Aggregations'),
      theory: T(`<p>Statystyki liczy baza – nie pobieraj wszystkich wierszy do Pythona. <code>aggregate</code> zwraca <b>słownik</b> z jednym wynikiem dla całego zapytania:</p>
${PRE(`from django.db.models import Count, Sum, Avg, Min, Max
Produkt.objects.aggregate(Sum('stan'))            # {'stan__sum': 178}
Produkt.objects.aggregate(najdrozszy=Max('cena')) # {'najdrozszy': Decimal('12.90')}
Produkt.objects.filter(aktywny=True).aggregate(Avg('stan'), Count('id'))`)}
<p><code>annotate</code> dodaje wartość <b>do każdego obiektu</b> – zwykle liczoną po relacji (GROUP BY):</p>
${PRE(`for k in Kategoria.objects.annotate(ile=Count('produkty')):
    print(k.nazwa, k.ile)                  # Napoje 2, Pieczywo 2, Nabiał 2

Kategoria.objects.annotate(ile=Count('produkty')).filter(ile__gte=2)   # HAVING
Produkt.objects.values('kategoria__nazwa').annotate(suma=Sum('stan'))  # grupowanie`)}
<p>Nazwa wyniku bez aliasu to <code>pole__funkcja</code>, np. <code>stan__sum</code>.</p>`,
      `<p>Statistics are computed by the database – do not pull all rows into Python. <code>aggregate</code> returns a <b>dict</b> with one result for the whole query:</p>
${PRE(`from django.db.models import Count, Sum, Avg, Min, Max
Produkt.objects.aggregate(Sum('stan'))            # {'stan__sum': 178}
Produkt.objects.aggregate(najdrozszy=Max('cena')) # {'najdrozszy': Decimal('12.90')}
Produkt.objects.filter(aktywny=True).aggregate(Avg('stan'), Count('id'))`)}
<p><code>annotate</code> adds a value <b>to each object</b> – usually computed over a relation (GROUP BY):</p>
${PRE(`for k in Kategoria.objects.annotate(ile=Count('produkty')):
    print(k.nazwa, k.ile)                  # Napoje 2, Pieczywo 2, Nabiał 2

Kategoria.objects.annotate(ile=Count('produkty')).filter(ile__gte=2)   # HAVING
Produkt.objects.values('kategoria__nazwa').annotate(suma=Sum('stan'))  # grouping`)}
<p>A result without an alias is named <code>field__function</code>, e.g. <code>stan__sum</code>.</p>`),
      ex: [EX(O8, T('Agregacje liczy SQL – zobacz zapytanie w podglądzie bazy.', 'Aggregations are computed by SQL – see the query in the database viewer.'), { req: ['/'], db: O8_DB })],
      tasks: [
        SH(1, c`from django.db.models import Sum
print(Produkt.objects.aggregate(Sum('stan')))`, ["{'stan__sum': 178}", '178', "{'sum': 178}", "{'stan': 178}"], T('aggregate zwraca słownik; klucz bez aliasu to <code>stan__sum</code>. 50+0+20+100+0+8 = 178.', 'aggregate returns a dict; the key without an alias is <code>stan__sum</code>. 50+0+20+100+0+8 = 178.')),
        SH(1, c`from django.db.models import Max
print(Produkt.objects.aggregate(top=Max('cena'))['top'])`, ['12.90', '6.50', "{'top': 12.90}", 'Ser'], T('Alias <code>top</code> to klucz słownika; Max zwraca największą cenę, a nie produkt.', 'The alias <code>top</code> is the dict key; Max returns the highest price, not the product.')),
        QZ(1, T('Co zwraca <code>aggregate(...)</code>?', 'What does <code>aggregate(...)</code> return?'), [T('Słownik z wynikami', 'A dict with the results'), 'QuerySet', T('Listę obiektów', 'A list of objects'), T('Jedną liczbę', 'A single number')], T('Np. <code>{\'cena__avg\': ...}</code> – wynik wyciągasz po kluczu.', 'E.g. <code>{\'cena__avg\': ...}</code> – you take the result by key.')),
        QZ(1, T('Która funkcja policzy liczbę wierszy?', 'Which function counts rows?'), ['Count', 'Sum', 'Len', 'Total'], T('Count odpowiada COUNT w SQL; Sum – SUM.', 'Count matches COUNT in SQL; Sum – SUM.')),
        SH(2, c`from django.db.models import Count
for k in Kategoria.objects.annotate(ile=Count('produkty')).order_by('nazwa'):
    print(k.nazwa, k.ile)`, ['Nabiał 2\nNapoje 2\nPieczywo 2', 'Napoje 2\nPieczywo 2\nNabiał 2', 'Nabiał 6\nNapoje 6\nPieczywo 6', '6'], T('annotate dodaje <code>ile</code> do każdej kategorii; sortowanie alfabetyczne.', 'annotate adds <code>ile</code> to every category; alphabetical sorting.')),
        SH(2, c`from django.db.models import Sum
for w in Produkt.objects.values('kategoria__nazwa').annotate(suma=Sum('stan')).order_by('-suma'):
    print(w['kategoria__nazwa'], w['suma'])`, ['Pieczywo 120\nNapoje 50\nNabiał 8', 'Napoje 50\nPieczywo 120\nNabiał 8', 'Pieczywo 100\nNapoje 50\nNabiał 8', '178'], T('values + annotate grupuje po kategorii: Pieczywo 20+100, Napoje 50+0, Nabiał 0+8.', 'values + annotate groups by category: Pieczywo 20+100, Napoje 50+0, Nabiał 0+8.')),
        FILL(2, T('Uzupełnij widok: pokaż łączną liczbę sztuk w magazynie (aktywne produkty).', 'Fill in the view: show the total number of items in stock (active products).'), { 'sklep/views.py': c`from django.db.models import Sum
from django.http import HttpResponse
from .models import Produkt


def lista(request):
    wynik = Produkt.objects.filter(aktywny=True).___(razem=___('stan'))
    return HttpResponse(f"Sztuk: {wynik['razem']}")
` }, ['aggregate', 'Sum'], T('<code>aggregate(razem=Sum(\'stan\'))</code> → słownik z kluczem razem.', '<code>aggregate(razem=Sum(\'stan\'))</code> → a dict with the razem key.'), { base: O8, db: O8_DB, check: c`assertContains(client.get('/'), 'Sztuk: 178')` }),
        BUG(2, { 'sklep/views.py': c`from django.db.models import Avg
from django.http import HttpResponse
from .models import Produkt


def lista(request):
    wynik = Produkt.objects.aggregate(Avg('stan'))
    return HttpResponse(f"Średnio: {wynik['avg']}")
` }, 7, `    return HttpResponse(f"Średnio: {wynik['stan__avg']}")`, T('Bez aliasu klucz wyniku to <code>stan__avg</code>, a nie <code>avg</code> – KeyError.', 'Without an alias the result key is <code>stan__avg</code>, not <code>avg</code> – KeyError.'), { base: O8, db: O8_DB }),
        DJ(3, T('Widok <code>lista</code> ma zwracać dla każdej kategorii (alfabetycznie) linię „Nazwa: N produktów, wartość W zł”, gdzie W to suma <code>cena × stan</code>. Linie łącz przez <code>&lt;br&gt;</code>. Policz to w bazie (annotate z F).', 'The <code>lista</code> view must return a line “Name: N produktów, wartość W zł” for each category (alphabetically), where W is the sum of <code>price × stock</code>. Join lines with <code>&lt;br&gt;</code>. Compute it in the database (annotate with F).'),
          { 'sklep/views.py': O8_VIEWS },
          { 'sklep/views.py': c`from django.db.models import Count, Sum, F
from django.http import HttpResponse
from .models import Kategoria


def lista(request):
    kategorie = Kategoria.objects.annotate(ile=Count('produkty'), wartosc=Sum(F('produkty__cena') * F('produkty__stan'))).order_by('nazwa')
    return HttpResponse('<br>'.join(f'{k.nazwa}: {k.ile} produktów, wartość {k.wartosc:.2f} zł' for k in kategorie))
` },
          c`t = client.get('/').content.decode()
assert t == 'Nabiał: 2 produktów, wartość 103.20 zł<br>Napoje: 2 produktów, wartość 100.00 zł<br>Pieczywo: 2 produktów, wartość 190.00 zł', t`, T('<code>annotate(ile=Count(\'produkty\'), wartosc=Sum(F(\'produkty__cena\') * F(\'produkty__stan\')))</code>; format <code>{k.wartosc:.2f}</code>.', '<code>annotate(ile=Count(\'produkty\'), wartosc=Sum(F(\'produkty__cena\') * F(\'produkty__stan\')))</code>; format <code>{k.wartosc:.2f}</code>.'), { base: O8, db: O8_DB }),
        SH(3, c`from django.db.models import Count
print([k.nazwa for k in Kategoria.objects.filter(produkty__stan=0).annotate(ile=Count('produkty'))])`, ["['Napoje', 'Nabiał']", "['Napoje', 'Pieczywo', 'Nabiał']", '[]', "['Sok', 'Mleko']"], T('filter przez relację wybiera kategorie, które mają produkt ze stanem 0: Napoje (Sok) i Nabiał (Mleko).', 'filter across the relation picks categories that have a product with stock 0: Napoje (Sok) and Nabiał (Mleko).')),
      ],
    },
    {
      id: 'relacje', title: T('Relacje: ForeignKey i ManyToMany', 'Relations: ForeignKey and ManyToMany'),
      theory: T(`<p><b>ForeignKey</b> to relacja „wiele do jednego”: wiele produktów należy do jednej kategorii. W tabeli powstaje kolumna <code>kategoria_id</code>.</p>
${PRE(`kategoria = models.ForeignKey(Kategoria, on_delete=models.CASCADE, related_name='produkty')

p.kategoria              # obiekt Kategoria (dodatkowe zapytanie)
p.kategoria_id           # sam numer
k.produkty.all()         # odwrotnie: produkty kategorii (bez related_name: k.produkt_set)
Produkt.objects.filter(kategoria__nazwa='Napoje')      # JOIN przez __
Kategoria.objects.filter(produkty__cena__gt=10)        # i w drugą stronę`)}
<p><code>on_delete</code> mówi, co zrobić z produktami po usunięciu kategorii: <code>CASCADE</code> – usuń je, <code>PROTECT</code> – nie pozwól usunąć, <code>SET_NULL</code> – wpisz NULL (wymaga <code>null=True</code>).</p>
<p><b>ManyToManyField</b> to „wiele do wielu”: produkt ma wiele tagów, tag – wiele produktów. Django tworzy tabelę pośrednią.</p>
${PRE(`tagi = models.ManyToManyField(Tag, blank=True, related_name='produkty')

p.tagi.add(eko, promo)    # dodaj powiązania
p.tagi.remove(promo)      # usuń
p.tagi.all()              # tagi produktu
Produkt.objects.filter(tagi__nazwa='eko')`)}
<p>Przy pętli po produktach z kategorią użyj <code>select_related('kategoria')</code> (FK) albo <code>prefetch_related('tagi')</code> (M2M) – zamiast N dodatkowych zapytań jest jedno lub dwa.</p>`,
      `<p>A <b>ForeignKey</b> is a “many to one” relation: many products belong to one category. The table gets a <code>kategoria_id</code> column.</p>
${PRE(`kategoria = models.ForeignKey(Kategoria, on_delete=models.CASCADE, related_name='produkty')

p.kategoria              # a Kategoria object (an extra query)
p.kategoria_id           # just the number
k.produkty.all()         # the other way: the category’s products (without related_name: k.produkt_set)
Produkt.objects.filter(kategoria__nazwa='Napoje')      # a JOIN via __
Kategoria.objects.filter(produkty__cena__gt=10)        # and the other way`)}
<p><code>on_delete</code> says what to do with products after their category is deleted: <code>CASCADE</code> – delete them, <code>PROTECT</code> – refuse to delete, <code>SET_NULL</code> – set NULL (needs <code>null=True</code>).</p>
<p>A <b>ManyToManyField</b> is “many to many”: a product has many tags, a tag – many products. Django creates a join table.</p>
${PRE(`tagi = models.ManyToManyField(Tag, blank=True, related_name='produkty')

p.tagi.add(eko, promo)    # add links
p.tagi.remove(promo)      # remove
p.tagi.all()              # the product’s tags
Produkt.objects.filter(tagi__nazwa='eko')`)}
<p>When looping over products with their category use <code>select_related('kategoria')</code> (FK) or <code>prefetch_related('tagi')</code> (M2M) – one or two queries instead of N extra ones.</p>`),
      ex: [EX(O8, T('Trzy tabele i tabela pośrednia sklep_produkt_tagi – sprawdź w podglądzie bazy.', 'Three tables and the sklep_produkt_tagi join table – check the database viewer.'), { req: ['/'], db: O8_DB })],
      tasks: [
        SH(1, c`print([p.nazwa for p in Kategoria.objects.get(nazwa='Pieczywo').produkty.all()])`, ["['Chleb', 'Bułka']", "['Pieczywo']", "['Woda', 'Sok']", '[]'], T('<code>related_name=\'produkty\'</code> daje dostęp do produktów kategorii.', '<code>related_name=\'produkty\'</code> gives access to the category’s products.')),
        SH(1, c`p = Produkt.objects.get(nazwa='Ser')
print(p.kategoria, p.kategoria_id)`, ['Nabiał 3', 'Nabiał Nabiał', '3 3', 'Kategoria object (3) 3'], T('<code>p.kategoria</code> to obiekt (print używa __str__), a <code>kategoria_id</code> – numer.', '<code>p.kategoria</code> is an object (print uses __str__), and <code>kategoria_id</code> – a number.')),
        QZ(1, T('Jaką relację opisuje „lekarz ma wielu pacjentów, pacjent ma wielu lekarzy”?', 'Which relation describes “a doctor has many patients, a patient has many doctors”?'), ['ManyToManyField', 'ForeignKey', 'OneToOneField', 'CharField'], T('Wiele do wielu – Django doda tabelę pośrednią.', 'Many to many – Django adds a join table.')),
        SH(2, c`print(sorted(p.nazwa for p in Produkt.objects.filter(tagi__nazwa='eko')))`, ["['Chleb', 'Ser']", "['Ser']", "['Chleb', 'Ser', 'Woda']", "['eko']"], T('Tag „eko” mają Chleb i Ser.', 'Chleb and Ser have the “eko” tag.')),
        SH(2, c`k = Kategoria.objects.get(nazwa='Napoje')
k.delete()
print(Produkt.objects.count())`, ['4', '6', '5', 'ProtectedError'], T('<code>on_delete=CASCADE</code> usuwa razem z kategorią jej produkty (Woda, Sok).', '<code>on_delete=CASCADE</code> deletes the category’s products with it (Woda, Sok).')),
        FILL(2, T('Uzupełnij widok: produkty z kategorii „Nabiał”, pobrane jednym zapytaniem z JOIN.', 'Fill in the view: products from the “Nabiał” category, fetched with one JOIN query.'), { 'sklep/views.py': O8_VIEWS.replace('Produkt.objects.all()', "Produkt.objects.filter(___='Nabiał')") }, ['kategoria__nazwa'], T('Podwójny podkreślnik przechodzi przez relację: <code>kategoria__nazwa</code>.', 'A double underscore goes across the relation: <code>kategoria__nazwa</code>.'), { base: O8, db: O8_DB, check: c`assert client.get('/').content.decode() == 'Mleko, Ser', client.get('/').content.decode()` }),
        BUG(3, { 'sklep/models.py': O8_MODEL.replace("models.ForeignKey(Kategoria, on_delete=models.CASCADE, related_name='produkty')", "models.ForeignKey(Kategoria, related_name='produkty')") }, 19, "    kategoria = models.ForeignKey(Kategoria, on_delete=models.CASCADE, related_name='produkty')", T('ForeignKey wymaga argumentu <code>on_delete</code> – bez niego Python zgłasza TypeError już przy wczytaniu modeli.', 'ForeignKey requires the <code>on_delete</code> argument – without it Python raises a TypeError when loading models.'), { base: O8, cause: true }),
        DJ(3, T('Widok <code>lista</code> ma zwracać produkty w formacie „Nazwa [kategoria] #tag1 #tag2” (tagi alfabetycznie, bez tagów – sama część z kategorią), linie łączone <code>&lt;br&gt;</code>. Użyj <code>select_related</code> i <code>prefetch_related</code>.', 'The <code>lista</code> view must return products as “Name [category] #tag1 #tag2” (tags alphabetically, without tags – just the category part), lines joined with <code>&lt;br&gt;</code>. Use <code>select_related</code> and <code>prefetch_related</code>.'),
          { 'sklep/views.py': O8_VIEWS },
          { 'sklep/views.py': c`from django.http import HttpResponse
from .models import Produkt


def lista(request):
    produkty = Produkt.objects.select_related('kategoria').prefetch_related('tagi')
    linie = []
    for p in produkty:
        tagi = ''.join(f' #{t.nazwa}' for t in sorted(p.tagi.all(), key=lambda t: t.nazwa))
        linie.append(f'{p.nazwa} [{p.kategoria.nazwa}]{tagi}')
    return HttpResponse('<br>'.join(linie))
` },
          c`t = client.get('/').content.decode().split('<br>')
assert t[0] == 'Woda [Napoje] #promocja', t[0]
assert t[1] == 'Sok [Napoje]', t[1]
assert t[5] == 'Ser [Nabiał] #eko #promocja', t[5]
assert 'select_related' in read('sklep/views.py') and 'prefetch_related' in read('sklep/views.py'), 'użyj select_related i prefetch_related'`, T('Pętla po <code>Produkt.objects.select_related(\'kategoria\').prefetch_related(\'tagi\')</code>; tagi: <code>\'\'.join(f\' #{t.nazwa}\' for t in ...)</code>.', 'Loop over <code>Produkt.objects.select_related(\'kategoria\').prefetch_related(\'tagi\')</code>; tags: <code>\'\'.join(f\' #{t.nazwa}\' for t in ...)</code>.'), { base: O8, db: O8_DB }),
        QZ(3, T('Kategorii nie wolno usunąć, jeśli ma produkty. Jakie <code>on_delete</code> ustawić?', 'A category must not be deleted while it has products. Which <code>on_delete</code> do you set?'), ['models.PROTECT', 'models.CASCADE', 'models.SET_NULL', 'models.DO_NOTHING'], T('PROTECT zgłasza ProtectedError przy próbie usunięcia kategorii z produktami.', 'PROTECT raises ProtectedError when you try to delete a category with products.')),
      ],
    },
  ],
});
