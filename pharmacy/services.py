from datetime import date
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone

from .models import (
    Batch,
    Party,
    Payment,
    Product,
    Purchase,
    PurchaseItem,
    Sale,
    SaleItem,
    StockMovement,
    StoreSetting,
)


def money(value) -> Decimal:
    return Decimal(str(value or 0)).quantize(Decimal("0.01"))


def next_invoice_no(model, prefix: str) -> str:
    year = timezone.localdate().year
    stem = f"{prefix}-{year}-"
    last = model.objects.filter(invoice_no__startswith=stem).order_by("-id").first()
    sequence = 1
    if last:
        try:
            sequence = int(last.invoice_no.rsplit("-", 1)[-1]) + 1
        except (ValueError, IndexError):
            sequence = model.objects.filter(invoice_no__startswith=stem).count() + 1
    return f"{stem}{sequence:04d}"


def price_for(product: Product, customer: Party | None) -> Decimal:
    tier = customer.price_tier if customer else Party.TIER_RETAIL
    if tier == Party.TIER_TECHNICIAN and product.technician_price:
        return product.technician_price
    if tier == Party.TIER_WHOLESALE and product.wholesale_price:
        return product.wholesale_price
    return product.retail_price or product.mrp or product.purchase_rate


@transaction.atomic
def create_sale(payload: dict) -> Sale:
    items = payload.get("items") or []
    if not items:
        raise ValidationError("At least one item is required.")

    customer = None
    customer_id = payload.get("customer_id")
    if customer_id:
        customer = Party.objects.filter(
            pk=customer_id, party_type__in=[Party.TYPE_CUSTOMER, Party.TYPE_TECHNICIAN]
        ).first()
        if not customer:
            raise ValidationError("Customer not found.")

    cashier = None
    cashier_id = payload.get("cashier_id")
    if cashier_id:
        cashier = Party.objects.filter(pk=cashier_id, party_type=Party.TYPE_STAFF).first()

    setting = StoreSetting.get_solo()
    tax_rate = money(payload.get("tax_rate", setting.tax_rate))
    discount_total = money(payload.get("discount", 0))
    date = payload.get("date") or timezone.localdate()

    sale = Sale.objects.create(
        invoice_no=next_invoice_no(Sale, setting.invoice_prefix or "INV"),
        customer=customer,
        cashier=cashier,
        date=date,
        tax_rate=tax_rate,
        discount=discount_total,
        payment_method=payload.get("payment_method") or "cash",
        notes=payload.get("notes") or "",
    )

    subtotal = Decimal("0")
    for row in items:
        product = Product.objects.filter(pk=row.get("product_id")).first()
        if not product:
            raise ValidationError("Product not found.")
        batch = Batch.objects.select_for_update().filter(pk=row.get("batch_id"), product=product).first()
        if not batch:
            raise ValidationError(f"No batch selected for {product.name}.")
        if batch.expiry < timezone.localdate():
            raise ValidationError(
                f"Batch {batch.batch_no} of {product.name} has expired and cannot be sold."
            )
        quantity = int(row.get("quantity") or 0)
        if quantity <= 0:
            raise ValidationError(f"Quantity must be positive for {product.name}.")
        if batch.quantity < quantity:
            raise ValidationError(
                f"Only {batch.quantity} units available in batch {batch.batch_no} for {product.name}."
            )

        unit_price = money(row.get("unit_price") or price_for(product, customer))
        line_discount = money(row.get("discount") or 0)
        line_total = money(unit_price * quantity - line_discount)
        cost_price = money(batch.cost_price)
        subtotal += money(unit_price * quantity)

        SaleItem.objects.create(
            sale=sale,
            product=product,
            batch=batch,
            quantity=quantity,
            unit_price=unit_price,
            cost_price=cost_price,
            discount=line_discount,
            line_total=line_total,
        )

        batch.quantity -= quantity
        batch.save(update_fields=["quantity", "updated_at"])
        StockMovement.objects.create(
            product=product,
            batch=batch,
            movement_type=StockMovement.TYPE_SALE,
            quantity=-quantity,
            reference=sale.invoice_no,
            note=f"Sold to {customer.name if customer else 'Walk-in customer'}",
        )

    subtotal = money(subtotal)
    discount = money(discount_total)
    taxable = max(subtotal - discount, Decimal("0"))
    tax = money(taxable * tax_rate / Decimal("100"))
    total = money(taxable + tax)

    if sale.payment_method == "credit" and customer:
        paid = money(payload.get("paid", 0))
    else:
        paid = money(payload.get("paid", total))
        if paid <= 0:
            paid = total
    paid = min(paid, total)
    change = money(max(Decimal(str(payload.get("paid") or 0)) - total, Decimal("0")))
    if not customer:
        paid = total
        change = money(max(Decimal(str(payload.get("paid") or 0)) - total, Decimal("0")))
    if paid >= total:
        status = Sale.STATUS_PAID
    elif paid > 0:
        status = Sale.STATUS_PARTIAL
    else:
        status = Sale.STATUS_CREDIT

    sale.subtotal = subtotal
    sale.tax = tax
    sale.total = total
    sale.paid = paid
    sale.change = change
    sale.status = status
    sale.save()
    return sale


