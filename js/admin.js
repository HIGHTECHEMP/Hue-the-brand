const db = window.supabaseClient;

const loginSection = document.getElementById("loginSection");
const dashboard = document.getElementById("dashboard");
const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const dashboardMessage = document.getElementById("dashboardMessage");

/* =========================================
   HUE THE BRAND — CUSTOM ADMIN MESSAGES
========================================= */

(function () {
  if (window.hueNotify && window.hueConfirm) return;

  function addHueMessageStyles() {
    if (document.getElementById("hueAdminMessageStyles")) return;

    const style = document.createElement("style");
    style.id = "hueAdminMessageStyles";

    style.textContent = `
      .hue-admin-toast {
        position: fixed;
        top: 24px;
        right: 24px;
        z-index: 100000;
        width: min(380px, calc(100% - 32px));
        padding: 17px 21px;
        background: #48202c;
        color: #fff;
        border-left: 3px solid #bd9a65;
        box-shadow: 0 12px 35px rgba(40,16,24,.2);
        font: 12px/1.6 "DM Sans", sans-serif;
        opacity: 0;
        visibility: hidden;
        transform: translateY(-10px);
        transition: .25s ease;
      }

      .hue-admin-toast.is-visible {
        opacity: 1;
        visibility: visible;
        transform: translateY(0);
      }

      .hue-admin-toast.success { border-left-color: #bdcda9; }
      .hue-admin-toast.error { border-left-color: #d99a9a; }

      .hue-confirm-overlay {
        position: fixed;
        inset: 0;
        z-index: 100001;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        background: rgba(25, 12, 16, .55);
        opacity: 0;
        visibility: hidden;
        transition: .2s ease;
      }

      .hue-confirm-overlay.is-visible {
        opacity: 1;
        visibility: visible;
      }

      .hue-confirm-box {
        width: min(430px, 100%);
        padding: 32px;
        background: #fbf9f5;
        border-top: 3px solid #bd9a65;
        box-shadow: 0 20px 60px rgba(0,0,0,.2);
        transform: translateY(10px);
        transition: .2s ease;
      }

      .hue-confirm-overlay.is-visible .hue-confirm-box {
        transform: translateY(0);
      }

      .hue-confirm-eyebrow {
        margin: 0 0 12px;
        color: #75434c;
        font: 700 9px "DM Sans", sans-serif;
        letter-spacing: 2px;
      }

      .hue-confirm-box h3 {
        margin: 0 0 12px;
        color: #3d1923;
        font: 500 25px "Playfair Display", serif;
      }

      .hue-confirm-box p {
        margin: 0;
        color: #655c60;
        font: 13px/1.7 "DM Sans", sans-serif;
      }

      .hue-confirm-actions {
        display: flex;
        justify-content: flex-end;
        gap: 10px;
        margin-top: 28px;
      }

      .hue-confirm-actions button {
        min-height: 42px;
        padding: 0 18px;
        border: 1px solid #48202c;
        cursor: pointer;
        font: 600 10px "DM Sans", sans-serif;
        letter-spacing: .8px;
      }

      .hue-confirm-cancel {
        background: transparent;
        color: #48202c;
      }

      .hue-confirm-accept {
        background: #48202c;
        color: #fff;
      }

      .hue-confirm-accept.danger {
        background: #a33e46;
        border-color: #a33e46;
      }

      @media(max-width: 480px) {
        .hue-admin-toast {
          top: 15px;
          right: 15px;
        }

        .hue-confirm-box {
          padding: 25px 21px;
        }
      }
    `;

    document.head.appendChild(style);
  }

  window.hueNotify = function (message, type = "success") {
    addHueMessageStyles();

    let toast = document.querySelector(".hue-admin-toast");

    if (!toast) {
      toast = document.createElement("div");
      toast.className = "hue-admin-toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.className = `hue-admin-toast ${type}`;

    requestAnimationFrame(() => {
      toast.classList.add("is-visible");
    });

    clearTimeout(toast._hueTimer);

    toast._hueTimer = setTimeout(() => {
      toast.classList.remove("is-visible");
    }, 3500);
  };

  window.hueConfirm = function ({
    title = "Please confirm",
    message = "Are you sure you want to continue?",
    confirmText = "CONFIRM",
    cancelText = "CANCEL",
    danger = false,
  } = {}) {
    addHueMessageStyles();

    return new Promise((resolve) => {
      const overlay = document.createElement("div");
      overlay.className = "hue-confirm-overlay";

      overlay.innerHTML = `
        <div class="hue-confirm-box" role="dialog"
             aria-modal="true" aria-labelledby="hueConfirmTitle">
          <p class="hue-confirm-eyebrow">HUE THE BRAND</p>
          <h3 id="hueConfirmTitle"></h3>
          <p class="hue-confirm-message"></p>
          <div class="hue-confirm-actions">
            <button type="button" class="hue-confirm-cancel"></button>
            <button type="button" class="hue-confirm-accept"></button>
          </div>
        </div>
      `;

      overlay.querySelector("h3").textContent = title;
      overlay.querySelector(".hue-confirm-message").textContent = message;

      const cancelButton = overlay.querySelector(".hue-confirm-cancel");
      const acceptButton = overlay.querySelector(".hue-confirm-accept");

      cancelButton.textContent = cancelText;
      acceptButton.textContent = confirmText;

      acceptButton.classList.toggle("danger", danger);

      document.body.appendChild(overlay);

      let finished = false;

      function close(result) {
        if (finished) return;
        finished = true;

        document.removeEventListener("keydown", handleKeydown);
        overlay.remove();
        resolve(result);
      }

      function handleKeydown(event) {
        if (event.key === "Escape") close(false);
      }

      cancelButton.addEventListener("click", () => close(false));
      acceptButton.addEventListener("click", () => close(true));

      overlay.addEventListener("click", (event) => {
        if (event.target === overlay) close(false);
      });

      document.addEventListener("keydown", handleKeydown);

      requestAnimationFrame(() => {
        overlay.classList.add("is-visible");
        cancelButton.focus();
      });
    });
  };
})();

let currentProducts = [];
let currentOrders = [];

let activeProductCategory = "all";
let activeOrderFilters = {
  search: "",
  payment: "all",
  status: "all",
  date: "all",
};

function showLogin(message = "") {
  dashboard.classList.add("hidden");
  loginSection.classList.remove("hidden");
  loginMessage.textContent = message;
}

function showDashboard(user) {
  loginSection.classList.add("hidden");
  dashboard.classList.remove("hidden");
  document.getElementById("adminEmailDisplay").textContent = user.email;
}

// CHECK ADMIN ACCESS
async function verifyAdmin(user) {
  const { data, error } = await db.rpc("is_store_admin");

  if (error || data !== true) {
    await db.auth.signOut();
    showLogin("This account is not authorised to access the admin dashboard.");
    return false;
  }

  showDashboard(user);
  await loadDashboard();
  return true;
}

// LOGIN
loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const button = document.getElementById("loginButton");
  button.disabled = true;
  button.textContent = "Signing in...";
  loginMessage.textContent = "";

  const email = document.getElementById("adminEmail").value.trim();
  const password = document.getElementById("adminPassword").value;

  const { data, error } = await db.auth.signInWithPassword({
    email,
    password,
  });

  button.disabled = false;
  button.textContent = "Sign in";

  if (error) {
    loginMessage.textContent = error.message;
    return;
  }

  await verifyAdmin(data.user);
});

