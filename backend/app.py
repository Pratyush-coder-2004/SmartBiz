from flask import Flask, request, jsonify
from flask_cors import CORS
from supabase_client import supabase
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime, timedelta, timezone

app = Flask(__name__)

CORS(
    app,
    resources={
        r"/api/*": {
            "origins": [
                "http://localhost:5174",
                "http://127.0.0.1:5174",
                "https://smartbiz.pratyushdutta830.workers.dev",
                "https://smartbiz-o031.netlify.app",
                r"https://.*--smartbiz-o031\.netlify\.app",
            ],
            "allow_headers": ["Content-Type", "Authorization", "X-Business-Id"]
        }
    },
    supports_credentials=True
)


def get_business_id():
    biz_id = request.headers.get("X-Business-Id") or request.args.get("business_id")
    try:
        return int(biz_id)
    except (TypeError, ValueError):
        return None


def error_response(message, status=400):
    return jsonify({
        "success": False,
        "message": message
    }), status


def success_response(data, message="Success", status=200):
    return jsonify({
        "success": True,
        "message": message,
        "data": data
    }), status


def product_payload(data):
    mapping = {
        "name": "product_name",
        "product_name": "product_name",
        "sku": "barcode",
        "barcode": "barcode",
        "stock_quantity": "quantity",
        "stock": "quantity",
        "quantity": "quantity",
        "min_stock_level": "min_stock",
        "min_stock": "min_stock",
        "category_id": "category_id",
        "purchase_price": "purchase_price",
        "selling_price": "selling_price",
        "gst_rate": "gst_rate",
        "expiry_date": "expiry_date"
    }

    result = {}

    for frontend_key, database_key in mapping.items():
        if frontend_key in data:
            value = data[frontend_key]

            if frontend_key in ["name", "product_name"]:
                value = str(value).strip()

            if value == "":
                value = None

            result[database_key] = value

    return result


@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "success": True,
        "message": "SmartBiz Flask API is running!"
    })


@app.route("/api/health", methods=["GET"])
def health_check():
    try:
        supabase.table("categories").select("id").limit(1).execute()
        return success_response({
            "backend": "online",
            "database": "connected"
        }, "SmartBiz API is healthy")
    except Exception as error:
        return error_response(f"Database connection failed: {str(error)}", 503)


@app.route("/api/dashboard", methods=["GET"])
def dashboard():
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    try:
        products = (
            supabase.table("products")
            .select("id, quantity, min_stock, purchase_price, selling_price")
            .eq("business_id", biz_id)
            .execute()
            .data or []
        )

        customers = (
            supabase.table("customers")
            .select("id")
            .eq("business_id", biz_id)
            .execute()
            .data or []
        )

        total_stock = sum(int(p.get("quantity") or 0) for p in products)

        low_stock = sum(
            1 for p in products
            if int(p.get("quantity") or 0) <= int(p.get("min_stock") or 0)
        )

        inventory_cost = sum(
            float(p.get("purchase_price") or 0) * int(p.get("quantity") or 0)
            for p in products
        )

        return success_response({
            "total_products": len(products),
            "total_customers": len(customers),
            "total_stock": total_stock,
            "low_stock_products": low_stock,
            "inventory_cost": round(inventory_cost, 2)
        })

    except Exception as error:
        return error_response(str(error), 500)


# PRODUCTS
@app.route("/api/products", methods=["GET"])
def get_products():
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    try:
        response = (
            supabase.table("products")
            .select("*, categories(category_name)")
            .eq("business_id", biz_id)
            .order("id", desc=True)
            .execute()
        )

        products = []
        for item in response.data or []:
            product = dict(item)
            qty = int(product.get("quantity") or 0)
            product["name"] = product.get("product_name")
            product["sku"] = product.get("barcode")
            product["stock"] = qty
            product["stock_quantity"] = qty
            product["min_stock_level"] = product.get("min_stock")

            category = product.get("categories")
            if category:
                product["categories"] = {
                    **category,
                    "name": category.get("category_name")
                }

            products.append(product)

        return success_response(products)

    except Exception as error:
        return error_response(str(error), 500)


@app.route("/api/products", methods=["POST"])
def add_product():
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    data = request.get_json(silent=True)
    if not data:
        return error_response("Invalid JSON data")

    name = data.get("name") or data.get("product_name")
    if not name or not str(name).strip():
        return error_response("Product name is required")

    for field in ["purchase_price", "selling_price"]:
        if field not in data or data[field] in [None, ""]:
            return error_response(f"{field} is required")

    try:
        product_data = product_payload(data)
        product_data["business_id"] = biz_id
        product_data.setdefault("quantity", 0)
        product_data.setdefault("min_stock", 5)
        product_data.setdefault("gst_rate", 0)

        response = supabase.table("products").insert(product_data).execute()
        return success_response(response.data, "Product added successfully", 201)

    except Exception as error:
        return error_response(str(error), 400)


@app.route("/api/products/<int:product_id>", methods=["PUT"])
def update_product(product_id):
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    data = request.get_json(silent=True)
    if not data:
        return error_response("Invalid JSON data")

    try:
        update_data = product_payload(data)
        if not update_data:
            return error_response("No valid fields to update")

        response = (
            supabase.table("products")
            .update(update_data)
            .eq("id", product_id)
            .eq("business_id", biz_id)
            .execute()
        )

        if not response.data:
            return error_response("Product not found", 404)

        return success_response(response.data, "Product updated successfully")

    except Exception as error:
        return error_response(str(error), 400)


@app.route("/api/products/<int:product_id>", methods=["DELETE"])
def delete_product(product_id):
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    try:
        response = (
            supabase.table("products")
            .delete()
            .eq("id", product_id)
            .eq("business_id", biz_id)
            .execute()
        )

        if not response.data:
            return error_response("Product not found", 404)

        return success_response(response.data, "Product deleted successfully")

    except Exception as error:
        return error_response(str(error), 400)


