# KapiPasta - Django – kontekst do nowej rozmowy

Gamifikowana aplikacja do nauki **Django** z kapibarą Kapi. Przygotowuje do egzaminu zawodowego **INF.04**, do części o aplikacjach internetowych po stronie serwera. **Uczy tylko Django.** Python pojawia się tylko w kodzie Django, np. w logice widoków. Nie ma działów z JavaScriptem, jQuery, Angularem, Reactem ani WordPressem (React jest w KapiPasta React). Jest siostrzaną aplikacją KapiPasta - Python (`thecappiestsoft/KapiPasta-Python`), KapiPasta - C# (`thecappiestsoft/KapiPasta-CS`) i KapiPasta React (`thecappiestsoft/KapiPasta-React`). Ma tę samą kapibarę, ten sam system XP, odznak i ocen oraz ten sam panel nauczyciela.

Repozytorium: `thecappiestsoft/KapiPasta-Django`. Kod aplikacji pochodzi z KapiPasta-React (najnowsza struktura: `content/*.js`, `js/seal.js`, `tools/build.js`). Silnik KapiReact zastępuje w niej **KapiDjango** (Python w przeglądarce).

## Aplikacja

* Statyczna strona na GitHub Pages, bez serwera i bez bazy. Stopka: „© 2026 CappySoft.pl”.
* Kod ucznia uruchamia się naprawdę, w przeglądarce, przez **Pyodide** (Python 3.12 w WebAssembly, w Web Workerze, z limitem kroków na pętle nieskończone).
* **KapiDjango** (`python/kapidjango/`) to lekki pakiet w czystym Pythonie z podzbiorem API Django pod tymi samymi importami. Uczeń pisze więc `from django.db import models`, `from django.shortcuts import render` i tak dalej, czyli kod identyczny z prawdziwym Django 5.x. Silnik obejmuje:
  * `django.http`: HttpResponse, JsonResponse, redirect, Http404, statusy;
  * `django.urls`: path i konwertery, include, name, reverse;
  * szablony DTL: zmienne, filtry, `if`/`for`/`url`/`csrf_token`, dziedziczenie szablonów, `static`, autoescape;
  * ORM w pamięci: pola, migracje (makemigrations/migrate symulowane), QuerySet (filter/exclude/get/order_by/lookupy `__`), ForeignKey/ManyToMany, `create`/`save`/`update`/`delete`;
  * `django.forms`: Form, ModelForm, walidacja, `cleaned_data`, `errors`;
  * ciasteczka, sesje i `django.contrib.auth`: User, authenticate/login/logout, `login_required`, `permission_required`, grupy i uprawnienia, `is_active`;
  * CSRF, upload plików (`request.FILES`, wirtualny `MEDIA_ROOT`), `django.test.Client` i `TestCase`;
  * `manage.py` w terminalu: `runserver`, `makemigrations`, `migrate`, `createsuperuser`, `test`, `shell`.
* Te same pliki silnika uruchamia `tools/build.js` (przez lokalne `python3`) przy budowaniu. Każdy przykład, odpowiedź quizu i rozwiązanie jest więc sprawdzane tym samym kodem, który działa u ucznia.
* Strona wyrenderowana przez Django pokazuje się w podglądzie przeglądarki (iframe `srcdoc`, bez uruchamiania skryptów). Linki i formularze w podglądzie wysyłają żądania do KapiDjango.
* Wygląd IDE: domyślnie **PyCharm**, do wyboru **VS Code**. Wygląd PyCharma jest przejęty z KapiPasta-Python. Motyw jasny lub ciemny (przełącznik z samymi ikonami), język PL | EN.
* Panele jak w prawdziwym środowisku:
  * drzewo projektu (`projekt/settings.py`, `urls.py`, `aplikacja/models.py`, `views.py`, `templates/…`);
  * terminal z `python manage.py …`;
  * podgląd przeglądarki z paskiem adresu i DevTools (zakładka Sieć: żądania, statusy, nagłówki, ciasteczka; zakładka Aplikacja: ciasteczka i sesja);
  * Postman (żądania GET/POST/… z nagłówkami, ciałem i ciasteczkami);
  * podgląd bazy (tabele modeli, jak w DB Browser for SQLite);
  * panel administracyjny Django (`/admin/`).
