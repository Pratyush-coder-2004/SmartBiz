from flask import Blueprint, request, jsonify
from supabase_client import supabase

products_bp = Blueprint("products", __name__)


@products_bp.route("/api/products", methods=["GET"])
def get_products():

    try:
        response = supabase.table("products") \
            .select("*") \
            .order("id", desc=True) \
            .execute()

        return jsonify({
            "success": True,
            "products": response.data
        }), 200

    except Exception as e:

        return jsonify({
            "success": False,
            "message": str(e)
        }), 500


@products_bp.route("/api/products", methods=["POST"])
def add_product():

    data = request.get_json(silent=True) or {}

    required_fields = [
        "product_name",
        "selling_price"
    ]

    for field in required_fields:
        if field not in data or data[field] in (None, ""):
            return jsonify({
                "success": False,
                "message": f"{field} is required"
            }), 400

    try:
        selling_price = float(data["selling_price"])
        purchase_price = float(data.get("purchase_price", 0))
        quantity = int(data.get("quantity", 0))
        min_stock = int(data.get("min_stock", 5))
        gst_rate = float(data.get("gst_rate", 0))

        if selling_price < 0 or purchase_price < 0:
            raise ValueError("Prices cannot be negative")

        if quantity < 0 or min_stock < 0:
            raise ValueError("Stock cannot be negative")

        if not 0 <= gst_rate <= 100:
            raise ValueError("Invalid GST rate")

        product = {
            "product_name": data["product_name"].strip(),
            "selling_price": selling_price,
            "purchase_price": purchase_price,
            "quantity": quantity,
            "min_stock": min_stock,
            "gst_rate": gst_rate,
            "barcode": data.get("barcode") or None,
            "category_id": data.get("category_id") or None
        }

        response = supabase.table("products") \
            .insert(product) \
            .execute()

        return jsonify({
            "success": True,
            "message": "Product added successfully",
            "product": response.data
        }), 201

    except (ValueError, TypeError):
        return jsonify({
            "success": False,
            "message": "Please enter valid product information"
        }), 400

    except Exception as e:
        return jsonify({
            "success": False,
            "message": str(e)
        }), 500


@products_bp.route("/api/products/<int:product_id>", methods=["PUT"])
def update_product(product_id):

    data = request.get_json(silent=True) or {}

    allowed_fields = [
        "product_name",
        "selling_price",
        "purchase_price",
        "quantity",
        "min_stock",
        "gst_rate",
        "barcode",
        "category_id"
    ]

    updates = {
        key: value
        for key, value in data.items()
        if key in allowed_fields
    }

    if not updates:
        return jsonify({
            "success": False,
            "message": "No valid fields provided"
        }), 400

    try:
        if "product_name" in updates:
            if not isinstance(updates["product_name"], str) or not updates["product_name"].strip():
                raise ValueError("Invalid product name")

            updates["product_name"] = updates["product_name"].strip()

        for field in ["selling_price", "purchase_price", "gst_rate"]:
            if field in updates:
                updates[field] = float(updates[field])

                if updates[field] < 0:
                    raise ValueError(f"{field} cannot be negative")

        for field in ["quantity", "min_stock"]:
            if field in updates:
                updates[field] = int(updates[field])

                if updates[field] < 0:
                    raise ValueError(f"{field} cannot be negative")

        if "gst_rate" in updates and updates["gst_rate"] > 100:
            raise ValueError("Invalid GST rate")

        response = supabase.table("products") \
            .update(updates) \
            .eq("id", product_id) \
            .execute()

        if not response.data:
            return jsonify({
                "success": False,
                "message": "Product not found"
            }), 404

        return jsonify({
            "success": True,
            "message": "Product updated successfully",
            "product": response.data
        }), 200

    except (ValueError, TypeError):
        return jsonify({
            "success": False,
            "message": "Invalid product information"
        }), 400

    except Exception as e:
        return jsonify({
            "success": False,
            "message": str(e)
        }), 500


@products_bp.route("/api/products/<int:product_id>", methods=["DELETE"])
def delete_product(product_id):

    try:
        response = supabase.table("products") \
            .delete() \
            .eq("id", product_id) \
            .execute()

        if not response.data:
            return jsonify({
                "success": False,
                "message": "Product not found"
            }), 404

        return jsonify({
            "success": True,
            "message": "Product deleted successfully"
        }), 200

    except Exception as e:
        return jsonify({
            "success": False,
            "message": "Unable to delete product. It may be used in existing sales."
        }), 400