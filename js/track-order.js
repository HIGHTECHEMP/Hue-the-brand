const trackingForm = document.getElementById("trackingForm");
const trackingMessage = document.getElementById("trackingMessage");
const trackButton = document.getElementById("trackButton");
const orderResult = document.getElementById("orderResult");

function formatNaira(amount) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 2
  }).format(Number(amount || 0));
}

function displayText(id, value) {
  document.getElementById(id).textContent = value ?? "";
}

function readableStatus(status) {
  const labels = {
    pending: "Order received",
    processing: "Processing",
    dispatched: "Dispatched",
    shipped: "Shipped",
    delivered: "Delivered",
    cancelled: "Cancelled"
  };

  return labels[status] || status || "Unknown";
}

function updateProgress(status) {
  const steps = ["pending", "processing", "dispatched", "delivered"];
  const currentIndex = steps.indexOf(status);

  document.querySelectorAll(".progress-step").forEach((step) => {
    const stepStatus = step.dataset.status;
    const stepIndex = steps.indexOf(stepStatus);

    step.classList.toggle(
      "completed",
      currentIndex >= 0 && stepIndex <= currentIndex
    );
  });

  // Treat the older "shipped" status as dispatched.
  if (status === "shipped") {
    document.querySelectorAll(".progress-step").forEach((step) => {
      if (["pending", "processing", "dispatched"].includes(step.dataset.status)) {
        step.classList.add("completed");
      }
    });
  }

  document.getElementById("cancelledNotice").hidden =
    status !== "cancelled";

  document.getElementById("trackingProgress").hidden =
    status === "cancelled";
}

function displayItems(items) {
  const container = document.getElementById("trackedItems");
  container.replaceChildren();

  if (!items || items.length === 0) {
    container.textContent = "No item details are available.";
    return;
  }

  items.forEach((item) => {
    const row = document.createElement("div");
    row.className = "tracked-item";

    const details = document.createElement("div");

    const name = document.createElement("strong");
    name.textContent = item.product_name || "Product";

    const options = document.createElement("p");
    options.className = "item-details";

    const selections = [
      `Quantity: ${item.quantity}`,
      item.selected_size ? `Size: ${item.selected_size}` : "",
      item.selected_colour ? `Colour: ${item.selected_colour}` : ""
    ].filter(Boolean);

    options.textContent = selections.join(" • ");

    details.append(name, options);

    const price = document.createElement("strong");
    price.textContent = formatNaira(item.line_total);

    row.append(details, price);
    container.appendChild(row);
  });
}

function displayOrder(order) {
  displayText("resultReference", order.reference);
  displayText("orderStatus", readableStatus(order.order_status));
  displayText("resultPaymentMethod", order.payment_method);
  displayText("resultPaymentStatus", order.payment_status);
  displayText("resultSubtotal", formatNaira(order.subtotal));
  displayText("resultDeliveryFee", formatNaira(order.delivery_fee));
  displayText("resultTotal", formatNaira(order.total));

  const date = order.created_at
    ? new Date(order.created_at).toLocaleString("en-NG", {
        dateStyle: "medium",
        timeStyle: "short"
      })
    : "";

  displayText("resultDate", date ? `Order placed: ${date}` : "");

  const badge = document.getElementById("orderStatus");
  badge.textContent = readableStatus(order.order_status);

  updateProgress(order.order_status);
  displayItems(order.items);

  orderResult.hidden = false;
}

trackingForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  trackingMessage.textContent = "";
  trackingMessage.className = "tracking-message";
  orderResult.hidden = true;

  const reference = document
    .getElementById("orderReference")
    .value.trim();

  const email = document
    .getElementById("trackingEmail")
    .value.trim();

  trackButton.disabled = true;
  trackButton.textContent = "Checking order...";

  try {
    const { data, error } = await window.supabaseClient.functions.invoke(
      "track-order",
      {
        body: { reference, email }
      }
    );

    if (error) {
      throw new Error(
        data?.error || "Unable to check your order. Please try again."
      );
    }

    if (!data?.success || !data?.order) {
      throw new Error(data?.error || "We couldn't find that order.");
    }

    displayOrder(data.order);

    trackingMessage.textContent = "Your order details have been retrieved.";
    trackingMessage.classList.add("success");

  } catch (error) {
    trackingMessage.textContent =
      error.message || "Something went wrong. Please try again.";
  } finally {
    trackButton.disabled = false;
    trackButton.textContent = "Track order";
  }
});
window.huePageReady?.();