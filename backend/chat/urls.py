from django.urls import path
from . import views

urlpatterns = [
    path('stream/', views.stream_chat, name='stream_chat'),
    path('threads/', views.get_threads, name='get_threads'),
    path('history/<str:thread_id>/', views.get_history, name='get_history'),
]
