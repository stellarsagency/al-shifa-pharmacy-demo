from django.urls import path
from rest_framework.routers import DefaultRouter

from .auth_views import LoginView, LogoutView, MeView
from .views import (
    BatchViewSet,
    CategoryViewSet,
    CompanyViewSet,
    DashboardView,
    MetaView,
    PartyViewSet,
    PaymentViewSet,
    ProductViewSet,
    PurchaseViewSet,
    ReportsView,
    SaleViewSet,
    SettingsView,
    StockAdjustView,
    SubCategoryViewSet,
)
from .views_demo import DemoResetView

router = DefaultRouter()
router.register("products", ProductViewSet, basename="pharmacy-products")
router.register("companies", CompanyViewSet, basename="pharmacy-companies")
router.register("categories", CategoryViewSet, basename="pharmacy-categories")
router.register("subcategories", SubCategoryViewSet, basename="pharmacy-subcategories")
router.register("batches", BatchViewSet, basename="pharmacy-batches")
router.register("parties", PartyViewSet, basename="pharmacy-parties")
router.register("sales", SaleViewSet, basename="pharmacy-sales")
router.register("purchases", PurchaseViewSet, basename="pharmacy-purchases")
router.register("payments", PaymentViewSet, basename="pharmacy-payments")

urlpatterns = [
    path("auth/login/", LoginView.as_view(), name="pharmacy-login"),
    path("auth/logout/", LogoutView.as_view(), name="pharmacy-logout"),
    path("auth/me/", MeView.as_view(), name="pharmacy-me"),
    path("dashboard/", DashboardView.as_view(), name="pharmacy-dashboard"),
    path("meta/", MetaView.as_view(), name="pharmacy-meta"),
    path("reports/", ReportsView.as_view(), name="pharmacy-reports"),
    path("settings/", SettingsView.as_view(), name="pharmacy-settings"),
    path("stock-adjust/", StockAdjustView.as_view(), name="pharmacy-stock-adjust"),
    path("demo/reset/", DemoResetView.as_view(), name="pharmacy-demo-reset"),
] + router.urls
