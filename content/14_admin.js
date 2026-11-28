// Dział 14: Admin i bezpieczeństwo – panel administratora, XSS/SQLi/CSRF/hasła, wdrożenie
const A14_MODEL = c`from django.db import models


class Lek(models.Model):
    nazwa = models.CharField(max_length=100)
    producent = models.CharField(max_length=100)
    cena = models.DecimalField(max_digits=8, decimal_places=2)
    na_recepte = models.BooleanField(default=False)
    stan = models.IntegerField(default=0)

    class Meta:
        verbose_name = 'lek'
        verbose_name_plural = 'leki'

    def __str__(self):
        return self.nazwa
`;
const A14_ADMIN = c`from django.contrib import admin
from .models import Lek


@admin.register(Lek)
class LekAdmin(admin.ModelAdmin):
    list_display = ['nazwa', 'producent', 'cena', 'na_recepte', 'stan']
    list_filter = ['na_recepte']
    search_fields = ['nazwa', 'producent']
    ordering = ['nazwa']
`;
const A14_DB = c`from django.contrib.auth.models import User
from apteka.models import Lek
User.objects.create_superuser('admin', 'admin@kapi.pl', 'kapibara123')
User.objects.create_user('ola', 'ola@kapi.pl', 'kapibara123')
Lek.objects.create(nazwa='Apap', producent='US Pharmacia', cena='9.99', stan=40)
Lek.objects.create(nazwa='Ibuprom', producent='US Pharmacia', cena='12.49', stan=25)
Lek.objects.create(nazwa='Amotaks', producent='Polfa', cena='18.30', na_recepte=True, stan=0)
`;
const A14 = APP('apteka', VIEWS(''), URLS(), { 'apteka/models.py': A14_MODEL, 'apteka/admin.py': A14_ADMIN });
const AC = c`from django.test import Client
c = Client()
c.login(username='admin', password='kapibara123')
`;

const B14_VIEWS = c`from django.db import connection
from django.http import HttpResponse
from django.shortcuts import render
from .models import Lek


def szukaj(request):
    q = request.GET.get('q', '')
    leki = Lek.objects.filter(nazwa__icontains=q)
    return render(request, 'apteka/szukaj.html', {'q': q, 'leki': leki})


def szukaj_sql(request):
    q = request.GET.get('q', '')
    with connection.cursor() as cur:
        cur.execute('SELECT nazwa FROM apteka_lek WHERE nazwa = %s', [q])
        wiersze = cur.fetchall()
    return HttpResponse(', '.join(w[0] for w in wiersze) or 'Brak')
`;
const B14_TPL = c`<form><input name="q" value="{{ q }}"><button>Szukaj</button></form>
<p>Wyniki dla: {{ q }}</p>
<ul>{% for l in leki %}<li>{{ l.nazwa }}</li>{% endfor %}</ul>
`;
const B14 = APP('apteka', B14_VIEWS, URLS("path('szukaj/', views.szukaj)", "path('sql/', views.szukaj_sql)"), {
  'apteka/models.py': A14_MODEL,
  'apteka/templates/apteka/szukaj.html': B14_TPL,
});

const D14_PROD = c`import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = os.environ['DJANGO_SECRET_KEY']
DEBUG = False
ALLOWED_HOSTS = ['apteka-kapi.pl', 'www.apteka-kapi.pl']

SECURE_SSL_REDIRECT = True
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_HSTS_SECONDS = 31536000

STATIC_URL = 'static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
`;
const D14 = APP('apteka', VIEWS(c`def start(request):
    return HttpResponse('Apteka Kapi')
`), URLS("path('', views.start)"), { 'apteka/models.py': A14_MODEL });

