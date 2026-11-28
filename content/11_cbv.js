// Dział 11: Widoki klasowe – View i TemplateView, ListView i DetailView, CreateView/UpdateView/DeleteView
const V11_MODEL = c`from django.db import models
from django.urls import reverse


class Produkt(models.Model):
    nazwa = models.CharField(max_length=100)
    cena = models.DecimalField(max_digits=8, decimal_places=2)
    dostepny = models.BooleanField(default=True)

    class Meta:
        ordering = ['nazwa']

    def __str__(self):
        return self.nazwa

    def get_absolute_url(self):
        return reverse('szczegoly', args=[self.pk])
`;
const V11_DB = c`from sklep.models import Produkt
Produkt.objects.create(nazwa='Kawa', cena='18.00')
Produkt.objects.create(nazwa='Herbata', cena='12.00')
Produkt.objects.create(nazwa='Kakao', cena='15.00', dostepny=False)
`;
const V11_VIEWS = c`from django.http import HttpResponse
from django.views import View
from django.views.generic import TemplateView


class Powitanie(View):
    def get(self, request):
        return HttpResponse('Witaj w sklepie!')

    def post(self, request):
        return HttpResponse('Dziękujemy za wiadomość')


class ONas(TemplateView):
    template_name = 'sklep/onas.html'

    def get_context_data(self, **kwargs):
        ctx = super().get_context_data(**kwargs)
        ctx['rok'] = 2026
        return ctx
`;
const V11 = APP('sklep', V11_VIEWS, URLS("path('', views.Powitanie.as_view())", "path('onas/', views.ONas.as_view())"), {
  'sklep/models.py': V11_MODEL,
  'sklep/templates/sklep/onas.html': '<h1>O nas</h1>\n<p>Sklep Kapi, rok {{ rok }}</p>\n',
});
const V11L_VIEWS = c`from django.views.generic import ListView, DetailView
from .models import Produkt


class ListaProduktow(ListView):
    model = Produkt


class SzczegolyProduktu(DetailView):
    model = Produkt
`;
const V11L_URLS = URLS("path('', views.ListaProduktow.as_view(), name='lista')", "path('<int:pk>/', views.SzczegolyProduktu.as_view(), name='szczegoly')");
const V11L_LIST = c`<h1>Produkty</h1>
<ul>
{% for p in object_list %}
  <li><a href="{{ p.get_absolute_url }}">{{ p.nazwa }}</a> – {{ p.cena }} zł</li>
{% empty %}
  <li>Brak produktów</li>
{% endfor %}
</ul>
`;
const V11L_DETAIL = c`<h1>{{ object.nazwa }}</h1>
<p>Cena: {{ object.cena }} zł</p>
{% if not object.dostepny %}<p>Chwilowo niedostępny</p>{% endif %}
`;
const V11L = APP('sklep', V11L_VIEWS, V11L_URLS, {
  'sklep/models.py': V11_MODEL,
  'sklep/templates/sklep/produkt_list.html': V11L_LIST,
  'sklep/templates/sklep/produkt_detail.html': V11L_DETAIL,
});
const V11E_VIEWS = V11L_VIEWS.replace('from django.views.generic import ListView, DetailView', 'from django.urls import reverse_lazy\nfrom django.views.generic import ListView, DetailView, CreateView, UpdateView, DeleteView') + c`

class NowyProdukt(CreateView):
    model = Produkt
    fields = ['nazwa', 'cena', 'dostepny']


class EdycjaProduktu(UpdateView):
    model = Produkt
    fields = ['nazwa', 'cena', 'dostepny']


class UsunProdukt(DeleteView):
    model = Produkt
    success_url = reverse_lazy('lista')
`;
const V11E_URLS = URLS("path('', views.ListaProduktow.as_view(), name='lista')", "path('<int:pk>/', views.SzczegolyProduktu.as_view(), name='szczegoly')", "path('nowy/', views.NowyProdukt.as_view(), name='nowy')", "path('<int:pk>/edytuj/', views.EdycjaProduktu.as_view(), name='edytuj')", "path('<int:pk>/usun/', views.UsunProdukt.as_view(), name='usun')");
const V11E = Object.assign({}, V11L, {
  'sklep/views.py': V11E_VIEWS,
  'sklep/urls.py': V11E_URLS,
  'sklep/templates/sklep/produkt_form.html': c`<h1>{% if object %}Edycja: {{ object.nazwa }}{% else %}Nowy produkt{% endif %}</h1>
<form method="post">
  {% csrf_token %}
  {{ form.as_p }}
  <button>Zapisz</button>
</form>
`,
  'sklep/templates/sklep/produkt_confirm_delete.html': c`<h1>Usunąć {{ object.nazwa }}?</h1>
<form method="post">
  {% csrf_token %}
  <button>Tak, usuń</button>
</form>
`,
});
const PF11 = (path, data) => ({ method: 'POST', path, data: data || {}, form: true });

