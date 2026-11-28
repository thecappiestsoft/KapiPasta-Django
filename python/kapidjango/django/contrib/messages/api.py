from . import constants


class MessageFailure(Exception):
    pass


def add_message(request, level, message, extra_tags='', fail_silently=False):
    try:
        messages = request._messages
    except AttributeError:
        if not hasattr(request, 'META'):
            raise TypeError("add_message() argument must be an HttpRequest object, not '%s'." % request.__class__.__name__)
        if not fail_silently:
            raise MessageFailure('You cannot add messages without installing django.contrib.messages.middleware.MessageMiddleware')
    else:
        return messages.add(level, message, extra_tags)


def get_messages(request):
    return getattr(request, '_messages', [])


def get_level(request):
    s = getattr(request, '_messages', None)
    return s.level if s else constants.INFO


def set_level(request, level):
    if not hasattr(request, '_messages'):
        return False
    request._messages.level = level
    return True


def debug(request, message, extra_tags='', fail_silently=False):
    add_message(request, constants.DEBUG, message, extra_tags, fail_silently)


def info(request, message, extra_tags='', fail_silently=False):
    add_message(request, constants.INFO, message, extra_tags, fail_silently)


def success(request, message, extra_tags='', fail_silently=False):
    add_message(request, constants.SUCCESS, message, extra_tags, fail_silently)


def warning(request, message, extra_tags='', fail_silently=False):
    add_message(request, constants.WARNING, message, extra_tags, fail_silently)


def error(request, message, extra_tags='', fail_silently=False):
    add_message(request, constants.ERROR, message, extra_tags, fail_silently)
