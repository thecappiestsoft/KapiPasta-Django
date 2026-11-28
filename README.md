# KapiPasta - Django 🐍🦫

Aplikacja do nauki **Django** z grywalizacją i kapibarą Kapi – pod egzamin zawodowy **INF.04**. Wygląda jak IDE – domyślnie **PyCharm**, do wyboru **Visual Studio Code** – ma **15 działów, 50 lekcji i 600 zadań** (PL + EN). Kod uczniów uruchamia się naprawdę, w przeglądarce: prawdziwy Python (Pyodide) i silnik **KapiDjango** – podzbiór Django 5.1 napisany w czystym Pythonie, z tymi samymi ścieżkami importów (`django.db.models`, `django.shortcuts`, `django.test`…).

Siostrzane aplikacje: **KapiPasta - Python**, **KapiPasta - C#** i **KapiPasta - React** (ta sama kapibara, ten sam system XP, odznak, ocen i panelu nauczyciela).

To statyczna strona: bez serwera, bez bazy i bez kroku budowania w przeglądarce. Wystarczy GitHub Pages.

© 2026 CappySoft.pl

---

## Co jest w środku

- **Etapy nauki:** 🌱 Odkrywca, 🚀 Praktyk, 🏆 Mistrz – uczeń widzi zadania do wybranego poziomu.
- **40 zadań w każdym dziale:** 15 podstawowych + 15 średnich + 10 zaawansowanych (pilnuje tego `tools/build.js`). Odkrywca rozwiązuje 15, Praktyk 30, Mistrz 40 – i z tego dostaje **ocenę działu 1–6**.
- **Klimaty grywalizacji:** 💻 Informatyk (serwerownia, zgłoszenia), 🩺 Lekarz (przychodnia, pacjenci, wizyty), 🛒 Sprzedawca (sklep, magazyn, zamówienia) – nazwy działów, poziomów, czapka Kapi, dekoracje.
- **Wygląd IDE:** PyCharm (domyślnie) albo VS Code, jasny/ciemny motyw (przełącznik z samymi ikonami), PL | EN.
- **Typy zadań:**
  - quiz „co wypisze program / co wyrenderuje szablon / co odpowie serwer / co wypisze `manage.py shell`” – poprawna odpowiedź jest sprawdzana przy budowaniu przez uruchomienie kodu w silniku,
  - uzupełnianie luk,
  - znajdź błąd (kliknięcie linii) – błędy wykonania (komunikat i numer linii jak w Django), błędy szablonów, błędy sprawdzania systemu i błędy logiczne,
  - pisanie kodu z testami: skrypty Pythona oraz **projekty Django** (modele, widoki, szablony, formularze, użytkownicy) sprawdzane jak w `django.test` – klientem testowym i asercjami.
- **Panele jak w prawdziwym środowisku:** terminal (`django-admin`, `python manage.py …`, `pip`, `venv`), log `runserver`, przeglądarka z paskiem adresu, DevTools (sieć, ciasteczka, sesja), wbudowany **Postman**, podgląd bazy SQLite z konsolą SQL, panel administratora Django.
- **Przykłady:** każdy z animowaną sceną z Kapi i przyciskiem ▶ Uruchom na żywo. **Plac zabaw** z całym projektem Django (drzewo plików, terminal, przeglądarka) albo zwykłym skryptem Pythona.
- **Postęp i nauczyciel:** zakodowany plik postępu, panel nauczyciela z PIN-em, tabelą klasy, eksportem CSV, weryfikacją rozwiązań i odblokowywaniem działów.

### Działy

