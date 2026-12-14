from rest_framework import serializers

from .models import (
    Batch,
    Category,
    Company,
    Party,
    Payment,
    Product,
    Purchase,
    PurchaseItem,
    Sale,
    SaleItem,
    StoreSetting,
    SubCategory,
)
from .services import party_balance


class CompanySerializer(serializers.ModelSerializer):
    product_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Company
        fields = ["id", "name", "short_name", "is_active", "product_count"]


class SubCategorySerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)

    class Meta:
        model = SubCategory
        fields = ["id", "category", "category_name", "name", "is_active"]


class CategorySerializer(serializers.ModelSerializer):
    subcategories = SubCategorySerializer(many=True, read_only=True)
    product_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Category
        fields = ["id", "name", "description", "is_active", "subcategories", "product_count"]


class BatchSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True)
    product_id = serializers.IntegerField(source="product.id", read_only=True)
    company_name = serializers.CharField(source="product.company.name", read_only=True)
    category_name = serializers.CharField(source="product.category.name", read_only=True)
    unit = serializers.CharField(source="product.unit", read_only=True)
    retail_price = serializers.DecimalField(
        source="product.retail_price", max_digits=12, decimal_places=2, read_only=True
    )
    technician_price = serializers.DecimalField(
        source="product.technician_price", max_digits=12, decimal_places=2, read_only=True
    )
    status = serializers.CharField(read_only=True)
    days_to_expiry = serializers.IntegerField(read_only=True)

    class Meta:
        model = Batch
        fields = [
            "id",
            "product",
            "product_id",
            "product_name",
            "company_name",
            "category_name",
            "unit",
            "retail_price",
            "technician_price",
            "batch_no",
            "expiry",
            "quantity",
            "cost_price",
            "status",
            "days_to_expiry",
        ]


class ProductSerializer(serializers.ModelSerializer):
    company_name = serializers.CharField(source="company.name", read_only=True)
    category_name = serializers.CharField(source="category.name", read_only=True)
    subcategory_name = serializers.CharField(source="subcategory.name", read_only=True)
    total_stock = serializers.IntegerField(read_only=True)
    is_low_stock = serializers.BooleanField(read_only=True)
    stock_value = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id",
            "name",
            "generic_name",
            "company",
            "company_name",
            "category",
            "category_name",
            "subcategory",
            "subcategory_name",
            "strength",
            "pack_size",
            "unit",
            "barcode",
            "purchase_rate",
            "mrp",
            "retail_price",
            "technician_price",
            "wholesale_price",
            "reorder_level",
            "rack",
            "prescription_required",
            "is_active",
            "total_stock",
            "is_low_stock",
            "stock_value",
        ]

    def get_stock_value(self, obj):
        value = sum((batch.quantity * batch.cost_price for batch in obj.batches.all()), start=0)
        return float(value)


class PartySerializer(serializers.ModelSerializer):
    party_type_label = serializers.CharField(source="get_party_type_display", read_only=True)
    price_tier_label = serializers.CharField(source="get_price_tier_display", read_only=True)
    balance = serializers.SerializerMethodField()

    class Meta:
        model = Party
        fields = [
            "id",
            "party_type",
            "party_type_label",
            "name",
            "phone",
            "email",
            "address",
            "company_name",
            "cnic",
            "ntn",
            "price_tier",
            "price_tier_label",
            "role",
            "opening_balance",
            "is_active",
            "notes",
            "balance",
            "created_at",
        ]

    def get_balance(self, obj):
        return float(party_balance(obj))


class SaleItemSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True)
    company_name = serializers.CharField(source="product.company.name", read_only=True)
    unit = serializers.CharField(source="product.unit", read_only=True)
    batch_no = serializers.CharField(source="batch.batch_no", read_only=True)
    expiry = serializers.DateField(source="batch.expiry", read_only=True)

    class Meta:
        model = SaleItem
        fields = [
            "id",
            "product",
            "product_name",
            "company_name",
            "unit",
            "batch",
            "batch_no",
            "expiry",
            "quantity",
            "unit_price",
            "cost_price",
            "discount",
            "line_total",
        ]


class SaleSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.name", read_only=True)
    customer_phone = serializers.CharField(source="customer.phone", read_only=True)
    customer_tier = serializers.CharField(source="customer.price_tier", read_only=True)
    cashier_name = serializers.CharField(source="cashier.name", read_only=True)
    items = SaleItemSerializer(many=True, read_only=True)
    balance = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    profit = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = Sale
        fields = [
            "id",
            "invoice_no",
            "customer",
            "customer_name",
            "customer_phone",
            "customer_tier",
            "cashier",
            "cashier_name",
            "date",
            "subtotal",
            "discount",
            "tax_rate",
            "tax",
            "total",
            "paid",
            "change",
            "balance",
            "profit",
            "payment_method",
            "status",
            "status_label",
            "notes",
            "items",
            "created_at",
        ]


class PurchaseItemSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True)
    unit = serializers.CharField(source="product.unit", read_only=True)

    class Meta:
        model = PurchaseItem
        fields = [
            "id",
            "product",
            "product_name",
            "unit",
            "batch_no",
            "expiry",
            "quantity",
            "cost_price",
            "line_total",
        ]


class PurchaseSerializer(serializers.ModelSerializer):
    vendor_name = serializers.CharField(source="vendor.name", read_only=True)
    items = PurchaseItemSerializer(many=True, read_only=True)
    balance = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = Purchase
        fields = [
            "id",
            "invoice_no",
            "vendor",
            "vendor_name",
            "date",
            "subtotal",
            "discount",
            "tax",
            "total",
            "paid",
            "balance",
            "status",
            "notes",
            "items",
            "created_at",
        ]


class PaymentSerializer(serializers.ModelSerializer):
    party_name = serializers.CharField(source="party.name", read_only=True)
    party_type = serializers.CharField(source="party.party_type", read_only=True)

    class Meta:
        model = Payment
        fields = [
            "id",
            "party",
            "party_name",
            "party_type",
            "amount",
            "method",
            "date",
            "reference",
            "note",
            "created_at",
        ]


class StoreSettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = StoreSetting
        fields = [
            "store_name",
            "tagline",
            "address",
            "phone",
            "license_no",
            "ntn",
            "tax_rate",
            "invoice_prefix",
            "currency",
            "footer_note",
            "receipt_size",
        ]
