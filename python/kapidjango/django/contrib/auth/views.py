from urllib.parse import urlsplit, urlunsplit

from django.http import HttpResponseRedirect, QueryDict
from django.shortcuts import resolve_url
from django.views.generic.edit import FormView
from django.views.generic.base import TemplateView, View
from . import REDIRECT_FIELD_NAME, login as auth_login, logout as auth_logout


def redirect_to_login(next, login_url=None, redirect_field_name=REDIRECT_FIELD_NAME):
    from django.conf import settings
    resolved = resolve_url(login_url or settings.LOGIN_URL)
    parts = list(urlsplit(resolved))
    if redirect_field_name:
        q = QueryDict(parts[3], mutable=True)
        q[redirect_field_name] = next
        parts[3] = q.urlencode().replace('%2F', '/')
    return HttpResponseRedirect(urlunsplit(parts))


def _safe(url, request):
    return bool(url) and (url.startswith('/') and not url.startswith('//'))


class LoginView(FormView):
    template_name = 'registration/login.html'
    redirect_field_name = REDIRECT_FIELD_NAME
    redirect_authenticated_user = False
    next_page = None
    extra_context = None

    def get_form_class(self):
        from .forms import AuthenticationForm
        return self.authentication_form or AuthenticationForm

    authentication_form = None

    def dispatch(self, request, *args, **kwargs):
        if self.redirect_authenticated_user and request.user.is_authenticated:
            return HttpResponseRedirect(self.get_success_url())
        return super().dispatch(request, *args, **kwargs)

    def get_redirect_url(self):
        url = self.request.POST.get(self.redirect_field_name, self.request.GET.get(self.redirect_field_name))
        return url if _safe(url, self.request) else ''

    def get_success_url(self):
        from django.conf import settings
        return self.get_redirect_url() or resolve_url(self.next_page or settings.LOGIN_REDIRECT_URL)

    def get_form_kwargs(self):
        kw = super().get_form_kwargs()
        kw['request'] = self.request
        return kw

    def form_valid(self, form):
        auth_login(self.request, form.get_user())
        return HttpResponseRedirect(self.get_success_url())

    def get_context_data(self, **kw):
        ctx = super().get_context_data(**kw)
        ctx.update({self.redirect_field_name: self.get_redirect_url()})
        return ctx


class LogoutView(View):
    http_method_names = ['post', 'options']
    template_name = 'registration/logged_out.html'
    next_page = None
    redirect_field_name = REDIRECT_FIELD_NAME
    extra_context = None

    def post(self, request, *args, **kwargs):
        auth_logout(request)
        from django.conf import settings
        nxt = request.POST.get(self.redirect_field_name) or request.GET.get(self.redirect_field_name)
        if nxt and _safe(nxt, request):
            return HttpResponseRedirect(nxt)
        page = self.next_page or settings.LOGOUT_REDIRECT_URL
        if page:
            return HttpResponseRedirect(resolve_url(page))
        from django.shortcuts import render
        return render(request, self.template_name, {'title': 'Logged out'})


class PasswordChangeView(FormView):
    template_name = 'registration/password_change_form.html'
    success_url = '/accounts/password_change/done/'

    def get_form_class(self):
        from .forms import PasswordChangeForm
        return PasswordChangeForm

    def get_form_kwargs(self):
        kw = super().get_form_kwargs()
        kw['user'] = self.request.user
        return kw

    def form_valid(self, form):
        form.save()
        from . import update_session_auth_hash
        update_session_auth_hash(self.request, form.user)
        return super().form_valid(form)


class PasswordChangeDoneView(TemplateView):
    template_name = 'registration/password_change_done.html'
