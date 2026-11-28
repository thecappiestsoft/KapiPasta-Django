import json
import os

from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = 'Installs the named fixture(s) in the database.'

    def add_arguments(self, parser):
        parser.add_argument('args', metavar='fixture', nargs='+')

    def handle(self, *labels, **o):
        from django.apps import apps
        n = 0
        files = 0
        for l in labels:
            path = l if os.path.exists(l) else None
            if path is None:
                for c in apps.get_app_configs():
                    for cand in (os.path.join(c.path, 'fixtures', l), os.path.join(c.path, 'fixtures', l + '.json')):
                        if os.path.exists(cand):
                            path = cand
            if path is None:
                raise CommandError("No fixture named '%s' found." % os.path.splitext(l)[0])
            files += 1
            for item in json.load(open(path, encoding='utf-8')):
                m = apps.get_model(item['model'])
                kw = {}
                m2m = {}
                for k, v in item['fields'].items():
                    f = m._meta.get_field(k)
                    if f.many_to_many:
                        m2m[k] = v
                    elif f.is_relation:
                        kw[f.attname] = v
                    else:
                        kw[k] = v
                obj = m(pk=item.get('pk'), **kw)
                obj.save()
                for k, v in m2m.items():
                    getattr(obj, k).set(v)
                n += 1
        self.stdout.write('Installed %d object(s) from %d fixture(s)' % (n, files))
