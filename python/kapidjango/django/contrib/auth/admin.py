from django.contrib import admin
from .models import Group, User


class GroupAdmin(admin.ModelAdmin):
    search_fields = ('name',)
    ordering = ('name',)


class UserAdmin(admin.ModelAdmin):
    list_display = ('username', 'email', 'first_name', 'last_name', 'is_staff')
    list_filter = ('is_staff', 'is_superuser', 'is_active', 'groups')
    search_fields = ('username', 'first_name', 'last_name', 'email')
    ordering = ('username',)
    exclude = ('password',)


admin.site.register(Group, GroupAdmin)
admin.site.register(User, UserAdmin)
