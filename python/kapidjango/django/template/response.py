from django.http import HttpResponse


class TemplateResponse(HttpResponse):
    def __init__(self, request, template, context=None, content_type=None, status=None, **kw):
        from django.shortcuts import render
        r = render(request, template, context, content_type, status)
        super().__init__(r.content, content_type=r.headers['Content-Type'], status=r.status_code)
        self.template_name = template
        self.context_data = context


SimpleTemplateResponse = TemplateResponse