* Klimaty: tylko 3.
  * 💻 **Informatyk**: helpdesk, zgłoszenia, serwerownia;
  * 🩺 **Lekarz**: przychodnia, pacjenci, wizyty;
  * 🛒 **Sprzedawca**: sklep, produkty, koszyk, zamówienia.

  Klimat zmienia nazwy działów i poziomów, strój Kapi, dekoracje oraz dane przykładowe w części zadań (pole `theme`).
* Etapy: 🌱 **Odkrywca** / 🚀 **Praktyk** / 🏆 **Mistrz**. Odkrywca widzi zadania podstawowe, Praktyk podstawowe i średnie, a Mistrz wszystkie.

## Stan treści

* **15 działów, 50 lekcji, 600 zadań.** W każdym dziale jest dokładnie 15 podstawowych, 15 średnich i 10 zaawansowanych zadań; build tego pilnuje. Ogólna liczba działów, lekcji i zadań wynika z materiału i może się zmienić, ale proporcja 15/15/10 na dział zostaje.
* Typy zadań:
  * **quiz**: „co wypisze program”, „co zwróci widok / co odpowie serwer” (status i treść), „co wyrenderuje szablon” oraz zwykłe pytanie. Poprawną odpowiedź build sprawdza, uruchamiając kod;
  * **uzupełnianie luk** (`___`);
  * **znajdź błąd** (klik w linię, także w wielu plikach, np. `urls.py` + `views.py`): błędy wykonania, błędy Django (NoReverseMatch, TemplateDoesNotExist, DoesNotExist, CSRF 403…) i błędy logiczne;
  * **pisanie kodu z testami**: skrypt Pythona (konsola), projekt Django sprawdzany przez `Client` (żądania, formularze, logowanie, sesje, stan bazy), widok JSON sprawdzany jak w Postmanie oraz „odtwórz stronę” (szablon ma wyrenderować HTML jak wzór).
* **Bez pytań o same kody błędów i nazwy wyjątków na pamięć**, bo na egzaminie ich nie ma. Komunikaty (traceback, `NameError`, `NoReverseMatch`…) występują tylko w zadaniach „Znajdź błąd”, jako wskazówka. Statusy HTTP (200/301/302/403/404/500) są częścią materiału o protokole HTTP, więc mogą wystąpić w pytaniach.
* Treść: `content/00_helpers.js` (helpery) oraz `content/01_….js` … `content/15_….js` (jeden plik na dział, PL i EN razem, `CH({...})`).
  * Teksty: `T('polski', 'English')` albo w jednym napisie `«polski|English»`.
  * Kod: ``c`…` `` (String.raw). `\n` zostaje dosłownie, więc nowe linie piszemy naprawdę.
  * `PROJ(app, pliki, {apps, settings, prefix})` składa projekt: `manage.py`, `projekt/settings.py` z aplikacją w INSTALLED_APPS oraz `projekt/urls.py` z `include`, gdy aplikacja ma `urls.py`. Bazowe ustawienia odpowiadają `startproject`: `LANGUAGE_CODE = 'en-us'`, `TIME_ZONE = 'UTC'`.
  * Zadania (pierwsza opcja quizu jest poprawna; build to sprawdza, a aplikacja miesza kolejność):
    * `OUT(l, kod, opcje, why)`: co wypisze skrypt Pythona;
    * `QZ(l, pytanie, opcje, why, {code})`: zwykłe pytanie;
    * `TPL(l, szablon, ctx, opcje, why)`: co wyrenderuje szablon;
    * `RESP(l, projekt, żądanie, opcje, why)`: co odpowie serwer, np. opcja `'200 Witaj, Ola!'`;
    * `FILL(l, q, kod|pliki, odpowiedzi, why, {expect | check, base})`: luki;
    * `BUG(l, kod|pliki, linia, poprawka, why, {file, act, path, noerr, check, base})`: znajdź błąd;
    * `CODE(l, q, start, rozw, testy, hint)`: skrypt z testami wejście/wyjście;
    * `DJ(l, q, start, rozw, check, hint, {base, db})`: projekt Django sprawdzany skryptem z `client`, `assertContains` i podobnymi;
    * `EX(kod|pliki, podpis, {req, cmd, db})`: przykład w teorii; build wykonuje żądania i polecenia, a wynik zapisuje do kursu.
