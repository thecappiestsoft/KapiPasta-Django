from django.http import HttpResponseForbidden


def csrf_failure(request, reason='', template_name='403_csrf.html'):
    from django.conf import settings
    if settings.DEBUG:
        body = ('<!DOCTYPE html><html lang="en"><head><title>403 Forbidden</title></head><body>'
                '<div id="summary"><h1>Forbidden <span>(403)</span></h1><p>CSRF verification failed. Request aborted.</p></div>'
                '<div id="info"><h2>Help</h2><p>Reason given for failure:</p><pre>    %s\n    </pre>'
                '<p>In general, this can occur when there is a genuine Cross Site Request Forgery, or when Django’s CSRF mechanism has not been used correctly. For POST forms, you need to ensure:</p>'
                '<ul><li>Your browser is accepting cookies.</li><li>The view function passes a <code>request</code> to the template’s <code>render</code> method.</li>'
                '<li>In the template, there is a <code>{%% csrf_token %%}</code> template tag inside each POST form that targets an internal URL.</li></ul>'
                '</div></body></html>') % reason
    else:
        body = '<!DOCTYPE html><html lang="en"><head><title>403 Forbidden</title></head><body><h1>Forbidden <span>(403)</span></h1><p>CSRF verification failed. Request aborted.</p></body></html>'
    r = HttpResponseForbidden(body)
    r.csrf_reason = reason
    return r