@transaction.atomic
def create_purchase(payload: dict) -> Purchase:
    items = payload.get("items") or []
    if not items:
        raise ValidationError("At least one item is required.")
    vendor = Party.objects.filter(pk=payload.get("vendor_id"), party_type=Party.TYPE_VENDOR).first()
    if not vendor:
        raise ValidationError("Vendor not found.")

    setting = StoreSetting.get_solo()
    purchase = Purchase.objects.create(
        invoice_no=next_invoice_no(Purchase, "PUR"),
        vendor=vendor,
        date=payload.get("date") or timezone.localdate(),
        notes=payload.get("notes") or "",
    )

    subtotal = Decimal("0")
    for row in items:
        product = Product.objects.filter(pk=row.get("product_id")).first()
        if not product:
            raise ValidationError("Product not found.")
        batch_no = (row.get("batch_no") or "").strip()
        expiry = row.get("expiry")
        if not batch_no or not expiry:
            raise ValidationError(f"Batch number and expiry are required for {product.name}.")
        try:
            expiry_date = date.fromisoformat(str(expiry))
        except ValueError as exc:
            raise ValidationError(f"Expiry for {product.name} must be a valid date.") from exc
        if expiry_date < timezone.localdate():
            raise ValidationError(f"Expiry for {product.name} cannot be in the past.")
        quantity = int(row.get("quantity") or 0)
        if quantity <= 0:
            raise ValidationError(f"Quantity must be positive for {product.name}.")
        cost_price = money(row.get("cost_price") or product.purchase_rate)
        line_total = money(cost_price * quantity)
        subtotal += line_total

        batch, created = Batch.objects.select_for_update().get_or_create(
            product=product,
            batch_no=batch_no,
            expiry=expiry_date,
            defaults={"quantity": 0, "cost_price": cost_price},
        )
        batch.quantity += quantity
        batch.cost_price = cost_price
        batch.save(update_fields=["quantity", "cost_price", "updated_at"])

        PurchaseItem.objects.create(
            purchase=purchase,
            product=product,
            batch_no=batch_no,
            expiry=expiry_date,
            quantity=quantity,
            cost_price=cost_price,
            line_total=line_total,
        )
        StockMovement.objects.create(
            product=product,
            batch=batch,
            movement_type=StockMovement.TYPE_PURCHASE,
            quantity=quantity,
            reference=purchase.invoice_no,
            note=f"Purchased from {vendor.name}",
        )

    subtotal = money(subtotal)
    discount = money(payload.get("discount", 0))
    tax = money(payload.get("tax", 0))
    total = money(subtotal - discount + tax)
    paid = money(payload.get("paid", total))
    paid = min(paid, total)
    purchase.subtotal = subtotal
    purchase.discount = discount
    purchase.tax = tax
    purchase.total = total
    purchase.paid = paid
    purchase.status = "paid" if paid >= total else ("partial" if paid > 0 else "credit")
    purchase.save()
    return purchase


