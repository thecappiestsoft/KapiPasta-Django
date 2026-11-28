"""Poczta: w KapiDjango wiadomości trafiają do django.core.mail.outbox (jak w testach Django)."""
outbox = []


class EmailMessage:
    def __init__(self, subject='', body='', from_email=None, to=None, bcc=None, connection=None, attachments=None, headers=None, cc=None, reply_to=None):
        from django.conf import settings
        self.subject, self.body = subject, body
        self.from_email = from_email or settings.DEFAULT_FROM_EMAIL
        self.to, self.cc, self.bcc = list(to or []), list(cc or []), list(bcc or [])
        self.attachments = list(attachments or [])
        self.reply_to = list(reply_to or [])
        self.alternatives = []

    def send(self, fail_silently=False):
        if not self.recipients():
            return 0
        outbox.append(self)
        print('Content-Type: text/plain; charset="utf-8"\nSubject: %s\nFrom: %s\nTo: %s\n\n%s\n%s' % (self.subject, self.from_email, ', '.join(self.to), self.body, '-' * 79))
        return 1

    def recipients(self):
        return [e for e in self.to + self.cc + self.bcc if e]

    def attach(self, filename=None, content=None, mimetype=None):
        self.attachments.append((filename, content, mimetype))


class EmailMultiAlternatives(EmailMessage):
    def attach_alternative(self, content, mimetype):
        self.alternatives.append((content, mimetype))


def send_mail(subject, message, from_email, recipient_list, fail_silently=False, auth_user=None, auth_password=None, connection=None, html_message=None):
    m = EmailMultiAlternatives(subject, message, from_email, recipient_list)
    if html_message:
        m.attach_alternative(html_message, 'text/html')
    return m.send()


def send_mass_mail(datatuple, fail_silently=False, **kw):
    return sum(send_mail(*d) for d in datatuple)


def mail_admins(subject, message, fail_silently=False, connection=None, html_message=None):
    from django.conf import settings
    if settings.ADMINS:
        send_mail('[Django] ' + subject, message, settings.DEFAULT_FROM_EMAIL, [a[1] for a in settings.ADMINS])


def get_connection(*a, **k):
    return None
