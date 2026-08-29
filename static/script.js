const messageInput = document.getElementById("messageInput");
const chatMessages = document.getElementById("chatMessages");
const sendButton = document.getElementById("sendButton");

let cart = [];

/* ============================================================
   SEND MESSAGE
   ============================================================ */

async function sendMessage() {
    const message = messageInput.value.trim();

    if (!message) {
        return;
    }

    addMessage(message, "user");

    messageInput.value = "";
    messageInput.style.height = "auto";
    sendButton.disabled = true;

    showTyping();

    try {
        const response = await fetch("/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                message: message
            })
        });

        const data = await response.json();

        removeTyping();

        if (!response.ok) {
            throw new Error(data.error || "Request failed.");
        }

        addMessage(
            data.response || "I couldn't generate a response.",
            "assistant",
            Array.isArray(data.products) ? data.products : []
        );

    } catch (error) {
        removeTyping();

        console.error("Chat error:", error);

        addMessage(
            "Sorry, I'm having trouble responding right now. Please try again.",
            "assistant"
        );

    } finally {
        sendButton.disabled = false;
        messageInput.focus();
    }
}


/* ============================================================
   ADD MESSAGE
   ============================================================ */

function addMessage(message, sender, products = []) {
    const messageDiv = document.createElement("div");

    messageDiv.className =
        sender === "user"
            ? "message user-message"
            : "message assistant-message";

    if (sender === "user") {
        messageDiv.innerHTML = `
            <div class="bubble">
                ${escapeHtml(message)}
            </div>
        `;
    } else {
        messageDiv.innerHTML = `
            <div class="avatar">K</div>

            <div class="assistant-content">
                <div class="bubble">
                    ${formatAIResponse(message)}
                </div>

                ${createProductCards(products)}
            </div>
        `;
    }

    chatMessages.appendChild(messageDiv);

    scrollToBottom();
}


/* ============================================================
   PRODUCT CARDS
   ============================================================ */

function createProductCards(products) {
    if (!Array.isArray(products) || products.length === 0) {
        return "";
    }

    let html = `
        <div class="product-cards">
    `;

    products.forEach((product) => {
        const id = product.id ?? "";
        const name = product.name ?? "Product";
        const category = product.category ?? "Other";
        const price = Number(product.price) || 0;
        const stock = Number(product.stock) || 0;

        const colors = Array.isArray(product.colors)
            ? product.colors
            : [];

        const colorsText = colors
            .map((color) => escapeHtml(String(color)))
            .join(" • ");

        /*
         * Store the product safely in a data attribute.
         * This avoids breaking the JavaScript when product
         * names contain quotes or special characters.
         */

        const productData = encodeURIComponent(
            JSON.stringify(product)
        );

        html += `
            <div class="product-card">

                <div class="product-placeholder">
                    ${getProductEmoji(category)}
                </div>

                <div class="product-info">

                    <div class="product-category">
                        ${escapeHtml(category)}
                    </div>

                    <h3 class="product-name">
                        ${escapeHtml(name)}
                    </h3>

                    <div class="product-price">
                        Rs. ${price.toLocaleString()}
                    </div>

                    <div class="product-details">
                        ${colorsText || "Multiple options available"}
                    </div>

                    <div class="product-stock">
                        ${
                            stock > 0
                                ? `${stock} available`
                                : "Out of Stock"
                        }
                    </div>

                    <button
                        class="add-cart-button"
                        type="button"
                        data-product="${productData}"
                        onclick="addProductFromButton(this)"
                        ${stock <= 0 ? "disabled" : ""}
                    >
                        ${
                            stock <= 0
                                ? "Out of Stock"
                                : "+ Add to Cart"
                        }
                    </button>

                </div>

            </div>
        `;
    });

    html += `
        </div>
    `;

    return html;
}


/* ============================================================
   ADD PRODUCT FROM BUTTON
   ============================================================ */

function addProductFromButton(button) {
    try {
        const encodedProduct = button.getAttribute("data-product");

        if (!encodedProduct) {
            return;
        }

        const product = JSON.parse(
            decodeURIComponent(encodedProduct)
        );

        addToCart(product);

    } catch (error) {
        console.error("Product error:", error);

        showCartNotification(
            "Unable to add this product."
        );
    }
}


