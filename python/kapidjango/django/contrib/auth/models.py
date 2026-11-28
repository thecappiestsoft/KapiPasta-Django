from django.db import models
from django.utils import timezone
from django.core import validators
from django.contrib.contenttypes.models import ContentType
from .base_user import AbstractBaseUser, BaseUserManager


class PermissionManager(models.Manager):
    def get_by_natural_key(self, codename, app_label, model):
        return self.get(codename=codename, content_type__app_label=app_label, content_type__model=model)


class Permission(models.Model):
    name = models.CharField('name', max_length=255)
    content_type = models.ForeignKey(ContentType, models.CASCADE, verbose_name='content type')
    codename = models.CharField('codename', max_length=100)
    objects = PermissionManager()

    class Meta:
        app_label = 'auth'
        verbose_name = 'permission'
        verbose_name_plural = 'permissions'
        unique_together = [('content_type', 'codename')]
        ordering = ['content_type__app_label', 'content_type__model', 'codename']

    def __str__(self):
        return '%s | %s' % (self.content_type, self.name)


class GroupManager(models.Manager):
    def get_by_natural_key(self, name):
        return self.get(name=name)


class Group(models.Model):
    name = models.CharField('name', max_length=150, unique=True)
    permissions = models.ManyToManyField(Permission, verbose_name='permissions', blank=True)
    objects = GroupManager()

    class Meta:
        app_label = 'auth'
        verbose_name = 'group'
        verbose_name_plural = 'groups'

    def __str__(self):
        return self.name


class UserManager(BaseUserManager):
    use_in_migrations = True

    def _create_user(self, username, email, password, **extra):
        if not username:
            raise ValueError('The given username must be set')
        email = self.normalize_email(email)
        username = self.model.normalize_username(username)
        user = self.model(username=username, email=email, **extra)
        user.set_password(password)
        user.save()
        return user

    def create_user(self, username, email=None, password=None, **extra):
        extra.setdefault('is_staff', False)
        extra.setdefault('is_superuser', False)
        return self._create_user(username, email, password, **extra)

    def create_superuser(self, username, email=None, password=None, **extra):
        extra.setdefault('is_staff', True)
        extra.setdefault('is_superuser', True)
        if extra.get('is_staff') is not True:
            raise ValueError('Superuser must have is_staff=True.')
        if extra.get('is_superuser') is not True:
            raise ValueError('Superuser must have is_superuser=True.')
        return self._create_user(username, email, password, **extra)

    def with_perm(self, perm, is_active=True, include_superusers=True, backend=None, obj=None):
        app, code = perm.split('.')
        q = models.Q(user_permissions__codename=code, user_permissions__content_type__app_label=app) | models.Q(groups__permissions__codename=code, groups__permissions__content_type__app_label=app)
        if include_superusers:
            q |= models.Q(is_superuser=True)
        return self.filter(q, is_active=is_active).distinct()


def _perm_key(p):
    return '%s.%s' % (p.content_type.app_label, p.codename)


class PermissionsMixin(models.Model):
    is_superuser = models.BooleanField('superuser status', default=False,
                                       help_text='Designates that this user has all permissions without explicitly assigning them.')
    groups = models.ManyToManyField(Group, verbose_name='groups', blank=True, related_name='user_set', related_query_name='user',
                                    help_text='The groups this user belongs to. A user will get all permissions granted to each of their groups.')
    user_permissions = models.ManyToManyField(Permission, verbose_name='user permissions', blank=True, related_name='user_set',
                                              related_query_name='user', help_text='Specific permissions for this user.')

    class Meta:
        abstract = True

    def get_user_permissions(self, obj=None):
        if not self.is_active or obj is not None:
            return set()
        return {_perm_key(p) for p in self.user_permissions.all()}

    def get_group_permissions(self, obj=None):
        if not self.is_active or obj is not None:
            return set()
        return {_perm_key(p) for p in Permission.objects.filter(group__user=self)}

    def get_all_permissions(self, obj=None):
        from . import _backends
        out = set()
        for b in _backends():
            if hasattr(b, 'get_all_permissions'):
                out |= b.get_all_permissions(self, obj)
        return out

    def has_perm(self, perm, obj=None):
        if self.is_active and self.is_superuser:
            return True
        from . import _backends
        for b in _backends():
            if hasattr(b, 'has_perm') and b.has_perm(self, perm, obj):
                return True
        return False

    def has_perms(self, perm_list, obj=None):
        if isinstance(perm_list, str) or not hasattr(perm_list, '__iter__'):
            raise ValueError('perm_list must be an iterable of permissions.')
        return all(self.has_perm(p, obj) for p in perm_list)

    def has_module_perms(self, app_label):
        if self.is_active and self.is_superuser:
            return True
        return any(p.startswith(app_label + '.') for p in self.get_all_permissions())


