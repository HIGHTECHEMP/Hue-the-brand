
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
            character => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            })[character]
        );
    }

    function formatNaira(amount) {
        return new Intl.NumberFormat("en-NG", {
            style: "currency",
            currency: "NGN",
            maximumFractionDigits: 0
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
            year: "numeric"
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
            .replace(/\b\w/g, character => character.toUpperCase());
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
            .map(row => `
                <div class="info-row">
                    <span>${escapeHTML(row.label)}</span>
                    <strong>${escapeHTML(row.value)}</strong>
                </div>
            `)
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
                    : "There is an issue with this order or its payment. Please contact support for assistance."
            };
        }

        if (["delivered", "completed"].includes(status)) {
            return {
                type: "delivered",
                rank: 4,
                label: "Delivered",
                explanation: "Your order has been marked as delivered."
            };
        }

        if (
            [
                "shipped",
                "dispatched",
                "out_for_delivery",
                "ready_for_pickup",
                "available_for_pickup"
            ].includes(status)
        ) {
            return {
                type: "shipping",
                rank: 3,
                label: readableStatus(status),
                explanation: "Your order has progressed to the delivery stage."
            };
        }

        if (
            [
                "processing",
                "preparing",
                "confirmed",
                "accepted",
                "paid",
                "payment_confirmed"
            ].includes(status)
        ) {
            return {
                type: "processing",
                rank: 2,
                label: readableStatus(status),
                explanation: "Your order has been confirmed and is being prepared."
            };
        }

        return {
            type: "pending",
            rank: 1,
            label: readableStatus(status),
            explanation:
                "Your order has been received. Further updates will appear here as its status changes."
        };
    }

    function renderTimeline(order) {
        const timeline = document.getElementById("orderTimeline");

        if (!timeline) return;

        const current = getTimelineStatus(order);

        if (current.type === "exception") {
            timeline.innerHTML = `
                <div class="timeline-step current">
                    <div class="timeline-marker-column">
                        <div class="timeline-marker">!</div>
                    </div>

                    <div class="timeline-content">
                        <h3>${escapeHTML(current.label)}</h3>
                        <p>${escapeHTML(current.explanation)}</p>
                        <p class="timeline-date">
                            Updated: ${formatDate(order.updated_at || order.created_at)}
                        </p>
                    </div>
                </div>
            `;

            const explanation = document.getElementById("statusExplanation");

            if (explanation) {
                explanation.textContent = current.explanation;
            }

            return;
        }

        const stages = [
            {
                label: "Order Placed",
                description: "Your order has been received.",
                rank: 0
            },
            {
                label: "Order Confirmed",
                description: "Your order has been confirmed.",
                rank: 1
            },
            {
                label: "Processing",
                description: "Your order is being prepared.",
                rank: 2
            },
            {
                label: "Shipped / Ready for Delivery",
                description: "Your order has entered the delivery stage.",
                rank: 3
            },
            {
                label: "Delivered",
                description: "Your order has been delivered.",
                rank: 4
            }
        ];

        timeline.innerHTML = stages
            .map((stage, index) => {
                let stepClass = "";

                if (stage.rank < current.rank) {
                    stepClass = "completed";
                } else if (stage.rank === current.rank) {
                    stepClass = "current";
                }

                let dateText = "";

                if (stage.rank === 0) {
                    dateText = `Placed on ${formatDate(order.created_at)}`;
                } else if (stage.rank === current.rank) {
                    dateText = `Current status · ${formatDate(order.updated_at || order.created_at)}`;
                } else if (stage.rank < current.rank) {
                    dateText = "Completed";
                } else {
                    dateText = "Awaiting update";
                }

                return `
                    <div class="timeline-step ${stepClass}">
                        <div class="timeline-marker-column">
                            <div class="timeline-marker">
                                ${stage.rank < current.rank ? "✓" : ""}
                            </div>

                            ${
                                index < stages.length - 1
                                    ? '<div class="timeline-line"></div>'
                                    : ""
                            }
                        </div>

                        <div class="timeline-content">
                            <h3>${escapeHTML(stage.label)}</h3>
                            <p>${escapeHTML(stage.description)}</p>
                            <p class="timeline-date">${escapeHTML(dateText)}</p>
                        </div>
                    </div>
                `;
            })
            .join("");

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
            .map(item => {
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

    // MAIN ORDER DETAILS

    function renderOrder(order, items) {
        const status = normaliseStatus(order.order_status);

        document.getElementById("orderReference").textContent =
            order.reference || "Not available";

        document.getElementById("currentOrderStatus").textContent =
            readableStatus(status);

        document.getElementById("currentOrderStatus").className =
            `current-status ${status}`;

        document.getElementById("orderDate").textContent =
            formatDate(order.created_at);

        document.getElementById("orderTotal").textContent =
            formatNaira(order.total);

        document.getElementById("orderSubtotal").textContent =
            formatNaira(order.subtotal);

        document.getElementById("orderDeliveryFee").textContent =
            formatNaira(order.delivery_fee);

        document.getElementById("breakdownTotal").textContent =
            formatNaira(order.total);

        renderTimeline(order);
        renderItems(items);

        // DELIVERY INFORMATION

        showInfoRows("deliveryInformation", [
            {
                label: "Delivery address",
                value: order.delivery_address
            },
            {
                label: "City",
                value: order.delivery_city
            },
            {
                label: "State",
                value: order.delivery_state
            },
            {
                label: "Landmark",
                value: order.delivery_landmark
            },
            {
                label: "Delivery instructions",
                value: order.delivery_instructions
            }
        ]);

        // PAYMENT INFORMATION

        showInfoRows("paymentInformation", [
            {
                label: "Payment method",
                value: order.payment_method
            },
            {
                label: "Payment status",
                value: readableStatus(order.payment_status || "Pending")
            },
            {
                label: "Paystack reference",
                value: order.paystack_reference
            },
            {
                label: "Amount paid",
                value: formatNaira(order.total)
            }
        ]);

        // CUSTOMER INFORMATION

        showInfoRows("customerInformation", [
            {
                label: "Full name",
                value: order.customer_name
            },
            {
                label: "Email address",
                value: order.customer_email
            },
            {
                label: "Phone number",
                value: order.customer_phone
            }
        ]);
    }

    // LOAD ORDER
    // The full-page loader is dismissed in finally, including early returns.

    try {
        if (!supabaseClient) {
            showMessage(
                "The store connection could not be loaded. Please refresh the page.",
                "error"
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
                "No order reference was provided. Please return to My Orders."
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
                "We couldn't find this order under your account. Please check your order history."
            );
            return;
        }

        // GET ORDER ITEMS

        const { data: items, error: itemsError } = await supabaseClient
            .from("order_items")
            .select(`
                order_id,
                product_name,
                quantity,
                selected_size,
                selected_colour,
                unit_price,
                line_total,
                image_url
            `)
            .eq("order_id", order.id);

        if (itemsError) {
            throw itemsError;
        }

        // DISPLAY ORDER

        renderOrder(order, items || []);

        statusMessage.hidden = true;
        orderContent.hidden = false;

    } catch (error) {
        console.error("Order Status error:", error);

        showMessage(
            "We couldn't load this order. Please refresh and try again.",
            "error"
        );

    } finally {
        // Always dismiss the full-page loader after initial loading.

        window.huePageReady?.();
    }
});
