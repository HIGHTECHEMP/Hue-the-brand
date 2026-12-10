
document.addEventListener("DOMContentLoaded", async () => {
    const supabaseClient = window.supabaseClient;

    const ordersList = document.getElementById("ordersList");
    const ordersMessage = document.getElementById("ordersMessage");
    const ordersCount = document.getElementById("ordersCount");
    const ordersControls = document.getElementById("ordersControls");
    const ordersFilters = document.getElementById("ordersFilters");
    const orderSearch = document.getElementById("orderSearch");
    const noFilteredOrders = document.getElementById("noFilteredOrders");
    const clearOrderFilters = document.getElementById("clearOrderFilters");

    const ORDERS_PER_PAGE = 10;

    let allOrders = [];
    let activeStatus = "all";
    let searchTerm = "";
    let currentPage = 1;

    const currentYear = document.getElementById("currentYear");

    if (currentYear) {
        currentYear.textContent = new Date().getFullYear();
    }

    // CREATE PAGINATION CONTAINER

    const ordersPagination = document.createElement("div");
    ordersPagination.id = "ordersPagination";
    ordersPagination.className = "orders-pagination";
    ordersPagination.hidden = true;

    if (ordersList) {
        ordersList.insertAdjacentElement("afterend", ordersPagination);
    }

    function showMessage(message, type = "") {
        if (!ordersMessage) return;

        ordersMessage.innerHTML = `
            <div class="orders-message-content">${escapeHTML(message)}</div>
        `;

        ordersMessage.className = `orders-message ${type}`;
        ordersMessage.style.display = "flex";
    }

    function formatNaira(amount) {
        return new Intl.NumberFormat("en-NG", {
            style: "currency",
            currency: "NGN",
            maximumFractionDigits: 0
        }).format(Number(amount) || 0);
    }

    function formatDate(date) {
        if (!date) return "Date unavailable";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return "Date unavailable";
        }

        return parsedDate.toLocaleDateString("en-NG", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }

    function normaliseStatus(status) {
        return String(status || "pending").trim().toLowerCase();
    }

    function readableStatus(status) {
        return String(status || "Pending")
            .replace(/[_-]/g, " ")
            .replace(/\b\w/g, character => character.toUpperCase());
    }

    // RENDER ONE ORDER

    function renderOrder(order) {
        const items = order.order_items || [];
        const status = normaliseStatus(order.order_status);

        const itemsHTML = items.map(item => {
            const details = [
                `Qty: ${item.quantity}`,
                item.selected_size ? `Size: ${item.selected_size}` : "",
                item.selected_colour ? `Colour: ${item.selected_colour}` : ""
            ].filter(Boolean).join(" · ");

            return `
                <div class="order-item">
                    <img
                        class="order-item-image"
                        src="${escapeHTML(item.image_url || "assets/images/placeholder.jpg")}"
                        alt="${escapeHTML(item.product_name)}"
                        onerror="this.style.display='none'"
                    >

                    <div class="order-item-info">
                        <strong>${escapeHTML(item.product_name)}</strong>
                        <small>${escapeHTML(details)}</small>
                    </div>

                    <span class="order-item-price">
                        ${formatNaira(item.line_total)}
                    </span>
                </div>
            `;
        }).join("");

        const paymentMethod = escapeHTML(
            order.payment_method || "Not specified"
        );

        const paymentStatus = escapeHTML(
            order.payment_status || "Pending"
        );

        return `
            <article class="order-card">

                <div class="order-card-header">
                    <div>
                        <div class="order-reference">
                            Order #${escapeHTML(order.reference)}
                        </div>

                        <div class="order-date">
                            Placed on ${formatDate(order.created_at)}
                        </div>
                    </div>

                    <span class="order-status ${escapeHTML(status)}">
                        ${escapeHTML(readableStatus(status))}
                    </span>
                </div>

                <div class="order-card-body">
                    <div class="order-items">
                        ${itemsHTML || `
                            <p class="payment-info">
                                No product details available for this order.
                            </p>
                        `}
                    </div>
                </div>

                <div class="order-card-footer">
                    <div class="payment-info">
                        Payment: ${paymentMethod}<br>
                        Payment status: ${paymentStatus}
                    </div>

                    <div class="order-total">
                        <small>Order total</small>
                        <strong>${formatNaira(order.total)}</strong>
                    </div>
                </div>

                <div class="order-card-actions">
                    <a
                        class="track-order-link"
                        href="order-status.html?reference=${encodeURIComponent(order.reference)}"
                    >
                        View Order Status <span aria-hidden="true">→</span>
                    </a>
                </div>

            </article>
        `;
    }

    // CREATE STATUS FILTERS

    function createFilters() {
        const statuses = [
            ...new Set(allOrders.map(order =>
                normaliseStatus(order.order_status)
            ))
        ].filter(status => status !== "all");

        const filters = ["all", ...statuses];

        ordersFilters.innerHTML = filters.map(status => `
            <button
                type="button"
                class="order-filter ${status === activeStatus ? "active" : ""}"
                data-status="${escapeHTML(status)}"
                aria-pressed="${status === activeStatus}"
            >
                ${status === "all"
                    ? "All Orders"
                    : escapeHTML(readableStatus(status))}
            </button>
        `).join("");

        ordersFilters.querySelectorAll(".order-filter").forEach(button => {
            button.addEventListener("click", () => {
                activeStatus = button.dataset.status;
                currentPage = 1;

                updateFilters();
                applyFilters();
            });
        });
    }

    function updateFilters() {
        ordersFilters.querySelectorAll(".order-filter").forEach(button => {
            const isActive = button.dataset.status === activeStatus;

            button.classList.toggle("active", isActive);
            button.setAttribute("aria-pressed", String(isActive));
        });
    }

    // GET ORDERS MATCHING SEARCH AND FILTERS

    function getFilteredOrders() {
        return allOrders.filter(order => {
            const matchesStatus =
                activeStatus === "all" ||
                normaliseStatus(order.order_status) === activeStatus;

            const reference = String(order.reference || "").toLowerCase();

            const matchesSearch = reference.includes(searchTerm.toLowerCase());

            return matchesStatus && matchesSearch;
        });
    }

    // RENDER PAGINATION CONTROLS

    function renderPagination(totalPages) {
        if (totalPages <= 1) {
            ordersPagination.hidden = true;
            ordersPagination.innerHTML = "";
            return;
        }

        ordersPagination.hidden = false;

        let pageButtons = "";

        for (let page = 1; page <= totalPages; page++) {
            pageButtons += `
                <button
                    type="button"
                    class="pagination-number ${page === currentPage ? "active" : ""}"
                    data-page="${page}"
                    aria-label="Go to page ${page}"
                    aria-current="${page === currentPage ? "page" : "false"}"
                >
                    ${page}
                </button>
            `;
        }

        ordersPagination.innerHTML = `
            <button
                type="button"
                class="pagination-arrow previous-page"
                data-direction="previous"
                ${currentPage === 1 ? "disabled" : ""}
            >
                Previous
            </button>

            <div class="pagination-pages">
                ${pageButtons}
            </div>

            <span class="pagination-indicator">
                ${currentPage} / ${totalPages}
            </span>

            <button
                type="button"
                class="pagination-arrow next-page"
                data-direction="next"
                ${currentPage === totalPages ? "disabled" : ""}
            >
                Next
            </button>
        `;

        ordersPagination
            .querySelectorAll(".pagination-number")
            .forEach(button => {
                button.addEventListener("click", () => {
                    currentPage = Number(button.dataset.page);
                    applyFilters();
                });
            });

        ordersPagination
            .querySelectorAll(".pagination-arrow")
            .forEach(button => {
                button.addEventListener("click", () => {
                    if (button.disabled) return;

                    if (button.dataset.direction === "previous") {
                        currentPage--;
                    } else {
                        currentPage++;
                    }

                    applyFilters();
                });
            });
    }

    // APPLY FILTERS AND PAGINATION

    function applyFilters() {
        const filteredOrders = getFilteredOrders();

        const totalOrders = filteredOrders.length;
        const totalPages = Math.ceil(totalOrders / ORDERS_PER_PAGE);

        if (totalPages === 0) {
            currentPage = 1;
        } else if (currentPage > totalPages) {
            currentPage = totalPages;
        }

        const startIndex = (currentPage - 1) * ORDERS_PER_PAGE;
        const endIndex = startIndex + ORDERS_PER_PAGE;

        const visibleOrders = filteredOrders.slice(startIndex, endIndex);

        ordersList.innerHTML = visibleOrders.map(renderOrder).join("");

        noFilteredOrders.hidden = totalOrders !== 0;
        ordersList.style.display = totalOrders ? "flex" : "none";

        if (totalOrders === 0) {
            ordersCount.textContent = "0 orders found";
        } else {
            ordersCount.textContent =
                `Showing ${startIndex + 1}–${Math.min(endIndex, totalOrders)} of ${totalOrders} ${
                    totalOrders === 1 ? "order" : "orders"
                }`;
        }

        renderPagination(totalPages);
    }

    // SEARCH

    orderSearch?.addEventListener("input", () => {
        searchTerm = orderSearch.value.trim();
        currentPage = 1;
        applyFilters();
    });

    // CLEAR FILTERS

    clearOrderFilters?.addEventListener("click", () => {
        activeStatus = "all";
        searchTerm = "";
        currentPage = 1;

        if (orderSearch) {
            orderSearch.value = "";
        }

        updateFilters();
        applyFilters();
    });

    // INITIAL ORDER LOADING
    // The loader is dismissed in finally, regardless of the outcome.

    try {
        if (!supabaseClient) {
            showMessage(
                "The store connection could not be loaded. Please refresh the page.",
                "error"
            );
            return;
        }

        if (
            !ordersList ||
            !ordersMessage ||
            !ordersCount ||
            !ordersControls ||
            !ordersFilters ||
            !noFilteredOrders
        ) {
            throw new Error("Required My Orders page elements are missing.");
        }

        // GET THE SIGNED-IN CUSTOMER

        const { data: authData, error: authError } =
            await supabaseClient.auth.getUser();

        if (authError || !authData.user) {
            window.hueNavigate("login.html");
            return;
        }

        // GET ONLY THIS CUSTOMER'S ORDERS

        const { data: orders, error: ordersError } =
            await supabaseClient
                .from("orders")
                .select(`
                    id,
                    reference,
                    order_status,
                    payment_status,
                    payment_method,
                    subtotal,
                    delivery_fee,
                    total,
                    created_at
                `)
                .eq("customer_id", authData.user.id)
                .order("created_at", { ascending: false });

        if (ordersError) {
            throw ordersError;
        }

        if (!orders || orders.length === 0) {
            ordersCount.textContent = "0 orders";

            showMessage(
                "You haven't placed any orders using this account yet. Once you shop with us while logged in, your orders will appear here."
            );

            return;
        }

        // GET ITEMS FOR THESE ORDERS

        const orderIds = orders.map(order => order.id);

        const { data: orderItems, error: itemsError } =
            await supabaseClient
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
                .in("order_id", orderIds);

        if (itemsError) {
            throw itemsError;
        }

        // GROUP ITEMS BY ORDER

        const itemsByOrder = {};

        (orderItems || []).forEach(item => {
            if (!itemsByOrder[item.order_id]) {
                itemsByOrder[item.order_id] = [];
            }

            itemsByOrder[item.order_id].push(item);
        });

        orders.forEach(order => {
            order.order_items = itemsByOrder[order.id] || [];
        });

        allOrders = orders;

        // DISPLAY THE ORDERS

        ordersMessage.style.display = "none";
        ordersControls.hidden = false;

        createFilters();
        applyFilters();

    } catch (error) {
        console.error("My Orders error:", error);

        showMessage(
            "We couldn't load your orders. Please refresh and try again.",
            "error"
        );

        if (ordersCount) {
            ordersCount.textContent = "Unable to load orders";
        }

    } finally {
        // Always dismiss the full-page loader after initial loading.

        window.huePageReady?.();
    }
});
