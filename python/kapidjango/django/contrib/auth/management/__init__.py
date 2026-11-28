def create_permissions(models):
    """Tworzy domyślne uprawnienia add/change/delete/view (jak po migrate)."""
    from django.contrib.auth.models import Permission
    from django.contrib.contenttypes.models import ContentType
    for m in models:
        opts = m._meta
        ct, _ = ContentType.objects.get_or_create(app_label=opts.app_label, model=opts.model_name)
        perms = [('%s_%s' % (a, opts.model_name), 'Can %s %s' % (a, opts.verbose_name)) for a in opts.default_permissions]
        perms += list(opts.permissions)
        for code, name in perms:
            Permission.objects.get_or_create(content_type=ct, codename=code, defaults={'name': name})
