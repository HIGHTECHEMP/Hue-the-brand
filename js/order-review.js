document.addEventListener("DOMContentLoaded", async () => {
  let cart = [];
  let draft = null;

  try {
    cart = JSON.parse(localStorage.getItem("fashionCart") || "[]");
    draft = JSON.parse(localStorage.getItem("fashionCheckoutDraft") || "null");
  } catch (error) {
    console.error("Unable to read checkout information:", error);
  }

  const deliveryContainer = document.getElementById("reviewDeliveryDetails");
  const paymentContainer = document.getElementById("reviewPaymentDetails");
  const itemsContainer = document.getElementById("reviewOrderItems");
  const confirmButton = document.getElementById("confirmOrderBtn");

  const formatPrice = (amount) =>
    new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: "NGN",
      maximumFractionDigits: 0,
    }).format(Number(amount) || 0);

  function escapeHTML(value) {
    return String(value ?? "").replace(
      /[&<>"']/g,
      (character) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#039;",
        })[character],
    );
  }

  function getOrderPreview() {
    try {
      return JSON.parse(localStorage.getItem("fashionOrderPreview") || "null");
    } catch {
      return null;
    }
  }

  function saveOrderPreview(preview) {
    localStorage.setItem("fashionOrderPreview", JSON.stringify(preview));
  }

    function saveGuestAccessToken(orderId, token) {
    if (!orderId || !token) return;

    sessionStorage.setItem(
      `hue_guest_access_${orderId}`,
      token
    );
  }

  function getGuestAccessToken(orderId) {
    if (!orderId) return null;

    return sessionStorage.getItem(
      `hue_guest_access_${orderId}`
    );
  }

  function setButton(text, disabled = false) {
  confirmButton.textContent = text;
  confirmButton.disabled = disabled;
}

// INLINE PAYMENT ERROR
let paymentErrorElement = document.getElementById("paymentError");

if (!paymentErrorElement && confirmButton) {
  paymentErrorElement = document.createElement("div");
  paymentErrorElement.id = "paymentError";

  paymentErrorElement.style.display = "none";
  paymentErrorElement.style.marginTop = "12px";
  paymentErrorElement.style.padding = "12px 14px";
  paymentErrorElement.style.border = "1px solid #e5a3a3";
  paymentErrorElement.style.borderRadius = "6px";
  paymentErrorElement.style.backgroundColor = "#fff5f5";
  paymentErrorElement.style.color = "#b42318";
  paymentErrorElement.style.fontSize = "14px";
  paymentErrorElement.style.lineHeight = "1.5";

  confirmButton.insertAdjacentElement(
    "afterend",
    paymentErrorElement
  );
}

function showPaymentError(message) {
  if (!paymentErrorElement) return;

  paymentErrorElement.textContent = message;
  paymentErrorElement.style.display = "block";
}

