// Dział 1: Aplikacje WWW – klient i serwer, HTTP/HTTPS, ciasteczka i sesje, FTP/SSH, droga żądania w Django
const W1 = APP('sklep', VIEWS(c`def start(request):
    return HttpResponse('Witaj w sklepie Kapi!')


def produkty(request):
    return HttpResponse('Lista produktów')


def info(request):
    return HttpResponse(f'Metoda: {request.method}, ścieżka: {request.path}')
`), URLS("path('', views.start)", "path('produkty/', views.produkty)", "path('info/', views.info)"));

const W1S = APP('sklep', VIEWS(c`from django.http import HttpResponseNotFound, HttpResponseRedirect


def start(request):
    return HttpResponse('Start')


def nowy(request):
    return HttpResponse('Utworzono zamówienie', status=201)


def brak(request):
    return HttpResponseNotFound('Nie ma takiego produktu')


def stary(request):
    return HttpResponseRedirect('/')


def zakazane(request):
    return HttpResponse('Brak dostępu', status=403)
`), URLS("path('', views.start)", "path('nowy/', views.nowy)", "path('brak/', views.brak)", "path('stary/', views.stary)", "path('tajne/', views.zakazane)"));

const W1C = APP('sklep', VIEWS(c`def start(request):
    odwiedziny = int(request.COOKIES.get('odwiedziny', 0)) + 1
    odp = HttpResponse(f'Jesteś tu {odwiedziny}. raz')
    odp.set_cookie('odwiedziny', odwiedziny)
    return odp


def koszyk(request):
    ile = request.session.get('ile', 0) + 1
    request.session['ile'] = ile
    return HttpResponse(f'W koszyku: {ile}')
`), URLS("path('', views.start)", "path('koszyk/', views.koszyk)"));

const W1H = APP('helpdesk', VIEWS(c`def start(request):
    return HttpResponse('Helpdesk działa')


def zgloszenie(request, numer):
    return HttpResponse(f'Zgłoszenie nr {numer}')


def szukaj(request):
    q = request.GET.get('q', '')
    return HttpResponse(f'Szukasz: {q}')
`), URLS("path('', views.start)", "path('zgloszenie/<int:numer>/', views.zgloszenie)", "path('szukaj/', views.szukaj)"));

