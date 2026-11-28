from django.utils.deprecation import MiddlewareMixin


class SecurityMiddleware(MiddlewareMixin):
    def process_request(self, request):
        from django.conf import settings
        if settings.SECURE_SSL_REDIRECT and not request.is_secure():
            from django.http import HttpResponsePermanentRedirect
            return HttpResponsePermanentRedirect('https://%s%s' % (request.get_host(), request.get_full_path()))

    def process_response(self, request, response):
        from django.conf import settings
        if getattr(settings, 'SECURE_HSTS_SECONDS', 0) and request.is_secure():
            response.headers.setdefault('Strict-Transport-Security', 'max-age=%s' % settings.SECURE_HSTS_SECONDS)
        if getattr(settings, 'SECURE_CONTENT_TYPE_NOSNIFF', True):
            response.headers.setdefault('X-Content-Type-Options', 'nosniff')
        response.headers.setdefault('Referrer-Policy', getattr(settings, 'SECURE_REFERRER_POLICY', 'same-origin'))
        response.headers.setdefault('Cross-Origin-Opener-Policy', 'same-origin')
        return response