function clearPaymentError() {
  if (!paymentErrorElement) return;

  paymentErrorElement.textContent = "";
  paymentErrorElement.style.display = "none";
}

  // CHECK REQUIRED CHECKOUT INFORMATION
  if (
    !Array.isArray(cart) ||
    !cart.length ||
    !draft ||
    !draft.customer ||
    !draft.delivery
  ) {
    window.huePageReady?.();

    alert(
      "Your checkout information is incomplete. Please continue from checkout.",
    );

    window.hueNavigate("checkout.html");
    return;
  }

  if (!window.supabaseClient) {
    window.huePageReady?.();

    alert("Unable to connect to the store. Please refresh and try again.");

    return;
  }

  if (!confirmButton || !itemsContainer) {
    console.error("Required order review elements were not found.");
    window.huePageReady?.();
    return;
  }

  const customer = draft.customer;
  const delivery = draft.delivery;

  // VERIFY THAT A DELIVERY METHOD WAS SELECTED
  if (!delivery.deliveryMethodId || !delivery.deliveryMethodName) {
    alert(
      "Your delivery method is missing. Please return to checkout and select a delivery method.",
    );

    window.hueNavigate("checkout.html");
    return;
  }

  // DISPLAY DELIVERY INFORMATION
  deliveryContainer.innerHTML = `
    <div class="delivery-detail">
        <strong>${escapeHTML(customer.fullName)}</strong>
        <span>${escapeHTML(customer.phone)}</span>
        <span>${escapeHTML(customer.email)}</span>
        <span>${escapeHTML(delivery.address)}</span>
        <span>${escapeHTML(delivery.city)}, ${escapeHTML(delivery.state)}</span>
        <span>Delivery Method: ${escapeHTML(delivery.deliveryMethodName || "Not selected")}</span>
        ${delivery.landmark ? `<span>Landmark: ${escapeHTML(delivery.landmark)}</span>` : ""}
        ${delivery.instructions ? `<span>Instructions: ${escapeHTML(delivery.instructions)}</span>` : ""}
    </div>
`;

  // PAYSTACK PAYMENT
  paymentContainer.innerHTML = `
        <div class="payment-detail">
            Pay securely with Paystack
        </div>
    `;

  // VERIFY PRODUCTS DURING INITIAL PAGE LOAD
  itemsContainer.innerHTML = "<p>Loading your order items...</p>";
  setButton("Loading your order...", true);

  let verifiedCart = [];
  let subtotal = 0;

  try {
    const productIds = [...new Set(cart.map((item) => String(item.id)))];

    const { data: products, error } = await window.supabaseClient
      .from("products")
      .select("id, name, price, image_url, stock, is_active")
      .in("id", productIds);

    if (error) throw error;

    const productMap = new Map(
      (products || []).map((product) => [String(product.id), product]),
    );

    itemsContainer.innerHTML = "";

    let hasUnavailableProduct = false;

    cart.forEach((item) => {
      const product = productMap.get(String(item.id));
      const quantity = Number(item.quantity);

      if (
        !product ||
        !product.is_active ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        Number(product.stock) < quantity
      ) {
        hasUnavailableProduct = true;

        const warning = document.createElement("p");

        warning.textContent = `${item.name || "A product"} is unavailable or has insufficient stock. Please return to your bag.`;

        warning.className = "review-warning";
        itemsContainer.appendChild(warning);

        return;
      }

      const price = Number(product.price) || 0;
      const itemTotal = price * quantity;

      subtotal += itemTotal;

      const verifiedItem = {
        id: String(product.id),
        name: product.name,
        price,
        image: product.image_url || item.image || "",
        quantity,
        size: item.size || "",
        colour: item.colour || "",
      };

      verifiedCart.push(verifiedItem);

      const itemElement = document.createElement("div");
      itemElement.className = "review-product";

      const image = document.createElement("img");
      image.src = verifiedItem.image;
      image.alt = product.name;

      const info = document.createElement("div");
      info.className = "review-product-info";

      const name = document.createElement("h3");
      name.textContent = product.name;

      const size = document.createElement("p");
      size.textContent = `Size: ${verifiedItem.size || "N/A"}`;

      const colour = document.createElement("p");
      colour.textContent = `Colour: ${verifiedItem.colour || "N/A"}`;

      const quantityText = document.createElement("p");
      quantityText.textContent = `Quantity: ${quantity}`;

      info.append(name, size, colour, quantityText);

      const priceElement = document.createElement("div");
      priceElement.className = "review-product-price";
      priceElement.textContent = formatPrice(itemTotal);

      itemElement.append(image, info, priceElement);
      itemsContainer.appendChild(itemElement);
    });

    if (hasUnavailableProduct || verifiedCart.length !== cart.length) {
      const warning = document.createElement("p");

      warning.textContent =
        "Please return to your bag and resolve the unavailable product(s) before continuing.";

      warning.className = "review-warning";
      itemsContainer.prepend(warning);

      setButton("Resolve unavailable products", true);
      return;
    }

    if (!verifiedCart.length) {
      setButton("No available items", true);
      return;
    }

    // SAVE VERIFIED CART
    localStorage.setItem("fashionCart", JSON.stringify(verifiedCart));

    draft.cart = verifiedCart;
    draft.subtotal = subtotal;
    draft.paymentMethod = "paystack";
    draft.paymentMethodLabel = "Paystack";

    localStorage.setItem("fashionCheckoutDraft", JSON.stringify(draft));

    // DISPLAY ORDER COSTS
    const estimatedDeliveryFee = Number(delivery.deliveryFee) || 0;

    document.getElementById("reviewSubtotal").textContent =
      formatPrice(subtotal);

    document.getElementById("reviewDeliveryFee").textContent =
      formatPrice(estimatedDeliveryFee);

    document.getElementById("reviewTotal").textContent = formatPrice(
      subtotal + estimatedDeliveryFee,
    );

    setButton("Continue to Paystack");
  } catch (error) {
    console.error("Order review loading error:", error);

    itemsContainer.innerHTML =
      "<p>Unable to load your order items. Please refresh the page.</p>";

    setButton("Unable to load order", true);
  } finally {
    // Initial review data has finished loading, regardless of outcome.
    window.huePageReady?.();
  }

  // CHECK EXISTING ORDER STATUS SECURELY
