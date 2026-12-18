// ============================================
// HUE THE BRAND — DELIVERY ADMINISTRATION
// ============================================

const deliveryDB = window.supabaseClient;

let deliveryMethods = [];
let deliveryRates = [];

// --------------------------------------------
// HELPERS
// --------------------------------------------

function deliveryEscape(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function deliveryMoney(value) {
    return "₦" + Number(value || 0).toLocaleString("en-NG");
}

function deliveryMessage(elementId, message, isError = false) {
    const element = document.getElementById(elementId);

    if (!element) return;

    element.textContent = message;
    element.classList.toggle("error-message", isError);
}

function clearDeliveryMethodForm() {
    document.getElementById("deliveryMethodForm").reset();
    document.getElementById("deliveryMethodId").value = "";
    document.getElementById("deliveryMethodActive").checked = true;
    deliveryMessage("deliveryMethodMessage", "");
}

function clearDeliveryRateForm() {
    document.getElementById("deliveryRateForm").reset();
    document.getElementById("deliveryRateId").value = "";
    document.getElementById("deliveryRateActive").checked = true;
    deliveryMessage("deliveryRateMessage", "");
}

// --------------------------------------------
// LOAD ALL DELIVERY SETTINGS
// --------------------------------------------

async function loadDeliverySettings() {
    deliveryMessage("deliverySettingsMessage", "Loading settings...");
    deliveryMessage("deliveryMethodMessage", "");
    deliveryMessage("deliveryRateMessage", "");

    await loadDeliveryMethods();

    await Promise.all([
        loadFreeDeliverySettings(),
        loadDeliveryRates()
    ]);
}

// --------------------------------------------
// FREE DELIVERY SETTINGS
// --------------------------------------------

async function loadFreeDeliverySettings() {
    const { data, error } = await deliveryDB
        .from("delivery_settings")
        .select("*")
        .eq("id", true)
        .maybeSingle();

    if (error) {
        deliveryMessage(
            "deliverySettingsMessage",
            "Could not load free delivery settings: " + error.message,
            true
        );
        return;
    }

    if (!data) {
        deliveryMessage(
            "deliverySettingsMessage",
            "No delivery settings record was found. Please check your database setup.",
            true
        );
        return;
    }

    document.getElementById("freeDeliveryEnabled").checked =
        Boolean(data.free_delivery_enabled);

    document.getElementById("freeDeliveryThreshold").value =
        Number(data.free_delivery_threshold || 100000);

    deliveryMessage("deliverySettingsMessage", "");
}

document
    .getElementById("deliverySettingsForm")
    .addEventListener("submit", async event => {

        event.preventDefault();

        const button = document.getElementById(
            "saveDeliverySettingsButton"
        );

        const enabled = document.getElementById(
            "freeDeliveryEnabled"
        ).checked;

        const threshold = Number(
            document.getElementById("freeDeliveryThreshold").value
        );

        if (!Number.isFinite(threshold) || threshold < 0) {
            deliveryMessage(
                "deliverySettingsMessage",
                "Enter a valid free delivery amount.",
                true
            );
            return;
        }

        button.disabled = true;
        button.textContent = "Saving...";

        const { error } = await deliveryDB
            .from("delivery_settings")
            .update({
                free_delivery_enabled: enabled,
                free_delivery_threshold: threshold,
                updated_at: new Date().toISOString()
            })
            .eq("id", true);

        button.disabled = false;
        button.textContent = "Save settings";

        if (error) {
            deliveryMessage(
                "deliverySettingsMessage",
                "Could not save settings: " + error.message,
                true
            );
            return;
        }

        deliveryMessage(
            "deliverySettingsMessage",
            "Free delivery settings saved successfully."
        );
    });

// --------------------------------------------
// DELIVERY METHODS
// --------------------------------------------

async function loadDeliveryMethods() {
    const container = document.getElementById("deliveryMethodsList");

    container.textContent = "Loading delivery methods...";

    const { data, error } = await deliveryDB
        .from("delivery_methods")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });

    if (error) {
        container.textContent = "Could not load delivery methods: " + error.message;
        return;
    }

    deliveryMethods = data || [];

    renderDeliveryMethods();
    populateDeliveryMethodSelect();
}