* **Nie zmieniać kolejności zadań w opublikowanych lekcjach** (ID = `lekcja-indeks`). Nowe zadania dopisuje się tylko na końcu lekcji.

## Działy i lekcje (tylko Django, zgodnie z kartą przedmiotu INF.04)

| # | Dział | Lekcje | Z karty przedmiotu |
|---|---|---|---|
| 1 | Aplikacje WWW | 1. Klient–serwer, HTTP i HTTPS (metody, statusy, nagłówki) · 2. Ciasteczka i sesje w HTTP, FTP, SSH · 3. Droga żądania w Django (request → URL → widok → response) | wprowadzenie do aplikacji WWW (2h) |
| 2 | Start z Django | 1. Instalacja: venv, pip, startproject, runserver · 2. Projekt: settings.py, INSTALLED_APPS, manage.py · 3. Aplikacje: startapp, struktura plików | instalacja frameworka, pierwsze uruchomienie (1h) |
| 3 | Widoki | 1. Pierwszy widok, HttpResponse · 2. Logika w widoku: zmienne, warunki, pętle i funkcje Pythona · 3. JsonResponse, redirect, Http404 | pobieranie danych z widoków; wbudowane instrukcje i funkcje |
| 4 | URL-e | 1. path i konwertery · 2. include i przestrzenie nazw · 3. name, reverse, `{% url %}` | zarządzanie URL-ami (2h) |
| 5 | Szablony | 1. Zmienne i filtry · 2. Tagi if i for · 3. Dziedziczenie szablonów, include | dynamiczna generacja stron |
| 6 | Pliki | 1. Pliki statyczne (static, STATIC_URL) · 2. Przesyłanie plików (FileField, MEDIA, request.FILES) · 3. Odczyt i zapis plików, CSV, FileResponse | obsługa plików |
| 7 | Modele | 1. Modele i pola · 2. Migracje, połączenie z bazą (DATABASES) · 3. Metody modelu, `__str__`, Meta | tworzenie modeli, nawiązanie połączenia z bazą (2h) |
| 8 | Zapytania ORM | 1. all, filter, exclude, get · 2. Lookupy, order_by, Q i F · 3. Agregacje i liczenie · 4. Relacje ForeignKey i ManyToMany | zarządzanie tabelami i rekordami (3h) |
| 9 | Operacje na danych (CRUD) | 1. Dodawanie rekordów · 2. Modyfikacja · 3. Usuwanie, get_object_or_404 · 4. Stan aplikacji zależny od danych | wpisywanie, usuwanie, modyfikacja rekordów; analiza stanu aplikacji (2h) |
| 10 | Formularze | 1. Formularz HTML: GET i POST, CSRF · 2. Form i walidacja · 3. ModelForm – zmiana danych z formularza · 4. Własna walidacja (clean) i komunikaty | metody przesyłania danych, formularze w Django (2h) |
| 11 | Widoki klasowe | 1. View i TemplateView · 2. ListView i DetailView · 3. CreateView, UpdateView, DeleteView | dynamiczna generacja stron |
| 12 | Ciasteczka i sesje | 1. Ciasteczka: set_cookie, COOKIES · 2. Sesje: request.session · 3. Koszyk i licznik w sesji, messages | ciasteczka i sesje |
| 13 | Użytkownicy | 1. Logowanie i wylogowanie, login_required · 2. Rejestracja, dodawanie, usuwanie i blokowanie (is_active) · 3. Grupy i uprawnienia (role-based) · 4. Uprawnienia zależne od danych (property-based) | administracja użytkownikami (3h) |
| 14 | Admin i bezpieczeństwo | 1. Panel administracyjny · 2. Cyberbezpieczeństwo: XSS, SQL injection, CSRF, hasła · 3. Wdrożenie: DEBUG, ALLOWED_HOSTS, SECRET_KEY, collectstatic, WSGI | zasady cyberbezpieczeństwa; wdrożenie na serwerze |
| 15 | Testy i błędy | 1. Testy: TestCase i Client · 2. Analiza błędów: traceback i strona błędu Django · 3. Debuger w przeglądarce (DevTools: Sieć, ciasteczka) · 4. Projekt końcowy w klimacie (helpdesk, przychodnia, sklep) | walidacja kodu, testy, poprawianie błędów, debuger |

