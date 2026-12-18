document.addEventListener("DOMContentLoaded", async () => {
  try {
    const confirmationContainer = document.getElementById("confirmationItems");
    const paymentContainer = document.getElementById("confirmationPayment");
    const statusElement = document.getElementById("confirmationStatus");
    const messageElement = document.getElementById("confirmationMessage");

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

    function denyAccess(message, destination = "shop.html") {
      if (statusElement) {
        statusElement.textContent = "ORDER NOT CONFIRMED";
        statusElement.className = "demo-status payment-pending";
      }

      if (messageElement) {
        messageElement.textContent = message;
      }

      if (confirmationContainer) confirmationContainer.innerHTML = "";
      if (paymentContainer) paymentContainer.innerHTML = "";

      const summaryNote = document.getElementById("confirmationSummaryNote");
      if (summaryNote) summaryNote.textContent = "";

      const returnButton = document.createElement("button");
      returnButton.type = "button";
      returnButton.textContent = "Return to Store";
      returnButton.style.cssText = `
                padding: 14px 25px;
                background: #54232F;
                color: #fff;
                border: none;
                cursor: pointer;
                margin-top: 20px;
            `;

      returnButton.addEventListener("click", () => {
        window.hueNavigate(destination);
      });

      messageElement?.insertAdjacentElement("afterend", returnButton);
    }

    // LOAD SAVED ORDER PREVIEW
    let orderPreview;

    try {
      orderPreview = JSON.parse(
        localStorage.getItem("fashionOrderPreview") || "null",
      );
    } catch {
      orderPreview = null;
    }

    if (
      !orderPreview ||
      !orderPreview.databaseOrderCreated ||
      !orderPreview.orderId
    ) {
      denyAccess(
        "We couldn't find a valid order. Please complete checkout and payment before viewing your order confirmation.",
      );
      return;
    }

    const draft = orderPreview.checkoutDetails;
    const cart = orderPreview.cart;

    if (
      !draft ||
      !draft.customer ||
      !draft.delivery ||
      !Array.isArray(cart) ||
      !cart.length
    ) {
      denyAccess(
        "Your order details are incomplete. Please contact the store for assistance.",
      );
      return;
    }

    if (!window.supabaseClient) {
      denyAccess(
        "We couldn't connect to verify your payment. Please refresh this page or contact the store.",
        "payment-callback.html",
      );
      return;
    }

    // VERIFY PAYMENT DIRECTLY FROM SUPABASE
    let latestOrder;

    try {
      const { data, error } = await window.supabaseClient
        .from("orders")
        .select(
          `
                    id,
                    reference,
                    payment_status,
                    order_status,
                    paystack_reference
                `,
        )
        .eq("id", orderPreview.orderId)
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("Order record was not found.");

      latestOrder = data;
    } catch (error) {
      console.error("Order confirmation verification error:", error);

      denyAccess(
        "We couldn't verify your payment at this time. Your order has not been confirmed on this page. Please try again shortly or contact the store.",
        "payment-callback.html",
      );
      return;
    }

    const paymentStatus = String(
      latestOrder.payment_status || "",
    ).toLowerCase();

    if (paymentStatus !== "paid") {
      denyAccess(
        paymentStatus === "expired"
          ? "This order's 30-minute payment window has expired. Its reserved stock has been released. Return to checkout to create a new order using the same items, subject to current availability."
          : "Your payment has not yet been verified. Please return to the payment status page and check your transaction before trying again.",
        "payment-callback.html",
      );
      return;
    }

    // PAYMENT IS VERIFIED — UPDATE SAVED ORDER DETAILS
    orderPreview.paymentStatus = "paid";
    orderPreview.paymentVerified = true;
    orderPreview.orderStatus = String(
      latestOrder.order_status || "processing",
    ).toLowerCase();

    orderPreview.paystackReference =
      latestOrder.paystack_reference || orderPreview.paystackReference || null;

    localStorage.setItem("fashionOrderPreview", JSON.stringify(orderPreview));

    const customer = draft.customer;
    const delivery = draft.delivery;

    // SAVE PROFILE FOR SIGNED-IN CUSTOMERS
    // Guest customers are not required to create an account.
    try {
      const {
        data: { user },
        error: authError,
      } = await window.supabaseClient.auth.getUser();

      if (authError) {
        throw authError;
      }

      if (user) {
        const profile = {
          user_id: user.id,
          full_name: customer.fullName || "",
          email: user.email || customer.email || "",
          phone: customer.phone || "",
          delivery_address: delivery.address || "",
          delivery_state: delivery.state || "",
          delivery_city: delivery.city || "",
          delivery_landmark: delivery.landmark || null,
          delivery_instructions: delivery.instructions || null,
        };

        const { error: profileError } = await window.supabaseClient
          .from("customer_profiles")
          .upsert(profile, {
            onConflict: "user_id",
          });

        if (profileError) {
          throw profileError;
        }

        console.log("Customer profile saved successfully.");
      } else {
        console.log("Guest checkout: no customer profile to save.");
      }
    } catch (error) {
      // Profile saving must never interrupt a verified order.
      console.error("Customer profile could not be saved:", error);
    }

    // CLEAR CART ONLY IF IT STILL MATCHES THE PAID ORDER
    // This prevents newer cart items from being accidentally deleted.
    function getCartItemKey(item) {
      return JSON.stringify([
        String(item.id),
        String(item.size || ""),
        String(item.colour || ""),
      ]);
    }

    function getSavedCart() {
      try {
        const savedCart = JSON.parse(
          localStorage.getItem("fashionCart") || "[]",
        );

        return Array.isArray(savedCart) ? savedCart : [];
      } catch {
        return [];
      }
    }

    const currentCart = getSavedCart();
    const paidOrderCart = Array.isArray(orderPreview.cart)
      ? orderPreview.cart
      : [];

    const sameCart =
      currentCart.length === paidOrderCart.length &&
      currentCart.every((currentItem) => {
        const matchingItem = paidOrderCart.find(
          (paidItem) =>
            getCartItemKey(paidItem) === getCartItemKey(currentItem),
        );

        return (
          matchingItem &&
          Number(matchingItem.quantity) === Number(currentItem.quantity)
        );
      });

    if (sameCart) {
      localStorage.removeItem("fashionCart");
      localStorage.removeItem("fashionCheckoutDraft");

      document.querySelectorAll(".cart-count").forEach((badge) => {
        badge.textContent = "0";
      });

      console.log("Paid order cart cleared successfully.");
    } else {
      console.log(
        "Cart has changed since checkout. Keeping current cart items.",
      );
    }

    // SUCCESS STATUS
    if (statusElement) {
      statusElement.textContent = "PAYMENT SUCCESSFUL";
      statusElement.className = "demo-status payment-success";
    }

    if (messageElement) {
      messageElement.textContent =
        "Thank you for your purchase. Your payment has been successfully verified and your order has been received.";
    }

    // ORDER REFERENCE
    const referenceElement = document.getElementById("orderReference");

    if (referenceElement) {
      referenceElement.textContent =
        latestOrder.reference || orderPreview.reference || "Confirmed";
    }

    // DELIVERY DETAILS
    const deliveryContainer = document.getElementById("confirmationDelivery");

    if (deliveryContainer) {
      deliveryContainer.innerHTML = `
                <div class="confirmation-detail">
                    <strong>${escapeHTML(customer.fullName)}</strong>
                    <span>${escapeHTML(customer.phone)}</span>
                    <span>${escapeHTML(customer.email)}</span>
                    <span>${escapeHTML(delivery.address)}</span>
                    <span>${escapeHTML(delivery.city)}, ${escapeHTML(delivery.state)}</span>
                    ${
                      delivery.landmark
                        ? `<span>Landmark: ${escapeHTML(delivery.landmark)}</span>`
                        : ""
                    }
                    ${
                      delivery.instructions
                        ? `<span>Instructions: ${escapeHTML(delivery.instructions)}</span>`
                        : ""
                    }
                </div>
            `;
    }

    // PAYMENT DETAILS
    const paymentReference =
      latestOrder.paystack_reference ||
      orderPreview.paystackReference ||
      "Not available";

    if (paymentContainer) {
      paymentContainer.innerHTML = `
                <div class="confirmation-detail">
                    <strong>Paystack</strong>
                    <span>Payment status: Successfully paid</span>
                    <span>Transaction reference: ${escapeHTML(paymentReference)}</span>
                </div>
            `;
    }

    // ORDER ITEMS
    if (confirmationContainer) {
      confirmationContainer.innerHTML = "";

      cart.forEach((item) => {
        const quantity = Math.max(1, Number(item.quantity) || 1);
        const price = Number(item.price) || 0;
        const itemTotal = price * quantity;

        const article = document.createElement("article");
        article.className = "confirmation-product";

        article.innerHTML = `
                    <img
                        src="${escapeHTML(item.image || item.image_url || "")}"
                        alt="${escapeHTML(item.name || "Product")}"
                    >

                    <div class="confirmation-product-info">
                        <h3>${escapeHTML(item.name || "Product")}</h3>
                        <p>Size: ${escapeHTML(item.size || "N/A")}</p>
                        <p>Colour: ${escapeHTML(item.colour || "N/A")}</p>
                        <p>Quantity: ${quantity}</p>
                    </div>

                    <div class="confirmation-product-price">
                        ${formatPrice(itemTotal)}
                    </div>
                `;

        confirmationContainer.appendChild(article);
      });
    }

    // ORDER TOTALS
    const subtotal =
      Number(orderPreview.subtotal) ||
      cart.reduce(
        (sum, item) =>
          sum +
          (Number(item.price) || 0) * Math.max(1, Number(item.quantity) || 1),
        0,
      );

    const deliveryFee = Number(orderPreview.deliveryFee) || 0;

    const total =
      orderPreview.total !== undefined
        ? Number(orderPreview.total)
        : subtotal + deliveryFee;

    const subtotalElement = document.getElementById("confirmationSubtotal");
    const deliveryFeeElement = document.getElementById(
      "confirmationDeliveryFee",
    );
    const totalElement = document.getElementById("confirmationTotal");
    const summaryNote = document.getElementById("confirmationSummaryNote");

    if (subtotalElement) {
      subtotalElement.textContent = formatPrice(subtotal);
    }

    if (deliveryFeeElement) {
      deliveryFeeElement.textContent = formatPrice(deliveryFee);
    }

    if (totalElement) {
      totalElement.textContent = formatPrice(total);
    }

    if (summaryNote) {
      summaryNote.textContent =
        "Your payment has been verified. Thank you for shopping with HUE THE BRAND.";
    }
  } catch (error) {
    console.error("Order confirmation page error:", error);

    const messageElement = document.getElementById("confirmationMessage");

    if (messageElement) {
      messageElement.textContent =
        "Something went wrong while loading your order confirmation. Please contact the store for assistance.";
    }
  } finally {
    // ALWAYS CLOSE THE FULL-PAGE LOADER
    window.huePageReady?.();
  }
});
