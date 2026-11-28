class BaseBackend:
    def authenticate(self, request, **kw):
        return None

    def get_user(self, user_id):
        return None

    def get_user_permissions(self, user_obj, obj=None):
        return set()

    def get_group_permissions(self, user_obj, obj=None):
        return set()

    def get_all_permissions(self, user_obj, obj=None):
        return {*self.get_user_permissions(user_obj, obj), *self.get_group_permissions(user_obj, obj)}

    def has_perm(self, user_obj, perm, obj=None):
        return perm in self.get_all_permissions(user_obj, obj)


class ModelBackend(BaseBackend):
    def authenticate(self, request, username=None, password=None, **kwargs):
        from django.contrib.auth import get_user_model
        UserModel = get_user_model()
        if username is None:
            username = kwargs.get(UserModel.USERNAME_FIELD)
        if username is None or password is None:
            return
        try:
            user = UserModel._default_manager.get_by_natural_key(username)
        except UserModel.DoesNotExist:
            UserModel().set_password(password)
        else:
            if user.check_password(password) and self.user_can_authenticate(user):
                return user

    def user_can_authenticate(self, user):
        return getattr(user, 'is_active', True)

    def _perms(self, user_obj, obj, kind):
        if not user_obj.is_active or user_obj.is_anonymous or obj is not None:
            return set()
        from .models import Permission
        if user_obj.is_superuser:
            qs = Permission.objects.all()
        elif kind == 'user':
            qs = user_obj.user_permissions.all()
        else:
            qs = Permission.objects.filter(group__user=user_obj)
        return {'%s.%s' % (ct, name) for ct, name in qs.values_list('content_type__app_label', 'codename')}

    def get_user_permissions(self, user_obj, obj=None):
        return self._perms(user_obj, obj, 'user')

    def get_group_permissions(self, user_obj, obj=None):
        return self._perms(user_obj, obj, 'group')

    def get_all_permissions(self, user_obj, obj=None):
        if not user_obj.is_active or user_obj.is_anonymous or obj is not None:
            return set()
        return {*self.get_user_permissions(user_obj), *self.get_group_permissions(user_obj)}

    def has_perm(self, user_obj, perm, obj=None):
        return user_obj.is_active and super().has_perm(user_obj, perm, obj)

    def has_module_perms(self, user_obj, app_label):
        return user_obj.is_active and any(p[:p.index('.')] == app_label for p in self.get_all_permissions(user_obj))

    def get_user(self, user_id):
        from django.contrib.auth import get_user_model
        UserModel = get_user_model()
        try:
            user = UserModel._default_manager.get(pk=user_id)
        except UserModel.DoesNotExist:
            return None
        return user if self.user_can_authenticate(user) else None


class AllowAllUsersModelBackend(ModelBackend):
    def user_can_authenticate(self, user):
        return True
