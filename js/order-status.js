
document.addEventListener("DOMContentLoaded", async () => {
  const supabaseClient = window.supabaseClient;

  const statusMessage = document.getElementById("statusMessage");
  const orderContent = document.getElementById("orderContent");

  const currentYear = document.getElementById("currentYear");

  if (currentYear) {
    currentYear.textContent = new Date().getFullYear();
  }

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

  function formatNaira(amount) {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: "NGN",
      maximumFractionDigits: 0,
    }).format(Number(amount) || 0);
  }

  function formatDate(value) {
    if (!value) return "Not available";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Not available";
    }

    return date.toLocaleDateString("en-NG", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }

  function formatDateTime(value) {
    if (!value) return "Not recorded";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Not recorded";
    }

    return date.toLocaleString("en-NG", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "Africa/Lagos",
    });
  }

  function normaliseStatus(value) {
    return String(value || "pending")
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_");
  }

  function readableStatus(value) {
    return String(value || "Pending")
      .replace(/[_-]/g, " ")
      .replace(/\b\w/g, (character) => character.toUpperCase());
  }

  function getValue(object, possibleNames, fallback = "Not provided") {
    for (const name of possibleNames) {
      const value = object?.[name];

      if (
        value !== undefined &&
        value !== null &&
        String(value).trim() !== ""
      ) {
        return value;
      }
    }

    return fallback;
  }

  function showMessage(message, type = "") {
    if (statusMessage) {
      statusMessage.hidden = false;
      statusMessage.className = `status-message ${type}`;
      statusMessage.textContent = message;
    }

    if (orderContent) {
      orderContent.hidden = true;
    }
  }

  function showInfoRows(containerId, rows) {
    const container = document.getElementById(containerId);

    if (!container) return;

    container.innerHTML = rows
      .map(
        (row) => `
                <div class="info-row">
                    <span>${escapeHTML(row.label)}</span>
                    <strong>${escapeHTML(row.value)}</strong>
                </div>
            `,
      )
      .join("");
  }

  // ORDER PROGRESS

  function getTimelineStatus(order) {
    const status = normaliseStatus(order.order_status);
    const paymentStatus = normaliseStatus(order.payment_status);

    if (
      ["cancelled", "canceled", "failed", "payment_failed"].includes(status) ||
      ["failed", "cancelled", "canceled"].includes(paymentStatus)
    ) {
      return {
        type: "exception",
        label: readableStatus(status),
        explanation: status.includes("cancel")
          ? "This order has been cancelled. Please contact support if you need assistance."
          : "There is an issue with this order or its payment. Please contact support for assistance.",
      };
    }

    if (["delivered", "completed"].includes(status)) {
      return {
        type: "delivered",
        rank: 4,
        label: "Delivered",
        explanation: "Your order has been marked as delivered.",
      };
    }

    if (
      [
        "shipped",
        "dispatched",
        "out_for_delivery",
        "ready_for_pickup",
        "available_for_pickup",
      ].includes(status)
    ) {
      return {
        type: "shipping",
        rank: 3,
        label: readableStatus(status),
        explanation: "Your order has progressed to the delivery stage.",
      };
    }

    if (
      [
        "processing",
        "preparing",
        "confirmed",
        "accepted",
        "paid",
        "payment_confirmed",
      ].includes(status)
    ) {
      return {
        type: "processing",
        rank: 2,
        label: readableStatus(status),
        explanation: "Your order has been confirmed and is being prepared.",
      };
    }

    return {
      type: "pending",
      rank: 1,
      label: readableStatus(status),
      explanation:
        "Your order has been received. Further updates will appear here as its status changes.",
    };
  }

  function renderTimeline(order, statusHistory = []) {
    const timeline = document.getElementById("orderTimeline");

    if (!timeline) return;

    const currentStatus = normaliseStatus(order.order_status);
    const history = Array.isArray(statusHistory) ? statusHistory : [];

    const statusDetails = {
      pending: {
        label: "Order Placed",
        description: "Your order has been received.",
      },
      processing: {
        label: "Processing",
        description: "Your order is being prepared.",
      },
      preparing: {
        label: "Processing",
        description: "Your order is being prepared.",
      },
      confirmed: {
        label: "Order Confirmed",
        description: "Your order has been confirmed.",
      },
      accepted: {
        label: "Order Confirmed",
        description: "Your order has been confirmed.",
      },
      shipped: {
        label: "Shipped",
        description: "Your order has been shipped.",
      },
      dispatched: {
        label: "Dispatched",
        description: "Your order has been dispatched.",
      },
      out_for_delivery: {
        label: "Out for Delivery",
        description: "Your order is on its way to you.",
      },
      delivered: {
        label: "Delivered",
        description: "Your order has been delivered.",
      },
      completed: {
        label: "Delivered",
        description: "Your order has been delivered.",
      },
      cancelled: {
        label: "Cancelled",
        description: "This order has been cancelled.",
      },
      canceled: {
        label: "Cancelled",
        description: "This order has been cancelled.",
      },
      failed: {
        label: "Failed",
        description: "There is an issue with this order.",
      },
      payment_failed: {
        label: "Payment Failed",
        description: "There is an issue with this order's payment.",
      },
    };

    const timelineEvents = history.map((event) => {
      const status = normaliseStatus(event.new_status);
      const details = statusDetails[status] || {
        label: readableStatus(status),
        description: `Your order status changed to ${readableStatus(status)}.`,
      };

      return {
        status,
        label: details.label,
        description: details.description,
        changedAt: event.changed_at,
      };
    });

    // If the current order status is not in history, show it without
    // inventing a timestamp.
    const lastEvent = timelineEvents[timelineEvents.length - 1];

    if (!lastEvent || lastEvent.status !== currentStatus) {
      const details = statusDetails[currentStatus] || {
        label: readableStatus(currentStatus),
        description: `Your order is currently ${readableStatus(currentStatus)}.`,
      };

      timelineEvents.push({
        status: currentStatus,
        label: details.label,
        description: details.description,
        changedAt: null,
        timestampUnavailable: true,
      });
    }

    // Keep the initial order-placement event visible if history is unavailable.
    if (timelineEvents.length === 0) {
      timelineEvents.push({
        status: "pending",
        label: "Order Placed",
        description: "Your order has been received.",
        changedAt: order.created_at,
      });
    }

    const terminalStatuses = [
      "delivered",
      "completed",
      "cancelled",
      "canceled",
      "failed",
      "payment_failed",
    ];

    const isTerminal = terminalStatuses.includes(currentStatus);

    const standardFutureStages = [
      {
        status: "processing",
        label: "Processing",
        description: "Your order is being prepared.",
      },
      {
        status: "shipped",
        label: "Shipped / Ready for Delivery",
        description: "Your order has entered the delivery stage.",
      },
      {
        status: "delivered",
        label: "Delivered",
        description: "Your order has been delivered.",
      },
    ];

    const seenStatuses = new Set(timelineEvents.map((event) => event.status));

    const currentRank = {
      pending: 0,
      processing: 1,
      preparing: 1,
      confirmed: 1,
      accepted: 1,
      shipped: 2,
      dispatched: 2,
      out_for_delivery: 2,
      delivered: 3,
      completed: 3,
    }[currentStatus];

    if (!isTerminal && currentRank !== undefined) {
      standardFutureStages.forEach((stage, index) => {
        const stageRank = index + 1;

        if (stageRank > currentRank && !seenStatuses.has(stage.status)) {
          timelineEvents.push({
            ...stage,
            changedAt: null,
            awaiting: true,
          });
        }
      });
    }

    const lastRecordedIndex = timelineEvents.reduce(
      (lastIndex, event, index) => (!event.awaiting ? index : lastIndex),
      -1,
    );

    timeline.innerHTML = timelineEvents
      .map((event, index) => {
        const isCurrent = !event.awaiting && index === lastRecordedIndex;

        const stepClass = event.awaiting
          ? ""
          : isCurrent
            ? "current"
            : "completed";

        let dateText = "Awaiting update";

        if (!event.awaiting) {
          if (event.timestampUnavailable || !event.changedAt) {
            dateText = "Date and time not recorded";
          } else if (event.status === "pending") {
            dateText = `Placed on ${formatDateTime(event.changedAt)}`;
          } else {
            dateText = formatDateTime(event.changedAt);
          }
        }

        return `
          <div class="timeline-step ${stepClass}">
            <div class="timeline-marker-column">
              <div class="timeline-marker">
                ${event.awaiting ? "" : isCurrent ? "•" : "✓"}
              </div>
              ${
                index < timelineEvents.length - 1
                  ? '<div class="timeline-line"></div>'
                  : ""
              }
            </div>
            <div class="timeline-content">
              <h3>${escapeHTML(event.label)}</h3>
              <p>${escapeHTML(event.description)}</p>
              <p class="timeline-date">${escapeHTML(dateText)}</p>
            </div>
          </div>
        `;
      })
      .join("");

    const current = getTimelineStatus(order);
    const explanation = document.getElementById("statusExplanation");

    if (explanation) {
      explanation.textContent = current.explanation;
    }
  }

  // PRODUCT DETAILS

  function renderItems(items) {
    const container = document.getElementById("statusOrderItems");

    if (!container) return;

    if (!items || items.length === 0) {
      container.innerHTML = `
                <p class="information-content">
                    Product information is not available for this order.
                </p>
            `;
      return;
    }

    container.innerHTML = items
      .map((item) => {
        const image = item.image_url || "assets/images/placeholder.jpg";

        return `
                    <article class="status-product">
                        <img
                            src="${escapeHTML(image)}"
                            alt="${escapeHTML(item.product_name)}"
                            onerror="this.style.display='none'"
                        >

                        <div class="status-product-info">
                            <h3>${escapeHTML(item.product_name || "Product")}</h3>

                            <p>Quantity: ${escapeHTML(item.quantity || 1)}</p>

                            ${
                              item.selected_size
                                ? `<p>Size: ${escapeHTML(item.selected_size)}</p>`
                                : ""
                            }

                            ${
                              item.selected_colour
                                ? `<p>Colour: ${escapeHTML(item.selected_colour)}</p>`
                                : ""
                            }
                        </div>

                        <strong class="status-product-price">
                            ${formatNaira(item.line_total)}
                        </strong>
                    </article>
                `;
      })
      .join("");
  }

  // PAYMENT RECOVERY

  function ensurePaymentRecoveryArea() {
    let area = document.getElementById("paymentRecovery");

    if (area) return area;

    const paymentInformation = document.getElementById("paymentInformation");

    if (!paymentInformation) return null;

    area = document.createElement("div");
    area.id = "paymentRecovery";
    area.className = "payment-recovery";

    paymentInformation.insertAdjacentElement("afterend", area);

    return area;
  }

  function showPaymentRecoveryMessage(message, type = "info") {
    const area = ensurePaymentRecoveryArea();

    if (!area) return;

    area.innerHTML = `
        <p class="payment-recovery-message ${escapeHTML(type)}">
            ${escapeHTML(message)}
        </p>
    `;
  }

  async function readFunctionError(error) {
    try {
      if (error?.context?.clone) {
        const response = await error.context.clone().json();

        return (
          response.error ||
          response.message ||
          "The payment service could not complete your request."
        );
      }
    } catch (_) {
      // Use the fallback below.
    }

    return (
      error?.message || "The payment service could not complete your request."
    );
  }

  async function verifyExistingPayment(order) {
    if (
      normaliseStatus(order.payment_method) !== "paystack" ||
      normaliseStatus(order.payment_status) !== "pending" ||
      !order.paystack_reference
    ) {
      return order;
    }

    showPaymentRecoveryMessage("Checking your payment status. Please wait...");

    try {
      const { data, error } = await supabaseClient.functions.invoke(
        "verify-payment",
        {
          body: {
            reference: order.paystack_reference,
          },
        },
      );

      if (error) {
        console.error("Payment verification error:", error);

        showPaymentRecoveryMessage(
          "We couldn't confirm your payment right now. You can check again or try continuing your payment.",
          "warning",
        );

        return order;
      }

      if (data?.manualReviewRequired) {
        showPaymentRecoveryMessage(
          "Your payment needs manual review. Please do not make another payment. Contact customer support for assistance.",
          "warning",
        );
      } else if (data?.success && data?.paymentStatus === "paid") {
        showPaymentRecoveryMessage(
          "Payment confirmed successfully.",
          "success",
        );
      } else {
        showPaymentRecoveryMessage(
          "Your payment has not yet been confirmed. You can continue the payment if your reservation is still active.",
          "info",
        );
      }

      // Refresh the order so the displayed payment status is current.
      const { data: refreshedOrder, error: refreshError } = await supabaseClient
        .from("orders")
        .select("*")
        .eq("id", order.id)
        .eq("customer_id", order.customer_id)
        .maybeSingle();

      if (refreshError) {
        console.error("Order refresh error:", refreshError);
        return order;
      }

      return refreshedOrder || order;
    } catch (error) {
      console.error("Automatic payment check failed:", error);

      showPaymentRecoveryMessage(
        "We couldn't check your payment right now. Please try again shortly.",
        "warning",
      );

      return order;
    }
  }

  // CLEAR CART AFTER CONFIRMED PAYMENT

  function clearPaidOrderCart(order) {
    try {
      const orderPreview = JSON.parse(
        localStorage.getItem("fashionOrderPreview") || "null",
      );

      // Only process the cart belonging to this exact order.
      if (
        !orderPreview ||
        orderPreview.orderId !== order.id ||
        orderPreview.reference !== order.reference ||
        normaliseStatus(order.payment_status) !== "paid"
      ) {
        return;
      }

      // Update the saved order preview.
      orderPreview.paymentStatus = "paid";
      orderPreview.paymentVerified = true;

      localStorage.setItem("fashionOrderPreview", JSON.stringify(orderPreview));

      const currentCart = JSON.parse(
        localStorage.getItem("fashionCart") || "[]",
      );

      const paidOrderCart = Array.isArray(orderPreview.cart)
        ? orderPreview.cart
        : [];

      if (!Array.isArray(currentCart) || !paidOrderCart.length) {
        return;
      }

      function getCartItemKey(item) {
        return JSON.stringify([
          String(item.id),
          String(item.size || ""),
          String(item.colour || ""),
        ]);
      }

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
    } catch (error) {
      console.error("Paid order cart clearing error:", error);
    }
  }

  function renderPaymentRecovery(order) {
    const area = ensurePaymentRecoveryArea();

    if (!area) return;

    area.innerHTML = "";

    const paymentStatus = normaliseStatus(order.payment_status);
    const paymentMethod = normaliseStatus(order.payment_method);

    if (paymentStatus === "paid") {
      area.innerHTML = `
            <p class="payment-recovery-message success">
                Your payment has been confirmed. No further payment is required.
            </p>
        `;
      return;
    }

    if (paymentStatus === "expired" || order.stock_restored_at) {
      showPaymentRecoveryMessage(
        "This payment reservation has expired. Please contact customer support if you believe you have already paid.",
        "warning",
      );
      return;
    }

    if (paymentMethod !== "paystack" || paymentStatus !== "pending") {
      return;
    }

    const expiry = order.payment_expires_at
      ? new Date(order.payment_expires_at)
      : null;

    if (!expiry || Number.isNaN(expiry.getTime()) || expiry <= new Date()) {
      showPaymentRecoveryMessage(
        "Your payment reservation has expired or is no longer active. Please contact customer support for assistance.",
        "warning",
      );
      return;
    }

    area.innerHTML = `
        <div class="payment-recovery-content">
            <h3>Payment not completed</h3>

            <p>
                Your order is reserved, but payment has not yet been confirmed.
                You can continue your payment below.
            </p>

            <button type="button" id="continuePaymentButton"
                class="continue-payment-button">
                Continue Payment
            </button>

            <p id="paymentRecoveryFeedback"
                class="payment-recovery-message"
                aria-live="polite"></p>
        </div>
    `;

    const button = document.getElementById("continuePaymentButton");
    const feedback = document.getElementById("paymentRecoveryFeedback");

    button.addEventListener("click", async () => {
      button.disabled = true;
      button.textContent = "Checking payment...";

      feedback.textContent = "";
      feedback.className = "payment-recovery-message";

      try {
        const { data, error } = await supabaseClient.functions.invoke(
          "initialize-payment",
          {
            body: {
              orderId: order.id,
              email: order.customer_email,
            },
          },
        );

        if (error) {
          throw new Error(await readFunctionError(error));
        }

        if (data?.manualReviewRequired) {
          showPaymentRecoveryMessage(
            "This payment requires manual review. Please do not make another payment. Contact customer support.",
            "warning",
          );
          return;
        }

        if (data?.alreadyPaid || data?.paymentStatus === "paid") {
          feedback.textContent = "Payment confirmed. Refreshing your order...";
          window.location.reload();
          return;
        }

        if (data?.authorizationUrl) {
          // Continue the existing session or open the newly initialized one.
          window.location.assign(data.authorizationUrl);
          return;
        }

        throw new Error(
          data?.error ||
            "We couldn't obtain a payment link. Please try again or contact support.",
        );
      } catch (error) {
        console.error("Continue payment error:", error);

        feedback.textContent =
          error.message || "Payment could not be started. Please try again.";

        feedback.className = "payment-recovery-message warning";

        button.disabled = false;
        button.textContent = "Try Again";
      }
    });
  }

  // MAIN ORDER DETAILS

  function renderOrder(order, items, statusHistory) {
    const status = normaliseStatus(order.order_status);

    document.getElementById("orderReference").textContent =
      order.reference || "Not available";

    document.getElementById("currentOrderStatus").textContent =
      readableStatus(status);

    document.getElementById("currentOrderStatus").className =
      `current-status ${status}`;

    document.getElementById("orderDate").textContent = formatDateTime(
      order.created_at,
    );

    document.getElementById("orderTotal").textContent = formatNaira(
      order.total,
    );

    document.getElementById("orderSubtotal").textContent = formatNaira(
      order.subtotal,
    );

    document.getElementById("orderDeliveryFee").textContent = formatNaira(
      order.delivery_fee,
    );

    document.getElementById("breakdownTotal").textContent = formatNaira(
      order.total,
    );

    renderTimeline(order, statusHistory);
    renderItems(items);

    // DELIVERY INFORMATION

    showInfoRows("deliveryInformation", [
      {
        label: "Delivery address",
        value: order.delivery_address,
      },
      {
        label: "City",
        value: order.delivery_city,
      },
      {
        label: "State",
        value: order.delivery_state,
      },
      {
        label: "Landmark",
        value: order.delivery_landmark,
      },
      {
        label: "Delivery instructions",
        value: order.delivery_instructions,
      },
    ]);

    // PAYMENT INFORMATION

    showInfoRows("paymentInformation", [
      {
        label: "Payment method",
        value: order.payment_method,
      },
      {
        label: "Payment status",
        value: readableStatus(order.payment_status || "Pending"),
      },
      {
        label: "Payment successful",
        value:
          normaliseStatus(order.payment_status) === "paid"
            ? formatDateTime(order.paid_at)
            : "Not yet confirmed",
      },
      {
        label: "Paystack reference",
        value: order.paystack_reference,
      },
      {
        label: "Amount paid",
        value:
          normaliseStatus(order.payment_status) === "paid"
            ? formatNaira(order.total)
            : "Not paid",
      },
    ]);

    // CUSTOMER INFORMATION

    showInfoRows("customerInformation", [
      {
        label: "Full name",
        value: order.customer_name,
      },
      {
        label: "Email address",
        value: order.customer_email,
      },
      {
        label: "Phone number",
        value: order.customer_phone,
      },
    ]);
  }

  // LOAD ORDER
  // The full-page loader is dismissed in finally, including early returns.

  try {
    if (!supabaseClient) {
      showMessage(
        "The store connection could not be loaded. Please refresh the page.",
        "error",
      );
      return;
    }

    if (!statusMessage || !orderContent) {
      throw new Error("Required order status page elements are missing.");
    }

    const { data: authData, error: authError } =
      await supabaseClient.auth.getUser();

    if (authError || !authData.user) {
      window.hueNavigate("login.html");
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const reference = params.get("reference");

    if (!reference) {
      showMessage(
        "No order reference was provided. Please return to My Orders.",
      );
      return;
    }

    // Only retrieve an order belonging to the signed-in customer.

    const { data: order, error: orderError } = await supabaseClient
      .from("orders")
      .select("*")
      .eq("reference", reference)
      .eq("customer_id", authData.user.id)
      .maybeSingle();

    if (orderError) {
      throw orderError;
    }

    if (!order) {
      showMessage(
        "We couldn't find this order under your account. Please check your order history.",
      );
      return;
    }

    // AUTOMATICALLY CHECK EXISTING PAYSTACK PAYMENT

    let currentOrder = await verifyExistingPayment(order);

    // CLEAR CART ONLY AFTER PAYMENT IS CONFIRMED

    if (normaliseStatus(currentOrder.payment_status) === "paid") {
      clearPaidOrderCart(currentOrder);
    }

    // GET ORDER ITEMS

    const { data: items, error: itemsError } = await supabaseClient
      .from("order_items")
      .select(
        `
                order_id,
                product_name,
                quantity,
                selected_size,
                selected_colour,
                unit_price,
                line_total,
                image_url
            `,
      )
      .eq("order_id", currentOrder.id);

    if (itemsError) {
      throw itemsError;
    }

    // GET THE RECORDED ORDER STATUS HISTORY

    const {
      data: statusHistory,
      error: statusHistoryError,
    } = await supabaseClient
      .from("order_status_history")
      .select("previous_status, new_status, changed_at")
      .eq("order_id", currentOrder.id)
      .order("changed_at", { ascending: true });

    if (statusHistoryError) {
      // Keep the order page usable even if history cannot be loaded.
      console.error("Order status history error:", statusHistoryError);
    }

    // DISPLAY ORDER

    renderOrder(currentOrder, items || [], statusHistory || []);

    renderPaymentRecovery(currentOrder);

    statusMessage.hidden = true;
    orderContent.hidden = false;
  } catch (error) {
    console.error("Order Status error:", error);

    showMessage(
      "We couldn't load this order. Please refresh and try again.",
      "error",
    );
  } finally {
    // Always dismiss the full-page loader after initial loading.

    window.huePageReady?.();
  }
});