CH({
  id: '14', icon: { informatyk: '🛡️', lekarz: '🔐', sprzedawca: '🔒' },
  name: { neutral: T('Admin i bezpieczeństwo', 'Admin and security'), informatyk: T('Administracja i ochrona', 'Administration and protection'), lekarz: T('Ochrona danych pacjentów', 'Patient data protection'), sprzedawca: T('Zaplecze i zabezpieczenia', 'Back office and security') },
  topic: T('Panel administratora (admin.site.register, ModelAdmin: list_display, list_filter, search_fields, ordering, readonly_fields, akcje), XSS i autoescape, SQL injection i zapytania z parametrami, CSRF, hasła i walidatory, wdrożenie (DEBUG, ALLOWED_HOSTS, SECRET_KEY ze zmiennej środowiskowej, HTTPS, check --deploy, collectstatic, WSGI)', 'The admin panel (admin.site.register, ModelAdmin: list_display, list_filter, search_fields, ordering, readonly_fields, actions), XSS and autoescape, SQL injection and parameterized queries, CSRF, passwords and validators, deployment (DEBUG, ALLOWED_HOSTS, SECRET_KEY from an environment variable, HTTPS, check --deploy, collectstatic, WSGI)'),
  outcomes: T('Konfiguruje panel administratora, chroni aplikację przed typowymi atakami (XSS, SQL injection, CSRF) i przygotowuje ją do wdrożenia na serwer.', 'Configures the admin panel, protects the app against common attacks (XSS, SQL injection, CSRF) and prepares it for deployment on a server.'),
  lessons: [
    {
      id: 'admin', title: T('Panel administratora', 'The admin panel'),
      theory: T(`<p>Django ma gotowy <b>panel administratora</b> pod <code>/admin/</code>. Wystarczy konto z <code>is_staff</code> (np. z <code>createsuperuser</code>) i rejestracja modeli w <code>admin.py</code>:</p>
${PRE(`from django.contrib import admin
from .models import Lek

@admin.register(Lek)                        # albo: admin.site.register(Lek, LekAdmin)
class LekAdmin(admin.ModelAdmin):
    list_display = ['nazwa', 'producent', 'cena', 'na_recepte', 'stan']   # kolumny listy
    list_filter = ['na_recepte']            # filtr z boku
    search_fields = ['nazwa', 'producent']  # wyszukiwarka (?q=)
    ordering = ['nazwa']
    readonly_fields = ['stan']              # tylko do odczytu w formularzu
    actions = ['wyzeruj_stan']

    @admin.action(description='Wyzeruj stan')
    def wyzeruj_stan(self, request, queryset):
        queryset.update(stan=0)`)}
<ul><li>Nazwy w panelu biorą się z <code>verbose_name</code>, <code>verbose_name_plural</code> i <code>__str__</code>.</li>
<li>Zwykły użytkownik bez <code>is_staff</code> zostanie odesłany na logowanie panelu. Pracownik widzi tylko modele, do których ma uprawnienia.</li>
<li>Panel jest dla <b>personelu</b>, nie dla klientów – nie zastępuje stron aplikacji.</li></ul>`,
      `<p>Django has a ready <b>admin panel</b> at <code>/admin/</code>. You need an account with <code>is_staff</code> (e.g. from <code>createsuperuser</code>) and models registered in <code>admin.py</code>:</p>
${PRE(`from django.contrib import admin
from .models import Lek

@admin.register(Lek)                        # or: admin.site.register(Lek, LekAdmin)
class LekAdmin(admin.ModelAdmin):
    list_display = ['nazwa', 'producent', 'cena', 'na_recepte', 'stan']   # list columns
    list_filter = ['na_recepte']            # a side filter
    search_fields = ['nazwa', 'producent']  # a search box (?q=)
    ordering = ['nazwa']
    readonly_fields = ['stan']              # read-only in the form
    actions = ['wyzeruj_stan']

    @admin.action(description='Wyzeruj stan')
    def wyzeruj_stan(self, request, queryset):
        queryset.update(stan=0)`)}
<ul><li>Names in the panel come from <code>verbose_name</code>, <code>verbose_name_plural</code> and <code>__str__</code>.</li>
<li>A regular user without <code>is_staff</code> is sent to the admin login. A staff member sees only the models they have permissions for.</li>
<li>The panel is for <b>staff</b>, not customers – it does not replace the app’s pages.</li></ul>`),
      ex: [EX(A14, T('Zaloguj się do /admin/ jako admin / kapibara123 i otwórz listę leków.', 'Log in to /admin/ as admin / kapibara123 and open the list of medicines.'), { req: ['/admin/', '/admin/apteka/lek/'], db: A14_DB })],
      tasks: [
        SHELL(1, A14, c`from django.test import Client
print(Client().get('/admin/').status_code, Client().get('/admin/')['Location'])`, ['302 /admin/login/?next=/admin/', '200 /admin/', '403 /admin/login/', '404 /'], T('Gość jest odsyłany na stronę logowania panelu.', 'A guest is sent to the admin login page.'), { db: A14_DB }),
        SHELL(1, A14, AC + c`html = c.get('/admin/apteka/lek/').content.decode()
print('Ibuprom' in html, html.index('Amotaks') < html.index('Apap') < html.index('Ibuprom'))`, ['True True', 'True False', 'False False', 'False True'], T('Lista pokazuje wszystkie leki posortowane po nazwie (<code>ordering</code>).', 'The list shows all medicines sorted by name (<code>ordering</code>).'), { db: A14_DB, show: ['apteka/admin.py'] }),
        QZ(1, T('Co trzeba zrobić, żeby model Lek pojawił się w panelu administratora?', 'What must you do for the Lek model to appear in the admin panel?'), [T('Zarejestrować go w admin.py (admin.site.register albo @admin.register)', 'Register it in admin.py (admin.site.register or @admin.register)'), T('Dodać go do urls.py', 'Add it to urls.py'), T('Nic – wszystkie modele są widoczne', 'Nothing – all models are visible'), T('Utworzyć szablon admin.html', 'Create an admin.html template')], T('Niezarejestrowane modele nie pojawiają się w panelu.', 'Unregistered models do not appear in the panel.')),
        QZ(1, T('Która opcja ModelAdmin ustala kolumny na liście rekordów?', 'Which ModelAdmin option sets the columns of the record list?'), ['list_display', 'fields', 'search_fields', 'columns'], T('Bez niej lista ma jedną kolumnę z <code>__str__</code>.', 'Without it the list has one column with <code>__str__</code>.')),
        QZ(1, T('Który użytkownik może wejść do panelu administratora?', 'Which user can enter the admin panel?'), [T('Aktywny, z is_staff = True', 'An active one with is_staff = True'), T('Każdy zalogowany', 'Any logged-in user'), T('Tylko pierwszy w bazie', 'Only the first in the database'), T('Każdy, kto zna adres /admin/', 'Anyone who knows the /admin/ address')], T('Superużytkownik ma is_staff i wszystkie uprawnienia naraz.', 'A superuser has is_staff and all permissions at once.')),
        SHELL(2, A14, AC + c`html = c.get('/admin/apteka/lek/?q=polfa').content.decode()
print('Amotaks' in html, 'Apap' in html)`, ['True False', 'True True', 'False False', 'False True'], T('<code>search_fields</code> przeszukuje też producenta – „polfa” pasuje tylko do Amotaksu.', '<code>search_fields</code> also searches the producer – “polfa” matches only Amotaks.'), { db: A14_DB, show: ['apteka/admin.py'] }),
        SHELL(2, A14, c`from django.test import Client
c = Client()
c.login(username='ola', password='kapibara123')
print(c.get('/admin/').status_code)`, ['302', '200', '403', '404'], T('Ola nie ma <code>is_staff</code> – panel odsyła ją do swojego logowania.', 'Ola has no <code>is_staff</code> – the panel sends her to its own login.'), { db: A14_DB }),
        FILL(2, T('Uzupełnij konfigurację: kolumny nazwa i cena oraz filtr „na receptę”.', 'Fill in the configuration: the nazwa and cena columns and a “prescription” filter.'), { 'apteka/admin.py': c`from django.contrib import admin
from .models import Lek


@admin.___(Lek)
class LekAdmin(admin.ModelAdmin):
    ___ = ['nazwa', 'cena']
    list_filter = ['na_recepte']
` }, ['register', 'list_display'], T('<code>@admin.register(Lek)</code> i <code>list_display</code>.', '<code>@admin.register(Lek)</code> and <code>list_display</code>.'), { base: A14, db: A14_DB, check: c`from django.contrib import admin
from apteka.models import Lek
assert admin.site.is_registered(Lek)
assert list(admin.site._registry[Lek].list_display) == ['nazwa', 'cena']` }),
        BUG(2, { 'apteka/admin.py': A14_ADMIN.replace("    search_fields = ['nazwa', 'producent']", "    search_fields = 'nazwa'") }, 8, "    search_fields = ['nazwa', 'producent']", T('<code>search_fields</code> ma być listą (albo krotką) nazw pól, a nie napisem – Django zgłasza błąd sprawdzenia admin.E126.', '<code>search_fields</code> must be a list (or tuple) of field names, not a string – Django reports the admin.E126 check error.'), { base: A14, db: A14_DB, cause: true, act: c`from django.core.management import call_command
call_command('check')` }),
        SHELL(2, A14, AC + c`from apteka.models import Lek
c.post('/admin/apteka/lek/', {'action': 'delete_selected', '_selected_action': ['3'], 'post': 'yes'})
print(Lek.objects.count())`, ['2', '3', '0', '1'], T('Akcja „Usuń wybrane” z listy usuwa zaznaczone rekordy (tu Amotaks).', 'The “Delete selected” action on the list deletes the checked records (here Amotaks).'), { db: A14_DB }),
        DJ(3, T('Rozbuduj <code>LekAdmin</code>: kolumna <code>dostepny</code> (metoda z <code>@admin.display(boolean=True, description=\'Dostępny\')</code>, prawda gdy stan &gt; 0), pole <code>stan</code> tylko do odczytu i akcja <code>wyzeruj_stan</code> („Wyzeruj stan”), która ustawia stan 0 zaznaczonym lekom.', 'Extend <code>LekAdmin</code>: a <code>dostepny</code> column (a method with <code>@admin.display(boolean=True, description=\'Dostępny\')</code>, true when stock &gt; 0), the <code>stan</code> field read-only, and a <code>wyzeruj_stan</code> action (“Wyzeruj stan”) that sets stock 0 for the selected medicines.'),
          { 'apteka/admin.py': A14_ADMIN },
          { 'apteka/admin.py': A14_ADMIN.replace("    list_display = ['nazwa', 'producent', 'cena', 'na_recepte', 'stan']", "    list_display = ['nazwa', 'producent', 'cena', 'na_recepte', 'stan', 'dostepny']") + c`    readonly_fields = ['stan']
    actions = ['wyzeruj_stan']

    @admin.display(boolean=True, description='Dostępny')
    def dostepny(self, obj):
        return obj.stan > 0

    @admin.action(description='Wyzeruj stan')
    def wyzeruj_stan(self, request, queryset):
        queryset.update(stan=0)
` },
          AC.replace('c = Client()\n', 'c = Client()\n') + c`from django.contrib import admin
from apteka.models import Lek
ma = admin.site._registry[Lek]
assert 'dostepny' in ma.list_display, 'dodaj dostepny do list_display'
assert ma.dostepny(Lek.objects.get(nazwa='Apap')) is True and ma.dostepny(Lek.objects.get(nazwa='Amotaks')) is False
assert 'stan' in ma.readonly_fields
c.post('/admin/apteka/lek/', {'action': 'wyzeruj_stan', '_selected_action': ['1', '2']})
assert list(Lek.objects.order_by('pk').values_list('stan', flat=True)) == [0, 0, 0]
assertContains(c.get('/admin/apteka/lek/'), 'Wyzeruj stan')`, T('Metoda <code>dostepny(self, obj)</code> z dekoratorem <code>@admin.display</code>, dopisana do <code>list_display</code>; <code>readonly_fields = [\'stan\']</code>; akcja z <code>@admin.action</code> i <code>queryset.update(stan=0)</code>.', 'A <code>dostepny(self, obj)</code> method with the <code>@admin.display</code> decorator, added to <code>list_display</code>; <code>readonly_fields = [\'stan\']</code>; an action with <code>@admin.action</code> and <code>queryset.update(stan=0)</code>.'), { base: A14, db: A14_DB }),
        QZ(3, T('Farmaceuta (is_staff) ma tylko uprawnienia <code>view_lek</code> i <code>change_lek</code>. Co zobaczy w panelu?', 'A pharmacist (is_staff) has only the <code>view_lek</code> and <code>change_lek</code> permissions. What will they see in the panel?'), [T('Leki – może je przeglądać i edytować, ale nie doda ani nie usunie; innych modeli nie widzi', 'Medicines – they can view and edit them, but not add or delete; other models are hidden'), T('Wszystkie modele', 'All models'), T('Nic – potrzebny superużytkownik', 'Nothing – a superuser is needed'), T('Tylko listę użytkowników', 'Only the user list')], T('Panel stosuje te same uprawnienia co reszta aplikacji.', 'The panel applies the same permissions as the rest of the app.')),
        QZ(3, T('Dlaczego panel na produkcji często przenosi się pod inny adres niż <code>/admin/</code>?', 'Why is the panel often moved to an address other than <code>/admin/</code> in production?'), [T('Ogranicza automatyczne próby zgadywania haseł na znanym adresie – to dodatek, nie zastępstwo silnych haseł', 'It reduces automated password guessing on a well-known address – an extra, not a replacement for strong passwords'), T('Bo /admin/ nie działa z HTTPS', 'Because /admin/ does not work with HTTPS'), T('Bo Django tego wymaga', 'Because Django requires it'), T('Żeby był szybszy', 'To make it faster')], T('Zmienisz go w projekt/urls.py: <code>path(\'zaplecze-7f3/\', admin.site.urls)</code>.', 'Change it in projekt/urls.py: <code>path(\'zaplecze-7f3/\', admin.site.urls)</code>.')),
      ],
    },
    {
      id: 'ataki', title: T('XSS, SQL injection, CSRF i hasła', 'XSS, SQL injection, CSRF and passwords'),
      theory: T(`<p>Django chroni przed typowymi atakami <b>domyślnie</b> – pod warunkiem, że tego nie wyłączysz.</p>
<ul><li><b>XSS</b> – wstrzyknięcie skryptu w stronę (np. w wyszukiwarce: <code>?q=&lt;script&gt;...</code>). Szablony escapują zmienne; niebezpieczne są <code>|safe</code>, <code>mark_safe</code>, <code>{% autoescape off %}</code> i HTML sklejany w Pythonie (<code>HttpResponse(f'...{q}...')</code>).</li>
<li><b>SQL injection</b> – dopisanie SQL do danych, np. <code>' OR '1'='1</code>. ORM zawsze używa parametrów. W surowym SQL podawaj wartości osobno: <code>cur.execute('... WHERE nazwa = %s', [q])</code> – nigdy <code>f"... '{q}'"</code>.</li>
<li><b>CSRF</b> – <code>{% csrf_token %}</code> w każdym formularzu POST; nie używaj <code>@csrf_exempt</code> bez powodu.</li>
<li><b>Hasła</b> – tylko przez <code>set_password</code>/<code>create_user</code> (hasz z solą), reguły w <code>AUTH_PASSWORD_VALIDATORS</code>; nie zapisuj ich w logach ani w kodzie.</li>
<li><b>Clickjacking</b> – <code>XFrameOptionsMiddleware</code> blokuje osadzanie strony w ramce obcej witryny.</li></ul>
${PRE(`# ŹLE – SQL injection
cur.execute(f"SELECT nazwa FROM apteka_lek WHERE nazwa = '{q}'")
# DOBRZE
cur.execute('SELECT nazwa FROM apteka_lek WHERE nazwa = %s', [q])
Lek.objects.raw('SELECT * FROM apteka_lek WHERE producent = %s', [p])`)}`,
      `<p>Django protects against common attacks <b>by default</b> – as long as you do not switch it off.</p>
<ul><li><b>XSS</b> – injecting a script into a page (e.g. in a search: <code>?q=&lt;script&gt;...</code>). Templates escape variables; the dangerous parts are <code>|safe</code>, <code>mark_safe</code>, <code>{% autoescape off %}</code> and HTML glued together in Python (<code>HttpResponse(f'...{q}...')</code>).</li>
<li><b>SQL injection</b> – appending SQL to data, e.g. <code>' OR '1'='1</code>. The ORM always uses parameters. In raw SQL pass the values separately: <code>cur.execute('... WHERE nazwa = %s', [q])</code> – never <code>f"... '{q}'"</code>.</li>
<li><b>CSRF</b> – <code>{% csrf_token %}</code> in every POST form; do not use <code>@csrf_exempt</code> without a reason.</li>
<li><b>Passwords</b> – only via <code>set_password</code>/<code>create_user</code> (a salted hash), rules in <code>AUTH_PASSWORD_VALIDATORS</code>; do not write them into logs or code.</li>
<li><b>Clickjacking</b> – <code>XFrameOptionsMiddleware</code> blocks embedding the page in a frame on another site.</li></ul>
${PRE(`# WRONG – SQL injection
cur.execute(f"SELECT nazwa FROM apteka_lek WHERE nazwa = '{q}'")
# RIGHT
cur.execute('SELECT nazwa FROM apteka_lek WHERE nazwa = %s', [q])
Lek.objects.raw('SELECT * FROM apteka_lek WHERE producent = %s', [p])`)}`),
      ex: [EX(B14, T('Spróbuj wpisać w wyszukiwarkę &lt;b&gt;Apap&lt;/b&gt; albo \' OR \'1\'=\'1 – i zobacz, co wraca.', 'Try typing &lt;b&gt;Apap&lt;/b&gt; or \' OR \'1\'=\'1 into the search – and see what comes back.'), { req: ['/szukaj/?q=ap', "/sql/?q=' OR '1'='1"], db: A14_DB })],
      tasks: [
        SHELL(1, B14, c`from django.test import Client
html = Client().get('/szukaj/', {'q': '<script>alert(1)</script>'}).content.decode()
print('<script>' in html, '&lt;script&gt;' in html)`, ['False True', 'True False', 'True True', 'False False'], T('Autoescape zamienia znaczniki na encje – skrypt się nie wykona.', 'Autoescape turns tags into entities – the script does not run.'), { db: A14_DB, show: ['apteka/templates/apteka/szukaj.html'] }),
        RESP(1, B14, "/sql/?q=' OR '1'='1", ['200 Brak', '200 Apap, Ibuprom, Amotaks', '500', '403'], T('Zapytanie z parametrem <code>%s</code> traktuje cały tekst jako zwykłą nazwę – takiego leku nie ma.', 'A query with a <code>%s</code> parameter treats the whole text as a plain name – there is no such medicine.'), { db: A14_DB }),
        QZ(1, T('Co to jest XSS?', 'What is XSS?'), [T('Wstrzyknięcie skryptu JavaScript, który wykona się w przeglądarce innych użytkowników', 'Injecting JavaScript that runs in other users’ browsers'), T('Atak na bazę danych', 'An attack on the database'), T('Podrobienie żądania POST', 'Forging a POST request'), T('Zgadywanie haseł', 'Guessing passwords')], T('Cross-Site Scripting – przed nim chroni autoescape szablonów.', 'Cross-Site Scripting – template autoescape protects against it.')),
        QZ(1, T('Który zapis surowego SQL jest bezpieczny?', 'Which raw SQL call is safe?'), ["cur.execute('SELECT * FROM apteka_lek WHERE nazwa = %s', [q])", "cur.execute(f\"SELECT * FROM apteka_lek WHERE nazwa = '{q}'\")", "cur.execute('SELECT * FROM apteka_lek WHERE nazwa = ' + q)", "cur.execute('SELECT * FROM apteka_lek WHERE nazwa = %s' % q)"], T('Wartość osobno w liście – baza nie potraktuje jej jak kodu SQL.', 'The value separately in a list – the database will not treat it as SQL code.')),
        QZ(1, T('Gdzie w Django ustawia się reguły dla haseł (długość, popularne hasła)?', 'Where in Django do you set password rules (length, common passwords)?'), ['AUTH_PASSWORD_VALIDATORS', 'PASSWORD_RULES', 'SECRET_KEY', 'MIDDLEWARE'], T('UserCreationForm i createsuperuser sprawdzają hasło tymi walidatorami.', 'UserCreationForm and createsuperuser check passwords with these validators.')),
        SHELL(2, B14, c`from django.test import Client
print(Client().get('/sql/', {'q': 'Apap'}).content.decode())`, ['Apap', 'Brak', 'Apap, Ibuprom', "('Apap',)"], T('Parametr działa normalnie dla zwykłych danych.', 'The parameter works normally for regular data.'), { db: A14_DB }),
        BUG(2, { 'apteka/views.py': B14_VIEWS.replace("        cur.execute('SELECT nazwa FROM apteka_lek WHERE nazwa = %s', [q])", "        cur.execute(f\"SELECT nazwa FROM apteka_lek WHERE nazwa = '{q}'\")") }, 15, "        cur.execute('SELECT nazwa FROM apteka_lek WHERE nazwa = %s', [q])", T('Tekst użytkownika wklejony do SQL – <code>\' OR \'1\'=\'1</code> zwraca wszystkie leki (SQL injection). Podaj wartość jako parametr.', 'User text pasted into SQL – <code>\' OR \'1\'=\'1</code> returns all medicines (SQL injection). Pass the value as a parameter.'), { base: B14, db: A14_DB, noerr: true, check: c`r = client.get('/sql/', {'q': "' OR '1'='1"})
assert r.content.decode() == 'Brak', f'atak zwrócił: {r.content.decode()}'` }),
        BUG(2, { 'apteka/templates/apteka/szukaj.html': B14_TPL.replace('<p>Wyniki dla: {{ q }}</p>', '<p>Wyniki dla: {{ q|safe }}</p>') }, 1, '<p>Wyniki dla: {{ q }}</p>', T('<code>|safe</code> na danych od użytkownika wyłącza ochronę – skrypt z adresu wykona się na stronie (XSS).', '<code>|safe</code> on user data turns protection off – a script from the address runs on the page (XSS).'), { base: B14, db: A14_DB, noerr: true, check: c`assertNotContains(client.get('/szukaj/', {'q': '<script>x</script>'}), '<script>x</script>')` }),
        SHELL(2, B14, c`from django.test import Client
r = Client().get('/szukaj/')
print(r['X-Frame-Options'], r['X-Content-Type-Options'])`, ['DENY nosniff', 'SAMEORIGIN nosniff', 'DENY None', 'None None'], T('Middleware bezpieczeństwa dodaje nagłówki: zakaz ramek (clickjacking) i zakaz zgadywania typu pliku.', 'The security middleware adds headers: no framing (clickjacking) and no file type sniffing.'), { db: A14_DB }),
        SHELL(2, B14, c`from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
for haslo in ['kapi', '12345678', 'Kapibara#2026']:
    try:
        validate_password(haslo)
        print(haslo, 'OK')
    except ValidationError as e:
        print(haslo, len(e.messages))`, ['kapi 1\n12345678 2\nKapibara#2026 OK', 'kapi 2\n12345678 1\nKapibara#2026 OK', 'kapi OK\n12345678 OK\nKapibara#2026 OK', 'kapi 3\n12345678 3\nKapibara#2026 1'], T('„kapi” – za krótkie (min. 8 znaków); „12345678” – na liście popularnych haseł i same cyfry (dwa błędy). Trzecie przechodzi wszystkie walidatory.', '“kapi” – too short (min. 8 characters); “12345678” – on the common passwords list and only digits (two errors). The third one passes all validators.'), { db: A14_DB }),
        DJ(3, T('Widok <code>szukaj_sql</code> ma szukać po fragmencie nazwy (LIKE, bez względu na wielkość liter) w surowym SQL, ale bezpiecznie. <code>?q=ap</code> → „Apap”, a <code>?q=%</code> nie może zwrócić wszystkich leków (znak % w danych traktuj dosłownie).', 'The <code>szukaj_sql</code> view must search by a name fragment (LIKE, case-insensitive) in raw SQL, but safely. <code>?q=ap</code> → “Apap”, and <code>?q=%</code> must not return all medicines (treat % in the data literally).'),
          { 'apteka/views.py': B14_VIEWS },
          { 'apteka/views.py': B14_VIEWS.replace("        cur.execute('SELECT nazwa FROM apteka_lek WHERE nazwa = %s', [q])", "        wzor = '%' + q.replace('\\\\', '\\\\\\\\').replace('%', '\\\\%').replace('_', '\\\\_') + '%'\n        cur.execute(\"SELECT nazwa FROM apteka_lek WHERE LOWER(nazwa) LIKE LOWER(%s) ESCAPE '\\\\'\", [wzor])") },
          c`assert client.get('/sql/', {'q': 'ap'}).content.decode() == 'Apap'
assert client.get('/sql/', {'q': 'PROM'}).content.decode() == 'Ibuprom'
assert client.get('/sql/', {'q': '%'}).content.decode() == 'Brak', 'znak % ma być zwykłym znakiem'
assert client.get('/sql/', {'q': "' OR '1'='1"}).content.decode() == 'Brak'
assert '%s' in read('apteka/views.py'), 'wartość przekaż jako parametr %s'`, T('Zbuduj wzorzec w Pythonie: <code>\'%\' + q_z_ucieczką + \'%\'</code> (zamień <code>%</code> na <code>\\%</code> i <code>_</code> na <code>\\_</code>), a w SQL: <code>LOWER(nazwa) LIKE LOWER(%s) ESCAPE \'\\\'</code> z listą parametrów.', 'Build the pattern in Python: <code>\'%\' + escaped_q + \'%\'</code> (replace <code>%</code> with <code>\\%</code> and <code>_</code> with <code>\\_</code>), and in SQL: <code>LOWER(nazwa) LIKE LOWER(%s) ESCAPE \'\\\'</code> with a parameter list.'), { base: B14, db: A14_DB }),
        QZ(3, T('Programista dodał <code>@csrf_exempt</code> do widoku zmiany e-maila, „bo formularz nie działał”. Czym to grozi?', 'A developer added <code>@csrf_exempt</code> to the change-e-mail view “because the form did not work”. What is the risk?'), [T('Obca strona może zmienić e-mail zalogowanego użytkownika, a potem przejąć konto przez reset hasła', 'Another site can change a logged-in user’s e-mail and then take over the account via password reset'), T('Strona będzie wolniejsza', 'The page will be slower'), T('Nic – CSRF dotyczy tylko GET', 'Nothing – CSRF concerns only GET'), T('Hasło zostanie zapisane jawnie', 'The password will be stored in plain text')], T('Właściwa poprawka: dodać <code>{% csrf_token %}</code> do formularza.', 'The right fix: add <code>{% csrf_token %}</code> to the form.')),
        QZ(3, T('Komentarz klienta ma być wyświetlany z pogrubieniami, które wpisze (np. &lt;b&gt;). Jak to zrobić bezpiecznie?', 'A customer’s comment should show the bold text they type (e.g. &lt;b&gt;). How do you do it safely?'), [T('Oczyścić HTML biblioteką z białą listą znaczników (np. nh3/bleach) albo użyć Markdownu – nie dawać |safe na surowe dane', 'Clean the HTML with an allow-list library (e.g. nh3/bleach) or use Markdown – never |safe on raw data'), T('Dać |safe – użytkownicy są uczciwi', 'Use |safe – users are honest'), T('Usunąć autoescape w settings.py', 'Turn off autoescape in settings.py'), T('Sprawdzić długość tekstu', 'Check the text length')], T('Biała lista: dozwolone tylko konkretne znaczniki bez atrybutów typu onclick.', 'An allow-list: only specific tags without attributes like onclick.')),
      ],
    },
    {
      id: 'wdrozenie', title: T('Wdrożenie', 'Deployment'),
      theory: T(`<p><code>runserver</code> jest tylko dla programisty. Na serwerze aplikację uruchamia serwer <b>WSGI</b> (np. Gunicorn, uWSGI, mod_wsgi) przez plik <code>projekt/wsgi.py</code>, a przed nim stoi serwer WWW (nginx, Apache) z HTTPS i plikami statycznymi.</p>
${PRE(`# settings.py na produkcji
SECRET_KEY = os.environ['DJANGO_SECRET_KEY']   # nigdy w repozytorium
DEBUG = False                                  # żadnych żółtych stron z kodem
ALLOWED_HOSTS = ['apteka-kapi.pl']             # inne nagłówki Host → 400
SECURE_SSL_REDIRECT = True                     # HTTP → HTTPS
SESSION_COOKIE_SECURE = True                   # ciasteczka tylko przez HTTPS
CSRF_COOKIE_SECURE = True
STATIC_ROOT = BASE_DIR / 'staticfiles'

python manage.py check --deploy                # lista ostrzeżeń bezpieczeństwa
python manage.py migrate
python manage.py collectstatic
gunicorn projekt.wsgi`)}
<ul><li>Przy <code>DEBUG = True</code> strona błędu pokazuje kod, ustawienia i zapytania SQL – na produkcji to wyciek danych.</li>
<li>Przy <code>DEBUG = False</code> pusta lista <code>ALLOWED_HOSTS</code> blokuje wszystkie żądania (400), a Django przestaje serwować pliki statyczne.</li>
<li>Własne strony błędów: szablony <code>404.html</code> i <code>500.html</code> w katalogu szablonów.</li></ul>`,
      `<p><code>runserver</code> is for developers only. On a server the app is run by a <b>WSGI</b> server (e.g. Gunicorn, uWSGI, mod_wsgi) through <code>projekt/wsgi.py</code>, with a web server (nginx, Apache) in front of it handling HTTPS and static files.</p>
${PRE(`# production settings.py
SECRET_KEY = os.environ['DJANGO_SECRET_KEY']   # never in the repository
DEBUG = False                                  # no yellow pages with code
ALLOWED_HOSTS = ['apteka-kapi.pl']             # other Host headers → 400
SECURE_SSL_REDIRECT = True                     # HTTP → HTTPS
SESSION_COOKIE_SECURE = True                   # cookies only over HTTPS
CSRF_COOKIE_SECURE = True
STATIC_ROOT = BASE_DIR / 'staticfiles'

python manage.py check --deploy                # a list of security warnings
python manage.py migrate
python manage.py collectstatic
gunicorn projekt.wsgi`)}
<ul><li>With <code>DEBUG = True</code> the error page shows code, settings and SQL queries – in production that is a data leak.</li>
<li>With <code>DEBUG = False</code> an empty <code>ALLOWED_HOSTS</code> blocks all requests (400), and Django stops serving static files.</li>
<li>Custom error pages: <code>404.html</code> and <code>500.html</code> templates in the templates folder.</li></ul>`),
      ex: [EX(D14, T('Uruchom check --deploy i przeczytaj ostrzeżenia.', 'Run check --deploy and read the warnings.'), { cmd: ['python manage.py check --deploy'], req: [] })],
      tasks: [
        QZ(1, T('Jaką wartość ma mieć <code>DEBUG</code> na serwerze produkcyjnym?', 'What value should <code>DEBUG</code> have on a production server?'), ['False', 'True', "'production'", T('Dowolną', 'Any')], T('DEBUG=True pokazuje użytkownikom szczegóły błędów i ustawienia.', 'DEBUG=True shows users error details and settings.')),
        QZ(1, T('Co określa <code>ALLOWED_HOSTS</code>?', 'What does <code>ALLOWED_HOSTS</code> define?'), [T('Nazwy domen, pod którymi aplikacja odpowiada (nagłówek Host)', 'The domain names the app answers to (the Host header)'), T('Adresy IP, które mogą się logować', 'IP addresses allowed to log in'), T('Serwery bazy danych', 'Database servers'), T('Dozwolone przeglądarki', 'Allowed browsers')], T('Chroni przed atakami z podrobionym nagłówkiem Host.', 'It protects against attacks with a forged Host header.')),
        QZ(1, T('Skąd na produkcji wczytywać <code>SECRET_KEY</code>?', 'Where should <code>SECRET_KEY</code> come from in production?'), [T('Ze zmiennej środowiskowej albo menedżera sekretów', 'From an environment variable or a secrets manager'), T('Z settings.py w repozytorium', 'From settings.py in the repository'), T('Z bazy danych', 'From the database'), T('Z ciasteczka', 'From a cookie')], T('Kto zna SECRET_KEY, może podrabiać sesje i podpisy.', 'Whoever knows SECRET_KEY can forge sessions and signatures.')),
        QZ(1, T('Który plik projektu uruchamia serwer WSGI (np. Gunicorn)?', 'Which project file does a WSGI server (e.g. Gunicorn) run?'), ['projekt/wsgi.py', 'manage.py', 'projekt/urls.py', 'projekt/settings.py'], T('<code>gunicorn projekt.wsgi</code> – plik zawiera obiekt <code>application</code>.', '<code>gunicorn projekt.wsgi</code> – the file holds the <code>application</code> object.')),
        QZ(1, T('Po co na serwerze <code>python manage.py collectstatic</code>?', 'Why run <code>python manage.py collectstatic</code> on the server?'), [T('Zbiera pliki statyczne do STATIC_ROOT, skąd serwuje je serwer WWW', 'It gathers static files into STATIC_ROOT, where the web server serves them'), T('Tworzy kopię bazy', 'It makes a database backup'), T('Kompiluje Pythona', 'It compiles Python'), T('Czyści sesje', 'It clears sessions')], T('Przy DEBUG=False Django samo nie serwuje plików statycznych.', 'With DEBUG=False Django does not serve static files itself.')),
        RESP(2, Object.assign({}, D14, { 'projekt/settings.py': SETTINGS(['apteka']).replace('DEBUG = True', 'DEBUG = False') }), '/', ['400 Bad Request (400) Bad Request (400)', '200 Apteka Kapi', '500', '404'], T('DEBUG=False i pusta lista ALLOWED_HOSTS – żądanie z Host 127.0.0.1 dostaje 400 Bad Request.', 'DEBUG=False and an empty ALLOWED_HOSTS – a request with Host 127.0.0.1 gets 400 Bad Request.')),
        RESP(2, Object.assign({}, D14, { 'projekt/settings.py': SETTINGS(['apteka']).replace('DEBUG = True', 'DEBUG = False').replace('ALLOWED_HOSTS = []', "ALLOWED_HOSTS = ['127.0.0.1']") }), '/brak/', ['404 Not Found Not Found The requested resource was not found on this server.', '404', '200 Apteka Kapi', '500'], T('Bez DEBUG Django pokazuje krótką stronę 404 – bez listy adresów z urls.py.', 'Without DEBUG Django shows a short 404 page – with no list of urls.py addresses.')),
        FILL(2, T('Uzupełnij ustawienia produkcyjne.', 'Fill in the production settings.'), c`import os

os.environ.setdefault('DJANGO_SECRET_KEY', 'test-' + 'x' * 60)
SECRET_KEY = os.___['DJANGO_SECRET_KEY']
DEBUG = ___
ALLOWED_HOSTS = ['apteka-kapi.pl']
print(len(SECRET_KEY) > 50, DEBUG, ALLOWED_HOSTS)
`, ['environ', 'False'], T('<code>os.environ[...]</code> i <code>DEBUG = False</code>.', '<code>os.environ[...]</code> and <code>DEBUG = False</code>.'), { expect: "True False ['apteka-kapi.pl']" }),
        SHELL(2, D14, c`from django.core.management import call_command
from django.test.utils import override_settings
import io
out = io.StringIO()
try:
    call_command('check', '--deploy', stdout=out, stderr=out)
except Exception as e:
    out.write(str(e))
t = out.getvalue()
print('security.W018' in t, 'security.W009' in t, 'security.W020' in t)`, ['True True True', 'False True True', 'True False False', 'False False False'], T('Ustawienia z startproject: DEBUG=True (W018), klucz „django-insecure-” (W009) i pusty ALLOWED_HOSTS (W020).', 'Settings from startproject: DEBUG=True (W018), a “django-insecure-” key (W009) and an empty ALLOWED_HOSTS (W020).')),
        BUG(2, { 'projekt/settings.py': SETTINGS(['apteka']).replace('DEBUG = True', 'DEBUG = False').replace('ALLOWED_HOSTS = []', "ALLOWED_HOSTS = 'apteka-kapi.pl'") }, 8, "ALLOWED_HOSTS = ['apteka-kapi.pl']", T('<code>ALLOWED_HOSTS</code> to lista. Napis jest traktowany jak lista liter – żaden host nie pasuje i każde żądanie dostaje 400.', '<code>ALLOWED_HOSTS</code> is a list. A string is treated as a list of letters – no host matches and every request gets 400.'), { base: D14, noerr: true, check: c`from django.test import Client
assert Client(SERVER_NAME='apteka-kapi.pl').get('/').status_code == 200` }),
        DJ(3, T('Przygotuj settings.py do wdrożenia tak, aby <code>check --deploy</code> nie zgłaszał ostrzeżeń W004, W008, W009, W012, W016, W018 i W020: klucz z <code>os.environ[\'DJANGO_SECRET_KEY\']</code>, DEBUG wyłączony, host <code>apteka-kapi.pl</code>, przekierowanie na HTTPS, bezpieczne ciasteczka sesji i CSRF, HSTS na rok. Ustaw też <code>STATIC_ROOT = BASE_DIR / \'staticfiles\'</code>.', 'Prepare settings.py for deployment so <code>check --deploy</code> reports none of W004, W008, W009, W012, W016, W018 and W020: the key from <code>os.environ[\'DJANGO_SECRET_KEY\']</code>, DEBUG off, host <code>apteka-kapi.pl</code>, a redirect to HTTPS, secure session and CSRF cookies, HSTS for a year. Also set <code>STATIC_ROOT = BASE_DIR / \'staticfiles\'</code>.'),
          { 'projekt/settings.py': SETTINGS(['apteka']) },
          { 'projekt/settings.py': SETTINGS(['apteka']).replace("from pathlib import Path\n", "import os\nfrom pathlib import Path\n").replace("SECRET_KEY = 'django-insecure-kapipasta-tylko-do-nauki'", "SECRET_KEY = os.environ['DJANGO_SECRET_KEY']").replace('DEBUG = True', 'DEBUG = False').replace('ALLOWED_HOSTS = []', "ALLOWED_HOSTS = ['apteka-kapi.pl']") + c`STATIC_ROOT = BASE_DIR / 'staticfiles'
SECURE_SSL_REDIRECT = True
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_HSTS_SECONDS = 31536000
` },
          c`import io, os
from django.core.management import call_command
from django.conf import settings
assert "os.environ['DJANGO_SECRET_KEY']" in read('projekt/settings.py') or 'os.environ.get' in read('projekt/settings.py'), 'SECRET_KEY ze zmiennej środowiskowej'
out = io.StringIO()
call_command('check', '--deploy', stdout=out, stderr=out)
t = out.getvalue()
for w in ['W004', 'W008', 'W009', 'W012', 'W016', 'W018', 'W020']:
    assert 'security.' + w not in t, f'check --deploy wciąż zgłasza security.{w}'
assert str(settings.STATIC_ROOT).endswith('staticfiles')`, T('<code>import os</code>, <code>SECRET_KEY = os.environ[...]</code>, <code>DEBUG = False</code>, <code>ALLOWED_HOSTS = [...]</code>, <code>SECURE_SSL_REDIRECT</code>, <code>SESSION_COOKIE_SECURE</code>, <code>CSRF_COOKIE_SECURE</code>, <code>SECURE_HSTS_SECONDS = 31536000</code>.', '<code>import os</code>, <code>SECRET_KEY = os.environ[...]</code>, <code>DEBUG = False</code>, <code>ALLOWED_HOSTS = [...]</code>, <code>SECURE_SSL_REDIRECT</code>, <code>SESSION_COOKIE_SECURE</code>, <code>CSRF_COOKIE_SECURE</code>, <code>SECURE_HSTS_SECONDS = 31536000</code>.'), { base: D14 }),
        DJ(3, T('Dodaj własną stronę błędu 404: szablon <code>templates/404.html</code> z tekstem „Nie znaleźliśmy tej strony” i linkiem do strony głównej. Sprawdzisz ją przy <code>DEBUG = False</code> (ustaw też <code>ALLOWED_HOSTS = [\'127.0.0.1\', \'testserver\']</code>).', 'Add a custom 404 page: a <code>templates/404.html</code> template with the text “Nie znaleźliśmy tej strony” and a link to the home page. You will see it with <code>DEBUG = False</code> (also set <code>ALLOWED_HOSTS = [\'127.0.0.1\', \'testserver\']</code>).'),
          { 'projekt/settings.py': SETTINGS(['apteka']), 'templates/404.html': '' },
          { 'projekt/settings.py': SETTINGS(['apteka']).replace('DEBUG = True', 'DEBUG = False').replace('ALLOWED_HOSTS = []', "ALLOWED_HOSTS = ['127.0.0.1', 'testserver']"), 'templates/404.html': c`<h1>Nie znaleźliśmy tej strony</h1>
<a href="/">Wróć do apteki</a>
` },
          c`r = client.get('/nie-ma/')
assert r.status_code == 404
assertContains(r, 'Nie znaleźliśmy tej strony', status_code=404)
assertContains(r, 'href="/"', status_code=404)
from django.conf import settings
assert not settings.DEBUG, 'ustaw DEBUG = False'`, T('Plik <code>templates/404.html</code> (katalog z <code>TEMPLATES[\'DIRS\']</code>) oraz <code>DEBUG = False</code> i <code>ALLOWED_HOSTS</code> w settings.py.', 'A <code>templates/404.html</code> file (the folder from <code>TEMPLATES[\'DIRS\']</code>) and <code>DEBUG = False</code> and <code>ALLOWED_HOSTS</code> in settings.py.'), { base: D14 }),
        QZ(3, T('Na produkcji wyskoczył błąd 500. Jak programista pozna szczegóły, skoro DEBUG = False?', 'A 500 error appeared in production. How does the developer learn the details when DEBUG = False?'), [T('Z logów serwera (LOGGING) albo e-maili do ADMINS / systemu typu Sentry', 'From the server logs (LOGGING) or e-mails to ADMINS / a system like Sentry'), T('Włączając DEBUG na chwilę dla wszystkich', 'By turning DEBUG on for a moment for everyone'), T('Z przeglądarki użytkownika', 'From the user’s browser'), T('Nie da się', 'It is impossible')], T('Włączanie DEBUG na produkcji „na chwilę” to częsta przyczyna wycieków.', 'Turning DEBUG on in production “for a moment” is a common cause of leaks.')),
        QZ(3, T('Do czego służy <code>SECURE_HSTS_SECONDS</code>?', 'What is <code>SECURE_HSTS_SECONDS</code> for?'), [T('Każe przeglądarce przez podany czas łączyć się z domeną tylko przez HTTPS', 'It tells the browser to connect to the domain only over HTTPS for the given time'), T('Ustala czas sesji', 'It sets the session lifetime'), T('Ogranicza liczbę logowań', 'It limits the number of logins'), T('Ustala czas ważności hasła', 'It sets the password lifetime')], T('Nagłówek Strict-Transport-Security; włączaj go dopiero, gdy HTTPS działa na stałe.', 'The Strict-Transport-Security header; enable it only once HTTPS works permanently.')),
      ],
    },
  ],
});