# CATEGORIES
@app.route("/api/categories", methods=["GET"])
def get_categories():
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    try:
        response = (
            supabase.table("categories")
            .select("*")
            .eq("business_id", biz_id)
            .order("id", desc=True)
            .execute()
        )

        categories = []
        for item in response.data or []:
            category = dict(item)
            category["name"] = category.get("category_name")
            categories.append(category)

        return success_response(categories)

    except Exception as error:
        return error_response(str(error), 500)


@app.route("/api/categories", methods=["POST"])
def add_category():
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    data = request.get_json(silent=True)
    if not data:
        return error_response("Invalid JSON data")

    name = data.get("name") or data.get("category_name")
    if not name or not str(name).strip():
        return error_response("Category name is required")

    try:
        category_data = {
            "business_id": biz_id,
            "category_name": str(name).strip(),
            "description": data.get("description")
        }

        response = supabase.table("categories").insert(category_data).execute()
        return success_response(response.data, "Category added successfully", 201)

    except Exception as error:
        return error_response(str(error), 400)


@app.route("/api/categories/<int:category_id>", methods=["PUT"])
def update_category(category_id):
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    data = request.get_json(silent=True)
    if not data:
        return error_response("Invalid JSON data")

    name = data.get("name") or data.get("category_name")
    if not name or not str(name).strip():
        return error_response("Category name is required")

    try:
        update_data = {
            "category_name": str(name).strip(),
            "description": data.get("description")
        }

        response = (
            supabase.table("categories")
            .update(update_data)
            .eq("id", category_id)
            .eq("business_id", biz_id)
            .execute()
        )

        if not response.data:
            return error_response("Category not found", 404)

        return success_response(response.data, "Category updated successfully")

    except Exception as error:
        return error_response(str(error), 400)


@app.route("/api/categories/<int:category_id>", methods=["DELETE"])
def delete_category(category_id):
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    try:
        response = (
            supabase.table("categories")
            .delete()
            .eq("id", category_id)
            .eq("business_id", biz_id)
            .execute()
        )

        if not response.data:
            return error_response("Category not found", 404)

        return success_response(response.data, "Category deleted successfully")

    except Exception as error:
        return error_response(str(error), 400)


# INVENTORY
@app.route("/api/inventory", methods=["GET"])
def get_inventory():
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    try:
        response = (
            supabase.table("products")
            .select("*, categories(category_name)")
            .eq("business_id", biz_id)
            .order("id", desc=True)
            .execute()
        )
        inventory_items = []
        for item in response.data or []:
            product = dict(item)
            stock = int(product.get("quantity") or 0)
            min_stock = int(product.get("min_stock") or 5)
            product["name"] = product.get("product_name")
            product["category"] = (product.get("categories") or {}).get("category_name", "")
            product["stock"] = stock
            product["min_stock"] = min_stock
            product["is_low_stock"] = stock <= min_stock
            inventory_items.append(product)
        return success_response(inventory_items)
    except Exception as error:
        return error_response(str(error), 500)


@app.route("/api/inventory/<int:product_id>", methods=["PUT"])
def update_inventory_stock(product_id):
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    data = request.get_json(silent=True)
    if not data:
        return error_response("Invalid JSON data")

    try:
        update_data = {}
        if "stock" in data:
            update_data["quantity"] = max(0, int(data["stock"]))
        if "min_stock" in data:
            update_data["min_stock"] = max(0, int(data["min_stock"]))

        if not update_data:
            return error_response("No valid stock fields provided")

        response = (
            supabase.table("products")
            .update(update_data)
            .eq("id", product_id)
            .eq("business_id", biz_id)
            .execute()
        )
        return success_response(response.data, "Inventory updated successfully")
    except Exception as error:
        return error_response(str(error), 500)


# BILLING & INVOICES
@app.route("/api/invoices", methods=["GET"])
def get_invoices():
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    try:
        response = (
            supabase.table("invoices")
            .select("*")
            .eq("business_id", biz_id)
            .order("id", desc=True)
            .execute()
        )
        return success_response(response.data or [])
    except Exception as error:
        return error_response(str(error), 500)


@app.route("/api/invoices/<int:invoice_id>", methods=["GET"])
def get_invoice_details(invoice_id):
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    try:
        invoice_res = (
            supabase.table("invoices")
            .select("*")
            .eq("id", invoice_id)
            .eq("business_id", biz_id)
            .single()
            .execute()
        )
        items_res = (
            supabase.table("invoice_items")
            .select("*")
            .eq("invoice_id", invoice_id)
            .execute()
        )
        result = dict(invoice_res.data)
        result["items"] = items_res.data or []
        return success_response(result)
    except Exception as error:
        return error_response(str(error), 500)