CH({
  id: '01', icon: { informatyk: '🌐', lekarz: '🏥', sprzedawca: '🏪' },
  name: { neutral: T('Aplikacje WWW', 'Web applications'), informatyk: T('Serwerownia HTTP', 'HTTP server room'), lekarz: T('Izba przyjęć WWW', 'Web admission room'), sprzedawca: T('Witryna sklepu', 'Shop window') },
  topic: T('klient–serwer, HTTP i HTTPS (metody, statusy, nagłówki), ciasteczka i sesje, FTP i SSH, droga żądania w Django', 'client–server, HTTP and HTTPS (methods, statuses, headers), cookies and sessions, FTP and SSH, the path of a request in Django'),
  outcomes: T('Omawia mechanizmy aplikacji WWW: protokoły HTTP, HTTPS, FTP, SSH, sesje i ciasteczka; opisuje drogę żądania w aplikacji Django.', 'Explains how web applications work: HTTP, HTTPS, FTP, SSH protocols, sessions and cookies; describes the path of a request in a Django application.'),
  lessons: [
    {
      id: 'http', title: T('Klient, serwer i HTTP', 'Client, server and HTTP'),
      theory: T(`<p>Aplikacja WWW działa w modelu <b>klient–serwer</b>. <b>Klient</b> (przeglądarka) wysyła <b>żądanie</b> (request), a <b>serwer</b> (u nas Django) odsyła <b>odpowiedź</b> (response). Rozmawiają protokołem <b>HTTP</b>.</p>
<p>Żądanie HTTP to: <b>metoda</b>, <b>ścieżka</b>, <b>nagłówki</b> i (czasem) <b>treść</b>:</p>
${PRE(`GET /produkty/?kategoria=owoce HTTP/1.1
Host: 127.0.0.1:8000
User-Agent: Mozilla/5.0
Accept: text/html`)}
<p>Odpowiedź to: <b>kod statusu</b>, nagłówki i treść (np. HTML):</p>
${PRE(`HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8
Content-Length: 25

<h1>Lista produktów</h1>`)}
<ul><li><b>Metody</b>: <code>GET</code> – pobierz (dane w adresie, po <code>?</code>), <code>POST</code> – wyślij dane (np. formularz; dane w treści), <code>PUT/PATCH</code> – zmień, <code>DELETE</code> – usuń.</li>
<li><b>Statusy</b>: <code>2xx</code> sukces (200 OK, 201 Created), <code>3xx</code> przekierowanie (301 na stałe, 302 tymczasowo), <code>4xx</code> błąd klienta (400, 403 Forbidden, 404 Not Found, 405 Method Not Allowed), <code>5xx</code> błąd serwera (500).</li>
<li><b>HTTPS</b> = HTTP + szyfrowanie TLS (certyfikat serwera). Domyślne porty: HTTP 80, HTTPS 443. Serwer deweloperski Django: <code>127.0.0.1:8000</code>.</li>
<li>HTTP jest <b>bezstanowy</b> – serwer nie pamięta poprzednich żądań. Pamięć „kim jesteś” dają ciasteczka i sesje (następna lekcja).</li></ul>
<p>W Django widok dostaje obiekt <code>request</code> (metoda: <code>request.method</code>, ścieżka: <code>request.path</code>, parametry: <code>request.GET</code>) i zwraca <code>HttpResponse</code>.</p>`,
      `<p>A web application works in the <b>client–server</b> model. The <b>client</b> (a browser) sends a <b>request</b> and the <b>server</b> (Django for us) sends back a <b>response</b>. They talk using the <b>HTTP</b> protocol.</p>
<p>An HTTP request is: a <b>method</b>, a <b>path</b>, <b>headers</b> and (sometimes) a <b>body</b>:</p>
${PRE(`GET /produkty/?kategoria=owoce HTTP/1.1
Host: 127.0.0.1:8000
User-Agent: Mozilla/5.0
Accept: text/html`)}
<p>A response is: a <b>status code</b>, headers and a body (e.g. HTML):</p>
${PRE(`HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8
Content-Length: 25

<h1>Lista produktów</h1>`)}
<ul><li><b>Methods</b>: <code>GET</code> – fetch (data in the URL, after <code>?</code>), <code>POST</code> – send data (e.g. a form; data in the body), <code>PUT/PATCH</code> – change, <code>DELETE</code> – remove.</li>
<li><b>Statuses</b>: <code>2xx</code> success (200 OK, 201 Created), <code>3xx</code> redirect (301 permanent, 302 temporary), <code>4xx</code> client error (400, 403 Forbidden, 404 Not Found, 405 Method Not Allowed), <code>5xx</code> server error (500).</li>
<li><b>HTTPS</b> = HTTP + TLS encryption (a server certificate). Default ports: HTTP 80, HTTPS 443. The Django development server: <code>127.0.0.1:8000</code>.</li>
<li>HTTP is <b>stateless</b> – the server does not remember previous requests. Cookies and sessions remember “who you are” (next lesson).</li></ul>
<p>In Django a view gets a <code>request</code> object (method: <code>request.method</code>, path: <code>request.path</code>, parameters: <code>request.GET</code>) and returns an <code>HttpResponse</code>.</p>`),
      ex: [
        EX(W1, T('Otwórz /, /produkty/ i /info/ – w DevTools (zakładka Sieć) zobaczysz metodę, status i typ odpowiedzi.', 'Open /, /produkty/ and /info/ – DevTools (Network tab) shows the method, status and response type.'), { req: ['/', '/info/?x=1'] }),
        EX(W1S, T('Różne kody statusu: 201, 404, 302 (przekierowanie) i 403.', 'Different status codes: 201, 404, 302 (redirect) and 403.'), { req: ['/nowy/', '/brak/'] }),
      ],
      tasks: [
        QZ(1, T('Kto w modelu klient–serwer <b>wysyła żądanie</b>?', 'In the client–server model, who <b>sends the request</b>?'), [T('Klient (np. przeglądarka)', 'The client (e.g. a browser)'), T('Serwer', 'The server'), T('Baza danych', 'The database'), T('Router sieciowy', 'The network router')], T('Klient pyta, serwer odpowiada. Przeglądarka wysyła żądanie, Django zwraca odpowiedź.', 'The client asks, the server answers. The browser sends a request, Django returns a response.')),
        QZ(1, T('Jaki kod statusu oznacza „nie znaleziono strony”?', 'Which status code means “page not found”?'), ['404', '200', '500', '302'], T('4xx to błędy po stronie klienta, 404 Not Found – zasobu nie ma.', '4xx are client errors, 404 Not Found – the resource does not exist.')),
        QZ(1, T('Którą metodą HTTP przeglądarka zwykle <b>pobiera</b> stronę po wpisaniu adresu?', 'Which HTTP method does a browser normally use to <b>fetch</b> a page after typing the address?'), ['GET', 'POST', 'DELETE', 'PUT'], T('Wpisanie adresu i kliknięcie linku to GET. POST wysyła dane, zwykle z formularza.', 'Typing an address or clicking a link is GET. POST sends data, usually from a form.')),
        RESP(1, W1, '/produkty/', ['200 Lista produktów', '200 Witaj w sklepie Kapi!', '404 Lista produktów', '302'], T('Adres <code>/produkty/</code> prowadzi do widoku <code>produkty</code>, który zwraca tekst ze statusem 200.', 'The address <code>/produkty/</code> leads to the <code>produkty</code> view, which returns text with status 200.')),
        QZ(1, T('Czym różni się HTTPS od HTTP?', 'How is HTTPS different from HTTP?'), [T('HTTPS szyfruje połączenie (TLS)', 'HTTPS encrypts the connection (TLS)'), T('HTTPS jest szybszy, bo pomija nagłówki', 'HTTPS is faster because it skips headers'), T('HTTPS działa tylko w sieci lokalnej', 'HTTPS works only in a local network'), T('HTTPS nie używa metod GET i POST', 'HTTPS does not use GET and POST')], T('HTTPS to HTTP przesyłany w szyfrowanym tunelu TLS; serwer przedstawia certyfikat.', 'HTTPS is HTTP sent through an encrypted TLS tunnel; the server presents a certificate.')),
        RESP(2, W1, '/info/', ['200 Metoda: GET, ścieżka: /info/', '200 Metoda: POST, ścieżka: /info/', '200 Metoda: GET, ścieżka: info', '404 Metoda: GET, ścieżka: /info/'], T('<code>request.method</code> to nazwa metody wielkimi literami, a <code>request.path</code> to ścieżka od ukośnika.', '<code>request.method</code> is the method name in capitals and <code>request.path</code> is the path starting with a slash.')),
        RESP(2, W1S, '/nowy/', ['201 Utworzono zamówienie', '200 Utworzono zamówienie', '302 Utworzono zamówienie', '404 Utworzono zamówienie'], T('Parametr <code>status=201</code> ustawia kod „Created” – używany, gdy coś zostało utworzone.', 'The <code>status=201</code> argument sets the “Created” code – used when something has been created.')),
        RESP(2, W1S, '/stary/', ['302', '200 Start', '301', '404'], T('<code>HttpResponseRedirect</code> zwraca 302 i nagłówek <code>Location: /</code>. Przeglądarka sama przechodzi pod nowy adres.', '<code>HttpResponseRedirect</code> returns 302 and a <code>Location: /</code> header. The browser goes to the new address on its own.')),
        QZ(2, T('W którym miejscu żądania GET przesyłane są dane <code>?kategoria=owoce</code>?', 'Where in a GET request is the data <code>?kategoria=owoce</code> sent?'), [T('W adresie URL (query string)', 'In the URL (query string)'), T('W treści (body) żądania', 'In the request body'), T('W ciasteczku', 'In a cookie'), T('W kodzie statusu', 'In the status code')], T('GET dokleja parametry do adresu po znaku <code>?</code>. Widać je w pasku adresu i w historii, dlatego nie wysyłamy tak haseł.', 'GET appends parameters to the address after <code>?</code>. They are visible in the address bar and in history, so we never send passwords that way.')),
        FILL(2, T('Uzupełnij widok tak, by zwracał status <b>404</b> z tekstem „Brak”.', 'Complete the view so it returns status <b>404</b> with the text “Brak”.'), { 'sklep/views.py': c`from django.http import HttpResponse


def start(request):
    return HttpResponse('Brak', status=___)
` }, ['404'], T('Kod statusu podajesz w argumencie <code>status</code>.', 'You give the status code in the <code>status</code> argument.'), { base: APP('sklep', '', URLS("path('', views.start)")), check: c`r = client.get('/')
assert r.status_code == 404, f'status {r.status_code}'
assert r.content.decode() == 'Brak'` }),
        QZ(3, T('Formularz logowania wysyła hasło. Którą metodę wybierzesz i dlaczego?', 'A login form sends a password. Which method do you choose and why?'), [T('POST – dane idą w treści żądania, nie w adresie', 'POST – the data goes in the request body, not in the URL'), T('GET – jest szybszy', 'GET – it is faster'), T('GET – hasło trafi do historii, więc łatwo je odzyskać', 'GET – the password goes into history, so it is easy to recover'), T('DELETE – usuwa hasło po wysłaniu', 'DELETE – it removes the password after sending')], T('Dane wrażliwe zawsze POST (i przez HTTPS). GET zapisuje parametry w adresie, logach serwera i historii przeglądarki.', 'Sensitive data always goes by POST (and over HTTPS). GET stores parameters in the address, server logs and browser history.')),
        RESP(3, W1S, '/tajne/', ['403 Brak dostępu', '404 Brak dostępu', '200 Brak dostępu', '500 Brak dostępu'], T('403 Forbidden: serwer zrozumiał żądanie, ale odmawia dostępu.', '403 Forbidden: the server understood the request but refuses access.')),
        DJ(3, T('Dodaj widok <code>status</code> pod adresem <code>/status/</code>, który zwraca tekst <code>OK</code> ze statusem <b>200</b>, oraz zmień widok <code>start</code> tak, by zwracał status <b>201</b>.', 'Add a <code>status</code> view at <code>/status/</code> that returns the text <code>OK</code> with status <b>200</b>, and change the <code>start</code> view to return status <b>201</b>.'),
          { 'sklep/views.py': c`from django.http import HttpResponse


def start(request):
    return HttpResponse('Start')
`, 'sklep/urls.py': URLS("path('', views.start)") },
          { 'sklep/views.py': c`from django.http import HttpResponse


def start(request):
    return HttpResponse('Start', status=201)


def status(request):
    return HttpResponse('OK')
`, 'sklep/urls.py': URLS("path('', views.start)", "path('status/', views.status)") },
          c`r = client.get('/')
assert r.status_code == 201, f'/ zwraca {r.status_code}, a powinno 201'
r = client.get('/status/')
assert r.status_code == 200, f'/status/ zwraca {r.status_code}'
assert r.content.decode() == 'OK', 'Treść /status/ powinna być OK'`, T('Nowy widok to nowa funkcja w views.py i nowa ścieżka w urls.py.', 'A new view is a new function in views.py and a new path in urls.py.'), { base: W1 }),
      ],
    },
    {
      id: 'stan', title: T('Ciasteczka, sesje, FTP i SSH', 'Cookies, sessions, FTP and SSH'),
      theory: T(`<p>HTTP nie pamięta, kto wysłał poprzednie żądanie. Żeby sklep pamiętał koszyk, a serwis – zalogowanego użytkownika, używamy:</p>
<ul><li><b>Ciasteczko (cookie)</b> – mała porcja tekstu zapisana <b>w przeglądarce</b>. Serwer ustawia je nagłówkiem <code>Set-Cookie</code>, a przeglądarka odsyła przy każdym kolejnym żądaniu w nagłówku <code>Cookie</code>.</li>
<li><b>Sesja</b> – dane trzymane <b>na serwerze</b>. W przeglądarce jest tylko ciasteczko z identyfikatorem (w Django: <code>sessionid</code>). Dzięki temu użytkownik nie może sam zmienić np. ceny w koszyku.</li></ul>
${PRE(`# ciasteczko
odp = HttpResponse('Witaj')
odp.set_cookie('motyw', 'ciemny')          # Set-Cookie: motyw=ciemny
motyw = request.COOKIES.get('motyw')        # odczyt przy następnym żądaniu

# sesja (dane na serwerze)
request.session['koszyk'] = [1, 5]
koszyk = request.session.get('koszyk', [])`)}
<p>Inne protokoły, z którymi spotkasz się przy aplikacjach WWW:</p>
<ul><li><b>FTP</b> (port 21) – przesyłanie plików na serwer, np. wgrywanie strony. Klasyczny FTP <b>nie szyfruje</b> haseł; bezpieczniej: <b>SFTP</b> (przez SSH) albo FTPS.</li>
<li><b>SSH</b> (port 22) – szyfrowany dostęp do konsoli serwera: tu wydajesz polecenia, np. <code>python manage.py migrate</code> na serwerze produkcyjnym.</li>
<li><b>DNS</b> zamienia nazwę domeny na adres IP, <b>TCP/IP</b> przenosi dane.</li></ul>`,
      `<p>HTTP does not remember who sent the previous request. For a shop to remember the cart and a site to remember the logged-in user, we use:</p>
<ul><li><b>A cookie</b> – a small piece of text stored <b>in the browser</b>. The server sets it with the <code>Set-Cookie</code> header, and the browser sends it back with every following request in the <code>Cookie</code> header.</li>
<li><b>A session</b> – data kept <b>on the server</b>. The browser only has a cookie with an identifier (in Django: <code>sessionid</code>). So the user cannot change, for example, a price in the cart.</li></ul>
${PRE(`# cookie
odp = HttpResponse('Witaj')
odp.set_cookie('motyw', 'ciemny')          # Set-Cookie: motyw=ciemny
motyw = request.COOKIES.get('motyw')        # read on the next request

# session (data on the server)
request.session['koszyk'] = [1, 5]
koszyk = request.session.get('koszyk', [])`)}
<p>Other protocols you meet with web applications:</p>
<ul><li><b>FTP</b> (port 21) – uploading files to a server, e.g. a website. Classic FTP <b>does not encrypt</b> passwords; safer: <b>SFTP</b> (over SSH) or FTPS.</li>
<li><b>SSH</b> (port 22) – encrypted access to the server console: here you run commands, e.g. <code>python manage.py migrate</code> on a production server.</li>
<li><b>DNS</b> turns a domain name into an IP address, <b>TCP/IP</b> carries the data.</li></ul>`),
      ex: [
        EX(W1C, T('Odśwież stronę kilka razy – licznik w ciasteczku rośnie. W DevTools zobaczysz ciasteczka i sesję.', 'Reload the page a few times – the counter in the cookie grows. DevTools shows the cookies and the session.'), { req: ['/', '/koszyk/'] }),
      ],
      tasks: [
        QZ(1, T('Gdzie przechowywane jest <b>ciasteczko</b>?', 'Where is a <b>cookie</b> stored?'), [T('W przeglądarce użytkownika', 'In the user’s browser'), T('Tylko w bazie danych serwera', 'Only in the server database'), T('W pliku settings.py', 'In settings.py'), T('W adresie URL', 'In the URL')], T('Ciasteczko zapisuje przeglądarka i odsyła je przy kolejnych żądaniach do tej samej witryny.', 'The browser stores a cookie and sends it back with the next requests to the same site.')),
        QZ(1, T('Który protokół służy do szyfrowanego zdalnego dostępu do konsoli serwera?', 'Which protocol gives encrypted remote access to a server console?'), ['SSH', 'FTP', 'HTTP', 'DNS'], T('SSH (Secure Shell, port 22) – szyfrowana konsola. FTP przesyła pliki, DNS tłumaczy nazwy na adresy IP.', 'SSH (Secure Shell, port 22) – an encrypted console. FTP transfers files, DNS turns names into IP addresses.')),
        QZ(1, T('Do czego służy protokół FTP?', 'What is FTP used for?'), [T('Do przesyłania plików', 'To transfer files'), T('Do wysyłania poczty', 'To send e-mail'), T('Do szyfrowania stron WWW', 'To encrypt web pages'), T('Do tłumaczenia nazw domen', 'To translate domain names')], T('FTP (File Transfer Protocol, port 21) przesyła pliki między komputerem a serwerem.', 'FTP (File Transfer Protocol, port 21) transfers files between a computer and a server.')),
        RESP(1, W1C, '/', ['200 Jesteś tu 1. raz', '200 Jesteś tu 0. raz', '200 Jesteś tu 2. raz', '404 Jesteś tu 1. raz'], T('Za pierwszym razem przeglądarka nie ma ciasteczka, więc <code>get</code> daje 0, a widok dodaje 1.', 'The first time the browser has no cookie, so <code>get</code> gives 0 and the view adds 1.')),
        QZ(1, T('Jak nazywa się ciasteczko, w którym Django trzyma identyfikator sesji?', 'What is the name of the cookie where Django keeps the session identifier?'), ['sessionid', 'csrftoken', 'django', 'user'], T('Django ustawia ciasteczko <code>sessionid</code>; same dane sesji leżą na serwerze. <code>csrftoken</code> to ochrona formularzy.', 'Django sets the <code>sessionid</code> cookie; the session data itself is on the server. <code>csrftoken</code> protects forms.')),
        QZ(2, T('Dlaczego cenę produktów w koszyku lepiej trzymać w <b>sesji</b> niż w ciasteczku?', 'Why is it better to keep cart prices in the <b>session</b> than in a cookie?'), [T('Sesja jest na serwerze – użytkownik nie może jej zmienić', 'The session is on the server – the user cannot change it'), T('Ciasteczka nie mogą przechowywać liczb', 'Cookies cannot store numbers'), T('Sesja działa bez przeglądarki', 'A session works without a browser'), T('Ciasteczka znikają po każdym żądaniu', 'Cookies disappear after every request')], T('Ciasteczko użytkownik może podejrzeć i zmienić w przeglądarce. Sesja ma w ciasteczku tylko losowy identyfikator.', 'A user can view and change a cookie in the browser. A session keeps only a random identifier in the cookie.')),
        QZ(2, T('Jakim nagłówkiem odpowiedzi serwer każe przeglądarce zapisać ciasteczko?', 'Which response header tells the browser to store a cookie?'), ['Set-Cookie', 'Cookie', 'Location', 'Content-Type'], T('Serwer wysyła <code>Set-Cookie</code>, przeglądarka odsyła potem <code>Cookie</code>.', 'The server sends <code>Set-Cookie</code>, then the browser sends back <code>Cookie</code>.')),
        FILL(2, T('Uzupełnij widok: zapisz w sesji pod kluczem <code>imie</code> wartość <code>Kapi</code>.', 'Complete the view: store <code>Kapi</code> in the session under the key <code>imie</code>.'), { 'sklep/views.py': c`from django.http import HttpResponse


def start(request):
    request.___['imie'] = 'Kapi'
    return HttpResponse('Zapisano')


def koszyk(request):
    return HttpResponse(request.session.get('imie', '?'))
` }, ['session'], T('Sesja to słownik <code>request.session</code>.', 'The session is the <code>request.session</code> dict.'), { base: W1C, check: c`client.get('/')
r = client.get('/koszyk/')
assert r.content.decode() == 'Kapi', 'Po wejściu na / sesja powinna pamiętać imie = Kapi'` }),
        QZ(2, T('Który protokół jest bezpieczniejszą wersją FTP?', 'Which protocol is a safer version of FTP?'), ['SFTP', 'HTTP', 'Telnet', 'SMTP'], T('SFTP przesyła pliki przez szyfrowany kanał SSH.', 'SFTP transfers files through an encrypted SSH channel.')),
        BUG(2, { 'sklep/views.py': c`from django.http import HttpResponse


def start(request):
    odwiedziny = int(request.COOKIES['odwiedziny']) + 1
    odp = HttpResponse(f'Jesteś tu {odwiedziny}. raz')
    odp.set_cookie('odwiedziny', odwiedziny)
    return odp


def koszyk(request):
    return HttpResponse('koszyk')
` }, 4, "odwiedziny = int(request.COOKIES.get('odwiedziny', 0)) + 1", T('Przy pierwszym wejściu ciasteczka jeszcze nie ma. <code>[...]</code> zgłasza błąd, a <code>.get(klucz, 0)</code> zwraca wartość domyślną.', 'On the first visit the cookie does not exist yet. <code>[...]</code> raises an error, while <code>.get(key, 0)</code> returns a default value.'), { base: W1C }),
        QZ(3, T('Użytkownik zalogował się, a potem usunął ciasteczka w przeglądarce. Co się stanie przy kolejnym żądaniu?', 'A user logged in and then deleted the cookies in the browser. What happens on the next request?'), [T('Będzie niezalogowany – przeglądarka nie wyśle sessionid', 'They will be logged out – the browser will not send sessionid'), T('Nic, serwer pamięta adres IP', 'Nothing, the server remembers the IP address'), T('Django usunie konto użytkownika', 'Django will delete the user account'), T('Serwer zwróci błąd 500', 'The server returns error 500')], T('Bez ciasteczka sesji serwer nie wie, która sesja należy do tej przeglądarki.', 'Without the session cookie the server does not know which session belongs to this browser.')),
        RESP(3, W1C, '/koszyk/', ['200 W koszyku: 1', '200 W koszyku: 0', '200 W koszyku: 2', '500'], T('Nowa sesja jest pusta, więc <code>get(\'ile\', 0)</code> daje 0, a widok zapisuje 1.', 'A new session is empty, so <code>get(\'ile\', 0)</code> gives 0 and the view stores 1.')),
        DJ(3, T('Widok <code>start</code> ma zapamiętać motyw z adresu <code>?motyw=ciemny</code> w ciasteczku <code>motyw</code> i zwrócić „Motyw: ciemny”. Gdy w adresie nie ma motywu, użyj wartości z ciasteczka albo słowa <code>jasny</code>.', 'The <code>start</code> view must remember the theme from <code>?motyw=ciemny</code> in the <code>motyw</code> cookie and return “Motyw: ciemny”. When there is no theme in the address, use the cookie value or the word <code>jasny</code>.'),
          { 'sklep/views.py': c`from django.http import HttpResponse


def start(request):
    motyw = 'jasny'
    return HttpResponse(f'Motyw: {motyw}')


def koszyk(request):
    return HttpResponse('koszyk')
` },
          { 'sklep/views.py': c`from django.http import HttpResponse


def start(request):
    motyw = request.GET.get('motyw') or request.COOKIES.get('motyw', 'jasny')
    odp = HttpResponse(f'Motyw: {motyw}')
    odp.set_cookie('motyw', motyw)
    return odp


def koszyk(request):
    return HttpResponse('koszyk')
` },
          c`assert client.get('/').content.decode() == 'Motyw: jasny', 'Bez parametru i ciasteczka: jasny'
assert client.get('/?motyw=ciemny').content.decode() == 'Motyw: ciemny'
assert client.get('/').content.decode() == 'Motyw: ciemny', 'Motyw powinien zostać zapamiętany w ciasteczku'`, T('Najpierw sprawdź <code>request.GET</code>, potem <code>request.COOKIES</code>; na końcu <code>odp.set_cookie(...)</code>.', 'Check <code>request.GET</code> first, then <code>request.COOKIES</code>; at the end <code>odp.set_cookie(...)</code>.'), { base: W1C }),
      ],
    },
    {
      id: 'droga', title: T('Droga żądania w Django', 'The path of a request in Django'),
      theory: T(`<p>Co się dzieje, gdy wpiszesz <code>http://127.0.0.1:8000/zgloszenie/7/</code>?</p>
<ol><li>Serwer (<code>runserver</code>) przekazuje żądanie do Django, które tworzy obiekt <code>request</code>.</li>
<li><b>Middleware</b> (warstwy pośrednie z <code>MIDDLEWARE</code> w settings.py) obsługują sesję, CSRF, uwierzytelnianie.</li>
<li>Django szuka adresu w <code>urls.py</code> (<code>ROOT_URLCONF</code>) – <b>po kolei</b>, pierwszy pasujący wzorzec wygrywa.</li>
<li>Wywołuje <b>widok</b> (funkcję z <code>views.py</code>) z argumentem <code>request</code> i parametrami z adresu.</li>
<li>Widok zwraca <b>HttpResponse</b> (często HTML z szablonu i danymi z bazy przez modele).</li></ol>
${PRE(`# projekt/urls.py
urlpatterns = [
    path('admin/', admin.site.urls),
    path('', include('helpdesk.urls')),
]

# helpdesk/urls.py
urlpatterns = [
    path('zgloszenie/<int:numer>/', views.zgloszenie),
]

# helpdesk/views.py
def zgloszenie(request, numer):
    return HttpResponse(f'Zgłoszenie nr {numer}')`)}
<p>Django to framework w architekturze <b>MVT</b>: <b>Model</b> (dane, baza), <b>View</b> (logika – widok), <b>Template</b> (wygląd – szablon HTML). Gdy żaden adres nie pasuje, Django zwraca <b>404</b> (w trybie DEBUG z listą sprawdzonych wzorców).</p>`,
      `<p>What happens when you type <code>http://127.0.0.1:8000/zgloszenie/7/</code>?</p>
<ol><li>The server (<code>runserver</code>) passes the request to Django, which creates a <code>request</code> object.</li>
<li><b>Middleware</b> (layers from <code>MIDDLEWARE</code> in settings.py) handles the session, CSRF, authentication.</li>
<li>Django looks for the address in <code>urls.py</code> (<code>ROOT_URLCONF</code>) – <b>in order</b>, the first matching pattern wins.</li>
<li>It calls the <b>view</b> (a function from <code>views.py</code>) with the <code>request</code> argument and the parameters from the address.</li>
<li>The view returns an <b>HttpResponse</b> (often HTML from a template and data from the database through models).</li></ol>
${PRE(`# projekt/urls.py
urlpatterns = [
    path('admin/', admin.site.urls),
    path('', include('helpdesk.urls')),
]

# helpdesk/urls.py
urlpatterns = [
    path('zgloszenie/<int:numer>/', views.zgloszenie),
]

# helpdesk/views.py
def zgloszenie(request, numer):
    return HttpResponse(f'Zgłoszenie nr {numer}')`)}
<p>Django is a framework with the <b>MVT</b> architecture: <b>Model</b> (data, database), <b>View</b> (logic), <b>Template</b> (look – an HTML template). When no address matches, Django returns <b>404</b> (in DEBUG mode with a list of the patterns it tried).</p>`),
      ex: [
        EX(W1H, T('Adres → urls.py → widok → odpowiedź. Spróbuj /zgloszenie/7/ i /szukaj/?q=drukarka.', 'Address → urls.py → view → response. Try /zgloszenie/7/ and /szukaj/?q=drukarka.'), { req: ['/zgloszenie/7/', '/szukaj/?q=drukarka'], scene: { s: 'flow', steps: [['🌐 GET /zgloszenie/7/', 'przeglądarka'], ['🧱 middleware', 'sesja, CSRF, użytkownik'], ['🗺️ urls.py', "zgloszenie/<int:numer>/"], ['🐍 views.zgloszenie', 'numer = 7'], ['📄 HttpResponse', '200 OK']] } }),
      ],
      tasks: [
        QZ(1, T('W którym pliku Django szuka, który widok obsłuży dany adres?', 'In which file does Django look for the view that handles an address?'), ['urls.py', 'views.py', 'models.py', 'admin.py'], T('Mapa adresów to <code>urls.py</code>; widoki są w <code>views.py</code>.', 'The address map is <code>urls.py</code>; views are in <code>views.py</code>.')),
        QZ(1, T('Co oznacza litera <b>T</b> w architekturze MVT Django?', 'What does the letter <b>T</b> mean in Django’s MVT architecture?'), [T('Template – szablon HTML', 'Template – an HTML template'), T('Table – tabela w bazie', 'Table – a database table'), T('Test – testy jednostkowe', 'Test – unit tests'), T('Terminal – konsola', 'Terminal – the console')], T('Model – dane, View – logika, Template – wygląd.', 'Model – data, View – logic, Template – the look.')),
        RESP(1, W1H, '/zgloszenie/7/', ['200 Zgłoszenie nr 7', '200 Zgłoszenie nr numer', '404 Zgłoszenie nr 7', '200 Helpdesk działa'], T('<code>&lt;int:numer&gt;</code> wycina liczbę z adresu i przekazuje ją do widoku jako argument <code>numer</code>.', '<code>&lt;int:numer&gt;</code> cuts the number out of the address and passes it to the view as the <code>numer</code> argument.')),
        QZ(1, T('Co musi zwrócić funkcja widoku w Django?', 'What must a Django view function return?'), [T('Obiekt odpowiedzi, np. HttpResponse', 'A response object, e.g. HttpResponse'), T('Napis (str) z HTML', 'A string (str) with HTML'), T('Słownik z danymi', 'A dict with data'), T('Nic – Django samo zbuduje stronę', 'Nothing – Django builds the page itself')], T('Widok zawsze zwraca odpowiedź HTTP. Zwykły napis albo None to błąd.', 'A view always returns an HTTP response. A plain string or None is an error.')),
        RESP(1, W1H, '/szukaj/?q=drukarka', ['200 Szukasz: drukarka', '200 Szukasz: q', '200 Szukasz: ', '404 Szukasz: drukarka'], T('<code>request.GET.get(\'q\', \'\')</code> czyta parametr <code>q</code> z adresu.', '<code>request.GET.get(\'q\', \'\')</code> reads the <code>q</code> parameter from the address.')),
        QZ(2, T('Do czego służą <b>middleware</b> w Django?', 'What is <b>middleware</b> in Django for?'), [T('Obsługują każde żądanie przed i po widoku (sesja, CSRF, logowanie)', 'They process every request before and after the view (session, CSRF, login)'), T('Przechowują szablony HTML', 'They store HTML templates'), T('Tworzą tabele w bazie', 'They create database tables'), T('Zastępują widoki', 'They replace views')], T('Middleware to warstwy, przez które przechodzi każde żądanie i odpowiedź.', 'Middleware are layers every request and response passes through.')),
        RESP(2, W1H, '/zgloszenie/abc/', ['404', '200 Zgłoszenie nr abc', '500', '200 Helpdesk działa'], T('Konwerter <code>int</code> pasuje tylko do cyfr. <code>abc</code> nie pasuje do żadnego wzorca, więc Django zwraca 404.', 'The <code>int</code> converter matches only digits. <code>abc</code> matches no pattern, so Django returns 404.')),
        FILL(2, T('Uzupełnij urls.py, by adres <code>/szukaj/</code> obsługiwał widok <code>szukaj</code>.', 'Complete urls.py so that <code>/szukaj/</code> is handled by the <code>szukaj</code> view.'), { 'helpdesk/urls.py': c`from django.urls import path
from . import views

urlpatterns = [
    path('', views.start),
    path('zgloszenie/<int:numer>/', views.zgloszenie),
    path('___/', views.___),
]
` }, ['szukaj', 'szukaj'], T('Pierwszy argument <code>path</code> to fragment adresu, drugi – funkcja widoku.', 'The first argument of <code>path</code> is the address part, the second – the view function.'), { base: W1H, check: c`assertContains(client.get('/szukaj/?q=mysz'), 'Szukasz: mysz')` }),
        BUG(2, { 'helpdesk/urls.py': c`from django.urls import path
from . import views

urlpatterns = [
    path('', views.start),
    path('zgloszenie/<int:numer>/', views.zgloszenia),
    path('szukaj/', views.szukaj),
]
` }, 5, "path('zgloszenie/<int:numer>/', views.zgloszenie),", T('W views.py nie ma funkcji <code>zgloszenia</code> – jest <code>zgloszenie</code>. Błąd pojawia się już przy wczytywaniu urls.py.', 'There is no <code>zgloszenia</code> function in views.py – there is <code>zgloszenie</code>. The error appears already when urls.py is loaded.'), { base: W1H }),
        BUG(2, { 'helpdesk/views.py': c`from django.http import HttpResponse


def start(request):
    return 'Helpdesk działa'


def zgloszenie(request, numer):
    return HttpResponse(f'Zgłoszenie nr {numer}')


def szukaj(request):
    return HttpResponse('szukaj')
` }, 4, "return HttpResponse('Helpdesk działa')", T('Widok musi zwrócić <code>HttpResponse</code>, a nie zwykły napis. Middleware próbuje dodać nagłówek do odpowiedzi i trafia na <code>str</code>.', 'A view must return an <code>HttpResponse</code>, not a plain string. Middleware tries to add a header to the response and hits a <code>str</code>.'), { base: W1H, cause: true }),
        QZ(3, T('W urls.py są kolejno wzorce <code>path(\'&lt;str:x&gt;/\', views.a)</code> i <code>path(\'kontakt/\', views.b)</code>. Który widok obsłuży <code>/kontakt/</code>?', 'urls.py has, in order, <code>path(\'&lt;str:x&gt;/\', views.a)</code> and <code>path(\'kontakt/\', views.b)</code>. Which view handles <code>/kontakt/</code>?'), [T('a – pierwszy pasujący wzorzec wygrywa', 'a – the first matching pattern wins'), T('b – dokładne dopasowanie ma pierwszeństwo', 'b – an exact match has priority'), T('oba po kolei', 'both, one after another'), T('żaden – błąd 500', 'neither – error 500')], T('Django sprawdza wzorce od góry. <code>&lt;str:x&gt;/</code> pasuje do każdego jednego fragmentu, więc szczegółowe adresy umieszczaj wyżej.', 'Django checks patterns from the top. <code>&lt;str:x&gt;/</code> matches any single segment, so put specific addresses higher.')),
        DJ(3, T('Dodaj adres <code>/zgloszenie/&lt;numer&gt;/status/</code> obsługiwany przez nowy widok <code>status</code>, który zwraca „Zgłoszenie 7: otwarte” (numer z adresu).', 'Add the address <code>/zgloszenie/&lt;numer&gt;/status/</code> handled by a new <code>status</code> view that returns “Zgłoszenie 7: otwarte” (the number from the address).'),
          { 'helpdesk/views.py': W1H['helpdesk/views.py'], 'helpdesk/urls.py': W1H['helpdesk/urls.py'] },
          { 'helpdesk/views.py': W1H['helpdesk/views.py'] + c`

def status(request, numer):
    return HttpResponse(f'Zgłoszenie {numer}: otwarte')
`, 'helpdesk/urls.py': URLS("path('', views.start)", "path('zgloszenie/<int:numer>/', views.zgloszenie)", "path('zgloszenie/<int:numer>/status/', views.status)", "path('szukaj/', views.szukaj)") },
          c`r = client.get('/zgloszenie/7/status/')
assert r.status_code == 200, f'/zgloszenie/7/status/ zwraca {r.status_code}'
assert r.content.decode() == 'Zgłoszenie 7: otwarte', r.content.decode()
assert client.get('/zgloszenie/12/status/').content.decode() == 'Zgłoszenie 12: otwarte'
assertContains(client.get('/zgloszenie/7/'), 'Zgłoszenie nr 7')`, T('Wzorzec: <code>\'zgloszenie/&lt;int:numer&gt;/status/\'</code>, a widok przyjmuje argument <code>numer</code>.', 'Pattern: <code>\'zgloszenie/&lt;int:numer&gt;/status/\'</code>, and the view takes a <code>numer</code> argument.'), { base: W1H }),
        RESP(3, W1, '/produkty', ['301', '200 Lista produktów', '404', '302'], T('Brakuje końcowego ukośnika. CommonMiddleware z <code>APPEND_SLASH = True</code> przekierowuje na stałe (301) do <code>/produkty/</code>.', 'The trailing slash is missing. CommonMiddleware with <code>APPEND_SLASH = True</code> redirects permanently (301) to <code>/produkty/</code>.')),
        QZ(3, T('Jaką rolę pełni <code>include(\'helpdesk.urls\')</code> w głównym urls.py?', 'What does <code>include(\'helpdesk.urls\')</code> do in the main urls.py?'), [T('Dołącza adresy z pliku urls.py aplikacji helpdesk', 'It attaches the addresses from the helpdesk app’s urls.py'), T('Importuje widoki do szablonów', 'It imports views into templates'), T('Instaluje aplikację w INSTALLED_APPS', 'It installs the app in INSTALLED_APPS'), T('Tworzy tabelę helpdesk w bazie', 'It creates a helpdesk table in the database')], T('Każda aplikacja ma własne urls.py, a projekt dołącza je przez <code>include</code>.', 'Each app has its own urls.py and the project attaches them with <code>include</code>.')),
      ],
    },
  ],
});