| # | dział | lekcje |
|---|---|---|
| 1 | Aplikacje WWW | HTTP i adresy, HTML/CSS/JS, ciasteczka/sesje/FTP/SSH |
| 2 | Start z Django | środowisko i venv, projekt i aplikacja, runserver i struktura |
| 3 | Widoki | widok i HttpResponse, logika w widoku, JSON |
| 4 | Adresy URL | path i konwertery, include i przestrzenie nazw, name/reverse/`{% url %}` |
| 5 | Szablony | zmienne i filtry, warunki i pętle, dziedziczenie i include |
| 6 | Pliki | pliki statyczne, przesyłanie plików (FILES, FileField, MEDIA), odczyt/zapis, CSV, FileResponse |
| 7 | Modele | modele i pola, migracje i DATABASES, metody/`__str__`/Meta |
| 8 | Zapytania ORM | all/filter/exclude/get, lookupy/order_by/Q/F, agregacje, ForeignKey i ManyToMany |
| 9 | CRUD | dodawanie, modyfikacja, usuwanie i `get_object_or_404`, strona zależna od danych |
| 10 | Formularze | HTML GET/POST i CSRF, `forms.Form`, ModelForm, `clean` i komunikaty |
| 11 | Widoki klasowe | View/TemplateView, ListView/DetailView, Create/Update/DeleteView |
| 12 | Ciasteczka i sesje | ciasteczka, sesje, koszyk/licznik i messages |
| 13 | Użytkownicy | logowanie, rejestracja i zarządzanie kontami, grupy i uprawnienia (role), dostęp zależny od danych |
| 14 | Admin i bezpieczeństwo | panel administratora, XSS/SQL injection/CSRF/hasła, wdrożenie |
| 15 | Testy i błędy | TestCase i Client, traceback i strona błędu, debugowanie i DevTools, projekt końcowy |

Pełny opis działów, efektów kształcenia i zasad treści: [`docs/KONTEKST.md`](docs/KONTEKST.md).

## Struktura projektu

```
index.html                  ← strona startowa (GitHub Pages serwuje ją z katalogu głównego)
.nojekyll                   ← wyłącza Jekylla na GitHub Pages
icon.svg                    ← ikona (dj + kapibara)
css/styles.css              ← wygląd IDE (PyCharm / VS Code × jasny / ciemny), klimaty, panele
js/
  app.js                    ← aplikacja: widoki, zadania, terminal, przeglądarka, Postman, baza, postęp, oceny, odblokowania
  teacher.js                ← panel nauczyciela
  i18n.js                   ← teksty interfejsu PL/EN, klimaty (WORDS), odznaki (BADGES)
  scenes.js                 ← kapibara Kapi i animowane sceny przykładów
  seal.js                   ← plombowanie odpowiedzi (skróty + zaciemnienie)
  kd.js                     ← klient silnika: Web Worker z Pyodide (albo ?kd=local – serwer deweloperski)
  data/course.js            ← WYGENEROWANY kurs (nie edytuj ręcznie)
  data/engine.js            ← WYGENEROWANE pliki silnika KapiDjango (ładowane do Pyodide)
python/
  kapidjango/kapi.py        ← most JS ↔ Python: boot, manage, http, check, shell, render_template
  kapidjango/django/…       ← silnik KapiDjango (podzbiór Django 5.1)
  tests/test_engine.py      ← test regresji silnika („ENGINE OK”)
content/
  00_helpers.js             ← pomocnicze funkcje treści (T, QZ, OUT, TPL, RESP, SHELL, FILL, BUG, CODE, DJ, EX, PROJ, APP…)
  01_www.js … 15_testy.js
  99_sample.js              ← startowy projekt placu zabaw
tools/
  build.js                  ← sprawdza CAŁY kurs (PL i EN) w silniku i zapisuje js/data/course.js i engine.js
  kdserver.py               ← silnik dla build.js (python3, protokół JSON-lines)
  devserver.py              ← serwer deweloperski: pliki + /kd/<funkcja> (tryb ?kd=local bez Pyodide)
  bundle.js                 ← wersja jednoplikowa: dist/kapipasta-django.html
.github/workflows/verify.yml← CI: test silnika i sprawdzenie kursu przy każdym pushu
```

## Uruchomienie lokalne

```bash
python3 -m http.server 8000      # → http://localhost:8000
```

Przy pierwszym uruchomieniu przeglądarka pobiera Pyodide 0.26.4 z CDN jsDelivr (ok. 10 MB, potem z pamięci podręcznej). Bez internetu można uruchomić tryb deweloperski, w którym kod wykonuje lokalny python3:

