from django.db.models.signals import Signal


def receiver(signal, **kwargs):
    def dec(func):
        for s in (signal if isinstance(signal, (list, tuple)) else [signal]):
            s.connect(func, **kwargs)
        return func
    return dec
