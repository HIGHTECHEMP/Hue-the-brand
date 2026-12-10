
const cartItemsContainer = document.getElementById("cartItems");
const emptyCart = document.getElementById("emptyCart");

const cartSubtotal = document.getElementById("cartSubtotal");
const cartTotal = document.getElementById("cartTotal");
const cartDelivery = document.getElementById("cartDelivery");
const deliveryNote = document.getElementById("deliveryNote");

const checkoutButton = document.getElementById("checkoutButton");

const FREE_DELIVERY_THRESHOLD = 100000;

function getCart() {
    try {
        const cart = JSON.parse(localStorage.getItem("fashionCart") || "[]");
        return Array.isArray(cart) ? cart : [];
    } catch {
        return [];
    }
}

function saveCart(cart) {
    localStorage.setItem("fashionCart", JSON.stringify(cart));
}

function formatCartPrice(price) {
    return new Intl.NumberFormat("en-NG", {
        style: "currency",
        currency: "NGN",
        maximumFractionDigits: 0
    }).format(Number(price) || 0);
}

function updateCartCount() {
    const count = getCart().length;

    document.querySelectorAll(".cart-count").forEach(element => {
        element.textContent = count;
    });
}

async function getProductsForCart(cart) {
    const ids = [...new Set(cart.map(item => String(item.id)))];

    if (!ids.length) return [];

    const { data, error } = await window.supabaseClient
        .from("products")
        .select("id, name, price, image_url, stock, is_active")
        .in("id", ids);

    if (error) throw error;

    return data || [];
}


async function renderCart() {
    try {
        const cart = getCart();

        cartItemsContainer.innerHTML = "";

        if (cart.length === 0) {
            showEmptyCart();
            return;
        }

        emptyCart.hidden = true;
        cartItemsContainer.hidden = false;

        checkoutButton.classList.remove("disabled");
        checkoutButton.removeAttribute("aria-disabled");

        cartItemsContainer.innerHTML = "<p>Loading your bag...</p>";

        const products = await getProductsForCart(cart);

        const productMap = new Map(
            products.map(product => [String(product.id), product])
        );

        cartItemsContainer.innerHTML = "";

        let subtotal = 0;
        let unavailableCount = 0;

        cart.forEach(item => {
            const product = productMap.get(String(item.id));

            const article = document.createElement("article");
            article.className = "cart-item";

            if (!product || !product.is_active || Number(product.stock) <= 0) {
                unavailableCount++;

                const details = document.createElement("div");
                details.className = "cart-product-details";

                const name = document.createElement("h3");
                name.textContent = item.name || "Unavailable product";

                const message = document.createElement("p");
                message.textContent = "This product is currently unavailable.";

                const remove = document.createElement("button");
                remove.className = "remove-item";
                remove.type = "button";
                remove.textContent = "Remove";
                remove.addEventListener("click", () => removeCartItem(item));

                details.append(name, message, remove);
                article.appendChild(details);
                cartItemsContainer.appendChild(article);
                return;
            }

            const stock = Number(product.stock);
            const quantity = Math.max(
                1,
                Math.min(Number(item.quantity) || 1, stock)
            );

            item.quantity = quantity;
            item.id = String(product.id);
            item.name = product.name;
            item.price = Number(product.price);
            item.image = product.image_url || item.image || "";

            const itemSubtotal = item.price * quantity;
            subtotal += itemSubtotal;

            const productArea = document.createElement("div");
            productArea.className = "cart-product";

            const image = document.createElement("img");
            image.className = "cart-product-image";
            image.src = item.image;
            image.alt = item.name;

            const details = document.createElement("div");
            details.className = "cart-product-details";

            const name = document.createElement("h3");
            name.textContent = item.name;

            const size = document.createElement("p");
            size.textContent = `Size: ${item.size || "Not selected"}`;

            const colour = document.createElement("p");
            colour.textContent = `Colour: ${item.colour || "Not selected"}`;

            const unitPrice = document.createElement("p");
            unitPrice.className = "cart-unit-price";
            unitPrice.textContent = formatCartPrice(item.price);

            const remove = document.createElement("button");
            remove.className = "remove-item";
            remove.type = "button";
            remove.textContent = "Remove";
            remove.addEventListener("click", () => removeCartItem(item));

            details.append(name, size, colour, unitPrice, remove);
            productArea.append(image, details);

            const quantityControl = document.createElement("div");
            quantityControl.className = "cart-quantity";

            const decrease = document.createElement("button");
            decrease.type = "button";
            decrease.textContent = "−";
            decrease.disabled = quantity <= 1;
            decrease.addEventListener("click", () => changeQuantity(item, -1));

            const quantityDisplay = document.createElement("span");
            quantityDisplay.textContent = quantity;

            const increase = document.createElement("button");
            increase.type = "button";
            increase.textContent = "+";
            increase.disabled = quantity >= stock;
            increase.addEventListener("click", () => changeQuantity(item, 1));

            quantityControl.append(decrease, quantityDisplay, increase);

            const subtotalElement = document.createElement("div");
            subtotalElement.className = "cart-item-subtotal";
            subtotalElement.textContent = formatCartPrice(itemSubtotal);

            article.append(productArea, quantityControl, subtotalElement);
            cartItemsContainer.appendChild(article);
        });

        saveCart(cart);

        cartSubtotal.textContent = formatCartPrice(subtotal);
        cartTotal.textContent = formatCartPrice(subtotal);

        if (subtotal >= FREE_DELIVERY_THRESHOLD) {
            cartDelivery.textContent = "FREE";
            deliveryNote.textContent =
                "Your order qualifies for free delivery based on the advertised threshold.";
        } else {
            cartDelivery.textContent = "Calculated at checkout";
            const remaining = FREE_DELIVERY_THRESHOLD - subtotal;
            deliveryNote.textContent =
                `Spend ${formatCartPrice(remaining)} more to qualify for free delivery.`;
        }

        if (unavailableCount > 0) {
            const warning = document.createElement("p");
            warning.textContent =
                "Some items are unavailable. Remove them before proceeding to checkout.";
            warning.className = "cart-warning";
            cartItemsContainer.prepend(warning);
        }

        checkoutButton.disabled = unavailableCount > 0 || subtotal <= 0;
        checkoutButton.classList.toggle("disabled", checkoutButton.disabled);
        checkoutButton.setAttribute(
            "aria-disabled",
            String(checkoutButton.disabled)
        );

        updateCartCount();

    } catch (error) {
        console.error("Cart loading error:", error);
        cartItemsContainer.innerHTML =
            "<p>Unable to load your bag. Please refresh the page and try again.</p>";

    } finally {
        // Reveal the cart page after its initial loading is complete.
        window.huePageReady?.();
    }
}


