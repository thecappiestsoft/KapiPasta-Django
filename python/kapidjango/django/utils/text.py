import re
import unicodedata

_PL = str.maketrans('ąćęłńóśźżĄĆĘŁŃÓŚŹŻ', 'acelnoszzACELNOSZZ')


def slugify(value, allow_unicode=False):
    value = str(value)
    if not allow_unicode:
        value = value.translate(_PL)
        value = unicodedata.normalize('NFKD', value).encode('ascii', 'ignore').decode('ascii')
    value = re.sub(r'[^\w\s-]', '', value.lower())
    return re.sub(r'[-\s]+', '-', value).strip('-_')


def capfirst(x):
    x = str(x)
    return x[:1].upper() + x[1:]


def Truncator(t):
    return t
