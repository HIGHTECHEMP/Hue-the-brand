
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

    // LOAD SAVED ORDER IDENTITY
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

    if (!window.supabaseClient) {
      denyAccess(
        "We couldn't connect to verify your order. Please refresh this page or contact the store.",
        "payment-callback.html",
      );
      return;
    }

    // VERIFY ORDER ACCESS AND PAYMENT STATUS SECURELY
    let latestOrder;
    let latestOrderItems;

    try {
      let guestAccessToken = null;

      try {
        guestAccessToken = sessionStorage.getItem(
          `hue_guest_access_${orderPreview.orderId}`,
        );
      } catch (storageError) {
        console.error(
          "Could not retrieve guest order access:",
          storageError,
        );
      }

      const requestOptions = {
        body: {
          orderId: orderPreview.orderId,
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
        throw new Error(
          data?.error ||
            error?.message ||
            "Order access could not be verified.",
        );
      }

      if (!Array.isArray(data.items) || !data.items.length) {
        throw new Error("The order items could not be retrieved.");
      }

      latestOrder = data.order;
      latestOrderItems = data.items;

      if (latestOrder.id !== orderPreview.orderId) {
        throw new Error("The retrieved order does not match this request.");
      }
    } catch (error) {
      console.error("Order confirmation verification error:", error);

      denyAccess(
        "We couldn't securely verify your order at this time. Please try again shortly or contact the store.",
        "payment-callback.html",
      );

      return;
    }

    // VERIFY PAYMENT STATUS FROM THE DATABASE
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

    // DATABASE ORDER DETAILS ARE NOW THE SOURCE OF TRUTH
    try {
      orderPreview.paymentStatus = "paid";
      orderPreview.paymentVerified = true;
      orderPreview.orderStatus = String(
        latestOrder.order_status || "processing",
      ).toLowerCase();

      orderPreview.paystackReference =
        latestOrder.paystack_reference || null;

      localStorage.setItem(
        "fashionOrderPreview",
        JSON.stringify(orderPreview),
      );
    } catch (storageError) {
      // A storage failure must not prevent a verified order
      // from being displayed.
      console.error("Could not update saved order preview:", storageError);
    }

    const customer = {
      fullName: latestOrder.customer_name || "",
      email: latestOrder.customer_email || "",
      phone: latestOrder.customer_phone || "",
    };

    const delivery = {
      address: latestOrder.delivery_address || "",
      city: latestOrder.delivery_city || "",
      state: latestOrder.delivery_state || "",
      landmark: latestOrder.delivery_landmark || "",
      instructions: latestOrder.delivery_instructions || "",
      method: latestOrder.delivery_method || "",
    };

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

      if (user && latestOrder.customer_id === user.id) {
        const profile = {
          user_id: user.id,
          full_name: customer.fullName,
          email: user.email || customer.email,
          phone: customer.phone,
          delivery_address: delivery.address,
          delivery_state: delivery.state,
          delivery_city: delivery.city,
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
        console.log("Guest checkout or different session: profile not updated.");
      }
    } catch (error) {
      // Profile saving must never interrupt a verified order.
      console.error("Customer profile could not be saved:", error);
    }

    // CLEAR CART ONLY IF IT STILL MATCHES THE PAID DATABASE ORDER
    // This prevents newer cart items from being accidentally deleted.
    function getCartItemKey(item, databaseItem = false) {
      return JSON.stringify([
        String(databaseItem ? item.product_id || "" : item.id || ""),
        String(
          databaseItem
            ? item.selected_size || ""
            : item.size || "",
        ),
        String(
          databaseItem
            ? item.selected_colour || ""
            : item.colour || "",
        ),
      ]);
    }

    function buildCartCounts(items, databaseItem = false) {
      const counts = new Map();

      for (const item of items) {
        const key = getCartItemKey(item, databaseItem);
        const quantity = Number(item.quantity);

        if (!Number.isInteger(quantity) || quantity < 1) {
          return null;
        }

        counts.set(key, (counts.get(key) || 0) + quantity);
      }

      return counts;
    }

    function cartsMatch(currentItems, paidItems) {
      const currentCounts = buildCartCounts(currentItems, false);
      const paidCounts = buildCartCounts(paidItems, true);

      if (!currentCounts || !paidCounts) return false;
      if (currentCounts.size !== paidCounts.size) return false;

      for (const [key, quantity] of currentCounts) {
        if (paidCounts.get(key) !== quantity) {
          return false;
        }
      }

      return true;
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

    if (
      currentCart.length &&
      cartsMatch(currentCart, latestOrderItems)
    ) {
      localStorage.removeItem("fashionCart");
      localStorage.removeItem("fashionCheckoutDraft");

      document.querySelectorAll(".cart-count").forEach((badge) => {
        badge.textContent = "0";
      });

      console.log("Paid order cart cleared successfully.");
    } else {
      console.log(
        "Cart has changed or does not match the database order. Keeping current cart items.",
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
        latestOrder.reference || "Confirmed";
    }

    // DELIVERY DETAILS — FROM DATABASE
    const deliveryContainer = document.getElementById(
      "confirmationDelivery",
    );

    if (deliveryContainer) {
      deliveryContainer.innerHTML = `
        <div class="confirmation-detail">
          <strong>${escapeHTML(customer.fullName)}</strong>
          <span>${escapeHTML(customer.phone)}</span>
          <span>${escapeHTML(customer.email)}</span>
          <span>${escapeHTML(delivery.address)}</span>
          <span>${escapeHTML(delivery.city)}${delivery.city && delivery.state ? ", " : ""}${escapeHTML(delivery.state)}</span>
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
          ${
            delivery.method
              ? `<span>Delivery method: ${escapeHTML(delivery.method)}</span>`
              : ""
          }
        </div>
      `;
    }

    // PAYMENT DETAILS — FROM DATABASE
    const paymentReference =
      latestOrder.paystack_reference || "Not available";

    const paymentMethod = String(
      latestOrder.payment_method || "Payment",
    );

    if (paymentContainer) {
      paymentContainer.innerHTML = `
        <div class="confirmation-detail">
          <strong>${escapeHTML(paymentMethod)}</strong>
          <span>Payment status: Successfully paid</span>
          <span>Transaction reference: ${escapeHTML(paymentReference)}</span>
        </div>
      `;
    }

    // ORDER ITEMS — FROM DATABASE
    if (confirmationContainer) {
      confirmationContainer.innerHTML = "";

      latestOrderItems.forEach((item) => {
        const quantity = Number(item.quantity) || 0;
        const itemTotal = Number(item.line_total) || 0;

        const article = document.createElement("article");
        article.className = "confirmation-product";

        article.innerHTML = `
          <img
            src="${escapeHTML(item.image_url || "")}"
            alt="${escapeHTML(item.product_name || "Product")}"
          >

          <div class="confirmation-product-info">
            <h3>${escapeHTML(item.product_name || "Product")}</h3>
            <p>Size: ${escapeHTML(item.selected_size || "N/A")}</p>
            <p>Colour: ${escapeHTML(item.selected_colour || "N/A")}</p>
            <p>Quantity: ${quantity}</p>
          </div>

          <div class="confirmation-product-price">
            ${formatPrice(itemTotal)}
          </div>
        `;

        confirmationContainer.appendChild(article);
      });
    }

    // ORDER TOTALS — FROM DATABASE
    const subtotal = Number(latestOrder.subtotal) || 0;
    const deliveryFee = Number(latestOrder.delivery_fee) || 0;
    const total = Number(latestOrder.total) || 0;

    const subtotalElement = document.getElementById(
      "confirmationSubtotal",
    );

    const deliveryFeeElement = document.getElementById(
      "confirmationDeliveryFee",
    );

    const totalElement = document.getElementById(
      "confirmationTotal",
    );

    const summaryNote = document.getElementById(
      "confirmationSummaryNote",
    );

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

    const messageElement = document.getElementById(
      "confirmationMessage",
    );

    if (messageElement) {
      messageElement.textContent =
        "Something went wrong while loading your order confirmation. Please contact the store for assistance.";
    }
  } finally {
    // ALWAYS CLOSE THE FULL-PAGE LOADER
    window.huePageReady?.();
  }
});
