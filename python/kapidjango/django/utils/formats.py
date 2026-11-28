"""Lokalizacja liczb i dat w szablonach (Django 5 zawsze lokalizuje): en-us i pl."""
FORMATS = {
    'en': dict(DATE_FORMAT='N j, Y', DATETIME_FORMAT='N j, Y, P', TIME_FORMAT='P', SHORT_DATE_FORMAT='m/d/Y',
               SHORT_DATETIME_FORMAT='m/d/Y P', DECIMAL_SEPARATOR='.', THOUSAND_SEPARATOR=',',
               MONTHS=['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
               MONTHS_ALT=None, DAYS=['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
               MONTHS_AP=['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.']),
    'pl': dict(DATE_FORMAT='j E Y', DATETIME_FORMAT='j E Y H:i', TIME_FORMAT='H:i', SHORT_DATE_FORMAT='d-m-Y',
               SHORT_DATETIME_FORMAT='d-m-Y H:i', DECIMAL_SEPARATOR=',', THOUSAND_SEPARATOR='\xa0',
               MONTHS=['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'],
               MONTHS_ALT=['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'],
               DAYS=['poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota', 'niedziela'],
               MONTHS_AP=['Sty', 'Lut', 'Mar', 'Kwi', 'Maj', 'Cze', 'Lip', 'Sie', 'Wrz', 'Paź', 'Lis', 'Gru']),
}


def lang():
    from django.conf import settings
    try:
        code = (settings.LANGUAGE_CODE or 'en-us').lower()
    except Exception:
        code = 'en-us'
    from django.utils import translation
    code = getattr(translation, '_active', None) or code
    return 'pl' if code.startswith('pl') else 'en'


def get_format(name):
    return FORMATS[lang()][name]


def number_format(s):
    """'12.5' -> '12,5' dla pl."""
    sep = get_format('DECIMAL_SEPARATOR')
    return s.replace('.', sep) if sep != '.' else s


def localize(v):
    import datetime
    import decimal
    if isinstance(v, bool):
        return str(v)
    if isinstance(v, float):
        s = repr(v)
        if 'e' in s or 'inf' in s or 'nan' in s:
            return number_format(str(v))
        return number_format(s)
    if isinstance(v, decimal.Decimal):
        return number_format('{:f}'.format(v))
    if isinstance(v, datetime.datetime):
        from django.template.defaultfilters import date
        return date(v, 'DATETIME_FORMAT')
    if isinstance(v, datetime.date):
        from django.template.defaultfilters import date
        return date(v, 'DATE_FORMAT')
    if isinstance(v, datetime.time):
        from django.template.defaultfilters import time
        return time(v, 'TIME_FORMAT')
    return str(v)


def date_format(v, fmt=None):
    from django.template.defaultfilters import date
    return date(v, fmt or 'DATE_FORMAT')
