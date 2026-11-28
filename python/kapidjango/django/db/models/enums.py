import enum


class ChoicesMeta(enum.EnumMeta):
    def __new__(mcs, classname, bases, classdict, **kwds):
        labels = []
        for key in classdict._member_names:
            value = classdict[key]
            if isinstance(value, (list, tuple)) and len(value) > 1 and isinstance(value[-1], str):
                *value, label = value
                value = tuple(value)
            else:
                label = key.replace('_', ' ').title()
            labels.append(label)
            dict.__setitem__(classdict, key, value[0] if isinstance(value, tuple) and len(value) == 1 else value)
        cls = super().__new__(mcs, classname, bases, classdict, **kwds)
        for member, label in zip(cls.__members__.values(), labels):
            member._label_ = label
        return enum.unique(cls)

    @property
    def names(cls):
        return [m.name for m in cls]

    @property
    def choices(cls):
        return [(m.value, m.label) for m in cls]

    @property
    def labels(cls):
        return [m.label for m in cls]

    @property
    def values(cls):
        return [m.value for m in cls]

    def __contains__(cls, member):
        if not isinstance(member, enum.Enum):
            return any(x.value == member for x in cls)
        return super().__contains__(member)


class Choices(enum.Enum, metaclass=ChoicesMeta):
    @property
    def label(self):
        return self._label_

    def __str__(self):
        return str(self.value)

    def __repr__(self):
        return '%s.%s' % (self.__class__.__qualname__, self._name_)


class IntegerChoices(int, Choices):
    pass


class TextChoices(str, Choices):
    @staticmethod
    def _generate_next_value_(name, start, count, last_values):
        return name