async function getExistingOrderStatus(preview) {
  const guestAccessToken = getGuestAccessToken(preview.orderId);

  const requestOptions = {
    body: {
      orderId: preview.orderId,
    },
  };

  if (guestAccessToken) {
    requestOptions.headers = {
      "x-guest-access-token": guestAccessToken,
    };
  }

  const { data, error } =
    await window.supabaseClient.functions.invoke(
      "get-order-access",
      requestOptions,
    );

  if (error || !data?.success || !data?.order) {
    console.error("Existing order lookup error:", error || data);

    throw new Error(
      data?.error ||
        "We couldn't securely check your previous order. No new order has been created. Please refresh and try again.",
    );
  }

  return data.order;
}
    // INITIALIZE PAYSTACK FOR AN EXISTING ORDER
  async function initializeExistingOrder(preview) {
    setButton("Connecting to Paystack...", true);

    const guestAccessToken = getGuestAccessToken(preview.orderId);

    const functionOptions = {
      body: {
        orderId: preview.orderId,
        email: customer.email,
      },
    };

    if (guestAccessToken) {
      functionOptions.headers = {
        "x-guest-access-token": guestAccessToken,
      };
    }

    const { data: paymentData, error: paymentError } =
      await window.supabaseClient.functions.invoke(
        "initialize-payment",
        functionOptions
      );

    if (paymentError) {
      console.error("Payment initialization error:", paymentError);

      throw new Error(
        paymentData?.error ||
          "We couldn't initialize payment for your existing order. Please try again.",
      );
    }

    if (
      !paymentData ||
      paymentData.success !== true ||
      !paymentData.authorizationUrl
    ) {
      throw new Error(
        paymentData?.error ||
          "Paystack could not initialize your payment. Please try again.",
      );
    }

    preview.paystackReference = paymentData.paystackReference;
    preview.paymentStatus = "pending";

    saveOrderPreview(preview);

    // This is an external payment navigation.
    // Do not show the full-page loader here.
    window.location.href = paymentData.authorizationUrl;
  }

  // CREATE A NEW DATABASE ORDER
  async function createNewOrder() {
    setButton("Creating your order...", true);

    const orderItems = verifiedCart.map((item) => ({
      id: String(item.id),
      quantity: Number(item.quantity),
      size: item.size || "",
      colour: item.colour || "",
    }));

    const { data: orderData, error: orderError } =
      await window.supabaseClient.functions.invoke("create-order", {
        body: {
          customer: draft.customer,
          delivery: draft.delivery,
          items: orderItems,
          paymentMethod: "paystack",
        },
      });

    if (orderError) {
      console.error("Order creation error:", orderError);

      throw new Error("We couldn't create your order. Please try again.");
    }

    if (
      !orderData ||
      orderData.success !== true ||
      !orderData.order_id ||
      !orderData.reference
    ) {
      throw new Error(orderData?.error || "Your order could not be created.");
    }

        // Keep the guest token in sessionStorage, never in the URL.
    if (orderData.guest_access_token) {
      saveGuestAccessToken(
        orderData.order_id,
        orderData.guest_access_token
      );
    }

    const orderPreview = {
      orderId: orderData.order_id,
      reference: orderData.reference,
      checkoutAttemptId: draft.checkoutAttemptId,
      checkoutDetails: draft,
      cart: verifiedCart,
      subtotal: Number(orderData.subtotal),
      deliveryFee: Number(orderData.delivery_fee),
      total: Number(orderData.total),
      createdAt: new Date().toISOString(),
      databaseOrderCreated: true,
      paymentMethod: "paystack",
      paymentStatus: "pending",
    };

    saveOrderPreview(orderPreview);

    await initializeExistingOrder(orderPreview);
  }

  // MAIN PAYMENT BUTTON
  confirmButton.addEventListener("click", async () => {
    if (!verifiedCart.length || confirmButton.disabled) return;

        clearPaymentError();

    if (!customer.email) {
      showPaymentError("Please provide a valid email address before payment.");
      return;
    }

    setButton("Checking your order...", true);

    try {
      let preview = getOrderPreview();

      // DO NOT CREATE ANOTHER ORDER IF MANUAL REVIEW IS REQUIRED
      if (preview?.manualReviewRequired) {
        throw new Error(
          "Your previous payment requires store review. Please contact the store before placing another order.",
        );
      }

      // CHECK WHETHER A PREVIOUS ORDER EXISTS
      if (
        preview &&
        preview.databaseOrderCreated === true &&
        preview.orderId &&
        preview.checkoutAttemptId === draft.checkoutAttemptId
      ) {
        const existingOrder = await getExistingOrderStatus(preview);

        if (!existingOrder) {
          throw new Error(
            "Your previous order could not be found. Please contact the store before creating another order.",
          );
        }

        const paymentStatus = String(
          existingOrder.payment_status || "",
        ).toLowerCase();

        const stockWasRestored = Boolean(existingOrder.stock_restored_at);

        const hasPaystackReference = Boolean(existingOrder.paystack_reference);

        // ALREADY PAID
        if (paymentStatus === "paid") {
          preview.paymentStatus = "paid";
          saveOrderPreview(preview);

          window.hueNavigate("order-confirmation.html");
          return;
        }

        // PAYMENT MAY NEED MANUAL REVIEW
        if (
          paymentStatus === "expired" &&
          stockWasRestored &&
          hasPaystackReference
        ) {
          preview.manualReviewRequired = true;
          saveOrderPreview(preview);

          throw new Error(
            "Your previous payment may require manual review. Please contact the store before making another payment.",
          );
        }

        // EXPIRED AND STOCK HAS BEEN RESTORED
        if (paymentStatus === "expired" && stockWasRestored) {
          await createNewOrder();
          return;
        }

        // EXPIRED BUT STOCK HAS NOT YET BEEN RESTORED
        if (paymentStatus === "expired" && !stockWasRestored) {
          throw new Error(
            "Your previous order has expired, but the stock release is still being processed. Please wait a little and try again. No new order has been created.",
          );
        }

        // STOCK RESTORED: DO NOT REUSE THIS ORDER
        if (stockWasRestored) {
          throw new Error(
            "The stock for your previous order has already been released. Please contact the store if you need assistance.",
          );
        }

        // A PAYSTACK REFERENCE ALREADY EXISTS.
        // NEVER INITIALIZE A SECOND PAYMENT FOR THIS ORDER.
        if (hasPaystackReference) {
          preview.paystackReference = existingOrder.paystack_reference;

          saveOrderPreview(preview);

          window.hueNavigate(
            "payment-callback.html?reference=" +
              encodeURIComponent(existingOrder.paystack_reference),
          );

          return;
        }

        // ORDER IS STILL PENDING AND HAS NO PAYSTACK REFERENCE.
        // REUSE THE SAME ORDER.
        if (paymentStatus === "pending") {
          await initializeExistingOrder(preview);
          return;
        }

        throw new Error(
          "Your previous order is not available for payment. Please contact the store for assistance.",
        );
      }

      // NO PREVIOUS ORDER EXISTS
      await createNewOrder();
   } catch (error) {
  console.error("Order/payment process error:", error);

  showPaymentError(
    error.message || "Something went wrong. Please try again."
  );

  setButton("Try Payment Again");
}
  });
});
