from django.db import models
from django.conf import settings
from django.utils import timezone

ADDITION, CHANGE, DELETION = 1, 2, 3


class LogEntry(models.Model):
    action_time = models.DateTimeField('action time', default=timezone.now, editable=False)
    user = models.ForeignKey('auth.User', models.CASCADE, verbose_name='user')
    content_type = models.ForeignKey('contenttypes.ContentType', models.SET_NULL, verbose_name='content type', blank=True, null=True)
    object_id = models.TextField('object id', blank=True, null=True)
    object_repr = models.CharField('object repr', max_length=200)
    action_flag = models.PositiveSmallIntegerField('action flag', choices=[(1, 'Addition'), (2, 'Change'), (3, 'Deletion')])
    change_message = models.TextField('change message', blank=True)

    class Meta:
        app_label = 'admin'
        db_table = 'django_admin_log'
        verbose_name = 'log entry'
        verbose_name_plural = 'log entries'
        ordering = ['-action_time']

    def __str__(self):
        return {1: 'Added “%s”.', 2: 'Changed “%s”.', 3: 'Deleted “%s.”'}.get(self.action_flag, 'LogEntry Object') % self.object_repr