```bash
python3 tools/devserver.py 8765  # → http://localhost:8765/?kd=local
```

Strona działa też po otwarciu `dist/kapipasta-django.html` bezpośrednio z dysku (wersja jednoplikowa; Pyodide nadal z CDN).

## Publikacja na GitHub Pages

1. Wrzuć zawartość katalogu do repozytorium `KapiPasta-Django`.
2. *Settings → Pages → Deploy from a branch → `main` / `(root)`*.
3. Po minucie strona jest pod `https://<użytkownik>.github.io/KapiPasta-Django/`.

## Edycja treści (lekcje i zadania)

Treść jest w `content/NN_*.js`. Po każdej zmianie (wymaga Node 22 i python3):

```bash
node tools/build.js              # sprawdza wszystko i zapisuje js/data/course.js oraz engine.js
node tools/build.js --only=08    # szybciej: tylko wybrane działy (bez zapisu)
node tools/build.js --check      # tylko sprawdzenie + czy pliki w js/data są aktualne
python3 python/tests/test_engine.py   # test silnika po zmianach w python/
```

Build **uruchamia każdy przykład, każdy quiz i każde rozwiązanie** w obu językach. Sprawdza m.in.: że poprawna opcja quizu naprawdę wychodzi (i żadna inna), że kod „znajdź błąd” zgłasza błąd w podanym pliku i linii, a poprawka go usuwa, że rozwiązanie przechodzi sprawdzenie, a kod startowy – nie, że każdy dział ma 15/15/10 zadań, i że identyfikatory lekcji się nie powtarzają. Wynik jest powtarzalny (stały czas „teraz” = 14.03.2026 12:00 UTC, deterministyczne losowanie), więc CI może porównać pliki.

- Teksty: `T('polski', 'English')` albo krótko `'«polski|English»'`.
- Kod piszemy w `` c`...` `` (String.raw): `\n` zostaje jako `\n` w kodzie Pythona – dlatego nowe linie piszemy naprawdę jako nowe linie.
- **Nie zmieniaj kolejności opublikowanych zadań** – identyfikator zadania to `lekcja-indeks`, a postęp uczniów jest do niego przypięty. Nowe zadania dopisuj na końcu lekcji (pilnując 15/15/10 w dziale).
- **Bez pytań o same kody błędów** – kody błędów pojawiają się tylko w komunikatach w zadaniach „znajdź błąd”.

### Pomocnicze funkcje (content/00_helpers.js)

| funkcja | zadanie |
|---|---|
| `PROJ(app, pliki, { apps, settings, prefix })`, `APP(app, views, urls, inne)` | projekt Django: dokłada `manage.py`, `projekt/settings.py` (jak ze startproject), `apps.py`, `models.py`, `projekt/urls.py` z `include` |
| `QZ(l, pytanie, opcje, why, { code })` | quiz z pytaniem (pierwsza opcja = poprawna; w aplikacji opcje są mieszane) |
| `OUT(l, kod, opcje, why)` | „co wypisze program” – zwykły Python |
| `TPL(l, szablon, ctx, opcje, why, { tplfiles })` | „co wyrenderuje szablon”; `tplfiles` – szablony do `include`/`extends` |
| `RESP(l, projekt, żądanie, opcje, why, { db })` | „co odpowie serwer” – opcja to `'200 tekst strony'` albo sam status; żółta strona DEBUG i odmowa CSRF dają sam status. `żądanie`: `'/ścieżka'` albo `{ method, path, data, form: true }` (`form` – POST z formularza strony, z tokenem CSRF) |
| `SHELL(l, projekt, kod, opcje, why, { db, show })` | „co wypisze `manage.py shell`” – kod w projekcie z danymi |
| `FILL(l, polecenie, kod \| pliki, ans, why, { expect, check, base })` | luki `___`; `ans: ['x', ['y', 'y2']]` |
| `BUG(l, kod \| pliki, linia, poprawka, why, { file, path, act, noerr, check, cause, base, db })` | znajdź błąd (linia od 0); `noerr` – błąd logiczny (z `check`), `cause` – błąd zgłaszany w innym miejscu niż przyczyna, `act` – skrypt wywołujący błąd |
| `CODE(l, polecenie, start, sol, tests, hint)` | skrypt Pythona; `tests: [{ in, out }]` |
| `DJ(l, polecenie, start, sol, check, hint, { base, db })` | projekt Django sprawdzany skryptem `check` |
| `EX(kod \| pliki, podpis, { req, cmd, db, postman })` | przykład w teorii (strony do otwarcia, polecenia terminala) |

