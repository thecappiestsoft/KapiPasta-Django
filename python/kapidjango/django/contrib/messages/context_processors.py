from .api import get_messages
from .constants import DEFAULT_LEVELS


def messages(request):
    return {'messages': get_messages(request), 'DEFAULT_MESSAGE_LEVELS': DEFAULT_LEVELS}
