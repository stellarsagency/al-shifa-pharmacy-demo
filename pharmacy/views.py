import json
from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db.models import Count, DecimalField, ExpressionWrapper, F, Q, Sum
from django.shortcuts import render
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.authentication import TokenAuthentication
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    Batch,
    Category,
    Company,
    Party,
    Payment,
    Product,
    Purchase,
    Sale,
    SaleItem,
    StockMovement,
    StoreSetting,
    SubCategory,
)
from .serializers import (
    BatchSerializer,
    CategorySerializer,
    CompanySerializer,
    PartySerializer,
    PaymentSerializer,
    ProductSerializer,
    PurchaseSerializer,
    SaleSerializer,
    StoreSettingSerializer,
    SubCategorySerializer,
)
from .services import (
    create_purchase,
    create_sale,
    money,
    party_balance,
    party_ledger,
)


MONEY = DecimalField(max_digits=14, decimal_places=2)


class PharmacyViewSet(viewsets.ModelViewSet):
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsAuthenticated]
    pagination_class = None


def profit_value():
    return ExpressionWrapper(
        (F("unit_price") - F("cost_price")) * F("quantity") - F("discount"),
        output_field=MONEY,
    )


def profit_expression():
    return Sum(profit_value())


class DashboardView(APIView):
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        today = timezone.localdate()
        week_start = today - timedelta(days=6)
        month_start = today.replace(day=1)
        sales = Sale.objects.exclude(status=Sale.STATUS_VOID)

        today_qs = sales.filter(date=today)
        month_qs = sales.filter(date__gte=month_start)
        week_qs = sales.filter(date__gte=week_start)

        today_total = today_qs.aggregate(v=Sum("total"))["v"] or Decimal("0")
        month_total = month_qs.aggregate(v=Sum("total"))["v"] or Decimal("0")
        week_total = week_qs.aggregate(v=Sum("total"))["v"] or Decimal("0")
        today_profit = SaleItem.objects.filter(sale__in=today_qs).aggregate(v=profit_expression())["v"] or 0
        month_profit = SaleItem.objects.filter(sale__in=month_qs).aggregate(v=profit_expression())["v"] or 0

        daily_rows = week_qs.values("date").annotate(total=Sum("total")).order_by("date")
        by_date = {row["date"]: row["total"] for row in daily_rows}
        series = []
        for offset in range(7):
            day = week_start + timedelta(days=offset)
            series.append(
                {
                    "date": day.isoformat(),
                    "label": day.strftime("%a"),
                    "total": float(by_date.get(day, 0) or 0),
                }
            )

        top_products = (
            SaleItem.objects.filter(sale__date__gte=today - timedelta(days=30))
            .values("product__name", "product__company__name")
            .annotate(quantity=Sum("quantity"), revenue=Sum("line_total"))
            .order_by("-revenue")[:6]
        )

        customers = Party.objects.filter(party_type__in=[Party.TYPE_CUSTOMER, Party.TYPE_TECHNICIAN])
        vendors = Party.objects.filter(party_type=Party.TYPE_VENDOR)
        receivables = sum((party_balance(p) for p in customers), Decimal("0"))
        payables = sum((party_balance(p) for p in vendors), Decimal("0"))

        low_stock = Product.objects.annotate(stock_total=Sum("batches__quantity")).filter(
            Q(stock_total__lte=F("reorder_level")) | Q(stock_total__isnull=True),
            is_active=True,
        )
        near_expiry = Batch.objects.filter(
            quantity__gt=0,
            expiry__gte=today,
            expiry__lte=today + timedelta(days=90),
        )
        expired = Batch.objects.filter(quantity__gt=0, expiry__lt=today)

        recent_sales = SaleSerializer(
            sales.select_related("customer", "cashier").prefetch_related("items")[:6], many=True
        ).data

        return Response(
            {
                "today": {
                    "sales": float(today_total),
                    "invoices": today_qs.count(),
                    "profit": float(today_profit),
                    "items_sold": SaleItem.objects.filter(sale__in=today_qs).aggregate(v=Sum("quantity"))["v"] or 0,
                },
                "month": {"sales": float(month_total), "profit": float(month_profit)},
                "week": {"sales": float(week_total)},
                "counts": {
                    "low_stock": low_stock.count(),
                    "near_expiry": near_expiry.count(),
                    "expired": expired.count(),
                    "customers": Party.objects.filter(party_type=Party.TYPE_CUSTOMER).count(),
                    "technicians": Party.objects.filter(party_type=Party.TYPE_TECHNICIAN).count(),
                    "products": Product.objects.filter(is_active=True).count(),
                    "staff": Party.objects.filter(party_type=Party.TYPE_STAFF).count(),
                    "invoices": Sale.objects.count(),
                    "batches": Batch.objects.count(),
                },
                "receivables": float(receivables),
                "payables": float(payables),
                "series": series,
                "top_products": [
                    {
                        "name": row["product__name"],
                        "company": row["product__company__name"],
                        "quantity": row["quantity"],
                        "revenue": float(row["revenue"] or 0),
                    }
                    for row in top_products
                ],
                "recent_sales": recent_sales,
            }
        )


