document.addEventListener("DOMContentLoaded", () => {
  const checkoutForm = document.getElementById("checkoutForm");

  const checkoutItems = document.getElementById("checkoutItems");
  const checkoutSubtotal = document.getElementById("checkoutSubtotal");
  const checkoutTotal = document.getElementById("checkoutTotal");

  const placeOrderButton = document.querySelector(".place-order-button");

  let savedProfileExists = false;
  let contactEditing = false;
  let deliveryEditing = false;
  let deliveryMethods = [];
  let deliveryRates = [];
  let deliverySettings = {
    free_delivery_enabled: false,
    free_delivery_threshold: 100000,
  };

  let selectedDeliveryQuote = null;
  let checkoutSubtotalValue = 0;

  const deliveryMethodsContainer = document.getElementById(
    "deliveryMethodsContainer",
  );

  const deliveryMethodError = document.getElementById("deliveryMethodError");

  const checkoutDeliveryFee = document.getElementById("checkoutDeliveryFee");

  const checkoutDeliveryNote = document.getElementById("checkoutDeliveryNote");

  const fields = {
    fullName: document.getElementById("fullName"),
    email: document.getElementById("email"),
    phone: document.getElementById("phone"),
    address: document.getElementById("address"),
    state: document.getElementById("state"),
    city: document.getElementById("city"),
    landmark: document.getElementById("landmark"),
    instructions: document.getElementById("instructions"),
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
      maximumFractionDigits: 0,
    }).format(Number(price) || 0);
  }

  async function getCurrentCheckoutProducts(cart) {
    const ids = [...new Set(cart.map((item) => String(item.id)))];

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
        localStorage.getItem("fashionCheckoutDraft") || "null",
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
    if (delivery.deliveryMethodId) {
      selectedDeliveryQuote = {
        methodId: String(delivery.deliveryMethodId),
        methodName: delivery.deliveryMethodName || "",
        fee: Number(delivery.deliveryFee) || 0,
      };
    }

    document.querySelectorAll('input[type="radio"]').forEach((radio) => {
      radio.checked = radio.value === draft.paymentMethod;
    });
  }

  async function loadSavedCustomerProfile() {
    try {
      if (!window.supabaseClient) return;

      const {
        data: { user },
        error: authError,
      } = await window.supabaseClient.auth.getUser();

      if (authError) throw authError;
      if (!user) return;

      const { data: profile, error } = await window.supabaseClient
        .from("customer_profiles")
        .select(
          `
                    full_name,
                    email,
                    phone,
                    delivery_address,
                    delivery_state,
                    delivery_city,
                    delivery_landmark,
                    delivery_instructions
                `,
        )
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
      fields.instructions.value,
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
    editContactButton.setAttribute("aria-expanded", String(contactEditing));
  }

  function toggleDeliveryEditing() {
    deliveryEditing = !deliveryEditing;

    deliveryFormFields.hidden = !deliveryEditing;
    savedDeliveryDisplay.hidden = deliveryEditing;

    editDeliveryButton.textContent = deliveryEditing ? "CLOSE" : "EDIT";
    editDeliveryButton.setAttribute("aria-expanded", String(deliveryEditing));
  }

  editContactButton?.addEventListener("click", toggleContactEditing);
  editDeliveryButton?.addEventListener("click", toggleDeliveryEditing);

  function normalizeDeliveryLocation(value) {
    return String(value || "")
      .trim()
      .toLowerCase();
  }

  function escapeDeliveryHTML(value) {
    return String(value ?? "").replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char],
    );
  }

  function getMatchingDeliveryRate(methodId) {
    const state = normalizeDeliveryLocation(fields.state.value);
    const city = normalizeDeliveryLocation(fields.city.value);

    if (!state || !city) return null;

    const rates = deliveryRates.filter(
      (rate) =>
        String(rate.delivery_method_id) === String(methodId) &&
        rate.is_active === true,
    );

    return (
      rates.find(
        (rate) =>
          rate.state &&
          rate.city &&
          normalizeDeliveryLocation(rate.state) === state &&
          normalizeDeliveryLocation(rate.city) === city,
      ) ||
      rates.find(
        (rate) =>
          rate.state &&
          !rate.city &&
          normalizeDeliveryLocation(rate.state) === state,
      ) ||
      rates.find((rate) => !rate.state && !rate.city) ||
      null
    );
  }

  function getDeliveryQuote(method) {
    const rate = getMatchingDeliveryRate(method.id);

    if (!rate) return null;

    const qualifiesForFreeDelivery =
      deliverySettings.free_delivery_enabled === true &&
      checkoutSubtotalValue >=
        Number(deliverySettings.free_delivery_threshold || 0);

    const fee = qualifiesForFreeDelivery ? 0 : Number(rate.fee);

    if (!Number.isFinite(fee) || fee < 0) return null;

    return {
      methodId: String(method.id),
      methodName: method.name,
      fee,
    };
  }

  function updateCheckoutDeliveryTotals() {
    const fee = selectedDeliveryQuote
      ? Number(selectedDeliveryQuote.fee) || 0
      : 0;

    if (checkoutDeliveryFee) {
      checkoutDeliveryFee.textContent = selectedDeliveryQuote
        ? formatCheckoutPrice(fee)
        : "Select a method";
    }

    if (checkoutTotal) {
      checkoutTotal.textContent = formatCheckoutPrice(
        checkoutSubtotalValue + fee,
      );
    }

    if (checkoutDeliveryNote) {
      checkoutDeliveryNote.textContent = selectedDeliveryQuote
        ? fee === 0 && deliverySettings.free_delivery_enabled
          ? "Your order qualifies for complimentary delivery."
          : "Delivery charge is based on your selected method and location."
        : "Select an available delivery method to see your delivery charge.";
    }
  }

  function renderCheckoutDeliveryMethods() {
    if (!deliveryMethodsContainer) return;

    const state = fields.state.value.trim();
    const city = fields.city.value.trim();

    if (!deliveryMethods.length) {
      selectedDeliveryQuote = null;

      deliveryMethodsContainer.innerHTML =
        '<p class="delivery-method-message">No active delivery methods are currently available. Please contact the store.</p>';

      updateCheckoutDeliveryTotals();
      return;
    }

    if (!state || !city) {
      selectedDeliveryQuote = null;

      deliveryMethodsContainer.innerHTML =
        '<p class="delivery-method-message">Enter your state and city above to view available delivery methods.</p>';

      updateCheckoutDeliveryTotals();
      return;
    }

    const available = deliveryMethods
      .map((method) => ({
        method,
        quote: getDeliveryQuote(method),
      }))
      .filter((option) => option.quote !== null);

    const restoredOption = available.find(
      (option) => option.quote.methodId === selectedDeliveryQuote?.methodId,
    );

    selectedDeliveryQuote = restoredOption ? restoredOption.quote : null;

    if (!available.length) {
      selectedDeliveryQuote = null;

      deliveryMethodsContainer.innerHTML =
        '<p class="delivery-method-message">No delivery method has an active rate for this location. Please contact the store.</p>';

      updateCheckoutDeliveryTotals();
      return;
    }

    deliveryMethodsContainer.innerHTML = available
      .map(
        ({ method, quote }) => `
        <label class="checkout-delivery-option ${
          selectedDeliveryQuote?.methodId === quote.methodId ? "selected" : ""
        }">
            <input
                type="radio"
                name="deliveryMethodChoice"
                value="${escapeDeliveryHTML(quote.methodId)}"
                ${selectedDeliveryQuote?.methodId === quote.methodId ? "checked" : ""}
            >

            <span class="checkout-delivery-option-copy">
                <strong>${escapeDeliveryHTML(method.name)}</strong>
                <small>${escapeDeliveryHTML(
                  method.description || "Delivery to your address",
                )}</small>
            </span>

            <strong class="checkout-delivery-option-price">
                ${formatCheckoutPrice(quote.fee)}
            </strong>
        </label>
    `,
      )
      .join("");

    deliveryMethodsContainer
      .querySelectorAll('input[name="deliveryMethodChoice"]')
      .forEach((input) => {
        input.addEventListener("change", () => {
          const option = available.find(
            (item) => item.quote.methodId === input.value,
          );

          selectedDeliveryQuote = option ? option.quote : null;

          deliveryMethodsContainer
            .querySelectorAll(".checkout-delivery-option")
            .forEach((card) => {
              const radio = card.querySelector(
                'input[name="deliveryMethodChoice"]',
              );

              card.classList.toggle("selected", !!radio?.checked);
            });

          if (deliveryMethodError) {
            deliveryMethodError.textContent = "";
          }

          updateCheckoutDeliveryTotals();
        });
      });

    updateCheckoutDeliveryTotals();
  }

  async function loadCheckoutDeliverySettings() {
    if (!window.supabaseClient) {
      throw new Error("Store connection unavailable.");
    }

    const [methodsResult, ratesResult, settingsResult] = await Promise.all([
      window.supabaseClient
        .from("delivery_methods")
        .select("id, name, description, is_active")
        .eq("is_active", true),

      window.supabaseClient
        .from("delivery_rates")
        .select("delivery_method_id, state, city, fee, is_active")
        .eq("is_active", true),

      window.supabaseClient
        .from("delivery_settings")
        .select("free_delivery_enabled, free_delivery_threshold")
        .eq("id", true)
        .maybeSingle(),
    ]);

    if (methodsResult.error) throw methodsResult.error;
    if (ratesResult.error) throw ratesResult.error;
    if (settingsResult.error) throw settingsResult.error;

    deliveryMethods = methodsResult.data || [];
    deliveryRates = ratesResult.data || [];

    if (settingsResult.data) {
      deliverySettings = settingsResult.data;
    }

    renderCheckoutDeliveryMethods();
  }

  function refreshCheckoutDeliveryOptions() {
    selectedDeliveryQuote = null;
    renderCheckoutDeliveryMethods();
  }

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
      products.map((product) => [String(product.id), product]),
    );

    checkoutItems.innerHTML = "";

    let subtotal = 0;
    let unavailable = false;

    cart.forEach((item) => {
      const product = productMap.get(String(item.id));

      if (!product || !product.is_active || Number(product.stock) <= 0) {
        unavailable = true;
        return;
      }

      const quantity = Math.max(
        1,
        Math.min(Number(item.quantity) || 1, Number(product.stock)),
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
      variant.textContent = `Size: ${item.size || "Not selected"} | Colour: ${item.colour || "Not selected"}`;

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
    checkoutSubtotalValue = subtotal;
    renderCheckoutDeliveryMethods();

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

    document.querySelectorAll(".cart-count").forEach((element) => {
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
      .forEach((input) => input.classList.remove("invalid"));

    document
      .querySelectorAll(".field-error")
      .forEach((error) => (error.textContent = ""));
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

    // DELIVERY METHOD VALIDATION
    if (!selectedDeliveryQuote) {
      if (deliveryMethodError) {
        deliveryMethodError.textContent =
          "Please select an available delivery method for your location.";
      }

      deliveryMethodsContainer?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });

      valid = false;
    }

    return valid;
  }

  // PLACE ORDER
  checkoutForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!validateCheckout()) {
      document.querySelector(".invalid")?.scrollIntoView({
        behavior: "smooth",
        block: "center",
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
        products.map((product) => [String(product.id), product]),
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
            "A product in your bag is unavailable or has insufficient stock. Please review your bag.",
          );
        }

        const verifiedItem = {
          ...item,
          id: String(product.id),
          name: product.name,
          price: Number(product.price),
          image: product.image_url || item.image || "",
          quantity: Number(item.quantity),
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
          phone: formData.get("phone").trim(),
        },

        delivery: {
          address: formData.get("address").trim(),
          state: formData.get("state"),
          city: formData.get("city").trim(),
          landmark: formData.get("landmark").trim(),
          instructions: formData.get("instructions").trim(),

          deliveryMethodId: selectedDeliveryQuote.methodId,
          deliveryMethodName: selectedDeliveryQuote.methodName,
          deliveryFee: selectedDeliveryQuote.fee,
        },

        paymentMethod: "paystack",
        paymentMethodLabel: "Paystack",

        cart: verifiedCart,
        subtotal,
        savedAt: new Date().toISOString(),
      };

      localStorage.setItem("fashionCart", JSON.stringify(verifiedCart));

      localStorage.setItem(
        "fashionCheckoutDraft",
        JSON.stringify(checkoutDetails),
      );

      placeOrderButton.textContent = "OPENING ORDER REVIEW...";

      window.hueNavigate("order-review.html");
    } catch (error) {
      console.error("Checkout validation error:", error);

      alert(error.message || "Unable to verify your bag. Please try again.");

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

      fields.state.addEventListener("change", () => {
        refreshCheckoutDeliveryOptions();
      });

      fields.city.addEventListener("input", () => {
        clearTimeout(fields.city._deliveryRefreshTimer);

        fields.city._deliveryRefreshTimer = setTimeout(() => {
          refreshCheckoutDeliveryOptions();
        }, 350);
      });

      try {
        await loadCheckoutDeliverySettings();
      } catch (error) {
        console.error("Delivery settings loading error:", error);

        deliveryMethodsContainer.innerHTML =
          '<p class="delivery-method-message">We could not load delivery methods. Please refresh the page.</p>';
      }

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