/* ============================================================
   PRODUCT EMOJIS
   ============================================================ */

function getProductEmoji(category) {
    const icons = {
        "Shoes": "👟",
        "T-Shirts": "👕",
        "Hoodies": "🧥",
        "Jackets": "🧥",
        "Pants": "👖",
        "Jeans": "👖",
        "Polo Shirts": "👕"
    };

    return icons[category] || "🛍️";
}


/* ============================================================
   CART
   ============================================================ */

function addToCart(product) {
    if (!product) {
        return;
    }

    const productId = product.id ?? product.name;

    const existing = cart.find(
        (item) =>
            (item.id ?? item.name) === productId
    );

    if (existing) {

        const stock = Number(existing.stock || 0);

        if (stock > 0 && existing.quantity < stock) {
            existing.quantity += 1;
        } else {
            showCartNotification(
                "Maximum available quantity reached."
            );

            return;
        }

    } else {

        cart.push({
            ...product,
            id: productId,
            quantity: 1
        });
    }

    updateCartUI();

    showCartNotification(
        `${product.name || "Product"} added to cart`
    );
}


function removeFromCart(productId) {
    cart = cart.filter(
        (item) =>
            (item.id ?? item.name) !== productId
    );

    updateCartUI();
}


function changeQuantity(productId, change) {
    const item = cart.find(
        (product) =>
            (product.id ?? product.name) === productId
    );

    if (!item) {
        return;
    }

    item.quantity += change;

    if (item.quantity <= 0) {
        removeFromCart(productId);
        return;
    }

    const stock = Number(item.stock || 0);

    if (stock > 0 && item.quantity > stock) {
        item.quantity = stock;

        showCartNotification(
            "Maximum available quantity reached."
        );
    }

    updateCartUI();
}


function getCartCount() {
    return cart.reduce(
        (total, item) =>
            total + Number(item.quantity || 0),
        0
    );
}


function getCartTotal() {
    return cart.reduce(
        (total, item) =>
            total +
            Number(item.price || 0) *
            Number(item.quantity || 0),
        0
    );
}


/* ============================================================
   CART UI
   ============================================================ */

function updateCartUI() {
    const cartCount =
        document.getElementById("cartCount");

    if (cartCount) {
        const count = getCartCount();

        cartCount.textContent = count;

        cartCount.style.display =
            count > 0 ? "flex" : "none";
    }

    renderCart();
    updateCheckoutSummary();
}


function renderCart() {
    const cartItems =
        document.getElementById("cartItems");

    const cartTotal =
        document.getElementById("cartTotal");

    const emptyCart =
        document.getElementById("emptyCart");

    if (!cartItems) {
        return;
    }

    cartItems.innerHTML = "";

    if (cart.length === 0) {

        if (emptyCart) {
            emptyCart.style.display = "block";
        }

        if (cartTotal) {
            cartTotal.textContent = "Rs. 0";
        }

        return;
    }

    if (emptyCart) {
        emptyCart.style.display = "none";
    }

    cart.forEach((item) => {

        const element =
            document.createElement("div");

        element.className = "cart-item";

        const productId =
            item.id ?? item.name;

        const safeId =
            encodeURIComponent(
                String(productId)
            );

        element.innerHTML = `
            <div class="cart-item-icon">
                ${getProductEmoji(item.category)}
            </div>

            <div class="cart-item-info">

                <strong>
                    ${escapeHtml(item.name || "Product")}
                </strong>

                <span>
                    Rs. ${Number(
                        item.price || 0
                    ).toLocaleString()}
                </span>

                <div class="quantity-controls">

                    <button
                        type="button"
                        onclick="changeCartQuantity('${safeId}', -1)"
                    >
                        −
                    </button>

                    <span>
                        ${Number(
                            item.quantity || 0
                        )}
                    </span>

                    <button
                        type="button"
                        onclick="changeCartQuantity('${safeId}', 1)"
                    >
                        +
                    </button>

                </div>

            </div>

            <button
                type="button"
                class="remove-button"
                onclick="removeCartItem('${safeId}')"
                aria-label="Remove item"
            >
                ×
            </button>
        `;

        cartItems.appendChild(element);
    });

    if (cartTotal) {
        cartTotal.textContent =
            `Rs. ${getCartTotal().toLocaleString()}`;
    }
}


