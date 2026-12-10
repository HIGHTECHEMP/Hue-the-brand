document.addEventListener("DOMContentLoaded", () => {
    const checkoutForm = document.getElementById("checkoutForm");

    const checkoutItems = document.getElementById("checkoutItems");
    const checkoutSubtotal = document.getElementById("checkoutSubtotal");
    const checkoutTotal = document.getElementById("checkoutTotal");

    const placeOrderButton = document.querySelector(".place-order-button");

    let savedProfileExists = false;
    let contactEditing = false;
    let deliveryEditing = false;

    const fields = {
        fullName: document.getElementById("fullName"),
        email: document.getElementById("email"),
        phone: document.getElementById("phone"),
        address: document.getElementById("address"),
        state: document.getElementById("state"),
        city: document.getElementById("city"),
        landmark: document.getElementById("landmark"),
        instructions: document.getElementById("instructions")
    };

    const contactFormFields = document.getElementById("contactFormFields");
    const deliveryFormFields = document.getElementById("deliveryFormFields");

    const savedContactDisplay = document.getElementById("savedContactDisplay");
    const savedDeliveryDisplay = document.getElementById("savedDeliveryDisplay");

    const editContactButton = document.getElementById("editContactButton");
    const editDeliveryButton = document.getElementById("editDeliveryButton");

    function getCheckoutCart() {
        try {
            const cart = JSON.parse(localStorage.getItem("fashionCart") || "[]");
            return Array.isArray(cart) ? cart : [];
        } catch {
            return [];
        }
    }

    function formatCheckoutPrice(price) {
        return new Intl.NumberFormat("en-NG", {
            style: "currency",
            currency: "NGN",
            maximumFractionDigits: 0
        }).format(Number(price) || 0);
    }

    async function getCurrentCheckoutProducts(cart) {
        const ids = [...new Set(cart.map(item => String(item.id)))];

        if (!ids.length) return [];

        if (!window.supabaseClient) {
            throw new Error("The store connection could not be loaded.");
        }

        const { data, error } = await window.supabaseClient
            .from("products")
            .select("id, name, price, image_url, stock, is_active")
            .in("id", ids);

        if (error) throw error;

        return data || [];
    }

    function restoreCheckoutDetails() {
        let draft;

        try {
            draft = JSON.parse(
                localStorage.getItem("fashionCheckoutDraft") || "null"
            );
        } catch {
            return;
        }

        if (!draft) return;

        const customer = draft.customer || {};
        const delivery = draft.delivery || {};

        fields.fullName.value = customer.fullName || "";
        fields.email.value = customer.email || "";
        fields.phone.value = customer.phone || "";

        fields.address.value = delivery.address || "";
        fields.state.value = delivery.state || "";
        fields.city.value = delivery.city || "";
        fields.landmark.value = delivery.landmark || "";
        fields.instructions.value = delivery.instructions || "";

        document.querySelectorAll('input[type="radio"]').forEach(radio => {
            radio.checked = radio.value === draft.paymentMethod;
        });
    }

    async function loadSavedCustomerProfile() {
        try {
            if (!window.supabaseClient) return;

            const {
                data: { user },
                error: authError
            } = await window.supabaseClient.auth.getUser();

            if (authError) throw authError;
            if (!user) return;

            const { data: profile, error } = await window.supabaseClient
                .from("customer_profiles")
                .select(`
                    full_name,
                    email,
                    phone,
                    delivery_address,
                    delivery_state,
                    delivery_city,
                    delivery_landmark,
                    delivery_instructions
                `)
                .eq("user_id", user.id)
                .maybeSingle();

            if (error) throw error;

            if (!profile) {
                fields.email.value = user.email || "";
                return;
            }

            savedProfileExists = true;

            fields.fullName.value = profile.full_name || "";
            fields.email.value = profile.email || user.email || "";
            fields.phone.value = profile.phone || "";

            fields.address.value = profile.delivery_address || "";
            fields.state.value = profile.delivery_state || "";
            fields.city.value = profile.delivery_city || "";
            fields.landmark.value = profile.delivery_landmark || "";
            fields.instructions.value = profile.delivery_instructions || "";

            console.log("Saved customer profile loaded.");

        } catch (error) {
            console.error("Unable to load saved customer profile:", error);
        }
    }

    function addDetailLine(container, label, value) {
        if (!value) return;

        const line = document.createElement("p");

        const labelElement = document.createElement("strong");
        labelElement.textContent = `${label}: `;

        const valueElement = document.createElement("span");
        valueElement.textContent = value;

        line.append(labelElement, valueElement);
        container.appendChild(line);
    }

    function renderSavedContact() {
        savedContactDisplay.innerHTML = "";

        addDetailLine(savedContactDisplay, "Name", fields.fullName.value);
        addDetailLine(savedContactDisplay, "Email", fields.email.value);
        addDetailLine(savedContactDisplay, "Phone", fields.phone.value);
    }

    function renderSavedDelivery() {
        savedDeliveryDisplay.innerHTML = "";

        addDetailLine(savedDeliveryDisplay, "Address", fields.address.value);
        addDetailLine(savedDeliveryDisplay, "City", fields.city.value);
        addDetailLine(savedDeliveryDisplay, "State", fields.state.value);
        addDetailLine(savedDeliveryDisplay, "Landmark", fields.landmark.value);
        addDetailLine(
            savedDeliveryDisplay,
            "Instructions",
            fields.instructions.value
        );
    }

    function setupSavedDetails() {
        if (!savedProfileExists) return;

        renderSavedContact();
        renderSavedDelivery();

        contactFormFields.hidden = true;
        deliveryFormFields.hidden = true;

        savedContactDisplay.hidden = false;
        savedDeliveryDisplay.hidden = false;

        editContactButton.hidden = false;
        editDeliveryButton.hidden = false;
    }

    function toggleContactEditing() {
        contactEditing = !contactEditing;

        contactFormFields.hidden = !contactEditing;
        savedContactDisplay.hidden = contactEditing;

        editContactButton.textContent = contactEditing ? "CLOSE" : "EDIT";
        editContactButton.setAttribute(
            "aria-expanded",
            String(contactEditing)
        );
    }

    function toggleDeliveryEditing() {
        deliveryEditing = !deliveryEditing;

        deliveryFormFields.hidden = !deliveryEditing;
        savedDeliveryDisplay.hidden = deliveryEditing;

        editDeliveryButton.textContent = deliveryEditing ? "CLOSE" : "EDIT";
        editDeliveryButton.setAttribute(
            "aria-expanded",
            String(deliveryEditing)
        );
    }

    editContactButton?.addEventListener("click", toggleContactEditing);
    editDeliveryButton?.addEventListener("click", toggleDeliveryEditing);

    async function displayCheckoutItems() {
        const cart = getCheckoutCart();

        checkoutItems.innerHTML = "";

        if (cart.length === 0) {
            checkoutItems.innerHTML = "<p>Your shopping bag is empty.</p>";

            if (placeOrderButton) {
                placeOrderButton.disabled = true;
            }

            window.hueNavigate("cart.html");
            return;
        }

        checkoutItems.innerHTML = "<p>Loading your order summary...</p>";

        const products = await getCurrentCheckoutProducts(cart);

        const productMap = new Map(
            products.map(product => [String(product.id), product])
        );

        checkoutItems.innerHTML = "";

        let subtotal = 0;
        let unavailable = false;

        cart.forEach(item => {
            const product = productMap.get(String(item.id));

            if (!product || !product.is_active || Number(product.stock) <= 0) {
                unavailable = true;
                return;
            }

            const quantity = Math.max(
                1,
                Math.min(Number(item.quantity) || 1, Number(product.stock))
            );

            if (quantity !== Number(item.quantity)) {
                unavailable = true;
                return;
            }

            item.id = String(product.id);
            item.name = product.name;
            item.price = Number(product.price);
            item.image = product.image_url || item.image || "";
            item.quantity = quantity;

            const itemTotal = item.price * quantity;
            subtotal += itemTotal;

            const article = document.createElement("div");
            article.className = "checkout-item";

            const image = document.createElement("img");
            image.src = item.image;
            image.alt = item.name;

            const info = document.createElement("div");
            info.className = "checkout-item-info";

            const name = document.createElement("h3");
            name.textContent = item.name;

            const variant = document.createElement("p");
            variant.textContent =
                `Size: ${item.size || "Not selected"} | Colour: ${item.colour || "Not selected"}`;

            const quantityText = document.createElement("p");
            quantityText.textContent = `Quantity: ${quantity}`;

            info.append(name, variant, quantityText);

            const price = document.createElement("span");
            price.className = "checkout-item-price";
            price.textContent = formatCheckoutPrice(itemTotal);

            article.append(image, info, price);
            checkoutItems.appendChild(article);
        });

        localStorage.setItem("fashionCart", JSON.stringify(cart));

        checkoutSubtotal.textContent = formatCheckoutPrice(subtotal);
        checkoutTotal.textContent = formatCheckoutPrice(subtotal);

        placeOrderButton.disabled = unavailable || subtotal <= 0;

        if (unavailable) {
            const warning = document.createElement("p");

            warning.textContent =
                "One or more products are unavailable or have insufficient stock. Please return to your bag and review your items.";

            warning.className = "checkout-warning";
            checkoutItems.prepend(warning);
        }

        updateCartCount();
    }

    function updateCartCount() {
        const count = getCheckoutCart().length;

        document.querySelectorAll(".cart-count").forEach(element => {
            element.textContent = count;
        });
    }

    function showError(input, message) {
        const field = input.closest(".form-field");

        input.classList.add("invalid");

        if (field) {
            const error = field.querySelector(".field-error");
            if (error) error.textContent = message;
        }
    }

    function clearErrors() {
        document
            .querySelectorAll(".form-field input, .form-field select")
            .forEach(input => input.classList.remove("invalid"));

        document
            .querySelectorAll(".field-error")
            .forEach(error => error.textContent = "");
    }

    function validateCheckout() {
        clearErrors();

        let valid = true;

        const fullName = fields.fullName;
        const email = fields.email;
        const phone = fields.phone;
        const address = fields.address;
        const state = fields.state;
        const city = fields.city;

        if (fullName.value.trim().length < 3) {
            showError(fullName, "Please enter your full name.");
            valid = false;
        }

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(email.value.trim())) {
            showError(email, "Enter a valid email address.");
            valid = false;
        }

        const phoneDigits = phone.value.replace(/\D/g, "");

        if (phoneDigits.length < 10 || phoneDigits.length > 15) {
            showError(phone, "Enter a valid phone number.");
            valid = false;
        }

        if (address.value.trim().length < 5) {
            showError(address, "Enter your delivery address.");
            valid = false;
        }

        if (!state.value) {
            showError(state, "Please select your state.");
            valid = false;
        }

        if (city.value.trim().length < 2) {
            showError(city, "Please enter your city.");
            valid = false;
        }

        return valid;
    }

    // PLACE ORDER
    checkoutForm.addEventListener("submit", async event => {
        event.preventDefault();

        if (!validateCheckout()) {
            document.querySelector(".invalid")?.scrollIntoView({
                behavior: "smooth",
                block: "center"
            });
            return;
        }

        const cart = getCheckoutCart();

        if (cart.length === 0) {
            alert("Your shopping bag is empty.");
            window.hueNavigate("cart.html");
            return;
        }

        const originalButtonText = placeOrderButton.textContent;

        placeOrderButton.disabled = true;
        placeOrderButton.textContent = "VERIFYING YOUR ORDER...";

        try {
            const products = await getCurrentCheckoutProducts(cart);

            const productMap = new Map(
                products.map(product => [String(product.id), product])
            );

            let subtotal = 0;
            const verifiedCart = [];

            for (const item of cart) {
                const product = productMap.get(String(item.id));

                if (
                    !product ||
                    !product.is_active ||
                    Number(product.stock) < Number(item.quantity)
                ) {
                    throw new Error(
                        "A product in your bag is unavailable or has insufficient stock. Please review your bag."
                    );
                }

                const verifiedItem = {
                    ...item,
                    id: String(product.id),
                    name: product.name,
                    price: Number(product.price),
                    image: product.image_url || item.image || "",
                    quantity: Number(item.quantity)
                };

                subtotal += verifiedItem.price * verifiedItem.quantity;
                verifiedCart.push(verifiedItem);
            }

            const formData = new FormData(checkoutForm);

            const checkoutDetails = {
                checkoutAttemptId: crypto.randomUUID(),

                customer: {
                    fullName: formData.get("fullName").trim(),
                    email: formData.get("email").trim(),
                    phone: formData.get("phone").trim()
                },

                delivery: {
                    address: formData.get("address").trim(),
                    state: formData.get("state"),
                    city: formData.get("city").trim(),
                    landmark: formData.get("landmark").trim(),
                    instructions: formData.get("instructions").trim()
                },

                paymentMethod: "paystack",
                paymentMethodLabel: "Paystack",

                cart: verifiedCart,
                subtotal,
                savedAt: new Date().toISOString()
            };

            localStorage.setItem(
                "fashionCart",
                JSON.stringify(verifiedCart)
            );

            localStorage.setItem(
                "fashionCheckoutDraft",
                JSON.stringify(checkoutDetails)
            );

            placeOrderButton.textContent = "OPENING ORDER REVIEW...";

            window.hueNavigate("order-review.html");

        } catch (error) {
            console.error("Checkout validation error:", error);

            alert(
                error.message ||
                "Unable to verify your bag. Please try again."
            );

            placeOrderButton.disabled = false;
            placeOrderButton.textContent = originalButtonText;
        }
    });

    // INITIALISE CHECKOUT
    async function initialiseCheckout() {
        try {
            await loadSavedCustomerProfile();

            restoreCheckoutDetails();
            setupSavedDetails();

            await displayCheckoutItems();

            updateCartCount();

        } catch (error) {
            console.error("Checkout initialisation error:", error);

            checkoutItems.innerHTML =
                "<p>Unable to load your order. Please refresh and try again.</p>";

            if (placeOrderButton) {
                placeOrderButton.disabled = true;
            }

        } finally {
            // Close the full-page loader after the initial checkout load.
            window.huePageReady?.();
        }
    }

    initialiseCheckout();
});