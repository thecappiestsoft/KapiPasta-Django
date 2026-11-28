import json
import time

from django.utils.crypto import get_random_string

VALID_KEY_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789'
STORE = {}          # session_key -> (dane, czas wygaśnięcia)


class UpdateError(Exception):
    pass


class SessionBase:
    TEST_COOKIE_NAME = 'testcookie'
    TEST_COOKIE_VALUE = 'worked'
    __not_given = object()

    def __init__(self, session_key=None):
        self._session_key = session_key
        self.accessed = False
        self.modified = False
        self._cache = None

    @property
    def _session(self):
        self.accessed = True
        if self._cache is None:
            self._cache = self.load() if self._session_key else {}
        return self._cache

    def __contains__(self, k):
        return k in self._session

    def __getitem__(self, k):
        return self._session[k]

    def __setitem__(self, k, v):
        _check_json(v)
        self._session[k] = v
        self.modified = True

    def __delitem__(self, k):
        del self._session[k]
        self.modified = True

    def __iter__(self):
        return iter(self._session)

    def __len__(self):
        return len(self._session)

    def __repr__(self):
        return '<SessionStore %r>' % dict(self._session)

    def get(self, k, default=None):
        return self._session.get(k, default)

    def pop(self, k, default=__not_given):
        self.modified = self.modified or k in self._session
        if default is self.__not_given:
            return self._session.pop(k)
        return self._session.pop(k, default)

    def setdefault(self, k, v):
        if k in self._session:
            return self._session[k]
        self[k] = v
        return v

    def update(self, d):
        self._session.update(d)
        self.modified = True

    def keys(self):
        return self._session.keys()

    def values(self):
        return self._session.values()

    def items(self):
        return self._session.items()

    def clear(self):
        self._cache = {}
        self.accessed = True
        self.modified = True

    def is_empty(self):
        try:
            return not self._session_key and not self._cache
        except AttributeError:
            return True

    def set_test_cookie(self):
        self[self.TEST_COOKIE_NAME] = self.TEST_COOKIE_VALUE

    def test_cookie_worked(self):
        return self.get(self.TEST_COOKIE_NAME) == self.TEST_COOKIE_VALUE

    def delete_test_cookie(self):
        del self[self.TEST_COOKIE_NAME]

    @property
    def session_key(self):
        return self._session_key

    def _get_new_session_key(self):
        while True:
            k = get_random_string(32, VALID_KEY_CHARS)
            if k not in STORE:
                return k

    # wygaśnięcie
    def get_expiry_age(self, **kw):
        from django.conf import settings
        e = self.get('_session_expiry')
        if e is None:
            return settings.SESSION_COOKIE_AGE
        if isinstance(e, (int, float)):
            return e
        return settings.SESSION_COOKIE_AGE

    def set_expiry(self, value):
        if value is None:
            try:
                del self['_session_expiry']
            except KeyError:
                pass
            return
        import datetime
        if isinstance(value, datetime.timedelta):
            value = int(value.total_seconds())
        self['_session_expiry'] = value

    def get_expire_at_browser_close(self):
        from django.conf import settings
        e = self.get('_session_expiry')
        if e is None:
            return settings.SESSION_EXPIRE_AT_BROWSER_CLOSE
        return e == 0

    def get_session_cookie_age(self):
        from django.conf import settings
        return settings.SESSION_COOKIE_AGE

    def flush(self):
        self.clear()
        self.delete()
        self._session_key = None

    def cycle_key(self):
        data = dict(self._session)
        key = self._session_key
        self.create()
        self._cache = data
        if key:
            self.delete(key)

    # magazyn
    def exists(self, k):
        return k in STORE

    def create(self):
        self._session_key = self._get_new_session_key()
        self.save(must_create=True)
        self.modified = True

    def save(self, must_create=False):
        if self._session_key is None:
            return self.create()
        STORE[self._session_key] = (json.loads(json.dumps(self._get_session_no_load())), time.time() + self.get_expiry_age())

    def _get_session_no_load(self):
        return self._cache if self._cache is not None else ({} if not self._session_key else self.load())

    def delete(self, session_key=None):
        k = session_key or self._session_key
        if k:
            STORE.pop(k, None)

    def load(self):
        d = STORE.get(self._session_key)
        if d is None or d[1] < time.time():
            self._session_key = None
            return {}
        return json.loads(json.dumps(d[0]))

    @classmethod
    def clear_expired(cls):
        now = time.time()
        for k in [k for k, v in STORE.items() if v[1] < now]:
            del STORE[k]


def _check_json(v):
    try:
        json.dumps(v)
    except TypeError as e:
        raise TypeError('Object of type %s is not JSON serializable' % type(v).__name__) from None


class SessionStore(SessionBase):
    pass
