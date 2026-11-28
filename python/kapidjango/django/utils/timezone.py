import datetime as _dt

utc = _dt.timezone.utc
# czas „zamrożony” w kursie, żeby wyniki były powtarzalne (runner może go ustawić)
FIXED = [None]


def now():
    if FIXED[0] is not None:
        return FIXED[0]
    return _dt.datetime.now(tz=utc).replace(microsecond=0)


def localdate():
    return now().date()


def is_aware(v):
    return v.utcoffset() is not None


def make_aware(v, tz=None):
    return v.replace(tzinfo=tz or utc)


timedelta = _dt.timedelta