/* ============================================================
   SAFE CART BUTTON HANDLERS
   ============================================================ */

function changeCartQuantity(encodedId, change) {
    const productId =
        decodeURIComponent(encodedId);

    changeQuantity(productId, change);
}


function removeCartItem(encodedId) {
    const productId =
        decodeURIComponent(encodedId);

    removeFromCart(productId);
}


/* ============================================================
   CART PANEL
   ============================================================ */

function openCart() {
    const panel =
        document.getElementById("cartPanel");

    if (panel) {
        panel.classList.add("cart-open");
    }

    renderCart();
}


function closeCart() {
    const panel =
        document.getElementById("cartPanel");

    if (panel) {
        panel.classList.remove("cart-open");
    }
}


/* ============================================================
   CHECKOUT
   ============================================================ */

function checkout() {
    if (cart.length === 0) {
        alert("Your cart is empty.");
        return;
    }

    const checkoutPanel =
        document.getElementById("checkoutPanel");

    if (!checkoutPanel) {
        return;
    }

    updateCheckoutSummary();

    closeCart();

    checkoutPanel.classList.add("checkout-open");
}


function closeCheckout() {
    const checkoutPanel =
        document.getElementById("checkoutPanel");

    if (checkoutPanel) {
        checkoutPanel.classList.remove(
            "checkout-open"
        );
    }
}


/* ============================================================
   CHECKOUT SUMMARY
   ============================================================ */

function updateCheckoutSummary() {
    const subtotalElement =
        document.getElementById("checkoutSubtotal");

    const deliveryElement =
        document.getElementById("checkoutDelivery");

    const totalElement =
        document.getElementById("checkoutTotal");

    const subtotal = getCartTotal();

    const delivery =
        cart.length > 0 ? 100 : 0;

    const total =
        subtotal + delivery;

    if (subtotalElement) {
        subtotalElement.textContent =
            `Rs. ${subtotal.toLocaleString()}`;
    }

    if (deliveryElement) {
        deliveryElement.textContent =
            `Rs. ${delivery.toLocaleString()}`;
    }

    if (totalElement) {
        totalElement.textContent =
            `Rs. ${total.toLocaleString()}`;
    }
}


/* ============================================================
   PLACE ORDER
   ============================================================ */

async function placeOrder() {

    if (cart.length === 0) {
        alert("Your cart is empty.");
        return;
    }

    const nameInput =
        document.getElementById("checkoutName");

    const phoneInput =
        document.getElementById("checkoutPhone");

    const addressInput =
        document.getElementById("checkoutAddress");

    const name =
        nameInput
            ? nameInput.value.trim()
            : "";

    const phone =
        phoneInput
            ? phoneInput.value.trim()
            : "";

    const address =
        addressInput
            ? addressInput.value.trim()
            : "";

    const paymentElement =
        document.querySelector(
            'input[name="payment"]:checked'
        );

    const payment =
        paymentElement
            ? paymentElement.value
            : "Cash on Delivery";

    if (!name) {
        alert("Please enter your full name.");
        return;
    }

    if (!phone) {
        alert("Please enter your phone number.");
        return;
    }

    if (!address) {
        alert("Please enter your delivery address.");
        return;
    }

    const orderButton =
        document.querySelector(
            ".place-order-button"
        );

    if (orderButton) {
        orderButton.disabled = true;
        orderButton.textContent =
            "Placing Order...";
    }

    try {

        const response = await fetch("/order", {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                customer: {
                    name: name,
                    phone: phone,
                    address: address
                },

                payment: payment,

                items: cart.map((item) => ({
                    id: item.id,
                    name: item.name,
                    price: Number(item.price || 0),
                    quantity: Number(
                        item.quantity || 1
                    )
                }))
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error ||
                "Unable to place order."
            );
        }

        const order =
            data.order || {};

        const orderId =
            order.order_id || "N/A";

        const total =
            Number(order.total || 0);

        alert(
            "Order placed successfully!\n\n" +
            `Order ID: ${orderId}\n` +
            `Customer: ${name}\n` +
            `Payment: ${payment}\n` +
            `Items: ${getCartCount()}\n` +
            `Total: Rs. ${total.toLocaleString()}\n\n` +
            "Thank you for shopping with Klyro!"
        );

        cart = [];

        updateCartUI();

        closeCheckout();

        if (nameInput) {
            nameInput.value = "";
        }

        if (phoneInput) {
            phoneInput.value = "";
        }

        if (addressInput) {
            addressInput.value = "";
        }

    } catch (error) {

        console.error(
            "Order error:",
            error
        );

        alert(
            error.message ||
            "Unable to place the order. Please try again."
        );

    } finally {

        if (orderButton) {
            orderButton.disabled = false;
            orderButton.textContent =
                "Place Order";
        }
    }
}