Razem 50 lekcji i 600 zadań.

## Ocenianie i grywalizacja

* Półgwiazdki to oceny 1–6 z odsetka zrobionych zadań: <30% = 1, 30% = 2, 50% = 3, 75% = 4, 90% = 5, 100% = 6 (`GRADE_MIN` w `js/app.js`). ★★★ = 100%.
* Kapibara w birecie oznacza, że wszystkie zadania lekcji lub działu zostały zrobione za pierwszym razem.
* Ocena działu widoczna jest w eksploratorze, na stronie startowej, w profilu, w panelu nauczyciela i w CSV.
* Aplikacja zapisuje czas zadań: liczy go tylko wtedy, gdy zadanie jest na ekranie i karta jest widoczna, a jeden odcinek trwa maksymalnie 10 minut. Zapisuje też wyjścia z aplikacji (zmiana karty lub okna). Oba widać u nauczyciela w kolumnach ⏱ i 👀.

## Panel nauczyciela

* PIN ma co najmniej 6 cyfr (PBKDF2, blokada po 5 błędach).
* Funkcje panelu:
  * import plików postępu, tabela klasy, oceny działów, szczegóły ucznia i eksport CSV;
  * edycja progów ocen;
  * weryfikacja rozwiązań: uruchamia kod ucznia z pliku postępu w KapiDjango;
  * kolumna 🛡️ wiarygodności.
* Odblokowanie działów: kod `KAPI-<maska>-<suma>` albo link `#unlock-kapi-…`. Uczeń wpisuje kod w Ustawieniach, a nowy kod zastępuje poprzedni.

## Bezpieczeństwo (ograniczenia)

* Odpowiedzi w `js/data/course.js` są zaplombowane (skróty i zakodowane teksty, `js/seal.js`). To zaciemnienie, nie szyfrowanie.
* Plik postępu da się podrobić. Pełna ochrona wymagałaby serwera; opisuje to README w sekcji „Bezpieczeństwo”.

## Sposób pracy

* Przed każdym commitem uruchom pełny `node tools/build.js`, nie samo `--check`. Build wywołuje `python3` (3.12+, bez instalowania Django) i sprawdza wszystkie zadania silnikiem KapiDjango. CI sprawdza, czy `js/data/course.js` jest aktualny.
* Zmiany wchodzą przez gałąź, PR i merge (squash) do `main`. GitHub Pages wdraża się automatycznie.
* Wersja w jednym pliku: `node tools/bundle.js` tworzy `dist/kapipasta-django.html`. Pyodide i tak ładuje się z CDN.
* Opublikowana strona jest dostępna w Claude (artefakt).

## Rozwiązane (przejęte z KapiPasta-React)

* W Ustawieniach ucznia nie ma już przełącznika „Odblokuj wszystkie rozdziały”. Odblokowuje tylko nauczyciel, kodem albo linkiem.
* Progi ocen ustawione w panelu nauczyciela jadą w kodzie odblokowania (`KAPI-<maska>-G<progi>-<suma>`), więc uczniowie liczą oceny tak samo jak nauczyciel.

## Uproszczenia silnika (opisane w README)

* Hasła: PBKDF2-SHA256 z 1000 iteracji zamiast 870 000, żeby logowanie w przeglądarce nie trwało kilku sekund. Format zapisu jest taki sam jak w Django.
* Baza: SQLite w pamięci. Przy `migrate` tabele powstają ze stanu plików migracji, a nie z modeli, więc „zmiana modelu bez migracji” daje prawdziwy błąd „no such column”.
* Panel admina ma listę z wyszukiwaniem, filtrami, sortowaniem i stronicowaniem oraz dodawanie, edycję i usuwanie z potwierdzeniem. Nie ma historii zmian i akcji zbiorczych.
* Podgląd przeglądarki nie uruchamia JavaScriptu stron, bo kurs obejmuje tylko Django.

## Pytania i wątpliwości

* Zadaję je przed większymi zmianami.
