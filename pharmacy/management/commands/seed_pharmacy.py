import random
from datetime import timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from pharmacy.models import (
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
    StockMovement,
    StoreSetting,
    SubCategory,
)
from pharmacy.services import create_sale, next_invoice_no, party_balance


D = lambda value: Decimal(str(value))


COMPANIES = [
    ("GSK Pakistan", "GSK"),
    ("Getz Pharma", "Getz"),
    ("Hilton Pharma", "Hilton"),
    ("Abbott Pakistan", "Abbott"),
    ("Sanofi Pakistan", "Sanofi"),
    ("Martin Dow", "Martin Dow"),
    ("Searle Pakistan", "Searle"),
    ("Highnoon Laboratories", "Highnoon"),
]

CATEGORIES = {
    "Tablet": ["Painkiller", "Antibiotic", "Antacid", "Vitamin", "Cardiac", "Diabetic"],
    "Capsule": ["Antibiotic", "Antacid", "Vitamin", "Diabetic"],
    "Syrup": ["Cough & Cold", "Antacid", "Painkiller"],
    "Injection": ["Antibiotic", "Painkiller"],
    "Drops": ["Vitamin", "Cough & Cold"],
    "Ointment": ["Dermatology"],
    "Inhaler": ["Respiratory"],
    "Sachet": ["Rehydration"],
}

