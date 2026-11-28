from django.db import models


class ContentTypeManager(models.Manager):
    def get_for_model(self, model, for_concrete_model=True):
        opts = model._meta
        ct, _ = self.get_or_create(app_label=opts.app_label, model=opts.model_name)
        return ct

    def get_by_natural_key(self, app_label, model):
        return self.get(app_label=app_label, model=model)


class ContentType(models.Model):
    app_label = models.CharField(max_length=100)
    model = models.CharField('python model class name', max_length=100)
    objects = ContentTypeManager()

    class Meta:
        app_label = 'contenttypes'
        db_table = 'django_content_type'
        verbose_name = 'content type'
        verbose_name_plural = 'content types'
        unique_together = [('app_label', 'model')]

    def __str__(self):
        return self.app_labeled_name

    @property
    def name(self):
        m = self.model_class()
        return str(m._meta.verbose_name) if m else self.model

    @property
    def app_labeled_name(self):
        m = self.model_class()
        if m is None:
            return self.model
        return '%s | %s' % (m._meta.app_config.verbose_name if m._meta.app_config else m._meta.app_label, m._meta.verbose_name)

    def model_class(self):
        from django.apps import apps
        try:
            return apps.get_model(self.app_label, self.model)
        except LookupError:
            return None
