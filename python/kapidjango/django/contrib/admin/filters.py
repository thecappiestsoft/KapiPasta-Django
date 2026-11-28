class SimpleListFilter:
    title = None
    parameter_name = None

    def __init__(self, request, params, model, model_admin):
        self.request = request
        self.used = params.get(self.parameter_name)

    def value(self):
        return self.used

    def lookups(self, request, model_admin):
        return []

    def queryset(self, request, queryset):
        return queryset