# name, generic, company, category, subcategory, strength, pack, unit,
# purchase, mrp, retail, technician, reorder, rack, prescription
PRODUCTS = [
    ("Panadol 500mg", "Paracetamol", "GSK", "Tablet", "Painkiller", "500mg", "10 x 10", "Tablet", 180, 220, 205, 195, 120, "A-01", False),
    ("Panadol Extra", "Paracetamol + Caffeine", "GSK", "Tablet", "Painkiller", "500mg + 65mg", "10 x 10", "Tablet", 260, 310, 295, 280, 90, "A-02", False),
    ("Augmentin 625mg", "Amoxicillin + Clavulanic Acid", "GSK", "Tablet", "Antibiotic", "625mg", "2 x 7", "Tablet", 780, 920, 880, 850, 60, "B-01", True),
    ("Calpol Syrup 120ml", "Paracetamol", "GSK", "Syrup", "Painkiller", "120ml", "Bottle", "Bottle", 145, 180, 170, 160, 50, "C-01", False),
    ("Risek 20mg", "Omeprazole", "Getz", "Capsule", "Antacid", "20mg", "2 x 14", "Capsule", 320, 390, 370, 355, 70, "B-03", False),
    ("Risek 40mg", "Omeprazole", "Getz", "Tablet", "Antacid", "40mg", "2 x 14", "Tablet", 480, 560, 535, 515, 45, "B-04", False),
    ("Cefspan 400mg", "Cefixime", "Getz", "Capsule", "Antibiotic", "400mg", "1 x 5", "Capsule", 540, 640, 610, 590, 40, "B-05", True),
    ("Velosef 500mg", "Cephradine", "Hilton", "Capsule", "Antibiotic", "500mg", "1 x 12", "Capsule", 620, 720, 690, 665, 40, "B-06", True),
    ("Amoxil 500mg", "Amoxicillin", "GSK", "Capsule", "Antibiotic", "500mg", "1 x 12", "Capsule", 380, 460, 440, 425, 50, "B-07", True),
    ("Flagyl 400mg", "Metronidazole", "Sanofi", "Tablet", "Antibiotic", "400mg", "2 x 10", "Tablet", 210, 260, 245, 235, 55, "B-08", True),
    ("Ponstan 500mg", "Mefenamic Acid", "Searle", "Tablet", "Painkiller", "500mg", "2 x 10", "Tablet", 230, 280, 265, 255, 45, "A-03", True),
    ("Disprin 300mg", "Aspirin", "Martin Dow", "Tablet", "Painkiller", "300mg", "10 x 10", "Tablet", 90, 120, 112, 105, 70, "A-04", False),
    ("Brufen 400mg", "Ibuprofen", "Abbott", "Tablet", "Painkiller", "400mg", "2 x 10", "Tablet", 180, 230, 215, 205, 55, "A-05", False),
    ("Glucophage 500mg", "Metformin", "Sanofi", "Tablet", "Diabetic", "500mg", "2 x 15", "Tablet", 320, 390, 370, 355, 80, "D-01", True),
    ("Glucophage 850mg", "Metformin", "Sanofi", "Tablet", "Diabetic", "850mg", "2 x 15", "Tablet", 410, 490, 465, 445, 60, "D-02", True),
    ("Concor 5mg", "Bisoprolol", "Highnoon", "Tablet", "Cardiac", "5mg", "2 x 14", "Tablet", 350, 430, 410, 395, 45, "D-03", True),
    ("Tenormin 50mg", "Atenolol", "GSK", "Tablet", "Cardiac", "50mg", "2 x 14", "Tablet", 280, 350, 330, 315, 40, "D-04", True),
    ("Zestril 10mg", "Lisinopril", "Searle", "Tablet", "Cardiac", "10mg", "2 x 14", "Tablet", 300, 370, 350, 335, 35, "D-05", True),
    ("Ventolin Inhaler", "Salbutamol", "GSK", "Inhaler", "Respiratory", "100mcg", "1 unit", "Inhaler", 620, 750, 715, 690, 25, "E-01", True),
    ("Seretide 250", "Fluticasone + Salmeterol", "GSK", "Inhaler", "Respiratory", "250mcg", "1 unit", "Inhaler", 1450, 1700, 1620, 1575, 18, "E-02", True),
    ("Cough Syrup 120ml", "Dextromethorphan", "Hilton", "Syrup", "Cough & Cold", "120ml", "Bottle", "Bottle", 160, 200, 190, 180, 35, "C-02", False),
    ("Hydryllin Syrup", "Diphenhydramine", "Searle", "Syrup", "Cough & Cold", "120ml", "Bottle", "Bottle", 150, 190, 180, 172, 30, "C-03", False),
    ("ORS Sachet", "Oral Rehydration Salts", "Getz", "Sachet", "Rehydration", "1 sachet", "Box of 10", "Sachet", 35, 50, 47, 45, 120, "F-01", False),
    ("Motilium 10mg", "Domperidone", "Abbott", "Tablet", "Antacid", "10mg", "2 x 10", "Tablet", 220, 280, 265, 255, 45, "B-09", False),
    ("Gaviscon Syrup 120ml", "Sodium Alginate", "Highnoon", "Syrup", "Antacid", "120ml", "Bottle", "Bottle", 260, 320, 305, 292, 35, "C-04", False),
    ("Neurobion Forte", "Vitamin B Complex", "Martin Dow", "Tablet", "Vitamin", "1 x 30", "Strip", "Tablet", 450, 540, 515, 500, 30, "G-01", False),
    ("Surbex Z", "Multivitamin", "Abbott", "Tablet", "Vitamin", "1 x 30", "Strip", "Tablet", 420, 510, 485, 470, 35, "G-02", False),
    ("Vitamin D3 2000IU", "Cholecalciferol", "Getz", "Capsule", "Vitamin", "2000IU", "1 x 30", "Capsule", 380, 470, 448, 435, 30, "G-03", False),
    ("Betnovate Cream 15g", "Betamethasone", "GSK", "Ointment", "Dermatology", "15g", "Tube", "Cream", 180, 230, 218, 210, 30, "H-01", True),
    ("Polyfax Ointment 20g", "Polymyxin B + Bacitracin", "Hilton", "Ointment", "Dermatology", "20g", "Tube", "Cream", 220, 280, 265, 255, 25, "H-02", True),
]

