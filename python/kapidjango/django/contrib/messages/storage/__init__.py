def default_storage(request):
    from .base import SessionStorage
    return SessionStorage(request)
