const homeNewArrivals = document.getElementById("homeNewArrivals");
const homeBestSellers = document.getElementById("homeBestSellers");

let selectedHomeProduct = null;
let selectedHomeSize = "";
let selectedHomeColour = "";
let selectedHomeQuantity = 1;

const sizesByCategory = {
  Women: ["XS", "S", "M", "L", "XL", "XXL"],
  Men: ["S", "M", "L", "XL", "XXL"],
  Accessories: ["One Size"],
};

const coloursByCategory = {
  Women: [
    { name: "Black", value: "#111111" },
    { name: "White", value: "#ffffff" },
    { name: "Beige", value: "#d8c3a5" },
    { name: "Burgundy", value: "#800020" },
  ],
  Men: [
    { name: "Black", value: "#111111" },
    { name: "White", value: "#ffffff" },
    { name: "Navy", value: "#14294a" },
    { name: "Grey", value: "#999999" },
  ],
  Accessories: [
    { name: "Black", value: "#111111" },
    { name: "Brown", value: "#70452c" },
    { name: "Beige", value: "#d8c3a5" },
  ],
};

const colourHexCodes = {
  Black: "#111111",
  White: "#ffffff",
  Beige: "#d8c3a5",
  Burgundy: "#800020",
  Navy: "#14294a",
  Grey: "#999999",
  Brown: "#70452c",
  Red: "#cc0000",
  Blue: "#145da0",
  Green: "#287a45",
  Pink: "#e8a0b4",
};


function normalizeHomeColour(colour) {
  // Parse colour records stored as JSON strings.
  for (let i = 0; i < 3 && typeof colour === "string"; i++) {
    try {
      colour = JSON.parse(colour);
    } catch {
      const name = colour.trim();

      return {
        name: name || "Default",
        value:
          colourHexCodes[
            name.charAt(0).toUpperCase() + name.slice(1).toLowerCase()
          ] || "#777777",
        images: [],
      };
    }
  }

  if (!colour || typeof colour !== "object" || Array.isArray(colour)) {
    return {
      name: "Default",
      value: "#777777",
      images: [],
    };
  }

  let name = colour.name;

  // Handle records with another JSON object inside the name.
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

  name = String(name || "Default").trim();

  const formattedName =
    name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();

  return {
    name: formattedName,
    value: /^#[0-9a-fA-F]{6}$/.test(colour.value || "")
      ? colour.value
      : colourHexCodes[formattedName] || "#777777",
    images: Array.isArray(colour.images)
      ? colour.images.filter(
          (url) => typeof url === "string" && url.trim()
        )
      : [],
  };
}

// SHOW TRACK ORDER BUTTON TO GUESTS ONLY
// SHOW TRACK ORDER BUTTON TO GUESTS ONLY
async function updateGuestTrackOrderButton() {
  const trackButton = document.getElementById("guestTrackOrderButton");

  if (!trackButton || !window.supabaseClient) return;

  try {
    const { data, error } = await window.supabaseClient.auth.getSession();

    if (error) throw error;

    trackButton.hidden = Boolean(data.session);

    window.supabaseClient.auth.onAuthStateChange((_event, session) => {
      trackButton.hidden = Boolean(session);
    });
  } catch (error) {
    console.error("Unable to check customer session:", error);
    trackButton.hidden = false;
  }
}


function formatHomePrice(price) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(price);
}

