
(function () {
  "use strict";

  const db = window.supabaseClient;

  const form = document.getElementById("promotionForm");
  const formPanel = document.getElementById("promotionFormPanel");
  const table = document.getElementById("promotionsTable");

  if (!db || !form || !formPanel || !table) {
    console.error("Promotion manager could not initialise.");
    return;
  }

  const fields = {
    id: document.getElementById("promotionId"),
    title: document.getElementById("promotionTitle"),
    subtitle: document.getElementById("promotionSubtitle"),
    description: document.getElementById("promotionDescription"),
    imageFile: document.getElementById("promotionImageFile"),
    imageUrl: document.getElementById("promotionImageUrl"),
    imagePreview: document.getElementById("promotionImagePreview"),
    imageStatus: document.getElementById("promotionImageStatus"),
    buttonText: document.getElementById("promotionButtonText"),
    buttonUrl: document.getElementById("promotionButtonUrl"),
    start: document.getElementById("promotionStart"),
    end: document.getElementById("promotionEnd"),
    sortOrder: document.getElementById("promotionSortOrder"),
    active: document.getElementById("promotionIsActive"),
    message: document.getElementById("promotionMessage"),
    saveButton: document.getElementById("savePromotionButton"),
    formTitle: document.getElementById("promotionFormTitle"),
  };

  let promotions = [];

  // Hide the old image-upload controls.
  function hideOldImageControls() {
    [
      fields.imageFile,
      fields.imagePreview,
      fields.imageStatus,
      fields.imageUrl,
    ].forEach((element) => {
      if (element) {
        element.hidden = true;
      }
    });

    const imageLabel = form.querySelector(
      'label[for="promotionImageFile"]'
    );

    if (imageLabel) imageLabel.hidden = true;

    const imageUrlLabel = form.querySelector(
      'label[for="promotionImageUrl"]'
    );

    if (imageUrlLabel) imageUrlLabel.hidden = true;
  }

  hideOldImageControls();

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => {
      const entities = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      };

      return entities[character];
    });
  }

  function toLocalDateTime(value) {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    const localDate = new Date(
      date.getTime() - date.getTimezoneOffset() * 60000
    );

    return localDate.toISOString().slice(0, 16);
  }

  function dateInputToISO(value) {
    if (!value) return null;

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      throw new Error("Please enter a valid promotion date.");
    }

    return date.toISOString();
  }

  function resetForm() {
    form.reset();

    fields.id.value = "";
    fields.buttonText.value = "Shop now";
    fields.sortOrder.value = "0";
    fields.active.checked = true;

    if (fields.imageFile) fields.imageFile.value = "";
    if (fields.imageUrl) fields.imageUrl.value = "";
    if (fields.imageStatus) fields.imageStatus.textContent = "";

    fields.message.textContent = "";
    fields.formTitle.textContent = "Create promotion";
    fields.saveButton.textContent = "Save promotion";
  }

  function openForm() {
    formPanel.classList.remove("hidden");

    formPanel.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  async function loadPromotions() {
    table.textContent = "Loading promotions...";

    const { data, error } = await db
      .from("store_promotions")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Promotion loading error:", error);
      table.textContent = error.message;
      return;
    }

    promotions = data || [];
    renderPromotions();
  }

  function renderPromotions() {
    if (!promotions.length) {
      table.textContent =
        "No promotions have been created yet. Create your first campaign above.";

      return;
    }

    const rows = promotions.map((promotion) => {
      return `
        <tr>
          <td>
            <strong>${escapeHTML(promotion.title)}</strong>
            <br>
            <small>${escapeHTML(promotion.subtitle || "")}</small>
          </td>

          <td>
            ${escapeHTML(promotion.button_text || "Shop now")}
          </td>

          <td>
            ${Number(promotion.sort_order || 0)}
          </td>

          <td>
            <span class="promotion-status ${
              promotion.is_active ? "is-active" : "is-inactive"
            }">
              ${promotion.is_active ? "Active" : "Inactive"}
            </span>
          </td>

          <td>
            <div class="table-actions">
              <button
                type="button"
                data-promotion-edit="${escapeHTML(promotion.id)}"
              >
                Edit
              </button>

              <button
                type="button"
                class="secondary-button"
                data-promotion-toggle="${escapeHTML(promotion.id)}"
              >
                ${promotion.is_active ? "Deactivate" : "Activate"}
              </button>

              <button
                type="button"
                class="delete-button"
                data-promotion-delete="${escapeHTML(promotion.id)}"
              >
                Delete
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join("");

    table.innerHTML = `
      <table class="promotions-table">
        <thead>
          <tr>
            <th>Campaign</th>
            <th>Button</th>
            <th>Order</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>

        <tbody>${rows}</tbody>
      </table>
    `;

    table.querySelectorAll("[data-promotion-edit]").forEach((button) => {
      button.addEventListener("click", () => {
        editPromotion(button.dataset.promotionEdit);
      });
    });

    table.querySelectorAll("[data-promotion-toggle]").forEach((button) => {
      button.addEventListener("click", () => {
        togglePromotion(button.dataset.promotionToggle);
      });
    });

    table.querySelectorAll("[data-promotion-delete]").forEach((button) => {
      button.addEventListener("click", () => {
        deletePromotion(button.dataset.promotionDelete);
      });
    });
  }

  function editPromotion(id) {
    const promotion = promotions.find(
      (item) => String(item.id) === String(id)
    );

    if (!promotion) return;

    resetForm();

    fields.id.value = promotion.id;
    fields.title.value = promotion.title || "";
    fields.subtitle.value = promotion.subtitle || "";
    fields.description.value = promotion.description || "";
    fields.buttonText.value = promotion.button_text || "Shop now";
    fields.buttonUrl.value = promotion.button_url || "";
    fields.start.value = toLocalDateTime(promotion.starts_at);
    fields.end.value = toLocalDateTime(promotion.ends_at);
    fields.sortOrder.value = promotion.sort_order ?? 0;
    fields.active.checked = Boolean(promotion.is_active);

    fields.formTitle.textContent = "Edit promotion";
    fields.saveButton.textContent = "Update promotion";

    openForm();
  }

  const addButton = document.getElementById("addPromotionButton");
  const cancelButton = document.getElementById("cancelPromotionButton");

  if (addButton) {
    addButton.addEventListener("click", () => {
      resetForm();
      openForm();
    });
  }

  if (cancelButton) {
    cancelButton.addEventListener("click", () => {
      formPanel.classList.add("hidden");
      resetForm();
    });
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    fields.saveButton.disabled = true;
    fields.saveButton.textContent = "Saving...";
    fields.message.textContent = "";

    try {
      const title = fields.title.value.trim();

      if (!title) {
        throw new Error("Enter a promotion title.");
      }

      const startDate = dateInputToISO(fields.start.value);
      const endDate = dateInputToISO(fields.end.value);

      if (
        startDate &&
        endDate &&
        new Date(endDate).getTime() < new Date(startDate).getTime()
      ) {
        throw new Error(
          "The end date cannot be earlier than the start date."
        );
      }

      const promotionData = {
        title,
        subtitle: fields.subtitle.value.trim() || null,
        description: fields.description.value.trim() || null,

        // Text-only campaign: no banner images.
        image_url: null,
        mobile_image_url: null,

        button_text: fields.buttonText.value.trim() || "Shop now",
        button_url: fields.buttonUrl.value.trim() || null,
        placement: "homepage",
        is_active: fields.active.checked,
        sort_order: Math.max(0, Number(fields.sortOrder.value) || 0),
        starts_at: startDate,
        ends_at: endDate,
        updated_at: new Date().toISOString(),
      };

      fields.message.textContent = "Saving promotion...";

      let result;

      if (fields.id.value) {
        result = await db
          .from("store_promotions")
          .update(promotionData)
          .eq("id", fields.id.value);
      } else {
        result = await db
          .from("store_promotions")
          .insert(promotionData);
      }

      if (result.error) throw result.error;

      fields.message.textContent = "Promotion saved successfully.";

      formPanel.classList.add("hidden");
      resetForm();

      await loadPromotions();

    } catch (error) {
      console.error("Promotion save error:", error);

      fields.message.textContent =
        error.message || "Unable to save promotion.";

    } finally {
      fields.saveButton.disabled = false;

      fields.saveButton.textContent = fields.id.value
        ? "Update promotion"
        : "Save promotion";
    }
  });

  
async function togglePromotion(id) {
  const promotion = promotions.find(
    (item) => String(item.id) === String(id)
  );

  if (!promotion) return;

  const { error } = await db
    .from("store_promotions")
    .update({
      is_active: !promotion.is_active,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) {
    window.hueNotify(error.message, "error");
    return;
  }

  window.hueNotify(
    promotion.is_active
      ? "Promotion deactivated successfully."
      : "Promotion activated successfully.",
    "success"
  );

  await loadPromotions();
}


  
async function deletePromotion(id) {
  const promotion = promotions.find(
    (item) => String(item.id) === String(id)
  );

  if (!promotion) return;

  const confirmed = await window.hueConfirm({
    title: "Delete promotion?",
    message: `Are you sure you want to delete "${promotion.title}"? This action cannot be undone.`,
    confirmText: "DELETE PROMOTION",
    cancelText: "KEEP PROMOTION",
    danger: true
  });

  if (!confirmed) return;

  const { error } = await db
    .from("store_promotions")
    .delete()
    .eq("id", id);

  if (error) {
    window.hueNotify(error.message, "error");
    return;
  }

  window.hueNotify("Promotion deleted successfully.", "success");

  await loadPromotions();
}


  document
    .querySelectorAll('.nav-link[data-section="promotions"]')
    .forEach((button) => {
      button.addEventListener("click", () => {
        document.getElementById("pageTitle").textContent = "Promotions";
        loadPromotions();
      });
    });

  window.loadPromotions = loadPromotions;

})();
