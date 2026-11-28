// Dział 10: Formularze – HTML GET/POST i CSRF, forms.Form i walidacja, ModelForm, clean i komunikaty (messages)
const F10_VIEWS = c`from django.http import HttpResponse
from django.shortcuts import render


def szukaj(request):
    q = request.GET.get('q', '')
    return render(request, 'przychodnia/szukaj.html', {'q': q})


def kontakt(request):
    if request.method == 'POST':
        imie = request.POST.get('imie', '')
        return HttpResponse(f'Dziękujemy, {imie}!')
    return render(request, 'przychodnia/kontakt.html')
`;
const F10_SZUKAJ = c`<form method="get">
  <input name="q" value="{{ q }}">
  <button>Szukaj</button>
</form>
{% if q %}<p>Szukasz: {{ q }}</p>{% endif %}
`;
const F10_KONTAKT = c`<form method="post">
  {% csrf_token %}
  <input name="imie" required>
  <button>Wyślij</button>
</form>
`;
const F10 = APP('przychodnia', F10_VIEWS, URLS("path('szukaj/', views.szukaj)", "path('kontakt/', views.kontakt)"), {
  'przychodnia/templates/przychodnia/szukaj.html': F10_SZUKAJ,
  'przychodnia/templates/przychodnia/kontakt.html': F10_KONTAKT,
});
const PF = (path, data) => ({ method: 'POST', path, data: data || {}, form: true });

const F10F_FORMS = c`from django import forms


class RejestracjaForm(forms.Form):
    imie = forms.CharField(label='Imię', max_length=50)
    email = forms.EmailField()
    wiek = forms.IntegerField(min_value=0, max_value=120)
    zgoda = forms.BooleanField(label='Zgoda na RODO')
`;
const F10F_VIEWS = c`from django.http import HttpResponse
from django.shortcuts import render
from .forms import RejestracjaForm


def rejestracja(request):
    if request.method == 'POST':
        form = RejestracjaForm(request.POST)
        if form.is_valid():
            d = form.cleaned_data
            return HttpResponse(f"Zarejestrowano: {d['imie']}, {d['wiek']} lat")
    else:
        form = RejestracjaForm()
    return render(request, 'przychodnia/rejestracja.html', {'form': form})
`;
const F10F_TPL = c`<h1>Rejestracja</h1>
<form method="post">
  {% csrf_token %}
  {{ form.as_p }}
  <button>Zapisz</button>
</form>
`;
const F10F = APP('przychodnia', F10F_VIEWS, URLS("path('', views.rejestracja)"), {
  'przychodnia/forms.py': F10F_FORMS,
  'przychodnia/templates/przychodnia/rejestracja.html': F10F_TPL,
});
const OK10 = { imie: 'Anna', email: 'anna@kapi.pl', wiek: '34', zgoda: 'on' };

const F10M_MODEL = c`from django.db import models


class Wizyta(models.Model):
    LEKARZE = [('int', 'internista'), ('ped', 'pediatra'), ('kar', 'kardiolog')]
    pacjent = models.CharField(max_length=80)
    email = models.EmailField()
    lekarz = models.CharField(max_length=3, choices=LEKARZE)
    data = models.DateField()
    opis = models.TextField(blank=True)

    def __str__(self):
        return f'{self.pacjent} – {self.data}'
`;
const F10M_FORMS = c`from django import forms
from .models import Wizyta


class WizytaForm(forms.ModelForm):
    class Meta:
        model = Wizyta
        fields = ['pacjent', 'email', 'lekarz', 'data', 'opis']
`;
const F10M_VIEWS = c`from django.shortcuts import render, redirect, get_object_or_404
from .forms import WizytaForm
from .models import Wizyta


def lista(request):
    return render(request, 'przychodnia/lista.html', {'wizyty': Wizyta.objects.all()})


def nowa(request):
    form = WizytaForm(request.POST or None)
    if form.is_valid():
        form.save()
        return redirect('lista')
    return render(request, 'przychodnia/wizyta.html', {'form': form})


def edytuj(request, pk):
    wizyta = get_object_or_404(Wizyta, pk=pk)
    form = WizytaForm(request.POST or None, instance=wizyta)
    if form.is_valid():
        form.save()
        return redirect('lista')
    return render(request, 'przychodnia/wizyta.html', {'form': form})
`;
const F10M = APP('przychodnia', F10M_VIEWS, URLS("path('', views.lista, name='lista')", "path('nowa/', views.nowa, name='nowa')", "path('<int:pk>/', views.edytuj, name='edytuj')"), {
  'przychodnia/models.py': F10M_MODEL,
  'przychodnia/forms.py': F10M_FORMS,
  'przychodnia/templates/przychodnia/lista.html': c`<h1>Wizyty</h1>
<ul>{% for w in wizyty %}<li>{{ w }} ({{ w.get_lekarz_display }})</li>{% empty %}<li>Brak wizyt</li>{% endfor %}</ul>
`,
  'przychodnia/templates/przychodnia/wizyta.html': c`<form method="post">
  {% csrf_token %}
  {{ form.as_p }}
  <button>Zapisz</button>
</form>
`,
});
const F10M_DB = c`import datetime
from przychodnia.models import Wizyta
Wizyta.objects.create(pacjent='Anna Nowak', email='anna@kapi.pl', lekarz='kar', data=datetime.date(2026, 3, 20))
`;
const W10 = { pacjent: 'Jan Lis', email: 'jan@kapi.pl', lekarz: 'int', data: '2026-03-21', opis: '' };

const F10C_FORMS = F10M_FORMS.replace('from django import forms', 'import datetime\n\nfrom django import forms\nfrom django.utils import timezone') + c`
    def clean_data(self):
        data = self.cleaned_data['data']
        if data < timezone.localdate():
            raise forms.ValidationError('Nie można umówić wizyty w przeszłości.')
        return data

    def clean(self):
        cd = super().clean()
        if cd.get('lekarz') == 'ped' and 'dziecko' not in cd.get('opis', '').lower():
            self.add_error('opis', 'Do pediatry opisz, że wizyta dotyczy dziecka.')
        return cd
`;
const F10C_VIEWS = F10M_VIEWS.replace('from django.shortcuts import', 'from django.contrib import messages\nfrom django.shortcuts import').replace("    if form.is_valid():\n        form.save()\n        return redirect('lista')\n    return render(request, 'przychodnia/wizyta.html', {'form': form})\n\n\ndef edytuj", "    if form.is_valid():\n        w = form.save()\n        messages.success(request, f'Umówiono wizytę: {w}')\n        return redirect('lista')\n    return render(request, 'przychodnia/wizyta.html', {'form': form})\n\n\ndef edytuj");
const F10C = Object.assign({}, F10M, {
  'przychodnia/forms.py': F10C_FORMS,
  'przychodnia/views.py': F10C_VIEWS,
  'przychodnia/templates/przychodnia/lista.html': c`{% for m in messages %}<p class="msg {{ m.tags }}">{{ m }}</p>{% endfor %}
<h1>Wizyty</h1>
<ul>{% for w in wizyty %}<li>{{ w }} ({{ w.get_lekarz_display }})</li>{% empty %}<li>Brak wizyt</li>{% endfor %}</ul>
`,
});

