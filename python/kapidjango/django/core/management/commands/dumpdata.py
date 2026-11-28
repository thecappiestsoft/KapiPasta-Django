import json

from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = 'Output the contents of the database as a fixture of the given format.'

    def add_arguments(self, parser):
        parser.add_argument('args', metavar='app_label[.ModelName]', nargs='*')
        parser.add_argument('--format', default='json')
        parser.add_argument('--indent', type=int)
        parser.add_argument('-o', '--output')
        parser.add_argument('-e', '--exclude', action='append', default=[])

    def handle(self, *labels, **o):
        from django.apps import apps
        from django.core.serializers.json import DjangoJSONEncoder
        models = []
        if not labels:
            models = [m for m in apps.get_models() if m._meta.app_label not in ('contenttypes', 'sessions')]
        for l in labels:
            if '.' in l:
                models.append(apps.get_model(l))
            else:
                models += apps.get_app_config(l).get_models()
        out = []
        for m in models:
            for obj in m._default_manager.order_by('pk'):
                f = {}
                for fld in m._meta.concrete_fields:
                    if fld.primary_key:
                        continue
                    f[fld.name] = fld.value_to_json(obj)
                for fld in m._meta.many_to_many:
                    f[fld.name] = [x.pk for x in getattr(obj, fld.name).all()]
                out.append({'model': m._meta.label_lower, 'pk': obj.pk, 'fields': f})
        text = json.dumps(out, indent=o['indent'], cls=DjangoJSONEncoder, ensure_ascii=False)
        if o['output']:
            with open(o['output'], 'w', encoding='utf-8') as fh:
                fh.write(text)
            return
        self.stdout.write(text)
