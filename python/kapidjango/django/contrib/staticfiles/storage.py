from django.core.files.storage import FileSystemStorage


class StaticFilesStorage(FileSystemStorage):
    pass


staticfiles_storage = StaticFilesStorage()