W skryptach `check` są dostępne: `client` (klient testowy Django), `Client`, `assertContains`, `assertNotContains`, `assertRedirects`, `assertTemplateUsed`, `assertFormError`, `assertInHTML`, `assertJSONEqual`, `assertHTMLEqual`, `read(ścieżka)`, `exists(ścieżka)`, `ROOT`. Nieudana asercja (`assert warunek, 'komunikat'`) to podpowiedź dla ucznia.

## Silnik KapiDjango – zakres i uproszczenia

- **ORM** na `sqlite3` w pamięci: pola (w tym ForeignKey, ManyToMany, FileField), lookupy, `Q`, `F`, `aggregate`/`annotate`, `select_related` (JOIN), relacje odwrotne, `on_delete`, `get_or_create`, `update_or_create`, `bulk_create`, `raw`.
- **Migracje:** prawdziwe pliki migracji, tabela `django_migrations`, `makemigrations`, `migrate` (także cofanie), `showmigrations`, `sqlmigrate`. W zadaniach baza powstaje od razu z modeli (jak baza testowa), w terminalu – tylko z wykonanych migracji.
- **Szablony (DTL):** zmienne, filtry, tagi, dziedziczenie, `include`, `static`, `csrf_token`, autoescape, formaty liczb i dat `en`/`pl`, błędy z plikiem i linią szablonu.
- **Formularze:** `Form`, `ModelForm`, widżety, walidacja pól i `clean`, komunikaty błędów jak w Django.
- **Żądania:** middleware (sesje, CSRF z maskowanymi tokenami, auth, messages, CommonMiddleware, bezpieczeństwo, X-Frame-Options), widoki klasowe, paginacja, `FileResponse`, przesyłanie plików, ciasteczka (także podpisane).
- **Użytkownicy:** `User`, grupy, uprawnienia, backendy, dekoratory i mixiny, `LoginView`/`LogoutView`, walidatory haseł. Haszowanie PBKDF2 ma **1000 iteracji** (Django 5.1: 870 000) – inaczej logowanie w przeglądarce byłoby za wolne.
- **Admin:** uproszczony panel (lista z `list_display`, `list_filter`, `search_fields`, `ordering`, akcje, formularz dodawania/edycji, `readonly_fields`) i sprawdzenia `admin.E107/E108/E112/E116/E126`.
- **Narzędzia:** `django-admin startproject/startapp`, `runserver` (symulowany log), `check` i `check --deploy` (ostrzeżenia `security.W0xx`), `createsuperuser`, `changepassword`, `shell`, `test`, `collectstatic`, `flush`, `dumpdata`, `loaddata`; żółte strony 404/500 przy DEBUG, `APPEND_SLASH`.
- Stały czas: „dziś” w aplikacji to 14.03.2026 12:00 UTC.

To symulacja do nauki – nie wszystko z Django jest dostępne (m.in. brak i18n tłumaczeń, cache, sygnałów poza podstawowymi, `prefetch_related` nie zmniejsza liczby zapytań). Build pilnuje, że każde zadanie działa.

## Interfejs, klimaty, grywalizacja

- **Teksty UI** → `js/i18n.js` (`UI.pl`, `UI.en`). W kodzie `tr('klucz')`.
- **Wygląd IDE** → `css/styles.css` (`.ide-pycharm/.ide-vscode` × `.light/.dark`).
- **Klimaty** (`informatyk`, `lekarz`, `sprzedawca`) → `WORDS` w `js/i18n.js`, dodatki Kapi w `js/scenes.js`, dekoracje w `css/styles.css`, nazwy działów w `content/*` (`name: { neutral, informatyk, lekarz, sprzedawca }`).
- **Odznaki** → `BADGES` w `js/i18n.js`. **XP** → `award()` w `js/app.js`.