// HOMEPAGE PRODUCT SELECTION PANEL
function addHomePopupStyles() {
  if (document.getElementById("hueHomePopupStyles")) return;

  const style = document.createElement("style");
  style.id = "hueHomePopupStyles";

  style.textContent = `
        .hue-popup-overlay {
            position: fixed;
            inset: 0;
            z-index: 10000001;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 24px;
            background: rgba(25, 18, 18, .58);
            opacity: 0;
            visibility: hidden;
            transition: opacity .3s ease, visibility .3s ease;
        }

        .hue-popup-overlay.is-open {
            opacity: 1;
            visibility: visible;
        }

        .hue-popup {
            position: relative;
            width: 100%;
            max-width: 460px;
            max-height: min(90vh, 760px);
            overflow-y: auto;
            padding: 30px;
            background: var(--cream-light, #FBF9F5);
            border: 1px solid var(--champagne, #C6B39B);
            box-shadow: 0 25px 80px rgba(0,0,0,.2);
            transform: translateY(18px) scale(.98);
            transition: transform .35s cubic-bezier(.2,.65,.3,1);
        }

        .hue-popup-overlay.is-open .hue-popup {
            transform: translateY(0) scale(1);
        }

        .hue-popup-close {
            position: absolute;
            top: 13px;
            right: 15px;
            z-index: 2;
            width: 35px;
            height: 35px;
            border: 1px solid var(--border, #E6DDD2);
            border-radius: 50%;
            background: var(--cream-light, #FBF9F5);
            color: var(--burgundy, #54232F);
            font-size: 22px;
            line-height: 1;
            cursor: pointer;
        }

        .hue-popup-heading {
            margin: 0 35px 23px 0;
            color: var(--burgundy, #54232F);
            font-family: var(--font-heading, 'Playfair Display', serif);
            font-size: 23px;
            font-weight: 500;
        }

        .hue-popup-product {
            display: flex;
            align-items: center;
            gap: 16px;
            padding-bottom: 20px;
            border-bottom: 1px solid var(--border, #E6DDD2);
        }

        .hue-popup-image {
            width: 88px;
            height: 112px;
            flex-shrink: 0;
            object-fit: cover;
            background: var(--cream, #F6F1E9);
        }

        .hue-popup-product-name {
            margin-bottom: 8px;
            color: var(--charcoal, #302A28);
            font-size: 14px;
            font-weight: 600;
        }

        .hue-popup-price {
            color: var(--burgundy, #54232F);
            font-size: 14px;
            font-weight: 600;
        }

        .hue-popup-section {
            margin-top: 22px;
        }

        .hue-popup-section-title {
            margin-bottom: 12px;
            color: var(--charcoal, #302A28);
            font-size: 11px;
            font-weight: 700;
            letter-spacing: 1.1px;
            text-transform: uppercase;
        }

        .hue-popup-options {
            display: flex;
            flex-wrap: wrap;
            gap: 9px;
        }

        .hue-size-option {
            min-width: 42px;
            height: 40px;
            padding: 0 12px;
            border: 1px solid var(--border, #E6DDD2);
            background: transparent;
            color: var(--charcoal, #302A28);
            font-size: 11px;
            cursor: pointer;
            transition: .2s ease;
        }

        .hue-size-option:hover,
        .hue-size-option.selected {
            border-color: var(--burgundy, #54232F);
            background: var(--burgundy, #54232F);
            color: white;
        }

        .hue-colour-option {
            position: relative;
            width: 30px;
            height: 30px;
            padding: 0;
            border: 2px solid transparent;
            border-radius: 50%;
            outline: 1px solid var(--border, #E6DDD2);
            outline-offset: 2px;
            cursor: pointer;
        }

        .hue-colour-option.selected {
            outline: 2px solid var(--burgundy, #54232F);
            outline-offset: 3px;
        }

        .hue-popup-selected-colour {
            margin-top: 10px;
            color: var(--muted, #81766E);
            font-size: 11px;
        }

        .hue-popup-quantity-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
        }

        .hue-popup-quantity {
            display: flex;
            align-items: center;
            border: 1px solid var(--border, #E6DDD2);
        }

        .hue-popup-quantity button {
            width: 36px;
            height: 35px;
            border: 0;
            background: transparent;
            color: var(--burgundy, #54232F);
            font-size: 18px;
            cursor: pointer;
        }

        .hue-popup-quantity span {
            min-width: 30px;
            text-align: center;
            color: var(--charcoal, #302A28);
            font-size: 12px;
        }

        .hue-popup-stock {
            color: var(--muted, #81766E);
            font-size: 11px;
        }

        .hue-popup-feedback {
            min-height: 18px;
            margin-top: 15px;
            color: #b33b3b;
            font-size: 11px;
        }

        .hue-popup-add {
            width: 100%;
            min-height: 48px;
            margin-top: 12px;
            border: 1px solid var(--burgundy, #54232F);
            background: var(--burgundy, #54232F);
            color: white;
            font-size: 10px;
            font-weight: 700;
            letter-spacing: 1.5px;
            cursor: pointer;
            transition: background .25s ease, color .25s ease;
        }

        .hue-popup-add:hover {
            background: transparent;
            color: var(--burgundy, #54232F);
        }

        .hue-popup-add:disabled {
            opacity: .5;
            cursor: not-allowed;
        }

        body.hue-popup-open {
            overflow: hidden;
        }

        @media (max-width: 600px) {
            .hue-popup-overlay {
                align-items: flex-end;
                padding: 0;
            }

            .hue-popup {
                width: 100%;
                max-width: none;
                max-height: 88vh;
                padding: 28px 23px calc(25px + env(safe-area-inset-bottom));
                border: none;
                border-top: 1px solid var(--champagne, #C6B39B);
                border-radius: 20px 20px 0 0;
                transform: translateY(100%);
            }

            .hue-popup-overlay.is-open .hue-popup {
                transform: translateY(0);
            }

            .hue-popup-heading {
                font-size: 21px;
            }
        }

        @media (prefers-reduced-motion: reduce) {
            .hue-popup-overlay,
            .hue-popup {
                transition: none !important;
            }
        }
    `;

  document.head.appendChild(style);
}

