class PermLookupDict:
    def __init__(self, user, app_label):
        self.user, self.app_label = user, app_label

    def __getitem__(self, perm_name):
        return self.user.has_perm('%s.%s' % (self.app_label, perm_name))

    def __bool__(self):
        return self.user.has_module_perms(self.app_label)

    def __iter__(self):
        raise TypeError('PermLookupDict is not iterable.')


class PermWrapper:
    def __init__(self, user):
        self.user = user

    def __getitem__(self, app_label):
        return PermLookupDict(self.user, app_label)

    def __iter__(self):
        raise TypeError('PermWrapper is not iterable.')

    def __contains__(self, perm_name):
        if '.' not in perm_name:
            return bool(self[perm_name])
        app, name = perm_name.split('.', 1)
        return self[app][name]


def auth(request):
    if hasattr(request, 'user'):
        user = request.user
    else:
        from .models import AnonymousUser
        user = AnonymousUser()
    return {'user': user, 'perms': PermWrapper(user)}
