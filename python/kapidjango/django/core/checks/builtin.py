from . import Error, Warning, Critical


def builtin_checks(deploy=False):
    from django.conf import settings
    from django.apps import apps
    out = []
    # modele
    for m in apps.get_models():
        for f in m._meta.local_fields + m._meta.local_many_to_many:
            for code, msg in f.check():
                out.append(Error(msg, obj='%s.%s.%s' % (m._meta.app_label, m.__name__, f.name), id=code))
            if f.is_relation:
                try:
                    f.remote_field_model()
                except ValueError:
                    to = f.to if isinstance(f.to, str) else str(f.to)
                    out.append(Error("Field defines a relation with model '%s', which is either not installed, or is abstract." % to,
                                     obj='%s.%s.%s' % (m._meta.app_label, m.__name__, f.name), id='fields.E300'))
        for o in m._meta.ordering or []:
            n = o.lstrip('-?')
            if n and n != 'pk' and '__' not in n and n not in [f.name for f in m._meta.local_fields] and n not in [f.attname for f in m._meta.local_fields]:
                out.append(Error("'ordering' refers to the nonexistent field, related field, or lookup '%s'." % n, obj='%s.%s' % (m._meta.app_label, m.__name__), id='models.E015'))
        names = {}
        for f in m._meta.local_fields:
            if f.name == 'pk':
                out.append(Error("'pk' is a reserved word that cannot be used as a field name.", obj='%s.%s.pk' % (m._meta.app_label, m.__name__), id='fields.E003'))
    # URL-e
    if True:
        if settings.ROOT_URLCONF:
            from django.urls import get_resolver, URLResolver

            def walk(res, prefix=''):
                for p in res.url_patterns:
                    route = getattr(p, 'route', '')
                    if isinstance(route, str) and route.startswith('/') and not getattr(p, 'regex', None) is None and not route.startswith('^'):
                        desc = "'%s'" % route + (" [name='%s']" % p.name if getattr(p, 'name', None) else '')
                        out.append(Warning("Your URL pattern %s has a route beginning with a '/'. Remove this slash as it is unnecessary. If this pattern is targeted in an include(), ensure the include() pattern has a trailing '/'." % desc, id='urls.W002'))
                    if isinstance(p, URLResolver):
                        walk(p, prefix + route)
            walk(get_resolver())
    # admin
    if apps.is_installed('django.contrib.admin'):
        for app in ('django.contrib.contenttypes', 'django.contrib.auth', 'django.contrib.messages'):
            if not apps.is_installed(app):
                out.append(Error("'%s' must be in INSTALLED_APPS in order to use the admin application." % app, id='admin.E40%d' % ({'django.contrib.contenttypes': 1, 'django.contrib.auth': 5, 'django.contrib.messages': 6}[app])))
        mw = list(settings.MIDDLEWARE)
        for m, code, msg in (('django.contrib.auth.middleware.AuthenticationMiddleware', 'admin.E408', "'django.contrib.auth.middleware.AuthenticationMiddleware' must be in MIDDLEWARE in order to use the admin application."),
                             ('django.contrib.messages.middleware.MessageMiddleware', 'admin.E409', "'django.contrib.messages.middleware.MessageMiddleware' must be in MIDDLEWARE in order to use the admin application."),
                             ('django.contrib.sessions.middleware.SessionMiddleware', 'admin.E410', "'django.contrib.sessions.middleware.SessionMiddleware' must be in MIDDLEWARE in order to use the admin application.")):
            if m not in mw:
                out.append(Error(msg, id=code))
        if not settings.TEMPLATES:
            out.append(Error('A \'django.template.backends.django.DjangoTemplates\' instance must be configured in TEMPLATES in order to use the admin application.', id='admin.E403'))
        from django.contrib.admin import site
        for model, ma in site._registry.items():
            for i, fld in enumerate(getattr(ma, 'list_display', ()) or ()):
                if callable(fld) or fld == '__str__':
                    continue
                if hasattr(ma, fld) or hasattr(model, fld):
                    try:
                        f = model._meta.get_field(fld)
                        if f.many_to_many:
                            out.append(Error("The value of 'list_display[%d]' must not be a many-to-many field or a reverse foreign key." % i, obj=type(ma).__module__ + '.' + type(ma).__name__, id='admin.E109'))
                    except Exception:
                        pass
                    continue
                try:
                    model._meta.get_field(fld)
                except Exception:
                    out.append(Error("The value of 'list_display[%d]' refers to '%s', which is not a callable or attribute of '%s', or an attribute, method, or field on '%s'." % (i, fld, type(ma).__name__, model._meta.label),
                                     obj='%s.%s' % (type(ma).__module__, type(ma).__name__), id='admin.E108'))
            for i, fld in enumerate(getattr(ma, 'list_filter', ()) or ()):
                if isinstance(fld, str):
                    try:
                        model._meta.get_field(fld.split('__')[0])
                    except Exception:
                        out.append(Error("The value of 'list_filter[%d]' refers to '%s', which does not refer to a Field." % (i, fld), obj='%s.%s' % (type(ma).__module__, type(ma).__name__), id='admin.E116'))
            for i, fld in enumerate(getattr(ma, 'search_fields', ()) or ()):
                pass
    # szablony
    for i, t in enumerate(settings.TEMPLATES or []):
        if t.get('APP_DIRS') and 'loaders' in t.get('OPTIONS', {}):
            out.append(Error("You have 'APP_DIRS': True in your TEMPLATES but also specify 'loaders' in OPTIONS. Either remove APP_DIRS or remove the 'loaders' option.", id='templates.E001'))
    # bezpieczeństwo (--deploy)
    if deploy:
        mw = list(settings.MIDDLEWARE)
        if 'django.middleware.security.SecurityMiddleware' not in mw:
            out.append(Warning("You do not have 'django.middleware.security.SecurityMiddleware' in your MIDDLEWARE so the SECURE_HSTS_SECONDS, SECURE_CONTENT_TYPE_NOSNIFF, SECURE_REFERRER_POLICY, SECURE_CROSS_ORIGIN_OPENER_POLICY, and SECURE_SSL_REDIRECT settings will have no effect.", id='security.W001'))
        else:
            if not getattr(settings, 'SECURE_HSTS_SECONDS', 0):
                out.append(Warning("You have not set a value for the SECURE_HSTS_SECONDS setting. If your entire site is served only over SSL, you may want to consider setting a value and enabling HTTP Strict Transport Security. Be sure to read the documentation first; enabling HSTS carelessly can cause serious, irreversible problems.", id='security.W004'))
            if not getattr(settings, 'SECURE_SSL_REDIRECT', False):
                out.append(Warning("Your SECURE_SSL_REDIRECT setting is not set to True. Unless your site should be available over both SSL and non-SSL connections, you may want to either set this setting True or configure a load balancer or reverse-proxy server to redirect all connections to HTTPS.", id='security.W008'))
        sk = settings.SECRET_KEY or ''
        if not sk:
            pass
        elif len(sk) < 50 or len(set(sk)) < 5 or sk.startswith('django-insecure-'):
            out.append(Warning("Your SECRET_KEY has less than 50 characters, less than 5 unique characters, or it's prefixed with 'django-insecure-' indicating that it was generated automatically by Django. Please generate a long and random value, otherwise many of Django's security-critical features will be vulnerable to attack.", id='security.W009'))
        if 'django.contrib.sessions' in [c.name for c in apps.get_app_configs()] and not settings.SESSION_COOKIE_SECURE:
            out.append(Warning("You have 'django.contrib.sessions' in your INSTALLED_APPS, but you have not set SESSION_COOKIE_SECURE to True. Using a secure-only session cookie makes it more difficult for network traffic sniffers to hijack user sessions.", id='security.W010'))
        if 'django.middleware.csrf.CsrfViewMiddleware' in mw and not settings.CSRF_COOKIE_SECURE:
            out.append(Warning("You have 'django.middleware.csrf.CsrfViewMiddleware' in your MIDDLEWARE, but you have not set CSRF_COOKIE_SECURE to True. Using a secure-only CSRF cookie makes it more difficult for network traffic sniffers to steal the CSRF token.", id='security.W016'))
        if settings.DEBUG:
            out.append(Warning('You should not have DEBUG set to True in deployment.', id='security.W018'))
        if not settings.ALLOWED_HOSTS:
            out.append(Warning('ALLOWED_HOSTS must not be empty in deployment.', id='security.W020'))
    return out
