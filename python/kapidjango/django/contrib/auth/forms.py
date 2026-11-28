import unicodedata

from django import forms
from django.contrib.auth import authenticate, get_user_model, password_validation
from django.core.exceptions import ValidationError
from django.utils.translation import gettext


class UsernameField(forms.CharField):
    def to_python(self, value):
        value = super().to_python(value)
        return unicodedata.normalize('NFKC', value) if value else value

    def widget_attrs(self, widget):
        a = super().widget_attrs(widget)
        a.update({'autocapitalize': 'none', 'autocomplete': 'username'})
        return a


class AuthenticationForm(forms.Form):
    username = UsernameField(widget=forms.TextInput(attrs={'autofocus': True}))
    password = forms.CharField(label='Password', strip=False, widget=forms.PasswordInput(attrs={'autocomplete': 'current-password'}))
    error_messages = {
        'invalid_login': 'Please enter a correct %(username)s and password. Note that both fields may be case-sensitive.',
        'inactive': 'This account is inactive.',
    }

    def __init__(self, request=None, *args, **kwargs):
        self.request = request
        self.user_cache = None
        super().__init__(*args, **kwargs)
        UserModel = get_user_model()
        self.username_field = UserModel._meta.get_field(UserModel.USERNAME_FIELD)
        self.fields['username'].max_length = self.username_field.max_length or 254
        self.fields['username'].widget.attrs['maxlength'] = str(self.fields['username'].max_length)
        if self.fields['username'].label is None:
            self.fields['username'].label = str(self.username_field.verbose_name).capitalize()

    def clean(self):
        username = self.cleaned_data.get('username')
        password = self.cleaned_data.get('password')
        if username is not None and password:
            self.user_cache = authenticate(self.request, username=username, password=password)
            if self.user_cache is None:
                raise self.get_invalid_login_error()
            self.confirm_login_allowed(self.user_cache)
        return self.cleaned_data

    def confirm_login_allowed(self, user):
        if not user.is_active:
            raise ValidationError(gettext(self.error_messages['inactive']), code='inactive')

    def get_user(self):
        return self.user_cache

    def get_invalid_login_error(self):
        return ValidationError(gettext(self.error_messages['invalid_login']), code='invalid_login',
                               params={'username': gettext(str(self.username_field.verbose_name))})


class BaseUserCreationForm(forms.ModelForm):
    error_messages = {'password_mismatch': 'The two password fields didn’t match.'}
    password1 = forms.CharField(label='Password', strip=False, widget=forms.PasswordInput(attrs={'autocomplete': 'new-password'}),
                                help_text='Your password can’t be too similar to your other personal information.')
    password2 = forms.CharField(label='Password confirmation', widget=forms.PasswordInput(attrs={'autocomplete': 'new-password'}),
                                strip=False, help_text='Enter the same password as before, for verification.')

    class Meta:
        model = None
        fields = ('username',)
        field_classes = {'username': UsernameField}

    def clean_password2(self):
        p1 = self.cleaned_data.get('password1')
        p2 = self.cleaned_data.get('password2')
        if p1 and p2 and p1 != p2:
            raise ValidationError(gettext(self.error_messages['password_mismatch']), code='password_mismatch')
        return p2

    def _post_clean(self):
        super()._post_clean()
        p = self.cleaned_data.get('password2')
        if p:
            try:
                password_validation.validate_password(p, self.instance)
            except ValidationError as e:
                self.add_error('password2', e)

    def save(self, commit=True):
        user = super().save(commit=False)
        user.set_password(self.cleaned_data['password1'])
        if commit:
            user.save()
            if hasattr(self, 'save_m2m'):
                self.save_m2m()
        return user


def _user_creation_form():
    from django.contrib.auth.models import User

    class UserCreationForm(BaseUserCreationForm):
        class Meta:
            model = User
            fields = ('username',)
            field_classes = {'username': UsernameField}

        def clean_username(self):
            username = self.cleaned_data.get('username')
            if username and self._meta.model.objects.filter(username__iexact=username).exists():
                raise ValidationError(gettext('A user with that username already exists.'), code='unique')
            return username
    return UserCreationForm


class PasswordChangeForm(forms.Form):
    error_messages = {'password_incorrect': 'Your old password was entered incorrectly. Please enter it again.',
                      'password_mismatch': 'The two password fields didn’t match.'}
    old_password = forms.CharField(label='Old password', strip=False, widget=forms.PasswordInput)
    new_password1 = forms.CharField(label='New password', strip=False, widget=forms.PasswordInput)
    new_password2 = forms.CharField(label='New password confirmation', strip=False, widget=forms.PasswordInput)

    def __init__(self, user, *a, **k):
        self.user = user
        super().__init__(*a, **k)

    def clean_old_password(self):
        p = self.cleaned_data['old_password']
        if not self.user.check_password(p):
            raise ValidationError(self.error_messages['password_incorrect'], code='password_incorrect')
        return p

    def clean_new_password2(self):
        a, b = self.cleaned_data.get('new_password1'), self.cleaned_data.get('new_password2')
        if a and b and a != b:
            raise ValidationError(gettext(self.error_messages['password_mismatch']), code='password_mismatch')
        password_validation.validate_password(b, self.user)
        return b

    def save(self, commit=True):
        self.user.set_password(self.cleaned_data['new_password1'])
        if commit:
            self.user.save()
        return self.user


SetPasswordForm = PasswordChangeForm


def __getattr__(name):
    if name == 'UserCreationForm':
        return _user_creation_form()
    if name == 'UserChangeForm':
        from django.contrib.auth.models import User

        class UserChangeForm(forms.ModelForm):
            class Meta:
                model = User
                fields = '__all__'
        return UserChangeForm
    raise AttributeError(name)
