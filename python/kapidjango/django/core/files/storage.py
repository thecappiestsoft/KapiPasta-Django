import os
from urllib.parse import urljoin, quote

from django.utils.crypto import get_random_string


class Storage:
    def get_available_name(self, name, max_length=None):
        d, f = os.path.split(name)
        root, ext = os.path.splitext(f)
        while self.exists(name):
            name = os.path.join(d, '%s_%s%s' % (root, get_random_string(7), ext))
        return name.replace('\\', '/')

    def generate_filename(self, filename):
        d, f = os.path.split(filename)
        from django.utils.text import slugify
        root, ext = os.path.splitext(f)
        import re
        f = re.sub(r'(?u)[^-\w.]', '', f.strip().replace(' ', '_'))
        return os.path.normpath(os.path.join(d, f)).replace('\\', '/')

    def save(self, name, content, max_length=None):
        if name is None:
            name = content.name
        if not hasattr(content, 'chunks'):
            from . import File
            content = File(content, name)
        name = self.get_available_name(self.generate_filename(name), max_length)
        return self._save(name, content)


class FileSystemStorage(Storage):
    def __init__(self, location=None, base_url=None, file_permissions_mode=None, directory_permissions_mode=None):
        self._location = location
        self._base_url = base_url

    @property
    def location(self):
        from django.conf import settings
        return os.path.abspath(str(self._location if self._location is not None else (settings.MEDIA_ROOT or '')))

    @property
    def base_url(self):
        from django.conf import settings
        u = self._base_url if self._base_url is not None else settings.MEDIA_URL
        if u and not u.endswith('/'):
            u += '/'
        return u

    def path(self, name):
        return os.path.join(self.location, name)

    def exists(self, name):
        return os.path.lexists(self.path(name))

    def _save(self, name, content):
        p = self.path(name)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, 'wb') as f:
            for chunk in content.chunks():
                f.write(chunk if isinstance(chunk, bytes) else chunk.encode())
        return name.replace('\\', '/')

    def open(self, name, mode='rb'):
        from . import File
        return File(open(self.path(name), mode), name)

    def delete(self, name):
        try:
            os.remove(self.path(name))
        except FileNotFoundError:
            pass

    def size(self, name):
        return os.path.getsize(self.path(name))

    def url(self, name):
        u = quote(str(name).replace('\\', '/'), safe='/~!*()\'')
        return urljoin(self.base_url or '/', u.lstrip('/'))

    def listdir(self, path):
        p = self.path(path)
        dirs, files = [], []
        for e in sorted(os.listdir(p)):
            (dirs if os.path.isdir(os.path.join(p, e)) else files).append(e)
        return dirs, files


default_storage = FileSystemStorage()
