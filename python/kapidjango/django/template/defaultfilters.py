import datetime
import decimal
import math
import random as _random
import re
from urllib.parse import quote

from django.utils.html import escape, strip_tags, linebreaks
from django.utils.safestring import SafeData, mark_safe
from .library import Library

register = Library()
filt = register.filter

_PL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']


def _str(v):
    from .base import _s
    return _s(v)


@filt(is_safe=True)
def upper(v):
    return _str(v).upper()


@filt(is_safe=True)
def lower(v):
    return _str(v).lower()


@filt(is_safe=True)
def title(v):
    t = re.sub(r"([a-z])'([A-Z])", lambda m: m.group(0).lower(), _str(v).title())
    return re.sub(r'\d([A-Z])', lambda m: m.group(0).lower(), t)


@filt(is_safe=True)
def capfirst(v):
    s = _str(v)
    return s[:1].upper() + s[1:]


@filt(is_safe=False)
def length(v):
    try:
        return len(v)
    except (TypeError, ValueError):
        return 0


@filt(is_safe=False)
def length_is(v, arg):
    try:
        return len(v) == int(arg)
    except (TypeError, ValueError):
        return ''


@filt(is_safe=False)
def default(v, arg):
    return v or arg


@filt(is_safe=False)
def default_if_none(v, arg):
    return arg if v is None else v


@filt(is_safe=False)
def add(v, arg):
    try:
        return int(v) + int(arg)
    except (ValueError, TypeError):
        try:
            return v + arg
        except Exception:
            return ''


@filt(is_safe=True, needs_autoescape=True)
def join(v, arg, autoescape=True):
    try:
        if autoescape:
            data = escape(arg).join(str(escape(x)) if not isinstance(x, SafeData) else x for x in v)
        else:
            data = str(arg).join(str(x) for x in v)
    except TypeError:
        return v
    return mark_safe(data)


@filt(is_safe=True)
def truncatechars(v, arg):
    try:
        n = int(arg)
    except ValueError:
        return v
    s = _str(v)
    return s if len(s) <= n else s[:max(n - 1, 0)] + '…'


@filt(is_safe=True)
def truncatewords(v, arg):
    try:
        n = int(arg)
    except ValueError:
        return v
    w = _str(v).split()
    return ' '.join(w) if len(w) <= n else ' '.join(w[:n]) + ' …'


@filt(is_safe=False)
def first(v):
    try:
        return v[0]
    except (IndexError, TypeError, KeyError):
        return ''


@filt(is_safe=False)
def last(v):
    try:
        return v[-1]
    except (IndexError, TypeError, KeyError, AssertionError):
        return ''


@filt(is_safe=True)
def safe(v):
    return mark_safe(v)


@filt(is_safe=True)
def escape_(v):
    return escape(v)


register.filters['escape'] = escape_
register.filters['force_escape'] = escape_


@filt(is_safe=True, needs_autoescape=True)
def linebreaksbr(v, autoescape=True):
    s = _str(v).replace('\r\n', '\n')
    if autoescape and not isinstance(v, SafeData):
        s = escape(s)
    return mark_safe(s.replace('\n', '<br>'))


@filt('linebreaks', is_safe=True, needs_autoescape=True)
def linebreaks_f(v, autoescape=True):
    return mark_safe(linebreaks(v, autoescape and not isinstance(v, SafeData)))


@filt(is_safe=True)
def striptags(v):
    return strip_tags(v)


@filt(is_safe=False)
def yesno(v, arg='yes,no,maybe'):
    bits = str(arg).split(',')
    if len(bits) < 2:
        return v
    yes, no = bits[0], bits[1]
    maybe = bits[2] if len(bits) > 2 else no
    if v is None:
        return maybe
    return yes if v else no


@filt(is_safe=False)
def pluralize(v, arg='s'):
    if ',' not in arg:
        arg = ',' + arg
    bits = arg.split(',')
    if len(bits) > 2:
        return ''
    single, plural = bits
    try:
        n = float(v)
        return single if n == 1 else plural
    except (ValueError, TypeError):
        try:
            return single if len(v) == 1 else plural
        except TypeError:
            return ''


@filt(is_safe=False)
def cut(v, arg):
    return _str(v).replace(str(arg), '')


@filt(is_safe=False)
def divisibleby(v, arg):
    return int(v) % int(arg) == 0


@filt(is_safe=False)
def urlencode(v, safe=None):
    return quote(_str(v), safe='/' if safe is None else safe)


@filt(is_safe=True)
def slugify(v):
    from django.utils.text import slugify as s
    return s(v)