CH({
  id: '11', icon: { informatyk: '🧱', lekarz: '🏥', sprzedawca: '🏬' },
  name: { neutral: T('Widoki klasowe', 'Class-based views'), informatyk: T('Gotowe moduły', 'Ready-made modules'), lekarz: T('Standardowe procedury', 'Standard procedures'), sprzedawca: T('Gotowe półki', 'Ready-made shelves') },
  topic: T('View (get, post), as_view, TemplateView, get_context_data, ListView, DetailView, context_object_name, get_queryset, paginate_by, CreateView, UpdateView, DeleteView, fields, success_url, reverse_lazy, domyślne nazwy szablonów', 'View (get, post), as_view, TemplateView, get_context_data, ListView, DetailView, context_object_name, get_queryset, paginate_by, CreateView, UpdateView, DeleteView, fields, success_url, reverse_lazy, default template names'),
  outcomes: T('Wykorzystuje widoki klasowe Django do typowych stron: listy, szczegółów, dodawania, edycji i usuwania rekordów.', 'Uses Django class-based views for typical pages: lists, details, adding, editing and deleting records.'),
  lessons: [
    {
      id: 'view', title: T('View i TemplateView', 'View and TemplateView'),
      theory: T(`<p>Widok może być <b>klasą</b>. Metody nazywają się jak metody HTTP – Django samo wybierze <code>get</code> albo <code>post</code>, a dla innych zwróci 405:</p>
${PRE(`from django.views import View

class Powitanie(View):
    def get(self, request):
        return HttpResponse('Witaj w sklepie!')

    def post(self, request):
        return HttpResponse('Dziękujemy za wiadomość')

# urls.py – klasa zamieniana na funkcję przez as_view()
path('', views.Powitanie.as_view()),`)}
<p><code>TemplateView</code> tylko renderuje szablon. Dane dodajesz, nadpisując <code>get_context_data</code>:</p>
${PRE(`class ONas(TemplateView):
    template_name = 'sklep/onas.html'

    def get_context_data(self, **kwargs):
        ctx = super().get_context_data(**kwargs)   # nie zapomnij o super()
        ctx['rok'] = 2026
        return ctx`)}
<p>W metodach klasy masz <code>self.request</code>, <code>self.args</code> i <code>self.kwargs</code> (parametry z adresu).</p>`,
      `<p>A view can be a <b>class</b>. Methods are named after HTTP methods – Django picks <code>get</code> or <code>post</code> itself and returns 405 for others:</p>
${PRE(`from django.views import View

class Powitanie(View):
    def get(self, request):
        return HttpResponse('Witaj w sklepie!')

    def post(self, request):
        return HttpResponse('Dziękujemy za wiadomość')

# urls.py – as_view() turns the class into a function
path('', views.Powitanie.as_view()),`)}
<p><code>TemplateView</code> just renders a template. You add data by overriding <code>get_context_data</code>:</p>
${PRE(`class ONas(TemplateView):
    template_name = 'sklep/onas.html'

    def get_context_data(self, **kwargs):
        ctx = super().get_context_data(**kwargs)   # do not forget super()
        ctx['rok'] = 2026
        return ctx`)}
<p>In class methods you have <code>self.request</code>, <code>self.args</code> and <code>self.kwargs</code> (address parameters).</p>`),
      ex: [EX(V11, T('Widok klasowy – spróbuj GET i POST w Postmanie.', 'A class-based view – try GET and POST in Postman.'), { req: ['/', '/onas/'], postman: true })],
      tasks: [
        RESP(1, V11, '/', ['200 Witaj w sklepie!', '200 Dziękujemy za wiadomość', '405', '404'], T('Dla GET Django wywołuje metodę <code>get</code>.', 'For GET Django calls the <code>get</code> method.')),
        RESP(1, V11, PF11('/'), ['200 Dziękujemy za wiadomość', '200 Witaj w sklepie!', '405', '403'], T('Dla POST – metodę <code>post</code>.', 'For POST – the <code>post</code> method.')),
        RESP(1, V11, '/onas/', ['200 O nas Sklep Kapi, rok 2026', '200 O nas Sklep Kapi, rok', '500', '200 O nas'], T('<code>get_context_data</code> dodaje <code>rok</code> do kontekstu szablonu.', '<code>get_context_data</code> adds <code>rok</code> to the template context.')),
        QZ(1, T('Jak podpiąć widok klasowy <code>Powitanie</code> w urls.py?', 'How do you attach the class-based view <code>Powitanie</code> in urls.py?'), ["path('', views.Powitanie.as_view())", "path('', views.Powitanie)", "path('', views.Powitanie())", "path('', views.Powitanie.get)"], T('<code>as_view()</code> tworzy funkcję widoku z klasy.', '<code>as_view()</code> creates a view function from the class.')),
        QZ(1, T('Co zwróci widok klasowy z samą metodą <code>get</code> dla żądania POST?', 'What does a class-based view with only a <code>get</code> method return for a POST?'), ['405 Method Not Allowed', '200', '404', '500'], T('Brak metody <code>post</code> = metoda niedozwolona.', 'No <code>post</code> method = method not allowed.')),
        FILL(2, T('Uzupełnij widok strony „O nas”.', 'Fill in the “O nas” page view.'), { 'sklep/views.py': V11_VIEWS.replace("    template_name = 'sklep/onas.html'", "    ___ = 'sklep/onas.html'").replace('        ctx = super().get_context_data(**kwargs)', '        ctx = super().___(**kwargs)') }, ['template_name', 'get_context_data'], T('Atrybut <code>template_name</code>; w metodzie wywołanie <code>super().get_context_data</code>.', 'The <code>template_name</code> attribute; in the method a call to <code>super().get_context_data</code>.'), { base: V11, check: c`assertContains(client.get('/onas/'), 'rok 2026')` }),
        BUG(2, { 'sklep/urls.py': URLS("path('', views.Powitanie)", "path('onas/', views.ONas.as_view())") }, 4, "    path('', views.Powitanie.as_view()),", T('W urls.py trzeba podać <code>Powitanie.as_view()</code> – sama klasa nie jest funkcją widoku (Django utworzyłby obiekt z requestem jako argumentem).', 'urls.py needs <code>Powitanie.as_view()</code> – the class itself is not a view function (Django would create an object with the request as an argument).'), { base: V11, cause: true }),
        BUG(2, { 'sklep/views.py': V11_VIEWS.replace("        ctx['rok'] = 2026\n        return ctx", "        ctx['rok'] = 2026") }, 18, "        ctx['rok'] = 2026\n        return ctx", T('<code>get_context_data</code> musi zwrócić słownik – bez return szablon dostaje pusty kontekst i zamiast roku jest pusto.', '<code>get_context_data</code> must return the dict – without return the template gets an empty context and the year is blank.'), { base: V11, noerr: true, check: c`assertContains(client.get('/onas/'), 'rok 2026')` }),
        RESP(2, Object.assign({}, V11, { 'sklep/urls.py': URLS("path('', views.Powitanie.as_view())", "path('onas/', views.ONas.as_view(template_name='sklep/inna.html'))"), 'sklep/templates/sklep/inna.html': '<p>Inna strona {{ rok }}</p>\n' }), '/onas/', ['200 Inna strona 2026', '200 O nas Sklep Kapi, rok 2026', '500', '404'], T('Argumenty <code>as_view(...)</code> nadpisują atrybuty klasy – tu <code>template_name</code>.', 'Arguments to <code>as_view(...)</code> override class attributes – here <code>template_name</code>.')),
        QZ(2, T('Jak w metodzie <code>get</code> widoku klasowego odczytać parametr <code>pk</code> z adresu <code>&lt;int:pk&gt;/</code>?', 'How do you read the <code>pk</code> parameter from the <code>&lt;int:pk&gt;/</code> address in a class-based view’s <code>get</code> method?'), ["self.kwargs['pk'] (albo argument pk w get)", "request.GET['pk']", "self.pk", "request.pk"], T('Parametry trasy trafiają do <code>self.kwargs</code> i do argumentów metody.', 'Route parameters go to <code>self.kwargs</code> and to the method arguments.')),
        DJ(3, T('Napisz widok klasowy <code>Licznik</code> (adres <code>licznik/</code>): GET zwraca „Odwiedzin: N”, gdzie N rośnie o 1 przy każdym GET, a POST zeruje licznik i zwraca „Wyzerowano”. Licznik trzymaj w atrybucie klasy.', 'Write a class-based view <code>Licznik</code> (address <code>licznik/</code>): GET returns “Odwiedzin: N”, where N grows by 1 on every GET, and POST resets the counter and returns “Wyzerowano”. Keep the counter in a class attribute.'),
          { 'sklep/views.py': V11_VIEWS, 'sklep/urls.py': V11['sklep/urls.py'] },
          { 'sklep/views.py': V11_VIEWS + c`

class Licznik(View):
    ile = 0

    def get(self, request):
        Licznik.ile += 1
        return HttpResponse(f'Odwiedzin: {Licznik.ile}')

    def post(self, request):
        Licznik.ile = 0
        return HttpResponse('Wyzerowano')
`, 'sklep/urls.py': URLS("path('', views.Powitanie.as_view())", "path('onas/', views.ONas.as_view())", "path('licznik/', views.Licznik.as_view())") },
          c`assertContains(client.get('/licznik/'), 'Odwiedzin: 1')
assertContains(client.get('/licznik/'), 'Odwiedzin: 2')
assertContains(client.post('/licznik/'), 'Wyzerowano')
assertContains(client.get('/licznik/'), 'Odwiedzin: 1')
assert client.put('/licznik/').status_code == 405`, T('Atrybut klasy <code>ile = 0</code>; w metodach zmieniaj <code>Licznik.ile</code> (nie <code>self.ile</code> – każde żądanie ma nowy obiekt widoku).', 'A class attribute <code>ile = 0</code>; in the methods change <code>Licznik.ile</code> (not <code>self.ile</code> – each request has a new view object).'), { base: V11 }),
        QZ(3, T('Dlaczego licznik w <code>self.ile += 1</code> w widoku klasowym nie rośnie między żądaniami?', 'Why does a counter in <code>self.ile += 1</code> in a class-based view not grow between requests?'), [T('Dla każdego żądania as_view() tworzy nowy obiekt klasy', 'For every request as_view() creates a new class object'), T('Bo self jest tylko do odczytu', 'Because self is read-only'), T('Bo Django czyści pamięć co minutę', 'Because Django clears memory every minute'), T('Bo atrybuty są w bazie', 'Because attributes are in the database')], T('Dlatego obiekt widoku może bezpiecznie trzymać dane jednego żądania (self.object, self.request). Trwałe dane trzymaj w bazie lub sesji – zmienna klasy zniknie po restarcie serwera.', 'That is why the view object can safely hold one request’s data (self.object, self.request). Keep lasting data in the database or session – a class variable is lost when the server restarts.')),
        QZ(3, T('Co daje widok klasowy w porównaniu z funkcją?', 'What does a class-based view give compared with a function?'), [T('Dziedziczenie: gotowe zachowanie (lista, formularz) zmieniasz, nadpisując pojedyncze metody i atrybuty', 'Inheritance: ready behaviour (a list, a form) is changed by overriding single methods and attributes'), T('Szybsze działanie', 'Faster execution'), T('Brak potrzeby urls.py', 'No need for urls.py'), T('Automatyczne logowanie', 'Automatic login')], T('Prosty, nietypowy widok często czytelniej zapisać jako funkcję.', 'A simple, unusual view is often clearer as a function.')),
      ],
    },
    {
      id: 'lista', title: T('ListView i DetailView', 'ListView and DetailView'),
      theory: T(`<p>Najczęstsze strony – lista i szczegóły rekordu – Django ma gotowe:</p>
${PRE(`class ListaProduktow(ListView):
    model = Produkt
    # szablon: sklep/produkt_list.html, w kontekście: object_list (i produkt_list)

class SzczegolyProduktu(DetailView):
    model = Produkt
    # szablon: sklep/produkt_detail.html, w kontekście: object (i produkt)
    # adres musi mieć <int:pk> albo <slug:slug>; brak rekordu → 404

path('', views.ListaProduktow.as_view(), name='lista'),
path('<int:pk>/', views.SzczegolyProduktu.as_view(), name='szczegoly'),`)}
<p>Zmiany robisz atrybutami i metodami:</p>
${PRE(`class ListaProduktow(ListView):
    model = Produkt
    template_name = 'sklep/katalog.html'     # inny szablon
    context_object_name = 'produkty'         # inna nazwa w szablonie
    paginate_by = 10                         # strony: ?page=2, page_obj w kontekście

    def get_queryset(self):                  # inne zapytanie
        return Produkt.objects.filter(dostepny=True)`)}`,
      `<p>The most common pages – a list and a record’s details – are ready in Django:</p>
${PRE(`class ListaProduktow(ListView):
    model = Produkt
    # template: sklep/produkt_list.html, context: object_list (and produkt_list)

class SzczegolyProduktu(DetailView):
    model = Produkt
    # template: sklep/produkt_detail.html, context: object (and produkt)
    # the address must have <int:pk> or <slug:slug>; missing record → 404

path('', views.ListaProduktow.as_view(), name='lista'),
path('<int:pk>/', views.SzczegolyProduktu.as_view(), name='szczegoly'),`)}
<p>You make changes with attributes and methods:</p>
${PRE(`class ListaProduktow(ListView):
    model = Produkt
    template_name = 'sklep/katalog.html'     # another template
    context_object_name = 'produkty'         # another name in the template
    paginate_by = 10                         # pages: ?page=2, page_obj in the context

    def get_queryset(self):                  # another query
        return Produkt.objects.filter(dostepny=True)`)}`),
      ex: [EX(V11L, T('Lista i szczegóły bez pisania zapytań – kliknij produkt.', 'A list and details without writing queries – click a product.'), { req: ['/', '/3/'], db: V11_DB })],
      tasks: [
        RESP(1, V11L, '/', ['200 Produkty Herbata – 12.00 zł Kakao – 15.00 zł Kawa – 18.00 zł', '200 Produkty Kawa – 18.00 zł Herbata – 12.00 zł Kakao – 15.00 zł', '200 Produkty Brak produktów', '500'], T('ListView pobiera <code>Produkt.objects.all()</code> z sortowaniem z Meta (po nazwie).', 'ListView fetches <code>Produkt.objects.all()</code> with the Meta ordering (by name).'), { db: V11_DB }),
        RESP(1, V11L, '/3/', ['200 Kakao Cena: 15.00 zł Chwilowo niedostępny', '200 Kakao Cena: 15.00 zł', '404', '200 Kawa Cena: 18.00 zł'], T('DetailView pobiera produkt o pk=3 i udostępnia go jako <code>object</code>.', 'DetailView fetches the product with pk=3 and exposes it as <code>object</code>.'), { db: V11_DB }),
        RESP(1, V11L, '/9/', ['404', '500', '200 Brak produktu', '302'], T('Brak rekordu – DetailView zwraca 404 samo.', 'No record – DetailView returns 404 itself.'), { db: V11_DB }),
        QZ(1, T('Jakiego szablonu domyślnie szuka <code>ListView</code> z <code>model = Produkt</code> w aplikacji sklep?', 'Which template does <code>ListView</code> with <code>model = Produkt</code> in the sklep app look for by default?'), ['sklep/produkt_list.html', 'sklep/lista.html', 'produkt.html', 'sklep/produkty.html'], T('Wzorzec: <code>aplikacja/model_list.html</code>; dla DetailView – <code>model_detail.html</code>.', 'Pattern: <code>app/model_list.html</code>; for DetailView – <code>model_detail.html</code>.')),
        QZ(1, T('Pod jaką nazwą DetailView przekazuje rekord do szablonu?', 'Under which name does DetailView pass the record to the template?'), [T('object (oraz nazwa modelu małymi literami, np. produkt)', 'object (and the model name in lowercase, e.g. produkt)'), 'record', 'item', 'detail'], T('Nazwę zmienisz atrybutem <code>context_object_name</code>.', 'You change the name with the <code>context_object_name</code> attribute.')),
        FILL(2, T('Uzupełnij widok: lista tylko dostępnych produktów, w szablonie jako <code>produkty</code>.', 'Fill in the view: a list of available products only, in the template as <code>produkty</code>.'), { 'sklep/views.py': V11L_VIEWS.replace("class ListaProduktow(ListView):\n    model = Produkt\n", "class ListaProduktow(ListView):\n    model = Produkt\n    ___ = 'produkty'\n\n    def ___(self):\n        return Produkt.objects.filter(dostepny=True)\n") }, ['context_object_name', 'get_queryset'], T('<code>context_object_name</code> i metoda <code>get_queryset</code>.', '<code>context_object_name</code> and the <code>get_queryset</code> method.'), { base: Object.assign({}, V11L, { 'sklep/templates/sklep/produkt_list.html': V11L_LIST.replace('object_list', 'produkty') }), db: V11_DB, check: c`r = client.get('/')
assertContains(r, 'Kawa')
assertNotContains(r, 'Kakao')` }),
        BUG(2, { 'sklep/urls.py': URLS("path('', views.ListaProduktow.as_view(), name='lista')", "path('<int:id>/', views.SzczegolyProduktu.as_view(), name='szczegoly')") }, 5, "    path('<int:pk>/', views.SzczegolyProduktu.as_view(), name='szczegoly'),", T('DetailView szuka parametru <code>pk</code> albo <code>slug</code>. Z <code>&lt;int:id&gt;</code> zgłasza AttributeError.', 'DetailView looks for a <code>pk</code> or <code>slug</code> parameter. With <code>&lt;int:id&gt;</code> it raises AttributeError.'), { base: V11L, db: V11_DB, path: '/1/', cause: true }),
        BUG(2, { 'sklep/templates/sklep/produkt_list.html': V11L_LIST.replace('object_list', 'produkty') }, 2, '{% for p in object_list %}', T('Bez <code>context_object_name</code> lista nazywa się <code>object_list</code> (albo <code>produkt_list</code>), a zmienna <code>produkty</code> nie istnieje – strona pokazuje „Brak produktów”.', 'Without <code>context_object_name</code> the list is called <code>object_list</code> (or <code>produkt_list</code>), and the <code>produkty</code> variable does not exist – the page shows “Brak produktów”.'), { base: V11L, db: V11_DB, noerr: true, check: c`assertContains(client.get('/'), 'Kawa')` }),
        RESP(2, Object.assign({}, V11L, { 'sklep/views.py': V11L_VIEWS.replace("class ListaProduktow(ListView):\n    model = Produkt\n", "class ListaProduktow(ListView):\n    model = Produkt\n    paginate_by = 2\n") }), '/?page=2', ['200 Produkty Kawa – 18.00 zł', '200 Produkty Herbata – 12.00 zł Kakao – 15.00 zł', '404', '200 Produkty Kakao – 15.00 zł Kawa – 18.00 zł'], T('Po 2 na stronę: strona 1 – Herbata, Kakao; strona 2 – Kawa.', '2 per page: page 1 – Herbata, Kakao; page 2 – Kawa.'), { db: V11_DB }),
        RESP(2, Object.assign({}, V11L, { 'sklep/views.py': V11L_VIEWS.replace("class ListaProduktow(ListView):\n    model = Produkt\n", "class ListaProduktow(ListView):\n    model = Produkt\n    paginate_by = 2\n") }), '/?page=5', ['404', '200 Produkty Brak produktów', '200 Produkty Kawa – 18.00 zł', '500'], T('Strona spoza zakresu – ListView zwraca 404.', 'A page out of range – ListView returns 404.'), { db: V11_DB }),
        DJ(3, T('Dodaj do <code>ListaProduktow</code> wyszukiwanie: <code>/?q=ka</code> pokazuje produkty, których nazwa zawiera q (bez względu na wielkość liter). Wpisane q przekaż do szablonu jako <code>q</code> i wyświetl „Wyniki dla: ka”, gdy q nie jest puste.', 'Add search to <code>ListaProduktow</code>: <code>/?q=ka</code> shows products whose name contains q (case-insensitive). Pass the entered q to the template as <code>q</code> and show “Wyniki dla: ka” when q is not empty.'),
          { 'sklep/views.py': V11L_VIEWS, 'sklep/templates/sklep/produkt_list.html': V11L_LIST },
          { 'sklep/views.py': V11L_VIEWS.replace("class ListaProduktow(ListView):\n    model = Produkt\n", "class ListaProduktow(ListView):\n    model = Produkt\n\n    def get_queryset(self):\n        q = self.request.GET.get('q', '')\n        return Produkt.objects.filter(nazwa__icontains=q)\n\n    def get_context_data(self, **kwargs):\n        ctx = super().get_context_data(**kwargs)\n        ctx['q'] = self.request.GET.get('q', '')\n        return ctx\n"), 'sklep/templates/sklep/produkt_list.html': V11L_LIST.replace('<h1>Produkty</h1>\n', '<h1>Produkty</h1>\n{% if q %}<p>Wyniki dla: {{ q }}</p>{% endif %}\n') },
          c`r = client.get('/', {'q': 'KA'})
assertContains(r, 'Wyniki dla: KA')
assertContains(r, 'Kawa'); assertContains(r, 'Kakao'); assertNotContains(r, 'Herbata')
r = client.get('/')
assertNotContains(r, 'Wyniki dla')
assertContains(r, 'Herbata')`, T('<code>get_queryset</code> z <code>self.request.GET.get(\'q\', \'\')</code> i <code>nazwa__icontains</code>; <code>q</code> dodaj w <code>get_context_data</code>.', '<code>get_queryset</code> with <code>self.request.GET.get(\'q\', \'\')</code> and <code>nazwa__icontains</code>; add <code>q</code> in <code>get_context_data</code>.'), { base: V11L, db: V11_DB }),
        DJ(3, T('Pod listą produktów dodaj nawigację stron: <code>paginate_by = 2</code> i link „Następna” (<code>?page=N</code>) tylko wtedy, gdy jest następna strona. Użyj <code>page_obj</code>.', 'Below the product list add page navigation: <code>paginate_by = 2</code> and a “Następna” link (<code>?page=N</code>) only when there is a next page. Use <code>page_obj</code>.'),
          { 'sklep/views.py': V11L_VIEWS, 'sklep/templates/sklep/produkt_list.html': V11L_LIST },
          { 'sklep/views.py': V11L_VIEWS.replace("class ListaProduktow(ListView):\n    model = Produkt\n", "class ListaProduktow(ListView):\n    model = Produkt\n    paginate_by = 2\n"), 'sklep/templates/sklep/produkt_list.html': V11L_LIST + '{% if page_obj.has_next %}<a href="?page={{ page_obj.next_page_number }}">Następna</a>{% endif %}\n' },
          c`r = client.get('/')
assertContains(r, '<a href="?page=2">Następna</a>', html=True)
assertNotContains(r, 'Kawa')
r = client.get('/?page=2')
assertContains(r, 'Kawa')
assertNotContains(r, 'Następna')`, T('<code>{% if page_obj.has_next %}&lt;a href="?page={{ page_obj.next_page_number }}"&gt;Następna&lt;/a&gt;{% endif %}</code>', '<code>{% if page_obj.has_next %}&lt;a href="?page={{ page_obj.next_page_number }}"&gt;Następna&lt;/a&gt;{% endif %}</code>'), { base: V11L, db: V11_DB }),
        QZ(3, T('W DetailView chcesz pokazać tylko dostępne produkty – niedostępny ma dać 404. Co nadpisać?', 'In DetailView you want to show only available products – an unavailable one must give 404. What do you override?'), [T('get_queryset – zwróć Produkt.objects.filter(dostepny=True)', 'get_queryset – return Produkt.objects.filter(dostepny=True)'), T('template_name', 'template_name'), T('context_object_name', 'context_object_name'), T('as_view', 'as_view')], T('DetailView szuka pk w <code>get_queryset()</code> – rekordu spoza zapytania „nie ma”.', 'DetailView looks up pk in <code>get_queryset()</code> – a record outside the query “does not exist”.')),
      ],
    },
    {
      id: 'edycja', title: T('CreateView, UpdateView i DeleteView', 'CreateView, UpdateView and DeleteView'),
      theory: T(`<p>Widoki edycji budują <b>ModelForm</b>, walidują go, zapisują i przekierowują:</p>
${PRE(`class NowyProdukt(CreateView):
    model = Produkt
    fields = ['nazwa', 'cena', 'dostepny']    # albo form_class = ProduktForm
    # szablon: sklep/produkt_form.html, w kontekście: form
    # po zapisie: redirect na obiekt.get_absolute_url() albo success_url

class EdycjaProduktu(UpdateView):
    model = Produkt
    fields = ['nazwa', 'cena', 'dostepny']    # ten sam szablon produkt_form.html

class UsunProdukt(DeleteView):
    model = Produkt
    success_url = reverse_lazy('lista')       # GET: potwierdzenie, POST: usuwa
    # szablon: sklep/produkt_confirm_delete.html`)}
<ul><li><code>reverse_lazy</code> zamiast <code>reverse</code>, bo atrybut klasy jest liczony przy imporcie views.py, zanim adresy są gotowe.</li>
<li>Logikę po poprawnej walidacji dopiszesz w <code>form_valid(self, form)</code>, np. komunikat albo ustawienie pola; pamiętaj o <code>return super().form_valid(form)</code>.</li></ul>`,
      `<p>Editing views build a <b>ModelForm</b>, validate it, save and redirect:</p>
${PRE(`class NowyProdukt(CreateView):
    model = Produkt
    fields = ['nazwa', 'cena', 'dostepny']    # or form_class = ProduktForm
    # template: sklep/produkt_form.html, context: form
    # after saving: redirect to object.get_absolute_url() or success_url

class EdycjaProduktu(UpdateView):
    model = Produkt
    fields = ['nazwa', 'cena', 'dostepny']    # the same produkt_form.html template

class UsunProdukt(DeleteView):
    model = Produkt
    success_url = reverse_lazy('lista')       # GET: confirmation, POST: deletes
    # template: sklep/produkt_confirm_delete.html`)}
<ul><li><code>reverse_lazy</code> instead of <code>reverse</code>, because a class attribute is evaluated when views.py is imported, before the addresses are ready.</li>
<li>Add logic after successful validation in <code>form_valid(self, form)</code>, e.g. a message or setting a field; remember <code>return super().form_valid(form)</code>.</li></ul>`),
      ex: [EX(V11E, T('Pełny CRUD z pięciu krótkich klas: /nowy/, /1/edytuj/, /1/usun/.', 'Full CRUD from five short classes: /nowy/, /1/edytuj/, /1/usun/.'), { req: ['/', '/nowy/', '/1/edytuj/', '/1/usun/'], db: V11_DB })],
      tasks: [
        RESP(1, V11E, PF11('/nowy/', { nazwa: 'Yerba', cena: '25.00', dostepny: 'on' }), ['302', '200 Nowy produkt', '403', '500'], T('Poprawny formularz – zapis i przekierowanie (na <code>get_absolute_url</code> nowego produktu).', 'A valid form – save and redirect (to the new product’s <code>get_absolute_url</code>).'), { db: V11_DB }),
        RESP(1, V11E, '/1/edytuj/', ['200 Edycja: Kawa Nazwa: Cena: Dostepny: Zapisz', '200 Nowy produkt Nazwa: Cena: Dostepny: Zapisz', '404', '302'], T('UpdateView udostępnia edytowany rekord jako <code>object</code> – szablon wybiera nagłówek „Edycja”.', 'UpdateView exposes the edited record as <code>object</code> – the template picks the “Edycja” heading.'), { db: V11_DB }),
        RESP(1, V11E, '/2/usun/', ['200 Usunąć Herbata? Tak, usuń', '302', '405', '200 Produkty Kakao – 15.00 zł Kawa – 18.00 zł'], T('GET na DeleteView tylko pokazuje stronę potwierdzenia.', 'A GET on DeleteView only shows the confirmation page.'), { db: V11_DB }),
        QZ(1, T('Jakiego szablonu używają domyślnie CreateView i UpdateView dla modelu Produkt?', 'Which template do CreateView and UpdateView use by default for the Produkt model?'), ['sklep/produkt_form.html', 'sklep/produkt_create.html i sklep/produkt_update.html', 'sklep/form.html', 'sklep/produkt_edit.html'], T('Oba – ten sam <code>_form.html</code>; DeleteView – <code>_confirm_delete.html</code>.', 'Both – the same <code>_form.html</code>; DeleteView – <code>_confirm_delete.html</code>.')),
        QZ(1, T('Dlaczego w <code>success_url</code> używamy <code>reverse_lazy</code>?', 'Why do we use <code>reverse_lazy</code> in <code>success_url</code>?'), [T('Atrybut klasy jest liczony przy imporcie, zanim adresy URL są wczytane', 'A class attribute is evaluated at import time, before URLs are loaded'), T('Bo reverse_lazy jest szybsze', 'Because reverse_lazy is faster'), T('Bo reverse nie działa z DeleteView', 'Because reverse does not work with DeleteView'), T('Bo adres ma być względny', 'Because the address must be relative')], T('<code>reverse_lazy</code> zbuduje adres dopiero, gdy będzie potrzebny.', '<code>reverse_lazy</code> builds the address only when needed.')),
        SHELL(2, V11E, c`from django.test import Client
from sklep.models import Produkt
r = Client().post('/2/usun/')
print(r.status_code, r['Location'], Produkt.objects.count())`, ['302 / 2', '200 / 3', '302 /2/ 2', '405 / 3'], T('POST na DeleteView usuwa rekord i przekierowuje na <code>success_url</code>.', 'A POST on DeleteView deletes the record and redirects to <code>success_url</code>.'), { db: V11_DB, show: ['sklep/views.py'] }),
        FILL(2, T('Uzupełnij widok usuwania.', 'Fill in the delete view.'), { 'sklep/views.py': V11E_VIEWS.replace("class UsunProdukt(DeleteView):\n    model = Produkt\n    success_url = reverse_lazy('lista')", "class UsunProdukt(___):\n    model = Produkt\n    ___ = reverse_lazy('lista')") }, ['DeleteView', 'success_url'], T('Klasa <code>DeleteView</code> i atrybut <code>success_url</code>.', 'The <code>DeleteView</code> class and the <code>success_url</code> attribute.'), { base: V11E, db: V11_DB, check: c`assertRedirects(client.post('/1/usun/'), '/')` }),
        BUG(2, { 'sklep/views.py': V11E_VIEWS.replace("class NowyProdukt(CreateView):\n    model = Produkt\n    fields = ['nazwa', 'cena', 'dostepny']\n", "class NowyProdukt(CreateView):\n    model = Produkt\n") }, 14, "    model = Produkt\n    fields = ['nazwa', 'cena', 'dostepny']", T('CreateView bez <code>fields</code> (ani <code>form_class</code>) nie wie, jaki formularz zbudować – ImproperlyConfigured.', 'CreateView without <code>fields</code> (or <code>form_class</code>) does not know which form to build – ImproperlyConfigured.'), { base: V11E, db: V11_DB, path: '/nowy/', cause: true }),
        BUG(2, { 'sklep/views.py': V11E_VIEWS.replace("    success_url = reverse_lazy('lista')", "    success_url = reverse('lista')").replace('from django.urls import reverse_lazy', 'from django.urls import reverse, reverse_lazy') }, 25, "    success_url = reverse_lazy('lista')", T('<code>reverse</code> w atrybucie klasy działa przy imporcie views.py, gdy urls.py jeszcze się wczytuje – błąd przy starcie. Użyj <code>reverse_lazy</code>.', '<code>reverse</code> in a class attribute runs when views.py is imported, while urls.py is still loading – an error at startup. Use <code>reverse_lazy</code>.'), { base: V11E, db: V11_DB, cause: true }),
        QZ(2, T('Nadpisujesz <code>form_valid</code> w CreateView. Co musi się w nim znaleźć, żeby obiekt został zapisany i nastąpiło przekierowanie?', 'You override <code>form_valid</code> in CreateView. What must it contain so the object is saved and the redirect happens?'), ['return super().form_valid(form)', 'form.is_valid()', 'return render(...)', 'self.object.delete()'], T('Metoda bazowa zapisuje formularz (<code>self.object = form.save()</code>) i zwraca przekierowanie.', 'The base method saves the form (<code>self.object = form.save()</code>) and returns the redirect.')),
        DJ(3, T('W <code>NowyProdukt</code> nadpisz <code>form_valid</code>: nazwa produktu ma być zapisana z wielkiej litery (<code>capitalize()</code>), a po zapisie ma pojawić się komunikat <code>messages.success</code> „Dodano: Nazwa”. Przekierowanie ma prowadzić na listę (<code>success_url</code>).', 'In <code>NowyProdukt</code> override <code>form_valid</code>: the product name must be saved capitalized (<code>capitalize()</code>), and after saving a <code>messages.success</code> message “Dodano: Name” must appear. The redirect must go to the list (<code>success_url</code>).'),
          { 'sklep/views.py': V11E_VIEWS },
          { 'sklep/views.py': V11E_VIEWS.replace('from django.urls import reverse_lazy', 'from django.contrib import messages\nfrom django.urls import reverse_lazy').replace("class NowyProdukt(CreateView):\n    model = Produkt\n    fields = ['nazwa', 'cena', 'dostepny']\n", "class NowyProdukt(CreateView):\n    model = Produkt\n    fields = ['nazwa', 'cena', 'dostepny']\n    success_url = reverse_lazy('lista')\n\n    def form_valid(self, form):\n        form.instance.nazwa = form.instance.nazwa.capitalize()\n        odp = super().form_valid(form)\n        messages.success(self.request, f'Dodano: {self.object.nazwa}')\n        return odp\n") },
          c`from sklep.models import Produkt
r = client.post('/nowy/', {'nazwa': 'yerba mate', 'cena': '25.00'})
assertRedirects(r, '/')
assert Produkt.objects.filter(nazwa='Yerba mate').exists(), 'nazwa z wielkiej litery'
from django.contrib.messages import get_messages
assert [str(m) for m in get_messages(r.wsgi_request)] == ['Dodano: Yerba mate']`, T('W <code>form_valid</code>: <code>form.instance.nazwa = form.instance.nazwa.capitalize()</code>, potem <code>odp = super().form_valid(form)</code>, <code>messages.success(self.request, ...)</code>, <code>return odp</code>.', 'In <code>form_valid</code>: <code>form.instance.nazwa = form.instance.nazwa.capitalize()</code>, then <code>odp = super().form_valid(form)</code>, <code>messages.success(self.request, ...)</code>, <code>return odp</code>.'), { base: V11E, db: V11_DB }),
        DJ(3, T('<code>UsunProdukt</code> nie może usuwać produktów dostępnych – tylko niedostępne. Dla dostępnego produktu (GET i POST) ma zwracać 404. Nadpisz <code>get_queryset</code>.', '<code>UsunProdukt</code> must not delete available products – only unavailable ones. For an available product (GET and POST) it must return 404. Override <code>get_queryset</code>.'),
          { 'sklep/views.py': V11E_VIEWS },
          { 'sklep/views.py': V11E_VIEWS.replace("class UsunProdukt(DeleteView):\n    model = Produkt\n    success_url = reverse_lazy('lista')\n", "class UsunProdukt(DeleteView):\n    model = Produkt\n    success_url = reverse_lazy('lista')\n\n    def get_queryset(self):\n        return Produkt.objects.filter(dostepny=False)\n") },
          c`from sklep.models import Produkt
assert client.get('/1/usun/').status_code == 404
assert client.post('/1/usun/').status_code == 404
assert Produkt.objects.filter(pk=1).exists()
assertRedirects(client.post('/3/usun/'), '/')
assert not Produkt.objects.filter(pk=3).exists()`, T('<code>def get_queryset(self): return Produkt.objects.filter(dostepny=False)</code>', '<code>def get_queryset(self): return Produkt.objects.filter(dostepny=False)</code>'), { base: V11E, db: V11_DB }),
        SHELL(3, V11E, c`from django.test import Client
c = Client()
r = c.post('/nowy/', {'nazwa': 'Yerba', 'cena': 'dużo'})
print(r.status_code, 'form' in r.context, r.context['form'].errors['cena'][0])`, ['200 True Enter a number.', '302 False Enter a number.', '400 True Enter a number.', '200 True This field is required.'], T('Przy błędzie CreateView renderuje formularz jeszcze raz (200) z komunikatem przy polu.', 'On error CreateView renders the form again (200) with a message at the field.'), { db: V11_DB, show: ['sklep/views.py'] }),
        QZ(3, T('Gdzie po zapisie przekieruje CreateView bez <code>success_url</code>?', 'Where does CreateView redirect after saving without <code>success_url</code>?'), [T('Na adres z metody get_absolute_url() zapisanego obiektu', 'To the address from the saved object’s get_absolute_url()'), T('Na stronę główną', 'To the home page'), T('Nigdzie – pokaże formularz', 'Nowhere – it shows the form'), T('Zgłosi błąd zawsze', 'It always raises an error')], T('Gdy modelu brak get_absolute_url, a success_url nie podano – ImproperlyConfigured.', 'When the model has no get_absolute_url and no success_url is set – ImproperlyConfigured.')),
      ],
    },
  ],
});