// SESSION CHECK
async function checkSession() {
  const { data, error } = await db.auth.getSession();

  if (error || !data.session) {
    showLogin();
    return;
  }

  await verifyAdmin(data.session.user);
}

// LOGOUT
document.getElementById("logoutButton").addEventListener("click", async () => {
  await db.auth.signOut();
  showLogin("You have signed out.");
});

// =====================================
// NAVIGATION
// =====================================

const pageTitles = {
  overview: "Overview",
  products: "Product management",
  orders: "Order management",
  delivery: "Delivery management",
  promotions: "Promotions",
};

function navigateToSection(section) {
  const target = document.getElementById(section + "Section");

  if (!target) return;

  document.querySelectorAll(".page-section").forEach((page) => {
    page.classList.add("hidden");
  });

  target.classList.remove("hidden");

  document.querySelectorAll(".nav-link").forEach((link) => {
    link.classList.toggle("active", link.dataset.section === section);
  });

  const title = document.getElementById("pageTitle");

  if (title) {
    title.textContent = pageTitles[section] || section;
  }

  if (section === "overview") loadDashboard();
  if (section === "products") loadProducts();
  if (section === "orders") loadOrders();
  if (section === "delivery") loadDeliverySettings();
  if (section === "promotions") {
    if (typeof window.loadPromotions === "function") {
      window.loadPromotions();
    }
  }
}

document.querySelectorAll(".nav-link").forEach((button) => {
  button.addEventListener("click", () => {
    navigateToSection(button.dataset.section);
  });
});

// Buttons that navigate to another admin section
document.querySelectorAll("[data-section-link]").forEach((button) => {
  button.addEventListener("click", () => {
    navigateToSection(button.dataset.sectionLink);
  });
});

// DASHBOARD OVERVIEW
async function loadDashboard() {
  const [productsResult, ordersResult] = await Promise.all([
    db.from("products").select("id, stock"),
    db.from("orders").select("id, order_status"),
  ]);

  if (productsResult.error || ordersResult.error) {
    dashboardMessage.textContent = "Could not load dashboard information.";
    return;
  }

  const products = productsResult.data || [];
  const orders = ordersResult.data || [];

  document.getElementById("totalProducts").textContent = products.length;
  document.getElementById("totalOrders").textContent = orders.length;

  document.getElementById("pendingOrders").textContent = orders.filter(
    (order) => order.order_status === "pending",
  ).length;

  document.getElementById("lowStock").textContent = products.filter(
    (product) => product.stock <= 5,
  ).length;

  await loadRecentOrders();
}

async function loadRecentOrders() {
  const container = document.getElementById("recentOrders");

  const { data, error } = await db
    .from("orders")
    .select("reference, customer_name, total, order_status, created_at")
    .order("created_at", { ascending: false })
    .limit(5);

  if (error) {
    container.textContent = "Unable to load recent orders.";
    return;
  }

  renderOrdersTable(container, data);
}

// =====================================
// R2 PRODUCT IMAGE UPLOAD
// =====================================

const productImageFile = document.getElementById("productImageFile");
const productImagePreview = document.getElementById("productImagePreview");
const productImageStatus = document.getElementById("productImageStatus");

// IMAGE SELECTION AND PREVIEW
productImageFile.addEventListener("change", () => {
  const file = productImageFile.files?.[0];

  if (!file) {
    productImagePreview.classList.add("hidden");
    productImageStatus.textContent = "";
    return;
  }

  const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/avif"];

  if (!allowedTypes.includes(file.type)) {
    productImageFile.value = "";
    productImageStatus.textContent = "Choose a JPG, PNG, WebP or AVIF image.";

    productImagePreview.classList.add("hidden");
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    productImageFile.value = "";
    productImageStatus.textContent = "Image must be 5 MB or smaller.";

    productImagePreview.classList.add("hidden");
    return;
  }

  productImagePreview.src = URL.createObjectURL(file);
  productImagePreview.classList.remove("hidden");

  productImageStatus.textContent =
    "Image selected. It will upload when you save the product.";
});