@filt(is_safe=True)
def center(v, arg):
    return _str(v).center(int(arg))


@filt(is_safe=True)
def ljust(v, arg):
    return _str(v).ljust(int(arg))


@filt(is_safe=True)
def rjust(v, arg):
    return _str(v).rjust(int(arg))


@filt(is_safe=False)
def wordcount(v):
    return len(_str(v).split())


@filt(is_safe=True)
def floatformat(v, arg=-1):
    try:
        d = decimal.Decimal(str(v))
    except (decimal.InvalidOperation, TypeError, ValueError):
        try:
            d = decimal.Decimal(str(float(v)))
        except Exception:
            return ''
    sarg = str(arg)
    grouping = sarg.endswith('g')
    if grouping:
        sarg = sarg[:-1]
    try:
        p = int(sarg)
    except ValueError:
        return _str(v)
    if p < 0 and d == d.to_integral_value():
        q = d.quantize(decimal.Decimal(1), rounding=decimal.ROUND_HALF_UP)
        s = '%d' % q
    else:
        e = abs(p)
        q = d.quantize(decimal.Decimal(1).scaleb(-e), rounding=decimal.ROUND_HALF_UP)
        s = '{:f}'.format(q)
    if s.startswith('-') and float(s) == 0:
        s = s[1:]
    from django.utils.formats import get_format
    ip, _, fp = s.partition('.')
    if grouping:
        neg = ip.startswith('-')
        ip = '{:,}'.format(abs(int(ip))).replace(',', get_format('THOUSAND_SEPARATOR'))
        ip = ('-' if neg else '') + ip
    s = ip + (get_format('DECIMAL_SEPARATOR') + fp if fp else '')
    return mark_safe(s)


@filt(is_safe=False)
def slice_(v, arg):
    try:
        bits = [int(x) if x else None for x in str(arg).split(':')]
        return v[slice(*bits)]
    except (ValueError, TypeError):
        return v


register.filters['slice'] = slice_


@filt(is_safe=False)
def dictsort(v, arg):
    try:
        return sorted(v, key=lambda x: x[arg] if isinstance(x, dict) else getattr(x, arg))
    except Exception:
        return ''


@filt(is_safe=False)
def dictsortreversed(v, arg):
    try:
        return sorted(v, key=lambda x: x[arg] if isinstance(x, dict) else getattr(x, arg), reverse=True)
    except Exception:
        return ''


@filt(is_safe=False)
def random(v):
    return _random.choice(v)


@filt(is_safe=False)
def make_list(v):
    return list(_str(v))


@filt(is_safe=True)
def stringformat(v, arg):
    try:
        return ('%' + str(arg)) % v
    except (ValueError, TypeError):
        return ''


@filt(is_safe=True)
def filesizeformat(b):
    try:
        b = float(b)
    except (TypeError, ValueError):
        return '0 bytes'
    if b < 1024:
        n = int(b)
        return '%d byte%s' % (n, '' if n == 1 else 's')
    for u in ['KB', 'MB', 'GB', 'TB']:
        b /= 1024
        if b < 1024 or u == 'TB':
            return '%s %s' % (('%.1f' % b), u)


@filt(is_safe=False)
def get_digit(v, arg):
    try:
        return int(str(v)[-int(arg)])
    except Exception:
        return v


@filt(is_safe=True)
def addslashes(v):
    return _str(v).replace('\\', '\\\\').replace('"', '\\"').replace("'", "\\'")


@filt(is_safe=True)
def escapejs(v):
    s = _str(v)
    for a, b in (('\\', '\\u005C'), ("'", '\\u0027'), ('"', '\\u0022'), ('>', '\\u003E'), ('<', '\\u003C'), ('&', '\\u0026'), ('=', '\\u003D'), ('-', '\\u002D'), (';', '\\u003B'), ('\n', '\\u000A')):
        s = s.replace(a, b)
    return mark_safe(s)


@filt(is_safe=True)
def json_script(v, element_id=None):
    import json
    from django.core.serializers.json import DjangoJSONEncoder
    j = json.dumps(v, cls=DjangoJSONEncoder).replace('<', '\\u003C').replace('>', '\\u003E').replace('&', '\\u0026')
    if element_id:
        return mark_safe('<script id="%s" type="application/json">%s</script>' % (escape(element_id), j))
    return mark_safe('<script type="application/json">%s</script>' % j)


@filt(is_safe=True)
def unordered_list(v):
    out = []
    for x in v:
        out.append('<li>%s</li>' % escape(x))
    return mark_safe('\n'.join(out))


