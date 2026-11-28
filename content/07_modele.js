// Dział 7: Modele – modele i pola, migracje i DATABASES, metody, __str__, Meta
const M7_MODEL = c`from django.db import models


class Pacjent(models.Model):
    imie = models.CharField(max_length=50)
    nazwisko = models.CharField(max_length=80)
    pesel = models.CharField(max_length=11, unique=True)
    data_urodzenia = models.DateField()
    ubezpieczony = models.BooleanField(default=True)
    uwagi = models.TextField(blank=True)
`;
const M7_VIEWS = c`from django.http import HttpResponse
from .models import Pacjent


def lista(request):
    wiersze = [f'{p.imie} {p.nazwisko}' for p in Pacjent.objects.all()]
    return HttpResponse(' | '.join(wiersze) or 'Brak pacjentów')
`;
const M7_DB = c`import datetime
from przychodnia.models import Pacjent
Pacjent.objects.create(imie='Anna', nazwisko='Nowak', pesel='90010112345', data_urodzenia=datetime.date(1990, 1, 1))
Pacjent.objects.create(imie='Jan', nazwisko='Kowalski', pesel='85050554321', data_urodzenia=datetime.date(1985, 5, 5), ubezpieczony=False)
`;
const M7 = APP('przychodnia', M7_VIEWS, URLS("path('', views.lista)"), { 'przychodnia/models.py': M7_MODEL });

const M7S_MODEL = c`from django.db import models
from django.urls import reverse


class Produkt(models.Model):
    KATEGORIE = [
        ('nap', 'Napoje'),
        ('pie', 'Pieczywo'),
        ('nab', 'Nabiał'),
    ]
    nazwa = models.CharField('nazwa produktu', max_length=100)
    kategoria = models.CharField(max_length=3, choices=KATEGORIE, default='nap')
    cena = models.DecimalField(max_digits=8, decimal_places=2)
    vat = models.IntegerField(default=23)

    class Meta:
        ordering = ['nazwa']
        verbose_name = 'produkt'
        verbose_name_plural = 'produkty'

    def __str__(self):
        return f'{self.nazwa} ({self.cena} zł)'

    def cena_brutto(self):
        return round(self.cena * (100 + self.vat) / 100, 2)

    def get_absolute_url(self):
        return reverse('produkt', args=[self.pk])
`;
const M7S_VIEWS = c`from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from .models import Produkt


def lista(request):
    return HttpResponse(', '.join(str(p) for p in Produkt.objects.all()))


def produkt(request, pk):
    p = get_object_or_404(Produkt, pk=pk)
    return HttpResponse(f'{p.nazwa}: {p.get_kategoria_display()}, brutto {p.cena_brutto()} zł')
`;
const M7S_DB = c`from sklep.models import Produkt
Produkt.objects.create(nazwa='Woda', cena='2.00', vat=8)
Produkt.objects.create(nazwa='Chleb', kategoria='pie', cena='5.50', vat=5)
Produkt.objects.create(nazwa='Mleko', kategoria='nab', cena='3.20', vat=5)
`;
const M7S = APP('sklep', M7S_VIEWS, URLS("path('', views.lista)", "path('produkt/<int:pk>/', views.produkt, name='produkt')"), { 'sklep/models.py': M7S_MODEL });