// UPLOAD IMAGE TO CLOUDFLARE R2

async function uploadProductImage(file) {
  const maxUploadSize = 5 * 1024 * 1024; // 5 MB
  const maxDimension = 2400;

  // Decode the original image
  let imageBitmap;

  try {
    imageBitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This image could not be opened. Try another image.");
  }

  try {
    // Calculate proportional dimensions without cropping
    const scale = Math.min(
      1,
      maxDimension / Math.max(imageBitmap.width, imageBitmap.height),
    );

    const width = Math.round(imageBitmap.width * scale);
    const height = Math.round(imageBitmap.height * scale);

    // Draw the image onto a canvas
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Could not process this image.");
    }

    // Preserve transparency
    context.clearRect(0, 0, width, height);
    context.drawImage(imageBitmap, 0, 0, width, height);

    // Convert to WebP and compress
    const createWebP = (quality) =>
      new Promise((resolve, reject) => {
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob);
            } else {
              reject(new Error("Image conversion failed."));
            }
          },
          "image/webp",
          quality,
        );
      });

    let quality = 0.9;
    let optimizedImage = await createWebP(quality);

    while (optimizedImage.size > maxUploadSize && quality > 0.5) {
      quality -= 0.1;
      optimizedImage = await createWebP(quality);
    }

    if (optimizedImage.size > maxUploadSize) {
      throw new Error(
        "This image is still too large after compression. Use a smaller image.",
      );
    }

    // Give the converted image a WebP filename
    const webpFile = new File(
      [optimizedImage],
      `${file.name.replace(/\.[^/.]+$/, "")}.webp`,
      {
        type: "image/webp",
        lastModified: Date.now(),
      },
    );

    // Request a temporary upload URL from Supabase
    const { data, error } = await db.functions.invoke("r2-upload-url", {
      body: {
        contentType: webpFile.type,
        fileSize: webpFile.size,
      },
    });

    if (error) {
      throw new Error(error.message || "Could not prepare image upload.");
    }

    if (!data?.uploadUrl || !data?.publicUrl) {
      throw new Error(
        data?.error ||
          "Image upload URL was not returned. Check R2_PUBLIC_BASE_URL.",
      );
    }

    // Upload the optimised WebP image to R2
    const uploadResponse = await fetch(data.uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": webpFile.type,
      },
      body: webpFile,
    });

    if (!uploadResponse.ok) {
      throw new Error(
        `Image upload failed (${uploadResponse.status}). Check the R2 bucket CORS policy.`,
      );
    }

    return data.publicUrl;
  } finally {
    imageBitmap.close();
  }
}

// PRODUCT IMAGE AND VARIANT HELPERS

const additionalImagesInput = document.getElementById(
  "additionalProductImages",
);
const additionalImagesPreview = document.getElementById(
  "additionalImagesPreview",
);
const additionalImagesStatus = document.getElementById(
  "additionalImagesStatus",
);

const colourVariantsContainer = document.getElementById(
  "colourVariantsContainer",
);
const addColourVariantButton = document.getElementById(
  "addColourVariantButton",
);

const clothingSizesPanel = document.getElementById("clothingSizesPanel");
const shoeSizesPanel = document.getElementById("shoeSizesPanel");
const noSizesMessage = document.getElementById("noSizesMessage");

let existingAdditionalImages = [];
let existingColourVariants = [];

const allowedImageTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
];

function normalizeColourVariant(colour) {
  // Handle entries stored as JSON strings.
  for (let i = 0; i < 3 && typeof colour === "string"; i++) {
    try {
      colour = JSON.parse(colour);
    } catch {
      return {
        name: colour,
        value: "#54232F",
        images: [],
      };
    }
  }

  if (!colour || typeof colour !== "object" || Array.isArray(colour)) {
    return {
      name: "",
      value: "#54232F",
      images: [],
    };
  }

  let name = colour.name;

  // Some existing records contain another JSON object inside name.
  for (let i = 0; i < 3 && typeof name === "string"; i++) {
    try {
      const parsed = JSON.parse(name);

      if (parsed && typeof parsed === "object") {
        name = parsed.name || "";
      } else {
        break;
      }
    } catch {
      break;
    }
  }

  return {
    name: String(name || ""),
    value: /^#[0-9a-fA-F]{6}$/.test(colour.value || "")
      ? colour.value
      : "#54232F",
    images: Array.isArray(colour.images)
      ? colour.images.filter((url) => typeof url === "string" && url)
      : [],
  };
}

function validateImageFiles(files) {
  const maxOriginalSize = 15 * 1024 * 1024; // 15 MB

  for (const file of files) {
    if (!allowedImageTypes.includes(file.type)) {
      throw new Error("Use JPG, PNG, WebP or AVIF images only.");
    }

    if (file.size > maxOriginalSize) {
      throw new Error("Each original image must be 15 MB or smaller.");
    }
  }
}

function getSelectedSizes() {
  return Array.from(
    document.querySelectorAll('input[name="productSize"]:checked'),
  ).map((input) => input.value);
}

function setSelectedSizes(sizes = []) {
  const selected = sizes.map(String);

  document.querySelectorAll('input[name="productSize"]').forEach((input) => {
    input.checked = selected.includes(input.value);
  });
}

function updateSizeOptions() {
  const category = document.getElementById("productCategory").value;

  clothingSizesPanel.classList.toggle(
    "hidden",
    !["Men", "Women"].includes(category),
  );

  shoeSizesPanel.classList.toggle("hidden", category !== "Shoes");

  noSizesMessage.classList.toggle(
    "hidden",
    ["Men", "Women", "Shoes"].includes(category),
  );

  if (!["Men", "Women", "Shoes"].includes(category)) {
    setSelectedSizes([]);
  } else if (category === "Shoes") {
    document
      .querySelectorAll('#clothingSizesPanel input[name="productSize"]')
      .forEach((input) => (input.checked = false));
  } else {
    document
      .querySelectorAll('#shoeSizesPanel input[name="productSize"]')
      .forEach((input) => (input.checked = false));
  }
}