@app.route("/api/invoices", methods=["POST"])
def create_invoice():
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    data = request.get_json(silent=True)
    if not data:
        return error_response("Invalid JSON data")

    items = data.get("items") or []
    if not items:
        return error_response("At least one product item is required")

    try:
        # 1. Verify stock availability within this business
        for item in items:
            product_id = item.get("product_id")
            qty = int(item.get("quantity") or 0)
            if qty <= 0:
                return error_response("Quantity must be greater than zero")

            prod_res = (
                supabase.table("products")
                .select("id, quantity, product_name")
                .eq("id", product_id)
                .eq("business_id", biz_id)
                .single()
                .execute()
            )
            product = prod_res.data
            current_stock = int(product.get("quantity") or 0)
            if current_stock < qty:
                p_name = product.get("product_name") or f"ID {product_id}"
                return error_response(f"Insufficient stock for {p_name} (Available: {current_stock})")

        # 2. Calculate Paid vs Due amount for Smart Khata
        total_amount = float(data.get("total_amount") or 0)
        payment_method = data.get("payment_method") or "Cash"

        if "paid_amount" in data and data["paid_amount"] not in [None, ""]:
            paid_amount = min(total_amount, max(0.0, float(data["paid_amount"])))
        elif payment_method.lower() in ["credit", "khata", "udhaar"]:
            paid_amount = 0.0
        else:
            paid_amount = total_amount

        due_amount = round(max(0.0, total_amount - paid_amount), 2)
        customer_id = data.get("customer_id") or None

        if due_amount > 0 and not customer_id:
            return error_response("Please select a registered customer for Credit / Partial payment")

        payment_status = "Paid" if due_amount == 0 else ("Partial" if paid_amount > 0 else "Unpaid")

        # 3. Insert main invoice record tagged with business_id
        invoice_payload = {
            "business_id": biz_id,
            "customer_id": customer_id,
            "customer_name": data.get("customer_name") or "Walk-in Customer",
            "subtotal": float(data.get("subtotal") or 0),
            "tax_amount": float(data.get("tax_amount") or 0),
            "discount": float(data.get("discount") or 0),
            "total_amount": total_amount,
            "paid_amount": paid_amount,
            "due_amount": due_amount,
            "payment_status": payment_status,
            "payment_method": payment_method,
        }
        inv_res = supabase.table("invoices").insert(invoice_payload).execute()
        created_invoice = inv_res.data[0]
        invoice_id = created_invoice["id"]

        # 4. Log credit entry in Smart Khata if due_amount > 0
        if due_amount > 0 and customer_id:
            cust_res = (
                supabase.table("customers")
                .select("total_due")
                .eq("id", customer_id)
                .eq("business_id", biz_id)
                .single()
                .execute()
            )
            current_due = float(cust_res.data.get("total_due") or 0)
            new_due = round(current_due + due_amount, 2)

            (
                supabase.table("customers")
                .update({"total_due": new_due})
                .eq("id", customer_id)
                .eq("business_id", biz_id)
                .execute()
            )

            supabase.table("khata_transactions").insert({
                "business_id": biz_id,
                "customer_id": customer_id,
                "invoice_id": invoice_id,
                "transaction_type": "CREDIT",
                "amount": due_amount,
                "payment_method": payment_method,
                "note": f"Invoice #{invoice_id} (Total: ₹{total_amount}, Paid: ₹{paid_amount})"
            }).execute()

        # 5. Insert invoice items & deduct product quantity
        for item in items:
            product_id = item.get("product_id")
            qty = int(item.get("quantity"))
            price = float(item.get("price") or 0)
            line_total = round(qty * price, 2)

            supabase.table("invoice_items").insert({
                "invoice_id": invoice_id,
                "product_id": product_id,
                "product_name": item.get("product_name"),
                "quantity": qty,
                "price": price,
                "total": line_total,
            }).execute()

            prod_res = (
                supabase.table("products")
                .select("quantity")
                .eq("id", product_id)
                .eq("business_id", biz_id)
                .single()
                .execute()
            )
            new_stock = max(0, int(prod_res.data.get("quantity") or 0) - qty)
            (
                supabase.table("products")
                .update({"quantity": new_stock})
                .eq("id", product_id)
                .eq("business_id", biz_id)
                .execute()
            )

        return success_response(created_invoice, "Invoice created successfully", 201)
    except Exception as error:
        return error_response(str(error), 500)


# SUPPLIERS
@app.route("/api/suppliers", methods=["GET"])
def get_suppliers():
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    try:
        response = (
            supabase.table("suppliers")
            .select("*")
            .eq("business_id", biz_id)
            .order("id", desc=True)
            .execute()
        )
        suppliers = []
        for item in response.data or []:
            supplier = dict(item)
            supplier["name"] = supplier.get("supplier_name") or supplier.get("name")
            suppliers.append(supplier)
        return success_response(suppliers)
    except Exception as error:
        return error_response(str(error), 500)


@app.route("/api/suppliers", methods=["POST"])
def add_supplier():
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    data = request.get_json(silent=True)
    if not data:
        return error_response("Invalid JSON data")

    name = data.get("name") or data.get("supplier_name")
    if not name or not str(name).strip():
        return error_response("Supplier name is required")

    try:
        supplier_data = {
            "business_id": biz_id,
            "supplier_name": str(name).strip(),
            "contact_person": data.get("contact_person"),
            "phone": data.get("phone"),
            "email": data.get("email"),
            "address": data.get("address"),
        }
        response = supabase.table("suppliers").insert(supplier_data).execute()
        return success_response(response.data, "Supplier added successfully", 201)
    except Exception as error:
        return error_response(str(error), 500)


@app.route("/api/suppliers/<int:supplier_id>", methods=["PUT"])
def update_supplier(supplier_id):
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    data = request.get_json(silent=True)
    if not data:
        return error_response("Invalid JSON data")

    name = data.get("name") or data.get("supplier_name")
    if not name or not str(name).strip():
        return error_response("Supplier name is required")

    try:
        supplier_data = {
            "supplier_name": str(name).strip(),
            "contact_person": data.get("contact_person"),
            "phone": data.get("phone"),
            "email": data.get("email"),
            "address": data.get("address"),
        }
        response = (
            supabase.table("suppliers")
            .update(supplier_data)
            .eq("id", supplier_id)
            .eq("business_id", biz_id)
            .execute()
        )
        return success_response(response.data, "Supplier updated successfully")
    except Exception as error:
        return error_response(str(error), 500)


@app.route("/api/suppliers/<int:supplier_id>", methods=["DELETE"])
def delete_supplier(supplier_id):
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    try:
        (
            supabase.table("suppliers")
            .delete()
            .eq("id", supplier_id)
            .eq("business_id", biz_id)
            .execute()
        )
        return success_response(None, "Supplier deleted successfully")
    except Exception as error:
        return error_response(str(error), 500)


