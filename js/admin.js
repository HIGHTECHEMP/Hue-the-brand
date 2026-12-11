const db = window.supabaseClient;

const loginSection = document.getElementById("loginSection");
const dashboard = document.getElementById("dashboard");
const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const dashboardMessage = document.getElementById("dashboardMessage");

let currentProducts = [];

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

// NAVIGATION
document.querySelectorAll(".nav-link").forEach((button) => {
  button.addEventListener("click", () => {
    const section = button.dataset.section;

    document.querySelectorAll(".page-section").forEach((page) => {
      page.classList.add("hidden");
    });

    document.getElementById(section + "Section").classList.remove("hidden");

    document.querySelectorAll(".nav-link").forEach((link) => {
      link.classList.remove("active");
    });

    button.classList.add("active");

    const titles = {
      overview: "Overview",
      products: "Products",
      orders: "Orders",
    };

    document.getElementById("pageTitle").textContent = titles[section];

    if (section === "products") loadProducts();
    if (section === "orders") loadOrders();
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
      maxDimension / Math.max(imageBitmap.width, imageBitmap.height)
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
          quality
        );
      });

    let quality = 0.90;
    let optimizedImage = await createWebP(quality);

    while (optimizedImage.size > maxUploadSize && quality > 0.50) {
      quality -= 0.10;
      optimizedImage = await createWebP(quality);
    }

    if (optimizedImage.size > maxUploadSize) {
      throw new Error(
        "This image is still too large after compression. Use a smaller image."
      );
    }

    // Give the converted image a WebP filename
    const webpFile = new File(
      [optimizedImage],
      `${file.name.replace(/\.[^/.]+$/, "")}.webp`,
      {
        type: "image/webp",
        lastModified: Date.now(),
      }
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
          "Image upload URL was not returned. Check R2_PUBLIC_BASE_URL."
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
        `Image upload failed (${uploadResponse.status}). Check the R2 bucket CORS policy.`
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
async function loadProducts() {
  const container = document.getElementById("productsTable");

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

  if (!currentProducts.length) {
    container.textContent = "No products found.";
    return;
  }

  const rows = currentProducts
    .map(
      (product) => `
        <tr>
            <td>${escapeHTML(product.name)}</td>

            <td>${escapeHTML(product.category || "")}</td>

            <td>₦${Number(product.price).toLocaleString("en-NG")}</td>

            <td>${product.stock}</td>

            <td>${product.is_active ? "Active" : "Inactive"}</td>

            <td>
                <div class="table-actions">

                    <button data-edit="${escapeHTML(product.id)}">
                        Edit
                    </button>

                    <button
                        class="delete-button"
                        data-delete="${escapeHTML(product.id)}"
                    >
                        Delete
                    </button>

                </div>
            </td>
        </tr>
    `,
    )
    .join("");

  container.innerHTML = `
        <table>

            <thead>
                <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Stock</th>
                    <th>Status</th>
                    <th>Actions</th>
                </tr>
            </thead>

            <tbody>
                ${rows}
            </tbody>

        </table>
    `;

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

  const confirmed = confirm(`Delete "${product.name}" from the catalogue?`);

  if (!confirmed) return;

  const { error } = await db.from("products").delete().eq("id", id);

  if (error) {
    alert(error.message);
    return;
  }

  await loadProducts();

  await loadDashboard();
}

// =====================================
// ORDER MANAGEMENT
// =====================================

async function loadOrders() {
  const container = document.getElementById("ordersTable");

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

  renderOrdersTable(container, data, true);
}

// RENDER ORDERS TABLE
function renderOrdersTable(container, orders, allowStatusUpdate = false) {
  if (!orders || !orders.length) {
    container.textContent = "No orders have been received yet.";
    return;
  }

  container.innerHTML = `
        <table>

            <thead>
                <tr>
                    <th>Reference</th>
                    <th>Customer</th>
                    <th>Total</th>
                    <th>Status</th>
                    ${allowStatusUpdate ? "<th>Update</th>" : ""}
                </tr>
            </thead>

            <tbody>

                ${orders
                  .map(
                    (order) => `
                    <tr>

                        <td>${escapeHTML(order.reference)}</td>

                        <td>${escapeHTML(order.customer_name)}</td>

                        <td>
                            ₦${Number(order.total).toLocaleString("en-NG")}
                        </td>

                        <td>${escapeHTML(order.order_status)}</td>

                        ${
                          allowStatusUpdate
                            ? `

                            <td>

                                <select
                                    class="status-select"
                                    data-order="${escapeHTML(order.reference)}"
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
                                            ${order.order_status === status ? "selected" : ""}
                                        >
                                            ${status}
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
                `,
                  )
                  .join("")}

            </tbody>

        </table>
    `;

  // UPDATE ORDER STATUS SECURELY THROUGH EDGE FUNCTION
  container.querySelectorAll("[data-order]").forEach((select) => {
    select.addEventListener("change", async () => {
      const originalStatus = select.dataset.originalStatus || "";

      select.disabled = true;

      try {
        const { data, error } = await db.functions.invoke(
          "update-order-status",
          {
            body: {
              reference: select.dataset.order,
              status: select.value,
            },
          },
        );

        if (error || !data?.success) {
          throw new Error(
            data?.error || error?.message || "Could not update order status.",
          );
        }

        if (data.unchanged) {
          await loadOrders();
          return;
        }

        await loadOrders();
        await loadDashboard();
      } catch (error) {
        alert(error.message || "Order status update failed.");
        await loadOrders();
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