/* ============================================================
   TYPING INDICATOR
   ============================================================ */

function showTyping() {

    removeTyping();

    const typing =
        document.createElement("div");

    typing.id =
        "typingIndicator";

    typing.className =
        "message assistant-message";

    typing.innerHTML = `
        <div class="avatar">
            K
        </div>

        <div class="bubble typing">
            <span></span>
            <span></span>
            <span></span>
        </div>
    `;

    chatMessages.appendChild(typing);

    scrollToBottom();
}


function removeTyping() {
    const typing =
        document.getElementById(
            "typingIndicator"
        );

    if (typing) {
        typing.remove();
    }
}


/* ============================================================
   SUGGESTIONS
   ============================================================ */

function sendSuggestion(message) {

    if (!messageInput) {
        return;
    }

    messageInput.value = message;

    sendMessage();
}


/* ============================================================
   KEYBOARD
   ============================================================ */

function handleKeyDown(event) {

    if (
        event.key === "Enter" &&
        !event.shiftKey
    ) {
        event.preventDefault();

        sendMessage();
    }
}


/* ============================================================
   AI RESPONSE FORMATTING
   ============================================================ */

function formatAIResponse(text) {

    if (
        text === null ||
        text === undefined
    ) {
        return "";
    }

    let formatted =
        escapeHtml(String(text));

    /*
     * Convert **text** into bold text.
     */

    formatted =
        formatted.replace(
            /\*\*(.*?)\*\*/g,
            "<strong>$1</strong>"
        );

    /*
     * Convert line breaks into HTML.
     */

    formatted =
        formatted.replace(
            /\n/g,
            "<br>"
        );

    return formatted;
}


/* ============================================================
   ESCAPE HTML
   ============================================================ */

function escapeHtml(text) {

    const div =
        document.createElement("div");

    div.textContent =
        text === null ||
        text === undefined
            ? ""
            : String(text);

    return div.innerHTML;
}


/* ============================================================
   CART NOTIFICATION
   ============================================================ */

function showCartNotification(message) {

    const notification =
        document.createElement("div");

    notification.className =
        "cart-notification";

    notification.textContent =
        message;

    document.body.appendChild(
        notification
    );

    requestAnimationFrame(() => {
        notification.classList.add(
            "show"
        );
    });

    setTimeout(() => {

        notification.classList.remove(
            "show"
        );

        setTimeout(() => {
            notification.remove();
        }, 300);

    }, 1800);
}


/* ============================================================
   SCROLL
   ============================================================ */

function scrollToBottom() {

    const container =
        document.querySelector(
            ".chat-container"
        );

    if (container) {
        container.scrollTop =
            container.scrollHeight;
    }
}


/* ============================================================
   TEXTAREA AUTO RESIZE
   ============================================================ */

if (messageInput) {

    messageInput.addEventListener(
        "input",
        () => {

            messageInput.style.height =
                "auto";

            messageInput.style.height =
                Math.min(
                    messageInput.scrollHeight,
                    120
                ) + "px";
        }
    );
}


/* ============================================================
   INITIALIZE
   ============================================================ */

updateCartUI();