# RULE-BASED AI BUSINESS ASSISTANT
@app.route("/api/ai-insights", methods=["GET"])
def get_ai_insights():
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    try:
        products = (
            supabase.table("products")
            .select("id, product_name, quantity, min_stock, purchase_price, selling_price")
            .eq("business_id", biz_id)
            .execute()
            .data or []
        )

        invoices = (
            supabase.table("invoices")
            .select("id, total_amount, created_at")
            .eq("business_id", biz_id)
            .order("id", desc=True)
            .execute()
            .data or []
        )

        now = datetime.now(timezone.utc)
        last_7_cutoff = now - timedelta(days=7)
        prev_14_cutoff = now - timedelta(days=14)
        last_15_cutoff = now - timedelta(days=15)

        recent_7_sales = 0.0
        prev_7_sales = 0.0
        recent_15_invoice_ids = []

        for inv in invoices:
            raw_date = inv.get("created_at")
            amount = float(inv.get("total_amount") or 0)
            if not raw_date:
                continue
            try:
                inv_dt = datetime.fromisoformat(raw_date.replace("Z", "+00:00"))
                if inv_dt.tzinfo is None:
                    inv_dt = inv_dt.replace(tzinfo=timezone.utc)
            except ValueError:
                continue

            if inv_dt >= last_7_cutoff:
                recent_7_sales += amount
            elif prev_14_cutoff <= inv_dt < last_7_cutoff:
                prev_7_sales += amount

            if inv_dt >= last_15_cutoff:
                recent_15_invoice_ids.append(inv["id"])

        # Fetch sold items for the last 15 days
        sold_qty_by_product = {}
        sold_rev_by_name = {}
        if recent_15_invoice_ids:
            items = (
                supabase.table("invoice_items")
                .select("product_id, product_name, quantity, total")
                .in_("invoice_id", recent_15_invoice_ids)
                .execute()
                .data or []
            )
            for item in items:
                pid = item.get("product_id")
                pname = item.get("product_name") or "Unknown"
                qty = int(item.get("quantity") or 0)
                rev = float(item.get("total") or 0)

                if pid is not None:
                    sold_qty_by_product[pid] = sold_qty_by_product.get(pid, 0) + qty
                sold_rev_by_name[pname] = sold_rev_by_name.get(pname, 0.0) + rev

        insights = []

        # 1. Sales Trend & Top Selling Product Insight
        if prev_7_sales > 0:
            growth_pct = round(((recent_7_sales - prev_7_sales) / prev_7_sales) * 100, 1)
            if growth_pct >= 0:
                sales_msg = f"Your sales increased by {growth_pct}% over the last 7 days (₹{round(recent_7_sales, 2)}) compared to the previous week."
                sales_type = "positive"
            else:
                sales_msg = f"Your sales decreased by {abs(growth_pct)}% over the last 7 days (₹{round(recent_7_sales, 2)}) compared to the previous week."
                sales_type = "warning"
        elif recent_7_sales > 0:
            sales_msg = f"Total sales in the last 7 days reached ₹{round(recent_7_sales, 2)}."
            sales_type = "positive"
        else:
            sales_msg = "No new invoices recorded in the last 7 days. Create a bill in POS Billing to start tracking trends."
            sales_type = "info"

        if sold_rev_by_name:
            top_product_name = max(sold_rev_by_name, key=sold_rev_by_name.get)
            sales_msg += f" Top-selling product: {top_product_name}."

        insights.append({
            "category": "Sales Insight",
            "type": sales_type,
            "title": "Sales Trend & Top Performer",
            "message": sales_msg
        })

        # 2. Low Stock & Reorder Suggestion
        low_stock_list = []
        for p in products:
            qty = int(p.get("quantity") or 0)
            min_s = int(p.get("min_stock") or 5)
            if qty <= min_s:
                recent_sold = sold_qty_by_product.get(p["id"], 0)
                suggested_order = max(min_s * 2, recent_sold * 2) - qty
                suggested_order = max(suggested_order, min_s)
                low_stock_list.append(
                    f"{p.get('product_name')} (Left: {qty}, Suggested order: ~{suggested_order} units)"
                )

        if low_stock_list:
            insights.append({
                "category": "Stock Recommendation",
                "type": "danger",
                "title": f"{len(low_stock_list)} Product(s) Running Low on Stock",
                "message": "Restock soon: " + ", ".join(low_stock_list[:3]) + ("..." if len(low_stock_list) > 3 else "")
            })
        else:
            insights.append({
                "category": "Stock Recommendation",
                "type": "positive",
                "title": "Inventory Stock Healthy",
                "message": "All products currently have sufficient stock levels."
            })

        # 3. Low Profit Margin Alert (< 15% margin)
        low_margin_products = []
        for p in products:
            cost = float(p.get("purchase_price") or 0)
            sell = float(p.get("selling_price") or 0)
            if sell > 0 and cost > 0:
                margin_pct = ((sell - cost) / sell) * 100
                if margin_pct < 15:
                    low_margin_products.append(f"{p.get('product_name')} ({round(margin_pct, 1)}% margin)")

        if low_margin_products:
            insights.append({
                "category": "Profit Analysis",
                "type": "warning",
                "title": "Low Profit Margin Alert",
                "message": "These products have less than 15% profit margin—review pricing or supplier cost: "
                           + ", ".join(low_margin_products[:3])
            })

        # 4. Slow-Moving / Unsold Products (in stock, 0 sales in last 15 days)
        slow_moving = [
            p.get("product_name")
            for p in products
            if int(p.get("quantity") or 0) > 0 and sold_qty_by_product.get(p["id"], 0) == 0
        ]

        if slow_moving:
            insights.append({
                "category": "Inventory Insight",
                "type": "info",
                "title": f"{len(slow_moving)} Slow-Moving Product(s)",
                "message": "No sales in the last 15 days (consider promotions or discounts): "
                           + ", ".join(slow_moving[:4])
            })

        return success_response(insights)
    except Exception as error:
        return error_response(str(error), 500)

