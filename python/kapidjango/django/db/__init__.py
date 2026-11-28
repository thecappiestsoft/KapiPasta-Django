import contextlib
import datetime
import decimal
import re
import sqlite3

sqlite3.register_adapter(decimal.Decimal, lambda d: str(d))
sqlite3.register_adapter(datetime.datetime, lambda d: d.replace(tzinfo=None).isoformat(' '))
sqlite3.register_adapter(datetime.date, lambda d: d.isoformat())
sqlite3.register_adapter(datetime.time, lambda d: d.isoformat())
sqlite3.register_adapter(bool, int)


class DatabaseError(Exception):
    pass


class IntegrityError(DatabaseError):
    pass


class OperationalError(DatabaseError):
    pass


class ProgrammingError(DatabaseError):
    pass


class DataError(DatabaseError):
    pass


class NotSupportedError(DatabaseError):
    pass


def _convert(sql):
    # Django używa %s jako znaczników parametrów – sqlite3 używa ?
    out, q = [], None
    i = 0
    while i < len(sql):
        ch = sql[i]
        if q:
            out.append(ch)
            if ch == q:
                q = None
        elif ch in "'\"":
            q = ch
            out.append(ch)
        elif ch == '%' and i + 1 < len(sql) and sql[i + 1] == 's':
            out.append('?')
            i += 1
        elif ch == '%' and i + 1 < len(sql) and sql[i + 1] == '%':
            out.append('%')
            i += 1
        else:
            out.append(ch)
        i += 1
    return ''.join(out)


def _wrap(e):
    if isinstance(e, sqlite3.IntegrityError):
        return IntegrityError(str(e))
    if isinstance(e, sqlite3.OperationalError):
        return OperationalError(str(e))
    return DatabaseError(str(e))


class CursorWrapper:
    def __init__(self, conn):
        self.conn = conn
        self.cur = conn.raw.cursor()

    def execute(self, sql, params=None):
        self.conn.log(sql, params)
        try:
            if params is None:
                return self.cur.execute(sql)
            return self.cur.execute(_convert(sql), list(params))
        except sqlite3.Error as e:
            raise _wrap(e) from None

    def executemany(self, sql, seq):
        try:
            return self.cur.executemany(_convert(sql), seq)
        except sqlite3.Error as e:
            raise _wrap(e) from None

    def fetchone(self):
        return self.cur.fetchone()

    def fetchall(self):
        return self.cur.fetchall()

    def fetchmany(self, n=1):
        return self.cur.fetchmany(n)

    @property
    def description(self):
        return self.cur.description

    @property
    def lastrowid(self):
        return self.cur.lastrowid

    @property
    def rowcount(self):
        return self.cur.rowcount

    def close(self):
        self.cur.close()

    def __iter__(self):
        return iter(self.cur)

    def __enter__(self):
        return self

    def __exit__(self, *a):
        self.close()


class Connection:
    vendor = 'sqlite'
    display_name = 'SQLite'

    def __init__(self):
        self.raw = None
        self.queries_log = []
        self.settings_dict = {'ENGINE': 'django.db.backends.sqlite3', 'NAME': ':memory:'}
        self.connect()

    def connect(self):
        if self.raw is not None:
            try:
                self.raw.close()
            except Exception:
                pass
        self.raw = sqlite3.connect(':memory:', isolation_level=None, check_same_thread=False)
        self.raw.execute('PRAGMA foreign_keys = ON')
        self.raw.create_function('REGEXP', 2, lambda p, s: 1 if s is not None and re.search(p, str(s)) else 0)
        self.raw.create_function('django_date_extract', 2, _extract)
        self.raw.create_function('django_datetime_extract', 2, _extract)
        self.raw.create_function('django_datetime_cast_date', 1, lambda v: None if v is None else str(v)[:10])
        self.raw.create_function('django_datetime_cast_time', 1, lambda v: None if v is None else str(v)[11:19])
        self.queries_log = []

    def log(self, sql, params):
        if len(self.queries_log) < 9000:
            self.queries_log.append({'sql': _inline(sql, params), 'time': '0.000'})

    @property
    def queries(self):
        return list(self.queries_log)

    def cursor(self):
        from django.conf import settings
        db = (settings.DATABASES or {}).get('default') if settings.configured else None
        if settings.configured and settings.DATABASES is not None and not db:
            from django.core.exceptions import ImproperlyConfigured
            raise ImproperlyConfigured('settings.DATABASES is improperly configured. Please supply the ENGINE value. Check settings documentation for more details.')
        return CursorWrapper(self)

    def table_names(self):
        c = self.raw.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
        return [r[0] for r in c.fetchall()]

    def close(self):
        pass

    def ensure_connection(self):
        pass


def _extract(kind, v):
    if v is None:
        return None
    d = datetime.datetime.fromisoformat(str(v)) if len(str(v)) > 10 else datetime.datetime.fromisoformat(str(v) + ' 00:00:00')
    if kind == 'year':
        return d.year
    if kind == 'month':
        return d.month
    if kind == 'day':
        return d.day
    if kind == 'week_day':
        return (d.isoweekday() % 7) + 1
    if kind == 'iso_week_day':
        return d.isoweekday()
    if kind == 'quarter':
        return (d.month - 1) // 3 + 1
    if kind == 'week':
        return d.isocalendar()[1]
    if kind == 'iso_year':
        return d.isocalendar()[0]
    if kind == 'hour':
        return d.hour
    if kind == 'minute':
        return d.minute
    if kind == 'second':
        return d.second
    return None


def _inline(sql, params):
    if not params:
        return sql
    parts = sql.split('%s')
    out = [parts[0]]
    for i, p in enumerate(parts[1:]):
        v = params[i] if i < len(params) else '?'
        if isinstance(v, str):
            v = "'%s'" % v.replace("'", "''")
        elif v is None:
            v = 'NULL'
        elif isinstance(v, bool):
            v = str(int(v))
        elif isinstance(v, (datetime.date, datetime.datetime)):
            v = "'%s'" % v
        out.append(str(v))
        out.append(p)
    return ''.join(out)


connection = Connection()


class _Conns(dict):
    def __getitem__(self, k):
        return connection

    def all(self):
        return [connection]


connections = _Conns()
DEFAULT_DB_ALIAS = 'default'


def reset_queries():
    connection.queries_log = []


from . import transaction  # noqa: E402,F401