function renderDeliveryMethods() {
    const container = document.getElementById("deliveryMethodsList");

    if (!deliveryMethods.length) {
        container.innerHTML = `
            <p class="muted">No delivery methods have been added yet.</p>
        `;
        return;
    }

    container.innerHTML = deliveryMethods.map(method => `
        <div class="delivery-method-item">

            <div>
                <strong>${deliveryEscape(method.name)}</strong>

                <p>
                    ${deliveryEscape(method.description || "No description")}
                </p>

                <span class="delivery-status ${
                    method.is_active ? "active" : "inactive"
                }">
                    ${method.is_active ? "Active" : "Inactive"}
                </span>
            </div>

            <div class="delivery-method-actions">

                <button
                    type="button"
                    class="secondary-button"
                    data-edit-delivery-method="${deliveryEscape(method.id)}"
                >
                    Edit
                </button>

                <button
                    type="button"
                    class="secondary-button"
                    data-toggle-delivery-method="${deliveryEscape(method.id)}"
                >
                    ${method.is_active ? "Deactivate" : "Activate"}
                </button>

            </div>

        </div>
    `).join("");

    container.querySelectorAll("[data-edit-delivery-method]")
        .forEach(button => {
            button.addEventListener("click", () => {
                editDeliveryMethod(button.dataset.editDeliveryMethod);
            });
        });

    container.querySelectorAll("[data-toggle-delivery-method]")
        .forEach(button => {
            button.addEventListener("click", () => {
                toggleDeliveryMethod(
                    button.dataset.toggleDeliveryMethod
                );
            });
        });
}

function populateDeliveryMethodSelect() {
    const select = document.getElementById("deliveryRateMethod");
    const previousValue = select.value;

    select.innerHTML = `
        <option value="">Select method</option>
        ${deliveryMethods
            .filter(method => method.is_active)
            .map(method => `
                <option value="${deliveryEscape(method.id)}">
                    ${deliveryEscape(method.name)}
                </option>
            `).join("")}
    `;

    if (
        previousValue &&
        deliveryMethods.some(method =>
            method.id === previousValue && method.is_active
        )
    ) {
        select.value = previousValue;
    }
}

document
    .getElementById("deliveryMethodForm")
    .addEventListener("submit", async event => {

        event.preventDefault();

        const button = document.getElementById(
            "saveDeliveryMethodButton"
        );

        const id = document.getElementById(
            "deliveryMethodId"
        ).value;

        const name = document.getElementById(
            "deliveryMethodName"
        ).value.trim();

        const description = document.getElementById(
            "deliveryMethodDescription"
        ).value.trim();

        const isActive = document.getElementById(
            "deliveryMethodActive"
        ).checked;

        if (!name) {
            deliveryMessage(
                "deliveryMethodMessage",
                "Enter a delivery method name.",
                true
            );
            return;
        }

        button.disabled = true;
        button.textContent = "Saving...";

        let result;

        if (id) {
            result = await deliveryDB
                .from("delivery_methods")
                .update({
                    name,
                    description,
                    is_active: isActive
                })
                .eq("id", id);
        } else {
            result = await deliveryDB
                .from("delivery_methods")
                .insert({
                    name,
                    description,
                    is_active: isActive,
                    sort_order: deliveryMethods.length + 1
                });
        }

        button.disabled = false;
        button.textContent = "Save method";

        if (result.error) {
            deliveryMessage(
                "deliveryMethodMessage",
                "Could not save method: " + result.error.message,
                true
            );
            return;
        }

        clearDeliveryMethodForm();

        deliveryMessage(
            "deliveryMethodMessage",
            id ? "Delivery method updated." : "Delivery method added."
        );

        await loadDeliveryMethods();
    });

function editDeliveryMethod(id) {
    const method = deliveryMethods.find(
        item => String(item.id) === String(id)
    );

    if (!method) return;

    document.getElementById("deliveryMethodId").value = method.id;
    document.getElementById("deliveryMethodName").value = method.name || "";
    document.getElementById("deliveryMethodDescription").value =
        method.description || "";

    document.getElementById("deliveryMethodActive").checked =
        Boolean(method.is_active);

    document.getElementById("deliveryMethodName").scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
}