# SMART KHATA (CUSTOMER CREDIT MANAGEMENT)
@app.route("/api/khata", methods=["GET"])
def get_khata_summary():
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    try:
        customers = (
            supabase.table("customers")
            .select("id, customer_name, phone, email, address, total_due")
            .eq("business_id", biz_id)
            .order("total_due", desc=True)
            .execute()
            .data or []
        )

        formatted = []
        total_receivable = 0.0
        customers_with_due = 0

        for c in customers:
            due = round(float(c.get("total_due") or 0), 2)
            total_receivable += due
            if due > 0:
                customers_with_due += 1
            formatted.append({
                "id": c["id"],
                "name": c.get("customer_name"),
                "phone": c.get("phone") or "",
                "email": c.get("email") or "",
                "address": c.get("address") or "",
                "total_due": due
            })

        return success_response({
            "total_receivable": round(total_receivable, 2),
            "customers_with_due": customers_with_due,
            "customers": formatted
        })
    except Exception as error:
        return error_response(str(error), 500)


@app.route("/api/khata/<int:customer_id>", methods=["GET"])
def get_customer_khata_ledger(customer_id):
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    try:
        customer = (
            supabase.table("customers")
            .select("id, customer_name, phone, total_due")
            .eq("id", customer_id)
            .eq("business_id", biz_id)
            .single()
            .execute()
            .data
        )
        transactions = (
            supabase.table("khata_transactions")
            .select("*")
            .eq("business_id", biz_id)
            .eq("customer_id", customer_id)
            .order("id", desc=True)
            .execute()
            .data or []
        )
        return success_response({
            "customer": {
                "id": customer["id"],
                "name": customer.get("customer_name"),
                "phone": customer.get("phone") or "",
                "total_due": round(float(customer.get("total_due") or 0), 2)
            },
            "transactions": transactions
        })
    except Exception as error:
        return error_response(str(error), 500)


@app.route("/api/khata/transactions", methods=["POST"])
def record_khata_transaction():
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    data = request.get_json(silent=True)
    if not data:
        return error_response("Invalid JSON data")

    customer_id = data.get("customer_id")
    tx_type = str(data.get("transaction_type") or "PAYMENT").upper()
    amount = float(data.get("amount") or 0)

    if not customer_id or amount <= 0:
        return error_response("Customer and valid positive amount are required")

    if tx_type not in ["CREDIT", "PAYMENT"]:
        return error_response("Transaction type must be CREDIT or PAYMENT")

    try:
        cust_res = (
            supabase.table("customers")
            .select("id, customer_name, total_due")
            .eq("id", customer_id)
            .eq("business_id", biz_id)
            .single()
            .execute()
        )
        current_due = float(cust_res.data.get("total_due") or 0)

        if tx_type == "PAYMENT":
            new_due = round(max(0.0, current_due - amount), 2)
        else:
            new_due = round(current_due + amount, 2)

        (
            supabase.table("customers")
            .update({"total_due": new_due})
            .eq("id", customer_id)
            .eq("business_id", biz_id)
            .execute()
        )

        tx_res = supabase.table("khata_transactions").insert({
            "business_id": biz_id,
            "customer_id": customer_id,
            "transaction_type": tx_type,
            "amount": amount,
            "payment_method": data.get("payment_method") or "Cash",
            "note": data.get("note") or ("Payment received" if tx_type == "PAYMENT" else "Manual credit entry")
        }).execute()

        return success_response({
            "transaction": tx_res.data[0],
            "new_total_due": new_due
        }, "Khata updated successfully", 201)
    except Exception as error:
        return error_response(str(error), 500)

# EXPIRY & BATCH ALERTS
@app.route("/api/expiry-alerts", methods=["GET"])
def get_expiry_alerts():
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    try:
        products = (
            supabase.table("products")
            .select("id, product_name, barcode, batch_number, quantity, purchase_price, selling_price, expiry_date")
            .eq("business_id", biz_id)
            .execute()
            .data or []
        )

        today = datetime.now(timezone.utc).date()
        expired = []
        urgent_7_days = []
        upcoming_30_days = []

        for p in products:
            raw_exp = p.get("expiry_date")
            qty = int(p.get("quantity") or 0)
            if not raw_exp or qty <= 0:
                continue

            try:
                exp_date = datetime.strptime(str(raw_exp)[:10], "%Y-%m-%d").date()
            except ValueError:
                continue

            days_left = (exp_date - today).days
            item_info = {
                "id": p["id"],
                "name": p.get("product_name"),
                "barcode": p.get("barcode") or "-",
                "batch_number": p.get("batch_number") or "-",
                "quantity": qty,
                "expiry_date": str(exp_date),
                "days_left": days_left,
                "at_risk_value": round(qty * float(p.get("purchase_price") or 0), 2)
            }

            if days_left < 0:
                item_info["status"] = "Expired"
                expired.append(item_info)
            elif days_left <= 7:
                item_info["status"] = "Expiring Soon (≤7d)"
                urgent_7_days.append(item_info)
            elif days_left <= 30:
                item_info["status"] = "Upcoming (≤30d)"
                upcoming_30_days.append(item_info)

        expired.sort(key=lambda x: x["days_left"])
        urgent_7_days.sort(key=lambda x: x["days_left"])
        upcoming_30_days.sort(key=lambda x: x["days_left"])

        return success_response({
            "expired_count": len(expired),
            "urgent_count": len(urgent_7_days),
            "upcoming_count": len(upcoming_30_days),
            "total_at_risk_value": round(
                sum(i["at_risk_value"] for i in expired + urgent_7_days), 2
            ),
            "items": expired + urgent_7_days + upcoming_30_days
        })
    except Exception as error:
        return error_response(str(error), 500)


