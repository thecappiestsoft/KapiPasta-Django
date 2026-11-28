from django.contrib.messages import constants


class Message:
    def __init__(self, level, message, extra_tags=None):
        self.level, self.message, self.extra_tags = int(level), message, extra_tags

    def __eq__(self, o):
        if not isinstance(o, Message):
            return NotImplemented
        return self.level == o.level and self.message == o.message

    def __str__(self):
        return str(self.message)

    def __repr__(self):
        e = '' if not self.extra_tags else ', extra_tags=%r' % self.extra_tags
        return 'Message(level=%s, message=%r%s)' % (self.level, self.message, e)

    @property
    def tags(self):
        return ' '.join(t for t in [self.extra_tags, self.level_tag] if t)

    @property
    def level_tag(self):
        from django.conf import settings
        tags = dict(constants.DEFAULT_TAGS)
        tags.update(getattr(settings, 'MESSAGE_TAGS', {}) or {})
        return tags.get(self.level, '')


class BaseStorage:
    def __init__(self, request):
        self.request = request
        self._queued = []
        self.used = False
        self.added_new = False
        self._loaded = None
        self._level = None

    @property
    def _loaded_messages(self):
        if self._loaded is None:
            self._loaded = self._get()
        return self._loaded

    def __len__(self):
        return len(self._loaded_messages) + len(self._queued)

    def __iter__(self):
        self.used = True
        if self._queued:
            self._loaded_messages.extend(self._queued)
            self._queued = []
        return iter(self._loaded_messages)

    def __contains__(self, item):
        return item in self._loaded_messages or item in self._queued

    def __repr__(self):
        return '<%s: request=%r>' % (type(self).__name__, self.request)

    def add(self, level, message, extra_tags=''):
        if not message:
            return
        if int(level) < self.level:
            return
        self.added_new = True
        self._queued.append(Message(level, message, extra_tags=extra_tags))

    def _get_level(self):
        if self._level is None:
            from django.conf import settings
            self._level = getattr(settings, 'MESSAGE_LEVEL', constants.INFO)
        return self._level

    def _set_level(self, v):
        self._level = int(v) if v is not None else None

    level = property(_get_level, _set_level)

    def update(self, response):
        if self.used:
            self._store(self._queued)
        elif self.added_new:
            self._store(self._loaded_messages + self._queued)


class SessionStorage(BaseStorage):
    key = '_messages'

    def _get(self):
        data = self.request.session.get(self.key) or []
        return [Message(l, m, e) for l, m, e in data]

    def _store(self, msgs):
        if msgs:
            self.request.session[self.key] = [[m.level, str(m.message), m.extra_tags or ''] for m in msgs]
        else:
            self.request.session.pop(self.key, None)


CookieStorage = FallbackStorage = SessionStorage