async function toggleDeliveryMethod(id) {
    const method = deliveryMethods.find(
        item => String(item.id) === String(id)
    );

    if (!method) return;

    const action = method.is_active ? "deactivate" : "activate";


    const confirmed = await window.hueConfirm({
  title: `${action === "deactivate" ? "Deactivate" : "Activate"} delivery method?`,
  message: `Are you sure you want to ${action} ${method.name}?`,
  confirmText: action.toUpperCase(),
  cancelText: "CANCEL",
  danger: action === "deactivate"
    });

    if (!confirmed) return;


    const { error } = await deliveryDB
        .from("delivery_methods")
        .update({
            is_active: !method.is_active
        })
        .eq("id", id);

    if (error) {
        deliveryMessage(
            "deliveryMethodMessage",
            "Could not update method: " + error.message,
            true
        );
        return;
    }

    await loadDeliveryMethods();
}

document
    .getElementById("cancelDeliveryMethodButton")
    .addEventListener("click", clearDeliveryMethodForm);

// --------------------------------------------
// DELIVERY RATES
// --------------------------------------------

async function loadDeliveryRates() {
    const container = document.getElementById("deliveryRatesList");

    container.textContent = "Loading delivery rates...";

    const { data, error } = await deliveryDB
        .from("delivery_rates")
        .select("*")
        .order("state", { ascending: true })
        .order("city", { ascending: true });

    if (error) {
        container.textContent = "Could not load delivery rates: " + error.message;
        return;
    }

    deliveryRates = data || [];

    renderDeliveryRates();
}

function getRateLocation(rate) {
    if (rate.city && rate.state) {
        return `${rate.city}, ${rate.state}`;
    }

    if (rate.state) {
        return `${rate.state} — all cities`;
    }

    return "Default rate — all locations without a specific rate";
}

