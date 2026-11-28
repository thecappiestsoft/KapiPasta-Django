from django.http import HttpResponseNotFound, HttpResponseForbidden, HttpResponseBadRequest, HttpResponseServerError
from django.template import loader
from django.template.base import TemplateDoesNotExist


def _try(name, context, request):
    try:
        t = loader.get_template(name)
    except TemplateDoesNotExist:
        return None
    return t.render(context, request)


def page_not_found(request, exception, template_name='404.html'):
    path = request.path
    body = _try(template_name, {'request_path': path, 'exception': str(exception)}, request)
    if body is None:
        body = ('<!doctype html>\n<html lang="en">\n<head>\n  <title>Not Found</title>\n</head>\n<body>\n  <h1>Not Found</h1>'
                '<p>The requested resource was not found on this server.</p>\n</body>\n</html>\n')
    return HttpResponseNotFound(body)


def server_error(request, template_name='500.html'):
    body = _try(template_name, {}, None)
    if body is None:
        body = '<!doctype html>\n<html lang="en">\n<head>\n  <title>Server Error (500)</title>\n</head>\n<body>\n  <h1>Server Error (500)</h1><p></p>\n</body>\n</html>\n'
    return HttpResponseServerError(body)


def bad_request(request, exception, template_name='400.html'):
    body = _try(template_name, {}, None)
    if body is None:
        body = '<!doctype html>\n<html lang="en">\n<head>\n  <title>Bad Request (400)</title>\n</head>\n<body>\n  <h1>Bad Request (400)</h1><p></p>\n</body>\n</html>\n'
    return HttpResponseBadRequest(body)


def permission_denied(request, exception, template_name='403.html'):
    body = _try(template_name, {'exception': str(exception)}, request)
    if body is None:
        body = '<!doctype html>\n<html lang="en">\n<head>\n  <title>403 Forbidden</title>\n</head>\n<body>\n  <h1>403 Forbidden</h1><p></p>\n</body>\n</html>\n'
    return HttpResponseForbidden(body)
