__unittest = True
import json
import re
import unittest
from html.parser import HTMLParser
from urllib.parse import urlsplit

from .client import Client


def _normhtml(s):
    class P(HTMLParser):
        def __init__(self):
            super().__init__(convert_charrefs=True)
            self.out = []

        def handle_starttag(self, tag, attrs):
            self.out.append(('<', tag, tuple(sorted((k, v if v is not None else k) for k, v in attrs))))

        def handle_startendtag(self, tag, attrs):
            self.handle_starttag(tag, attrs)

        def handle_endtag(self, tag):
            self.out.append(('>', tag))

        def handle_data(self, d):
            d = ' '.join(d.split())
            if d:
                self.out.append(('t', d))
    p = P()
    p.feed(str(s))
    return p.out


class SimpleTestCase(unittest.TestCase):
    client_class = Client
    databases = set()
    _overridden_settings = None

    def __call__(self, result=None):
        self._pre_setup()
        try:
            super().__call__(result)
        finally:
            self._post_teardown()

    def _pre_setup(self):
        from django.core import mail
        self.client = self.client_class()
        mail.outbox.clear()

    def _post_teardown(self):
        pass

    def settings(self, **kw):
        from .utils import override_settings
        return override_settings(**kw)

    # --- asercje odpowiedzi ---
    def _text(self, response):
        return response.content.decode(response.charset, 'replace')

    def assertContains(self, response, text, count=None, status_code=200, msg_prefix='', html=False):
        p = msg_prefix + ': ' if msg_prefix else ''
        self.assertEqual(response.status_code, status_code, p + "Couldn't retrieve content: Response code was %d (expected %d)" % (response.status_code, status_code))
        content = self._text(response)
        text = str(text)
        if html:
            real = self._count_html(content, text)
        else:
            real = content.count(text)
        if count is not None:
            self.assertEqual(real, count, p + 'Found %d instances of %r in response (expected %d)' % (real, text, count))
        else:
            self.assertTrue(real != 0, p + "Couldn't find %r in the following response\n%r" % (text, content[:2000]))

    def assertNotContains(self, response, text, status_code=200, msg_prefix='', html=False):
        p = msg_prefix + ': ' if msg_prefix else ''
        self.assertEqual(response.status_code, status_code, p + "Couldn't retrieve content: Response code was %d (expected %d)" % (response.status_code, status_code))
        content = self._text(response)
        real = self._count_html(content, str(text)) if html else content.count(str(text))
        self.assertEqual(real, 0, p + '%r unexpectedly found in the following response\n%r' % (str(text), content[:2000]))

    def _count_html(self, content, needle):
        a, b = _normhtml(content), _normhtml(needle)
        if not b:
            return 0
        n = 0
        for i in range(len(a) - len(b) + 1):
            if a[i:i + len(b)] == b:
                n += 1
        return n

    def assertRedirects(self, response, expected_url, status_code=302, target_status_code=200, msg_prefix='', fetch_redirect_response=True):
        p = msg_prefix + ': ' if msg_prefix else ''
        if hasattr(response, 'redirect_chain') and response.redirect_chain:
            self.assertTrue(len(response.redirect_chain) > 0, p + "Response didn't redirect as expected: Response code was %d (expected %d)" % (response.status_code, status_code))
            url, code = response.redirect_chain[-1]
            self.assertEqual(response.redirect_chain[0][1], status_code, p + "Initial response didn't redirect as expected: Response code was %d (expected %d)" % (response.redirect_chain[0][1], status_code))
            self.assertEqual(response.status_code, target_status_code, p + "Response didn't redirect as expected: Final Response code was %d (expected %d)" % (response.status_code, target_status_code))
        else:
            self.assertEqual(response.status_code, status_code, p + "Response didn't redirect as expected: Response code was %d (expected %d)" % (response.status_code, status_code))
            url = response.url
            if fetch_redirect_response:
                parts = urlsplit(url)
                r = response.client.get(parts.path + ('?' + parts.query if parts.query else ''))
                self.assertEqual(r.status_code, target_status_code, p + "Couldn't retrieve redirection page '%s': response code was %d (expected %d)" % (parts.path, r.status_code, target_status_code))
        self.assertEqual(url, str(expected_url), p + "Response redirected to '%s', expected '%s': Expected '%s' to equal '%s'." % (url, expected_url, url, expected_url))

    def assertTemplateUsed(self, response=None, template_name=None, msg_prefix='', count=None):
        if template_name is None and isinstance(response, str):
            template_name, response = response, None
        if response is None:
            return _TemplateCtx(self, template_name, True)
        names = [t.name for t in response.templates if t.name]
        p = msg_prefix + ': ' if msg_prefix else ''
        self.assertTrue(template_name in names, p + "Template '%s' was not a template used to render the response. Actual template(s) used: %s" % (template_name, ', '.join(names) or 'None'))
        if count is not None:
            self.assertEqual(names.count(template_name), count)

    def assertTemplateNotUsed(self, response=None, template_name=None, msg_prefix=''):
        names = [t.name for t in response.templates if t.name]
        self.assertFalse(template_name in names, (msg_prefix + ': ' if msg_prefix else '') + "Template '%s' was used unexpectedly in rendering the response" % template_name)

    def assertFormError(self, form, field, errors, msg_prefix=''):
        if isinstance(errors, str):
            errors = [errors]
        p = msg_prefix + ': ' if msg_prefix else ''
        if not form.is_bound:
            self.fail(p + 'The form %r is not bound, it will never have any errors.' % form)
        if field is not None and field not in form.fields:
            self.fail(p + 'The form %r does not contain the field %r.' % (form, field))
        if field is None:
            got = list(form.non_field_errors())
            fname = 'The non-field errors'
        else:
            got = list(form.errors.get(field, []))
            fname = 'The errors of field %r' % field
        self.assertEqual(got, list(errors), p + '%s on form %r don\'t match.' % (fname, form))

    def assertFieldOutput(self, *a, **k):
        pass

    def assertHTMLEqual(self, html1, html2, msg=None):
        self.assertEqual(_normhtml(html1), _normhtml(html2), msg or '%r != %r' % (html1, html2))

    def assertHTMLNotEqual(self, html1, html2, msg=None):
        self.assertNotEqual(_normhtml(html1), _normhtml(html2), msg)

    def assertInHTML(self, needle, haystack, count=None, msg_prefix=''):
        a, b = _normhtml(haystack), _normhtml(needle)
        n = sum(1 for i in range(len(a) - len(b) + 1) if a[i:i + len(b)] == b)
        if count is None:
            self.assertTrue(n > 0, (msg_prefix + ': ' if msg_prefix else '') + "Couldn't find '%s' in the following response\n'%s'" % (needle, haystack))
        else:
            self.assertEqual(n, count, (msg_prefix + ': ' if msg_prefix else '') + "Found %d instances of '%s' (expected %d)" % (n, needle, count))

    def assertNotInHTML(self, needle, haystack, msg_prefix=''):
        self.assertInHTML(needle, haystack, count=0, msg_prefix=msg_prefix)

    def assertJSONEqual(self, raw, expected_data, msg=None):
        data = json.loads(raw) if isinstance(raw, (str, bytes)) else raw
        if isinstance(expected_data, str):
            expected_data = json.loads(expected_data)
        self.assertEqual(data, expected_data, msg)

    def assertJSONNotEqual(self, raw, expected_data, msg=None):
        data = json.loads(raw) if isinstance(raw, (str, bytes)) else raw
        self.assertNotEqual(data, expected_data, msg)

    def assertURLEqual(self, url1, url2, msg_prefix=''):
        self.assertEqual(str(url1), str(url2), msg_prefix)

    def assertRaisesMessage(self, expected_exception, expected_message, *args, **kwargs):
        return self.assertRaisesRegex(expected_exception, re.escape(expected_message), *args, **kwargs)

    def assertWarnsMessage(self, expected_warning, expected_message, *args, **kwargs):
        return self.assertWarnsRegex(expected_warning, re.escape(expected_message), *args, **kwargs)


