"""Tworzenie tabel z modeli (używane przez migrate i przez bazę testową)."""


def create_sql(model):
    cols = [f.column_sql() for f in model._meta.concrete_fields]
    cols = [c for c in cols if c]
    out = ['CREATE TABLE "%s" (%s)' % (model._meta.db_table, ', '.join(cols))]
    for group in model._meta.unique_together:
        cs = ', '.join('"%s"' % model._meta.get_field(n).column for n in group)
        out[0] = out[0][:-1] + ', UNIQUE (%s))' % cs
    for c in getattr(model._meta, 'constraints', []):
        if type(c).__name__ == 'UniqueConstraint' and c.fields:
            cs = ', '.join('"%s"' % model._meta.get_field(n).column for n in c.fields)
            out[0] = out[0][:-1] + ', CONSTRAINT "%s" UNIQUE (%s))' % (c.name, cs)
    for f in model._meta.local_many_to_many:
        out.append(f.m2m_sql())
    return out


def create_model(model, cursor=None):
    from django.db import connection
    cur = cursor or connection.cursor()
    for s in create_sql(model):
        cur.execute(s)


def table_exists(name):
    from django.db import connection
    return name in connection.table_names()


def sync_models(models):
    """Tworzy brakujące tabele (kolejność: najpierw modele bez zależności)."""
    from django.db import connection
    existing = set(connection.table_names())
    todo = [m for m in models if m._meta.db_table not in existing and not m._meta.abstract and m._meta.managed]
    for m in todo:
        for s in create_sql(m):
            connection.raw.execute(s)
    return todo
