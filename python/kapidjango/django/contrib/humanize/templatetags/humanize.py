from django.template.library import Library

register = Library()


@register.filter(is_safe=True)
def intcomma(v):
    from django.utils.formats import get_format
    try:
        s = '{:,}'.format(int(v)) if float(v) == int(float(v)) else '{:,}'.format(float(v))
    except (TypeError, ValueError):
        return v
    th, dec = get_format('THOUSAND_SEPARATOR'), get_format('DECIMAL_SEPARATOR')
    return s.replace(',', '\0').replace('.', dec).replace('\0', th)


@register.filter(is_safe=True)
def ordinal(v):
    try:
        v = int(v)
    except (TypeError, ValueError):
        return v
    if v % 100 in (11, 12, 13):
        return '%dth' % v
    return '%d%s' % (v, {1: 'st', 2: 'nd', 3: 'rd'}.get(v % 10, 'th'))


@register.filter(is_safe=True)
def apnumber(v):
    try:
        v = int(v)
    except (TypeError, ValueError):
        return v
    if not 0 < v < 10:
        return v
    return ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][v - 1]