document
  .getElementById("productCategory")
  .addEventListener("change", updateSizeOptions);

additionalImagesInput.addEventListener("change", () => {
  const files = Array.from(additionalImagesInput.files || []);

  try {
    validateImageFiles(files);

    additionalImagesPreview.innerHTML = "";

    files.forEach((file) => {
      const image = document.createElement("img");
      image.className = "image-preview";
      image.alt = "Additional product image preview";
      image.src = URL.createObjectURL(file);
      additionalImagesPreview.appendChild(image);
    });

    additionalImagesStatus.textContent = `${files.length} additional image(s) selected.`;
  } catch (error) {
    additionalImagesInput.value = "";
    additionalImagesPreview.innerHTML = "";
    additionalImagesStatus.textContent = error.message;
  }
});

async function uploadImageFiles(files) {
  const uploadedUrls = [];

  for (const file of files) {
    const url = await uploadProductImage(file);
    uploadedUrls.push(url);
  }

  return uploadedUrls;
}

function addColourVariant(variant = {}) {
  const row = document.createElement("div");
  row.className = "variant-row";

  const nameLabel = document.createElement("label");
  nameLabel.textContent = "Colour name";

  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.className = "variant-colour-name";
  nameInput.placeholder = "e.g. Burgundy";
  nameInput.value = variant.name || "";
  nameInput.required = true;

  const valueLabel = document.createElement("label");
  valueLabel.textContent = "Colour swatch";

  const valueInput = document.createElement("input");
  valueInput.type = "color";
  valueInput.className = "variant-colour-value";
  valueInput.value = /^#[0-9a-fA-F]{6}$/.test(variant.value || "")
    ? variant.value
    : "#54232F";

  const colourControl = document.createElement("div");
  colourControl.className = "variant-colour-control";

  const colourPreview = document.createElement("span");
  colourPreview.className = "variant-colour-preview";
  colourPreview.style.backgroundColor = valueInput.value;
  colourPreview.setAttribute("aria-hidden", "true");

  const colourHex = document.createElement("span");
  colourHex.className = "variant-colour-hex";
  colourHex.textContent = valueInput.value.toUpperCase();

  valueInput.setAttribute("aria-label", "Choose colour swatch");

  valueInput.addEventListener("input", () => {
    colourPreview.style.backgroundColor = valueInput.value;
    colourHex.textContent = valueInput.value.toUpperCase();
  });

  colourControl.append(valueInput, colourPreview, colourHex);

  const imageLabel = document.createElement("label");
  imageLabel.textContent = "Images for this colour";

  const imageInput = document.createElement("input");
  imageInput.type = "file";
  imageInput.className = "variant-image-files";
  imageInput.accept = "image/jpeg,image/png,image/webp,image/avif";
  imageInput.multiple = true;

  const help = document.createElement("small");
  help.className = "image-upload-help";
  help.textContent =
    "Upload images showing this specific colour. Maximum 5 MB each.";

  const preview = document.createElement("div");
  preview.className = "variant-images-preview";

  const status = document.createElement("p");
  status.className = "message";

  const removeButton = document.createElement("button");
  removeButton.type = "button";
  removeButton.className = "remove-variant-button";
  removeButton.textContent = "Remove colour";

  const savedImages = Array.isArray(variant.images) ? variant.images : [];

  row.dataset.savedImages = JSON.stringify(savedImages);

  savedImages.forEach((url) => {
    const image = document.createElement("img");
    image.src = url;
    image.alt = `${variant.name || "Colour"} product image`;
    preview.appendChild(image);
  });

  imageInput.addEventListener("change", () => {
    const files = Array.from(imageInput.files || []);

    try {
      validateImageFiles(files);
      preview.innerHTML = "";

      savedImages.forEach((url) => {
        const image = document.createElement("img");
        image.src = url;
        image.alt = "Existing colour image";
        preview.appendChild(image);
      });

      files.forEach((file) => {
        const image = document.createElement("img");
        image.src = URL.createObjectURL(file);
        image.alt = "New colour image preview";
        preview.appendChild(image);
      });

      status.textContent = `${files.length} new image(s) selected.`;
    } catch (error) {
      imageInput.value = "";
      status.textContent = error.message;
    }
  });

  removeButton.addEventListener("click", () => {
    row.remove();
  });

  row.append(
    nameLabel,
    nameInput,
    valueLabel,
    colourControl,
    imageLabel,
    imageInput,
    help,
    preview,
    status,
    removeButton,
  );

  colourVariantsContainer.appendChild(row);
}

addColourVariantButton.addEventListener("click", () => {
  addColourVariant();
});

function clearProductImageControls() {
  productImageFile.value = "";
  additionalImagesInput.value = "";

  productImagePreview.removeAttribute("src");
  productImagePreview.classList.add("hidden");

  additionalImagesPreview.innerHTML = "";
  productImageStatus.textContent = "";
  additionalImagesStatus.textContent = "";

  existingAdditionalImages = [];
  existingColourVariants = [];
  colourVariantsContainer.innerHTML = "";
}

async function collectColourVariants() {
  const rows = Array.from(
    colourVariantsContainer.querySelectorAll(".variant-row"),
  );

  const variants = [];

  for (const row of rows) {
    const name = row.querySelector(".variant-colour-name").value.trim();
    const value = row.querySelector(".variant-colour-value").value;
    const imageInput = row.querySelector(".variant-image-files");

    if (!name) {
      throw new Error("Enter a name for every colour variant.");
    }

    let savedImages = [];

    try {
      savedImages = JSON.parse(row.dataset.savedImages || "[]");
    } catch {
      savedImages = [];
    }

    const newFiles = Array.from(imageInput.files || []);
    validateImageFiles(newFiles);

    variants.push({
      name,
      value,
      images: [...savedImages, ...(await uploadImageFiles(newFiles))],
    });
  }

  return variants;
}