# OPERATING EXPENSES
@app.route("/api/expenses", methods=["GET"])
def get_expenses():
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    try:
        res = (
            supabase.table("expenses")
            .select("*")
            .eq("business_id", biz_id)
            .order("expense_date", desc=True)
            .execute()
        )
        return success_response(res.data or [])
    except Exception as error:
        return error_response(str(error), 500)


@app.route("/api/expenses", methods=["POST"])
def add_expense():
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    data = request.get_json(silent=True)
    if not data:
        return error_response("Invalid JSON data")

    title = str(data.get("title") or "").strip()
    amount = float(data.get("amount") or 0)
    if not title or amount <= 0:
        return error_response("Expense title and positive amount are required")

    try:
        payload = {
            "business_id": biz_id,
            "title": title,
            "category": data.get("category") or "General",
            "amount": amount,
            "expense_date": data.get("expense_date") or str(datetime.now(timezone.utc).date()),
            "note": data.get("note") or ""
        }
        res = supabase.table("expenses").insert(payload).execute()
        return success_response(res.data[0], "Expense added successfully", 201)
    except Exception as error:
        return error_response(str(error), 500)


@app.route("/api/expenses/<int:expense_id>", methods=["DELETE"])
def delete_expense(expense_id):
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    try:
        supabase.table("expenses").delete().eq("id", expense_id).eq("business_id", biz_id).execute()
        return success_response(None, "Expense deleted")
    except Exception as error:
        return error_response(str(error), 500)


# PROFIT & LOSS ANALYTICS
@app.route("/api/profit-loss", methods=["GET"])
def get_profit_loss():
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")

    try:
        # 1. Fetch products to map purchase_price (COGS)
        products = (
            supabase.table("products")
            .select("id, product_name, purchase_price, selling_price")
            .eq("business_id", biz_id)
            .execute()
            .data or []
        )
        cost_map = {p["id"]: float(p.get("purchase_price") or 0) for p in products}

        # 2. Fetch invoices in date range
        inv_q = (
            supabase.table("invoices")
            .select("id, subtotal, tax_amount, discount, total_amount, created_at")
            .eq("business_id", biz_id)
        )
        if start_date:
            inv_q = inv_q.gte("created_at", f"{start_date}T00:00:00")
        if end_date:
            inv_q = inv_q.lte("created_at", f"{end_date}T23:59:59")
        invoices = inv_q.execute().data or []

        gross_billed = sum(float(i.get("total_amount") or 0) for i in invoices)
        gst_collected = sum(float(i.get("tax_amount") or 0) for i in invoices)
        discounts_given = sum(float(i.get("discount") or 0) for i in invoices)
        # Net Sales excludes GST (GST is a tax liability, not shop revenue)
        net_sales = round(gross_billed - gst_collected, 2)

        invoice_ids = [i["id"] for i in invoices]
        total_cogs = 0.0
        product_profit_map = {}

        if invoice_ids:
            items = (
                supabase.table("invoice_items")
                .select("product_id, product_name, quantity, price, total")
                .in_("invoice_id", invoice_ids)
                .execute()
                .data or []
            )
            for item in items:
                pid = item.get("product_id")
                pname = item.get("product_name") or "Unknown"
                qty = int(item.get("quantity") or 0)
                line_rev = float(item.get("total") or 0)
                unit_cost = cost_map.get(pid, 0.0)
                line_cost = round(unit_cost * qty, 2)
                line_profit = round(line_rev - line_cost, 2)

                total_cogs += line_cost

                if pname not in product_profit_map:
                    product_profit_map[pname] = {
                        "product_name": pname,
                        "qty_sold": 0,
                        "revenue": 0.0,
                        "cost": 0.0,
                        "profit": 0.0
                    }
                product_profit_map[pname]["qty_sold"] += qty
                product_profit_map[pname]["revenue"] = round(product_profit_map[pname]["revenue"] + line_rev, 2)
                product_profit_map[pname]["cost"] = round(product_profit_map[pname]["cost"] + line_cost, 2)
                product_profit_map[pname]["profit"] = round(product_profit_map[pname]["profit"] + line_profit, 2)

        # 3. Fetch Operating Expenses in date range
        exp_q = supabase.table("expenses").select("*").eq("business_id", biz_id)
        if start_date:
            exp_q = exp_q.gte("expense_date", start_date)
        if end_date:
            exp_q = exp_q.lte("expense_date", end_date)
        expenses = exp_q.execute().data or []
        total_expenses = round(sum(float(e.get("amount") or 0) for e in expenses), 2)

        gross_profit = round(net_sales - total_cogs, 2)
        net_profit = round(gross_profit - total_expenses, 2)
        profit_margin_pct = round((net_profit / net_sales) * 100, 1) if net_sales > 0 else 0.0

        product_profits = sorted(
            product_profit_map.values(),
            key=lambda x: x["profit"],
            reverse=True
        )

        return success_response({
            "gross_billed": round(gross_billed, 2),
            "gst_collected": round(gst_collected, 2),
            "discounts_given": round(discounts_given, 2),
            "net_sales": net_sales,
            "total_cogs": round(total_cogs, 2),
            "gross_profit": gross_profit,
            "total_expenses": total_expenses,
            "net_profit": net_profit,
            "profit_margin_pct": profit_margin_pct,
            "product_profits": product_profits,
            "expenses": expenses
        })
    except Exception as error:
        return error_response(str(error), 500)