## Postęp ucznia i panel nauczyciela

- Postęp zapisuje się w `localStorage` (klucz `djkapi-v1`, panel nauczyciela `djkapi-teacher-v1`).
- **Mój postęp** eksportuje zakodowany plik `.txt` w formacie `DJKAPI1.<z|p>.<suma>.<dane>` (JSON → deflate → XOR → base64url + suma kontrolna). Zawiera też kod rozwiązań zadań programistycznych (dowód dla nauczyciela).
- **Czas na zadaniu (⏱) i wyjścia z aplikacji (👀)** są liczone dla każdego zadania – widoczne w profilu, w panelu nauczyciela i w CSV.
- **Oceny:** półgwiazdki = oceny 1–6 z odsetka zrobionych zadań. **Domyślne progi**: ½★ = 1 (poniżej 30%), ★ = 2 (od 30%), ★½ = 3 (od 50%), ★★ = 4 (od 75%), ★★½ = 5 (od 90%), ★★★ = 6 (100%) – `GRADE_MIN` w `js/app.js`. **Kapibara w birecie** 🎓 = wszystkie zadania za pierwszym razem.
- **Progi ustala nauczyciel** w panelu („📝 Progi ocen”); trafiają one do kodu/linku odblokowania.
- **Odblokowanie działów – tylko w panelu nauczyciela:** kod `KAPI-<maska>[-G<progi>]-<suma>` albo link `…#unlock-kapi-…`. Uczeń wpisuje kod w Ustawieniach albo otwiera link.
- **Panel nauczyciela:** import wielu plików/kodów, tabela klasy z ocenami działów, szczegóły ucznia, efekty kształcenia, najtrudniejsze zadania, eksport CSV, **„Sprawdź rozwiązania”** (ponowne uruchomienie kodu ucznia w silniku) i kolumna 🛡️ **wiarygodność postępu**.
- PIN nauczyciela: min. 6 cyfr, PBKDF2-SHA256 (250 000 iteracji, losowa sól), blokada po 5 błędnych próbach.
- ⚠️ Nie zmieniaj `SALT` ani formatu `payload()` w `js/app.js` – stare pliki uczniów przestaną się wczytywać.

## Bezpieczeństwo – co chroni, a czego nie

Aplikacja to statyczna strona – wszystko, co sprawdza odpowiedzi, działa na urządzeniu ucznia, więc **zdeterminowany uczeń zawsze może to obejść**. Zabezpieczenia podnoszą koszt oszukiwania i pozwalają nauczycielowi wyłapać fałszerstwa:

| zagrożenie | co jest zrobione | co zostaje |
|---|---|---|
| podgląd odpowiedzi w kodzie strony | pola `a`, `ans`, `line`, `sol`, `fix`, `why`, `expect` są usuwane przy budowaniu; odpowiedzi sprawdzane przez skróty (`ah`, `ansh`, `lh`), teksty po odpowiedzi są zaplombowane (`x`, `js/seal.js`); opcje quizów wymieszane | klucz plomby jest w stronie – to zaciemnienie, nie szyfrowanie; skrypty `check` zadań Django są jawne (muszą działać w przeglądarce) |
| sfałszowany plik postępu | górna granica XP, wykrywanie nieznanych zadań i braku rozwiązań, „Sprawdź rozwiązania” uruchamia kod ucznia | quizy, luki i „znajdź błąd” nie mają dowodu |
| odgadnięcie PIN-u | PBKDF2 + blokada po 5 próbach | PIN chroni tylko widok na tym komputerze |
| kod odblokowania | suma kontrolna | kod nie jest tajny – działa jak hasło przekazywane klasie |

Pełna ochrona wymaga serwera (sprawdzanie przez API, podpisany postęp, konta) – to osobny etap.

## Jeden plik

```bash
node tools/build.js && node tools/bundle.js   # → dist/kapipasta-django.html
```

## Licencja

MIT – zobacz [LICENSE](LICENSE). © 2026 CappySoft.pl