// =====================================
// PRODUCT MANAGEMENT
// =====================================

// ADD PRODUCT BUTTON
document.getElementById("addProductButton").addEventListener("click", () => {
  resetProductForm();

  document.getElementById("productFormTitle").textContent = "Add a product";

  document.getElementById("productFormPanel").classList.remove("hidden");
});

// CANCEL PRODUCT FORM
document.getElementById("cancelProductButton").addEventListener("click", () => {
  document.getElementById("productFormPanel").classList.add("hidden");
});

// RESET PRODUCT FORM

function resetProductForm() {
  document.getElementById("productForm").reset();

  document.getElementById("productId").value = "";
  document.getElementById("productIsActive").checked = true;

  clearProductImageControls();
  setSelectedSizes([]);
  updateSizeOptions();

  document.getElementById("productMessage").textContent = "";
}

// LOAD PRODUCTS
// =====================================
// PRODUCT FILTERS AND CATEGORY MANAGEMENT
// =====================================

function getFilteredProducts() {
  const search =
    document.getElementById("productSearch")?.value.trim().toLowerCase() || "";

  const stockFilter =
    document.getElementById("productStockFilter")?.value || "all";

  const statusFilter =
    document.getElementById("productStatusFilter")?.value || "all";

  return currentProducts.filter((product) => {
    const categoryMatch =
      activeProductCategory === "all" ||
      product.category === activeProductCategory;

    const searchMatch =
      !search ||
      [product.name, product.category, product.slug].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(search),
      );

    const stock = Number(product.stock || 0);

    const stockMatch =
      stockFilter === "all" ||
      (stockFilter === "in-stock" && stock > 5) ||
      (stockFilter === "low-stock" && stock > 0 && stock <= 5) ||
      (stockFilter === "out-of-stock" && stock <= 0);

    const statusMatch =
      statusFilter === "all" ||
      (statusFilter === "active" && product.is_active) ||
      (statusFilter === "inactive" && !product.is_active);

    return categoryMatch && searchMatch && stockMatch && statusMatch;
  });
}

function renderProducts() {
  const container = document.getElementById("productsTable");
  const title = document.getElementById("productListTitle");

  if (!container) return;

  const products = getFilteredProducts();

  const categoryNames = {
    all: "All products",
    Men: "Men",
    Women: "Women",
    Shoes: "Shoes",
    Accessories: "Accessories",
  };

  if (title) {
    title.textContent = categoryNames[activeProductCategory] || "Products";
  }

  // Update category button counts
  document.querySelectorAll("[data-product-category]").forEach((button) => {
    const category = button.dataset.productCategory;

    button.classList.toggle("active", category === activeProductCategory);

    const count = currentProducts.filter((product) => {
      return category === "all" || product.category === category;
    }).length;

    const countElement = button.querySelector("[data-category-count]");

    if (countElement) {
      countElement.textContent = count;
    }
  });

  if (!products.length) {
    container.innerHTML = `
      <div class="empty-state">
        <p>No products match your current filters.</p>
        <button type="button" id="resetProductFilters">
          Clear filters
        </button>
      </div>
    `;

    document
      .getElementById("resetProductFilters")
      ?.addEventListener("click", clearProductFilters);

    return;
  }

  const categories = ["Men", "Women", "Shoes", "Accessories"];

  const groupedProducts =
    activeProductCategory === "all"
      ? categories
          .map((category) => ({
            category,
            products: products.filter(
              (product) => product.category === category,
            ),
          }))
          .filter((group) => group.products.length)
      : [
          {
            category: activeProductCategory,
            products,
          },
        ];

  container.innerHTML = groupedProducts
    .map((group) => {
      const rows = group.products
        .map((product) => {
          const stock = Number(product.stock || 0);

          const stockLabel =
            stock <= 0 ? "Out of stock" : stock <= 5 ? "Low stock" : "In stock";

          const stockClass =
            stock <= 0 ? "out-of-stock" : stock <= 5 ? "low-stock" : "in-stock";

          return `
            <tr>
              <td>
                <div class="admin-product-cell">
                  ${
                    product.image_url
                      ? `<img src="${escapeHTML(product.image_url)}"
                           alt="${escapeHTML(product.name)}"
                           class="admin-product-thumbnail">`
                      : ""
                  }
                  <div>
                    <strong>${escapeHTML(product.name)}</strong>
                    <small>${escapeHTML(product.slug || "")}</small>
                  </div>
                </div>
              </td>

              <td>₦${Number(product.price || 0).toLocaleString("en-NG")}</td>

              <td>
                <span class="stock-status ${stockClass}">
                  ${stockLabel}
                </span>
                <small>${stock} units</small>
              </td>

              <td>
                <span class="product-status ${
                  product.is_active ? "active" : "inactive"
                }">
                  ${product.is_active ? "Active" : "Inactive"}
                </span>
              </td>

              <td>
                <div class="table-actions">
                  <button type="button" data-edit="${escapeHTML(product.id)}">
                    Edit
                  </button>

                  <button
                    type="button"
                    class="delete-button"
                    data-delete="${escapeHTML(product.id)}"
                  >
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          `;
        })
        .join("");

      return `
        <section class="product-category-group">
          <div class="product-category-group-heading">
            <h3>${escapeHTML(group.category)}</h3>
            <span>${group.products.length} product(s)</span>
          </div>

          <div class="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        </section>
      `;
    })
    .join("");

  container.querySelectorAll("[data-edit]").forEach((button) => {
    button.addEventListener("click", () => {
      editProduct(button.dataset.edit);
    });
  });

  container.querySelectorAll("[data-delete]").forEach((button) => {
    button.addEventListener("click", () => {
      deleteProduct(button.dataset.delete);
    });
  });
}