function showEmptyCart() {
    emptyCart.hidden = false;
    cartItemsContainer.hidden = true;

    cartSubtotal.textContent = formatCartPrice(0);
    cartTotal.textContent = formatCartPrice(0);
    cartDelivery.textContent = "Calculated at checkout";
    deliveryNote.textContent = "Add products to your bag to continue.";

    checkoutButton.disabled = true;
    checkoutButton.classList.add("disabled");
    checkoutButton.setAttribute("aria-disabled", "true");

    updateCartCount();
}

async function changeQuantity(item, change) {
    const cart = getCart();

    const cartItem = cart.find(existing =>
        String(existing.id) === String(item.id) &&
        existing.size === item.size &&
        existing.colour === item.colour
    );

    if (!cartItem) return;

    try {
        const { data: product, error } = await window.supabaseClient
            .from("products")
            .select("stock")
            .eq("id", String(item.id))
            .maybeSingle();

        if (error) throw error;
        if (!product) return;

        const newQuantity = Number(cartItem.quantity) + change;

        if (newQuantity < 1 || newQuantity > Number(product.stock)) return;

        cartItem.quantity = newQuantity;
        saveCart(cart);
        renderCart();

    } catch (error) {
        console.error("Quantity update error:", error);
        alert("Unable to update quantity. Please try again.");
    }
}

function removeCartItem(item) {
    const cart = getCart().filter(existing => !(
        String(existing.id) === String(item.id) &&
        existing.size === item.size &&
        existing.colour === item.colour
    ));

    saveCart(cart);
    renderCart();
}

updateCartCount();
renderCart();
