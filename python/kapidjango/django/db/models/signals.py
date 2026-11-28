class Signal:
    def __init__(self, *a, **k):
        self.receivers = []

    def connect(self, receiver, sender=None, weak=True, dispatch_uid=None):
        self.receivers.append((receiver, sender))

    def disconnect(self, receiver=None, sender=None, dispatch_uid=None):
        self.receivers = [(r, s) for r, s in self.receivers if r is not receiver]

    def send(self, sender, **named):
        out = []
        for r, s in list(self.receivers):
            if s is None or s is sender:
                out.append((r, r(sender=sender, signal=self, **named)))
        return out

    send_robust = send


pre_save = Signal()
post_save = Signal()
pre_delete = Signal()
post_delete = Signal()
m2m_changed = Signal()
pre_init = Signal()
post_init = Signal()
post_migrate = Signal()
