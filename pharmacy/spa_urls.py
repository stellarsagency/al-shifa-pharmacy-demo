from django.urls import re_path

from .views import spa_view

app_name = "pharmacy"

urlpatterns = [
    re_path(r"^(?P<path>.*)$", spa_view, name="spa"),
]