class MetaView(APIView):
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        companies = Company.objects.annotate(product_count=Sum("products__id")).filter(is_active=True)
        categories = Category.objects.prefetch_related("subcategories").annotate(
            product_count=Sum("products__id")
        ).filter(is_active=True)
        return Response(
            {
                "companies": CompanySerializer(companies, many=True).data,
                "categories": CategorySerializer(categories, many=True).data,
                "price_tiers": [
                    {"value": value, "label": label} for value, label in Party.TIER_CHOICES
                ],
                "payment_methods": [
                    {"value": "cash", "label": "Cash"},
                    {"value": "card", "label": "Card"},
                    {"value": "easypaisa", "label": "Easypaisa"},
                    {"value": "jazzcash", "label": "JazzCash"},
                    {"value": "bank", "label": "Bank Transfer"},
                    {"value": "credit", "label": "Credit / Udhaar"},
                ],
                "units": ["Tablet", "Capsule", "Strip", "Bottle", "Sachet", "Injection", "Cream", "Inhaler"],
            }
        )


class ProductViewSet(PharmacyViewSet):
    serializer_class = ProductSerializer
    queryset = (
        Product.objects.select_related("company", "category", "subcategory")
        .prefetch_related("batches")
        .annotate(stock_total=Sum("batches__quantity"))
    )

    def get_queryset(self):
        qs = super().get_queryset()
        params = self.request.query_params
        search = params.get("search")
        if search:
            qs = qs.filter(
                Q(name__icontains=search)
                | Q(generic_name__icontains=search)
                | Q(barcode__icontains=search)
                | Q(company__name__icontains=search)
            )
        if params.get("company"):
            qs = qs.filter(company_id=params["company"])
        if params.get("category"):
            qs = qs.filter(category_id=params["category"])
        if params.get("subcategory"):
            qs = qs.filter(subcategory_id=params["subcategory"])
        if params.get("low_stock") == "true":
            qs = qs.filter(Q(stock_total__lte=F("reorder_level")) | Q(stock_total__isnull=True))
        if params.get("active") != "all":
            qs = qs.filter(is_active=True)
        return qs.order_by("name")


class CompanyViewSet(PharmacyViewSet):
    serializer_class = CompanySerializer
    queryset = Company.objects.annotate(product_count=Sum("products__id"))


class CategoryViewSet(PharmacyViewSet):
    serializer_class = CategorySerializer
    queryset = Category.objects.prefetch_related("subcategories").annotate(
        product_count=Sum("products__id")
    )


class SubCategoryViewSet(PharmacyViewSet):
    serializer_class = SubCategorySerializer
    queryset = SubCategory.objects.select_related("category")

    def get_queryset(self):
        qs = super().get_queryset()
        category = self.request.query_params.get("category")
        if category:
            qs = qs.filter(category_id=category)
        return qs


