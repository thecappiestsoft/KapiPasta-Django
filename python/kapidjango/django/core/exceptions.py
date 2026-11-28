from django.conf import ImproperlyConfigured  # noqa: F401

NON_FIELD_ERRORS = '__all__'


class ObjectDoesNotExist(Exception):
    silent_variable_failure = True


class MultipleObjectsReturned(Exception):
    pass


class PermissionDenied(Exception):
    pass


class SuspiciousOperation(Exception):
    pass


class DisallowedHost(SuspiciousOperation):
    pass


class FieldError(Exception):
    pass


class FieldDoesNotExist(Exception):
    pass


class AppRegistryNotReady(Exception):
    pass


class BadRequest(Exception):
    pass


class ValidationError(Exception):
    """Błąd walidacji: komunikat, lista komunikatów albo słownik pole -> komunikaty."""

    def __init__(self, message, code=None, params=None):
        super().__init__(message)
        self.code = code
        self.params = params
        if isinstance(message, ValidationError):
            self.__dict__.update(message.__dict__)
            return
        if isinstance(message, dict):
            self.error_dict = {}
            for f, msgs in message.items():
                if not isinstance(msgs, ValidationError):
                    msgs = ValidationError(msgs)
                self.error_dict[f] = msgs.error_list if hasattr(msgs, 'error_list') else [m for l in msgs.error_dict.values() for m in l]
        elif isinstance(message, (list, tuple)):
            self.error_list = []
            for m in message:
                if not isinstance(m, ValidationError):
                    m = ValidationError(m)
                if hasattr(m, 'error_dict'):
                    self.error_list.extend(x for l in m.error_dict.values() for x in l)
                else:
                    self.error_list.extend(m.error_list)
        else:
            self.message = message
            self.error_list = [self]

    @property
    def messages(self):
        if hasattr(self, 'error_dict'):
            return [m for l in self.error_dict.values() for m in ValidationError(l).messages]
        out = []
        for e in self.error_list:
            m = e.message
            if e.params:
                try:
                    m = m % e.params
                except Exception:
                    pass
            out.append(str(m))
        return out

    @property
    def message_dict(self):
        return {f: ValidationError(l).messages for f, l in self.error_dict.items()}

    def __str__(self):
        if hasattr(self, 'error_dict'):
            return repr(self.message_dict)
        return repr(self.messages)

    def __repr__(self):
        return 'ValidationError(%s)' % self

    def __iter__(self):
        if hasattr(self, 'error_dict'):
            for f, l in self.error_dict.items():
                yield f, ValidationError(l).messages
        else:
            yield from self.messages