VENDORS = [
    ("Muller & Phipps Pakistan", "Muller & Phipps", "042-3555 1201", "0300-8451122", "Lahore"),
    ("Pharma Bureau (Pvt) Ltd", "Pharma Bureau", "021-3456 7788", "0321-8899001", "Karachi"),
    ("Medipak Distributors", "Medipak", "042-3588 4411", "0333-7788990", "Lahore"),
]

CUSTOMERS = [
    ("Ahmed Raza", "0300-1234567", "retail", "House 22, Johar Town, Lahore", 0),
    ("Fatima Khan", "0321-7654321", "retail", "Flat 4-B, Garden Town, Lahore", 1200),
    ("Muhammad Usman", "0333-4567890", "wholesale", "Shop 14, Hall Road, Lahore", 3500),
    ("Ayesha Siddiqui", "0345-9876543", "retail", "Model Town Link Road, Lahore", 0),
    ("Bilal Traders", "0301-2233445", "wholesale", "Akbari Mandi, Lahore", 0),
    ("Zainab Hospital", "042-35761234", "wholesale", "Shadman, Lahore", 0),
    ("Hamza Ali", "0312-6677889", "retail", "DHA Phase 5, Lahore", 0),
    ("Rehman Medical Store", "0308-4455667", "wholesale", "Township, Lahore", 0),
]

TECHNICIANS = [
    ("Kashif Mehmood", "0302-1122334", "CCTV & Network Technician", "Iqbal Town, Lahore"),
    ("Shahid Iqbal", "0313-5566778", "Camera Installation Specialist", "Wapda Town, Lahore"),
    ("Naveed Anjum", "0344-9988776", "Security Systems Technician", "Gulberg, Lahore"),
]

STAFF = [
    ("Dr. Salman Ahmed", "0300-1112223", "Owner / Pharmacist"),
    ("Mariam Bibi", "0322-3344556", "Cashier"),
    ("Abdul Rehman", "0331-7788991", "Store Manager"),
]