function createHomePopup() {
  if (document.getElementById("hueHomePopup")) return;

  const overlay = document.createElement("div");
  overlay.className = "hue-popup-overlay";
  overlay.id = "hueHomePopup";
  overlay.setAttribute("aria-hidden", "true");

  overlay.innerHTML = `
        <div class="hue-popup" role="dialog" aria-modal="true"
             aria-labelledby="huePopupHeading">
            <button class="hue-popup-close" type="button"
                    aria-label="Close selection panel">&times;</button>

            <h2 class="hue-popup-heading" id="huePopupHeading">
                Select your options
            </h2>

            <div class="hue-popup-product">
                <img class="hue-popup-image" id="huePopupImage" alt="">
                <div>
                    <p class="hue-popup-product-name" id="huePopupName"></p>
                    <p class="hue-popup-price" id="huePopupPrice"></p>
                </div>
            </div>

            <div class="hue-popup-section">
                <p class="hue-popup-section-title">Select size</p>
                <div class="hue-popup-options" id="huePopupSizes"></div>
            </div>

            <div class="hue-popup-section">
                <p class="hue-popup-section-title">Select colour</p>
                <div class="hue-popup-options" id="huePopupColours"></div>
                <p class="hue-popup-selected-colour" id="huePopupSelectedColour"></p>
            </div>

            <div class="hue-popup-section hue-popup-quantity-row">
                <div>
                    <p class="hue-popup-section-title">Quantity</p>
                    <p class="hue-popup-stock" id="huePopupStock"></p>
                </div>

                <div class="hue-popup-quantity">
                    <button type="button" id="huePopupDecrease"
                            aria-label="Decrease quantity">−</button>
                    <span id="huePopupQuantity">1</span>
                    <button type="button" id="huePopupIncrease"
                            aria-label="Increase quantity">+</button>
                </div>
            </div>

            <p class="hue-popup-feedback" id="huePopupFeedback"
               aria-live="polite"></p>

            <button class="hue-popup-add" type="button" id="huePopupAdd">
                ADD TO BAG
            </button>
        </div>
    `;

  document.body.appendChild(overlay);

  overlay
    .querySelector(".hue-popup-close")
    .addEventListener("click", closeHomePopup);

  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) closeHomePopup();
  });

  document.getElementById("huePopupDecrease").addEventListener("click", () => {
    if (selectedHomeQuantity > 1) {
      selectedHomeQuantity--;
      updateHomePopupQuantity();
    }
  });

  document.getElementById("huePopupIncrease").addEventListener("click", () => {
    if (
      selectedHomeProduct &&
      selectedHomeQuantity < Number(selectedHomeProduct.stock)
    ) {
      selectedHomeQuantity++;
      updateHomePopupQuantity();
    }
  });

  document
    .getElementById("huePopupAdd")
    .addEventListener("click", addSelectedHomeProduct);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeHomePopup();
  });
}