function renderDeliveryRates() {
    const container = document.getElementById("deliveryRatesList");

    if (!deliveryRates.length) {
        container.innerHTML = `
            <p class="muted">
                No delivery rates have been configured yet.
            </p>
        `;
        return;
    }

    const methodName = id => {
        const method = deliveryMethods.find(
            item => String(item.id) === String(id)
        );

        return method ? method.name : "Unavailable method";
    };

    container.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Delivery method</th>
                    <th>Location</th>
                    <th>Fee</th>
                    <th>Status</th>
                    <th>Actions</th>
                </tr>
            </thead>

            <tbody>
                ${deliveryRates.map(rate => `
                    <tr>
                        <td>${deliveryEscape(methodName(rate.delivery_method_id))}</td>

                        <td>${deliveryEscape(getRateLocation(rate))}</td>

                        <td>${deliveryMoney(rate.fee)}</td>

                        <td>
                            <span class="delivery-status ${
                                rate.is_active ? "active" : "inactive"
                            }">
                                ${rate.is_active ? "Active" : "Inactive"}
                            </span>
                        </td>

                        <td>
                            <div class="table-actions">
                                <button
                                    type="button"
                                    data-edit-delivery-rate="${deliveryEscape(rate.id)}"
                                >
                                    Edit
                                </button>

                                <button
                                    type="button"
                                    class="delete-button"
                                    data-delete-delivery-rate="${deliveryEscape(rate.id)}"
                                >
                                    Delete
                                </button>
                            </div>
                        </td>
                    </tr>
                `).join("")}
            </tbody>
        </table>
    `;

    container.querySelectorAll("[data-edit-delivery-rate]")
        .forEach(button => {
            button.addEventListener("click", () => {
                editDeliveryRate(button.dataset.editDeliveryRate);
            });
        });

    container.querySelectorAll("[data-delete-delivery-rate]")
        .forEach(button => {
            button.addEventListener("click", () => {
                deleteDeliveryRate(button.dataset.deleteDeliveryRate);
            });
        });
}

document
    .getElementById("deliveryRateForm")
    .addEventListener("submit", async event => {

        event.preventDefault();

        const button = document.getElementById(
            "saveDeliveryRateButton"
        );

        const id = document.getElementById(
            "deliveryRateId"
        ).value;

        const methodId = document.getElementById(
            "deliveryRateMethod"
        ).value;

        const stateValue = document.getElementById(
            "deliveryRateState"
        ).value.trim();

        const cityValue = document.getElementById(
            "deliveryRateCity"
        ).value.trim();

        const fee = Number(
            document.getElementById("deliveryRateFee").value
        );

        const isActive = document.getElementById(
            "deliveryRateActive"
        ).checked;

        if (!methodId) {
            deliveryMessage(
                "deliveryRateMessage",
                "Select a delivery method.",
                true
            );
            return;
        }

        if (!Number.isFinite(fee) || fee < 0) {
            deliveryMessage(
                "deliveryRateMessage",
                "Enter a valid delivery fee.",
                true
            );
            return;
        }

        if (cityValue && !stateValue) {
            deliveryMessage(
                "deliveryRateMessage",
                "Select or enter a state before entering a city.",
                true
            );
            return;
        }

        const state = stateValue || null;
        const city = cityValue || null;

        // Prevent duplicate location entries for the same method.
        const duplicate = deliveryRates.find(rate =>
            String(rate.id) !== String(id) &&
            String(rate.delivery_method_id) === String(methodId) &&
            String(rate.state || "").trim().toLowerCase() ===
                String(state || "").trim().toLowerCase() &&
            String(rate.city || "").trim().toLowerCase() ===
                String(city || "").trim().toLowerCase()
        );

        if (duplicate) {
            deliveryMessage(
                "deliveryRateMessage",
                "A rate already exists for this delivery method and location. Edit the existing rate instead.",
                true
            );
            return;
        }

        button.disabled = true;
        button.textContent = "Saving...";

        const rateData = {
            delivery_method_id: methodId,
            state,
            city,
            fee,
            is_active: isActive
        };

        let result;

        if (id) {
            result = await deliveryDB
                .from("delivery_rates")
                .update(rateData)
                .eq("id", id);
        } else {
            result = await deliveryDB
                .from("delivery_rates")
                .insert(rateData);
        }

        button.disabled = false;
        button.textContent = "Save delivery rate";

        if (result.error) {
            deliveryMessage(
                "deliveryRateMessage",
                "Could not save rate: " + result.error.message,
                true
            );
            return;
        }

        clearDeliveryRateForm();

        deliveryMessage(
            "deliveryRateMessage",
            id ? "Delivery rate updated." : "Delivery rate added."
        );

        await loadDeliveryRates();
    });

function editDeliveryRate(id) {
    const rate = deliveryRates.find(
        item => String(item.id) === String(id)
    );

    if (!rate) return;

    document.getElementById("deliveryRateId").value = rate.id;
    document.getElementById("deliveryRateMethod").value =
        rate.delivery_method_id;

    document.getElementById("deliveryRateState").value =
        rate.state || "";

    document.getElementById("deliveryRateCity").value =
        rate.city || "";

    document.getElementById("deliveryRateFee").value =
        rate.fee ?? "";

    document.getElementById("deliveryRateActive").checked =
        Boolean(rate.is_active);

    document.getElementById("deliveryRateMethod").scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
}

async function deleteDeliveryRate(id) {
    const rate = deliveryRates.find(
        item => String(item.id) === String(id)
    );

    if (!rate) return;

   
    const confirmed = await window.hueConfirm({
  title: "Delete delivery rate?",
  message: `Are you sure you want to delete the delivery rate for ${getRateLocation(rate)}?`,
  confirmText: "DELETE RATE",
  cancelText: "KEEP RATE",
  danger: true
    });

    if (!confirmed) return;


    const { error } = await deliveryDB
        .from("delivery_rates")
        .delete()
        .eq("id", id);

    if (error) {
        deliveryMessage(
            "deliveryRateMessage",
            "Could not delete rate: " + error.message,
            true
        );
        return;
    }

    deliveryMessage(
        "deliveryRateMessage",
        "Delivery rate deleted."
    );

    await loadDeliveryRates();
}

document
    .getElementById("cancelDeliveryRateButton")
    .addEventListener("click", clearDeliveryRateForm);

console.log("HUE delivery administration loaded.");