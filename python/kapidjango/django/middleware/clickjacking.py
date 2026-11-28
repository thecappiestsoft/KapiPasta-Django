from django.utils.deprecation import MiddlewareMixin


class XFrameOptionsMiddleware(MiddlewareMixin):
    def process_response(self, request, response):
        from django.conf import settings
        if response.get('X-Frame-Options') is not None:
            return response
        if getattr(response, 'xframe_options_exempt', False):
            return response
        response.headers['X-Frame-Options'] = getattr(settings, 'X_FRAME_OPTIONS', 'DENY').upper()
        return response