class BatchViewSet(PharmacyViewSet):
    serializer_class = BatchSerializer
    queryset = Batch.objects.select_related("product", "product__company", "product__category")

    def get_queryset(self):
        qs = super().get_queryset()
        params = self.request.query_params
        today = timezone.localdate()
        if params.get("product"):
            qs = qs.filter(product_id=params["product"])
        if params.get("search"):
            term = params["search"]
            qs = qs.filter(
                Q(product__name__icontains=term)
                | Q(batch_no__icontains=term)
                | Q(product__company__name__icontains=term)
            )
        if params.get("expiry") == "expired":
            qs = qs.filter(expiry__lt=today, quantity__gt=0)
        elif params.get("expiry") == "near":
            qs = qs.filter(expiry__gte=today, expiry__lte=today + timedelta(days=90), quantity__gt=0)
        elif params.get("expiry") == "ok":
            qs = qs.filter(expiry__gt=today + timedelta(days=90), quantity__gt=0)
        if params.get("in_stock") == "true":
            qs = qs.filter(quantity__gt=0)
        return qs.order_by("expiry")


class PartyViewSet(PharmacyViewSet):
    serializer_class = PartySerializer
    queryset = Party.objects.all()

    def get_queryset(self):
        qs = super().get_queryset()
        params = self.request.query_params
        if params.get("type"):
            qs = qs.filter(party_type=params["type"])
        if params.get("search"):
            term = params["search"]
            qs = qs.filter(
                Q(name__icontains=term)
                | Q(phone__icontains=term)
                | Q(company_name__icontains=term)
                | Q(role__icontains=term)
            )
        if params.get("tier"):
            qs = qs.filter(price_tier=params["tier"])
        return qs.order_by("name")

    @action(detail=True, methods=["get"])
    def ledger(self, request, pk=None):
        party = self.get_object()
        return Response(
            {
                "party": PartySerializer(party).data,
                "entries": party_ledger(party),
                "balance": float(party_balance(party)),
            }
        )


class SaleViewSet(PharmacyViewSet):
    serializer_class = SaleSerializer
    queryset = Sale.objects.select_related("customer", "cashier").prefetch_related(
        "items", "items__product", "items__batch"
    )
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        qs = super().get_queryset()
        params = self.request.query_params
        if params.get("search"):
            term = params["search"]
            qs = qs.filter(Q(invoice_no__icontains=term) | Q(customer__name__icontains=term))
        if params.get("customer"):
            qs = qs.filter(customer_id=params["customer"])
        if params.get("status"):
            qs = qs.filter(status=params["status"])
        if params.get("date_from"):
            qs = qs.filter(date__gte=params["date_from"])
        if params.get("date_to"):
            qs = qs.filter(date__lte=params["date_to"])
        return qs.order_by("-created_at")

    def create(self, request, *args, **kwargs):
        try:
            sale = create_sale(request.data)
        except ValidationError as exc:
            return Response({"detail": exc.messages[0] if exc.messages else "Invalid sale."},
                            status=status.HTTP_400_BAD_REQUEST)
        return Response(SaleSerializer(sale).data, status=status.HTTP_201_CREATED)


class PurchaseViewSet(PharmacyViewSet):
    serializer_class = PurchaseSerializer
    queryset = Purchase.objects.select_related("vendor").prefetch_related("items", "items__product")
    http_method_names = ["get", "post", "head", "options"]

    def create(self, request, *args, **kwargs):
        try:
            purchase = create_purchase(request.data)
        except ValidationError as exc:
            return Response({"detail": exc.messages[0] if exc.messages else "Invalid purchase."},
                            status=status.HTTP_400_BAD_REQUEST)
        return Response(PurchaseSerializer(purchase).data, status=status.HTTP_201_CREATED)


