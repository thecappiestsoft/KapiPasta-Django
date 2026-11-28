from django.utils.deprecation import MiddlewareMixin


class CommonMiddleware(MiddlewareMixin):
    """APPEND_SLASH: /produkty -> 301 /produkty/ gdy tylko wersja ze slashem pasuje."""

    def process_request(self, request):
        request.get_host()

    def process_response(self, request, response):
        from django.conf import settings
        if response.status_code == 404 and settings.APPEND_SLASH and not request.path_info.endswith('/'):
            from django.urls import resolve, Resolver404
            try:
                resolve(request.path_info + '/')
            except Resolver404:
                return response
            if request.method in ('POST', 'PUT', 'PATCH') and settings.DEBUG:
                raise RuntimeError(
                    "You called this URL via %s, but the URL doesn't end in a slash and you have APPEND_SLASH set. "
                    "Django can't redirect to the slash URL while maintaining %s data. Change your form to point to "
                    "%s/ (note the trailing slash), or set APPEND_SLASH=False in your Django settings." % (request.method, request.method, request.get_host() + request.path))
            from django.http import HttpResponsePermanentRedirect
            qs = request.META.get('QUERY_STRING', '')
            return HttpResponsePermanentRedirect(request.path + '/' + ('?' + qs if qs else ''))
        if not response.streaming and 'Content-Length' not in response:
            response.headers['Content-Length'] = str(len(response.content))
        return response