CH({
  id: '07', icon: { informatyk: '🗄️', lekarz: '🧬', sprzedawca: '🏷️' },
  name: { neutral: T('Modele', 'Models'), informatyk: T('Struktura danych', 'Data structure'), lekarz: T('Kartoteka pacjentów', 'Patient records'), sprzedawca: T('Katalog towarów', 'Product catalog') },
  topic: T('Modele i typy pól (CharField, IntegerField, DecimalField, BooleanField, DateField, TextField, EmailField), opcje pól (max_length, default, null, blank, unique, choices), migracje (makemigrations, migrate, showmigrations, sqlmigrate), DATABASES, __str__, Meta, metody modelu', 'Models and field types (CharField, IntegerField, DecimalField, BooleanField, DateField, TextField, EmailField), field options (max_length, default, null, blank, unique, choices), migrations (makemigrations, migrate, showmigrations, sqlmigrate), DATABASES, __str__, Meta, model methods'),
  outcomes: T('Projektuje strukturę bazy danych w modelach Django, tworzy i wykonuje migracje oraz dodaje do modeli metody i opcje Meta.', 'Designs the database structure in Django models, creates and runs migrations, and adds methods and Meta options to models.'),
  lessons: [
    {
      id: 'pola', title: T('Modele i pola', 'Models and fields'),
      theory: T(`<p><b>Model</b> to klasa w <code>models.py</code> dziedzicząca po <code>models.Model</code>. Klasa = <b>tabela</b>, atrybut = <b>kolumna</b>, obiekt = <b>wiersz</b>. Kolumnę <code>id</code> (klucz główny) Django dodaje samo.</p>
${PRE(`class Pacjent(models.Model):
    imie = models.CharField(max_length=50)              # tekst z limitem (VARCHAR)
    pesel = models.CharField(max_length=11, unique=True) # bez powtórzeń
    data_urodzenia = models.DateField()                  # data
    wzrost = models.IntegerField(null=True, blank=True)  # liczba, może być pusta
    waga = models.DecimalField(max_digits=5, decimal_places=1)
    ubezpieczony = models.BooleanField(default=True)     # wartość domyślna
    email = models.EmailField(blank=True)
    uwagi = models.TextField(blank=True)                 # długi tekst`)}
<ul><li><code>max_length</code> jest <b>wymagane</b> w CharField.</li>
<li><code>null=True</code> – baza może trzymać NULL; <code>blank=True</code> – formularz pozwala zostawić pole puste. Dla tekstu zwykle wystarcza samo <code>blank=True</code> (pusty napis).</li>
<li><code>DecimalField</code> do pieniędzy (bez błędów zaokrągleń float), <code>FloatField</code> do pomiarów.</li>
<li>Obiekt tworzysz przez <code>Pacjent.objects.create(imie='Anna', ...)</code> albo <code>p = Pacjent(...); p.save()</code>.</li></ul>`,
      `<p>A <b>model</b> is a class in <code>models.py</code> inheriting from <code>models.Model</code>. Class = <b>table</b>, attribute = <b>column</b>, object = <b>row</b>. Django adds the <code>id</code> column (primary key) itself.</p>
${PRE(`class Pacjent(models.Model):
    imie = models.CharField(max_length=50)              # text with a limit (VARCHAR)
    pesel = models.CharField(max_length=11, unique=True) # no duplicates
    data_urodzenia = models.DateField()                  # a date
    wzrost = models.IntegerField(null=True, blank=True)  # a number, may be empty
    waga = models.DecimalField(max_digits=5, decimal_places=1)
    ubezpieczony = models.BooleanField(default=True)     # a default value
    email = models.EmailField(blank=True)
    uwagi = models.TextField(blank=True)                 # long text`)}
<ul><li><code>max_length</code> is <b>required</b> in CharField.</li>
<li><code>null=True</code> – the database may store NULL; <code>blank=True</code> – forms allow leaving the field empty. For text, <code>blank=True</code> alone (an empty string) is usually enough.</li>
<li><code>DecimalField</code> for money (no float rounding errors), <code>FloatField</code> for measurements.</li>
<li>You create an object with <code>Pacjent.objects.create(imie='Anna', ...)</code> or <code>p = Pacjent(...); p.save()</code>.</li></ul>`),
      ex: [EX(M7, T('Model Pacjent i dwa rekordy w bazie – otwórz podgląd bazy (🗄️).', 'The Pacjent model and two records in the database – open the database viewer (🗄️).'), { req: ['/'], db: M7_DB })],
      tasks: [
        RESP(1, M7, '/', ['200 Anna Nowak | Jan Kowalski', '200 Brak pacjentów', '200 Pacjent object (1) | Pacjent object (2)', '500'], T('Widok wypisuje imię i nazwisko każdego pacjenta z bazy.', 'The view prints the first and last name of every patient in the database.'), { db: M7_DB }),
        RESP(1, M7, '/', ['200 Brak pacjentów', '200 Anna Nowak | Jan Kowalski', '404', '500'], T('Bez danych tabela jest pusta, więc join daje pusty napis, a <code>or</code> podstawia „Brak pacjentów”.', 'Without data the table is empty, so join gives an empty string, and <code>or</code> substitutes “Brak pacjentów”.')),
        QZ(1, T('Czemu w bazie odpowiada klasa modelu?', 'What does a model class correspond to in the database?'), [T('Tabeli', 'A table'), T('Wierszowi', 'A row'), T('Kolumnie', 'A column'), T('Całej bazie', 'The whole database')], T('Klasa = tabela, atrybut = kolumna, obiekt = wiersz.', 'Class = table, attribute = column, object = row.')),
        QZ(1, T('Którego pola użyć do ceny produktu?', 'Which field should you use for a product price?'), ['DecimalField(max_digits=8, decimal_places=2)', 'FloatField()', 'CharField(max_length=10)', 'IntegerField()'], T('Decimal liczy dokładnie – bez błędów typu 0.1 + 0.2 = 0.30000000000000004.', 'Decimal is exact – no errors like 0.1 + 0.2 = 0.30000000000000004.')),
        QZ(1, T('Który argument jest obowiązkowy w <code>models.CharField</code>?', 'Which argument is required in <code>models.CharField</code>?'), ['max_length', 'default', 'null', 'unique'], T('CharField to VARCHAR o określonej długości.', 'CharField is a VARCHAR of a given length.')),
        FILL(2, T('Uzupełnij model: pole <code>ubezpieczony</code> ma domyślnie wartość prawda, a <code>uwagi</code> mogą być puste w formularzu.', 'Fill in the model: the <code>ubezpieczony</code> field defaults to true, and <code>uwagi</code> may be empty in a form.'), { 'przychodnia/models.py': M7_MODEL.replace('models.BooleanField(default=True)', 'models.BooleanField(___=True)').replace('models.TextField(blank=True)', 'models.TextField(___=True)') }, ['default', 'blank'], T('<code>default</code> – wartość domyślna, <code>blank</code> – zgoda na puste pole w formularzu.', '<code>default</code> – the default value, <code>blank</code> – allows an empty field in a form.'), { base: M7, check: c`from przychodnia.models import Pacjent
f = Pacjent._meta.get_field
assert f('ubezpieczony').default is True, 'ubezpieczony: default=True'
assert f('uwagi').blank, 'uwagi: blank=True'` }),
        BUG(2, { 'przychodnia/models.py': M7_MODEL.replace('imie = models.CharField(max_length=50)', 'imie = models.CharField()') }, 4, '    imie = models.CharField(max_length=50)', T('CharField bez <code>max_length</code> nie przejdzie sprawdzenia systemu (fields.E120) – Django nie uruchomi projektu.', 'A CharField without <code>max_length</code> fails the system check (fields.E120) – Django will not start the project.'), { base: M7, cause: true, act: c`from django.core.management import call_command
call_command('check')` }),
        BUG(2, { 'przychodnia/models.py': M7_MODEL.replace('class Pacjent(models.Model):', 'class Pacjent():') }, 3, 'class Pacjent(models.Model):', T('Model musi dziedziczyć po <code>models.Model</code> – inaczej to zwykła klasa bez <code>objects</code>.', 'A model must inherit from <code>models.Model</code> – otherwise it is a plain class without <code>objects</code>.'), { base: M7, cause: true }),
        QZ(2, T('Co oznacza <code>unique=True</code> przy polu <code>pesel</code>?', 'What does <code>unique=True</code> on the <code>pesel</code> field mean?'), [T('Dwa wiersze nie mogą mieć tego samego PESEL-u', 'Two rows cannot have the same PESEL'), T('Pole jest obowiązkowe', 'The field is required'), T('Pole jest kluczem głównym', 'The field is the primary key'), T('PESEL jest szyfrowany', 'The PESEL is encrypted')], T('Baza dostaje ograniczenie UNIQUE – próba zapisu duplikatu kończy się IntegrityError.', 'The database gets a UNIQUE constraint – saving a duplicate ends with IntegrityError.')),
        DJ(2, T('Dodaj do modelu <code>Pacjent</code> pole <code>email</code> (EmailField, może być puste) i <code>wzrost</code> (liczba całkowita, może być NULL w bazie i puste w formularzu).', 'Add an <code>email</code> field (EmailField, may be empty) and <code>wzrost</code> (an integer, may be NULL in the database and empty in a form) to the <code>Pacjent</code> model.'),
          { 'przychodnia/models.py': M7_MODEL },
          { 'przychodnia/models.py': M7_MODEL + c`    email = models.EmailField(blank=True)
    wzrost = models.IntegerField(null=True, blank=True)
` },
          c`from django.db import models
from przychodnia.models import Pacjent
f = Pacjent._meta.get_field
assert isinstance(f('email'), models.EmailField), 'email ma być EmailField'
assert f('email').blank, 'email: blank=True'
assert isinstance(f('wzrost'), models.IntegerField), 'wzrost ma być IntegerField'
assert f('wzrost').null and f('wzrost').blank, 'wzrost: null=True, blank=True'
import datetime
p = Pacjent.objects.create(imie='Ola', nazwisko='Lis', pesel='1', data_urodzenia=datetime.date(2000, 1, 1))
assert p.wzrost is None`, T('<code>email = models.EmailField(blank=True)</code>, <code>wzrost = models.IntegerField(null=True, blank=True)</code>.', '<code>email = models.EmailField(blank=True)</code>, <code>wzrost = models.IntegerField(null=True, blank=True)</code>.'), { base: M7 }),
        DJ(3, T('Utwórz w aplikacji <code>sklep</code> model <code>Zamowienie</code> z polami: <code>klient</code> (tekst do 100 znaków), <code>kwota</code> (Decimal, 10 cyfr, 2 po przecinku), <code>oplacone</code> (logiczne, domyślnie fałsz), <code>data</code> (DateTimeField ustawiany automatycznie przy tworzeniu – <code>auto_now_add=True</code>).', 'Create a <code>Zamowienie</code> model in the <code>sklep</code> app with the fields: <code>klient</code> (text up to 100 characters), <code>kwota</code> (Decimal, 10 digits, 2 after the point), <code>oplacone</code> (boolean, false by default), <code>data</code> (a DateTimeField set automatically on creation – <code>auto_now_add=True</code>).'),
          { 'sklep/models.py': 'from django.db import models\n' },
          { 'sklep/models.py': c`from django.db import models


class Zamowienie(models.Model):
    klient = models.CharField(max_length=100)
    kwota = models.DecimalField(max_digits=10, decimal_places=2)
    oplacone = models.BooleanField(default=False)
    data = models.DateTimeField(auto_now_add=True)
` },
          c`from decimal import Decimal
from django.db import models
from sklep.models import Zamowienie
f = Zamowienie._meta.get_field
assert isinstance(f('klient'), models.CharField) and f('klient').max_length == 100, 'klient: CharField(max_length=100)'
k = f('kwota')
assert isinstance(k, models.DecimalField) and k.max_digits == 10 and k.decimal_places == 2, 'kwota: DecimalField(max_digits=10, decimal_places=2)'
assert isinstance(f('oplacone'), models.BooleanField) and f('oplacone').default is False, 'oplacone: BooleanField(default=False)'
assert isinstance(f('data'), models.DateTimeField) and f('data').auto_now_add, 'data: DateTimeField(auto_now_add=True)'
z = Zamowienie.objects.create(klient='Kapi', kwota=Decimal('19.99'))
assert z.data is not None and z.oplacone is False`, T('Cztery pola: CharField, DecimalField, BooleanField(default=False), DateTimeField(auto_now_add=True).', 'Four fields: CharField, DecimalField, BooleanField(default=False), DateTimeField(auto_now_add=True).'), { base: APP('sklep', VIEWS(''), URLS()) }),
        QZ(3, T('Kiedy użyć <code>null=True</code> dla pola tekstowego CharField?', 'When should you use <code>null=True</code> for a CharField text field?'), [T('Prawie nigdy – Django zaleca pusty napis (blank=True), by nie mieć dwóch „pustych” wartości', 'Almost never – Django recommends an empty string (blank=True) to avoid two “empty” values'), T('Zawsze, gdy pole nie jest obowiązkowe', 'Always, when the field is optional'), T('Zawsze razem z max_length', 'Always together with max_length'), T('Tylko w MySQL', 'Only in MySQL')], T('Przy null=True pusty tekst mógłby być i NULL, i \'\' – wyszukiwanie robi się kłopotliwe. Wyjątek: unique z pustymi wartościami.', 'With null=True an empty text could be both NULL and \'\' – queries get awkward. Exception: unique with empty values.')),
        QZ(3, T('Co się stanie przy <code>Pacjent.objects.create(...)</code> z PESEL-em, który już jest w bazie (pole unique)?', 'What happens on <code>Pacjent.objects.create(...)</code> with a PESEL already in the database (a unique field)?'), [T('Baza zgłosi IntegrityError i wiersz nie zostanie zapisany', 'The database raises IntegrityError and the row is not saved'), T('Stary wiersz zostanie nadpisany', 'The old row is overwritten'), T('Zapisze się drugi wiersz', 'A second row is saved'), T('Django zmieni PESEL na unikalny', 'Django changes the PESEL to a unique one')], T('Ograniczenie UNIQUE pilnuje baza; w formularzach Django sprawdzi to wcześniej i pokaże komunikat.', 'The UNIQUE constraint is enforced by the database; Django forms check it earlier and show a message.')),
      ],
    },
    {
      id: 'migracje', title: T('Migracje i baza danych', 'Migrations and the database'),
      theory: T(`<p>Model to tylko opis w Pythonie. Aby baza miała tabele, robisz <b>migracje</b> – pliki opisujące zmiany struktury:</p>
${PRE(`python manage.py makemigrations          # tworzy przychodnia/migrations/0001_initial.py
python manage.py migrate                 # wykonuje migracje → tworzy tabele
python manage.py showmigrations          # [X] wykonane, [ ] czekające
python manage.py sqlmigrate przychodnia 0001   # pokazuje SQL migracji`)}
<ul><li>Każda zmiana modelu (nowe pole, zmiana typu) = <code>makemigrations</code> + <code>migrate</code>. Pliki migracji trzymasz w repozytorium.</li>
<li>Nowe pole w tabeli z danymi potrzebuje <code>default</code> albo <code>null=True</code> – inaczej makemigrations zapyta, co wpisać w istniejące wiersze.</li>
<li>Tabela nazywa się <code>aplikacja_model</code>, np. <code>przychodnia_pacjent</code>.</li>
<li>Błąd <code>no such table</code> oznacza zwykle, że zapomniano o migrate.</li></ul>
<p>Połączenie z bazą ustawia <code>DATABASES</code> w settings.py. Domyślnie SQLite (plik), na produkcji często MySQL/MariaDB lub PostgreSQL:</p>
${PRE(`DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.mysql',
        'NAME': 'przychodnia',
        'USER': 'kapi',
        'PASSWORD': '...',
        'HOST': 'localhost',
        'PORT': '3306',
    }
}`)}`,
      `<p>A model is only a description in Python. For the database to have tables, you make <b>migrations</b> – files describing structure changes:</p>
${PRE(`python manage.py makemigrations          # creates przychodnia/migrations/0001_initial.py
python manage.py migrate                 # runs migrations → creates tables
python manage.py showmigrations          # [X] applied, [ ] pending
python manage.py sqlmigrate przychodnia 0001   # shows the migration SQL`)}
<ul><li>Every model change (new field, type change) = <code>makemigrations</code> + <code>migrate</code>. Keep migration files in the repository.</li>
<li>A new field in a table with data needs <code>default</code> or <code>null=True</code> – otherwise makemigrations asks what to put in the existing rows.</li>
<li>The table is called <code>app_model</code>, e.g. <code>przychodnia_pacjent</code>.</li>
<li>The <code>no such table</code> error usually means migrate was forgotten.</li></ul>
<p>The database connection is set by <code>DATABASES</code> in settings.py. SQLite (a file) by default, in production often MySQL/MariaDB or PostgreSQL:</p>
${PRE(`DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.mysql',
        'NAME': 'przychodnia',
        'USER': 'kapi',
        'PASSWORD': '...',
        'HOST': 'localhost',
        'PORT': '3306',
    }
}`)}`),
      ex: [EX(M7, T('makemigrations, migrate i SQL migracji – w terminalu.', 'makemigrations, migrate and the migration SQL – in the terminal.'), { cmd: ['python manage.py makemigrations', 'python manage.py migrate', 'python manage.py showmigrations przychodnia', 'python manage.py sqlmigrate przychodnia 0001'], req: [] })],
      tasks: [
        QZ(1, T('Które polecenie tworzy pliki migracji na podstawie zmian w modelach?', 'Which command creates migration files from model changes?'), ['python manage.py makemigrations', 'python manage.py migrate', 'python manage.py runserver', 'python manage.py startapp'], T('makemigrations – tworzy plik; migrate – wykonuje go na bazie.', 'makemigrations – creates the file; migrate – runs it on the database.')),
        QZ(1, T('Co robi <code>python manage.py migrate</code>?', 'What does <code>python manage.py migrate</code> do?'), [T('Wykonuje czekające migracje – tworzy i zmienia tabele w bazie', 'Runs pending migrations – creates and changes tables in the database'), T('Tworzy nowe pliki migracji', 'Creates new migration files'), T('Usuwa bazę danych', 'Deletes the database'), T('Przenosi projekt na serwer', 'Moves the project to a server')], T('Po migrate tabela istnieje i można zapisywać dane.', 'After migrate the table exists and data can be saved.')),
        QZ(1, T('Jak będzie się nazywać tabela modelu <code>Pacjent</code> z aplikacji <code>przychodnia</code>?', 'What is the table of the <code>Pacjent</code> model from the <code>przychodnia</code> app called?'), ['przychodnia_pacjent', 'Pacjent', 'pacjenci', 'przychodnia.Pacjent'], T('Domyślnie: nazwa aplikacji + _ + nazwa modelu małymi literami.', 'By default: app name + _ + model name in lowercase.')),
        QZ(1, T('Gdzie w projekcie ustawia się, z jaką bazą łączy się Django?', 'Where in the project do you set which database Django connects to?'), [T('W DATABASES w settings.py', 'In DATABASES in settings.py'), T('W models.py', 'In models.py'), T('W urls.py', 'In urls.py'), T('W pliku db.sqlite3', 'In the db.sqlite3 file')], T('<code>ENGINE</code> wybiera silnik (sqlite3, mysql, postgresql), reszta to dane połączenia.', '<code>ENGINE</code> picks the engine (sqlite3, mysql, postgresql), the rest is connection data.')),
        QZ(1, T('Strona pokazuje błąd <code>OperationalError: no such table: przychodnia_pacjent</code>. Co najpewniej pominięto?', 'The page shows <code>OperationalError: no such table: przychodnia_pacjent</code>. What was most likely skipped?'), [T('makemigrations i migrate', 'makemigrations and migrate'), T('runserver', 'runserver'), T('collectstatic', 'collectstatic'), T('createsuperuser', 'createsuperuser')], T('Model istnieje w Pythonie, ale tabeli w bazie jeszcze nie ma.', 'The model exists in Python, but the table is not in the database yet.')),
        QZ(2, T('Co pokazuje <code>python manage.py showmigrations</code> znakami <code>[X]</code> i <code>[ ]</code>?', 'What does <code>python manage.py showmigrations</code> show with <code>[X]</code> and <code>[ ]</code>?'), [T('[X] – migracja wykonana, [ ] – czeka na migrate', '[X] – migration applied, [ ] – waiting for migrate'), T('[X] – migracja z błędem', '[X] – a failed migration'), T('[X] – migracja usunięta', '[X] – a deleted migration'), T('[ ] – migracja pusta', '[ ] – an empty migration')], T('Django zapisuje wykonane migracje w tabeli <code>django_migrations</code>.', 'Django records applied migrations in the <code>django_migrations</code> table.')),
        QZ(2, T('Co pokaże <code>python manage.py sqlmigrate przychodnia 0001</code>?', 'What does <code>python manage.py sqlmigrate przychodnia 0001</code> show?'), [T('Polecenia SQL (np. CREATE TABLE), które wykona ta migracja', 'The SQL commands (e.g. CREATE TABLE) this migration will run'), T('Dane z tabeli', 'The table data'), T('Listę modeli', 'A list of models'), T('Wykona migrację', 'It runs the migration')], T('To podgląd – nic nie zmienia w bazie.', 'It is a preview – it changes nothing in the database.')),
        FILL(2, T('Uzupełnij DATABASES dla bazy MySQL o nazwie <code>przychodnia</code>.', 'Complete DATABASES for a MySQL database named <code>przychodnia</code>.'), c`DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.___',
        '___': 'przychodnia',
        'USER': 'kapi',
        'PASSWORD': 'tajne',
        'HOST': 'localhost',
        'PORT': '3306',
    }
}
print(DATABASES['default']['ENGINE'], DATABASES['default']['NAME'])
`, ['mysql', 'NAME'], T('Silnik <code>django.db.backends.mysql</code>, nazwa bazy w kluczu <code>NAME</code>.', 'The engine <code>django.db.backends.mysql</code>, the database name in the <code>NAME</code> key.'), { expect: 'django.db.backends.mysql przychodnia' }),
        QZ(2, T('Dodajesz do modelu z danymi pole <code>telefon = models.CharField(max_length=15)</code>. Co zrobi makemigrations?', 'You add the field <code>telefon = models.CharField(max_length=15)</code> to a model that has data. What will makemigrations do?'), [T('Zapyta o wartość domyślną dla istniejących wierszy', 'Ask for a default value for existing rows'), T('Usunie istniejące wiersze', 'Delete existing rows'), T('Zgłosi błąd i nic nie zrobi', 'Raise an error and do nothing'), T('Wpisze NULL bez pytania', 'Put NULL without asking')], T('Dodaj <code>default=\'\'</code> albo <code>blank=True, default=\'\'</code>, aby uniknąć pytania.', 'Add <code>default=\'\'</code> or <code>blank=True, default=\'\'</code> to avoid the question.')),
        QZ(2, T('Kolega zmienił models.py i wysłał kod bez plików z katalogu <code>migrations</code>. Co się stanie u Ciebie?', 'A colleague changed models.py and pushed the code without the files from the <code>migrations</code> folder. What happens on your side?'), [T('Struktura bazy nie będzie pasować do modeli, dopóki ktoś nie zrobi migracji', 'The database structure will not match the models until someone makes migrations'), T('Django samo zaktualizuje bazę', 'Django updates the database itself'), T('Nic – migracje są niepotrzebne', 'Nothing – migrations are unnecessary'), T('Baza zostanie usunięta', 'The database is deleted')], T('Migracje to część kodu – trzymaj je w repozytorium razem z modelami.', 'Migrations are part of the code – keep them in the repository with the models.')),
        QZ(3, T('Jaki SQL wygeneruje migracja dla pola <code>imie = models.CharField(max_length=50)</code> w SQLite?', 'What SQL does a migration generate for the field <code>imie = models.CharField(max_length=50)</code> in SQLite?'), ['"imie" varchar(50) NOT NULL', '"imie" text NULL', '"imie" char(50) DEFAULT \'\'', '"imie" string(50)'], T('Bez null=True kolumna jest NOT NULL; CharField to varchar(max_length).', 'Without null=True the column is NOT NULL; CharField is varchar(max_length).')),
        QZ(3, T('Chcesz cofnąć ostatnią migrację <code>0003</code> aplikacji przychodnia. Które polecenie?', 'You want to undo the last migration <code>0003</code> of the przychodnia app. Which command?'), ['python manage.py migrate przychodnia 0002', 'python manage.py makemigrations --undo', 'python manage.py migrate --delete 0003', 'python manage.py flush'], T('migrate z numerem wcześniejszej migracji przywraca bazę do tego stanu.', 'migrate with an earlier migration number brings the database back to that state.')),
        QZ(3, T('Dlaczego nie wpisuje się hasła do bazy produkcyjnej wprost w settings.py w repozytorium?', 'Why do you not write the production database password directly in settings.py in the repository?'), [T('Każdy z dostępem do kodu poznałby hasło – czyta się je ze zmiennej środowiskowej', 'Anyone with code access would know it – read it from an environment variable'), T('Bo Django nie obsługuje haseł w settings.py', 'Because Django does not support passwords in settings.py'), T('Bo hasło spowalnia połączenie', 'Because the password slows the connection'), T('Bo MySQL nie wymaga hasła', 'Because MySQL does not need a password')], T('Np. <code>\'PASSWORD\': os.environ[\'DB_PASSWORD\']</code> – więcej w dziale 14.', 'E.g. <code>\'PASSWORD\': os.environ[\'DB_PASSWORD\']</code> – more in chapter 14.')),
      ],
    },
    {
      id: 'metody', title: T('Metody, __str__ i Meta', 'Methods, __str__ and Meta'),
      theory: T(`<p>Model to klasa, więc może mieć <b>metody</b> z logiką dotyczącą jednego rekordu. Najważniejsze są <code>__str__</code> i klasa <code>Meta</code>:</p>
${PRE(`class Produkt(models.Model):
    KATEGORIE = [('nap', 'Napoje'), ('pie', 'Pieczywo'), ('nab', 'Nabiał')]
    nazwa = models.CharField('nazwa produktu', max_length=100)   # verbose_name
    kategoria = models.CharField(max_length=3, choices=KATEGORIE, default='nap')
    cena = models.DecimalField(max_digits=8, decimal_places=2)
    vat = models.IntegerField(default=23)

    class Meta:
        ordering = ['nazwa']              # domyślne sortowanie zapytań
        verbose_name = 'produkt'
        verbose_name_plural = 'produkty'

    def __str__(self):                    # tekst obiektu (admin, szablony, print)
        return f'{self.nazwa} ({self.cena} zł)'

    def cena_brutto(self):
        return round(self.cena * (100 + self.vat) / 100, 2)

    def get_absolute_url(self):
        return reverse('produkt', args=[self.pk])`)}
<ul><li>Bez <code>__str__</code> obiekt wyświetla się jako „Produkt object (1)”.</li>
<li><code>choices</code> zapisuje w bazie krótki kod (<code>'pie'</code>), a <code>get_kategoria_display()</code> zwraca etykietę („Pieczywo”).</li>
<li><code>ordering</code> z minusem (<code>['-cena']</code>) sortuje malejąco. Inne opcje Meta: <code>db_table</code>, <code>unique_together</code>, <code>permissions</code>.</li></ul>`,
      `<p>A model is a class, so it can have <b>methods</b> with logic about one record. The most important are <code>__str__</code> and the <code>Meta</code> class:</p>
${PRE(`class Produkt(models.Model):
    KATEGORIE = [('nap', 'Napoje'), ('pie', 'Pieczywo'), ('nab', 'Nabiał')]
    nazwa = models.CharField('nazwa produktu', max_length=100)   # verbose_name
    kategoria = models.CharField(max_length=3, choices=KATEGORIE, default='nap')
    cena = models.DecimalField(max_digits=8, decimal_places=2)
    vat = models.IntegerField(default=23)

    class Meta:
        ordering = ['nazwa']              # default query ordering
        verbose_name = 'produkt'
        verbose_name_plural = 'produkty'

    def __str__(self):                    # the object’s text (admin, templates, print)
        return f'{self.nazwa} ({self.cena} zł)'

    def cena_brutto(self):
        return round(self.cena * (100 + self.vat) / 100, 2)

    def get_absolute_url(self):
        return reverse('produkt', args=[self.pk])`)}
<ul><li>Without <code>__str__</code> an object shows as “Produkt object (1)”.</li>
<li><code>choices</code> stores a short code in the database (<code>'pie'</code>), and <code>get_kategoria_display()</code> returns the label (“Pieczywo”).</li>
<li><code>ordering</code> with a minus (<code>['-cena']</code>) sorts descending. Other Meta options: <code>db_table</code>, <code>unique_together</code>, <code>permissions</code>.</li></ul>`),
      ex: [EX(M7S, T('__str__, ordering i choices w akcji.', '__str__, ordering and choices in action.'), { req: ['/', '/produkt/2/'], db: M7S_DB })],
      tasks: [
        RESP(1, M7S, '/', ['200 Chleb (5.50 zł), Mleko (3.20 zł), Woda (2.00 zł)', '200 Woda (2.00 zł), Chleb (5.50 zł), Mleko (3.20 zł)', '200 Produkt object (1), Produkt object (2), Produkt object (3)', '200 Chleb, Mleko, Woda'], T('<code>ordering = [\'nazwa\']</code> sortuje alfabetycznie, a <code>__str__</code> dodaje cenę.', '<code>ordering = [\'nazwa\']</code> sorts alphabetically, and <code>__str__</code> adds the price.'), { db: M7S_DB }),
        QZ(1, T('Jak wyświetli się obiekt modelu bez metody <code>__str__</code>?', 'How is a model object shown without a <code>__str__</code> method?'), ['Produkt object (1)', T('Wartość pierwszego pola', 'The first field value'), T('Pusty napis', 'An empty string'), T('Błąd', 'An error')], T('Domyślny tekst to nazwa modelu i klucz główny.', 'The default text is the model name and the primary key.')),
        QZ(1, T('Do czego służy <code>ordering</code> w klasie Meta?', 'What is <code>ordering</code> in the Meta class for?'), [T('Ustala domyślną kolejność rekordów w zapytaniach', 'Sets the default record order in queries'), T('Ustala kolejność kolumn w tabeli', 'Sets the column order in the table'), T('Numeruje rekordy', 'Numbers the records'), T('Sortuje pola w formularzu', 'Sorts the fields in a form')], T('Każde <code>Produkt.objects.all()</code> będzie posortowane, chyba że użyjesz order_by.', 'Every <code>Produkt.objects.all()</code> is sorted unless you use order_by.')),
        RESP(1, M7S, '/produkt/2/', ['200 Chleb: Pieczywo, brutto 5.78 zł', '200 Chleb: pie, brutto 5.78 zł', '200 Chleb: Pieczywo, brutto 5.50 zł', '404'], T('<code>get_kategoria_display()</code> daje etykietę z choices, a <code>cena_brutto()</code> dolicza 5% VAT: 5.50 · 1.05 = 5.775 → 5.78.', '<code>get_kategoria_display()</code> gives the choices label, and <code>cena_brutto()</code> adds 5% VAT: 5.50 · 1.05 = 5.775 → 5.78.'), { db: M7S_DB }),
        QZ(1, T('Co zapisuje się w bazie dla pola z <code>choices=[(\'pie\', \'Pieczywo\')]</code>?', 'What is stored in the database for a field with <code>choices=[(\'pie\', \'Pieczywo\')]</code>?'), [T('Kod „pie”', 'The code “pie”'), T('Etykieta „Pieczywo”', 'The label “Pieczywo”'), T('Oba teksty', 'Both texts'), T('Numer pozycji na liście', 'The position number in the list')], T('Pierwszy element pary trafia do bazy, drugi jest dla ludzi.', 'The first item of the pair goes to the database, the second is for people.')),
        FILL(2, T('Uzupełnij model tak, by produkty były domyślnie sortowane od najdroższego.', 'Fill in the model so products are sorted from the most expensive by default.'), { 'sklep/models.py': M7S_MODEL.replace("        ordering = ['nazwa']", "        ___ = ['___']") }, ['ordering', '-cena'], T('Minus przed nazwą pola oznacza kolejność malejącą.', 'A minus before the field name means descending order.'), { base: M7S, db: M7S_DB, check: c`assertContains(client.get('/'), 'Chleb (5.50 zł), Mleko (3.20 zł), Woda (2.00 zł)')` }),
        RESP(2, M7S, '/produkt/9/', ['404', '200 Brak produktu', '500', '200'], T('<code>get_object_or_404</code> zwraca 404, gdy nie ma produktu o pk=9.', '<code>get_object_or_404</code> returns 404 when there is no product with pk=9.'), { db: M7S_DB }),
        BUG(2, { 'sklep/models.py': M7S_MODEL.replace("        return f'{self.nazwa} ({self.cena} zł)'", "        print(f'{self.nazwa} ({self.cena} zł)')") }, 21, "        return f'{self.nazwa} ({self.cena} zł)'", T('<code>__str__</code> musi <b>zwracać</b> napis (return), a nie go wypisywać – inaczej zwraca None i Python zgłasza TypeError.', '<code>__str__</code> must <b>return</b> a string, not print it – otherwise it returns None and Python raises a TypeError.'), { base: M7S, db: M7S_DB, cause: true }),
        BUG(2, { 'sklep/views.py': M7S_VIEWS.replace('{p.get_kategoria_display()}', '{p.kategoria}') }, 11, "    return HttpResponse(f'{p.nazwa}: {p.get_kategoria_display()}, brutto {p.cena_brutto()} zł')", T('<code>p.kategoria</code> to kod z bazy („pie”). Etykietę dla ludzi daje <code>get_kategoria_display()</code>.', '<code>p.kategoria</code> is the database code (“pie”). The human label comes from <code>get_kategoria_display()</code>.'), { base: M7S, db: M7S_DB, noerr: true, check: c`assertContains(client.get('/produkt/2/'), 'Pieczywo')` }),
        DJ(2, T('Dodaj do modelu <code>Pacjent</code> metodę <code>__str__</code> zwracającą „Nazwisko Imię”, np. „Nowak Anna”, oraz Meta z sortowaniem po nazwisku.', 'Add a <code>__str__</code> method to the <code>Pacjent</code> model returning “Last First”, e.g. “Nowak Anna”, and Meta sorting by last name.'),
          { 'przychodnia/models.py': M7_MODEL },
          { 'przychodnia/models.py': M7_MODEL + c`
    class Meta:
        ordering = ['nazwisko']

    def __str__(self):
        return f'{self.nazwisko} {self.imie}'
` },
          c`from przychodnia.models import Pacjent
assert [str(p) for p in Pacjent.objects.all()] == ['Kowalski Jan', 'Nowak Anna'], [str(p) for p in Pacjent.objects.all()]`, T('<code>class Meta: ordering = [\'nazwisko\']</code> i <code>def __str__(self): return f\'{self.nazwisko} {self.imie}\'</code>.', '<code>class Meta: ordering = [\'nazwisko\']</code> and <code>def __str__(self): return f\'{self.nazwisko} {self.imie}\'</code>.'), { base: M7, db: M7_DB }),
        DJ(3, T('Dodaj do modelu <code>Pacjent</code> metodę <code>wiek()</code> zwracającą pełne lata na dzień <code>timezone.localdate()</code> (dziś w aplikacji to 14.03.2026) oraz właściwość <code>@property pelne_imie</code>. Widok <code>lista</code> ma wypisywać „Anna Nowak (36)”.', 'Add a <code>wiek()</code> method to the <code>Pacjent</code> model returning full years as of <code>timezone.localdate()</code> (today in the app is 14.03.2026) and a <code>@property pelne_imie</code>. The <code>lista</code> view must print “Anna Nowak (36)”.'),
          { 'przychodnia/models.py': M7_MODEL, 'przychodnia/views.py': M7_VIEWS },
          { 'przychodnia/models.py': M7_MODEL.replace('from django.db import models', 'from django.db import models\nfrom django.utils import timezone') + c`
    @property
    def pelne_imie(self):
        return f'{self.imie} {self.nazwisko}'

    def wiek(self):
        d = timezone.localdate()
        b = self.data_urodzenia
        return d.year - b.year - ((d.month, d.day) < (b.month, b.day))
`, 'przychodnia/views.py': M7_VIEWS.replace("[f'{p.imie} {p.nazwisko}' for", "[f'{p.pelne_imie} ({p.wiek()})' for") },
          c`assertContains(client.get('/'), 'Anna Nowak (36) | Jan Kowalski (40)')
import datetime
from przychodnia.models import Pacjent
p = Pacjent(imie='Ola', nazwisko='Lis', pesel='x', data_urodzenia=datetime.date(2000, 3, 15))
assert p.wiek() == 25, f'urodzona 15.03.2000 ma 14.03.2026 jeszcze 25 lat, a wiek() = {p.wiek()}'
p.data_urodzenia = datetime.date(2000, 3, 14)
assert p.wiek() == 26, 'w dniu urodzin wiek rośnie'
assert p.pelne_imie == 'Ola Lis', 'pelne_imie jako @property'`, T('Odejmij lata i odejmij 1, gdy urodziny jeszcze nie minęły: <code>(d.month, d.day) &lt; (b.month, b.day)</code>.', 'Subtract the years and subtract 1 if the birthday has not passed yet: <code>(d.month, d.day) &lt; (b.month, b.day)</code>.'), { base: M7, db: M7_DB }),
        DJ(3, T('Do modelu <code>Pacjent</code> dodaj pole <code>grupa_krwi</code> z wyborem: <code>A</code>, <code>B</code>, <code>AB</code>, <code>0</code> (etykiety „A”, „B”, „AB”, „0”, max 2 znaki, może być puste). Ustaw w Meta <code>verbose_name = \'pacjent\'</code> i <code>verbose_name_plural = \'pacjenci\'</code>.', 'Add a <code>grupa_krwi</code> field to the <code>Pacjent</code> model with choices: <code>A</code>, <code>B</code>, <code>AB</code>, <code>0</code> (labels “A”, “B”, “AB”, “0”, max 2 characters, may be empty). Set <code>verbose_name = \'pacjent\'</code> and <code>verbose_name_plural = \'pacjenci\'</code> in Meta.'),
          { 'przychodnia/models.py': M7_MODEL },
          { 'przychodnia/models.py': M7_MODEL + c`    grupa_krwi = models.CharField(max_length=2, blank=True, choices=[('A', 'A'), ('B', 'B'), ('AB', 'AB'), ('0', '0')])

    class Meta:
        verbose_name = 'pacjent'
        verbose_name_plural = 'pacjenci'
` },
          c`from przychodnia.models import Pacjent
f = Pacjent._meta.get_field('grupa_krwi')
assert f.max_length == 2 and f.blank, 'grupa_krwi: max_length=2, blank=True'
assert [k for k, _ in f.choices] == ['A', 'B', 'AB', '0'], f'choices: {f.choices}'
assert str(Pacjent._meta.verbose_name_plural) == 'pacjenci', 'verbose_name_plural'
assert str(Pacjent._meta.verbose_name) == 'pacjent'
from django.core.exceptions import ValidationError
import datetime
p = Pacjent(imie='A', nazwisko='B', pesel='9', data_urodzenia=datetime.date(2000, 1, 1), grupa_krwi='C')
try:
    p.full_clean()
    raise AssertionError('grupa C nie powinna przejść walidacji')
except ValidationError:
    pass`, T('<code>choices=[(\'A\', \'A\'), (\'B\', \'B\'), (\'AB\', \'AB\'), (\'0\', \'0\')]</code> i klasa Meta z dwiema nazwami.', '<code>choices=[(\'A\', \'A\'), (\'B\', \'B\'), (\'AB\', \'AB\'), (\'0\', \'0\')]</code> and a Meta class with two names.'), { base: M7 }),
        RESP(3, Object.assign({}, M7S, { 'sklep/models.py': M7S_MODEL.replace("ordering = ['nazwa']", "ordering = ['kategoria', '-cena']") }), '/', ['200 Mleko (3.20 zł), Woda (2.00 zł), Chleb (5.50 zł)', '200 Woda (2.00 zł), Chleb (5.50 zł), Mleko (3.20 zł)', '200 Chleb (5.50 zł), Mleko (3.20 zł), Woda (2.00 zł)', '200 Mleko (3.20 zł), Chleb (5.50 zł), Woda (2.00 zł)'], T('Sortowanie idzie po kodach z bazy: nab &lt; nap &lt; pie (a nie po etykietach). Przy równej kategorii decydowałaby cena malejąco.', 'Sorting uses the database codes: nab &lt; nap &lt; pie (not the labels). With equal categories the descending price would decide.'), { db: M7S_DB }),
        QZ(3, T('Po co modelowi metoda <code>get_absolute_url</code>?', 'Why does a model need a <code>get_absolute_url</code> method?'), [T('Zwraca adres strony obiektu – używają jej admin („Zobacz na stronie”), redirect(obiekt) i szablony', 'It returns the object’s page address – used by the admin (“View on site”), redirect(object) and templates'), T('Zwraca adres pliku bazy', 'It returns the database file address'), T('Jest wymagana przez migracje', 'It is required by migrations'), T('Tworzy nowy adres w urls.py', 'It creates a new address in urls.py')], T('<code>redirect(produkt)</code> przekieruje na <code>produkt.get_absolute_url()</code>.', '<code>redirect(produkt)</code> redirects to <code>produkt.get_absolute_url()</code>.')),
      ],
    },
  ],
});
