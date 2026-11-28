import io
import mimetypes
import os

from . import File


class UploadedFile(File):
    def __init__(self, file=None, name=None, content_type=None, size=None, charset=None, content_type_extra=None):
        super().__init__(file, name)
        self.size = size
        self.content_type = content_type
        self.charset = charset
        self.content_type_extra = content_type_extra

    @property
    def name(self):
        return self._name

    @name.setter
    def name(self, n):
        if n is not None:
            n = os.path.basename(n)
            if len(n) > 255:
                base, ext = os.path.splitext(n)
                n = base[:255 - len(ext)] + ext
        self._name = n

    def __repr__(self):
        return '<%s: %s (%s)>' % (type(self).__name__, self.name, self.content_type)


class InMemoryUploadedFile(UploadedFile):
    def __init__(self, file, field_name, name, content_type, size, charset, content_type_extra=None):
        super().__init__(file, name, content_type, size, charset, content_type_extra)
        self.field_name = field_name

    def open(self, mode=None):
        self.file.seek(0)
        return self

    def chunks(self, chunk_size=None):
        self.file.seek(0)
        yield self.read()

    def multiple_chunks(self, chunk_size=None):
        return False


class SimpleUploadedFile(InMemoryUploadedFile):
    """Plik do testów: SimpleUploadedFile('foto.jpg', b'...', content_type='image/jpeg')."""

    def __init__(self, name, content, content_type='text/plain'):
        content = content or b''
        if isinstance(content, str):
            content = content.encode()
        super().__init__(io.BytesIO(content), None, name, content_type, len(content), None, None)

    @classmethod
    def from_dict(cls, d):
        return cls(d['filename'], d['content'], d.get('content-type', 'text/plain'))