class AbstractUser(AbstractBaseUser, PermissionsMixin):
    username = models.CharField('username', max_length=150, unique=True,
                                help_text='Required. 150 characters or fewer. Letters, digits and @/./+/-/_ only.',
                                validators=[validators.RegexValidator(r'^[\w.@+-]+\Z', 'Enter a valid username. This value may contain only letters, numbers, and @/./+/-/_ characters.')],
                                error_messages={'unique': 'A user with that username already exists.'})
    first_name = models.CharField('first name', max_length=150, blank=True)
    last_name = models.CharField('last name', max_length=150, blank=True)
    email = models.EmailField('email address', blank=True)
    is_staff = models.BooleanField('staff status', default=False, help_text='Designates whether the user can log into this admin site.')
    is_active = models.BooleanField('active', default=True,
                                    help_text='Designates whether this user should be treated as active. Unselect this instead of deleting accounts.')
    date_joined = models.DateTimeField('date joined', default=timezone.now)
    objects = UserManager()
    EMAIL_FIELD = 'email'
    USERNAME_FIELD = 'username'
    REQUIRED_FIELDS = ['email']

    class Meta:
        abstract = True
        verbose_name = 'user'
        verbose_name_plural = 'users'

    def clean(self):
        super().clean()
        self.email = type(self).objects.normalize_email(self.email)

    def get_full_name(self):
        return ('%s %s' % (self.first_name, self.last_name)).strip()

    def get_short_name(self):
        return self.first_name

    def email_user(self, subject, message, from_email=None, **kw):
        from django.core.mail import send_mail
        send_mail(subject, message, from_email, [self.email], **kw)


class User(AbstractUser):
    class Meta(AbstractUser.Meta):
        app_label = 'auth'
        swappable = 'AUTH_USER_MODEL'


class AnonymousUser:
    id = None
    pk = None
    username = ''
    is_staff = False
    is_active = False
    is_superuser = False

    def __str__(self):
        return 'AnonymousUser'

    def __repr__(self):
        return '<AnonymousUser>'

    def __eq__(self, o):
        return isinstance(o, self.__class__)

    def __hash__(self):
        return 1

    def __bool__(self):
        return True

    def save(self):
        raise NotImplementedError("Django doesn't provide a DB representation for AnonymousUser.")

    def delete(self):
        raise NotImplementedError("Django doesn't provide a DB representation for AnonymousUser.")

    def set_password(self, raw):
        raise NotImplementedError("Django doesn't provide a DB representation for AnonymousUser.")

    def check_password(self, raw):
        raise NotImplementedError("Django doesn't provide a DB representation for AnonymousUser.")

    @property
    def groups(self):
        return Group.objects.none()

    @property
    def user_permissions(self):
        return Permission.objects.none()

    def get_user_permissions(self, obj=None):
        return set()

    def get_group_permissions(self, obj=None):
        return set()

    def get_all_permissions(self, obj=None):
        return set()

    def has_perm(self, perm, obj=None):
        return False

    def has_perms(self, perm_list, obj=None):
        return all(self.has_perm(p, obj) for p in perm_list)

    def has_module_perms(self, module):
        return False

    @property
    def is_anonymous(self):
        return True

    @property
    def is_authenticated(self):
        return False

    def get_username(self):
        return self.username
