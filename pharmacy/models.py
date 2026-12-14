from datetime import timedelta
from decimal import Decimal

from django.db import models
from django.utils import timezone


class TimeStamped(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class Company(TimeStamped):
    name = models.CharField(max_length=120, unique=True)
    short_name = models.CharField(max_length=40, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "Companies"

    def __str__(self):
        return self.name


class Category(TimeStamped):
    name = models.CharField(max_length=80, unique=True)
    description = models.CharField(max_length=160, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "Categories"

    def __str__(self):
        return self.name


class SubCategory(TimeStamped):
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name="subcategories")
    name = models.CharField(max_length=80)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["category__name", "name"]
        unique_together = ("category", "name")
        verbose_name_plural = "Sub categories"

    def __str__(self):
        return f"{self.category.name} / {self.name}"


class Product(TimeStamped):
    name = models.CharField(max_length=160, db_index=True)
    generic_name = models.CharField(max_length=160, blank=True)
    company = models.ForeignKey(Company, on_delete=models.PROTECT, related_name="products")
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="products")
    subcategory = models.ForeignKey(
        SubCategory, on_delete=models.PROTECT, related_name="products", null=True, blank=True
    )
    strength = models.CharField(max_length=60, blank=True)
    pack_size = models.CharField(max_length=60, blank=True, help_text="e.g. 10 x 10")
    unit = models.CharField(max_length=30, default="Tablet")
    barcode = models.CharField(max_length=64, blank=True, db_index=True)
    purchase_rate = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    mrp = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    retail_price = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    technician_price = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    wholesale_price = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    reorder_level = models.PositiveIntegerField(default=20)
    rack = models.CharField(max_length=40, blank=True)
    prescription_required = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name

    @property
    def total_stock(self):
        annotated = getattr(self, "stock_total", None)
        if annotated is not None:
            return annotated
        return self.batches.aggregate(total=models.Sum("quantity"))["total"] or 0

    @property
    def is_low_stock(self):
        return self.total_stock <= self.reorder_level


class Batch(TimeStamped):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="batches")
    batch_no = models.CharField(max_length=60, db_index=True)
    expiry = models.DateField()
    quantity = models.IntegerField(default=0)
    cost_price = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    class Meta:
        ordering = ["expiry", "id"]
        unique_together = ("product", "batch_no", "expiry")

    def __str__(self):
        return f"{self.product.name} / {self.batch_no}"

    @property
    def days_to_expiry(self):
        return (self.expiry - timezone.localdate()).days

    @property
    def status(self):
        days = self.days_to_expiry
        if self.quantity <= 0:
            return "empty"
        if days < 0:
            return "expired"
        if days <= 30:
            return "critical"
        if days <= 90:
            return "near_expiry"
        return "ok"


class Party(TimeStamped):
    TYPE_CUSTOMER = "customer"
    TYPE_VENDOR = "vendor"
    TYPE_TECHNICIAN = "technician"
    TYPE_STAFF = "staff"
    TYPE_CHOICES = [
        (TYPE_CUSTOMER, "Customer"),
        (TYPE_VENDOR, "Vendor"),
        (TYPE_TECHNICIAN, "Technician"),
        (TYPE_STAFF, "Staff"),
    ]

    TIER_RETAIL = "retail"
    TIER_TECHNICIAN = "technician"
    TIER_WHOLESALE = "wholesale"
    TIER_CHOICES = [
        (TIER_RETAIL, "Retail"),
        (TIER_TECHNICIAN, "Technician"),
        (TIER_WHOLESALE, "Wholesale"),
    ]

    party_type = models.CharField(max_length=20, choices=TYPE_CHOICES, db_index=True)
    name = models.CharField(max_length=160, db_index=True)
    phone = models.CharField(max_length=40, blank=True)
    email = models.EmailField(blank=True)
    address = models.CharField(max_length=240, blank=True)
    company_name = models.CharField(max_length=160, blank=True)
    cnic = models.CharField(max_length=30, blank=True)
    ntn = models.CharField(max_length=30, blank=True)
    price_tier = models.CharField(max_length=20, choices=TIER_CHOICES, default=TIER_RETAIL)
    role = models.CharField(max_length=60, blank=True)
    opening_balance = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    is_active = models.BooleanField(default=True)
    notes = models.CharField(max_length=240, blank=True)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "Parties"

    def __str__(self):
        return f"{self.name} ({self.get_party_type_display()})"