# REPORTS
@app.route("/api/reports/summary", methods=["GET"])
def get_reports_summary():
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")

    try:
        inv_query = (
            supabase.table("invoices")
            .select("*")
            .eq("business_id", biz_id)
            .order("id", desc=True)
        )
        if start_date:
            inv_query = inv_query.gte("created_at", f"{start_date}T00:00:00")
        if end_date:
            inv_query = inv_query.lte("created_at", f"{end_date}T23:59:59")

        invoices = inv_query.execute().data or []
        invoice_ids = [inv["id"] for inv in invoices]

        total_revenue = sum(float(inv.get("total_amount") or 0) for inv in invoices)
        total_tax = sum(float(inv.get("tax_amount") or 0) for inv in invoices)
        total_discount = sum(float(inv.get("discount") or 0) for inv in invoices)
        total_invoices = len(invoices)

        payment_breakdown = {}
        for inv in invoices:
            method = inv.get("payment_method") or "Cash"
            payment_breakdown[method] = round(
                payment_breakdown.get(method, 0) + float(inv.get("total_amount") or 0),
                2,
            )

        top_products_map = {}
        if invoice_ids:
            items_res = (
                supabase.table("invoice_items")
                .select("*")
                .in_("invoice_id", invoice_ids)
                .execute()
            )
            for item in items_res.data or []:
                p_name = item.get("product_name") or "Unknown Product"
                qty = int(item.get("quantity") or 0)
                rev = float(item.get("total") or 0)
                if p_name not in top_products_map:
                    top_products_map[p_name] = {
                        "product_name": p_name,
                        "total_qty": 0,
                        "total_revenue": 0.0,
                    }
                top_products_map[p_name]["total_qty"] += qty
                top_products_map[p_name]["total_revenue"] = round(
                    top_products_map[p_name]["total_revenue"] + rev, 2
                )

        top_products = sorted(
            top_products_map.values(),
            key=lambda x: x["total_revenue"],
            reverse=True,
        )[:10]

        products = (
            supabase.table("products")
            .select("*")
            .eq("business_id", biz_id)
            .execute()
            .data or []
        )
        inventory_purchase_value = 0.0
        inventory_retail_value = 0.0
        low_stock_items = []

        for p in products:
            stock = int(p.get("quantity") or 0)
            min_stock = int(p.get("min_stock") or 5)
            p_price = float(p.get("purchase_price") or 0)
            s_price = float(p.get("selling_price") or 0)

            inventory_purchase_value += stock * p_price
            inventory_retail_value += stock * s_price

            if stock <= min_stock:
                low_stock_items.append({
                    "id": p.get("id"),
                    "name": p.get("product_name"),
                    "stock": stock,
                    "min_stock": min_stock,
                })

        return success_response({
            "total_revenue": round(total_revenue, 2),
            "total_tax": round(total_tax, 2),
            "total_discount": round(total_discount, 2),
            "total_invoices": total_invoices,
            "payment_breakdown": payment_breakdown,
            "top_products": top_products,
            "inventory_purchase_value": round(inventory_purchase_value, 2),
            "inventory_retail_value": round(inventory_retail_value, 2),
            "low_stock_items": low_stock_items,
            "recent_invoices": invoices[:15],
        })
    except Exception as error:
        return error_response(str(error), 500)


# SETTINGS
@app.route("/api/settings", methods=["GET"])
def get_settings():
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    try:
        response = (
            supabase.table("settings")
            .select("*")
            .eq("business_id", biz_id)
            .execute()
        )
        if response.data:
            return success_response(response.data[0])
        return success_response({
            "business_id": biz_id,
            "business_name": "SmartBiz",
            "tagline": "Business Management System",
            "phone": "",
            "email": "",
            "address": "",
            "tax_number": "",
            "default_tax_rate": 0,
            "invoice_footer": "Thank you for your business!",
        })
    except Exception as error:
        return error_response(str(error), 500)


@app.route("/api/settings", methods=["PUT"])
def update_settings():
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    data = request.get_json(silent=True)
    if not data:
        return error_response("Invalid JSON data")

    business_name = str(data.get("business_name") or "").strip()
    if not business_name:
        return error_response("Business name is required")

    try:
        existing = (
            supabase.table("settings")
            .select("id")
            .eq("business_id", biz_id)
            .execute()
        )

        settings_payload = {
            "business_id": biz_id,
            "business_name": business_name,
            "tagline": data.get("tagline") or "",
            "phone": data.get("phone") or "",
            "email": data.get("email") or "",
            "address": data.get("address") or "",
            "tax_number": data.get("tax_number") or "",
            "default_tax_rate": float(data.get("default_tax_rate") or 0),
            "invoice_footer": data.get("invoice_footer") or "",
        }

        if existing.data:
            response = (
                supabase.table("settings")
                .update(settings_payload)
                .eq("business_id", biz_id)
                .execute()
            )
        else:
            settings_payload["id"] = biz_id
            response = supabase.table("settings").insert(settings_payload).execute()

        updated = response.data[0] if response.data else settings_payload
        return success_response(updated, "Settings saved successfully")
    except Exception as error:
        return error_response(str(error), 500)


