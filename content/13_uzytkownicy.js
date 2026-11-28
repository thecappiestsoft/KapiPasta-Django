// Dział 13: Użytkownicy – logowanie, rejestracja i zarządzanie kontami, grupy i uprawnienia, dostęp zależny od danych
const U13_MODEL = c`from django.conf import settings
from django.db import models


class Wynik(models.Model):
    pacjent = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='wyniki')
    lekarz = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='zlecone')
    badanie = models.CharField(max_length=100)
    wartosc = models.CharField(max_length=50)

    def __str__(self):
        return f'{self.badanie}: {self.wartosc}'
`;
const U13_VIEWS = c`from django.contrib.auth.decorators import login_required
from django.http import HttpResponse


def start(request):
    if request.user.is_authenticated:
        return HttpResponse(f'Witaj, {request.user.username}!')
    return HttpResponse('Witaj, gościu! Zaloguj się.')


@login_required
def moje(request):
    wyniki = request.user.wyniki.all()
    return HttpResponse(' | '.join(str(w) for w in wyniki) or 'Brak wyników')
`;
const U13_LOGIN = c`<h1>Logowanie</h1>
<form method="post">
  {% csrf_token %}
  {{ form.as_p }}
  <input type="hidden" name="next" value="{{ next }}">
  <button>Zaloguj</button>
</form>
`;
const U13_URLS = c`from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('konto/', include('django.contrib.auth.urls')),
    path('', include('przychodnia.urls')),
]
`;
const U13_SET = "LOGIN_URL = 'login'\nLOGIN_REDIRECT_URL = '/'\nLOGOUT_REDIRECT_URL = '/'\n";
const U13 = APP('przychodnia', U13_VIEWS, URLS("path('', views.start, name='start')", "path('moje/', views.moje, name='moje')"), {
  'przychodnia/models.py': U13_MODEL,
  'projekt/urls.py': U13_URLS,
  'templates/registration/login.html': U13_LOGIN,
}, { settings: U13_SET });
const U13_DB = c`from django.contrib.auth.models import User, Group, Permission
from przychodnia.models import Wynik
anna = User.objects.create_user('anna', 'anna@kapi.pl', 'kapibara123')
jan = User.objects.create_user('jan', 'jan@kapi.pl', 'kapibara123')
house = User.objects.create_user('house', 'house@kapi.pl', 'kapibara123', first_name='Gregory')
User.objects.create_superuser('admin', 'admin@kapi.pl', 'kapibara123')
lekarze = Group.objects.create(name='Lekarze')
lekarze.permissions.add(*Permission.objects.filter(codename__in=['view_wynik', 'add_wynik', 'change_wynik']))
house.groups.add(lekarze)
Wynik.objects.create(pacjent=anna, lekarz=house, badanie='Morfologia', wartosc='w normie')
Wynik.objects.create(pacjent=anna, lekarz=house, badanie='Cukier', wartosc='98 mg/dl')
Wynik.objects.create(pacjent=jan, lekarz=house, badanie='Cholesterol', wartosc='210 mg/dl')
`;
const CU = c`from django.test import Client
c = Client()
`;

const U13R_VIEWS = U13_VIEWS.replace('from django.http import HttpResponse', 'from django.contrib.auth import login\nfrom django.contrib.auth.forms import UserCreationForm\nfrom django.http import HttpResponse\nfrom django.shortcuts import render, redirect') + c`

def rejestracja(request):
    form = UserCreationForm(request.POST or None)
    if form.is_valid():
        user = form.save()
        login(request, user)
        return redirect('start')
    return render(request, 'registration/rejestracja.html', {'form': form})
`;
const U13R = Object.assign({}, U13, {
  'przychodnia/views.py': U13R_VIEWS,
  'przychodnia/urls.py': URLS("path('', views.start, name='start')", "path('moje/', views.moje, name='moje')", "path('rejestracja/', views.rejestracja, name='rejestracja')"),
  'templates/registration/rejestracja.html': c`<h1>Załóż konto</h1>
<form method="post">
  {% csrf_token %}
  {{ form.as_p }}
  <button>Zarejestruj</button>
</form>
`,
});
const NEWU = { username: 'ola', password1: 'Kapibara#2026', password2: 'Kapibara#2026' };

const U13P_VIEWS = c`from django.contrib.auth.decorators import login_required, permission_required
from django.http import HttpResponse
from .models import Wynik


@login_required
def moje(request):
    return HttpResponse(' | '.join(str(w) for w in request.user.wyniki.all()) or 'Brak wyników')


@permission_required('przychodnia.view_wynik', raise_exception=True)
def wszystkie(request):
    return HttpResponse(' | '.join(f'{w.pacjent}: {w}' for w in Wynik.objects.all()))


@permission_required('przychodnia.delete_wynik', raise_exception=True)
def usun(request, pk):
    Wynik.objects.filter(pk=pk).delete()
    return HttpResponse('Usunięto')
`;
const U13P = Object.assign({}, U13, {
  'przychodnia/views.py': U13P_VIEWS,
  'przychodnia/urls.py': URLS("path('moje/', views.moje, name='moje')", "path('wszystkie/', views.wszystkie, name='wszystkie')", "path('usun/<int:pk>/', views.usun, name='usun')"),
});

const U13O_VIEWS = c`from django.contrib.auth.decorators import login_required
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from .models import Wynik


@login_required
def wynik(request, pk):
    w = get_object_or_404(Wynik, pk=pk)
    if w.pacjent != request.user and w.lekarz != request.user:
        return HttpResponse('Brak dostępu', status=403)
    return HttpResponse(f'{w.pacjent}: {w}')
`;
const U13O = Object.assign({}, U13, {
  'przychodnia/views.py': U13O_VIEWS,
  'przychodnia/urls.py': URLS("path('wynik/<int:pk>/', views.wynik, name='wynik')"),
});

