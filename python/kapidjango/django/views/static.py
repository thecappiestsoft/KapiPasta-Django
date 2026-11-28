import mimetypes
import os
import posixpath

from django.http import FileResponse, Http404


def serve(request, path, document_root=None, show_indexes=False):
    path = posixpath.normpath(path).lstrip('/')
    full = os.path.join(str(document_root), path)
    if os.path.isdir(full):
        raise Http404('Directory indexes are not allowed here.')
    if not os.path.exists(full):
        raise Http404('“%s” does not exist' % full)
    ct, enc = mimetypes.guess_type(str(full))
    r = FileResponse(open(full, 'rb'), content_type=ct or 'application/octet-stream')
    return r