// LOAD PRODUCTS
async function loadProducts() {
  const container = document.getElementById("productsTable");

  if (!container) return;

  container.textContent = "Loading products...";

  const { data, error } = await db
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    container.textContent = error.message;
    return;
  }

  currentProducts = data || [];

  renderProducts();
}

// CATEGORY NAVIGATION
document.querySelectorAll("[data-product-category]").forEach((button) => {
  button.addEventListener("click", () => {
    activeProductCategory = button.dataset.productCategory;
    renderProducts();
  });
});

// PRODUCT SEARCH AND FILTERS
document
  .getElementById("productSearch")
  ?.addEventListener("input", renderProducts);

document
  .getElementById("productStockFilter")
  ?.addEventListener("change", renderProducts);

document
  .getElementById("productStatusFilter")
  ?.addEventListener("change", renderProducts);

function clearProductFilters() {
  const search = document.getElementById("productSearch");
  const stock = document.getElementById("productStockFilter");
  const status = document.getElementById("productStatusFilter");

  if (search) search.value = "";
  if (stock) stock.value = "all";
  if (status) status.value = "all";

  activeProductCategory = "all";
  renderProducts();
}

// EDIT PRODUCT

function editProduct(id) {
  const product = currentProducts.find(
    (item) => String(item.id) === String(id),
  );
  if (!product) return;

  document.getElementById("productId").value = product.id;
  document.getElementById("productName").value = product.name || "";
  document.getElementById("productCategory").value = product.category || "";
  document.getElementById("productPrice").value = product.price ?? "";
  document.getElementById("productOldPrice").value = product.old_price ?? "";
  document.getElementById("productStock").value = product.stock ?? 0;
  document.getElementById("productImage").value = product.image_url || "";

  document.getElementById("productIsNew").checked = !!product.is_new;
  document.getElementById("productIsBestSeller").checked =
    !!product.is_best_seller;
  document.getElementById("productIsActive").checked = !!product.is_active;

  clearProductImageControls();

  if (product.image_url) {
    productImagePreview.src = product.image_url;
    productImagePreview.classList.remove("hidden");
    productImageStatus.textContent = "Current main product image.";
  }

  existingAdditionalImages = Array.isArray(product.images)
    ? product.images.filter((url) => url && url !== product.image_url)
    : [];

  existingAdditionalImages.forEach((url) => {
    const image = document.createElement("img");
    image.src = url;
    image.alt = "Existing additional product image";
    image.className = "image-preview";
    additionalImagesPreview.appendChild(image);
  });

  additionalImagesStatus.textContent = existingAdditionalImages.length
    ? `${existingAdditionalImages.length} existing additional image(s).`
    : "";

  setSelectedSizes(Array.isArray(product.sizes) ? product.sizes : []);
  updateSizeOptions();
  setSelectedSizes(Array.isArray(product.sizes) ? product.sizes : []);

  existingColourVariants = Array.isArray(product.colours)
    ? product.colours.map(normalizeColourVariant)
    : [];

  existingColourVariants.forEach((variant) => {
    addColourVariant(variant);
  });

  document.getElementById("productFormTitle").textContent = "Edit product";
  document.getElementById("productFormPanel").classList.remove("hidden");
  document.getElementById("productFormPanel").scrollIntoView({
    behavior: "smooth",
  });
}

// SAVE PRODUCT
document
  .getElementById("productForm")
  .addEventListener("submit", async (event) => {
    event.preventDefault();

    const button = document.getElementById("saveProductButton");
    const message = document.getElementById("productMessage");

    button.disabled = true;
    button.textContent = "Saving...";
    message.textContent = "";

    try {
      const existingId = document.getElementById("productId").value;
      const name = document.getElementById("productName").value.trim();
      const category = document.getElementById("productCategory").value;
      const price = Number(document.getElementById("productPrice").value);

      const oldPriceValue = document.getElementById("productOldPrice").value;
      const oldPrice = oldPriceValue === "" ? null : Number(oldPriceValue);

      // LIMIT BEST SELLERS TO EIGHT
      const isBestSeller = document.getElementById(
        "productIsBestSeller",
      ).checked;

      if (isBestSeller) {
        let bestSellerQuery = db
          .from("products")
          .select("id")
          .eq("is_best_seller", true);

        if (existingId) {
          bestSellerQuery = bestSellerQuery.neq("id", existingId);
        }

        const { data: selectedBestSellers, error: bestSellerError } =
          await bestSellerQuery;

        if (bestSellerError) {
          throw new Error(
            "Could not verify the Best Sellers selection. Please try again.",
          );
        }

        if ((selectedBestSellers || []).length >= 8) {
          throw new Error(
            "You can select a maximum of 8 launch Best Sellers. Remove another selection first.",
          );
        }
      }

      if (oldPrice !== null && oldPrice <= price) {
        throw new Error(
          "Original price must be higher than the selling price.",
        );
      }

      const stock = Number(document.getElementById("productStock").value);

      if (
        !name ||
        !category ||
        !Number.isFinite(price) ||
        price < 0 ||
        !Number.isFinite(stock) ||
        stock < 0
      ) {
        throw new Error("Please check the product details and try again.");
      }

      const selectedSizes = getSelectedSizes();

      if (
        ["Men", "Women", "Shoes"].includes(category) &&
        selectedSizes.length === 0
      ) {
        throw new Error("Select at least one available size for this product.");
      }

      const selectedMainImage = productImageFile.files?.[0];
      const selectedAdditionalImages = Array.from(
        additionalImagesInput.files || [],
      );

      validateImageFiles(selectedMainImage ? [selectedMainImage] : []);
      validateImageFiles(selectedAdditionalImages);

      let imageUrl =
        document.getElementById("productImage").value.trim() || null;

      if (selectedMainImage) {
        message.textContent = "Uploading main product image...";
        imageUrl = await uploadProductImage(selectedMainImage);
        document.getElementById("productImage").value = imageUrl;
      }

      if (!imageUrl) {
        throw new Error("Please provide a main product image.");
      }

      message.textContent = "Uploading additional product images...";

      const newlyUploadedImages = await uploadImageFiles(
        selectedAdditionalImages,
      );

      const allImages = [
        imageUrl,
        ...existingAdditionalImages.filter((url) => url !== imageUrl),
        ...newlyUploadedImages,
      ];

      message.textContent = "Uploading colour variant images...";

      const colours = await collectColourVariants();

      const slug = name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

      const product = {
        name,
        slug,
        category,
        price,
        old_price: oldPrice,
        stock,
        image_url: imageUrl,
        images: allImages,
        sizes: selectedSizes,
        colours,
        is_new: document.getElementById("productIsNew").checked,
        is_best_seller: document.getElementById("productIsBestSeller").checked,
        is_sale: oldPrice !== null,
        is_active: document.getElementById("productIsActive").checked,
      };

      message.textContent = "Saving product details...";

      let result;

      if (existingId) {
        result = await db.from("products").update(product).eq("id", existingId);
      } else {
        product.id = crypto.randomUUID();

        result = await db.from("products").insert(product);
      }

      if (result.error) {
        throw new Error(result.error.message);
      }

      message.textContent = "Product saved successfully.";

      resetProductForm();
      document.getElementById("productFormPanel").classList.add("hidden");

      await loadProducts();
      await loadDashboard();
    } catch (error) {
      console.error("Product save error:", error);
      message.textContent = error.message || "Could not save product.";
    } finally {
      button.disabled = false;
      button.textContent = "Save product";
    }
  });
