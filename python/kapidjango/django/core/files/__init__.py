import io
import os


class File:
    DEFAULT_CHUNK_SIZE = 64 * 2 ** 10

    def __init__(self, file, name=None):
        self.file = file
        if name is None:
            name = getattr(file, 'name', None)
        self.name = name
        self.mode = getattr(file, 'mode', 'rb')

    def __str__(self):
        return self.name or ''

    def __repr__(self):
        return '<%s: %s>' % (type(self).__name__, self or 'None')

    def __bool__(self):
        return bool(self.name)

    def __len__(self):
        return self.size

    @property
    def size(self):
        if hasattr(self, '_size'):
            return self._size
        if hasattr(self.file, 'size'):
            return self.file.size
        try:
            pos = self.file.tell()
            self.file.seek(0, os.SEEK_END)
            s = self.file.tell()
            self.file.seek(pos)
            return s
        except Exception:
            return 0

    @size.setter
    def size(self, v):
        self._size = v

    def read(self, *a):
        return self.file.read(*a)

    def seek(self, *a):
        return self.file.seek(*a)

    def tell(self):
        return self.file.tell()

    def chunks(self, chunk_size=None):
        try:
            self.seek(0)
        except Exception:
            pass
        while True:
            d = self.read(chunk_size or self.DEFAULT_CHUNK_SIZE)
            if not d:
                break
            yield d

    def multiple_chunks(self, chunk_size=None):
        return self.size > (chunk_size or self.DEFAULT_CHUNK_SIZE)

    def __iter__(self):
        for line in self.file:
            yield line

    def open(self, mode=None):
        self.seek(0)
        return self

    def close(self):
        try:
            self.file.close()
        except Exception:
            pass

    @property
    def closed(self):
        return not self.file or getattr(self.file, 'closed', False)

    def __enter__(self):
        return self

    def __exit__(self, *a):
        self.close()


class ContentFile(File):
    def __init__(self, content, name=None):
        stream = io.BytesIO(content if isinstance(content, bytes) else content.encode()) if not isinstance(content, str) or True else None
        if isinstance(content, str):
            stream = io.StringIO(content)
        super().__init__(stream, name)
        self.size = len(content)

    def __bool__(self):
        return True

    def open(self, mode=None):
        self.seek(0)
        return self

    def close(self):
        pass
