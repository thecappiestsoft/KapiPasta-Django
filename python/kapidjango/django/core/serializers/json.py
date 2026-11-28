import datetime
import decimal
import json
import uuid


class DjangoJSONEncoder(json.JSONEncoder):
    def default(self, o):
        if isinstance(o, datetime.datetime):
            r = o.isoformat()
            if o.microsecond:
                r = r[:23] + r[26:]
            if r.endswith('+00:00'):
                r = r[:-6] + 'Z'
            return r
        if isinstance(o, datetime.date):
            return o.isoformat()
        if isinstance(o, datetime.time):
            return o.isoformat()
        if isinstance(o, datetime.timedelta):
            return str(o)
        if isinstance(o, (decimal.Decimal, uuid.UUID)):
            return str(o)
        if hasattr(o, '__iter__') and not isinstance(o, (str, bytes, dict)):
            return list(o)
        return super().default(o)
