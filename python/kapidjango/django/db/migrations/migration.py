class Migration:
    operations = []
    dependencies = []
    initial = None
    replaces = []
    run_before = []
    atomic = True

    def __init__(self, name, app_label):
        self.name, self.app_label = name, app_label

    def __repr__(self):
        return '<Migration %s.%s>' % (self.app_label, self.name)
