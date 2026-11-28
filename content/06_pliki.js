// Dział 6: Pliki – static, upload (request.FILES, FileField, MEDIA), odczyt/zapis plików, CSV, FileResponse
const P6_CSS = c`body { font-family: sans-serif; }
h1 { color: teal; }
`;
const P6_TPL = c`{% load static %}
<!DOCTYPE html>
<html>
<head>
  <link rel="stylesheet" href="{% static 'sklep/style.css' %}">
</head>
<body>
  <img src="{% static 'sklep/logo.svg' %}" alt="logo">
  <h1>Sklep Kapi</h1>
</body>
</html>
`;
const P6_LOGO = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><circle cx="20" cy="20" r="18" fill="#c58b4e"/></svg>\n';
const P6 = APP('sklep', c`from django.shortcuts import render


def start(request):
    return render(request, 'sklep/start.html')
`, URLS("path('', views.start)"), {
  'sklep/templates/sklep/start.html': P6_TPL,
  'sklep/static/sklep/style.css': P6_CSS,
  'sklep/static/sklep/logo.svg': P6_LOGO,
});

const P6U_VIEWS = c`from django.http import HttpResponse
from django.shortcuts import render


def wyslij(request):
    if request.method == 'POST':
        plik = request.FILES['dokument']
        return HttpResponse(f'Odebrano {plik.name} ({plik.size} B)')
    return render(request, 'sklep/wyslij.html')
`;
const P6U_TPL = c`<form method="post" enctype="multipart/form-data">
  {% csrf_token %}
  <input type="file" name="dokument">
  <button>Wyślij</button>
</form>
`;
const P6U = APP('sklep', P6U_VIEWS, URLS("path('wyslij/', views.wyslij)"), { 'sklep/templates/sklep/wyslij.html': P6U_TPL });
const UPL = c`from django.core.files.uploadedfile import SimpleUploadedFile
`;

const P6F_VIEWS = c`import csv

from django.conf import settings
from django.http import HttpResponse, FileResponse

DANE = settings.BASE_DIR / 'dane'


def cennik(request):
    with open(DANE / 'cennik.txt', encoding='utf-8') as f:
        wiersze = f.read().splitlines()
    return HttpResponse('<br>'.join(wiersze))


def raport(request):
    odp = HttpResponse(content_type='text/csv')
    odp['Content-Disposition'] = 'attachment; filename="raport.csv"'
    w = csv.writer(odp)
    w.writerow(['produkt', 'sztuk'])
    w.writerow(['kawa', 12])
    w.writerow(['herbata', 5])
    return odp


def pobierz(request):
    return FileResponse(open(DANE / 'cennik.txt', 'rb'), as_attachment=True)
`;
const P6F = APP('sklep', P6F_VIEWS, URLS("path('cennik/', views.cennik)", "path('raport/', views.raport)", "path('pobierz/', views.pobierz)"), {
  'dane/cennik.txt': 'kawa 18 zł\nherbata 12 zł\nkakao 15 zł\n',
});

