# Tłumaczenia wbudowanych komunikatów (gdy LANGUAGE_CODE = 'pl'). W treści kursu nie pytamy o ich dokładne brzmienie.
PL = {
    'This field is required.': 'To pole jest wymagane.',
    'Enter a valid email address.': 'Wprowadź poprawny adres email.',
    'Enter a whole number.': 'Wpisz liczbę całkowitą.',
    'Enter a number.': 'Wpisz liczbę.',
    'Enter a valid date.': 'Wprowadź poprawną datę.',
    'Enter a valid URL.': 'Wpisz poprawny URL.',
    'Ensure this value is greater than or equal to %(limit_value)s.': 'Upewnij się, że ta wartość jest większa lub równa %(limit_value)s.',
    'Ensure this value is less than or equal to %(limit_value)s.': 'Upewnij się, że ta wartość jest mniejsza lub równa %(limit_value)s.',
    'Select a valid choice. %(value)s is not one of the available choices.': 'Wybierz poprawną wartość. %(value)s nie jest jedną z dostępnych opcji.',
    'Select a valid choice. That choice is not one of the available choices.': 'Wybierz poprawną wartość. Podana nie jest jednym z dostępnych wyborów.',
    'No file was submitted. Check the encoding type on the form.': 'Nie przesłano żadnego pliku. Sprawdź typ kodowania formularza.',
    'The submitted file is empty.': 'Wysłany plik jest pusty.',
    'Please enter a correct %(username)s and password. Note that both fields may be case-sensitive.': 'Wprowadź poprawne dane w polach „%(username)s” i „hasło”. Uwaga: wielkość liter może mieć znaczenie.',
    'This account is inactive.': 'To konto jest nieaktywne.',
    'A user with that username already exists.': 'Użytkownik o tej nazwie już istnieje.',
    'The two password fields didn’t match.': 'Hasła w obu polach nie są zgodne.',
    'username': 'nazwa użytkownika',
    ('Ensure this value has at most %(limit_value)d character (it has %(show_value)d).',
     'Ensure this value has at most %(limit_value)d characters (it has %(show_value)d).'):
        ['Upewnij się, że ta wartość ma co najwyżej %(limit_value)d znak (obecnie ma %(show_value)d).',
         'Upewnij się, że ta wartość ma co najwyżej %(limit_value)d znaki (obecnie ma %(show_value)d).',
         'Upewnij się, że ta wartość ma co najwyżej %(limit_value)d znaków (obecnie ma %(show_value)d).'],
    ('Ensure this value has at least %(limit_value)d character (it has %(show_value)d).',
     'Ensure this value has at least %(limit_value)d characters (it has %(show_value)d).'):
        ['Upewnij się, że ta wartość ma co najmniej %(limit_value)d znak (obecnie ma %(show_value)d).',
         'Upewnij się, że ta wartość ma co najmniej %(limit_value)d znaki (obecnie ma %(show_value)d).',
         'Upewnij się, że ta wartość ma co najmniej %(limit_value)d znaków (obecnie ma %(show_value)d).'],
}


def plural_pl(n):
    if n == 1:
        return 0
    if n % 10 in (2, 3, 4) and n % 100 not in (12, 13, 14):
        return 1
    return 2
