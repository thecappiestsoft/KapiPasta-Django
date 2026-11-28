import json


def serialize(fmt, queryset, fields=None):
    out = []
    for o in queryset:
        d = {}
        for f in o._meta.concrete_fields:
            if f.primary_key or (fields and f.name not in fields):
                continue
            d[f.name] = f.value_to_json(o)
        out.append({'model': o._meta.label_lower, 'pk': o.pk, 'fields': d})
    from .json import DjangoJSONEncoder
    return json.dumps(out, cls=DjangoJSONEncoder)