CH({
  id: '06', icon: { informatyk: '💾', lekarz: '🗂️', sprzedawca: '📦' },
  name: { neutral: T('Pliki', 'Files'), informatyk: T('Dyski i pliki', 'Disks and files'), lekarz: T('Archiwum dokumentacji', 'Records archive'), sprzedawca: T('Magazyn plików', 'File warehouse') },
  topic: T('Pliki statyczne ({% static %}, STATIC_URL, collectstatic), przesyłanie plików (enctype, request.FILES, FileField, MEDIA_ROOT/MEDIA_URL), odczyt i zapis plików, CSV, FileResponse', 'Static files ({% static %}, STATIC_URL, collectstatic), file uploads (enctype, request.FILES, FileField, MEDIA_ROOT/MEDIA_URL), reading and writing files, CSV, FileResponse'),
  outcomes: T('Obsługuje pliki w aplikacji internetowej: dołącza CSS i obrazy, przyjmuje pliki od użytkownika, czyta i zapisuje pliki na serwerze oraz udostępnia je do pobrania.', 'Handles files in a web app: attaches CSS and images, accepts files from users, reads and writes files on the server and offers them for download.'),
  lessons: [
    {
      id: 'static', title: T('Pliki statyczne', 'Static files'),
      theory: T(`<p><b>Pliki statyczne</b> to CSS, JavaScript i obrazy, które są takie same dla wszystkich. Trzymasz je w katalogu <code>static</code> aplikacji – z podkatalogiem o nazwie aplikacji, jak szablony:</p>
${PRE(`sklep/
  static/sklep/style.css
  static/sklep/logo.svg
  templates/sklep/start.html

<!-- start.html -->
{% load static %}                                     ← wczytuje tag static
<link rel="stylesheet" href="{% static 'sklep/style.css' %}">
<img src="{% static 'sklep/logo.svg' %}" alt="logo">  → /static/sklep/logo.svg`)}
<ul><li><code>STATIC_URL = 'static/'</code> w settings.py ustala prefiks adresu. Tag <code>{% static %}</code> skleja go z nazwą pliku – nie wpisuj <code>/static/</code> ręcznie.</li>
<li>Przy <code>DEBUG = True</code> serwer <code>runserver</code> sam serwuje te pliki (aplikacja <code>django.contrib.staticfiles</code>).</li>
<li>Na produkcji <code>python manage.py collectstatic</code> kopiuje wszystkie pliki do <code>STATIC_ROOT</code>, a serwuje je serwer WWW (np. nginx). Wspólne pliki projektu podajesz w <code>STATICFILES_DIRS</code>.</li></ul>`,
      `<p><b>Static files</b> are CSS, JavaScript and images that are the same for everyone. You keep them in the app’s <code>static</code> folder – with a subfolder named after the app, like templates:</p>
${PRE(`sklep/
  static/sklep/style.css
  static/sklep/logo.svg
  templates/sklep/start.html

<!-- start.html -->
{% load static %}                                     ← loads the static tag
<link rel="stylesheet" href="{% static 'sklep/style.css' %}">
<img src="{% static 'sklep/logo.svg' %}" alt="logo">  → /static/sklep/logo.svg`)}
<ul><li><code>STATIC_URL = 'static/'</code> in settings.py sets the address prefix. The <code>{% static %}</code> tag joins it with the file name – do not type <code>/static/</code> by hand.</li>
<li>With <code>DEBUG = True</code>, <code>runserver</code> serves these files itself (the <code>django.contrib.staticfiles</code> app).</li>
<li>In production <code>python manage.py collectstatic</code> copies all files to <code>STATIC_ROOT</code>, and a web server (e.g. nginx) serves them. Shared project files go in <code>STATICFILES_DIRS</code>.</li></ul>`),
      ex: [EX(P6, T('Strona z CSS i logo – w DevTools zobaczysz osobne żądania po pliki statyczne.', 'A page with CSS and a logo – DevTools shows separate requests for static files.'), { req: ['/', '/static/sklep/style.css'] })],
      tasks: [
        QZ(1, T('Który tag trzeba umieścić w szablonie przed użyciem <code>{% static %}</code>?', 'Which tag must be in a template before using <code>{% static %}</code>?'), ['{% load static %}', '{% import static %}', '{% include static %}', '{% use static %}'], T('<code>static</code> to tag z biblioteki, którą wczytuje <code>{% load static %}</code>.', '<code>static</code> is a tag from a library loaded with <code>{% load static %}</code>.')),
        QZ(1, T('Gdzie umieścić plik <code>style.css</code> aplikacji <code>sklep</code>?', 'Where do you put the <code>style.css</code> file of the <code>sklep</code> app?'), ['sklep/static/sklep/style.css', 'sklep/templates/style.css', 'sklep/style.css', 'static.py'], T('Katalog static aplikacji + podkatalog z jej nazwą.', 'The app’s static folder + a subfolder with its name.')),
        RESP(1, P6, '/static/sklep/style.css', ['200 body { font-family: sans-serif; } h1 { color: teal; }', '404', '200 Sklep Kapi', '302'], T('Przy DEBUG=True runserver zwraca zawartość pliku CSS.', 'With DEBUG=True runserver returns the CSS file contents.')),
        QZ(1, T('Co wygeneruje <code>{% static \'sklep/logo.svg\' %}</code> przy <code>STATIC_URL = \'static/\'</code>?', 'What does <code>{% static \'sklep/logo.svg\' %}</code> produce with <code>STATIC_URL = \'static/\'</code>?'), ['/static/sklep/logo.svg', 'sklep/static/sklep/logo.svg', 'static/logo.svg', '/sklep/logo.svg'], T('Prefiks STATIC_URL (z ukośnikiem na początku) + ścieżka pliku.', 'The STATIC_URL prefix (with a leading slash) + the file path.')),
        QZ(1, T('Które pliki są „statyczne”?', 'Which files are “static”?'), [T('CSS, JS i obrazy – takie same dla każdego użytkownika', 'CSS, JS and images – the same for every user'), T('Pliki wysłane przez użytkowników', 'Files uploaded by users'), T('Szablony HTML', 'HTML templates'), T('Baza danych db.sqlite3', 'The db.sqlite3 database')], T('Pliki od użytkowników to „media” – następna lekcja.', 'User files are “media” – next lesson.')),
        RESP(2, P6, '/static/sklep/brak.css', ['404', '200', '500', '302'], T('Nie ma takiego pliku w żadnym katalogu static – 404.', 'There is no such file in any static folder – 404.')),
        BUG(2, { 'sklep/templates/sklep/start.html': P6_TPL.replace('{% load static %}', '{% load statics %}') }, 0, '{% load static %}', T('Biblioteka nazywa się <code>static</code> – Django zgłasza TemplateSyntaxError „is not a registered tag library”.', 'The library is called <code>static</code> – Django raises TemplateSyntaxError “is not a registered tag library”.'), { base: P6 }),
        FILL(2, T('Uzupełnij szablon, by obraz <code>sklep/logo.svg</code> był wczytany przez tag static.', 'Fill in the template so the <code>sklep/logo.svg</code> image is loaded with the static tag.'), { 'sklep/templates/sklep/start.html': c`{% ___ static %}
<img src="{% ___ 'sklep/logo.svg' %}" alt="logo">
` }, ['load', 'static'], T('Najpierw <code>load static</code>, potem tag <code>static</code>.', 'First <code>load static</code>, then the <code>static</code> tag.'), { base: P6, check: c`assertContains(client.get('/'), 'src="/static/sklep/logo.svg"')` }),
        QZ(2, T('Do czego służy <code>python manage.py collectstatic</code>?', 'What is <code>python manage.py collectstatic</code> for?'), [T('Kopiuje pliki statyczne wszystkich aplikacji do STATIC_ROOT na potrzeby produkcji', 'Copies the static files of all apps to STATIC_ROOT for production'), T('Usuwa nieużywane pliki CSS', 'Deletes unused CSS files'), T('Kompresuje obrazy', 'Compresses images'), T('Tworzy katalog static w aplikacji', 'Creates a static folder in the app')], T('Serwer WWW na produkcji serwuje pliki z jednego katalogu – STATIC_ROOT.', 'The production web server serves files from one folder – STATIC_ROOT.')),
        QZ(2, T('Dlaczego lepiej pisać <code>{% static \'sklep/style.css\' %}</code> zamiast <code>/static/sklep/style.css</code>?', 'Why write <code>{% static \'sklep/style.css\' %}</code> instead of <code>/static/sklep/style.css</code>?'), [T('Po zmianie STATIC_URL (np. na serwer CDN) adresy zmienią się same', 'After changing STATIC_URL (e.g. to a CDN) the addresses change by themselves'), T('Bo bez tagu przeglądarka nie wczyta CSS', 'Because without the tag the browser does not load CSS'), T('Bo tag kompresuje plik', 'Because the tag compresses the file'), T('Nie ma różnicy', 'There is no difference')], T('Ta sama zasada co przy {% url %}: adres w jednym miejscu.', 'The same rule as with {% url %}: the address in one place.')),
        DJ(3, T('Dodaj wspólny katalog <code>static</code> w głównym folderze projektu (obok manage.py) z plikiem <code>wspolne.css</code> i dołącz go w szablonie przez tag static. Ustaw <code>STATICFILES_DIRS</code> w settings.py.', 'Add a shared <code>static</code> folder in the project root (next to manage.py) with a <code>wspolne.css</code> file and attach it in the template with the static tag. Set <code>STATICFILES_DIRS</code> in settings.py.'),
          { 'projekt/settings.py': SETTINGS(['sklep']), 'sklep/templates/sklep/start.html': P6_TPL, 'static/wspolne.css': '' },
          { 'projekt/settings.py': SETTINGS(['sklep'], "STATICFILES_DIRS = [BASE_DIR / 'static']\n"), 'sklep/templates/sklep/start.html': P6_TPL.replace("</head>", "  <link rel=\"stylesheet\" href=\"{% static 'wspolne.css' %}\">\n</head>"), 'static/wspolne.css': 'footer { color: gray; }\n' },
          c`assertContains(client.get('/'), 'href="/static/wspolne.css"')
from django.contrib.staticfiles import finders
assert finders.find('wspolne.css'), 'Django nie znajduje wspolne.css – sprawdź STATICFILES_DIRS'
assert read('static/wspolne.css').strip(), 'plik wspolne.css jest pusty'`, T('<code>STATICFILES_DIRS = [BASE_DIR / \'static\']</code> i w szablonie <code>{% static \'wspolne.css\' %}</code>.', '<code>STATICFILES_DIRS = [BASE_DIR / \'static\']</code> and in the template <code>{% static \'wspolne.css\' %}</code>.'), { base: P6 }),
        QZ(3, T('Na produkcji ustawiono <code>DEBUG = False</code> i strona straciła style. Dlaczego?', 'In production <code>DEBUG = False</code> was set and the page lost its styles. Why?'), [T('Django nie serwuje plików statycznych przy DEBUG=False – trzeba collectstatic i serwera WWW', 'Django does not serve static files with DEBUG=False – you need collectstatic and a web server'), T('DEBUG=False wyłącza CSS w szablonach', 'DEBUG=False turns off CSS in templates'), T('Trzeba usunąć {% load static %}', 'You must remove {% load static %}'), T('Przeglądarka blokuje CSS z serwerów produkcyjnych', 'The browser blocks CSS from production servers')], T('Serwowanie static przez runserver jest tylko dla programisty – jest wolne i niebezpieczne.', 'Serving static through runserver is for developers only – it is slow and unsafe.')),
        BUG(3, { 'sklep/templates/sklep/start.html': P6_TPL.replace("{% static 'sklep/style.css' %}", "{% static 'style.css' %}") }, 4, `  <link rel="stylesheet" href="{% static 'sklep/style.css' %}">`, T('Plik leży w <code>static/sklep/</code>, więc ścieżka to <code>sklep/style.css</code>. Strona działa, ale CSS zwraca 404 – sprawdzaj zakładkę Sieć w DevTools.', 'The file is in <code>static/sklep/</code>, so the path is <code>sklep/style.css</code>. The page works, but the CSS returns 404 – check the Network tab in DevTools.'), { base: P6, noerr: true, check: c`assertContains(client.get('/'), '/static/sklep/style.css')
from django.contrib.staticfiles import finders
import re
href = re.search(r'href="/static/([^"]+)"', client.get('/').content.decode()).group(1)
assert finders.find(href), f'brak pliku static: {href}'` }),
      ],
    },
    {
      id: 'upload', title: T('Przesyłanie plików', 'File uploads'),
      theory: T(`<p>Aby wysłać plik, formularz musi mieć <code>method="post"</code> i <code>enctype="multipart/form-data"</code>. Plik trafia do <code>request.FILES</code>, a nie do <code>request.POST</code>:</p>
${PRE(`<form method="post" enctype="multipart/form-data">
  {% csrf_token %}
  <input type="file" name="dokument">
  <button>Wyślij</button>
</form>

def wyslij(request):
    if request.method == 'POST':
        plik = request.FILES['dokument']    # UploadedFile
        plik.name, plik.size, plik.content_type
        dane = plik.read()                   # bajty
        ...`)}
<p>W modelu plik zapisujesz polem <code>FileField</code> (albo <code>ImageField</code> dla obrazów):</p>
${PRE(`# models.py
class Skan(models.Model):
    plik = models.FileField(upload_to='skany/')

# settings.py
MEDIA_ROOT = BASE_DIR / 'media'     # katalog na dysku
MEDIA_URL = 'media/'                # adres w przeglądarce

# projekt/urls.py (tylko przy DEBUG)
urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)`)}
<p>Pliki od użytkowników to <b>media</b>. Nigdy nie ufaj ich nazwie ani typowi – sprawdzaj rozszerzenie i rozmiar.</p>`,
      `<p>To send a file, the form needs <code>method="post"</code> and <code>enctype="multipart/form-data"</code>. The file goes to <code>request.FILES</code>, not to <code>request.POST</code>:</p>
${PRE(`<form method="post" enctype="multipart/form-data">
  {% csrf_token %}
  <input type="file" name="dokument">
  <button>Wyślij</button>
</form>

def wyslij(request):
    if request.method == 'POST':
        plik = request.FILES['dokument']    # UploadedFile
        plik.name, plik.size, plik.content_type
        dane = plik.read()                   # bytes
        ...`)}
<p>In a model you store a file with a <code>FileField</code> (or <code>ImageField</code> for images):</p>
${PRE(`# models.py
class Skan(models.Model):
    plik = models.FileField(upload_to='skany/')

# settings.py
MEDIA_ROOT = BASE_DIR / 'media'     # the folder on disk
MEDIA_URL = 'media/'                # the browser address

# projekt/urls.py (only with DEBUG)
urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)`)}
<p>Files from users are <b>media</b>. Never trust their name or type – check the extension and size.</p>`),
      ex: [EX(P6U, T('Formularz wysyłania pliku – wybierz plik w przeglądarce i wyślij.', 'A file upload form – pick a file in the browser and send it.'), { req: ['/wyslij/'] })],
      tasks: [
        QZ(1, T('Jaki atrybut formularza jest potrzebny do wysłania pliku?', 'Which form attribute is needed to send a file?'), ['enctype="multipart/form-data"', 'type="file"', 'method="get"', 'action="upload"'], T('Bez multipart przeglądarka wyśle tylko nazwę pliku.', 'Without multipart the browser sends only the file name.')),
        QZ(1, T('Gdzie w widoku znajdziesz przesłany plik z pola <code>name="dokument"</code>?', 'Where in the view do you find the uploaded file from the <code>name="dokument"</code> field?'), ["request.FILES['dokument']", "request.POST['dokument']", "request.GET['dokument']", "request.dokument"], T('Pliki są w osobnym słowniku <code>request.FILES</code>.', 'Files are in a separate dict, <code>request.FILES</code>.')),
        QZ(1, T('Jak nazywają się w Django pliki przesłane przez użytkowników?', 'What are files uploaded by users called in Django?'), [T('media (MEDIA_ROOT, MEDIA_URL)', 'media (MEDIA_ROOT, MEDIA_URL)'), T('static (STATIC_ROOT)', 'static (STATIC_ROOT)'), T('templates', 'templates'), T('fixtures', 'fixtures')], T('Static – pliki programisty; media – pliki użytkowników.', 'Static – developer files; media – user files.')),
        QZ(1, T('Które pole modelu przechowuje przesłany plik?', 'Which model field stores an uploaded file?'), ['models.FileField', 'models.CharField', 'models.BinaryField', 'models.FilePathField'], T('FileField zapisuje plik w MEDIA_ROOT, a w bazie trzyma jego ścieżkę.', 'FileField saves the file in MEDIA_ROOT and keeps its path in the database.')),
        QZ(1, T('Co zwraca <code>plik.read()</code> dla przesłanego pliku?', 'What does <code>plik.read()</code> return for an uploaded file?'), [T('Zawartość pliku jako bajty (bytes)', 'The file contents as bytes'), T('Nazwę pliku', 'The file name'), T('Ścieżkę na dysku', 'The path on disk'), T('Liczbę linii', 'The number of lines')], T('Tekst uzyskasz przez <code>plik.read().decode(\'utf-8\')</code>.', 'You get text with <code>plik.read().decode(\'utf-8\')</code>.')),
        FILL(2, T('Uzupełnij formularz tak, by przeglądarka wysłała plik.', 'Fill in the form so the browser sends the file.'), { 'sklep/templates/sklep/wyslij.html': c`<form method="___" enctype="___">
  {% csrf_token %}
  <input type="file" name="dokument">
  <button>Wyślij</button>
</form>
` }, ['post', 'multipart/form-data'], T('Plik wysyłamy metodą POST z kodowaniem multipart.', 'A file is sent with POST and multipart encoding.'), { base: P6U, check: c`r = client.get('/wyslij/')
assertContains(r, 'method="post"')
assertContains(r, 'enctype="multipart/form-data"')` }),
        FILL(2, T('Uzupełnij widok: odczytaj plik z pola <code>dokument</code> i wypisz jego nazwę i rozmiar.', 'Fill in the view: read the file from the <code>dokument</code> field and print its name and size.'), { 'sklep/views.py': P6U_VIEWS.replace("plik = request.FILES['dokument']", "plik = request.___['dokument']").replace('({plik.size} B)', '({plik.___} B)') }, ['FILES', 'size'], T('<code>request.FILES</code>, a rozmiar w bajtach to <code>.size</code>.', '<code>request.FILES</code>, and the size in bytes is <code>.size</code>.'), { base: P6U, check: UPL + c`r = client.post('/wyslij/', {'dokument': SimpleUploadedFile('faktura.pdf', b'12345')})
assertContains(r, 'Odebrano faktura.pdf (5 B)')` }),
        BUG(2, { 'sklep/views.py': P6U_VIEWS.replace("request.FILES['dokument']", "request.POST['dokument']") }, 6, "        plik = request.FILES['dokument']", T('Plik nie trafia do <code>request.POST</code> – stąd MultiValueDictKeyError. Użyj <code>request.FILES</code>.', 'The file does not go into <code>request.POST</code> – hence MultiValueDictKeyError. Use <code>request.FILES</code>.'), { base: P6U, act: UPL + c`client.post('/wyslij/', {'dokument': SimpleUploadedFile('a.txt', b'abc')})` }),
        BUG(2, { 'sklep/templates/sklep/wyslij.html': P6U_TPL.replace('<form method="post" enctype="multipart/form-data">', '<form method="post">') }, 0, '<form method="post" enctype="multipart/form-data">', T('Bez <code>enctype="multipart/form-data"</code> przeglądarka nie wyśle treści pliku, a widok nie znajdzie go w request.FILES.', 'Without <code>enctype="multipart/form-data"</code> the browser does not send the file contents, and the view will not find it in request.FILES.'), { base: P6U, noerr: true, path: '/wyslij/', check: c`assertContains(client.get('/wyslij/'), 'multipart/form-data')` }),
        DJ(2, T('Widok <code>wyslij</code> ma odrzucać pliki większe niż 1000 bajtów: wtedy zwraca status 400 i tekst „Plik za duży”.', 'The <code>wyslij</code> view must reject files larger than 1000 bytes: then it returns status 400 and the text “Plik za duży”.'),
          { 'sklep/views.py': P6U_VIEWS },
          { 'sklep/views.py': P6U_VIEWS.replace("        return HttpResponse(f'Odebrano", "        if plik.size > 1000:\n            return HttpResponse('Plik za duży', status=400)\n        return HttpResponse(f'Odebrano") },
          UPL + c`r = client.post('/wyslij/', {'dokument': SimpleUploadedFile('maly.txt', b'x' * 1000)})
assertContains(r, 'Odebrano maly.txt (1000 B)')
r = client.post('/wyslij/', {'dokument': SimpleUploadedFile('duzy.txt', b'x' * 1001)})
assertContains(r, 'Plik za duży', status_code=400)`, T('<code>if plik.size &gt; 1000: return HttpResponse(\'Plik za duży\', status=400)</code>.', '<code>if plik.size &gt; 1000: return HttpResponse(\'Plik za duży\', status=400)</code>.'), { base: P6U }),
        DJ(3, T('Przyjmuj tylko pliki <code>.pdf</code> (wielkość liter bez znaczenia). Dla innych zwróć status 400 i tekst „Tylko PDF”. Odebrany PDF zapisz do katalogu <code>MEDIA_ROOT</code> (ustaw <code>MEDIA_ROOT = BASE_DIR / \'media\'</code>) pod jego nazwą.', 'Accept only <code>.pdf</code> files (case-insensitive). For others return status 400 and the text “Tylko PDF”. Save a received PDF in the <code>MEDIA_ROOT</code> folder (set <code>MEDIA_ROOT = BASE_DIR / \'media\'</code>) under its name.'),
          { 'sklep/views.py': P6U_VIEWS, 'projekt/settings.py': SETTINGS(['sklep']) },
          { 'sklep/views.py': P6U_VIEWS.replace('from django.http import HttpResponse', 'import os\n\nfrom django.conf import settings\nfrom django.http import HttpResponse').replace("        return HttpResponse(f'Odebrano", "        if not plik.name.lower().endswith('.pdf'):\n            return HttpResponse('Tylko PDF', status=400)\n        os.makedirs(settings.MEDIA_ROOT, exist_ok=True)\n        with open(settings.MEDIA_ROOT / plik.name, 'wb') as f:\n            for kawalek in plik.chunks():\n                f.write(kawalek)\n        return HttpResponse(f'Odebrano"), 'projekt/settings.py': SETTINGS(['sklep'], "MEDIA_ROOT = BASE_DIR / 'media'\nMEDIA_URL = 'media/'\n") },
          UPL + c`r = client.post('/wyslij/', {'dokument': SimpleUploadedFile('Skan.PDF', b'%PDF-1.4 kapi')})
assertContains(r, 'Odebrano Skan.PDF')
assert exists('media/Skan.PDF'), 'plik nie został zapisany w media/'
assert read('media/Skan.PDF') == '%PDF-1.4 kapi', 'zła zawartość zapisanego pliku'
r = client.post('/wyslij/', {'dokument': SimpleUploadedFile('wirus.exe', b'MZ')})
assertContains(r, 'Tylko PDF', status_code=400)
assert not exists('media/wirus.exe'), 'plik .exe nie może być zapisany'`, T('Sprawdź <code>plik.name.lower().endswith(\'.pdf\')</code>, potem <code>open(settings.MEDIA_ROOT / plik.name, \'wb\')</code> i zapis <code>plik.chunks()</code> (albo <code>plik.read()</code>). Utwórz katalog przez <code>os.makedirs(..., exist_ok=True)</code>.', 'Check <code>plik.name.lower().endswith(\'.pdf\')</code>, then <code>open(settings.MEDIA_ROOT / plik.name, \'wb\')</code> and write <code>plik.chunks()</code> (or <code>plik.read()</code>). Create the folder with <code>os.makedirs(..., exist_ok=True)</code>.'), { base: P6U }),
        QZ(3, T('Model ma <code>plik = models.FileField(upload_to=\'skany/\')</code>, a <code>MEDIA_ROOT = BASE_DIR / \'media\'</code>. Gdzie trafi przesłany <code>rtg.png</code>?', 'A model has <code>plik = models.FileField(upload_to=\'skany/\')</code> and <code>MEDIA_ROOT = BASE_DIR / \'media\'</code>. Where does an uploaded <code>rtg.png</code> go?'), ['media/skany/rtg.png', 'skany/rtg.png', 'static/skany/rtg.png', T('do bazy danych jako bajty', 'into the database as bytes')], T('MEDIA_ROOT + upload_to + nazwa; w bazie zostaje tylko tekst <code>skany/rtg.png</code>.', 'MEDIA_ROOT + upload_to + name; the database keeps only the text <code>skany/rtg.png</code>.')),
        QZ(3, T('Dlaczego nie wolno zapisywać pliku pod nazwą podaną przez użytkownika bez sprawdzenia?', 'Why must you not save a file under a user-supplied name without checking?'), [T('Nazwa typu ../../settings.py mogłaby nadpisać pliki poza katalogiem media', 'A name like ../../settings.py could overwrite files outside the media folder'), T('Bo nazwy z polskimi znakami są zabronione', 'Because names with Polish letters are forbidden'), T('Bo Django nie obsługuje długich nazw', 'Because Django does not handle long names'), T('Nie ma żadnego ryzyka', 'There is no risk')], T('To atak „path traversal”. FileField i storage Django same oczyszczają nazwę – przy ręcznym zapisie użyj <code>os.path.basename</code>.', 'This is a “path traversal” attack. FileField and Django storage clean the name themselves – when saving by hand use <code>os.path.basename</code>.')),
      ],
    },
    {
      id: 'odczyt', title: T('Odczyt i zapis plików, CSV, pobieranie', 'Reading and writing files, CSV, downloads'),
      theory: T(`<p>Widok może czytać i zapisywać pliki na serwerze zwykłym Pythonem. Ścieżki buduj od <code>settings.BASE_DIR</code>, nie od bieżącego katalogu:</p>
${PRE(`from django.conf import settings
DANE = settings.BASE_DIR / 'dane'

with open(DANE / 'cennik.txt', encoding='utf-8') as f:      # odczyt
    wiersze = f.read().splitlines()

with open(DANE / 'log.txt', 'a', encoding='utf-8') as f:     # dopisanie
    f.write('nowa linia\\n')`)}
<p>Odpowiedź nie musi być stroną HTML. Plik CSV do pobrania:</p>
${PRE(`import csv
def raport(request):
    odp = HttpResponse(content_type='text/csv')
    odp['Content-Disposition'] = 'attachment; filename="raport.csv"'
    w = csv.writer(odp)            # HttpResponse działa jak plik
    w.writerow(['produkt', 'sztuk'])
    w.writerow(['kawa', 12])
    return odp

def pobierz(request):              # gotowy plik z dysku
    return FileResponse(open(DANE / 'cennik.txt', 'rb'), as_attachment=True)`)}
<ul><li><code>Content-Disposition: attachment</code> każe przeglądarce zapisać plik zamiast go pokazać.</li>
<li><code>FileResponse</code> sam ustawia typ (z rozszerzenia) i nazwę pliku.</li></ul>`,
      `<p>A view can read and write files on the server with plain Python. Build paths from <code>settings.BASE_DIR</code>, not from the current folder:</p>
${PRE(`from django.conf import settings
DANE = settings.BASE_DIR / 'dane'

with open(DANE / 'cennik.txt', encoding='utf-8') as f:      # read
    wiersze = f.read().splitlines()

with open(DANE / 'log.txt', 'a', encoding='utf-8') as f:     # append
    f.write('new line\\n')`)}
<p>A response does not have to be an HTML page. A CSV file to download:</p>
${PRE(`import csv
def raport(request):
    odp = HttpResponse(content_type='text/csv')
    odp['Content-Disposition'] = 'attachment; filename="raport.csv"'
    w = csv.writer(odp)            # HttpResponse works like a file
    w.writerow(['produkt', 'sztuk'])
    w.writerow(['kawa', 12])
    return odp

def pobierz(request):              # a ready file from disk
    return FileResponse(open(DANE / 'cennik.txt', 'rb'), as_attachment=True)`)}
<ul><li><code>Content-Disposition: attachment</code> tells the browser to save the file instead of showing it.</li>
<li><code>FileResponse</code> sets the type (from the extension) and the file name itself.</li></ul>`),
      ex: [EX(P6F, T('Cennik z pliku, raport CSV i pobieranie – sprawdź nagłówki w DevTools.', 'A price list from a file, a CSV report and a download – check the headers in DevTools.'), { req: ['/cennik/', '/raport/', '/pobierz/'] })],
      tasks: [
        RESP(1, P6F, '/cennik/', ['200 kawa 18 zł herbata 12 zł kakao 15 zł', '200 kawa 18 zł', '404', '500'], T('Widok czyta wszystkie linie pliku i łączy je znacznikiem &lt;br&gt;.', 'The view reads all lines of the file and joins them with &lt;br&gt;.')),
        QZ(1, T('Jaki nagłówek każe przeglądarce zapisać odpowiedź jako plik?', 'Which header tells the browser to save the response as a file?'), ['Content-Disposition: attachment', 'Content-Type: text/html', 'Location: plik.csv', 'Cache-Control: no-cache'], T('<code>attachment; filename="..."</code> – przeglądarka pokaże okno pobierania.', '<code>attachment; filename="..."</code> – the browser shows a download dialog.')),
        QZ(1, T('Jaki <code>content_type</code> ustawić dla pliku CSV?', 'Which <code>content_type</code> do you set for a CSV file?'), ['text/csv', 'text/html', 'application/json', 'image/csv'], T('Typ MIME mówi przeglądarce, czym jest treść.', 'The MIME type tells the browser what the content is.')),
        QZ(1, T('Jak w widoku zbudować ścieżkę do pliku <code>dane/cennik.txt</code> w projekcie?', 'How do you build the path to the project file <code>dane/cennik.txt</code> in a view?'), ["settings.BASE_DIR / 'dane' / 'cennik.txt'", "'/dane/cennik.txt'", "'C:/dane/cennik.txt'", "static('dane/cennik.txt')"], T('BASE_DIR to katalog projektu – ścieżka działa niezależnie od tego, skąd uruchomiono serwer.', 'BASE_DIR is the project folder – the path works no matter where the server was started.')),
        RESP(1, P6F, '/raport/', ['200 produkt,sztuk kawa,12 herbata,5', '200 produkt sztuk kawa 12 herbata 5', '200 raport.csv', '302'], T('<code>csv.writer</code> oddziela kolumny przecinkami, a każdy wiersz kończy nową linią.', '<code>csv.writer</code> separates columns with commas and ends each row with a newline.')),
        FILL(2, T('Uzupełnij widok tak, by raport był pobierany jako <code>raport.csv</code>.', 'Fill in the view so the report downloads as <code>raport.csv</code>.'), { 'sklep/views.py': P6F_VIEWS.replace("    odp = HttpResponse(content_type='text/csv')\n    odp['Content-Disposition'] = 'attachment; filename=\"raport.csv\"'", "    odp = HttpResponse(content_type='text/___')\n    odp['Content-Disposition'] = '___; filename=\"raport.csv\"'") }, ['csv', 'attachment'], T('Typ <code>text/csv</code> i <code>attachment</code> w Content-Disposition.', 'The <code>text/csv</code> type and <code>attachment</code> in Content-Disposition.'), { base: P6F, check: c`r = client.get('/raport/')
assert r['Content-Type'].startswith('text/csv'), r['Content-Type']
assert r['Content-Disposition'] == 'attachment; filename="raport.csv"', r['Content-Disposition']` }),
        BUG(2, { 'sklep/views.py': P6F_VIEWS.replace("open(DANE / 'cennik.txt', encoding='utf-8')", "open(DANE / 'cenik.txt', encoding='utf-8')") }, 9, "    with open(DANE / 'cennik.txt', encoding='utf-8') as f:", T('Plik nazywa się <code>cennik.txt</code> – literówka daje FileNotFoundError i stronę błędu 500.', 'The file is called <code>cennik.txt</code> – the typo gives FileNotFoundError and a 500 error page.'), { base: P6F, path: '/cennik/' }),
        BUG(2, { 'sklep/views.py': P6F_VIEWS.replace("    w.writerow(['herbata', 5])\n", "    w.writerow(['herbata', 5])\n    return HttpResponse('Gotowe')\n").replace("    return odp\n", "") }, 21, '    return odp', T('Widok zwraca nową odpowiedź „Gotowe” zamiast <code>odp</code>, do której zapisano CSV – raport ginie.', 'The view returns a new “Gotowe” response instead of <code>odp</code>, where the CSV was written – the report is lost.'), { base: P6F, noerr: true, check: c`assertContains(client.get('/raport/'), 'kawa,12')` }),
        RESP(2, P6F, '/pobierz/', ['200 kawa 18 zł herbata 12 zł kakao 15 zł', '200 cennik.txt', '302', '404'], T('FileResponse wysyła zawartość pliku; <code>as_attachment=True</code> dodaje nagłówek pobierania z nazwą cennik.txt.', 'FileResponse sends the file contents; <code>as_attachment=True</code> adds a download header with the name cennik.txt.')),
        QZ(2, T('Czym różni się <code>open(p, \'w\')</code> od <code>open(p, \'a\')</code>?', 'What is the difference between <code>open(p, \'w\')</code> and <code>open(p, \'a\')</code>?'), [T('w czyści plik i pisze od nowa, a dopisuje na końcu', 'w clears the file and writes from scratch, a appends at the end'), T('w zapisuje tekst, a – bajty', 'w writes text, a – bytes'), T('a tylko czyta plik', 'a only reads the file'), T('Nie ma różnicy', 'There is no difference')], T('Do dziennika zamówień lub logów używaj trybu <code>\'a\'</code>, inaczej stracisz poprzednie wpisy.', 'For an order log or logs use mode <code>\'a\'</code>, otherwise you lose previous entries.')),
        DJ(3, T('Dodaj adres <code>/zamow/&lt;produkt&gt;/</code> (slug) – widok dopisuje nazwę produktu jako nową linię do pliku <code>dane/zamowienia.txt</code> i zwraca „Zamówień: N”, gdzie N to liczba linii w pliku.', 'Add the address <code>/zamow/&lt;produkt&gt;/</code> (slug) – the view appends the product name as a new line to <code>dane/zamowienia.txt</code> and returns “Zamówień: N”, where N is the number of lines in the file.'),
          { 'sklep/views.py': P6F_VIEWS, 'sklep/urls.py': P6F['sklep/urls.py'] },
          { 'sklep/views.py': P6F_VIEWS + c`

def zamow(request, produkt):
    with open(DANE / 'zamowienia.txt', 'a', encoding='utf-8') as f:
        f.write(produkt + '\n')
    with open(DANE / 'zamowienia.txt', encoding='utf-8') as f:
        n = len(f.read().splitlines())
    return HttpResponse(f'Zamówień: {n}')
`, 'sklep/urls.py': URLS("path('cennik/', views.cennik)", "path('raport/', views.raport)", "path('pobierz/', views.pobierz)", "path('zamow/<slug:produkt>/', views.zamow)") },
          c`assertContains(client.get('/zamow/kawa/'), 'Zamówień: 1')
assertContains(client.get('/zamow/kakao/'), 'Zamówień: 2')
assert read('dane/zamowienia.txt').splitlines() == ['kawa', 'kakao'], read('dane/zamowienia.txt')`, T('Tryb <code>\'a\'</code> dopisuje na końcu pliku; potem otwórz go do odczytu i policz <code>len(f.read().splitlines())</code>.', 'Mode <code>\'a\'</code> appends to the end of the file; then open it for reading and count <code>len(f.read().splitlines())</code>.'), { base: P6F }),
        DJ(3, T('Widok <code>raport</code> ma pobierać dane z pliku <code>dane/cennik.txt</code> (linie „nazwa cena zł”) i zwracać CSV z kolumnami <code>produkt,cena</code>, np. <code>kawa,18</code>.', 'The <code>raport</code> view must take data from <code>dane/cennik.txt</code> (lines “name price zł”) and return a CSV with the columns <code>produkt,cena</code>, e.g. <code>kawa,18</code>.'),
          { 'sklep/views.py': P6F_VIEWS },
          { 'sklep/views.py': P6F_VIEWS.replace("    w.writerow(['produkt', 'sztuk'])\n    w.writerow(['kawa', 12])\n    w.writerow(['herbata', 5])\n", "    w.writerow(['produkt', 'cena'])\n    with open(DANE / 'cennik.txt', encoding='utf-8') as f:\n        for linia in f.read().splitlines():\n            nazwa, cena, _ = linia.split()\n            w.writerow([nazwa, cena])\n") },
          c`r = client.get('/raport/')
tekst = r.content.decode().replace('\r\n', '\n').strip()
assert tekst == 'produkt,cena\nkawa,18\nherbata,12\nkakao,15', tekst`, T('Dla każdej linii: <code>nazwa, cena, _ = linia.split()</code> i <code>w.writerow([nazwa, cena])</code>.', 'For each line: <code>nazwa, cena, _ = linia.split()</code> and <code>w.writerow([nazwa, cena])</code>.'), { base: P6F }),
        QZ(3, T('Co różni <code>FileResponse(f)</code> od <code>FileResponse(f, as_attachment=True)</code>?', 'What is the difference between <code>FileResponse(f)</code> and <code>FileResponse(f, as_attachment=True)</code>?'), [T('Bez as_attachment przeglądarka może pokazać plik (inline), z nim – zapisuje go', 'Without as_attachment the browser may show the file (inline), with it – saves it'), T('as_attachment kompresuje plik', 'as_attachment compresses the file'), T('Bez as_attachment plik nie zostanie wysłany', 'Without as_attachment the file is not sent'), T('Nie ma różnicy', 'There is no difference')], T('Zmienia się tylko nagłówek Content-Disposition: inline albo attachment.', 'Only the Content-Disposition header changes: inline or attachment.')),
        QZ(3, T('Dlaczego plik otwierany przez <code>FileResponse</code> otwieramy w trybie <code>\'rb\'</code>?', 'Why is a file for <code>FileResponse</code> opened in <code>\'rb\'</code> mode?'), [T('Odpowiedź HTTP to bajty – tryb binarny działa dla każdego pliku (PDF, obraz, tekst)', 'An HTTP response is bytes – binary mode works for every file (PDF, image, text)'), T('Bo tryb r jest tylko do odczytu', 'Because r mode is read-only'), T('Bo rb jest szybszy', 'Because rb is faster'), T('Bo tak wymaga csv', 'Because csv requires it')], T('W trybie tekstowym obrazy i PDF-y uległyby uszkodzeniu przy dekodowaniu.', 'In text mode images and PDFs would be corrupted by decoding.')),
      ],
    },
  ],
});