function updateHomePopupQuantity() {
  document.getElementById("huePopupQuantity").textContent =
    selectedHomeQuantity;

  document.getElementById("huePopupDecrease").disabled =
    selectedHomeQuantity <= 1;

  document.getElementById("huePopupIncrease").disabled =
    !selectedHomeProduct ||
    selectedHomeQuantity >= Number(selectedHomeProduct.stock);
}

function openHomePopup(product) {
  selectedHomeProduct = product;
  selectedHomeSize = "";
  selectedHomeColour = "";
  selectedHomeQuantity = 1;

  const overlay = document.getElementById("hueHomePopup");

  document.getElementById("huePopupImage").src = product.image_url || "";
  document.getElementById("huePopupImage").alt = product.name;
  document.getElementById("huePopupName").textContent = product.name;
  document.getElementById("huePopupPrice").textContent = formatHomePrice(
    product.price,
  );

  document.getElementById("huePopupFeedback").textContent = "";
  document.getElementById("huePopupStock").textContent =
    `${product.stock} available`;

  renderHomePopupSizes(product);
  renderHomePopupColours(product);
  updateHomePopupQuantity();

  document.getElementById("huePopupAdd").disabled = Number(product.stock) <= 0;

  overlay.classList.add("is-open");
  overlay.setAttribute("aria-hidden", "false");
  document.body.classList.add("hue-popup-open");

  document.querySelector(".hue-popup-close").focus();
}

function closeHomePopup() {
  const overlay = document.getElementById("hueHomePopup");
  if (!overlay) return;

  overlay.classList.remove("is-open");
  overlay.setAttribute("aria-hidden", "true");
  document.body.classList.remove("hue-popup-open");

  selectedHomeProduct = null;
  selectedHomeSize = "";
  selectedHomeColour = "";
}

function renderHomePopupSizes(product) {
  const container = document.getElementById("huePopupSizes");

  const sizes =
    Array.isArray(product.sizes) && product.sizes.length
      ? product.sizes
      : sizesByCategory[product.category] || ["One Size"];

  container.innerHTML = "";

  sizes.forEach((size) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "hue-size-option";
    button.textContent = size;

    button.addEventListener("click", () => {
      selectedHomeSize = size;

      container.querySelectorAll(".hue-size-option").forEach((option) => {
        option.classList.remove("selected");
      });

      button.classList.add("selected");
      document.getElementById("huePopupFeedback").textContent = "";
    });

    container.appendChild(button);
  });
}


function renderHomePopupColours(product) {
  const container = document.getElementById("huePopupColours");
  const label = document.getElementById("huePopupSelectedColour");
  const popupImage = document.getElementById("huePopupImage");

  const defaultImage = product.image_url || "";

  const rawColours =
    Array.isArray(product.colours) && product.colours.length
      ? product.colours
      : coloursByCategory[product.category] || [
          { name: "Default", value: "#777777", images: [] },
        ];

  const colours = rawColours.map(normalizeHomeColour);

  container.innerHTML = "";
  label.textContent = "";
  selectedHomeColour = "";

  // Restore the product's main image whenever the popup opens.
  popupImage.src = defaultImage;
  popupImage.alt = product.name;

  colours.forEach((colour) => {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "hue-colour-option";
    button.style.backgroundColor = colour.value;
    button.title = colour.name;
    button.setAttribute("aria-label", colour.name);

    button.addEventListener("click", () => {
      selectedHomeColour = colour.name;

      container.querySelectorAll(".hue-colour-option").forEach((option) => {
        option.classList.remove("selected");
      });

      button.classList.add("selected");

      label.textContent = `Selected: ${colour.name}`;

      // Show this colour's first image, if one was uploaded.
      // Otherwise, return to the product's main image.
      popupImage.src = colour.images.length
        ? colour.images[0]
        : defaultImage;

      popupImage.alt = `${product.name} - ${colour.name}`;

      document.getElementById("huePopupFeedback").textContent = "";
    });

    container.appendChild(button);
  });
}