def party_balance(party: Party) -> Decimal:
    if party.party_type in (Party.TYPE_CUSTOMER, Party.TYPE_TECHNICIAN):
        sales = Sale.objects.filter(customer=party).exclude(status=Sale.STATUS_VOID).aggregate(
            total=Sum("total"), paid=Sum("paid")
        )
        payments = Payment.objects.filter(party=party).aggregate(total=Sum("amount"))
        return money(
            (party.opening_balance or 0)
            + (sales["total"] or 0)
            - (sales["paid"] or 0)
            - (payments["total"] or 0)
        )
    purchases = Purchase.objects.filter(vendor=party).aggregate(total=Sum("total"), paid=Sum("paid"))
    payments = Payment.objects.filter(party=party).aggregate(total=Sum("amount"))
    return money(
        (party.opening_balance or 0)
        + (purchases["total"] or 0)
        - (purchases["paid"] or 0)
        - (payments["total"] or 0)
    )


def party_ledger(party: Party) -> list[dict]:
    entries: list[dict] = []
    is_customer_side = party.party_type in (Party.TYPE_CUSTOMER, Party.TYPE_TECHNICIAN)
    if party.opening_balance:
        entries.append(
            {
                "date": party.created_at.date().isoformat(),
                "type": "Opening",
                "reference": "",
                "description": "Opening balance",
                "debit": float(party.opening_balance) if is_customer_side else 0,
                "credit": 0 if is_customer_side else float(party.opening_balance),
                "sort": party.created_at.timestamp(),
            }
        )

    if party.party_type in (Party.TYPE_CUSTOMER, Party.TYPE_TECHNICIAN):
        for sale in Sale.objects.filter(customer=party).exclude(status=Sale.STATUS_VOID).order_by("date", "id"):
            entries.append(
                {
                    "date": sale.date.isoformat(),
                    "type": "Sale",
                    "reference": sale.invoice_no,
                    "description": f"Invoice {sale.invoice_no}",
                    "debit": float(sale.total),
                    "credit": 0,
                    "sort": sale.created_at.timestamp(),
                }
            )
            if sale.paid:
                entries.append(
                    {
                        "date": sale.date.isoformat(),
                        "type": "Payment",
                        "reference": sale.invoice_no,
                        "description": f"Paid at invoice ({sale.payment_method})",
                        "debit": 0,
                        "credit": float(sale.paid),
                        "sort": sale.created_at.timestamp() + 0.1,
                    }
                )
        for payment in Payment.objects.filter(party=party).order_by("date", "id"):
            entries.append(
                {
                    "date": payment.date.isoformat(),
                    "type": "Payment",
                    "reference": payment.reference,
                    "description": f"Payment received ({payment.method})",
                    "debit": 0,
                    "credit": float(payment.amount),
                    "sort": payment.created_at.timestamp(),
                }
            )
    else:
        for purchase in Purchase.objects.filter(vendor=party).order_by("date", "id"):
            entries.append(
                {
                    "date": purchase.date.isoformat(),
                    "type": "Purchase",
                    "reference": purchase.invoice_no,
                    "description": f"Purchase {purchase.invoice_no}",
                    "debit": 0,
                    "credit": float(purchase.total),
                    "sort": purchase.created_at.timestamp(),
                }
            )
            if purchase.paid:
                entries.append(
                    {
                        "date": purchase.date.isoformat(),
                        "type": "Payment",
                        "reference": purchase.invoice_no,
                        "description": "Paid at purchase",
                        "debit": float(purchase.paid),
                        "credit": 0,
                        "sort": purchase.created_at.timestamp() + 0.1,
                    }
                )
        for payment in Payment.objects.filter(party=party).order_by("date", "id"):
            entries.append(
                {
                    "date": payment.date.isoformat(),
                    "type": "Payment",
                    "reference": payment.reference,
                    "description": f"Payment made ({payment.method})",
                    "debit": float(payment.amount),
                    "credit": 0,
                    "sort": payment.created_at.timestamp(),
                }
            )

    entries.sort(key=lambda e: e["sort"])
    balance = Decimal("0")
    sign = 1 if is_customer_side else -1
    for entry in entries:
        balance += sign * (Decimal(str(entry["debit"])) - Decimal(str(entry["credit"])))
        entry["balance"] = float(money(balance))
        entry.pop("sort", None)
    return entries
