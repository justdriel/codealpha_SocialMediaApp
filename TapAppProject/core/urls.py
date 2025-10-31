

from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import PostViewSet, UserProfileViewSet, index_view

router = DefaultRouter()
router.register(r'posts', PostViewSet)
router.register(r'users', UserProfileViewSet)

urlpatterns = [
    path('', index_view, name='home'),          # The Frontend App (at http://127.0.0.1:8000/)
    path('api/', include(router.urls)),         # The API endpoints (at http://127.0.0.1:8000/api/...)
]