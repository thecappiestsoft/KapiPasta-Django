import html as _html
import re
from urllib.parse import quote
from .safestring import SafeData, SafeString, mark_safe


def escape(text):
    return SafeString(_html.escape(str(text), quote=True).replace('&#x27;', '&#x27;'))


def conditional_escape(text):
    if hasattr(text, '__html__'):
        return text.__html__()
    return escape(text)


def format_html(fmt, *args, **kwargs):
    a = [conditional_escape(x) for x in args]
    k = {n: conditional_escape(v) for n, v in kwargs.items()}
    return mark_safe(fmt.format(*a, **k))


def strip_tags(value):
    return re.sub(r'<[^>]*>', '', str(value))


def urlencode(v):
    return quote(str(v))


def linebreaks(value, autoescape=True):
    value = re.sub(r'\r\n|\r', '\n', str(value))
    paras = re.split('\n{2,}', value)
    if autoescape:
        paras = ['<p>%s</p>' % escape(p).replace('\n', '<br>') for p in paras]
    else:
        paras = ['<p>%s</p>' % p.replace('\n', '<br>') for p in paras]
    return '\n\n'.join(paras)


__all__ = ['escape', 'conditional_escape', 'format_html', 'strip_tags', 'mark_safe', 'SafeData']