// =====================================
// DELETE PRODUCT
// =====================================

async function deleteProduct(id) {
  const product = currentProducts.find((item) => item.id === id);

  if (!product) return;

  const confirmed = await window.hueConfirm({
    title: "Delete product?",
    message: `Are you sure you want to delete "${product.name}" from the catalogue? This action cannot be undone.`,
    confirmText: "DELETE PRODUCT",
    cancelText: "KEEP PRODUCT",
    danger: true,
  });

  if (!confirmed) return;

  const { error } = await db.from("products").delete().eq("id", id);

  if (error) {
    window.hueNotify(error.message, "error");
    return;
  }

  window.hueNotify("Product deleted successfully.", "success");

  await loadProducts();
  await loadDashboard();
}

// =====================================
// ORDER MANAGEMENT
// =====================================
// =====================================
// ORDER MANAGEMENT
// =====================================

// LOAD ORDERS
async function loadOrders() {
  const container = document.getElementById("ordersTable");

  if (!container) return;

  container.textContent = "Loading orders...";

  const { data, error } = await db
    .from("orders")
    .select(
      `
      reference,
      customer_name,
      customer_email,
      total,
      payment_status,
      order_status,
      created_at
    `,
    )
    .order("created_at", { ascending: false });

  if (error) {
    container.textContent = error.message;
    return;
  }

  currentOrders = data || [];

  updateOrderSummary();
  renderFilteredOrders();
}

// ORDER SUMMARY CARDS
function updateOrderSummary() {
  const setCount = (id, value) => {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  };

  setCount("ordersTotalCount", currentOrders.length);

  setCount(
    "ordersPendingPaymentCount",
    currentOrders.filter((order) => order.payment_status === "pending").length,
  );

  setCount(
    "ordersPaidCount",
    currentOrders.filter((order) => order.payment_status === "paid").length,
  );

  setCount(
    "ordersDeliveredCount",
    currentOrders.filter((order) => order.order_status === "delivered").length,
  );
}

// FILTER ORDERS
function getFilteredOrders() {
  const search = activeOrderFilters.search.toLowerCase();

  const now = new Date();

  return currentOrders.filter((order) => {
    const searchMatch =
      !search ||
      [order.reference, order.customer_name, order.customer_email].some(
        (value) =>
          String(value || "")
            .toLowerCase()
            .includes(search),
      );

    const paymentMatch =
      activeOrderFilters.payment === "all" ||
      order.payment_status === activeOrderFilters.payment;

    const statusMatch =
      activeOrderFilters.status === "all" ||
      order.order_status === activeOrderFilters.status;

    let dateMatch = true;

    if (activeOrderFilters.date !== "all" && order.created_at) {
      const orderDate = new Date(order.created_at);
      const today = new Date(now);

      today.setHours(0, 0, 0, 0);

      if (activeOrderFilters.date === "today") {
        dateMatch = orderDate >= today;
      }

      if (activeOrderFilters.date === "7days") {
        const sevenDaysAgo = new Date(now);
        sevenDaysAgo.setDate(now.getDate() - 7);
        dateMatch = orderDate >= sevenDaysAgo;
      }

      if (activeOrderFilters.date === "30days") {
        const thirtyDaysAgo = new Date(now);
        thirtyDaysAgo.setDate(now.getDate() - 30);
        dateMatch = orderDate >= thirtyDaysAgo;
      }
    }

    return searchMatch && paymentMatch && statusMatch && dateMatch;
  });
}

// DISPLAY FILTERED ORDERS
function renderFilteredOrders() {
  const container = document.getElementById("ordersTable");
  if (!container) return;

  renderOrdersTable(container, getFilteredOrders(), true);
}