class Sale(TimeStamped):
    STATUS_PAID = "paid"
    STATUS_PARTIAL = "partial"
    STATUS_CREDIT = "credit"
    STATUS_VOID = "void"
    STATUS_CHOICES = [
        (STATUS_PAID, "Paid"),
        (STATUS_PARTIAL, "Partial"),
        (STATUS_CREDIT, "Credit"),
        (STATUS_VOID, "Void"),
    ]

    invoice_no = models.CharField(max_length=40, unique=True)
    customer = models.ForeignKey(
        Party, on_delete=models.SET_NULL, related_name="sales", null=True, blank=True
    )
    cashier = models.ForeignKey(
        Party, on_delete=models.SET_NULL, related_name="handled_sales", null=True, blank=True
    )
    date = models.DateField(default=timezone.localdate, db_index=True)
    subtotal = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    discount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    tax_rate = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    tax = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    paid = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    change = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    payment_method = models.CharField(max_length=30, default="cash")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_PAID)
    notes = models.CharField(max_length=240, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.invoice_no

    @property
    def balance(self):
        return self.total - self.paid

    @property
    def profit(self):
        cost = sum((item.cost_price * item.quantity for item in self.items.all()), Decimal("0"))
        return (self.subtotal - self.discount) - cost


class SaleItem(models.Model):
    sale = models.ForeignKey(Sale, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="sale_items")
    batch = models.ForeignKey(Batch, on_delete=models.PROTECT, related_name="sale_items")
    quantity = models.PositiveIntegerField()
    unit_price = models.DecimalField(max_digits=12, decimal_places=2)
    cost_price = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    discount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    line_total = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    def __str__(self):
        return f"{self.sale.invoice_no} / {self.product.name}"


class Purchase(TimeStamped):
    invoice_no = models.CharField(max_length=40, unique=True)
    vendor = models.ForeignKey(Party, on_delete=models.PROTECT, related_name="purchases")
    date = models.DateField(default=timezone.localdate, db_index=True)
    subtotal = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    discount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    tax = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    paid = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    status = models.CharField(max_length=20, default="paid")
    notes = models.CharField(max_length=240, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.invoice_no

    @property
    def balance(self):
        return self.total - self.paid


class PurchaseItem(models.Model):
    purchase = models.ForeignKey(Purchase, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="purchase_items")
    batch_no = models.CharField(max_length=60)
    expiry = models.DateField()
    quantity = models.PositiveIntegerField()
    cost_price = models.DecimalField(max_digits=12, decimal_places=2)
    line_total = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    def __str__(self):
        return f"{self.purchase.invoice_no} / {self.product.name}"


class Payment(TimeStamped):
    party = models.ForeignKey(Party, on_delete=models.CASCADE, related_name="payments")
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    method = models.CharField(max_length=30, default="cash")
    date = models.DateField(default=timezone.localdate)
    reference = models.CharField(max_length=60, blank=True)
    note = models.CharField(max_length=240, blank=True)

    class Meta:
        ordering = ["-date", "-id"]

    def __str__(self):
        return f"{self.party.name} / {self.amount}"


class StockMovement(models.Model):
    TYPE_PURCHASE = "purchase"
    TYPE_SALE = "sale"
    TYPE_ADJUSTMENT = "adjustment"
    TYPE_OPENING = "opening"
    TYPE_CHOICES = [
        (TYPE_PURCHASE, "Purchase"),
        (TYPE_SALE, "Sale"),
        (TYPE_ADJUSTMENT, "Adjustment"),
        (TYPE_OPENING, "Opening"),
    ]

    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="movements")
    batch = models.ForeignKey(Batch, on_delete=models.CASCADE, related_name="movements")
    movement_type = models.CharField(max_length=20, choices=TYPE_CHOICES)
    quantity = models.IntegerField(help_text="Positive for stock in, negative for stock out")
    reference = models.CharField(max_length=60, blank=True)
    note = models.CharField(max_length=240, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class StoreSetting(TimeStamped):
    store_name = models.CharField(max_length=160, default="Al-Shifa Pharmacy")
    tagline = models.CharField(max_length=160, default="Trusted Healthcare Since 2009")
    address = models.CharField(max_length=240, default="12-B, Main Boulevard, Gulberg III, Lahore")
    phone = models.CharField(max_length=60, default="042-3577 8899")
    license_no = models.CharField(max_length=60, default="DRAP-PH-2024-1187")
    ntn = models.CharField(max_length=40, blank=True)
    tax_rate = models.DecimalField(max_digits=5, decimal_places=2, default=5)
    invoice_prefix = models.CharField(max_length=10, default="INV")
    currency = models.CharField(max_length=10, default="PKR")
    footer_note = models.CharField(
        max_length=240,
        default="Medicines once sold are only returnable within 24 hours with the original invoice.",
    )
    receipt_size = models.CharField(max_length=20, default="a4")

    class Meta:
        verbose_name = "Store setting"

    def __str__(self):
        return self.store_name

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj
