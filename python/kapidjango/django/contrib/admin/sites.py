"""Uproszczony panel administracyjny Django (/admin/)."""
from django.utils.html import escape, format_html
from django.utils.safestring import mark_safe


class AlreadyRegistered(Exception):
    pass


class NotRegistered(Exception):
    pass


CSS = '''<style>
body{margin:0;font-family:"Segoe UI",system-ui,Roboto,"Helvetica Neue",Arial,sans-serif;font-size:14px;color:#333;background:#fff}
#header{background:#417690;color:#ffc;padding:10px 40px;display:flex;justify-content:space-between;align-items:center}
#header h1{margin:0;font-size:24px;font-weight:300}#header a{color:#ffc;text-decoration:none}
#user-tools{font-size:11px;letter-spacing:.5px;text-transform:uppercase;color:#fff}#user-tools a,#user-tools button{color:#fff;background:none;border:0;font:inherit;text-transform:uppercase;cursor:pointer;padding:0;text-decoration:underline}
.breadcrumbs{background:#79aec8;color:#c4dce8;padding:10px 40px;font-size:13px}.breadcrumbs a{color:#fff;text-decoration:none}
#content{padding:20px 40px}h1.t{font-size:20px;font-weight:300;margin:0 0 20px}
table{border-collapse:collapse;border:1px solid #eee;min-width:400px}th,td{padding:8px;border-bottom:1px solid #eee;text-align:left;font-size:13px}
thead th{background:#f6f6f6;color:#666;text-transform:uppercase;font-size:11px}caption{background:#79aec8;color:#fff;text-align:left;padding:8px;font-weight:400;text-transform:uppercase;font-size:12px}
a{color:#447e9b}.addlink{padding-left:16px}.button,input[type=submit],button.default{background:#417690;color:#fff;border:0;border-radius:4px;padding:8px 14px;cursor:pointer;text-decoration:none;font-size:13px}
.object-tools{float:right;list-style:none;margin:-50px 0 0}.object-tools a{background:#999;color:#fff;border-radius:15px;padding:4px 12px;font-size:11px;text-transform:uppercase;text-decoration:none}
.messagelist{list-style:none;margin:0;padding:0}.messagelist li{padding:10px 40px;background:#dfd;border-bottom:1px solid #ccc}.messagelist li.error{background:#ffefef}.messagelist li.warning{background:#ffc}
.errornote{border:1px solid #ba2121;color:#ba2121;padding:10px;margin-bottom:10px}.errorlist{color:#ba2121;margin:0;padding:0;list-style:none}
.form-row{padding:10px;border-bottom:1px solid #eee}.form-row label{display:inline-block;min-width:160px;font-weight:600}.form-row div{display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap}
.submit-row{background:#f8f8f8;padding:12px;margin-top:10px;border:1px solid #eee;display:flex;gap:10px;align-items:center}.deletelink{background:#ba2121;color:#fff;border-radius:4px;padding:8px 14px;text-decoration:none;margin-left:auto}
#changelist-search{margin-bottom:12px;background:#f8f8f8;padding:8px}#changelist-filter{float:right;width:200px;background:#f8f8f8;padding:10px;margin-left:20px}#changelist-filter h3{font-size:12px;margin:8px 0 4px}#changelist-filter ul{list-style:none;padding:0;margin:0 0 6px}#changelist-filter a.on{font-weight:bold}
.module{margin-bottom:20px}.paginator{padding:8px 0;color:#666}.help{font-size:11px;color:#999}
</style>'''


class AdminSite:
    site_header = 'Django administration'
    site_title = 'Django site admin'
    index_title = 'Site administration'
    site_url = '/'
    name = 'admin'

    def __init__(self, name='admin'):
        self._registry = {}
        self.name = name

    def register(self, model_or_iterable, admin_class=None, **options):
        from .options import ModelAdmin
        admin_class = admin_class or ModelAdmin
        models = model_or_iterable if isinstance(model_or_iterable, (list, tuple)) else [model_or_iterable]
        for m in models:
            if m._meta.abstract:
                from django.core.exceptions import ImproperlyConfigured
                raise ImproperlyConfigured('The model %s is abstract, so it cannot be registered with admin.' % m.__name__)
            if m in self._registry:
                raise AlreadyRegistered('The model %s is already registered in app %r.' % (m.__name__, m._meta.app_label))
            self._registry[m] = admin_class(m, self)

    def unregister(self, model_or_iterable):
        models = model_or_iterable if isinstance(model_or_iterable, (list, tuple)) else [model_or_iterable]
        for m in models:
            if m not in self._registry:
                raise NotRegistered('The model %s is not registered' % m.__name__)
            del self._registry[m]

    def is_registered(self, model):
        return model in self._registry

    def has_permission(self, request):
        return request.user.is_active and request.user.is_staff

    @property
    def urls(self):
        return self.get_urls(), 'admin', self.name

    def get_urls(self):
        from django.urls import path
        u = [
            path('', self.index, name='index'),
            path('login/', self.login, name='login'),
            path('logout/', self.logout, name='logout'),
        ]
        for model, ma in self._registry.items():
            o = model._meta
            base = '%s/%s/' % (o.app_label, o.model_name)
            info = (o.app_label, o.model_name)
            u += [
                path(base, self._wrap(self.changelist_view, ma), name='%s_%s_changelist' % info),
                path(base + 'add/', self._wrap(self.add_view, ma), name='%s_%s_add' % info),
                path(base + '<path:object_id>/change/', self._wrap(self.change_view, ma), name='%s_%s_change' % info),
                path(base + '<path:object_id>/delete/', self._wrap(self.delete_view, ma), name='%s_%s_delete' % info),
            ]
        for label in sorted({m._meta.app_label for m in self._registry}):
            u.append(path('%s/' % label, self._app(label), name='app_list' if False else 'app_list_%s' % label))
        return u

    def _wrap(self, view, ma):
        def w(request, *a, **k):
            r = self._guard(request)
            if r:
                return r
            return view(request, ma, *a, **k)
        w.__name__ = view.__name__
        return w

    def _app(self, label):
        def w(request):
            r = self._guard(request)
            if r:
                return r
            return self.index(request, only=label)
        return w

    def _guard(self, request):
        if not self.has_permission(request):
            from django.contrib.auth.views import redirect_to_login
            return redirect_to_login(request.get_full_path(), '/admin/login/')
        return None

    # ---- strona ----
    def page(self, request, title, body, crumbs=None, status=200):
        from django.http import HttpResponse
        from django.contrib.messages import get_messages
        from django.middleware.csrf import get_token
        user = getattr(request, 'user', None)
        tools = ''
        if user is not None and user.is_authenticated and user.is_staff:
            tools = ('<div id="user-tools">Welcome, <strong>%s</strong>. <a href="%s">View site</a> / '
                     '<form method="post" action="/admin/logout/" style="display:inline"><input type="hidden" name="csrfmiddlewaretoken" value="%s"><button type="submit">Log out</button></form></div>') % (
                escape(user.get_short_name() or user.get_username()), self.site_url, get_token(request))
        msgs = list(get_messages(request))
        ml = ''
        if msgs:
            ml = '<ul class="messagelist">%s</ul>' % ''.join('<li class="%s">%s</li>' % (escape(m.tags), m.message if hasattr(m.message, '__html__') else escape(m.message)) for m in msgs)
        bc = ''
        if crumbs is not None:
            bc = '<div class="breadcrumbs"><a href="/admin/">Home</a>%s</div>' % ''.join(' › ' + ('<a href="%s">%s</a>' % (escape(u), escape(t)) if u else escape(t)) for t, u in crumbs)
        html = ('<!DOCTYPE html><html lang="en-us"><head><title>%s | %s</title><meta charset="utf-8">%s</head><body>'
                '<div id="header"><div id="branding"><h1><a href="/admin/">%s</a></h1></div>%s</div>%s%s<div id="content">%s</div></body></html>') % (
            escape(title), escape(self.site_title), CSS, escape(self.site_header), tools, bc, ml, body)
        return HttpResponse(html, status=status)

    def index(self, request, only=None):
        r = self._guard(request)
        if r:
            return r
        apps_ = {}
        for model, ma in self._registry.items():
            if not ma.has_module_permission(request):
                continue
            apps_.setdefault(model._meta.app_label, []).append((model, ma))
        from django.apps import apps as reg
        out = []
        for label in sorted(apps_):
            if only and label != only:
                continue
            cfg = reg.app_configs.get(label)
            vn = cfg.verbose_name if cfg else label.title()
            rows = []
            for model, ma in sorted(apps_[label], key=lambda x: str(x[0]._meta.verbose_name_plural)):
                o = model._meta
                name = str(o.verbose_name_plural)
                link = '/admin/%s/%s/' % (o.app_label, o.model_name)
                add = '<a href="%sadd/" class="addlink">+ Add</a>' % link if ma.has_add_permission(request) else ''
                ch = '<a href="%s" class="changelink">Change</a>' % link if ma.has_change_permission(request) else ('<a href="%s">View</a>' % link if ma.has_view_permission(request) else '')
                rows.append('<tr><th scope="row"><a href="%s">%s</a></th><td>%s</td><td>%s</td></tr>' % (link, escape(name[:1].upper() + name[1:]), add, ch))
            out.append('<div class="app-%s module"><table><caption><a href="/admin/%s/" style="color:#fff">%s</a></caption>%s</table></div>' % (label, label, escape(vn), ''.join(rows)))
        body = '<h1 class="t">%s</h1>%s' % (escape(self.index_title if not only else '%s administration' % only.title()), ''.join(out) or '<p>You don’t have permission to view or edit anything.</p>')
        return self.page(request, self.index_title, body, None if not only else [(only.title(), None)])

    def login(self, request):
        from django.contrib.auth.forms import AuthenticationForm
        from django.contrib.auth import login as auth_login
        from django.http import HttpResponseRedirect
        from django.middleware.csrf import get_token
        nxt = request.GET.get('next') or request.POST.get('next') or '/admin/'
        if request.method == 'GET' and self.has_permission(request):
            return HttpResponseRedirect('/admin/')
        err = ''
        form = AuthenticationForm(request, data=request.POST if request.method == 'POST' else None)
        if request.method == 'POST':
            if form.is_valid() and form.get_user().is_staff:
                auth_login(request, form.get_user())
                return HttpResponseRedirect(nxt if nxt.startswith('/') else '/admin/')
            err = '<p class="errornote">Please enter the correct username and password for a staff account. Note that both fields may be case-sensitive.</p>'
        body = ('<div style="max-width:420px;margin:30px auto">%s<form method="post" action="/admin/login/?next=%s" id="login-form">'
                '<input type="hidden" name="csrfmiddlewaretoken" value="%s"><div class="form-row"><label for="id_username">Username:</label> %s</div>'
                '<div class="form-row"><label for="id_password">Password:</label> %s</div><input type="hidden" name="next" value="%s">'
                '<div class="submit-row"><input type="submit" value="Log in"></div></form></div>') % (
            err, escape(nxt), get_token(request), form['username'], form['password'], escape(nxt))
        return self.page(request, 'Log in', body)

    def logout(self, request):
        from django.contrib.auth import logout as auth_logout
        if request.method != 'POST':
            from django.http import HttpResponseNotAllowed
            return HttpResponseNotAllowed(['POST'])
        auth_logout(request)
        return self.page(request, 'Logged out', '<h1 class="t">Logged out</h1><p>Thanks for spending some quality time with the web site today.</p><p><a href="/admin/">Log in again</a></p>')

    # ---- widoki modeli ----
    def _crumbs(self, ma, extra=None):
        from django.apps import apps
        o = ma.opts
        cfg = apps.app_configs.get(o.app_label)
        c = [(cfg.verbose_name if cfg else o.app_label, '/admin/%s/' % o.app_label)]
        vp = str(o.verbose_name_plural)
        c.append((vp[:1].upper() + vp[1:], '/admin/%s/%s/' % (o.app_label, o.model_name) if extra else None))
        if extra:
            c.append((extra, None))
        return c

    def _log(self, request, obj, flag, msg=''):
        try:
            from .models import LogEntry
            from django.contrib.contenttypes.models import ContentType
            LogEntry.objects.create(user_id=request.user.pk, content_type=ContentType.objects.get_for_model(type(obj)), object_id=str(obj.pk), object_repr=str(obj)[:200], action_flag=flag, change_message=msg)
        except Exception:
            pass

    def changelist_view(self, request, ma):
        from django.core.exceptions import PermissionDenied
        if not ma.has_view_permission(request):
            raise PermissionDenied
        o = ma.opts
        acts = self._actions(ma, request)
        if request.method == 'POST' and request.POST.get('action') in acts:
            from django.http import HttpResponseRedirect
            name = request.POST['action']
            sel = ma.get_queryset(request).filter(pk__in=request.POST.getlist('_selected_action'))
            if name == 'delete_selected':
                if not request.POST.get('post'):
                    names = ''.join('<li>%s</li>' % escape(str(x)) for x in sel)
                    hidden = ''.join('<input type="hidden" name="_selected_action" value="%s">' % x.pk for x in sel)
                    body = ('<h1>Are you sure?</h1><p>Are you sure you want to delete the selected %s? All of the following objects will be deleted:</p><ul>%s</ul>'
                            '<form method="post"><input type="hidden" name="csrfmiddlewaretoken" value="%s">%s<input type="hidden" name="action" value="delete_selected"><input type="hidden" name="post" value="yes"><input type="submit" value="Yes, I’m sure"></form>') % (
                        escape(o.verbose_name_plural), names, self._csrf(request), hidden)
                    return self.page(request, 'Delete multiple objects', body, self._crumbs(ma))
                n = sel.count()
                for x in sel:
                    self._log(request, x, 3, '')
                sel.delete()
                from django.contrib import messages
                messages.success(request, 'Successfully deleted %d %s.' % (n, o.verbose_name if n == 1 else o.verbose_name_plural))
            else:
                r = acts[name][0](ma, request, sel)
                if r is not None:
                    return r
            return HttpResponseRedirect(request.get_full_path())
        qs = ma.get_queryset(request)
        q = request.GET.get('q', '')
        qs, _ = ma.get_search_results(request, qs, q)
        filt_html = ''
        if ma.list_filter:
            parts = []
            for f in ma.list_filter:
                if not isinstance(f, str):
                    continue
                fld = o.get_field(f)
                cur = request.GET.get(f + '__exact') if not fld.is_relation else request.GET.get(f + '__id__exact')
                if cur not in (None, ''):
                    if type(fld).__name__ == 'BooleanField':
                        qs = qs.filter(**{f: cur in ('1', 'True', 'true')})
                    elif fld.is_relation:
                        qs = qs.filter(**{f + '__id': cur})
                    else:
                        qs = qs.filter(**{f: cur})
                key = f + ('__id__exact' if fld.is_relation else '__exact')
                if type(fld).__name__ == 'BooleanField':
                    opts = [('1', 'Yes'), ('0', 'No')]
                elif fld.is_relation:
                    opts = [(str(x.pk), str(x)) for x in fld.remote_field_model()._default_manager.all()]
                elif fld.choices:
                    opts = [(str(k), str(v)) for k, v in fld.flatchoices]
                else:
                    opts = [(str(v), str(v)) for v in ma.model._default_manager.order_by(f).values_list(f, flat=True).distinct()]
                lis = ['<li><a href="?" class="%s">All</a></li>' % ('on' if cur in (None, '') else '')]
                for k, lab in opts:
                    lis.append('<li><a href="?%s=%s" class="%s">%s</a></li>' % (key, escape(k), 'on' if cur == k else '', escape(lab)))
                parts.append('<h3>By %s</h3><ul>%s</ul>' % (escape(fld.verbose_name), ''.join(lis)))
            filt_html = '<div id="changelist-filter"><h2 style="font-size:14px;margin:0">Filter</h2>%s</div>' % ''.join(parts)
        ord_ = request.GET.get('o')
        cols = ma.get_list_display(request)
        if ord_:
            try:
                i = int(ord_.lstrip('-'))
                name = cols[i - 1]
                if name != '__str__' and not callable(name):
                    o.get_field(name)
                    qs = qs.order_by(('-' if ord_.startswith('-') else '') + name)
            except Exception:
                pass
        elif not qs.ordered:
            qs = qs.order_by('-pk')
        total = qs.count()
        page = int(request.GET.get('p', 1) or 1)
        per = ma.list_per_page
        rows_qs = qs[(page - 1) * per: page * per]
        head = []
        for i, c in enumerate(cols, 1):
            head.append('<th scope="col"><a href="?o=%s%d">%s</a></th>' % ('-' if ord_ == str(i) else '', i, escape(self._label(ma, c))))
        rows = []
        for obj in rows_qs:
            tds = []
            for j, c in enumerate(cols):
                v = self._value(ma, obj, c)
                if j == 0 or c in ma.list_display_links:
                    url = '/admin/%s/%s/%s/change/' % (o.app_label, o.model_name, obj.pk)
                    tds.append('<th class="field-%s"><a href="%s">%s</a></th>' % (escape(c if isinstance(c, str) else c.__name__), url, v))
                else:
                    tds.append('<td class="field-%s">%s</td>' % (escape(c if isinstance(c, str) else c.__name__), v))
            rows.append('<tr>%s</tr>' % ''.join(tds))
        vn = str(o.verbose_name)
        add = '<ul class="object-tools"><li><a href="add/" class="addlink">Add %s +</a></li></ul>' % escape(vn) if ma.has_add_permission(request) else ''
        search = ''
        if ma.search_fields:
            search = '<div id="changelist-search"><form id="changelist-search" method="get"><input type="text" name="q" value="%s" id="searchbar"> <input type="submit" value="Search"></form></div>' % escape(q)
        pag = '<p class="paginator">%d %s</p>' % (total, escape(o.verbose_name if total == 1 else o.verbose_name_plural))
        act_html = ''
        if acts:
            act_html = '<form id="changelist-form" method="post"><input type="hidden" name="csrfmiddlewaretoken" value="%s"><div class="actions"><label>Action: <select name="action"><option value="">---------</option>%s</select></label> <button type="submit">Go</button></div></form>' % (
                self._csrf(request), ''.join('<option value="%s">%s</option>' % (escape(k), escape(v[1])) for k, v in acts.items()))
        filt_html = act_html + filt_html
        body = '<h1 class="t">Select %s to %s</h1>%s%s%s<div class="results"><table id="result_list"><thead><tr>%s</tr></thead><tbody>%s</tbody></table></div>%s' % (
            escape(vn), 'change' if ma.has_change_permission(request) else 'view', add, filt_html, search, ''.join(head), ''.join(rows), pag)
        return self.page(request, 'Select %s to change' % vn, body, self._crumbs(ma))

    def _actions(self, ma, request):
        out = {}
        if ma.has_delete_permission(request):
            out['delete_selected'] = (None, 'Delete selected %s' % ma.opts.verbose_name_plural)
        for a in ma.actions or []:
            f = getattr(type(ma), a, None) if isinstance(a, str) else a
            if f is None:
                continue
            name = a if isinstance(a, str) else a.__name__
            fn = (lambda f: (lambda m, r, q: f(m, r, q)))(f)
            out[name] = (fn, getattr(f, 'short_description', name.replace('_', ' ')))
        return out

    def _csrf(self, request):
        from django.middleware.csrf import get_token
        return get_token(request)

    def _label(self, ma, c):
        if c == '__str__':
            return str(ma.opts.verbose_name)
        if callable(c):
            return getattr(c, 'short_description', c.__name__.replace('_', ' '))
        if hasattr(ma, c):
            return getattr(getattr(ma, c), 'short_description', c.replace('_', ' '))
        try:
            return str(ma.opts.get_field(c).verbose_name)
        except Exception:
            a = getattr(ma.model, c, None)
            return getattr(a, 'short_description', c.replace('_', ' '))

    def _value(self, ma, obj, c):
        if c == '__str__':
            return escape(str(obj))
        if callable(c):
            v = c(obj)
            f = c
        elif hasattr(ma, c) and callable(getattr(ma, c)):
            f = getattr(ma, c)
            v = f(obj)
        else:
            f = None
            try:
                fld = ma.opts.get_field(c)
            except Exception:
                fld = None
            v = getattr(obj, c)
            if callable(v):
                f = v
                v = v()
            if fld is not None and getattr(fld, 'choices', None):
                v = getattr(obj, 'get_%s_display' % c)()
            if fld is not None and type(fld).__name__ == 'BooleanField' or isinstance(v, bool):
                return '<span class="bool-%s">%s</span>' % ('yes' if v else 'no', '✔' if v else '✘')
        if f is not None and getattr(f, 'boolean', False):
            return '<span class="bool-%s">%s</span>' % ('yes' if v else 'no', '✔' if v else '✘')
        if v is None or v == '':
            return escape(ma.empty_value_display)
        from django.utils.formats import localize
        return v if hasattr(v, '__html__') else escape(localize(v))

    def _form_html(self, request, form, ma, obj=None):
        from django.middleware.csrf import get_token
        rows = []
        if form.non_field_errors():
            rows.append(str(form.non_field_errors()))
        for bf in form:
            help_ = '<div class="help">%s</div>' % escape(bf.help_text) if bf.help_text else ''
            rows.append('<div class="form-row field-%s">%s<div>%s %s</div>%s</div>' % (bf.name, str(bf.errors), bf.label_tag(), bf, help_))
        for name in ma.get_readonly_fields(request, obj):
            v = self._value(ma, obj, name) if obj is not None else '-'
            rows.append('<div class="form-row field-%s"><div><label>%s:</label> <div class="readonly">%s</div></div></div>' % (name, escape(self._label(ma, name)), v))
        err = '<p class="errornote">Please correct the error%s below.</p>' % ('s' if len(form.errors) > 1 else '') if form.errors else ''
        dl = ''
        if obj is not None and ma.has_delete_permission(request, obj):
            dl = '<a href="/admin/%s/%s/%s/delete/" class="deletelink">Delete</a>' % (ma.opts.app_label, ma.opts.model_name, obj.pk)
        enc = ' enctype="multipart/form-data"' if form.is_multipart() else ''
        return ('<form method="post"%s id="%s_form" novalidate><input type="hidden" name="csrfmiddlewaretoken" value="%s">%s<fieldset class="module aligned">%s</fieldset>'
                '<div class="submit-row"><input type="submit" value="Save" class="default" name="_save"><input type="submit" value="Save and add another" name="_addanother">'
                '<input type="submit" value="Save and continue editing" name="_continue">%s</div></form>') % (enc, ma.opts.model_name, get_token(request), err, ''.join(rows), dl)

    def _after_save(self, request, ma, obj, verb):
        from django.contrib import messages
        from django.http import HttpResponseRedirect
        o = ma.opts
        link = '/admin/%s/%s/%s/change/' % (o.app_label, o.model_name, obj.pk)
        if '_continue' in request.POST:
            messages.success(request, mark_safe('The %s “<a href="%s">%s</a>” was %s successfully. You may edit it again below.' % (escape(o.verbose_name), link, escape(obj), verb)))
            return HttpResponseRedirect(link)
        if '_addanother' in request.POST:
            messages.success(request, mark_safe('The %s “<a href="%s">%s</a>” was %s successfully. You may add another %s below.' % (escape(o.verbose_name), link, escape(obj), verb, escape(o.verbose_name))))
            return HttpResponseRedirect('/admin/%s/%s/add/' % (o.app_label, o.model_name))
        messages.success(request, mark_safe('The %s “<a href="%s">%s</a>” was %s successfully.' % (escape(o.verbose_name), link, escape(obj), verb)))
        return HttpResponseRedirect('/admin/%s/%s/' % (o.app_label, o.model_name))

    def add_view(self, request, ma):
        from django.core.exceptions import PermissionDenied
        if not ma.has_add_permission(request):
            raise PermissionDenied
        F = ma.get_form(request)
        if request.method == 'POST':
            form = F(request.POST, request.FILES)
            if form.is_valid():
                obj = form.save(commit=False)
                ma.save_model(request, obj, form, False)
                form.save_m2m()
                self._log(request, obj, 1, '[{"added": {}}]')
                return self._after_save(request, ma, obj, 'added')
        else:
            form = F()
        vn = str(ma.opts.verbose_name)
        body = '<h1 class="t">Add %s</h1>%s' % (escape(vn), self._form_html(request, form, ma))
        return self.page(request, 'Add %s' % vn, body, self._crumbs(ma, 'Add %s' % vn))

    def _get(self, ma, object_id):
        from django.http import Http404
        try:
            return ma.get_queryset(None).get(pk=object_id) if False else ma.model._default_manager.get(pk=object_id)
        except (ma.model.DoesNotExist, ValueError, TypeError):
            return None

    def change_view(self, request, ma, object_id):
        from django.core.exceptions import PermissionDenied
        from django.http import HttpResponseRedirect
        from django.contrib import messages
        obj = self._get(ma, object_id)
        if obj is None:
            messages.warning(request, '%s with ID “%s” doesn’t exist. Perhaps it was deleted?' % (str(ma.opts.verbose_name).capitalize(), object_id))
            return HttpResponseRedirect('/admin/')
        if not ma.has_view_permission(request, obj):
            raise PermissionDenied
        F = ma.get_form(request, obj)
        if request.method == 'POST':
            if not ma.has_change_permission(request, obj):
                raise PermissionDenied
            form = F(request.POST, request.FILES, instance=obj)
            if form.is_valid():
                obj = form.save(commit=False)
                ma.save_model(request, obj, form, True)
                form.save_m2m()
                self._log(request, obj, 2, '[{"changed": {"fields": %s}}]' % str(form.changed_data).replace("'", '"'))
                return self._after_save(request, ma, obj, 'changed')
        else:
            form = F(instance=obj)
        vn = str(ma.opts.verbose_name)
        body = '<h1 class="t">Change %s</h1><h2 style="font-size:16px;font-weight:400">%s</h2>%s' % (escape(vn), escape(obj), self._form_html(request, form, ma, obj))
        return self.page(request, 'Change %s' % vn, body, self._crumbs(ma, str(obj)))

    def delete_view(self, request, ma, object_id):
        from django.core.exceptions import PermissionDenied
        from django.http import HttpResponseRedirect
        from django.contrib import messages
        from django.middleware.csrf import get_token
        obj = self._get(ma, object_id)
        if obj is None:
            messages.warning(request, '%s with ID “%s” doesn’t exist. Perhaps it was deleted?' % (str(ma.opts.verbose_name).capitalize(), object_id))
            return HttpResponseRedirect('/admin/')
        if not ma.has_delete_permission(request, obj):
            raise PermissionDenied
        o = ma.opts
        if request.method == 'POST':
            name = str(obj)
            self._log(request, obj, 3)
            ma.delete_model(request, obj)
            messages.success(request, 'The %s “%s” was deleted successfully.' % (o.verbose_name, name))
            return HttpResponseRedirect('/admin/%s/%s/' % (o.app_label, o.model_name))
        from django.db.models.deletion import Collector
        c = Collector()
        try:
            c.collect([obj])
            rel = [(m, objs) for m, objs in c.data.items()]
        except Exception as e:
            rel = []
        items = ''.join('<li>%s: <a href="/admin/%s/%s/%s/change/">%s</a></li>' % (escape(str(m._meta.verbose_name).capitalize()), m._meta.app_label, m._meta.model_name, x.pk, escape(x)) for m, objs in rel for x in objs)
        body = ('<h1 class="t">Are you sure?</h1><p>Are you sure you want to delete the %s “%s”? All of the following related items will be deleted:</p><ul>%s</ul>'
                '<form method="post"><input type="hidden" name="csrfmiddlewaretoken" value="%s"><input type="hidden" name="post" value="yes"><input type="submit" value="Yes, I’m sure"> '
                '<a href="/admin/%s/%s/%s/change/" class="button cancel-link" style="background:#ddd;color:#333">No, take me back</a></form>') % (
            escape(o.verbose_name), escape(obj), items, get_token(request), o.app_label, o.model_name, obj.pk)
        return self.page(request, 'Delete', body, self._crumbs(ma, 'Delete'))


site = AdminSite()


def register(*models, site=None):
    from .sites import site as default_site

    def wrapper(admin_class):
        (site or default_site).register(models, admin_class=admin_class)
        return admin_class
    return wrapper