function addSelectedHomeProduct() {
  const product = selectedHomeProduct;
  if (!product || Number(product.stock) <= 0) return;

  const feedback = document.getElementById("huePopupFeedback");

  if (!selectedHomeSize) {
    feedback.textContent = "Please select a size.";
    return;
  }

  if (!selectedHomeColour) {
    feedback.textContent = "Please select a colour.";
    return;
  }

  let cart;

  try {
    cart = JSON.parse(localStorage.getItem("fashionCart") || "[]");
    if (!Array.isArray(cart)) cart = [];
  } catch (error) {
    cart = [];
  }

  const existingItem = cart.find(
    (item) =>
      String(item.id) === String(product.id) &&
      item.size === selectedHomeSize &&
      item.colour === selectedHomeColour,
  );

  const existingQuantity = existingItem
    ? Number(existingItem.quantity) || 0
    : 0;

  if (existingQuantity + selectedHomeQuantity > Number(product.stock)) {
    feedback.textContent = "Not enough stock available.";
    return;
  }

  if (existingItem) {
    existingItem.quantity = existingQuantity + selectedHomeQuantity;
  } else {
    cart.push({
      id: String(product.id),
      name: product.name,
      price: Number(product.price),
      image: product.image_url || "",
      size: selectedHomeSize,
      colour: selectedHomeColour,
      quantity: selectedHomeQuantity,
    });
  }

  localStorage.setItem("fashionCart", JSON.stringify(cart));

  updateHomeCartCount();

  feedback.style.color = "#247a38";
  feedback.textContent = "Successfully added to your shopping bag!";

  const addButton = document.getElementById("huePopupAdd");
  addButton.textContent = "ADDED TO BAG";

  setTimeout(() => {
    closeHomePopup();
    addButton.textContent = "ADD TO BAG";
  }, 900);
}

function updateHomeCartCount() {
  let cart = [];

  try {
    cart = JSON.parse(localStorage.getItem("fashionCart") || "[]");
    if (!Array.isArray(cart)) cart = [];
  } catch (error) {
    cart = [];
  }

  document.querySelectorAll(".cart-count").forEach((element) => {
    element.textContent = cart.length;
  });
}

// LOAD HOMEPAGE NEW ARRIVALS
async function loadHomeNewArrivals() {
  if (!homeNewArrivals) return;

  try {
    const { data, error } = await window.supabaseClient
      .from("products")
      .select("*")
      .eq("is_active", true)
      .eq("is_new", true)
      .order("created_at", { ascending: false })
      .limit(4);

    if (error) throw error;

    homeNewArrivals.innerHTML = "";

    if (!data || data.length === 0) {
      homeNewArrivals.innerHTML = "<p>New collections coming soon.</p>";
      return;
    }

    data.forEach((product) => {
      const card = document.createElement("article");
      card.className = "product-card";

      const imageWrapper = document.createElement("div");
      imageWrapper.className = "product-image";

      if (product.image_url) {
        const image = document.createElement("img");
        image.src = product.image_url;
        image.alt = product.name;
        image.loading = "lazy";
        image.onerror = () => {
          image.style.display = "none";
        };
        imageWrapper.appendChild(image);
      }

      if (product.is_new) {
        const badge = document.createElement("span");
        badge.className = "product-label";
        badge.textContent = "NEW";
        imageWrapper.appendChild(badge);
      }

      // FAVOURITES BUTTON
      imageWrapper.insertAdjacentHTML(
        "beforeend",
        window.HueFavourites.createButton(product.id),
      );

      const addButton = document.createElement("button");
      addButton.type = "button";
      addButton.className = "product-add-button";
      addButton.textContent =
        Number(product.stock) > 0 ? "ADD TO BAG" : "OUT OF STOCK";
      addButton.disabled = Number(product.stock) <= 0;

      addButton.addEventListener("click", (event) => {
        event.stopPropagation();
        event.preventDefault();

        if (Number(product.stock) > 0) {
          openHomePopup(product);
        }
      });

      imageWrapper.appendChild(addButton);

      const info = document.createElement("div");
      info.className = "product-info";

      const name = document.createElement("h3");
      name.textContent = product.name;

      const price = document.createElement("p");
      price.textContent = formatHomePrice(product.price);

      info.append(name, price);
      card.append(imageWrapper, info);

      card.addEventListener("click", (event) => {
    if (event.target.closest(".favourite-button, button, a")) {
        return;
    }

    window.hueNavigate(
        `product.html?id=${encodeURIComponent(product.id)}`
    );
});

      homeNewArrivals.appendChild(card);
    });
  } catch (error) {
    console.error("Homepage products error:", error);
    homeNewArrivals.innerHTML =
      "<p>Unable to load products. Please refresh the page.</p>";
  }
}