# ---------- data ----------
def _fmt_date(v, fmt):
    from django.utils.formats import get_format
    out = []
    esc = False
    for ch in fmt:
        if esc:
            out.append(ch)
            esc = False
            continue
        if ch == '\\':
            esc = True
            continue
        d = v
        if ch == 'd':
            out.append('%02d' % d.day)
        elif ch == 'j':
            out.append(str(d.day))
        elif ch == 'm':
            out.append('%02d' % d.month)
        elif ch == 'n':
            out.append(str(d.month))
        elif ch == 'Y':
            out.append(str(d.year))
        elif ch == 'y':
            out.append('%02d' % (d.year % 100))
        elif ch == 'F':
            out.append(get_format('MONTHS')[d.month - 1])
        elif ch == 'E':
            alt = get_format('MONTHS_ALT') or get_format('MONTHS')
            out.append(alt[d.month - 1])
        elif ch == 'M':
            out.append(get_format('MONTHS')[d.month - 1][:3])
        elif ch == 'b':
            out.append(get_format('MONTHS')[d.month - 1][:3].lower())
        elif ch == 'N':
            out.append(get_format('MONTHS_AP')[d.month - 1])
        elif ch == 'l':
            out.append(get_format('DAYS')[d.weekday()])
        elif ch == 'D':
            out.append(get_format('DAYS')[d.weekday()][:3])
        elif ch == 'w':
            out.append(str((d.weekday() + 1) % 7))
        elif ch == 'H':
            out.append('%02d' % getattr(d, 'hour', 0))
        elif ch == 'G':
            out.append(str(getattr(d, 'hour', 0)))
        elif ch == 'i':
            out.append('%02d' % getattr(d, 'minute', 0))
        elif ch == 's':
            out.append('%02d' % getattr(d, 'second', 0))
        elif ch == 'A':
            out.append('AM' if getattr(d, 'hour', 0) < 12 else 'PM')
        elif ch == 'a':
            out.append('a.m.' if getattr(d, 'hour', 0) < 12 else 'p.m.')
        elif ch == 'g':
            out.append(str(getattr(d, 'hour', 0) % 12 or 12))
        elif ch == 'P':
            h, mi = getattr(d, 'hour', 0), getattr(d, 'minute', 0)
            if h == 0 and mi == 0:
                out.append('midnight')
            elif h == 12 and mi == 0:
                out.append('noon')
            else:
                out.append(str(h % 12 or 12) + (':%02d' % mi if mi else '') + (' a.m.' if h < 12 else ' p.m.'))
        elif ch == 'z':
            out.append(str(d.timetuple().tm_yday - 1))
        elif ch == 't':
            import calendar
            out.append(str(calendar.monthrange(d.year, d.month)[1]))
        elif ch == 'L':
            import calendar
            out.append(str(calendar.isleap(d.year)))
        else:
            out.append(ch)
    return ''.join(out)




@filt(is_safe=False)
def date(v, arg=None):
    if v in (None, ''):
        return ''
    if not isinstance(v, (datetime.date, datetime.datetime)):
        return ''
    from django.utils.formats import get_format
    fmt = arg or 'DATE_FORMAT'
    fmt = get_format(fmt) if fmt.isupper() and fmt.endswith('FORMAT') else fmt
    return _fmt_date(v, fmt)


@filt(is_safe=False)
def time(v, arg=None):
    if v in (None, ''):
        return ''
    from django.utils.formats import get_format
    fmt = arg or 'TIME_FORMAT'
    fmt = get_format(fmt) if fmt.isupper() and fmt.endswith('FORMAT') else fmt
    return _fmt_date(v, fmt)


@filt(is_safe=False)
def timesince(v, arg=None):
    from django.utils import timezone
    now = arg or timezone.now()
    if not isinstance(v, datetime.datetime):
        v = datetime.datetime(v.year, v.month, v.day, tzinfo=now.tzinfo)
    if v.tzinfo is None and now.tzinfo is not None:
        v = v.replace(tzinfo=now.tzinfo)
    s = int((now - v).total_seconds())
    if s <= 0:
        return '0\xa0minutes'
    for n, name in ((365 * 86400, 'year'), (30 * 86400, 'month'), (7 * 86400, 'week'), (86400, 'day'), (3600, 'hour'), (60, 'minute')):
        c = s // n
        if c:
            return '%d\xa0%s%s' % (c, name, '' if c == 1 else 's')
    return '0\xa0minutes'