class Command(BaseCommand):
    help = "Seed a complete pharmacy demo dataset (resets all pharmacy tables)."

    @transaction.atomic
    def handle(self, *args, **options):
        random.seed(42)
        today = timezone.localdate()

        StockMovement.objects.all().delete()
        Payment.objects.all().delete()
        SaleItem.objects.all().delete()
        Sale.objects.all().delete()
        PurchaseItem.objects.all().delete()
        Purchase.objects.all().delete()
        Batch.objects.all().delete()
        Product.objects.all().delete()
        SubCategory.objects.all().delete()
        Category.objects.all().delete()
        Company.objects.all().delete()
        Party.objects.all().delete()
        StoreSetting.objects.all().delete()

        store = StoreSetting.objects.create(
            pk=1,
            store_name="Al-Shifa Pharmacy",
            tagline="Trusted Healthcare Since 2009",
            address="12-B, Main Boulevard, Gulberg III, Lahore",
            phone="042-3577 8899",
            license_no="DRAP-PH-2024-1187",
            ntn="4250189-7",
            tax_rate=D("5.00"),
            invoice_prefix="INV",
            footer_note="Medicines once sold are only returnable within 24 hours with the original invoice.",
        )

        User = get_user_model()
        demo_users = [
            ("owner", "owner@alshifa.demo", "Salman", "Ahmed", "owner123"),
            ("cashier", "cashier@alshifa.demo", "Mariam", "Bibi", "cashier123"),
        ]
        for username, email, first_name, last_name, password in demo_users:
            user, _ = User.objects.get_or_create(
                username=username,
                defaults={"email": email, "first_name": first_name, "last_name": last_name},
            )
            user.email = email
            user.first_name = first_name
            user.last_name = last_name
            user.is_active = True
            user.set_password(password)
            user.save()

        company_map = {}
        for name, short in COMPANIES:
            company_map[short] = Company.objects.create(name=name, short_name=short)

        sub_map = {}
        for category_name, subs in CATEGORIES.items():
            category = Category.objects.create(name=category_name)
            for sub_name in subs:
                sub_map[(category_name, sub_name)] = SubCategory.objects.create(
                    category=category, name=sub_name
                )

        products = []
        for index, row in enumerate(PRODUCTS):
            (
                name, generic, company, category, subcat, strength, pack, unit,
                purchase, mrp, retail, tech, reorder, rack, rx,
            ) = row
            product = Product.objects.create(
                name=name,
                generic_name=generic,
                company=company_map[company],
                category=Category.objects.get(name=category),
                subcategory=sub_map[(category, subcat)],
                strength=strength,
                pack_size=pack,
                unit=unit,
                barcode=f"89010{index:05d}",
                purchase_rate=D(purchase),
                mrp=D(mrp),
                retail_price=D(retail),
                technician_price=D(tech),
                wholesale_price=D(retail - 12),
                reorder_level=reorder,
                rack=rack,
                prescription_required=rx,
            )
            products.append(product)

            good_offsets = [420, 540, 690]
            short_offsets = [-18, 14, 42, 75]
            good_batch = Batch.objects.create(
                product=product,
                batch_no=f"PB-{index + 1:03d}-A",
                expiry=today + timedelta(days=good_offsets[index % len(good_offsets)]),
                quantity=random.randint(90, 380),
                cost_price=D(purchase),
            )
            short_batch = Batch.objects.create(
                product=product,
                batch_no=f"PB-{index + 1:03d}-B",
                expiry=today + timedelta(days=short_offsets[index % len(short_offsets)]),
                quantity=random.randint(8, 55),
                cost_price=D(purchase),
            )
            low_stock_levels = {2: 22, 9: 18, 15: 16, 20: 12, 27: 10}
            if index in low_stock_levels:
                good_batch.quantity = low_stock_levels[index]
                short_batch.quantity = 3
                good_batch.save(update_fields=["quantity"])
                short_batch.save(update_fields=["quantity"])
            for batch in (good_batch, short_batch):
                StockMovement.objects.create(
                    product=product,
                    batch=batch,
                    movement_type=StockMovement.TYPE_OPENING,
                    quantity=batch.quantity,
                    note="Opening stock",
                )

        vendors = []
        for name, company, phone, mobile, city in VENDORS:
            vendors.append(
                Party.objects.create(
                    party_type=Party.TYPE_VENDOR,
                    name=name,
                    company_name=company,
                    phone=f"{phone} / {mobile}",
                    address=city,
                    opening_balance=D(random.choice([0, 0, 12500, 24800])),
                )
            )

        customers = []
        for name, phone, tier, address, opening in CUSTOMERS:
            customers.append(
                Party.objects.create(
                    party_type=Party.TYPE_CUSTOMER,
                    name=name,
                    phone=phone,
                    address=address,
                    price_tier=tier,
                    opening_balance=D(opening),
                )
            )

        technicians = []
        for name, phone, role, address in TECHNICIANS:
            technicians.append(
                Party.objects.create(
                    party_type=Party.TYPE_TECHNICIAN,
                    name=name,
                    phone=phone,
                    role=role,
                    address=address,
                    price_tier=Party.TIER_TECHNICIAN,
                    notes="Technician price list applies on all purchases.",
                )
            )

        staff = []
        for name, phone, role in STAFF:
            staff.append(
                Party.objects.create(
                    party_type=Party.TYPE_STAFF,
                    name=name,
                    phone=phone,
                    role=role,
                )
            )

        # Purchase history (stock already seeded above, this is the buying record)
        for purchase_index in range(4):
            vendor = random.choice(vendors)
            date = today - timedelta(days=random.randint(2, 24))
            purchase = Purchase.objects.create(
                invoice_no=next_invoice_no(Purchase, "PUR"),
                vendor=vendor,
                date=date,
            )
            subtotal = Decimal("0")
            for product in random.sample(products, 4):
                quantity = random.randint(20, 90)
                batch = product.batches.first()
                line_total = D(product.purchase_rate) * quantity
                subtotal += line_total
                PurchaseItem.objects.create(
                    purchase=purchase,
                    product=product,
                    batch_no=batch.batch_no,
                    expiry=batch.expiry,
                    quantity=quantity,
                    cost_price=product.purchase_rate,
                    line_total=line_total,
                )
            discount = D(random.choice([0, 0, 250, 500]))
            total = subtotal - discount
            paid = total if purchase_index % 2 == 0 else total - D(random.choice([2000, 5000]))
            purchase.subtotal = subtotal
            purchase.discount = discount
            purchase.total = total
            purchase.paid = paid
            purchase.status = "paid" if paid >= total else "partial"
            purchase.save()

        # Sales for the last 30 days, using the real sale service
        cashiers = [staff[1], staff[2], staff[0]]
        payment_methods = ["cash", "cash", "card", "easypaisa", "jazzcash"]
        sales = []
        for day_offset in range(29, -1, -1):
            sale_date = today - timedelta(days=day_offset)
            invoice_count = random.randint(3, 5) if day_offset == 0 else random.randint(1, 3)
            for _ in range(invoice_count):
                customer = random.choice(customers + [None, None] + technicians)
                chosen = random.sample(products, random.randint(1, 4))
                items = []
                for product in chosen:
                    available = [
                        batch
                        for batch in product.batches.filter(quantity__gte=2, expiry__gte=today)
                        if batch.quantity >= 2
                    ]
                    if not available:
                        continue
                    batch = available[0]
                    quantity = random.randint(1, min(4, batch.quantity))
                    items.append(
                        {
                            "product_id": product.id,
                            "batch_id": batch.id,
                            "quantity": quantity,
                        }
                    )
                if not items:
                    continue
                method = random.choice(payment_methods)
                credit = customer is not None and random.random() < 0.28
                payload = {
                    "customer_id": customer.id if customer else None,
                    "cashier_id": random.choice(cashiers).id,
                    "date": sale_date,
                    "items": items,
                    "payment_method": "credit" if credit else method,
                    "notes": "",
                }
                if credit:
                    payload["payment_method"] = "credit"
                    payload["paid"] = random.choice([0, 0, 500, 1000])
                else:
                    payload["payment_method"] = method
                sale = create_sale(payload)
                sales.append(sale)

        # A few later payments against credit customers
        credit_parties = [s.customer for s in sales if s.customer and s.balance > 0]
        seen = set()
        for party in credit_parties:
            if party.id in seen or len(seen) >= 4:
                continue
            seen.add(party.id)
            amount = min(D(random.choice([500, 1000, 1500])), max(party_balance(party), D("0")))
            if amount <= 0:
                continue
            Payment.objects.create(
                party=party,
                amount=amount,
                method=random.choice(["cash", "easypaisa", "bank"]),
                date=today - timedelta(days=random.randint(0, 2)),
                reference="Part payment",
                note="Received against outstanding balance",
            )

        self.stdout.write(self.style.SUCCESS("Pharmacy demo data seeded."))
        self.stdout.write(
            f"  Store      : {store.store_name}\n"
            f"  Products   : {Product.objects.count()} across {Company.objects.count()} companies\n"
            f"  Batches    : {Batch.objects.count()}\n"
            f"  Parties    : {Party.objects.count()} (customers, vendors, technicians, staff)\n"
            f"  Purchases  : {Purchase.objects.count()}\n"
            f"  Sales      : {Sale.objects.count()} with {SaleItem.objects.count()} line items\n"
            f"  Payments   : {Payment.objects.count()}\n"
            f"  Stock value: PKR {sum((b.quantity * b.cost_price for b in Batch.objects.all()), D('0')):,.0f}\n"
            "  Login      : owner / owner123  |  cashier / cashier123"
        )
