class cached_property:
    def __init__(self, func):
        self.func = func
        self.name = func.__name__

    def __get__(self, inst, cls=None):
        if inst is None:
            return self
        v = inst.__dict__[self.name] = self.func(inst)
        return v