CH({
  id: '10', icon: { informatyk: '📝', lekarz: '📋', sprzedawca: '🧾' },
  name: { neutral: T('Formularze', 'Forms'), informatyk: T('Formularze zgłoszeń', 'Request forms'), lekarz: T('Rejestracja pacjenta', 'Patient registration'), sprzedawca: T('Formularz zamówienia', 'Order form') },
  topic: T('Formularze HTML (GET, POST, csrf_token), forms.Form, pola i walidacja, is_valid, cleaned_data, errors, renderowanie formularza, ModelForm (fields, save, instance), clean_pole, clean, ValidationError, add_error, framework messages', 'HTML forms (GET, POST, csrf_token), forms.Form, fields and validation, is_valid, cleaned_data, errors, rendering a form, ModelForm (fields, save, instance), clean_field, clean, ValidationError, add_error, the messages framework'),
  outcomes: T('Tworzy formularze w Django, waliduje dane od użytkownika, zapisuje je w bazie i informuje użytkownika o wyniku.', 'Builds forms in Django, validates user data, saves it in the database and tells the user the result.'),
  lessons: [
    {
      id: 'html', title: T('Formularze HTML, GET, POST i CSRF', 'HTML forms, GET, POST and CSRF'),
      theory: T(`<p>Formularz HTML wysyła dane metodą <b>GET</b> (w adresie, np. wyszukiwanie) albo <b>POST</b> (w treści żądania – gdy coś zapisujesz). Nazwa pola to atrybut <code>name</code>.</p>
${PRE(`<form method="get">                      → /szukaj/?q=kaszel
  <input name="q" value="{{ q }}">
</form>
q = request.GET.get('q', '')

<form method="post">
  {% csrf_token %}                       ← obowiązkowo w każdym POST
  <input name="imie" required>
</form>
imie = request.POST.get('imie', '')`)}
<p><b>CSRF</b> (Cross-Site Request Forgery) to atak, w którym obca strona każe przeglądarce zalogowanego użytkownika wysłać POST do Twojej aplikacji. <code>{% csrf_token %}</code> dodaje ukryte pole z tajnym tokenem, a <code>CsrfViewMiddleware</code> odrzuca każdy POST bez poprawnego tokenu kodem <b>403</b>.</p>
<p><code>required</code> w HTML to tylko wygoda – walidację zawsze powtarza serwer.</p>`,
      `<p>An HTML form sends data with <b>GET</b> (in the address, e.g. a search) or <b>POST</b> (in the request body – when you save something). The field name is the <code>name</code> attribute.</p>
${PRE(`<form method="get">                      → /szukaj/?q=kaszel
  <input name="q" value="{{ q }}">
</form>
q = request.GET.get('q', '')

<form method="post">
  {% csrf_token %}                       ← required in every POST
  <input name="imie" required>
</form>
imie = request.POST.get('imie', '')`)}
<p><b>CSRF</b> (Cross-Site Request Forgery) is an attack where another site makes a logged-in user’s browser send a POST to your app. <code>{% csrf_token %}</code> adds a hidden field with a secret token, and <code>CsrfViewMiddleware</code> rejects every POST without a valid token with <b>403</b>.</p>
<p><code>required</code> in HTML is just a convenience – the server always repeats the validation.</p>`),
      ex: [EX(F10, T('Wyszukiwanie GET i formularz POST – zobacz ukryte pole csrfmiddlewaretoken w kodzie strony.', 'A GET search and a POST form – see the hidden csrfmiddlewaretoken field in the page source.'), { req: ['/szukaj/?q=kaszel', '/kontakt/'] })],
      tasks: [
        RESP(1, F10, '/szukaj/?q=kaszel', ['200 Szukaj Szukasz: kaszel', '200 Szukaj', '200 Szukasz: q', '405'], T('Parametr z adresu trafia do <code>request.GET</code>.', 'The address parameter goes to <code>request.GET</code>.')),
        RESP(1, F10, PF('/kontakt/', { imie: 'Ola' }), ['200 Dziękujemy, Ola!', '403', '200 Wyślij', '302'], T('Formularz z tokenem CSRF przechodzi, widok odczytuje <code>request.POST</code>.', 'A form with a CSRF token passes, the view reads <code>request.POST</code>.')),
        RESP(1, F10, { method: 'POST', path: '/kontakt/', data: { imie: 'Ola' } }, ['403', '200 Dziękujemy, Ola!', '302', '500'], T('POST bez tokenu (np. z obcej strony albo z Postmana) – CsrfViewMiddleware zwraca 403 Forbidden.', 'A POST without a token (e.g. from another site or Postman) – CsrfViewMiddleware returns 403 Forbidden.')),
        QZ(1, T('Którą metodą wysłać formularz wyszukiwarki?', 'Which method should a search form use?'), ['GET', 'POST', 'DELETE', 'PUT'], T('Wyszukiwanie niczego nie zmienia, a wynik można zapisać w zakładce – GET.', 'A search changes nothing and the result can be bookmarked – GET.')),
        FILL(2, T('Uzupełnij formularz kontaktowy tak, by przeszedł ochronę CSRF.', 'Fill in the contact form so it passes CSRF protection.'), { 'przychodnia/templates/przychodnia/kontakt.html': F10_KONTAKT.replace('<form method="post">', '<form method="___">').replace('{% csrf_token %}', '{% ___ %}') }, ['post', 'csrf_token'], T('<code>method="post"</code> i tag <code>{% csrf_token %}</code> wewnątrz formularza.', '<code>method="post"</code> and the <code>{% csrf_token %}</code> tag inside the form.'), { base: F10, check: c`r = client.get('/kontakt/')
assertContains(r, 'name="csrfmiddlewaretoken"')
assertContains(r, 'method="post"')` }),
        BUG(2, { 'przychodnia/templates/przychodnia/kontakt.html': F10_KONTAKT.replace('  {% csrf_token %}\n', '') }, 0, '<form method="post">{% csrf_token %}', T('Formularz POST nie ma <code>{% csrf_token %}</code> – każde wysłanie kończy się 403.', 'The POST form has no <code>{% csrf_token %}</code> – every submit ends in 403.'), { base: F10, noerr: true, check: c`assertContains(client.get('/kontakt/'), 'csrfmiddlewaretoken')` }),
        QZ(2, T('Przed jakim atakiem chroni token CSRF?', 'Which attack does the CSRF token protect against?'), [T('Obca strona wysyła w imieniu zalogowanego użytkownika żądanie POST do Twojej aplikacji', 'Another site sends a POST to your app on behalf of a logged-in user'), T('Wstrzyknięcie kodu SQL', 'SQL injection'), T('Odgadnięcie hasła', 'Guessing a password'), T('Podsłuchanie hasła w sieci', 'Sniffing a password on the network')], T('Obca strona nie zna tokenu z Twojego formularza, więc jej POST zostanie odrzucony.', 'The other site does not know the token from your form, so its POST is rejected.')),
        DJ(3, T('Widok <code>kontakt</code>: przy POST z pustym imieniem (albo samymi spacjami) pokaż ponownie formularz z komunikatem „Podaj imię” i statusem 200. Wpisane wcześniej dane trzymaj w polu (atrybut <code>value</code>).', 'The <code>kontakt</code> view: on a POST with an empty name (or spaces only) show the form again with the message “Podaj imię” and status 200. Keep the entered data in the field (the <code>value</code> attribute).'),
          { 'przychodnia/views.py': F10_VIEWS, 'przychodnia/templates/przychodnia/kontakt.html': F10_KONTAKT },
          { 'przychodnia/views.py': F10_VIEWS.replace("        imie = request.POST.get('imie', '')\n        return HttpResponse(f'Dziękujemy, {imie}!')\n    return render(request, 'przychodnia/kontakt.html')", "        imie = request.POST.get('imie', '').strip()\n        if imie:\n            return HttpResponse(f'Dziękujemy, {imie}!')\n        return render(request, 'przychodnia/kontakt.html', {'blad': 'Podaj imię', 'imie': request.POST.get('imie', '')})\n    return render(request, 'przychodnia/kontakt.html')"), 'przychodnia/templates/przychodnia/kontakt.html': c`{% if blad %}<p>{{ blad }}</p>{% endif %}
<form method="post">
  {% csrf_token %}
  <input name="imie" value="{{ imie }}" required>
  <button>Wyślij</button>
</form>
` },
          c`r = client.post('/kontakt/', {'imie': '  '})
assertContains(r, 'Podaj imię')
assertContains(r, 'value="  "')
assertContains(client.post('/kontakt/', {'imie': ' Ola '}), 'Dziękujemy, Ola!')
assertNotContains(client.get('/kontakt/'), 'Podaj imię')`, T('Przy błędzie <code>render</code> z <code>{\'blad\': ..., \'imie\': request.POST.get(\'imie\', \'\')}</code>, w szablonie <code>value="{{ imie }}"</code>.', 'On error <code>render</code> with <code>{\'blad\': ..., \'imie\': request.POST.get(\'imie\', \'\')}</code>, in the template <code>value="{{ imie }}"</code>.'), { base: F10 }),
        QZ(3, T('Dlaczego hasła ani danych osobowych nie wysyła się formularzem GET?', 'Why are passwords and personal data not sent with a GET form?'), [T('Trafiają do adresu – zostają w historii przeglądarki, logach serwera i nagłówku Referer', 'They end up in the address – kept in browser history, server logs and the Referer header'), T('Bo GET nie obsługuje polskich znaków', 'Because GET does not support Polish letters'), T('Bo GET jest wolniejszy', 'Because GET is slower'), T('Bo GET nie działa z HTTPS', 'Because GET does not work with HTTPS')], T('HTTPS szyfruje adres w drodze, ale nie chroni go w historii i logach.', 'HTTPS encrypts the address in transit, but does not protect it in history and logs.')),
      ],
    },
    {
      id: 'form', title: T('forms.Form i walidacja', 'forms.Form and validation'),
      theory: T(`<p>Klasa <code>forms.Form</code> opisuje pola formularza, generuje HTML i <b>sprawdza dane</b>. Trzymaj ją w <code>forms.py</code>:</p>
${PRE(`class RejestracjaForm(forms.Form):
    imie = forms.CharField(label='Imię', max_length=50)
    email = forms.EmailField()
    wiek = forms.IntegerField(min_value=0, max_value=120)
    zgoda = forms.BooleanField(label='Zgoda na RODO')     # musi być zaznaczona
    uwagi = forms.CharField(required=False, widget=forms.Textarea)

def rejestracja(request):
    if request.method == 'POST':
        form = RejestracjaForm(request.POST)    # formularz z danymi („związany”)
        if form.is_valid():                     # walidacja wszystkich pól
            d = form.cleaned_data               # dane już w typach Pythona
            ...  d['wiek'] to int
    else:
        form = RejestracjaForm()                # pusty formularz
    return render(request, 'rejestracja.html', {'form': form})`)}
<ul><li>W szablonie <code>{{ form.as_p }}</code> wypisze pola z etykietami i błędami; możesz też ręcznie: <code>{{ form.imie.label_tag }} {{ form.imie }} {{ form.imie.errors }}</code>.</li>
<li>Gdy dane są złe, ten sam formularz wraca do szablonu – z wpisanymi wartościami i komunikatami w <code>form.errors</code>.</li>
<li>Domyślnie każde pole jest wymagane (<code>required=True</code>).</li></ul>`,
      `<p>The <code>forms.Form</code> class describes form fields, generates HTML and <b>validates data</b>. Keep it in <code>forms.py</code>:</p>
${PRE(`class RejestracjaForm(forms.Form):
    imie = forms.CharField(label='Imię', max_length=50)
    email = forms.EmailField()
    wiek = forms.IntegerField(min_value=0, max_value=120)
    zgoda = forms.BooleanField(label='Zgoda na RODO')     # must be checked
    uwagi = forms.CharField(required=False, widget=forms.Textarea)

def rejestracja(request):
    if request.method == 'POST':
        form = RejestracjaForm(request.POST)    # a form with data (“bound”)
        if form.is_valid():                     # validates all fields
            d = form.cleaned_data               # data already in Python types
            ...  d['wiek'] is an int
    else:
        form = RejestracjaForm()                # an empty form
    return render(request, 'rejestracja.html', {'form': form})`)}
<ul><li>In a template <code>{{ form.as_p }}</code> prints the fields with labels and errors; you can also do it by hand: <code>{{ form.imie.label_tag }} {{ form.imie }} {{ form.imie.errors }}</code>.</li>
<li>When data is wrong, the same form goes back to the template – with the entered values and the messages in <code>form.errors</code>.</li>
<li>By default every field is required (<code>required=True</code>).</li></ul>`),
      ex: [EX(F10F, T('Wyślij formularz z błędami i zobacz komunikaty przy polach.', 'Send the form with mistakes and see the messages next to the fields.'), { req: ['/'] })],
      tasks: [
        RESP(1, F10F, PF('/', OK10), ['200 Zarejestrowano: Anna, 34 lat', '200 Rejestracja', '302', '403'], T('Poprawne dane – <code>is_valid()</code> zwraca True, a <code>cleaned_data[\'wiek\']</code> to liczba 34.', 'Valid data – <code>is_valid()</code> returns True, and <code>cleaned_data[\'wiek\']</code> is the number 34.')),
        QZ(1, T('Która metoda uruchamia walidację formularza?', 'Which method runs form validation?'), ['form.is_valid()', 'form.validate()', 'form.check()', 'form.save()'], T('is_valid() sprawdza wszystkie pola i wypełnia cleaned_data albo errors.', 'is_valid() checks all fields and fills cleaned_data or errors.')),
        QZ(1, T('Gdzie po walidacji są dane w typach Pythona (np. int dla IntegerField)?', 'Where is the data in Python types after validation (e.g. int for IntegerField)?'), ['form.cleaned_data', 'request.POST', 'form.data', 'form.fields'], T('<code>request.POST</code> i <code>form.data</code> to wciąż teksty.', '<code>request.POST</code> and <code>form.data</code> are still text.')),
        QZ(1, T('Jak wyświetlić cały formularz w szablonie, każde pole w osobnym akapicie?', 'How do you show the whole form in a template, each field in its own paragraph?'), ['{{ form.as_p }}', '{% form %}', '{{ form.html }}', '{{ form|render }}'], T('Są też <code>as_div</code>, <code>as_table</code> i <code>as_ul</code>.', 'There are also <code>as_div</code>, <code>as_table</code> and <code>as_ul</code>.')),
        RESP(2, F10F, PF('/', Object.assign({}, OK10, { wiek: '150' })), ['200 Rejestracja Imię: Email: Ensure this value is less than or equal to 120. Wiek: Zgoda na RODO: Zapisz', '200 Zarejestrowano: Anna, 150 lat', '500', '200 Rejestracja Zapisz'], T('<code>max_value=120</code> – formularz wraca z komunikatem przy polu Wiek. W <code>as_p</code> błąd stoi tuż <b>przed</b> etykietą pola (komunikaty są w języku z LANGUAGE_CODE).', '<code>max_value=120</code> – the form comes back with a message at the Wiek field. In <code>as_p</code> the error comes right <b>before</b> the field label (messages are in the LANGUAGE_CODE language).')),
        RESP(2, F10F, PF('/', Object.assign({}, OK10, { zgoda: undefined })), ['200 Rejestracja Imię: Email: Wiek: This field is required. Zgoda na RODO: Zapisz', '200 Zarejestrowano: Anna, 34 lat', '200 Rejestracja Zgoda na RODO: Zapisz', '403'], T('Niezaznaczony checkbox nie jest wysyłany, a <code>BooleanField</code> jest domyślnie wymagany.', 'An unchecked checkbox is not sent, and <code>BooleanField</code> is required by default.')),
        FILL(2, T('Uzupełnij widok rejestracji.', 'Fill in the registration view.'), { 'przychodnia/views.py': F10F_VIEWS.replace('        form = RejestracjaForm(request.POST)\n        if form.is_valid():\n            d = form.cleaned_data', '        form = RejestracjaForm(request.___)\n        if form.___():\n            d = form.___') }, ['POST', 'is_valid', 'cleaned_data'], T('Formularz dostaje <code>request.POST</code>, potem <code>is_valid()</code> i <code>cleaned_data</code>.', 'The form gets <code>request.POST</code>, then <code>is_valid()</code> and <code>cleaned_data</code>.'), { base: F10F, check: c`assertContains(client.post('/', {'imie': 'Ola', 'email': 'o@k.pl', 'wiek': '9', 'zgoda': 'on'}), 'Zarejestrowano: Ola, 9 lat')` }),
        BUG(2, { 'przychodnia/views.py': F10F_VIEWS.replace("            d = form.cleaned_data\n", "            d = request.POST\n").replace("{d['wiek']} lat", "{d['wiek'] + 1} lat") }, 9, '            d = form.cleaned_data', T('<code>request.POST[\'wiek\']</code> to tekst – dodawanie liczby kończy się TypeError. Po walidacji używaj <code>form.cleaned_data</code>.', '<code>request.POST[\'wiek\']</code> is text – adding a number ends in TypeError. After validation use <code>form.cleaned_data</code>.'), { base: F10F, cause: true, act: c`client.post('/', {'imie': 'Ola', 'email': 'o@k.pl', 'wiek': '9', 'zgoda': 'on'})` }),
        DJ(3, T('Dodaj do formularza pole <code>telefon</code> (tekst, 9–15 znaków, niewymagane) i pole <code>lekarz</code> z wyborem „internista” / „pediatra” (wartości <code>int</code>, <code>ped</code>). Widok po sukcesie ma dopisać do tekstu „, lekarz: ped”.', 'Add a <code>telefon</code> field (text, 9–15 characters, not required) and a <code>lekarz</code> field with the choice “internista” / “pediatra” (values <code>int</code>, <code>ped</code>) to the form. On success the view must append “, lekarz: ped” to the text.'),
          { 'przychodnia/forms.py': F10F_FORMS, 'przychodnia/views.py': F10F_VIEWS },
          { 'przychodnia/forms.py': F10F_FORMS + c`    telefon = forms.CharField(min_length=9, max_length=15, required=False)
    lekarz = forms.ChoiceField(choices=[('int', 'internista'), ('ped', 'pediatra')])
`, 'przychodnia/views.py': F10F_VIEWS.replace(`{d['wiek']} lat")`, `{d['wiek']} lat, lekarz: {d['lekarz']}")`) },
          c`ok = {'imie': 'Ola', 'email': 'o@k.pl', 'wiek': '9', 'zgoda': 'on', 'lekarz': 'ped'}
assertContains(client.post('/', ok), 'Zarejestrowano: Ola, 9 lat, lekarz: ped')
from przychodnia.forms import RejestracjaForm
assert not RejestracjaForm(dict(ok, lekarz='xyz')).is_valid(), 'lekarz spoza listy ma być błędem'
assert not RejestracjaForm(dict(ok, telefon='123')).is_valid(), 'telefon krótszy niż 9 znaków ma być błędem'
assert RejestracjaForm(dict(ok, telefon='')).is_valid(), 'telefon jest niewymagany'`, T('<code>forms.CharField(min_length=9, max_length=15, required=False)</code> i <code>forms.ChoiceField(choices=[...])</code>.', '<code>forms.CharField(min_length=9, max_length=15, required=False)</code> and <code>forms.ChoiceField(choices=[...])</code>.'), { base: F10F }),
        DJ(3, T('Wyświetl formularz ręcznie (bez <code>as_p</code>): dla każdego pola <code>&lt;div class="pole"&gt;</code> z etykietą, polem i błędami, a pole z błędem ma dostać klasę <code>blad</code> (<code>&lt;div class="pole blad"&gt;</code>). Użyj pętli <code>{% for f in form %}</code>.', 'Render the form by hand (without <code>as_p</code>): for each field a <code>&lt;div class="pole"&gt;</code> with the label, input and errors, and a field with an error gets the <code>blad</code> class (<code>&lt;div class="pole blad"&gt;</code>). Use a <code>{% for f in form %}</code> loop.'),
          { 'przychodnia/templates/przychodnia/rejestracja.html': F10F_TPL },
          { 'przychodnia/templates/przychodnia/rejestracja.html': F10F_TPL.replace('  {{ form.as_p }}\n', '  {% for f in form %}\n  <div class="pole{% if f.errors %} blad{% endif %}">{{ f.label_tag }} {{ f }} {{ f.errors }}</div>\n  {% endfor %}\n') },
          c`r = client.post('/', {'imie': 'Ola', 'email': 'zly', 'wiek': '9', 'zgoda': 'on'})
html = r.content.decode()
assert html.count('class="pole blad"') == 1, 'dokładnie jedno pole (email) ma mieć klasę blad'
assert html.count('class="pole"') == 3, 'pozostałe trzy pola: class="pole"'
assertContains(r, 'Enter a valid email address.')
assert 'as_p' not in read('przychodnia/templates/przychodnia/rejestracja.html')`, T('<code>{% for f in form %}&lt;div class="pole{% if f.errors %} blad{% endif %}"&gt;{{ f.label_tag }} {{ f }} {{ f.errors }}&lt;/div&gt;{% endfor %}</code>', '<code>{% for f in form %}&lt;div class="pole{% if f.errors %} blad{% endif %}"&gt;{{ f.label_tag }} {{ f }} {{ f.errors }}&lt;/div&gt;{% endfor %}</code>'), { base: F10F }),
        SHELL(3, F10F, c`from przychodnia.forms import RejestracjaForm
f = RejestracjaForm({'imie': 'Ola', 'email': 'zly', 'wiek': 'abc'})
print(f.is_valid())
print(sorted(f.errors))`, ["False\n['email', 'wiek', 'zgoda']", "False\n['email']", "True\n[]", "False\n['email', 'wiek']"], T('Błędny e-mail, wiek nie jest liczbą, a zgody brak – trzy pola w <code>errors</code>.', 'An invalid e-mail, the age is not a number, and no consent – three fields in <code>errors</code>.'), { show: ['przychodnia/forms.py'] }),
      ],
    },
    {
      id: 'modelform', title: T('ModelForm', 'ModelForm'),
      theory: T(`<p>Gdy formularz zapisuje model, nie przepisuj pól ręcznie – <code>ModelForm</code> zbuduje je z modelu (typy, max_length, choices, blank):</p>
${PRE(`class WizytaForm(forms.ModelForm):
    class Meta:
        model = Wizyta
        fields = ['pacjent', 'email', 'lekarz', 'data', 'opis']   # albo exclude = [...]
        labels = {'pacjent': 'Imię i nazwisko'}
        widgets = {'data': forms.DateInput(attrs={'type': 'date'})}

def nowa(request):
    form = WizytaForm(request.POST or None)    # przy GET: pusty formularz
    if form.is_valid():
        form.save()                            # INSERT – zwraca obiekt Wizyta
        return redirect('lista')
    return render(request, 'wizyta.html', {'form': form})

def edytuj(request, pk):
    wizyta = get_object_or_404(Wizyta, pk=pk)
    form = WizytaForm(request.POST or None, instance=wizyta)   # edycja istniejącego
    ...`)}
<ul><li><code>instance=</code> wypełnia formularz danymi obiektu, a <code>save()</code> robi wtedy UPDATE.</li>
<li><code>form.save(commit=False)</code> zwraca obiekt bez zapisu – możesz uzupełnić pola (np. autora) i wywołać <code>obj.save()</code>.</li>
<li>Nie używaj <code>fields = '__all__'</code>, gdy model ma pola, których użytkownik nie powinien zmieniać.</li></ul>`,
      `<p>When a form saves a model, do not retype the fields – <code>ModelForm</code> builds them from the model (types, max_length, choices, blank):</p>
${PRE(`class WizytaForm(forms.ModelForm):
    class Meta:
        model = Wizyta
        fields = ['pacjent', 'email', 'lekarz', 'data', 'opis']   # or exclude = [...]
        labels = {'pacjent': 'Imię i nazwisko'}
        widgets = {'data': forms.DateInput(attrs={'type': 'date'})}

def nowa(request):
    form = WizytaForm(request.POST or None)    # on GET: an empty form
    if form.is_valid():
        form.save()                            # INSERT – returns a Wizyta object
        return redirect('lista')
    return render(request, 'wizyta.html', {'form': form})

def edytuj(request, pk):
    wizyta = get_object_or_404(Wizyta, pk=pk)
    form = WizytaForm(request.POST or None, instance=wizyta)   # editing an existing one
    ...`)}
<ul><li><code>instance=</code> fills the form with the object’s data, and <code>save()</code> then does an UPDATE.</li>
<li><code>form.save(commit=False)</code> returns the object without saving – you can fill in fields (e.g. the author) and call <code>obj.save()</code>.</li>
<li>Do not use <code>fields = '__all__'</code> when the model has fields the user should not change.</li></ul>`),
      ex: [EX(F10M, T('Dodaj wizytę i edytuj istniejącą (/1/).', 'Add an appointment and edit the existing one (/1/).'), { req: ['/', '/nowa/', '/1/'], db: F10M_DB })],
      tasks: [
        RESP(1, F10M, PF('/nowa/', W10), ['302', '200 Wizyty Anna Nowak – 2026-03-20 (kardiolog)', '403', '500'], T('Poprawne dane – <code>form.save()</code> i przekierowanie na listę.', 'Valid data – <code>form.save()</code> and a redirect to the list.'), { db: F10M_DB }),
        QZ(1, T('Co trzeba podać w <code>class Meta</code> ModelFormu?', 'What must you set in a ModelForm’s <code>class Meta</code>?'), [T('model i fields (albo exclude)', 'model and fields (or exclude)'), T('tylko tabelę', 'only the table'), T('adres URL', 'the URL'), T('szablon', 'the template')], T('Django musi wiedzieć, z którego modelu i jakich pól zbudować formularz.', 'Django must know which model and which fields to build the form from.')),
        QZ(1, T('Co robi <code>form.save()</code> w ModelForm?', 'What does <code>form.save()</code> do in a ModelForm?'), [T('Zapisuje obiekt modelu w bazie i go zwraca', 'Saves the model object in the database and returns it'), T('Zapisuje formularz do pliku', 'Saves the form to a file'), T('Waliduje dane', 'Validates the data'), T('Wysyła e-mail', 'Sends an e-mail')], T('Wywołuj go dopiero po <code>is_valid()</code>.', 'Call it only after <code>is_valid()</code>.')),
        QZ(1, T('Po co jest <code>instance=wizyta</code> przy tworzeniu formularza?', 'What is <code>instance=wizyta</code> for when creating the form?'), [T('Do edycji: formularz pokazuje dane wizyty, a save() ją aktualizuje', 'For editing: the form shows the appointment data, and save() updates it'), T('Do usunięcia wizyty', 'To delete the appointment'), T('Do skopiowania wizyty', 'To copy the appointment'), T('Do zmiany modelu', 'To change the model')], T('Bez instance save() utworzyłby nowy rekord.', 'Without instance save() would create a new record.')),
        RESP(2, F10M, PF('/nowa/', Object.assign({}, W10, { lekarz: 'den' })), ['200 Pacjent: Email: Select a valid choice. den is not one of the available choices. Lekarz: --------- internista pediatra kardiolog Data: Opis: Zapisz', '302', '500', '200 Zapisz'], T('ModelForm bierze choices z modelu – „den” nie jest na liście.', 'The ModelForm takes choices from the model – “den” is not on the list.'), { db: F10M_DB }),
        FILL(2, T('Uzupełnij ModelForm dla modelu Wizyta (bez pola opis).', 'Complete the ModelForm for the Wizyta model (without the opis field).'), { 'przychodnia/forms.py': c`from django import forms
from .models import Wizyta


class WizytaForm(forms.___):
    class Meta:
        ___ = Wizyta
        fields = ['pacjent', 'email', 'lekarz', 'data']
` }, ['ModelForm', 'model'], T('Dziedziczenie po <code>forms.ModelForm</code> i <code>model = Wizyta</code> w Meta.', 'Inherit from <code>forms.ModelForm</code> and <code>model = Wizyta</code> in Meta.'), { base: F10M, db: F10M_DB, check: c`from przychodnia.models import Wizyta
assertRedirects(client.post('/nowa/', {'pacjent': 'Jan', 'email': 'j@k.pl', 'lekarz': 'int', 'data': '2026-04-01'}), '/')
assert Wizyta.objects.count() == 2` }),
        BUG(2, { 'przychodnia/views.py': F10M_VIEWS.replace('    form = WizytaForm(request.POST or None, instance=wizyta)', '    form = WizytaForm(request.POST or None)') }, 19, '    form = WizytaForm(request.POST or None, instance=wizyta)', T('Bez <code>instance=wizyta</code> edycja tworzy nową wizytę zamiast zmienić istniejącą.', 'Without <code>instance=wizyta</code> editing creates a new appointment instead of changing the existing one.'), { base: F10M, db: F10M_DB, noerr: true, check: c`from przychodnia.models import Wizyta
client.post('/1/', {'pacjent': 'Anna Nowak', 'email': 'anna@kapi.pl', 'lekarz': 'int', 'data': '2026-03-22'})
assert Wizyta.objects.count() == 1, f'jest {Wizyta.objects.count()} wizyt – edycja nie może dodawać nowej'
assert Wizyta.objects.get(pk=1).lekarz == 'int'` }),
        RESP(2, F10M, '/1/', ['200 Pacjent: Email: Lekarz: --------- internista pediatra kardiolog Data: Opis: Zapisz', '404', '302', '200 Anna Nowak'], T('GET: formularz z danymi wizyty (wartości są w atrybutach value, więc nie widać ich w tekście strony).', 'GET: the form with the appointment data (the values are in value attributes, so they are not in the page text).'), { db: F10M_DB }),
        DJ(3, T('Zmień <code>WizytaForm</code>: pole <code>data</code> ma używać widżetu <code>DateInput</code> z <code>type="date"</code>, etykieta pola <code>pacjent</code> to „Imię i nazwisko”, a pole <code>opis</code> ma być polem <code>Textarea</code> z 3 wierszami (<code>rows=3</code>).', 'Change <code>WizytaForm</code>: the <code>data</code> field must use a <code>DateInput</code> widget with <code>type="date"</code>, the <code>pacjent</code> label is “Imię i nazwisko”, and <code>opis</code> must be a <code>Textarea</code> with 3 rows (<code>rows=3</code>).'),
          { 'przychodnia/forms.py': F10M_FORMS },
          { 'przychodnia/forms.py': F10M_FORMS + c`        labels = {'pacjent': 'Imię i nazwisko'}
        widgets = {
            'data': forms.DateInput(attrs={'type': 'date'}),
            'opis': forms.Textarea(attrs={'rows': 3}),
        }
` },
          c`r = client.get('/nowa/')
assertContains(r, 'type="date"')
assertContains(r, 'Imię i nazwisko')
assertContains(r, 'rows="3"')
assertContains(r, '<textarea')`, T('W Meta: <code>labels = {...}</code> i <code>widgets = {\'data\': forms.DateInput(attrs={\'type\': \'date\'}), \'opis\': forms.Textarea(attrs={\'rows\': 3})}</code>.', 'In Meta: <code>labels = {...}</code> and <code>widgets = {\'data\': forms.DateInput(attrs={\'type\': \'date\'}), \'opis\': forms.Textarea(attrs={\'rows\': 3})}</code>.'), { base: F10M, db: F10M_DB }),
        DJ(3, T('Dodaj do modelu <code>Wizyta</code> pole <code>potwierdzona</code> (Boolean, domyślnie False). Pacjent <b>nie może</b> go ustawić formularzem – formularz go nie zawiera, a przy tworzeniu z <code>/nowa/</code> wizyta zawsze ma <code>potwierdzona=False</code>, nawet gdy ktoś dopisze to pole do POST. Użyj <code>save(commit=False)</code>, aby dopisać na serwerze <code>opis</code> „(online)”, gdy opis jest pusty.', 'Add a <code>potwierdzona</code> field (Boolean, default False) to the <code>Wizyta</code> model. The patient <b>must not</b> set it with the form – the form does not contain it, and when created from <code>/nowa/</code> the appointment always has <code>potwierdzona=False</code>, even if someone adds the field to the POST. Use <code>save(commit=False)</code> to set <code>opis</code> to “(online)” on the server when the description is empty.'),
          { 'przychodnia/models.py': F10M_MODEL, 'przychodnia/views.py': F10M_VIEWS },
          { 'przychodnia/models.py': F10M_MODEL.replace("    opis = models.TextField(blank=True)\n", "    opis = models.TextField(blank=True)\n    potwierdzona = models.BooleanField(default=False)\n"), 'przychodnia/views.py': F10M_VIEWS.replace("    form = WizytaForm(request.POST or None)\n    if form.is_valid():\n        form.save()", "    form = WizytaForm(request.POST or None)\n    if form.is_valid():\n        w = form.save(commit=False)\n        if not w.opis:\n            w.opis = '(online)'\n        w.save()") },
          c`from przychodnia.models import Wizyta
f = Wizyta._meta.get_field('potwierdzona')
assert f.default is False
client.post('/nowa/', {'pacjent': 'Jan', 'email': 'j@k.pl', 'lekarz': 'int', 'data': '2026-04-01', 'opis': '', 'potwierdzona': 'on'})
w = Wizyta.objects.last()
assert w.pacjent == 'Jan', 'wizyta nie została zapisana'
assert w.potwierdzona is False, 'pacjent nie może sam potwierdzić wizyty'
assert w.opis == '(online)', f'opis = {w.opis!r}'
assert 'commit=False' in read('przychodnia/views.py')`, T('Nowe pole w modelu (nie dodawaj go do <code>fields</code>). W widoku: <code>w = form.save(commit=False)</code>, ustaw <code>w.opis</code>, potem <code>w.save()</code>.', 'A new model field (do not add it to <code>fields</code>). In the view: <code>w = form.save(commit=False)</code>, set <code>w.opis</code>, then <code>w.save()</code>.'), { base: F10M, db: F10M_DB }),
        QZ(3, T('Dlaczego <code>fields = \'__all__\'</code> bywa niebezpieczne?', 'Why can <code>fields = \'__all__\'</code> be dangerous?'), [T('Formularz przyjmie też pola, które powinien ustawiać tylko serwer (np. potwierdzona, cena) – wystarczy dopisać je do POST', 'The form also accepts fields only the server should set (e.g. potwierdzona, price) – it is enough to add them to the POST'), T('Bo spowalnia stronę', 'Because it slows the page'), T('Bo nie działa z ForeignKey', 'Because it does not work with ForeignKey'), T('Bo usuwa dane', 'Because it deletes data')], T('To tzw. mass assignment. Wypisuj pola jawnie.', 'This is so-called mass assignment. List the fields explicitly.')),
      ],
    },
    {
      id: 'clean', title: T('Własna walidacja i komunikaty', 'Custom validation and messages'),
      theory: T(`<p>Gdy wbudowane reguły nie wystarczą, dopisz metody walidujące w formularzu:</p>
${PRE(`class WizytaForm(forms.ModelForm):
    ...
    def clean_data(self):                         # clean_<nazwa pola>
        data = self.cleaned_data['data']
        if data < timezone.localdate():
            raise forms.ValidationError('Nie można umówić wizyty w przeszłości.')
        return data                               # ZAWSZE zwróć wartość

    def clean(self):                              # reguły dla kilku pól naraz
        cd = super().clean()
        if cd.get('lekarz') == 'ped' and 'dziecko' not in cd.get('opis', '').lower():
            self.add_error('opis', 'Do pediatry opisz, że wizyta dotyczy dziecka.')
        return cd`)}
<p>Po udanym zapisie poinformuj użytkownika przez <b>messages</b> – komunikat przetrwa przekierowanie i pokaże się raz:</p>
${PRE(`from django.contrib import messages
messages.success(request, f'Umówiono wizytę: {w}')     # też info, warning, error
return redirect('lista')

<!-- szablon -->
{% for m in messages %}<p class="msg {{ m.tags }}">{{ m }}</p>{% endfor %}`)}`,
      `<p>When built-in rules are not enough, add validation methods to the form:</p>
${PRE(`class WizytaForm(forms.ModelForm):
    ...
    def clean_data(self):                         # clean_<field name>
        data = self.cleaned_data['data']
        if data < timezone.localdate():
            raise forms.ValidationError('Nie można umówić wizyty w przeszłości.')
        return data                               # ALWAYS return the value

    def clean(self):                              # rules for several fields at once
        cd = super().clean()
        if cd.get('lekarz') == 'ped' and 'dziecko' not in cd.get('opis', '').lower():
            self.add_error('opis', 'Do pediatry opisz, że wizyta dotyczy dziecka.')
        return cd`)}
<p>After a successful save tell the user with <b>messages</b> – the message survives the redirect and shows once:</p>
${PRE(`from django.contrib import messages
messages.success(request, f'Umówiono wizytę: {w}')     # also info, warning, error
return redirect('lista')

<!-- template -->
{% for m in messages %}<p class="msg {{ m.tags }}">{{ m }}</p>{% endfor %}`)}`),
      ex: [EX(F10C, T('Spróbuj umówić wizytę na wczoraj albo do pediatry bez słowa „dziecko”.', 'Try booking an appointment for yesterday or with the pediatrician without the word “dziecko”.'), { req: ['/nowa/'], db: F10M_DB })],
      tasks: [
        SHELL(1, F10C, c`from przychodnia.forms import WizytaForm
f = WizytaForm({'pacjent': 'Jan', 'email': 'j@k.pl', 'lekarz': 'int', 'data': '2026-03-01'})
print(f.is_valid(), f.errors['data'][0])`, ['False Nie można umówić wizyty w przeszłości.', 'True Nie można umówić wizyty w przeszłości.', 'False This field is required.', 'False Enter a valid date.'], T('Dziś w aplikacji to 14.03.2026, więc 1 marca jest w przeszłości – działa <code>clean_data</code>.', 'Today in the app is 14.03.2026, so 1 March is in the past – <code>clean_data</code> fires.'), { db: F10M_DB, show: ['przychodnia/forms.py'] }),
        QZ(1, T('Jak nazwać metodę formularza sprawdzającą tylko pole <code>email</code>?', 'What do you name a form method that checks only the <code>email</code> field?'), ['clean_email', 'validate_email', 'check_email', 'email_clean'], T('Wzorzec: <code>clean_&lt;nazwa pola&gt;</code>.', 'Pattern: <code>clean_&lt;field name&gt;</code>.')),
        RESP(1, F10C, '/', ['200 Wizyty Anna Nowak – 2026-03-20 (kardiolog)', '200 Wizyty Brak wizyt', '302', '500'], T('Bez komunikatów pętla po <code>messages</code> nic nie wypisuje.', 'With no messages the loop over <code>messages</code> prints nothing.'), { db: F10M_DB }),
        SHELL(2, F10C, c`from przychodnia.forms import WizytaForm
f = WizytaForm({'pacjent': 'Ola', 'email': 'o@k.pl', 'lekarz': 'ped', 'data': '2026-03-30', 'opis': 'kaszel'})
print(f.is_valid(), list(f.errors))`, ["False ['opis']", "True []", "False ['lekarz']", "False ['__all__']"], T('<code>clean</code> dopina błąd do pola <code>opis</code> przez <code>add_error</code>.', '<code>clean</code> attaches the error to the <code>opis</code> field via <code>add_error</code>.'), { db: F10M_DB, show: ['przychodnia/forms.py'] }),
        BUG(2, { 'przychodnia/forms.py': F10C_FORMS.replace("            raise forms.ValidationError('Nie można umówić wizyty w przeszłości.')\n        return data", "            raise forms.ValidationError('Nie można umówić wizyty w przeszłości.')") }, 15, "            raise forms.ValidationError('Nie można umówić wizyty w przeszłości.')\n        return data", T('<code>clean_data</code> nie zwraca wartości – w cleaned_data zostaje None, więc nawet poprawna data kończy się błędem „This field cannot be null.” i wizyty nie da się umówić.', '<code>clean_data</code> does not return the value – cleaned_data keeps None, so even a valid date ends with “This field cannot be null.” and no appointment can be booked.'), { base: F10C, db: F10M_DB, noerr: true, check: c`assertRedirects(client.post('/nowa/', {'pacjent': 'Jan', 'email': 'j@k.pl', 'lekarz': 'int', 'data': '2026-04-01'}), '/')` }),
        FILL(2, T('Uzupełnij widok: po zapisie pokaż komunikat sukcesu.', 'Fill in the view: after saving show a success message.'), { 'przychodnia/views.py': F10C_VIEWS.replace("        messages.success(request, f'Umówiono wizytę: {w}')", "        messages.___(___, f'Umówiono wizytę: {w}')") }, ['success', 'request'], T('<code>messages.success(request, tekst)</code>.', '<code>messages.success(request, text)</code>.'), { base: F10C, db: F10M_DB, check: c`r = client.post('/nowa/', {'pacjent': 'Jan Lis', 'email': 'j@k.pl', 'lekarz': 'int', 'data': '2026-04-01'}, follow=True)
assertContains(r, '<p class="msg success">Umówiono wizytę: Jan Lis – 2026-04-01</p>', html=True)` }),
        SHELL(2, F10C, c`from django.test import Client
c = Client()
c.post('/nowa/', {'pacjent': 'Jan Lis', 'email': 'j@k.pl', 'lekarz': 'int', 'data': '2026-04-01'})
print('Umówiono' in c.get('/').content.decode())
print('Umówiono' in c.get('/').content.decode())`, ['True\nFalse', 'True\nTrue', 'False\nFalse', 'False\nTrue'], T('Komunikat jest pokazywany raz – po odczytaniu w szablonie znika z sesji.', 'A message is shown once – after being read in a template it disappears from the session.'), { db: F10M_DB, show: ['przychodnia/views.py'] }),
        DJ(3, T('Dodaj do <code>WizytaForm</code> regułę: w niedzielę przychodnia jest zamknięta – dla takiej daty błąd przy polu <code>data</code>: „W niedzielę nie przyjmujemy.” Ponadto pacjent nie może mieć dwóch wizyt w tym samym dniu (porównaj pole <code>email</code>) – wtedy błąd ogólny formularza (nie przy polu) „Masz już wizytę tego dnia.”', 'Add a rule to <code>WizytaForm</code>: the clinic is closed on Sundays – for such a date an error at the <code>data</code> field: “W niedzielę nie przyjmujemy.” Also a patient cannot have two appointments on the same day (compare the <code>email</code> field) – then a general form error (not at a field) “Masz już wizytę tego dnia.”'),
          { 'przychodnia/forms.py': F10C_FORMS },
          { 'przychodnia/forms.py': F10C_FORMS.replace("            raise forms.ValidationError('Nie można umówić wizyty w przeszłości.')\n", "            raise forms.ValidationError('Nie można umówić wizyty w przeszłości.')\n        if data.weekday() == 6:\n            raise forms.ValidationError('W niedzielę nie przyjmujemy.')\n").replace("        return cd\n", "        if cd.get('email') and cd.get('data') and Wizyta.objects.filter(email=cd['email'], data=cd['data']).exclude(pk=self.instance.pk).exists():\n            raise forms.ValidationError('Masz już wizytę tego dnia.')\n        return cd\n") },
          c`from przychodnia.forms import WizytaForm
ok = {'pacjent': 'Jan', 'email': 'j@k.pl', 'lekarz': 'int', 'data': '2026-03-23'}
assert WizytaForm(ok).is_valid(), WizytaForm(ok).errors
f = WizytaForm(dict(ok, data='2026-03-22'))
assert not f.is_valid() and 'W niedzielę nie przyjmujemy.' in f.errors.get('data', []), f'22.03.2026 to niedziela: {f.errors}'
f = WizytaForm(dict(ok, email='anna@kapi.pl', data='2026-03-20'))
assert not f.is_valid(), 'anna@kapi.pl ma już wizytę 20.03'
assert 'Masz już wizytę tego dnia.' in f.non_field_errors(), f'błąd ma być ogólny: {f.errors}'
from przychodnia.models import Wizyta
f = WizytaForm(dict(ok, pacjent='Anna Nowak', email='anna@kapi.pl', lekarz='int', data='2026-03-20'), instance=Wizyta.objects.get(pk=1))
assert f.is_valid(), 'edycja tej samej wizyty nie może zgłaszać konfliktu z samą sobą'`, T('W <code>clean_data</code>: <code>data.weekday() == 6</code>. W <code>clean</code>: <code>Wizyta.objects.filter(email=..., data=...).exclude(pk=self.instance.pk).exists()</code> i <code>raise forms.ValidationError(...)</code>.', 'In <code>clean_data</code>: <code>data.weekday() == 6</code>. In <code>clean</code>: <code>Wizyta.objects.filter(email=..., data=...).exclude(pk=self.instance.pk).exists()</code> and <code>raise forms.ValidationError(...)</code>.'), { base: F10C, db: F10M_DB }),
        QZ(3, T('Czym różni się <code>raise ValidationError</code> w <code>clean()</code> od <code>self.add_error(\'opis\', ...)</code>?', 'What is the difference between <code>raise ValidationError</code> in <code>clean()</code> and <code>self.add_error(\'opis\', ...)</code>?'), [T('raise daje błąd ogólny (non_field_errors), add_error przypina go do pola', 'raise gives a general error (non_field_errors), add_error pins it to a field'), T('add_error zapisuje do bazy', 'add_error saves to the database'), T('raise nie zatrzymuje walidacji', 'raise does not stop validation'), T('Nie ma różnicy', 'There is no difference')], T('Ogólne błędy wyświetlisz przez <code>{{ form.non_field_errors }}</code>.', 'Show general errors with <code>{{ form.non_field_errors }}</code>.')),
      ],
    },
  ],
});