# AUTH (REGISTER & LOGIN)
@app.route("/api/register", methods=["POST"])
def register_user():
    data = request.get_json(silent=True)
    if not data:
        return error_response("Invalid JSON data")

    name = str(data.get("name") or "").strip()
    email = str(data.get("email") or "").strip().lower()
    password = str(data.get("password") or "").strip()
    requested_role = str(data.get("role") or "Administrator").strip()
    assigned_role = requested_role if requested_role in ["Administrator", "Staff"] else "Administrator"

    if not name or not email or not password:
        return error_response("Full name, email, and password are required")

    if len(password) < 6:
        return error_response("Password must be at least 6 characters long")

    try:
        existing = (
            supabase.table("users")
            .select("id")
            .eq("email", email)
            .execute()
        )
        if existing.data:
            return error_response("An account with this email already exists", 409)

        hashed_password = generate_password_hash(password)
        new_user = {
            "name": name,
            "email": email,
            "password": hashed_password,
            "role": assigned_role,
        }
        response = supabase.table("users").insert(new_user).execute()
        created = response.data[0]

        # Give each new signup its own isolated business_id
        supabase.table("users").update({"business_id": created["id"]}).eq("id", created["id"]).execute()

        user_info = {
            "id": created["id"],
            "name": created["name"],
            "email": created["email"],
            "role": created.get("role") or assigned_role,
            "business_id": created["id"],
        }
        return success_response(user_info, "Account created successfully", 201)
    except Exception as error:
        return error_response(str(error), 500)


@app.route("/api/login", methods=["POST"])
def login_user():
    data = request.get_json(silent=True)
    if not data:
        return error_response("Invalid JSON data")

    email = str(data.get("email") or "").strip().lower()
    password = str(data.get("password") or "").strip()

    if not email or not password:
        return error_response("Email and password are required")

    try:
        response = (
            supabase.table("users")
            .select("id, name, email, role, password, business_id")
            .eq("email", email)
            .execute()
        )
        users = response.data or []
        if not users or not check_password_hash(users[0].get("password", ""), password):
            return error_response("Invalid email or password", 401)

        biz_id = users[0].get("business_id") or users[0]["id"]
        user_info = {
            "id": users[0]["id"],
            "name": users[0]["name"],
            "email": users[0]["email"],
            "role": users[0].get("role") or "Administrator",
            "business_id": biz_id,
        }
        return success_response(user_info, "Login successful")
    except Exception as error:
        return error_response(str(error), 500)


# USER MANAGEMENT (ADMIN - ONLY SHOWS USERS IN SAME BUSINESS)
@app.route("/api/users", methods=["GET"])
def get_all_users():
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    try:
        response = (
            supabase.table("users")
            .select("id, name, email, role, created_at")
            .eq("business_id", biz_id)
            .order("id", desc=False)
            .execute()
        )
        return success_response(response.data or [])
    except Exception as error:
        return error_response(str(error), 500)


@app.route("/api/users/<int:user_id>/role", methods=["PUT"])
def update_user_role(user_id):
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    data = request.get_json(silent=True)
    if not data:
        return error_response("Invalid JSON data")

    new_role = str(data.get("role") or "").strip()
    if new_role not in ["Administrator", "Staff"]:
        return error_response("Role must be Administrator or Staff")

    try:
        response = (
            supabase.table("users")
            .update({"role": new_role})
            .eq("id", user_id)
            .eq("business_id", biz_id)
            .execute()
        )
        return success_response(response.data, "User role updated successfully")
    except Exception as error:
        return error_response(str(error), 500)


@app.route("/api/users/<int:user_id>", methods=["DELETE"])
def delete_user(user_id):
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    try:
        (
            supabase.table("users")
            .delete()
            .eq("id", user_id)
            .eq("business_id", biz_id)
            .execute()
        )
        return success_response(None, "User deleted successfully")
    except Exception as error:
        return error_response(str(error), 500)


# CUSTOMERS
@app.route("/api/customers", methods=["GET"])
def get_customers():
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    try:
        response = (
            supabase.table("customers")
            .select("*")
            .eq("business_id", biz_id)
            .order("id", desc=True)
            .execute()
        )
        customers = []
        for item in response.data or []:
            customer = dict(item)
            customer["name"] = customer.get("customer_name")
            customers.append(customer)
        return success_response(customers)
    except Exception as error:
        return error_response(str(error), 500)


@app.route("/api/customers", methods=["POST"])
def add_customer():
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    data = request.get_json(silent=True)
    if not data:
        return error_response("Invalid JSON data")

    name = data.get("name") or data.get("customer_name")
    if not name or not str(name).strip():
        return error_response("Customer name is required")

    try:
        customer_data = {
            "business_id": biz_id,
            "customer_name": str(name).strip(),
            "phone": data.get("phone"),
            "email": data.get("email"),
            "address": data.get("address"),
        }
        response = supabase.table("customers").insert(customer_data).execute()
        return success_response(response.data, "Customer added successfully", 201)
    except Exception as error:
        return error_response(str(error), 500)


@app.route("/api/customers/<int:customer_id>", methods=["PUT"])
def update_customer(customer_id):
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    data = request.get_json(silent=True)
    if not data:
        return error_response("Invalid JSON data")

    name = data.get("name") or data.get("customer_name")
    if not name or not str(name).strip():
        return error_response("Customer name is required")

    try:
        customer_data = {
            "customer_name": str(name).strip(),
            "phone": data.get("phone"),
            "email": data.get("email"),
            "address": data.get("address"),
        }
        response = (
            supabase.table("customers")
            .update(customer_data)
            .eq("id", customer_id)
            .eq("business_id", biz_id)
            .execute()
        )
        return success_response(response.data, "Customer updated successfully")
    except Exception as error:
        return error_response(str(error), 500)


@app.route("/api/customers/<int:customer_id>", methods=["DELETE"])
def delete_customer(customer_id):
    biz_id = get_business_id()
    if not biz_id:
        return error_response("Missing business_id", 401)

    try:
        (
            supabase.table("customers")
            .delete()
            .eq("id", customer_id)
            .eq("business_id", biz_id)
            .execute()
        )
        return success_response(None, "Customer deleted successfully")
    except Exception as error:
        return error_response(str(error), 500)


@app.errorhandler(404)
def not_found(error):
    return error_response("API endpoint not found", 404)


@app.errorhandler(500)
def internal_error(error):
    return error_response("Internal server error", 500)


if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True
    )