// CLEAR ORDER FILTERS
function clearOrderFilters() {
  activeOrderFilters = {
    search: "",
    payment: "all",
    status: "all",
    date: "all",
  };

  const search = document.getElementById("orderSearch");
  const payment = document.getElementById("orderPaymentFilter");
  const status = document.getElementById("orderStatusFilter");
  const date = document.getElementById("orderDateFilter");

  if (search) search.value = "";
  if (payment) payment.value = "all";
  if (status) status.value = "all";
  if (date) date.value = "all";

  renderFilteredOrders();
}

// ORDER FILTER EVENT LISTENERS
document.getElementById("orderSearch")?.addEventListener("input", (event) => {
  activeOrderFilters.search = event.target.value;
  renderFilteredOrders();
});

document
  .getElementById("orderPaymentFilter")
  ?.addEventListener("change", (event) => {
    activeOrderFilters.payment = event.target.value;
    renderFilteredOrders();
  });

document
  .getElementById("orderStatusFilter")
  ?.addEventListener("change", (event) => {
    activeOrderFilters.status = event.target.value;
    renderFilteredOrders();
  });

document
  .getElementById("orderDateFilter")
  ?.addEventListener("change", (event) => {
    activeOrderFilters.date = event.target.value;
    renderFilteredOrders();
  });

document
  .getElementById("clearOrderFilters")
  ?.addEventListener("click", clearOrderFilters);

// RENDER ORDERS TABLE
function renderOrdersTable(container, orders, allowStatusUpdate = false) {
  if (!orders || !orders.length) {
    container.innerHTML = `
      <div class="empty-state">
        <p>No orders match your current filters.</p>
        ${
          allowStatusUpdate
            ? `<button type="button" id="resetOrderFilters">Clear filters</button>`
            : ""
        }
      </div>
    `;

    container
      .querySelector("#resetOrderFilters")
      ?.addEventListener("click", clearOrderFilters);

    return;
  }

  container.innerHTML = `
    <div class="table-responsive">
      <table>
        <thead>
          <tr>
            <th>Order reference</th>
            <th>Customer</th>
            <th>Date</th>
            <th>Total</th>
            <th>Payment</th>
            <th>Order status</th>
            ${allowStatusUpdate ? "<th>Update status</th>" : ""}
          </tr>
        </thead>

        <tbody>
          ${orders
            .map((order) => {
              const paymentStatus = String(order.payment_status || "unknown");

              const orderStatus = String(order.order_status || "pending");

              const date = order.created_at
                ? new Date(order.created_at).toLocaleDateString("en-NG", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })
                : "—";

              return `
              <tr>
                <td>
                  <strong>${escapeHTML(order.reference)}</strong>
                </td>

                <td>
                  <div class="order-customer-cell">
                    <strong>${escapeHTML(order.customer_name)}</strong>
                    <small>${escapeHTML(order.customer_email || "")}</small>
                  </div>
                </td>

                <td>${date}</td>

                <td>
                  ₦${Number(order.total || 0).toLocaleString("en-NG")}
                </td>

                <td>
                  <span class="order-payment-status ${escapeHTML(paymentStatus)}">
                    ${escapeHTML(paymentStatus)}
                  </span>
                </td>

                <td>
                  <span class="order-status ${escapeHTML(orderStatus)}">
                    ${escapeHTML(orderStatus)}
                  </span>
                </td>

                ${
                  allowStatusUpdate
                    ? `
                      <td>
                        <select
                          class="status-select"
                          data-order="${escapeHTML(order.reference)}"
                          data-original-status="${escapeHTML(orderStatus)}"
                        >
                          ${[
                            "pending",
                            "processing",
                            "dispatched",
                            "shipped",
                            "delivered",
                            "cancelled",
                          ]
                            .map(
                              (status) => `
                            <option
                              value="${status}"
                              ${orderStatus === status ? "selected" : ""}
                            >
                              ${status.charAt(0).toUpperCase() + status.slice(1)}
                            </option>
                          `,
                            )
                            .join("")}
                        </select>
                      </td>
                    `
                    : ""
                }
              </tr>
            `;
            })
            .join("")}
        </tbody>
      </table>
    </div>
  `;

  // SECURE ORDER STATUS UPDATE THROUGH EDGE FUNCTION
  container.querySelectorAll("[data-order]").forEach((select) => {
    select.addEventListener("change", async () => {
      const originalStatus = select.dataset.originalStatus;
      const newStatus = select.value;

      if (newStatus === originalStatus) return;

      select.disabled = true;

      try {
        const { data, error } = await db.functions.invoke(
          "update-order-status",
          {
            body: {
              reference: select.dataset.order,
              status: newStatus,
            },
          },
        );

        if (error || !data?.success) {
          throw new Error(
            data?.error || error?.message || "Could not update order status.",
          );
        }

        // Update the stored status without reloading the table.
        select.dataset.originalStatus = newStatus;

        // Update the visible order status badge in the same row.
        const orderRow = select.closest("tr");
        const statusBadge = orderRow?.querySelector(".order-status");

        if (statusBadge) {
          statusBadge.className = `order-status ${newStatus}`;
          statusBadge.textContent = newStatus;
        }
        window.hueNotify("Order status updated successfully.", "success");
      } catch (error) {
        // Restore the previous status if the update fails.
        select.value = originalStatus;

        window.hueNotify(
          error.message || "Order status update failed.",
          "error",
        );
      } finally {
        select.disabled = false;
      }
    });
  });
}

// =====================================
// BASIC HTML ESCAPING
// =====================================

function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[char],
  );
}

// START
(async () => {
  try {
    await checkSession();
  } catch (error) {
    console.error("Admin initialisation failed:", error);
  } finally {
    window.huePageReady?.();
  }
})();