class _TemplateCtx:
    def __init__(self, tc, name, used):
        self.tc, self.name, self.used = tc, name, used

    def __enter__(self):
        from django.template import signals
        self.seen = []
        self.f = lambda t, c: self.seen.append(t.name)
        signals.LISTENERS.append(self.f)
        return self

    def __exit__(self, et, *a):
        from django.template import signals
        signals.LISTENERS.remove(self.f)
        if et is None:
            if self.used:
                self.tc.assertIn(self.name, self.seen, "Template '%s' was not a template used to render the response. Actual template(s) used: %s" % (self.name, ', '.join(n for n in self.seen if n)))


class TransactionTestCase(SimpleTestCase):
    reset_sequences = False
    available_apps = None
    fixtures = None
    databases = {'default'}

    def _pre_setup(self):
        super()._pre_setup()
        from django.db import connection
        connection.raw.execute('SAVEPOINT kd_test')
        if self.fixtures:
            from django.core.management import call_command
            call_command('loaddata', *self.fixtures, verbosity=0)

    def _post_teardown(self):
        from django.db import connection
        try:
            connection.raw.execute('ROLLBACK TO SAVEPOINT kd_test')
            connection.raw.execute('RELEASE SAVEPOINT kd_test')
        except Exception:
            pass
        super()._post_teardown()

    def assertQuerySetEqual(self, qs, values, transform=None, ordered=True, msg=None):
        items = list(qs)
        if transform is not None:
            items = [transform(x) for x in items]
        values = list(values)
        if not ordered:
            from collections import Counter
            return self.assertEqual(Counter(map(repr, items)), Counter(map(repr, values)), msg=msg)
        self.assertEqual(items, values, msg=msg)

    assertQuerysetEqual = assertQuerySetEqual

    def assertNumQueries(self, num, func=None, *args, using='default', **kwargs):
        from .utils import CaptureQueriesContext
        tc = self

        class Ctx(CaptureQueriesContext):
            def __exit__(self, et, *a):
                super().__exit__(et, *a)
                if et is None:
                    n = len(self)
                    tc.assertEqual(n, num, '%d queries executed, %d expected\nCaptured queries were:\n%s' % (
                        n, num, '\n'.join('%d. %s' % (i, q['sql']) for i, q in enumerate(self.captured_queries, 1))))
        ctx = Ctx()
        if func is None:
            return ctx
        with ctx:
            func(*args, **kwargs)


class TestCase(TransactionTestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        from django.db import connection
        connection.raw.execute('SAVEPOINT kd_class')
        try:
            cls.setUpTestData()
        except Exception:
            connection.raw.execute('ROLLBACK TO SAVEPOINT kd_class')
            connection.raw.execute('RELEASE SAVEPOINT kd_class')
            raise

    @classmethod
    def tearDownClass(cls):
        from django.db import connection
        try:
            connection.raw.execute('ROLLBACK TO SAVEPOINT kd_class')
            connection.raw.execute('RELEASE SAVEPOINT kd_class')
        except Exception:
            pass
        super().tearDownClass()

    @classmethod
    def setUpTestData(cls):
        pass

    @classmethod
    def captureOnCommitCallbacks(cls, *, using='default', execute=False):
        import contextlib

        @contextlib.contextmanager
        def cm():
            yield []
        return cm()


class LiveServerTestCase(TransactionTestCase):
    live_server_url = 'http://localhost:8081'


def skipIfDBFeature(*f):
    return lambda x: x


def skipUnlessDBFeature(*f):
    return lambda x: x
