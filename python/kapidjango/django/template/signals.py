LISTENERS = []


def rendered(template, context):
    for f in LISTENERS:
        f(template, context)
