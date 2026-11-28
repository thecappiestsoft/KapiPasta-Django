from django.contrib import messages


class SuccessMessageMixin:
    success_message = ''

    def form_valid(self, form):
        response = super().form_valid(form)
        msg = self.get_success_message(form.cleaned_data)
        if msg:
            messages.success(self.request, msg)
        return response

    def get_success_message(self, cleaned_data):
        return self.success_message % cleaned_data