CH({
  id: '13', icon: { informatyk: '👤', lekarz: '🪪', sprzedawca: '🧑‍💼' },
  name: { neutral: T('Użytkownicy', 'Users'), informatyk: T('Konta i dostęp', 'Accounts and access'), lekarz: T('Personel i pacjenci', 'Staff and patients'), sprzedawca: T('Klienci i obsługa', 'Customers and staff') },
  topic: T('django.contrib.auth: User, authenticate, login, logout, LoginView, login_required, LoginRequiredMixin, request.user, rejestracja (UserCreationForm), create_user, set_password, is_active, usuwanie kont, grupy, uprawnienia (has_perm, permission_required, perms w szablonie), kontrola dostępu oparta na rolach i na właściwościach danych', 'django.contrib.auth: User, authenticate, login, logout, LoginView, login_required, LoginRequiredMixin, request.user, sign-up (UserCreationForm), create_user, set_password, is_active, deleting accounts, groups, permissions (has_perm, permission_required, perms in templates), role-based and attribute-based access control'),
  outcomes: T('Zarządza użytkownikami aplikacji: logowanie, wylogowanie, rejestracja, dodawanie, blokowanie i usuwanie kont oraz kontrola dostępu przez role (grupy i uprawnienia) i przez właściwości danych.', 'Manages app users: login, logout, sign-up, adding, blocking and deleting accounts, and access control by roles (groups and permissions) and by data properties.'),
  lessons: [
    {
      id: 'logowanie', title: T('Logowanie i wylogowanie', 'Logging in and out'),
      theory: T(`<p>Aplikacja <code>django.contrib.auth</code> daje model <code>User</code>, bezpieczne hasła i gotowe widoki. Wystarczy dołączyć adresy i napisać szablon <code>registration/login.html</code>:</p>
${PRE(`# projekt/urls.py
path('konto/', include('django.contrib.auth.urls')),   # konto/login/, konto/logout/, ...

# settings.py
LOGIN_URL = 'login'          # dokąd odsyła login_required
LOGIN_REDIRECT_URL = '/'     # dokąd po zalogowaniu
LOGOUT_REDIRECT_URL = '/'

# views.py
@login_required              # niezalogowany → 302 na /konto/login/?next=/moje/
def moje(request):
    wyniki = request.user.wyniki.all()       # request.user – zalogowany użytkownik`)}
<ul><li><code>request.user.is_authenticated</code> mówi, czy ktoś jest zalogowany; dla gościa <code>request.user</code> to <code>AnonymousUser</code>.</li>
<li>W szablonie: <code>{% if user.is_authenticated %}Cześć, {{ user.username }}{% endif %}</code>.</li>
<li>Wylogowanie (<code>LogoutView</code>) w Django 5 działa tylko przez <b>POST</b> – formularz z przyciskiem i csrf_token.</li>
<li>Ręcznie: <code>user = authenticate(request, username=..., password=...)</code>, potem <code>login(request, user)</code> i <code>logout(request)</code>.</li></ul>`,
      `<p>The <code>django.contrib.auth</code> app provides the <code>User</code> model, secure passwords and ready views. Just include the addresses and write the <code>registration/login.html</code> template:</p>
${PRE(`# projekt/urls.py
path('konto/', include('django.contrib.auth.urls')),   # konto/login/, konto/logout/, ...

# settings.py
LOGIN_URL = 'login'          # where login_required sends you
LOGIN_REDIRECT_URL = '/'     # where to go after login
LOGOUT_REDIRECT_URL = '/'

# views.py
@login_required              # not logged in → 302 to /konto/login/?next=/moje/
def moje(request):
    wyniki = request.user.wyniki.all()       # request.user – the logged-in user`)}
<ul><li><code>request.user.is_authenticated</code> tells you whether someone is logged in; for a guest <code>request.user</code> is <code>AnonymousUser</code>.</li>
<li>In a template: <code>{% if user.is_authenticated %}Hi, {{ user.username }}{% endif %}</code>.</li>
<li>Logging out (<code>LogoutView</code>) in Django 5 works only via <b>POST</b> – a form with a button and csrf_token.</li>
<li>By hand: <code>user = authenticate(request, username=..., password=...)</code>, then <code>login(request, user)</code> and <code>logout(request)</code>.</li></ul>`),
      ex: [EX(U13, T('Zaloguj się jako anna / kapibara123 i wejdź na /moje/.', 'Log in as anna / kapibara123 and go to /moje/.'), { req: ['/', '/moje/', '/konto/login/'], db: U13_DB })],
      tasks: [
        RESP(1, U13, '/', ['200 Witaj, gościu! Zaloguj się.', '200 Witaj, anna!', '302', '403'], T('Bez logowania <code>is_authenticated</code> jest False.', 'Without logging in <code>is_authenticated</code> is False.'), { db: U13_DB }),
        SHELL(1, U13, CU + c`r = c.get('/moje/')
print(r.status_code, r['Location'])`, ['302 /konto/login/?next=/moje/', '403 /konto/login/', '200 /moje/', '302 /'], T('<code>@login_required</code> przekierowuje gościa na logowanie i zapamiętuje cel w <code>next</code>.', '<code>@login_required</code> redirects a guest to the login page and remembers the target in <code>next</code>.'), { db: U13_DB, show: ['przychodnia/views.py'] }),
        SHELL(1, U13, CU + c`c.login(username='anna', password='kapibara123')
print(c.get('/moje/').content.decode())`, ['Morfologia: w normie | Cukier: 98 mg/dl', 'Brak wyników', 'Cholesterol: 210 mg/dl', 'Morfologia: w normie | Cukier: 98 mg/dl | Cholesterol: 210 mg/dl'], T('<code>request.user.wyniki</code> to tylko wyniki zalogowanej Anny.', '<code>request.user.wyniki</code> is only the logged-in Anna’s results.'), { db: U13_DB, show: ['przychodnia/views.py', 'przychodnia/models.py'] }),
        QZ(1, T('Jak w widoku sprawdzić, czy użytkownik jest zalogowany?', 'How do you check in a view whether the user is logged in?'), ['request.user.is_authenticated', 'request.session.user', "request.COOKIES['user']", 'request.login'], T('Dla gościa request.user to AnonymousUser z is_authenticated = False.', 'For a guest request.user is an AnonymousUser with is_authenticated = False.')),
        SHELL(2, U13, CU + c`r = c.post('/konto/login/', {'username': 'anna', 'password': 'kapibara123', 'next': '/moje/'})
print(r.status_code, r['Location'])`, ['302 /moje/', '302 /', '200 /moje/', '403 /'], T('Poprawne logowanie – przekierowanie na adres z <code>next</code> (bez niego na LOGIN_REDIRECT_URL).', 'A successful login – a redirect to the <code>next</code> address (without it to LOGIN_REDIRECT_URL).'), { db: U13_DB }),
        SHELL(2, U13, CU + c`r = c.post('/konto/login/', {'username': 'anna', 'password': 'zle'})
print(r.status_code, ' '.join(r.context['form'].non_field_errors()[0].split()[:4]))`, ['200 Please enter a correct', '302 Please enter a correct', '403 Please enter a correct', '200 This field is required.'], T('Złe hasło – formularz logowania wraca z ogólnym błędem (nie zdradza, czy login istnieje).', 'A wrong password – the login form comes back with a general error (it does not reveal whether the username exists).'), { db: U13_DB }),
        FILL(2, T('Uzupełnij widok: strona tylko dla zalogowanych, z wynikami bieżącego użytkownika.', 'Fill in the view: a page for logged-in users only, with the current user’s results.'), { 'przychodnia/views.py': U13_VIEWS.replace('@login_required\ndef moje', '@___\ndef moje').replace('    wyniki = request.user.wyniki.all()', '    wyniki = request.___.wyniki.all()') }, ['login_required', 'user'], T('Dekorator <code>login_required</code> i <code>request.user</code>.', 'The <code>login_required</code> decorator and <code>request.user</code>.'), { base: U13, db: U13_DB, check: c`assert client.get('/moje/').status_code == 302
client.login(username='jan', password='kapibara123')
assertContains(client.get('/moje/'), 'Cholesterol')` }),
        BUG(2, { 'projekt/settings.py': SETTINGS(['przychodnia'], "LOGIN_URL = '/login/'\nLOGIN_REDIRECT_URL = '/'\nLOGOUT_REDIRECT_URL = '/'\n") }, 69, "LOGIN_URL = 'login'", T('Strona logowania jest pod <code>/konto/login/</code> (nazwa adresu <code>login</code>). <code>LOGIN_URL = \'/login/\'</code> odsyła gościa na nieistniejący adres – 404.', 'The login page is at <code>/konto/login/</code> (address name <code>login</code>). <code>LOGIN_URL = \'/login/\'</code> sends the guest to a non-existent address – 404.'), { base: U13, db: U13_DB, noerr: true, check: c`r = client.get('/moje/', follow=True)
assert r.status_code == 200, f'po przekierowaniu status {r.status_code}'
assertContains(r, 'Logowanie')` }),
        DJ(3, T('Na stronie startowej dla zalogowanego dodaj formularz wylogowania (POST na <code>{% url \'logout\' %}</code> z przyciskiem „Wyloguj”). Zamień widok <code>start</code> na szablon <code>przychodnia/start.html</code>, który dla gościa pokazuje link „Zaloguj się” do <code>{% url \'login\' %}</code>.', 'On the start page add a logout form for a logged-in user (POST to <code>{% url \'logout\' %}</code> with a “Wyloguj” button). Turn the <code>start</code> view into a template <code>przychodnia/start.html</code> that shows a guest a “Zaloguj się” link to <code>{% url \'login\' %}</code>.'),
          { 'przychodnia/views.py': U13_VIEWS, 'przychodnia/templates/przychodnia/start.html': '' },
          { 'przychodnia/views.py': U13_VIEWS.replace("from django.http import HttpResponse\n", "from django.http import HttpResponse\nfrom django.shortcuts import render\n").replace("    if request.user.is_authenticated:\n        return HttpResponse(f'Witaj, {request.user.username}!')\n    return HttpResponse('Witaj, gościu! Zaloguj się.')", "    return render(request, 'przychodnia/start.html')"), 'przychodnia/templates/przychodnia/start.html': c`{% if user.is_authenticated %}
  <p>Witaj, {{ user.username }}!</p>
  <form method="post" action="{% url 'logout' %}">{% csrf_token %}<button>Wyloguj</button></form>
{% else %}
  <p>Witaj, gościu! <a href="{% url 'login' %}">Zaloguj się</a></p>
{% endif %}
` },
          c`r = client.get('/')
assertContains(r, '<a href="/konto/login/">Zaloguj się</a>', html=True)
assertNotContains(r, 'Wyloguj')
client.login(username='anna', password='kapibara123')
r = client.get('/')
assertContains(r, 'Witaj, anna!')
assertContains(r, 'action="/konto/logout/"')
assertRedirects(client.post('/konto/logout/'), '/', fetch_redirect_response=False)
assertContains(client.get('/'), 'gościu')`, T('W szablonie <code>{% if user.is_authenticated %}</code> – formularz POST z <code>action="{% url \'logout\' %}"</code> i <code>{% csrf_token %}</code>; w <code>{% else %}</code> link do <code>{% url \'login\' %}</code>.', 'In the template <code>{% if user.is_authenticated %}</code> – a POST form with <code>action="{% url \'logout\' %}"</code> and <code>{% csrf_token %}</code>; in <code>{% else %}</code> a link to <code>{% url \'login\' %}</code>.'), { base: U13, db: U13_DB }),
        QZ(3, T('Dlaczego <code>LoginView</code> sprawdza, czy adres w <code>next</code> prowadzi do Twojej strony?', 'Why does <code>LoginView</code> check that the <code>next</code> address leads to your site?'), [T('Inaczej link ?next=https://zla-strona.pl przekierowałby świeżo zalogowanego użytkownika na stronę oszusta (open redirect)', 'Otherwise a link ?next=https://bad-site.com would send a freshly logged-in user to a fraud site (open redirect)'), T('Bo next musi być krótszy niż 20 znaków', 'Because next must be shorter than 20 characters'), T('Bo inne strony nie mają logowania', 'Because other sites have no login'), T('Nie sprawdza', 'It does not check')], T('Obce adresy Django zamienia na LOGIN_REDIRECT_URL.', 'Django replaces foreign addresses with LOGIN_REDIRECT_URL.')),
      ],
    },
    {
      id: 'konta', title: T('Rejestracja i zarządzanie kontami', 'Sign-up and managing accounts'),
      theory: T(`<p>Konta tworzysz formularzem <code>UserCreationForm</code> (sprawdza zgodność haseł i reguły z <code>AUTH_PASSWORD_VALIDATORS</code>) albo w kodzie:</p>
${PRE(`User.objects.create_user('ola', 'ola@kapi.pl', 'Kapibara#2026')   # hasło haszowane
User.objects.create_superuser('admin', 'admin@kapi.pl', '...')      # albo: manage.py createsuperuser

u.set_password('Nowe#Haslo1'); u.save()   # zmiana hasła (nigdy u.password = '...')
u.check_password('Nowe#Haslo1')           # True
u.is_active = False; u.save()             # blokada – nie zaloguje się, dane zostają
u.delete()                                # usunięcie konta (CASCADE na powiązanych danych!)`)}
${PRE(`def rejestracja(request):
    form = UserCreationForm(request.POST or None)
    if form.is_valid():
        user = form.save()
        login(request, user)          # od razu zalogowany
        return redirect('start')
    return render(request, 'registration/rejestracja.html', {'form': form})`)}
<p>W bazie hasło ma postać <code>pbkdf2_sha256$iteracje$sól$skrót</code> – nie da się go odczytać, tylko sprawdzić. Blokada przez <code>is_active</code> jest zwykle lepsza od usunięcia: zostaje historia (np. wyniki badań).</p>`,
      `<p>You create accounts with the <code>UserCreationForm</code> (it checks that passwords match and the <code>AUTH_PASSWORD_VALIDATORS</code> rules) or in code:</p>
${PRE(`User.objects.create_user('ola', 'ola@kapi.pl', 'Kapibara#2026')   # the password is hashed
User.objects.create_superuser('admin', 'admin@kapi.pl', '...')      # or: manage.py createsuperuser

u.set_password('Nowe#Haslo1'); u.save()   # changing a password (never u.password = '...')
u.check_password('Nowe#Haslo1')           # True
u.is_active = False; u.save()             # blocking – cannot log in, data stays
u.delete()                                # deleting the account (CASCADE on related data!)`)}
${PRE(`def rejestracja(request):
    form = UserCreationForm(request.POST or None)
    if form.is_valid():
        user = form.save()
        login(request, user)          # logged in right away
        return redirect('start')
    return render(request, 'registration/rejestracja.html', {'form': form})`)}
<p>In the database a password looks like <code>pbkdf2_sha256$iterations$salt$hash</code> – it cannot be read, only checked. Blocking with <code>is_active</code> is usually better than deleting: the history stays (e.g. test results).</p>`),
      ex: [EX(U13R, T('Załóż konto na /rejestracja/ i zobacz w bazie, jak zapisane jest hasło.', 'Create an account at /rejestracja/ and see in the database how the password is stored.'), { req: ['/rejestracja/'], db: U13_DB })],
      tasks: [
        SHELL(1, U13R, c`from django.contrib.auth.models import User
u = User.objects.create_user('ola', 'ola@kapi.pl', 'Kapibara#2026')
print(u.password.split('$')[0], u.password == 'Kapibara#2026', u.check_password('Kapibara#2026'))`, ['pbkdf2_sha256 False True', 'Kapibara#2026 True True', 'pbkdf2_sha256 True True', 'md5 False False'], T('<code>create_user</code> haszuje hasło; sprawdza się je przez <code>check_password</code>.', '<code>create_user</code> hashes the password; you check it with <code>check_password</code>.'), { db: U13_DB }),
        SHELL(1, U13R, CU + c`r = c.post('/rejestracja/', {'username': 'ola', 'password1': 'Kapibara#2026', 'password2': 'Kapibara#2026'})
print(r.status_code, c.get('/').content.decode())`, ['302 Witaj, ola!', '200 Witaj, gościu! Zaloguj się.', '302 Witaj, gościu! Zaloguj się.', '403 Witaj, ola!'], T('Formularz poprawny: konto zapisane, <code>login()</code> i przekierowanie – użytkownik jest już zalogowany.', 'A valid form: the account is saved, <code>login()</code> and a redirect – the user is already logged in.'), { db: U13_DB, show: ['przychodnia/views.py'] }),
        QZ(1, T('Jak zablokować konto tak, żeby użytkownik nie mógł się zalogować, ale jego dane zostały?', 'How do you block an account so the user cannot log in but their data stays?'), ['u.is_active = False; u.save()', 'u.delete()', "u.password = ''", 'u.is_staff = False'], T('Nieaktywny użytkownik nie przejdzie authenticate/login.', 'An inactive user does not pass authenticate/login.')),
        QZ(1, T('Którym poleceniem utworzysz w terminalu konto administratora?', 'Which terminal command creates an administrator account?'), ['python manage.py createsuperuser', 'python manage.py adduser admin', 'python manage.py migrate admin', 'django-admin superuser'], T('Polecenie zapyta o login, e-mail i hasło (dwa razy).', 'The command asks for a username, e-mail and password (twice).')),
        SHELL(2, U13R, CU + c`r = c.post('/rejestracja/', {'username': 'ola', 'password1': 'Kapibara#2026', 'password2': 'Kapibara#2025'})
print(r.status_code, r.context['form'].errors['password2'][0])`, ['200 The two password fields didn’t match.', '302 The two password fields didn’t match.', '200 This password is too common.', '200 This field is required.'], T('UserCreationForm sprawdza, czy oba hasła są takie same.', 'UserCreationForm checks that both passwords are the same.'), { db: U13_DB }),
        SHELL(2, U13R, c`from django.contrib.auth.models import User
from django.test import Client
u = User.objects.get(username='jan')
u.is_active = False
u.save()
print(Client().login(username='jan', password='kapibara123'))`, ['False', 'True', 'None', 'PermissionDenied'], T('Zablokowane konto nie może się zalogować, choć hasło jest dobre.', 'A blocked account cannot log in, even with the right password.'), { db: U13_DB }),
        BUG(2, { 'przychodnia/views.py': U13R_VIEWS.replace("        user = form.save()\n        login(request, user)", "        user = form.save()") }, 22, "        user = form.save()\n        login(request, user)", T('Konto powstaje, ale użytkownik nie jest zalogowany – brakuje <code>login(request, user)</code>.', 'The account is created, but the user is not logged in – <code>login(request, user)</code> is missing.'), { base: U13R, db: U13_DB, noerr: true, check: c`client.post('/rejestracja/', {'username': 'ola', 'password1': 'Kapibara#2026', 'password2': 'Kapibara#2026'})
assertContains(client.get('/'), 'Witaj, ola!')` }),
        SHELL(2, U13R, c`from django.contrib.auth.models import User
u = User.objects.get(username='anna')
u.password = 'NoweHaslo#1'
u.save()
print(u.check_password('NoweHaslo#1'))`, ['False', 'True', 'None', 'ValueError'], T('Przypisanie zapisuje tekst jako „skrót” – nie da się go sprawdzić. Hasło zmienia się przez <code>set_password</code>.', 'Assigning saves the text as a “hash” – it cannot be checked. A password is changed with <code>set_password</code>.'), { db: U13_DB }),
        DJ(3, T('Dodaj stronę <code>personel/zablokuj/&lt;str:username&gt;/</code> (POST, nazwa <code>zablokuj</code>) dostępną tylko dla personelu (<code>is_staff</code>, użyj <code>user_passes_test</code> albo <code>staff_member_required</code>). Blokuje konto i zwraca „Zablokowano: login”. Administrator nie może zablokować sam siebie – wtedy status 400.', 'Add a page <code>personel/zablokuj/&lt;str:username&gt;/</code> (POST, name <code>zablokuj</code>) available only to staff (<code>is_staff</code>, use <code>user_passes_test</code> or <code>staff_member_required</code>). It blocks the account and returns “Zablokowano: login”. An administrator cannot block themselves – then status 400.'),
          { 'przychodnia/views.py': U13R_VIEWS, 'przychodnia/urls.py': U13R['przychodnia/urls.py'] },
          { 'przychodnia/views.py': U13R_VIEWS.replace('from django.contrib.auth.decorators import login_required', 'from django.contrib.auth.decorators import login_required, user_passes_test\nfrom django.contrib.auth.models import User').replace('from django.shortcuts import render, redirect', 'from django.shortcuts import render, redirect, get_object_or_404\nfrom django.views.decorators.http import require_POST') + c`

@require_POST
@user_passes_test(lambda u: u.is_staff)
def zablokuj(request, username):
    u = get_object_or_404(User, username=username)
    if u == request.user:
        return HttpResponse('Nie możesz zablokować siebie', status=400)
    u.is_active = False
    u.save()
    return HttpResponse(f'Zablokowano: {u.username}')
`, 'przychodnia/urls.py': URLS("path('', views.start, name='start')", "path('moje/', views.moje, name='moje')", "path('rejestracja/', views.rejestracja, name='rejestracja')", "path('personel/zablokuj/<str:username>/', views.zablokuj, name='zablokuj')") },
          c`from django.contrib.auth.models import User
client.login(username='anna', password='kapibara123')
r = client.post('/personel/zablokuj/jan/')
assert r.status_code in (302, 403), 'zwykły użytkownik nie może blokować'
assert User.objects.get(username='jan').is_active
client.login(username='admin', password='kapibara123')
assertContains(client.post('/personel/zablokuj/jan/'), 'Zablokowano: jan')
assert not User.objects.get(username='jan').is_active
assert client.post('/personel/zablokuj/admin/').status_code == 400
assert client.post('/personel/zablokuj/nikt/').status_code == 404
assert client.get('/personel/zablokuj/anna/').status_code == 405`, T('Dekoratory <code>@require_POST</code> i <code>@user_passes_test(lambda u: u.is_staff)</code>; <code>get_object_or_404(User, username=username)</code>, porównanie z <code>request.user</code>, potem <code>is_active = False</code> i <code>save()</code>.', 'Decorators <code>@require_POST</code> and <code>@user_passes_test(lambda u: u.is_staff)</code>; <code>get_object_or_404(User, username=username)</code>, compare with <code>request.user</code>, then <code>is_active = False</code> and <code>save()</code>.'), { base: U13R, db: U13_DB }),
        SHELL(3, U13R, c`from django.contrib.auth.models import User
from przychodnia.models import Wynik
User.objects.get(username='anna').delete()
print(Wynik.objects.count())
try:
    User.objects.get(username='house').delete()
except Exception as e:
    print(type(e).__name__)`, ['1\nProtectedError', '3\nProtectedError', '1\nDoesNotExist', '0\nIntegrityError'], T('Usunięcie Anny kasuje jej wyniki (CASCADE). Lekarza nie usuniesz, póki zlecił wyniki (PROTECT) – lepiej go zablokować.', 'Deleting Anna removes her results (CASCADE). You cannot delete the doctor while he has ordered results (PROTECT) – better to block him.'), { db: U13_DB, show: ['przychodnia/models.py'] }),
        QZ(3, T('Dlaczego hasła haszuje się z <b>solą</b> i wieloma iteracjami?', 'Why are passwords hashed with a <b>salt</b> and many iterations?'), [T('Sól sprawia, że te same hasła mają różne skróty, a iteracje spowalniają zgadywanie po wycieku bazy', 'The salt makes identical passwords have different hashes, and iterations slow down guessing after a database leak'), T('Żeby hasło dało się odszyfrować', 'So the password can be decrypted'), T('Żeby logowanie było szybsze', 'So logging in is faster'), T('Bo tak wymaga HTML', 'Because HTML requires it')], T('Prawdziwe Django 5.1 robi 870 000 iteracji PBKDF2 (w KapiPaście mniej, by działało w przeglądarce).', 'Real Django 5.1 does 870,000 PBKDF2 iterations (fewer in KapiPasta so it runs in the browser).')),
      ],
    },
    {
      id: 'role', title: T('Grupy i uprawnienia (role)', 'Groups and permissions (roles)'),
      theory: T(`<p>Każdy model dostaje cztery uprawnienia: <code>add_</code>, <code>change_</code>, <code>delete_</code>, <code>view_</code> + nazwa modelu. Uprawnienia nadajesz użytkownikom albo <b>grupom</b> (rolom) – użytkownik w grupie ma wszystkie jej uprawnienia.</p>
${PRE(`lekarze = Group.objects.create(name='Lekarze')
lekarze.permissions.add(*Permission.objects.filter(codename__in=['view_wynik', 'add_wynik']))
house.groups.add(lekarze)

house.has_perm('przychodnia.view_wynik')     # True   (format: aplikacja.codename)
anna.has_perm('przychodnia.view_wynik')      # False
admin.has_perm('cokolwiek')                  # True – superużytkownik ma wszystko

@permission_required('przychodnia.view_wynik', raise_exception=True)   # brak → 403
def wszystkie(request): ...

class Wszystkie(PermissionRequiredMixin, ListView):
    permission_required = 'przychodnia.view_wynik'`)}
<p>W szablonie: <code>{% if perms.przychodnia.add_wynik %}&lt;a href="..."&gt;Dodaj wynik&lt;/a&gt;{% endif %}</code>. Własne uprawnienia dodasz w <code>Meta.permissions = [('wystaw_recepte', 'Może wystawiać recepty')]</code>.</p>`,
      `<p>Every model gets four permissions: <code>add_</code>, <code>change_</code>, <code>delete_</code>, <code>view_</code> + the model name. You grant permissions to users or to <b>groups</b> (roles) – a user in a group has all of its permissions.</p>
${PRE(`lekarze = Group.objects.create(name='Lekarze')
lekarze.permissions.add(*Permission.objects.filter(codename__in=['view_wynik', 'add_wynik']))
house.groups.add(lekarze)

house.has_perm('przychodnia.view_wynik')     # True   (format: app.codename)
anna.has_perm('przychodnia.view_wynik')      # False
admin.has_perm('anything')                   # True – a superuser has everything

@permission_required('przychodnia.view_wynik', raise_exception=True)   # missing → 403
def wszystkie(request): ...

class Wszystkie(PermissionRequiredMixin, ListView):
    permission_required = 'przychodnia.view_wynik'`)}
<p>In a template: <code>{% if perms.przychodnia.add_wynik %}&lt;a href="..."&gt;Add result&lt;/a&gt;{% endif %}</code>. Add custom permissions in <code>Meta.permissions = [('wystaw_recepte', 'Can write prescriptions')]</code>.</p>`),
      ex: [EX(U13P, T('house (grupa Lekarze) widzi wszystkie wyniki, anna – tylko swoje.', 'house (the Lekarze group) sees all results, anna – only her own.'), { req: ['/wszystkie/'], db: U13_DB })],
      tasks: [
        SHELL(1, U13P, c`from django.contrib.auth.models import User
for n in ['anna', 'house', 'admin']:
    print(n, User.objects.get(username=n).has_perm('przychodnia.view_wynik'))`, ['anna False\nhouse True\nadmin True', 'anna False\nhouse True\nadmin False', 'anna True\nhouse True\nadmin True', 'anna False\nhouse False\nadmin True'], T('house ma uprawnienie przez grupę Lekarze, admin jako superużytkownik ma wszystkie.', 'house has the permission through the Lekarze group, admin as a superuser has all of them.'), { db: U13_DB }),
        SHELL(1, U13P, CU + c`c.login(username='anna', password='kapibara123')
print(c.get('/wszystkie/').status_code)`, ['403', '200', '302', '404'], T('Anna nie ma <code>view_wynik</code>, a <code>raise_exception=True</code> daje 403 zamiast przekierowania.', 'Anna has no <code>view_wynik</code>, and <code>raise_exception=True</code> gives 403 instead of a redirect.'), { db: U13_DB, show: ['przychodnia/views.py'] }),
        QZ(1, T('Jakie uprawnienia Django tworzy automatycznie dla modelu Wynik?', 'Which permissions does Django create automatically for the Wynik model?'), ['add_wynik, change_wynik, delete_wynik, view_wynik', 'read_wynik i write_wynik', 'admin_wynik', T('Żadnych', 'None')], T('Powstają przy migrate dla każdego modelu.', 'They are created on migrate for every model.')),
        QZ(1, T('Po co grupy (role), skoro uprawnienia można dać każdemu użytkownikowi?', 'Why groups (roles) if permissions can be given to each user?'), [T('Zmieniasz uprawnienia roli raz, a dotyczy to wszystkich jej członków', 'You change the role’s permissions once, and it applies to all its members'), T('Bo użytkownik nie może mieć uprawnień', 'Because a user cannot have permissions'), T('Bo grupy są szybsze', 'Because groups are faster'), T('Bo tak wymaga admin', 'Because the admin requires it')], T('To kontrola dostępu oparta na rolach (RBAC).', 'This is role-based access control (RBAC).')),
        SHELL(2, U13P, CU + c`c.login(username='house', password='kapibara123')
print(c.get('/wszystkie/').content.decode())
print(c.get('/usun/1/').status_code)`, ['anna: Morfologia: w normie | anna: Cukier: 98 mg/dl | jan: Cholesterol: 210 mg/dl\n403', 'anna: Morfologia: w normie | anna: Cukier: 98 mg/dl | jan: Cholesterol: 210 mg/dl\n200', '403\n403', 'Brak wyników\n403'], T('Lekarze mają view_wynik, ale nie delete_wynik – usuwać nie mogą.', 'Doctors have view_wynik, but not delete_wynik – they cannot delete.'), { db: U13_DB, show: ['przychodnia/views.py'] }),
        FILL(2, T('Uzupełnij widok: tylko użytkownicy z uprawnieniem do usuwania wyników, inni dostają 403.', 'Fill in the view: only users with the permission to delete results, others get 403.'), { 'przychodnia/views.py': U13P_VIEWS.replace("@permission_required('przychodnia.delete_wynik', raise_exception=True)", "@permission_required('przychodnia.___', ___=True)") }, ['delete_wynik', 'raise_exception'], T('Format <code>aplikacja.codename</code>; <code>raise_exception=True</code> daje 403.', 'The format <code>app.codename</code>; <code>raise_exception=True</code> gives 403.'), { base: U13P, db: U13_DB, check: c`client.login(username='house', password='kapibara123')
assert client.get('/usun/1/').status_code == 403
client.login(username='admin', password='kapibara123')
assertContains(client.get('/usun/1/'), 'Usunięto')` }),
        BUG(2, { 'przychodnia/views.py': U13P_VIEWS.replace("@permission_required('przychodnia.view_wynik', raise_exception=True)", "@permission_required('view_wynik', raise_exception=True)") }, 10, "@permission_required('przychodnia.view_wynik', raise_exception=True)", T('Nazwa uprawnienia musi mieć aplikację: <code>przychodnia.view_wynik</code>. Bez niej nikt (poza superużytkownikiem) go nie ma.', 'A permission name must include the app: <code>przychodnia.view_wynik</code>. Without it nobody (except a superuser) has it.'), { base: U13P, db: U13_DB, noerr: true, check: c`client.login(username='house', password='kapibara123')
assert client.get('/wszystkie/').status_code == 200, 'lekarz powinien widzieć wszystkie wyniki'` }),
        SHELL(2, U13P, c`from django.contrib.auth.models import User, Group
anna = User.objects.get(username='anna')
anna.groups.add(Group.objects.get(name='Lekarze'))
anna = User.objects.get(username='anna')
print(anna.has_perm('przychodnia.add_wynik'), anna.has_perm('przychodnia.delete_wynik'))`, ['True False', 'False False', 'True True', 'False True'], T('Po dodaniu do grupy Anna ma jej uprawnienia (add, change, view), ale nie delete. Obiekt pobieramy ponownie, bo uprawnienia są zapamiętywane w obiekcie.', 'After joining the group Anna has its permissions (add, change, view), but not delete. We fetch the object again, because permissions are cached on the object.'), { db: U13_DB }),
        DJ(3, T('Dodaj do modelu <code>Wynik</code> własne uprawnienie <code>zatwierdz_wynik</code> („Może zatwierdzać wyniki”) i widok <code>zatwierdz/&lt;pk&gt;/</code> (nazwa <code>zatwierdz</code>), który wymaga tego uprawnienia (403 bez niego) i zwraca „Zatwierdzono: …”. W danych startowych nie ma go nikt poza adminem.', 'Add a custom permission <code>zatwierdz_wynik</code> (“Może zatwierdzać wyniki”) to the <code>Wynik</code> model and a view <code>zatwierdz/&lt;pk&gt;/</code> (name <code>zatwierdz</code>) that requires it (403 without it) and returns “Zatwierdzono: …”. In the starting data nobody but admin has it.'),
          { 'przychodnia/models.py': U13_MODEL, 'przychodnia/views.py': U13P_VIEWS, 'przychodnia/urls.py': U13P['przychodnia/urls.py'] },
          { 'przychodnia/models.py': U13_MODEL.replace("    wartosc = models.CharField(max_length=50)\n", "    wartosc = models.CharField(max_length=50)\n\n    class Meta:\n        permissions = [('zatwierdz_wynik', 'Może zatwierdzać wyniki')]\n"), 'przychodnia/views.py': U13P_VIEWS.replace('from django.http import HttpResponse', 'from django.http import HttpResponse\nfrom django.shortcuts import get_object_or_404') + c`

@permission_required('przychodnia.zatwierdz_wynik', raise_exception=True)
def zatwierdz(request, pk):
    w = get_object_or_404(Wynik, pk=pk)
    return HttpResponse(f'Zatwierdzono: {w}')
`, 'przychodnia/urls.py': URLS("path('moje/', views.moje, name='moje')", "path('wszystkie/', views.wszystkie, name='wszystkie')", "path('usun/<int:pk>/', views.usun, name='usun')", "path('zatwierdz/<int:pk>/', views.zatwierdz, name='zatwierdz')") },
          c`from django.contrib.auth.models import Permission, User
p = Permission.objects.get(codename='zatwierdz_wynik')
assert p.name == 'Może zatwierdzać wyniki'
client.login(username='house', password='kapibara123')
assert client.get('/zatwierdz/1/').status_code == 403
User.objects.get(username='house').user_permissions.add(p)
assertContains(client.get('/zatwierdz/1/'), 'Zatwierdzono: Morfologia: w normie')`, T('W modelu <code>class Meta: permissions = [(\'zatwierdz_wynik\', \'Może zatwierdzać wyniki\')]</code>; widok z <code>@permission_required(\'przychodnia.zatwierdz_wynik\', raise_exception=True)</code>.', 'In the model <code>class Meta: permissions = [(\'zatwierdz_wynik\', \'Może zatwierdzać wyniki\')]</code>; the view with <code>@permission_required(\'przychodnia.zatwierdz_wynik\', raise_exception=True)</code>.'), { base: U13P, db: U13_DB }),
        DJ(3, T('Zamień widok <code>wszystkie</code> na widok klasowy <code>Wszystkie</code> (ListView z szablonem <code>przychodnia/wszystkie.html</code>) zabezpieczony <code>PermissionRequiredMixin</code> (403 bez uprawnienia). W szablonie pokaż link „Dodaj wynik” (do <code>/dodaj/</code>) tylko dla użytkowników z <code>add_wynik</code> – użyj <code>perms</code>.', 'Turn the <code>wszystkie</code> view into a class-based view <code>Wszystkie</code> (a ListView with the <code>przychodnia/wszystkie.html</code> template) protected by <code>PermissionRequiredMixin</code> (403 without the permission). In the template show a “Dodaj wynik” link (to <code>/dodaj/</code>) only for users with <code>add_wynik</code> – use <code>perms</code>.'),
          { 'przychodnia/views.py': U13P_VIEWS, 'przychodnia/urls.py': U13P['przychodnia/urls.py'], 'przychodnia/templates/przychodnia/wszystkie.html': '' },
          { 'przychodnia/views.py': U13P_VIEWS.replace('from django.http import HttpResponse', 'from django.contrib.auth.mixins import PermissionRequiredMixin\nfrom django.http import HttpResponse\nfrom django.views.generic import ListView') + c`

class Wszystkie(PermissionRequiredMixin, ListView):
    model = Wynik
    permission_required = 'przychodnia.view_wynik'
    raise_exception = True
    template_name = 'przychodnia/wszystkie.html'
`, 'przychodnia/urls.py': URLS("path('moje/', views.moje, name='moje')", "path('wszystkie/', views.Wszystkie.as_view(), name='wszystkie')", "path('usun/<int:pk>/', views.usun, name='usun')"), 'przychodnia/templates/przychodnia/wszystkie.html': c`<ul>{% for w in object_list %}<li>{{ w.pacjent }}: {{ w }}</li>{% endfor %}</ul>
{% if perms.przychodnia.add_wynik %}<a href="/dodaj/">Dodaj wynik</a>{% endif %}
` },
          c`from django.contrib.auth.models import User, Permission
client.login(username='anna', password='kapibara123')
assert client.get('/wszystkie/').status_code == 403
client.login(username='house', password='kapibara123')
r = client.get('/wszystkie/')
assertContains(r, 'jan: Cholesterol')
assertContains(r, 'Dodaj wynik')
assertTemplateUsed(r, 'przychodnia/wszystkie.html')
u = User.objects.create_user('stazysta', password='kapibara123')
u.user_permissions.add(Permission.objects.get(codename='view_wynik'))
client.login(username='stazysta', password='kapibara123')
r = client.get('/wszystkie/')
assert r.status_code == 200
assertNotContains(r, 'Dodaj wynik')`, T('<code>class Wszystkie(PermissionRequiredMixin, ListView)</code> z <code>permission_required</code> i <code>raise_exception = True</code> (mixin <b>przed</b> ListView). W szablonie <code>{% if perms.przychodnia.add_wynik %}</code>.', '<code>class Wszystkie(PermissionRequiredMixin, ListView)</code> with <code>permission_required</code> and <code>raise_exception = True</code> (the mixin <b>before</b> ListView). In the template <code>{% if perms.przychodnia.add_wynik %}</code>.'), { base: U13P, db: U13_DB }),
      ],
    },
    {
      id: 'wlasnosci', title: T('Dostęp zależny od danych', 'Data-dependent access'),
      theory: T(`<p>Role nie wystarczą, gdy decyduje <b>konkretny rekord</b>: pacjent widzi tylko <i>swoje</i> wyniki, lekarz – wyniki, które <i>sam</i> zlecił. To kontrola dostępu oparta na właściwościach (atrybutach) danych.</p>
${PRE(`@login_required
def wynik(request, pk):
    w = get_object_or_404(Wynik, pk=pk)
    if w.pacjent != request.user and w.lekarz != request.user:
        return HttpResponse('Brak dostępu', status=403)      # albo raise PermissionDenied
    ...

# lepiej: od razu zawężaj zapytanie do danych użytkownika
w = get_object_or_404(Wynik, pk=pk, pacjent=request.user)   # cudzy → 404

class MojWynik(LoginRequiredMixin, UserPassesTestMixin, DetailView):
    model = Wynik
    def test_func(self):
        return self.get_object().pacjent == self.request.user`)}
<ul><li>Sama ukryta lista linków nie chroni – ktoś może wpisać w adres <code>/wynik/3/</code> (to błąd <b>IDOR</b>).</li>
<li><b>403</b> mówi „to istnieje, ale nie dla Ciebie”; <b>404</b> nie zdradza nawet, że rekord istnieje – przy danych medycznych często lepsze.</li></ul>`,
      `<p>Roles are not enough when <b>a specific record</b> decides: a patient sees only <i>their own</i> results, a doctor – the results <i>they</i> ordered. This is access control based on data properties (attributes).</p>
${PRE(`@login_required
def wynik(request, pk):
    w = get_object_or_404(Wynik, pk=pk)
    if w.pacjent != request.user and w.lekarz != request.user:
        return HttpResponse('Brak dostępu', status=403)      # or raise PermissionDenied
    ...

# better: narrow the query to the user’s data right away
w = get_object_or_404(Wynik, pk=pk, pacjent=request.user)   # someone else’s → 404

class MojWynik(LoginRequiredMixin, UserPassesTestMixin, DetailView):
    model = Wynik
    def test_func(self):
        return self.get_object().pacjent == self.request.user`)}
<ul><li>Just hiding links does not protect – someone can type <code>/wynik/3/</code> in the address bar (an <b>IDOR</b> bug).</li>
<li><b>403</b> says “this exists, but not for you”; <b>404</b> does not even reveal that the record exists – often better for medical data.</li></ul>`),
      ex: [EX(U13O, T('Zaloguj się jako anna i spróbuj otworzyć /wynik/3/ (wynik Jana).', 'Log in as anna and try to open /wynik/3/ (Jan’s result).'), { req: ['/wynik/1/'], db: U13_DB })],
      tasks: [
        SHELL(1, U13O, CU + c`c.login(username='anna', password='kapibara123')
print(c.get('/wynik/1/').status_code, c.get('/wynik/3/').status_code)`, ['200 403', '200 200', '403 403', '200 404'], T('Wynik 1 należy do Anny, wynik 3 – do Jana.', 'Result 1 belongs to Anna, result 3 – to Jan.'), { db: U13_DB, show: ['przychodnia/views.py'] }),
        SHELL(1, U13O, CU + c`c.login(username='house', password='kapibara123')
print(c.get('/wynik/3/').content.decode())`, ['jan: Cholesterol: 210 mg/dl', 'Brak dostępu', 'anna: Cholesterol: 210 mg/dl', '403'], T('Lekarz, który zlecił badanie, ma dostęp do wyniku.', 'The doctor who ordered the test has access to the result.'), { db: U13_DB, show: ['przychodnia/views.py'] }),
        QZ(1, T('Pacjent zmienia w adresie <code>/wynik/1/</code> na <code>/wynik/2/</code> i widzi cudzy wynik. Jak nazywa się ten błąd?', 'A patient changes <code>/wynik/1/</code> to <code>/wynik/2/</code> in the address and sees someone else’s result. What is this bug called?'), ['IDOR (Insecure Direct Object Reference)', 'XSS', 'CSRF', 'SQL injection'], T('Serwer musi sprawdzić właściciela rekordu przy każdym żądaniu.', 'The server must check the record’s owner on every request.')),
        SHELL(2, U13O, c`from django.test import Client
from django.contrib.auth.models import User
c = Client()
c.login(username='admin', password='kapibara123')
print(c.get('/wynik/1/').status_code)`, ['403', '200', '404', '302'], T('Warunek w widoku sprawdza tylko pacjenta i lekarza – nawet superużytkownik dostaje 403. Uprawnienia i reguły na danych to osobne mechanizmy.', 'The view condition only checks the patient and the doctor – even a superuser gets 403. Permissions and data rules are separate mechanisms.'), { db: U13_DB, show: ['przychodnia/views.py'] }),
        FILL(2, T('Uzupełnij widok: pacjent widzi tylko swoje wyniki, a cudze dają 404.', 'Fill in the view: a patient sees only their own results, and others’ give 404.'), { 'przychodnia/views.py': c`from django.contrib.auth.decorators import login_required
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from .models import Wynik


@login_required
def wynik(request, pk):
    w = get_object_or_404(Wynik, pk=pk, ___=request.___)
    return HttpResponse(f'{w.pacjent}: {w}')
` }, ['pacjent', 'user'], T('Dodatkowy warunek w zapytaniu: <code>pacjent=request.user</code>.', 'An extra condition in the query: <code>pacjent=request.user</code>.'), { base: U13O, db: U13_DB, check: c`client.login(username='jan', password='kapibara123')
assertContains(client.get('/wynik/3/'), 'Cholesterol')
assert client.get('/wynik/1/').status_code == 404` }),
        BUG(2, { 'przychodnia/views.py': U13O_VIEWS.replace('    if w.pacjent != request.user and w.lekarz != request.user:', '    if w.pacjent != request.user or w.lekarz != request.user:') }, 9, '    if w.pacjent != request.user and w.lekarz != request.user:', T('Z <code>or</code> warunek jest prawdziwy prawie zawsze – pacjent nie jest lekarzem, więc nawet właściciel dostaje 403. Odmawiamy, gdy użytkownik nie jest <b>ani</b> pacjentem, <b>ani</b> lekarzem – <code>and</code>.', 'With <code>or</code> the condition is almost always true – the patient is not the doctor, so even the owner gets 403. We refuse when the user is <b>neither</b> the patient <b>nor</b> the doctor – <code>and</code>.'), { base: U13O, db: U13_DB, noerr: true, check: c`client.login(username='anna', password='kapibara123')
assert client.get('/wynik/1/').status_code == 200, 'Anna ma widzieć swój wynik'` }),
        DJ(3, T('Zamień widok na klasę <code>WynikView</code> (DetailView) z <code>LoginRequiredMixin</code> i <code>UserPassesTestMixin</code>: dostęp ma pacjent i lekarz, który zlecił badanie. Odmowa – 403. Szablon <code>przychodnia/wynik_detail.html</code> wypisuje „pacjent: badanie: wartość”.', 'Turn the view into a class <code>WynikView</code> (DetailView) with <code>LoginRequiredMixin</code> and <code>UserPassesTestMixin</code>: access for the patient and the ordering doctor. Refusal – 403. The <code>przychodnia/wynik_detail.html</code> template prints “patient: test: value”.'),
          { 'przychodnia/views.py': U13O_VIEWS, 'przychodnia/urls.py': U13O['przychodnia/urls.py'], 'przychodnia/templates/przychodnia/wynik_detail.html': '' },
          { 'przychodnia/views.py': c`from django.contrib.auth.mixins import LoginRequiredMixin, UserPassesTestMixin
from django.views.generic import DetailView
from .models import Wynik


class WynikView(LoginRequiredMixin, UserPassesTestMixin, DetailView):
    model = Wynik

    def test_func(self):
        w = self.get_object()
        return self.request.user in (w.pacjent, w.lekarz)
`, 'przychodnia/urls.py': URLS("path('wynik/<int:pk>/', views.WynikView.as_view(), name='wynik')"), 'przychodnia/templates/przychodnia/wynik_detail.html': '{{ object.pacjent }}: {{ object }}\n' },
          c`assert client.get('/wynik/1/').status_code == 302, 'gość → logowanie'
client.login(username='anna', password='kapibara123')
assertContains(client.get('/wynik/1/'), 'anna: Morfologia: w normie')
assert client.get('/wynik/3/').status_code == 403
client.login(username='house', password='kapibara123')
assertContains(client.get('/wynik/3/'), 'jan: Cholesterol')
assert 'UserPassesTestMixin' in read('przychodnia/views.py')`, T('<code>class WynikView(LoginRequiredMixin, UserPassesTestMixin, DetailView)</code> z <code>test_func</code> zwracającym <code>self.request.user in (w.pacjent, w.lekarz)</code>.', '<code>class WynikView(LoginRequiredMixin, UserPassesTestMixin, DetailView)</code> with <code>test_func</code> returning <code>self.request.user in (w.pacjent, w.lekarz)</code>.'), { base: U13O, db: U13_DB }),
        DJ(3, T('Dodaj listę <code>/wyniki/</code> (nazwa <code>wyniki</code>, tylko dla zalogowanych): pacjent widzi swoje wyniki, lekarz (członek grupy „Lekarze”) – wyniki, które zlecił, a superużytkownik – wszystkie. Wypisz „pacjent: badanie” oddzielone „ | ”, kolejność według id.', 'Add a list <code>/wyniki/</code> (name <code>wyniki</code>, logged-in users only): a patient sees their results, a doctor (a member of the “Lekarze” group) – the results they ordered, and a superuser – all. Print “patient: test” separated by “ | ”, ordered by id.'),
          { 'przychodnia/views.py': U13O_VIEWS, 'przychodnia/urls.py': U13O['przychodnia/urls.py'] },
          { 'przychodnia/views.py': U13O_VIEWS + c`

@login_required
def wyniki(request):
    u = request.user
    if u.is_superuser:
        qs = Wynik.objects.all()
    elif u.groups.filter(name='Lekarze').exists():
        qs = Wynik.objects.filter(lekarz=u)
    else:
        qs = Wynik.objects.filter(pacjent=u)
    return HttpResponse(' | '.join(f'{w.pacjent}: {w.badanie}' for w in qs.order_by('id')))
`, 'przychodnia/urls.py': URLS("path('wynik/<int:pk>/', views.wynik, name='wynik')", "path('wyniki/', views.wyniki, name='wyniki')") },
          c`from django.test import Client
def lista(n):
    c = Client(); c.login(username=n, password='kapibara123')
    return c.get('/wyniki/').content.decode()
assert lista('anna') == 'anna: Morfologia | anna: Cukier', lista('anna')
assert lista('jan') == 'jan: Cholesterol'
assert lista('house') == 'anna: Morfologia | anna: Cukier | jan: Cholesterol'
from django.contrib.auth.models import User, Group
dr = User.objects.create_user('quinn', password='kapibara123')
dr.groups.add(Group.objects.get(name='Lekarze'))
assert lista('quinn') == '', 'nowy lekarz nie zlecił jeszcze żadnych badań'
assert lista('admin').count('|') == 2
assert client.get('/wyniki/').status_code == 302`, T('Trzy gałęzie: <code>is_superuser</code> → all; <code>u.groups.filter(name=\'Lekarze\').exists()</code> → <code>filter(lekarz=u)</code>; w pozostałych <code>filter(pacjent=u)</code>.', 'Three branches: <code>is_superuser</code> → all; <code>u.groups.filter(name=\'Lekarze\').exists()</code> → <code>filter(lekarz=u)</code>; otherwise <code>filter(pacjent=u)</code>.'), { base: U13O, db: U13_DB }),
        QZ(3, T('Kiedy przy cudzym rekordzie lepiej zwrócić 404 niż 403?', 'When is it better to return 404 than 403 for someone else’s record?'), [T('Gdy już sam fakt istnienia rekordu jest poufny (np. wynik badania)', 'When the mere existence of the record is confidential (e.g. a test result)'), T('Zawsze – 403 jest przestarzałe', 'Always – 403 is outdated'), T('Gdy użytkownik nie jest zalogowany', 'When the user is not logged in'), T('Nigdy', 'Never')], T('404 nie pozwala „przeliczyć”, ile rekordów istnieje.', '404 does not let anyone “count” how many records exist.')),
      ],
    },
  ],
});