// LOAD HOMEPAGE BEST SELLERS
async function loadHomeBestSellers() {
  if (!homeBestSellers) return;

  try {
    const { data, error } = await window.supabaseClient.rpc(
      "get_home_best_sellers",
    );

    if (error) throw error;

    homeBestSellers.innerHTML = "";

    if (!data || data.length === 0) {
      homeBestSellers.innerHTML =
        "<p>Our favourites will be appearing here soon.</p>";
      return;
    }

    data.forEach((product) => {
      const card = document.createElement("article");
      card.className = "product-card";

      const imageWrapper = document.createElement("div");
      imageWrapper.className = "product-image";

      if (product.image_url) {
        const image = document.createElement("img");
        image.src = product.image_url;
        image.alt = product.name;
        image.loading = "lazy";

        image.onerror = () => {
          image.style.display = "none";
        };

        imageWrapper.appendChild(image);
      }

      const badge = document.createElement("span");
      badge.className = "product-label";
      badge.textContent = "BEST SELLER";
      imageWrapper.appendChild(badge);

      // FAVOURITES BUTTON
      imageWrapper.insertAdjacentHTML(
        "beforeend",
        window.HueFavourites.createButton(product.id),
      );

      const addButton = document.createElement("button");
      addButton.type = "button";
      addButton.className = "product-add-button";

      addButton.textContent =
        Number(product.stock) > 0 ? "ADD TO BAG" : "OUT OF STOCK";

      addButton.disabled = Number(product.stock) <= 0;

      addButton.addEventListener("click", (event) => {
        event.stopPropagation();
        event.preventDefault();

        if (Number(product.stock) > 0) {
          openHomePopup(product);
        }
      });

      imageWrapper.appendChild(addButton);

      const info = document.createElement("div");
      info.className = "product-info";

      const name = document.createElement("h3");
      name.textContent = product.name;

      const price = document.createElement("p");
      price.textContent = formatHomePrice(product.price);

      info.append(name, price);
      card.append(imageWrapper, info);

      card.addEventListener("click", (event) => {
    if (event.target.closest(".favourite-button, button, a")) {
        return;
    }

    window.hueNavigate(
        `product.html?id=${encodeURIComponent(product.id)}`
    );
});

      homeBestSellers.appendChild(card);
    });
  } catch (error) {
    console.error(
      "Homepage Best Sellers error:",
      JSON.stringify(error, null, 2),
    );

    homeBestSellers.innerHTML =
      "<p>Unable to load our favourites. Please refresh the page.</p>";
  }
}

// INITIALISE HOMEPAGE
async function initialiseHomePage() {
  try {
    addHomePopupStyles();
    createHomePopup();
    updateHomeCartCount();
    await updateGuestTrackOrderButton();

    // Load both homepage product sections
    await Promise.all([
      loadHomeNewArrivals(),
      loadHomeBestSellers()
    ]);

  } catch (error) {
    console.error("Homepage initialization error:", error);

  } finally {
    // Close the full-page loader after initial loading
    window.huePageReady?.();
  }
}

initialiseHomePage();