class PaymentViewSet(PharmacyViewSet):
    serializer_class = PaymentSerializer
    queryset = Payment.objects.select_related("party")

    def create(self, request, *args, **kwargs):
        amount = money(request.data.get("amount"))
        if amount <= 0:
            return Response(
                {"detail": "Amount must be greater than zero."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return super().create(request, *args, **kwargs)


class StockAdjustView(APIView):
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsAuthenticated]

    def post(self, request):
        batch = Batch.objects.filter(pk=request.data.get("batch_id")).first()
        if not batch:
            return Response({"detail": "Batch not found."}, status=status.HTTP_404_NOT_FOUND)
        try:
            delta = int(request.data.get("quantity_delta") or 0)
        except (TypeError, ValueError):
            return Response({"detail": "Quantity must be a whole number."}, status=status.HTTP_400_BAD_REQUEST)
        if delta == 0:
            return Response({"detail": "Quantity change cannot be zero."}, status=status.HTTP_400_BAD_REQUEST)
        if batch.quantity + delta < 0:
            return Response({"detail": "Adjustment would make stock negative."}, status=status.HTTP_400_BAD_REQUEST)
        batch.quantity += delta
        batch.save(update_fields=["quantity", "updated_at"])
        StockMovement.objects.create(
            product=batch.product,
            batch=batch,
            movement_type=StockMovement.TYPE_ADJUSTMENT,
            quantity=delta,
            note=request.data.get("note") or "Manual stock adjustment",
        )
        return Response(BatchSerializer(batch).data)


class SettingsView(APIView):
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(StoreSettingSerializer(StoreSetting.get_solo()).data)

    def patch(self, request):
        serializer = StoreSettingSerializer(StoreSetting.get_solo(), data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class ReportsView(APIView):
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        today = timezone.localdate()
        try:
            days = int(request.query_params.get("days") or 30)
        except (TypeError, ValueError):
            days = 30
        start = today - timedelta(days=max(days - 1, 0))
        sales = Sale.objects.exclude(status=Sale.STATUS_VOID).filter(date__gte=start)
        items = SaleItem.objects.filter(sale__in=sales)

        summary = sales.aggregate(
            revenue=Sum("total"), paid=Sum("paid"), tax=Sum("tax"), discount=Sum("discount")
        )
        profit = items.aggregate(v=profit_expression())["v"] or 0
        invoice_count = sales.count()
        revenue = summary["revenue"] or Decimal("0")

        by_day = (
            sales.values("date")
            .annotate(revenue=Sum("total"), invoices=Count("id"))
            .order_by("date")
        )
        day_profit = {
            row["sale__date"]: float(row["v"] or 0)
            for row in items.values("sale__date").annotate(v=profit_expression())
        }
        sales_by_day = [
            {
                "date": row["date"].isoformat(),
                "label": row["date"].strftime("%d %b"),
                "revenue": float(row["revenue"] or 0),
                "invoices": row["invoices"],
                "profit": day_profit.get(row["date"], 0),
            }
            for row in by_day
        ]

        product_stats = {}
        for item in items.select_related("product", "product__company", "product__category"):
            row = product_stats.setdefault(
                item.product_id,
                {
                    "name": item.product.name,
                    "company": item.product.company.name,
                    "category": item.product.category.name,
                    "quantity": 0,
                    "revenue": Decimal("0"),
                    "profit": Decimal("0"),
                },
            )
            row["quantity"] += item.quantity
            row["revenue"] += item.line_total
            row["profit"] += (
                (item.unit_price - item.cost_price) * item.quantity - item.discount
            )
        top_products = sorted(
            product_stats.values(), key=lambda row: row["revenue"], reverse=True
        )[:12]
        by_category = (
            items.values("product__category__name")
            .annotate(quantity=Sum("quantity"), revenue=Sum("line_total"))
            .order_by("-revenue")
        )
        top_customers = [
            {
                "name": row["customer__name"] or "Walk-in",
                "tier": row["customer__price_tier"] or "retail",
                "invoices": row["invoices"],
                "revenue": float(row["revenue"] or 0),
            }
            for row in sales.values("customer__name", "customer__price_tier")
            .annotate(invoices=Count("id"), revenue=Sum("total"))
            .order_by("-revenue")[:10]
        ]

        stock_products = Product.objects.annotate(stock_total=Sum("batches__quantity")).filter(
            is_active=True
        )
        stock_value = 0
        stock_units = 0
        for product in stock_products.prefetch_related("batches"):
            for batch in product.batches.all():
                stock_value += batch.quantity * batch.cost_price
                stock_units += batch.quantity

        expiry_batches = Batch.objects.select_related("product", "product__company").filter(
            quantity__gt=0, expiry__lte=today + timedelta(days=120)
        ).order_by("expiry")
        low_stock = stock_products.filter(
            Q(stock_total__lte=F("reorder_level")) | Q(stock_total__isnull=True)
        ).order_by("name")

        customers = Party.objects.filter(party_type__in=[Party.TYPE_CUSTOMER, Party.TYPE_TECHNICIAN])
        vendors = Party.objects.filter(party_type=Party.TYPE_VENDOR)
        receivables = [
            {
                "id": party.id,
                "name": party.name,
                "phone": party.phone,
                "tier": party.price_tier,
                "balance": float(party_balance(party)),
            }
            for party in customers
            if party_balance(party) > 0
        ]
        receivables.sort(key=lambda row: row["balance"], reverse=True)
        payables = [
            {
                "id": party.id,
                "name": party.name,
                "company": party.company_name,
                "balance": float(party_balance(party)),
            }
            for party in vendors
            if party_balance(party) > 0
        ]
        payables.sort(key=lambda row: row["balance"], reverse=True)

        return Response(
            {
                "range_days": days,
                "summary": {
                    "revenue": float(revenue),
                    "profit": float(profit),
                    "invoices": invoice_count,
                    "average_invoice": float(revenue / invoice_count) if invoice_count else 0,
                    "tax": float(summary["tax"] or 0),
                    "discount": float(summary["discount"] or 0),
                    "units_sold": int(items.aggregate(v=Sum("quantity"))["v"] or 0),
                },
                "sales_by_day": sales_by_day,
                "top_products": [
                    {
                        "name": row["name"],
                        "company": row["company"],
                        "category": row["category"],
                        "quantity": row["quantity"],
                        "revenue": float(row["revenue"]),
                        "profit": float(row["profit"]),
                    }
                    for row in top_products
                ],
                "by_category": [
                    {
                        "name": row["product__category__name"],
                        "quantity": row["quantity"],
                        "revenue": float(row["revenue"] or 0),
                    }
                    for row in by_category
                ],
                "top_customers": top_customers,
                "stock": {
                    "value": float(stock_value),
                    "units": stock_units,
                    "products": stock_products.count(),
                    "low_stock": ProductSerializer(low_stock[:20], many=True).data,
                },
                "expiry": BatchSerializer(expiry_batches[:30], many=True).data,
                "receivables": receivables,
                "payables": payables,
            }
        )


def spa_view(request, path=""):
    build_dir = settings.BASE_DIR / "static" / "pharmacy"
    manifest_path = build_dir / ".vite" / "manifest.json"
    if not manifest_path.exists():
        return render(
            request,
            "pharmacy/not_built.html",
            {"message": "Frontend build not found. Run `npm run build` inside pharmacy/frontend."},
            status=503,
        )
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    entry = manifest.get("index.html") or next(
        (value for value in manifest.values() if value.get("isEntry")), None
    )
    if not entry:
        return render(request, "pharmacy/not_built.html", status=503)
    css_files = entry.get("css", [])
    return render(
        request,
        "pharmacy/app.html",
        {
            "entry_js": entry["file"],
            "css_files": css_files,
            "store": StoreSetting.get_solo(),
        },
    )
