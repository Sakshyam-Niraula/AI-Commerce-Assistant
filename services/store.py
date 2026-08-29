import json
from pathlib import Path
from datetime import datetime, timedelta


BASE_DIR = Path(__file__).resolve().parent.parent
DATABASE_DIR = BASE_DIR / "database"


def load_json(filename):
    """Load data from a JSON file."""
    file_path = DATABASE_DIR / filename

    try:
        with open(file_path, "r", encoding="utf-8") as file:
            return json.load(file)
    except (FileNotFoundError, json.JSONDecodeError):
        return []


def save_json(filename, data):
    """Save data to a JSON file."""
    file_path = DATABASE_DIR / filename

    DATABASE_DIR.mkdir(parents=True, exist_ok=True)

    with open(file_path, "w", encoding="utf-8") as file:
        json.dump(
            data,
            file,
            indent=4,
            ensure_ascii=False
        )


def get_products():
    """Return all products."""
    return load_json("products.json")


def get_orders():
    """Return all orders."""
    return load_json("orders.json")


def get_store_info():
    """Return store information."""
    return load_json("store_info.json")


def search_products(query):
    """Search products by name, category, color, or description."""

    products = get_products()
    query = str(query).lower().strip()

    if not query:
        return products

    results = []

    for product in products:

        searchable_text = " ".join([
            str(product.get("name", "")),
            str(product.get("category", "")),
            str(product.get("description", "")),
            " ".join(
                map(
                    str,
                    product.get("colors", [])
                )
            ),
            " ".join(
                map(
                    str,
                    product.get("sizes", [])
                )
            )
        ]).lower()

        if query in searchable_text:
            results.append(product)

    return results


def get_order(order_id):
    """Find an order by order ID."""

    orders = get_orders()

    if not order_id:
        return None

    order_id = str(order_id).upper().strip()

    for order in orders:

        stored_order_id = str(
            order.get("order_id", "")
        ).upper().strip()

        if stored_order_id == order_id:
            return order

    return None


def generate_order_id():
    """Generate the next Klyro order ID."""

    orders = get_orders()

    highest_number = 0

    for order in orders:

        order_id = str(
            order.get("order_id", "")
        ).upper().strip()

        if order_id.startswith("KLYRO-"):

            try:
                number = int(
                    order_id.replace(
                        "KLYRO-",
                        ""
                    )
                )

                highest_number = max(
                    highest_number,
                    number
                )

            except ValueError:
                continue

    return f"KLYRO-{highest_number + 1:04d}"


def create_order(
    customer_name,
    phone,
    address,
    payment,
    items
):
    """Create and save a new customer order."""

    if not isinstance(items, list) or not items:
        raise ValueError("Your cart is empty.")

    products = get_products()
    orders = get_orders()

    order_id = generate_order_id()

    clean_items = []
    subtotal = 0

    # Validate every cart item against the product database
    for item in items:

        product_id = str(
            item.get("id", "")
        ).strip()

        quantity = int(
            item.get("quantity", 1)
        )

        if quantity <= 0:
            raise ValueError(
                "Invalid product quantity."
            )

        # Find the real product in the database
        product = None

        for database_product in products:

            if str(
                database_product.get("id", "")
            ).strip() == product_id:

                product = database_product
                break

        if product is None:
            raise ValueError(
                "One of the products in your cart "
                "could not be found."
            )

        # Use the database price, NOT the browser price
        price = float(
            product.get("price", 0)
        )

        stock = int(
            product.get("stock", 0)
        )

        if stock <= 0:
            raise ValueError(
                f"{product.get('name', 'Product')} "
                "is currently out of stock."
            )

        if quantity > stock:
            raise ValueError(
                f"Not enough stock available for "
                f"{product.get('name', 'Product')}."
            )

        item_total = price * quantity
        subtotal += item_total

        clean_items.append({
            "id": product_id,
            "name": product.get(
                "name",
                "Product"
            ),
            "price": price,
            "quantity": quantity
        })

    # Delivery fee
    delivery_fee = 100

    total = subtotal + delivery_fee

    # Estimated delivery: 3 days
    estimated_delivery_date = (
        datetime.now() + timedelta(days=3)
    ).strftime("%Y-%m-%d")

    order = {
        "order_id": order_id,

        "customer_name": str(
            customer_name
        ).strip(),

        "phone": str(
            phone
        ).strip(),

        "address": str(
            address
        ).strip(),

        "payment": str(
            payment
        ).strip(),

        "status": "Pending",

        "items": clean_items,

        "subtotal": subtotal,

        "delivery_fee": delivery_fee,

        "total": total,

        "estimated_delivery":
            estimated_delivery_date,

        "created_at":
            datetime.now().isoformat()
    }

    orders.append(order)

    save_json(
        "orders.json",
        orders
    )

    return order