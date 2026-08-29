from flask import (
    Flask,
    render_template,
    request,
    jsonify
)

from services.ai import ask_ai
from services.store import create_order


app = Flask(__name__)


# ============================================================
# HOME
# ============================================================

@app.route("/")
def home():

    return render_template(
        "index.html"
    )


# ============================================================
# CHAT
# ============================================================

@app.route(
    "/chat",
    methods=["POST"]
)
def chat():

    data = request.get_json()

    if not data or "message" not in data:

        return jsonify({
            "error":
                "No message was provided."
        }), 400

    user_message = str(
        data["message"]
    ).strip()

    if not user_message:

        return jsonify({
            "error":
                "Please enter a message."
        }), 400

    try:

        result = ask_ai(
            user_message
        )

        return jsonify({

            "response":
                result["response"],

            "products":
                result["products"]

        })

    except Exception as error:

        print(
            "SERVER ERROR:",
            error
        )

        return jsonify({
            "error":
                "Something went wrong."
        }), 500


# ============================================================
# CREATE ORDER
# ============================================================

@app.route(
    "/order",
    methods=["POST"]
)
def create_new_order():

    data = request.get_json()

    if not data:

        return jsonify({
            "error":
                "No order data was provided."
        }), 400

    customer = data.get(
        "customer",
        {}
    )

    items = data.get(
        "items",
        []
    )

    name = str(
        customer.get(
            "name",
            ""
        )
    ).strip()

    phone = str(
        customer.get(
            "phone",
            ""
        )
    ).strip()

    address = str(
        customer.get(
            "address",
            ""
        )
    ).strip()

    payment = str(
        data.get(
            "payment",
            "Cash on Delivery"
        )
    ).strip()

    if not name:

        return jsonify({
            "error":
                "Customer name is required."
        }), 400

    if not phone:

        return jsonify({
            "error":
                "Phone number is required."
        }), 400

    if not address:

        return jsonify({
            "error":
                "Delivery address is required."
        }), 400

    if (
        not items
        or not isinstance(items, list)
    ):

        return jsonify({
            "error":
                "Your cart is empty."
        }), 400

    try:

        order = create_order(

            customer_name=name,

            phone=phone,

            address=address,

            payment=payment,

            items=items
        )

        return jsonify({

            "success":
                True,

            "message":
                "Order placed successfully.",

            "order":
                order

        })

    except ValueError as error:

        return jsonify({

            "error":
                str(error)

        }), 400

    except Exception as error:

        print(
            "ORDER ERROR:",
            error
        )

        return jsonify({

            "error":
                "Unable to create the order."

        }), 500


# ============================================================
# RUN SERVER
# ============================================================

if __name__ == "__main__":

    app.run(
        debug=True
    )