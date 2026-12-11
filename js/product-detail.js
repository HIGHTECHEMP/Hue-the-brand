const params = new URLSearchParams(window.location.search);
const productId = params.get("id"); // Keep as text: Supabase IDs are TEXT.

const mainImage = document.getElementById("mainProductImage");
const thumbnailGallery = document.getElementById("thumbnailGallery");
const sizeOptions = document.getElementById("sizeOptions");
const colourOptions = document.getElementById("colourOptions");
const quantityDisplay = document.getElementById("quantity");
const addToCartButton = document.getElementById("addToCart");
const feedback = document.getElementById("cartFeedback");
const sizeGuideButton = document.getElementById("openSizeGuide");
const sizeGuideModal = document.getElementById("sizeGuideModal");
const sizeGuideBackdrop = document.getElementById("sizeGuideBackdrop");
const closeSizeGuide = document.getElementById("closeSizeGuide");
const sizeGuideTitle = document.getElementById("sizeGuideTitle");
const sizeGuideDescription = document.getElementById("sizeGuideDescription");
const sizeGuideTable = document.getElementById("sizeGuideTable");

let product = null;
let quantity = 1;
let selectedSize = "";
let selectedColour = "";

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

function normalizeProductColour(colour) {
  // Parse colour records that were saved as JSON strings.
  for (let i = 0; i < 3 && typeof colour === "string"; i++) {
    try {
      colour = JSON.parse(colour);
    } catch {
      return {
        name: colour,
        value: colourHexCodes[colour] || "#777777",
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

  // Handle the extra JSON string inside some existing colour names.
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

  name = String(name || "Default");

  return {
    name: name.charAt(0).toUpperCase() + name.slice(1),
    value: /^#[0-9a-fA-F]{6}$/.test(colour.value || "")
      ? colour.value
      : colourHexCodes[name] || "#777777",
    images: Array.isArray(colour.images)
      ? colour.images.filter(
          (url) => typeof url === "string" && url.trim()
        )
      : [],
  };
}

function formatProductPrice(price) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(price);
}

// Convert the Supabase record into the format
// expected by the product detail page.
function formatProduct(data) {
  const images = Array.isArray(data.images) ? data.images.filter(Boolean) : [];

  const mainProductImage = data.image_url || images[0] || "";

  if (mainProductImage && !images.includes(mainProductImage)) {
    images.unshift(mainProductImage);
  }

  return {
    id: String(data.id),
    name: data.name,
    category: data.category,
    price: Number(data.price),
    image: mainProductImage,
    images,
    description: data.description || "",
    sizes: Array.isArray(data.sizes) ? data.sizes : [],
    colours: Array.isArray(data.colours) ? data.colours : [],
    stock: Number(data.stock) || 0,
  };
}


   

async function loadProduct() {
  let shouldLoadRelated = false;

  try {
    if (!productId) {
      showProductNotFound();
      return;
    }

    let prefetched = null;

    try {
      const saved = sessionStorage.getItem("hueProductPrefetch");

      if (saved) {
        const parsed = JSON.parse(saved);

        if (String(parsed.id) === String(productId)) {
          prefetched = parsed;
        }

        sessionStorage.removeItem("hueProductPrefetch");
      }
    } catch (error) {
      console.warn("Could not read prefetched product:", error);
      sessionStorage.removeItem("hueProductPrefetch");
    }

    if (prefetched) {
      product = formatProduct(prefetched.product);
    } else {
      if (!window.supabaseClient) {
        throw new Error("Supabase client is not available.");
      }

      const { data, error } = await window.supabaseClient
        .from("products")
        .select("*")
        .eq("id", productId)
        .eq("is_active", true)
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        showProductNotFound();
        return;
      }

      product = formatProduct(data);
    }

    renderProduct();

    // Wait for the main product image, not every thumbnail.
    await waitForMainProductImage();

    shouldLoadRelated = true;

  } catch (error) {
    console.error("Product loading error:", error);

    document.getElementById("productDetails").innerHTML = `
      <h2>Unable to load this product.</h2>
      <p>Please check your connection and try again.</p>
      <a href="shop.html">Return to shop</a>
    `;

  } finally {
    // Reveal the product page once its essential content is ready.
    window.huePageReady?.();

    // Related products load after the main page is visible.
    if (shouldLoadRelated) {
      loadRelatedProducts();
    }
  }
}


function waitForMainProductImage() {
  return new Promise(resolve => {
    if (!mainImage || !mainImage.src) {
      resolve();
      return;
    }

    if (mainImage.complete) {
      resolve();
      return;
    }

    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;

      clearTimeout(timeout);
      mainImage.removeEventListener("load", finish);
      mainImage.removeEventListener("error", finish);

      resolve();
    };

    const timeout = setTimeout(finish, 3500);

    mainImage.addEventListener("load", finish, { once: true });
    mainImage.addEventListener("error", finish, { once: true });
  });
}



function showProductNotFound() {
  document.getElementById("productDetails").innerHTML = `
        <h2>Product not found.</h2>
        <p>This product may have been removed or is currently unavailable.</p>
        <a href="shop.html">Return to shop</a>
    `;
}

// SIZE GUIDE DATA
const clothingSizeGuides = {
  Women: {
    title: "Women's Clothing Size Guide",
    description:
      "Use these approximate body measurements to find your fit. All measurements are in centimetres.",
    headers: ["Size", "Bust", "Waist", "Hips"],
    rows: [
      ["XS", "80–84", "62–66", "86–90"],
      ["S", "85–89", "67–71", "91–95"],
      ["M", "90–94", "72–76", "96–100"],
      ["L", "95–101", "77–83", "101–107"],
      ["XL", "102–108", "84–90", "108–114"],
      ["XXL", "109–115", "91–97", "115–121"],
    ],
  },

  Men: {
    title: "Men's Clothing Size Guide",
    description:
      "Use these approximate body measurements to find your fit. All measurements are in centimetres.",
    headers: ["Size", "Chest", "Waist", "Hips"],
    rows: [
      ["S", "86–91", "71–76", "89–94"],
      ["M", "92–97", "77–82", "95–100"],
      ["L", "98–103", "83–88", "101–106"],
      ["XL", "104–109", "89–94", "107–112"],
      ["XXL", "110–116", "95–101", "113–119"],
    ],
  },
};

const shoeSizeGuide = {
  title: "Shoe Size Guide",
  description:
    "Compare your foot length with the approximate EU shoe sizes below.",
  headers: ["EU Size", "Foot Length (cm)"],
  rows: [
    ["36", "22.5"],
    ["37", "23.0"],
    ["38", "23.5–24.0"],
    ["39", "24.5"],
    ["40", "25.0–25.5"],
    ["41", "26.0"],
    ["42", "26.5–27.0"],
    ["43", "27.5"],
    ["44", "28.0–28.5"],
    ["45", "29.0"],
    ["46", "29.5"],
  ],
};

function renderSizeGuide() {
  if (!product || !sizeGuideButton) return;

  let guide = null;

  if (product.category === "Shoes") {
    guide = shoeSizeGuide;
  } else if (product.category === "Women" || product.category === "Men") {
    guide = clothingSizeGuides[product.category];
  }

  // Hide the guide for accessories or unsupported categories.
  sizeGuideButton.hidden = !guide;

  if (!guide) return;

  sizeGuideTitle.textContent = guide.title;
  sizeGuideDescription.textContent = guide.description;

  sizeGuideTable.innerHTML = `
        <thead>
            <tr>
                ${guide.headers.map((header) => `<th>${header}</th>`).join("")}
            </tr>
        </thead>
        <tbody>
            ${guide.rows
              .map(
                (row) => `
                <tr>
                    ${row.map((value) => `<td>${value}</td>`).join("")}
                </tr>
            `,
              )
              .join("")}
        </tbody>
    `;
}

function openSizeGuideModal() {
  if (!sizeGuideModal || sizeGuideButton.hidden) return;

  sizeGuideModal.hidden = false;
  document.body.classList.add("size-guide-open");
}

function hideSizeGuideModal() {
  if (!sizeGuideModal) return;

  sizeGuideModal.hidden = true;
  document.body.classList.remove("size-guide-open");
}

if (sizeGuideButton) {
  sizeGuideButton.addEventListener("click", openSizeGuideModal);
}

if (closeSizeGuide) {
  closeSizeGuide.addEventListener("click", hideSizeGuideModal);
}

if (sizeGuideBackdrop) {
  sizeGuideBackdrop.addEventListener("click", hideSizeGuideModal);
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && sizeGuideModal && !sizeGuideModal.hidden) {
    hideSizeGuideModal();
  }
});

function renderProduct() {
  document.title = `${product.name} | Fashion Store`;

  document.getElementById("breadcrumbProduct").textContent = product.name;
  document.getElementById("productCategory").textContent = product.category;
  document.getElementById("productName").textContent = product.name;

  document.getElementById("productPrice").textContent = formatProductPrice(
    product.price,
  );

  document.getElementById("productDescription").textContent =
    product.description ||
    `Discover the ${product.name}. A contemporary addition to your wardrobe.`;

  loadImages();
  loadSizes();
  loadColours();
  renderSizeGuide();
  updateStock();

  quantity = 1;
  quantityDisplay.textContent = quantity;
}

function loadImages() {
  const images = product.images.length
    ? product.images
    : product.image
      ? [product.image]
      : [];

  thumbnailGallery.innerHTML = "";

  if (images.length === 0) {
    mainImage.removeAttribute("src");
    mainImage.alt = "Product image unavailable";
    return;
  }

  mainImage.decoding = "async";
  mainImage.fetchPriority = "high";
  mainImage.src = images[0];
  mainImage.alt = product.name;

  images.forEach((image, index) => {
    const button = document.createElement("button");

    button.className = `thumbnail ${index === 0 ? "active" : ""}`;
    button.setAttribute("aria-label", `View product image ${index + 1}`);

    const img = document.createElement("img");
    img.src = image;
    img.alt = `${product.name} image ${index + 1}`;

    button.appendChild(img);

    button.addEventListener("click", () => {
      mainImage.src = image;

      document.querySelectorAll(".thumbnail").forEach((item) => {
        item.classList.remove("active");
      });

      button.classList.add("active");
    });

    thumbnailGallery.appendChild(button);
  });
}

function loadSizes() {
  const sizes = product.sizes.length
    ? product.sizes
    : sizesByCategory[product.category] || ["One Size"];

  sizeOptions.innerHTML = "";
  selectedSize = "";

  sizes.forEach((size) => {
    const button = document.createElement("button");

    button.className = "size-option";
    button.textContent = size;

    button.addEventListener("click", () => {
      selectedSize = size;

      document.querySelectorAll(".size-option").forEach((item) => {
        item.classList.remove("selected");
      });

      button.classList.add("selected");
      feedback.textContent = "";
    });

    sizeOptions.appendChild(button);
  });
}

function loadColours() {
  const rawColours = product.colours.length
    ? product.colours
    : coloursByCategory[product.category] || [
        { name: "Default", value: "#777777", images: [] },
      ];

  const colours = rawColours.map(normalizeProductColour);

  colourOptions.innerHTML = "";
  selectedColour = "";

  document.getElementById("selectedColour").textContent = "";

  // Restore the normal product gallery.
  function restoreDefaultGallery() {
    loadImages();
  }

  colours.forEach((colour) => {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "colour-swatch";
    button.style.backgroundColor = colour.value;
    button.title = colour.name;
    button.setAttribute("aria-label", colour.name);

    button.addEventListener("click", () => {
      selectedColour = colour.name;

      document.querySelectorAll(".colour-swatch").forEach((item) => {
        item.classList.remove("selected");
      });

      button.classList.add("selected");

      document.getElementById("selectedColour").textContent =
        colour.name;

      if (colour.images.length > 0) {
        mainImage.src = colour.images[0];
        mainImage.alt = `${product.name} - ${colour.name}`;

        thumbnailGallery.innerHTML = "";

        colour.images.forEach((image, index) => {
          const thumbnail = document.createElement("button");

          thumbnail.type = "button";
          thumbnail.className =
            `thumbnail ${index === 0 ? "active" : ""}`;

          thumbnail.setAttribute(
            "aria-label",
            `View ${colour.name} image ${index + 1}`
          );

          const img = document.createElement("img");
          img.src = image;
          img.alt = `${product.name} - ${colour.name}`;

          thumbnail.appendChild(img);

          thumbnail.addEventListener("click", () => {
            mainImage.src = image;

            thumbnailGallery.querySelectorAll(".thumbnail").forEach(
              (item) => item.classList.remove("active")
            );

            thumbnail.classList.add("active");
          });

          thumbnailGallery.appendChild(thumbnail);
        });
      } else {
        restoreDefaultGallery();
      }

      feedback.textContent = "";
    });

    colourOptions.appendChild(button);
  });
}

function updateStock() {
  const stock = product.stock;

  document.getElementById("stockMessage").textContent =
    stock > 0 ? `${stock} items currently available` : "Out of stock";

  addToCartButton.disabled = stock <= 0;

  addToCartButton.textContent = stock <= 0 ? "OUT OF STOCK" : "ADD TO BAG";

  document.getElementById("increaseQuantity").disabled = stock <= 0;
  document.getElementById("decreaseQuantity").disabled = stock <= 0;
}

// QUANTITY CONTROLS
document.getElementById("increaseQuantity").addEventListener("click", () => {
  if (product && quantity < product.stock) {
    quantity++;
    quantityDisplay.textContent = quantity;
  }
});

document.getElementById("decreaseQuantity").addEventListener("click", () => {
  if (quantity > 1) {
    quantity--;
    quantityDisplay.textContent = quantity;
  }
});

// ADD TO CART
addToCartButton.addEventListener("click", () => {
  if (!product || product.stock <= 0) return;

  if (!selectedSize) {
    feedback.textContent = "Please select a size.";
    feedback.style.color = "#c0392b";
    return;
  }

  if (!selectedColour) {
    feedback.textContent = "Please select a colour.";
    feedback.style.color = "#c0392b";
    return;
  }

  let cart = JSON.parse(localStorage.getItem("fashionCart") || "[]");

  const existingItem = cart.find(
    (item) =>
      String(item.id) === product.id &&
      item.size === selectedSize &&
      item.colour === selectedColour,
  );

  const existingQuantity = existingItem ? Number(existingItem.quantity) : 0;

  if (existingQuantity + quantity > product.stock) {
    feedback.textContent = "Not enough stock available.";
    feedback.style.color = "#c0392b";
    return;
  }

  if (existingItem) {
    existingItem.quantity += quantity;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      price: product.price,
      image: product.image,
      size: selectedSize,
      colour: selectedColour,
      quantity,
    });
  }

  localStorage.setItem("fashionCart", JSON.stringify(cart));

  updateCartCount();

  feedback.textContent = "Successfully added to your shopping bag!";
  feedback.style.color = "#247a38";
});

// CART BADGE
function updateCartCount() {
  const cart = JSON.parse(localStorage.getItem("fashionCart") || "[]");

  document.querySelectorAll(".cart-count").forEach((element) => {
    element.textContent = cart.length;
  });
}

// RELATED PRODUCTS FROM SUPABASE


function renderRelatedProducts(data) {
    const container = document.getElementById("relatedProducts");

    container.innerHTML = "";

    if (!data || data.length === 0) {
        container.innerHTML = "<p>No related products available.</p>";
        return;
    }

    data.forEach(item => {
        const card = document.createElement("article");
        card.className = "shop-product-card";

        const link = document.createElement("a");
        link.href = `product.html?id=${encodeURIComponent(item.id)}`;

        const imageWrapper = document.createElement("div");
        imageWrapper.className = "shop-product-image";

        const image = document.createElement("img");
        image.src = item.image_url || "";
        image.alt = item.name;
        image.loading = "lazy";
        image.decoding = "async";

        imageWrapper.appendChild(image);

        const info = document.createElement("div");
        info.className = "shop-product-info";

        const name = document.createElement("h3");
        name.textContent = item.name;

        const price = document.createElement("p");
        price.className = "product-price";
        price.textContent = formatProductPrice(item.price);

        info.append(name, price);
        link.append(imageWrapper, info);
        card.appendChild(link);

        container.appendChild(card);
    });
}

async function loadRelatedProducts() {
    const container = document.getElementById("relatedProducts");

    container.innerHTML = "<p>Loading related products...</p>";

    try {
        const { data, error } = await window.supabaseClient
            .from("products")
            .select("id, name, category, price, image_url")
            .eq("is_active", true)
            .eq("category", product.category)
            .neq("id", product.id)
            .limit(4);

        if (error) throw error;

        renderRelatedProducts(data || []);

    } catch (error) {
        console.error("Related products error:", error);
        container.innerHTML = "<p>Unable to load related products.</p>";
    }
}

  
 
updateCartCount();
loadProduct();


/* RELATED PRODUCTS CAROUSEL ARROWS */
function initRelatedProductsCarousel() {
    const section = document.querySelector(".related-products");
    const grid = section?.querySelector(".shop-product-grid");

    if (!section || !grid || section.dataset.carouselReady === "true") {
        return;
    }

    section.dataset.carouselReady = "true";

    const controls = document.createElement("div");
    controls.className = "related-carousel-controls";

    controls.innerHTML = `
        <button class="related-carousel-arrow related-carousel-prev"
                type="button"
                aria-label="Previous products">
            &#8592;
        </button>

        <button class="related-carousel-arrow related-carousel-next"
                type="button"
                aria-label="Next products">
            &#8594;
        </button>
    `;

    section.appendChild(controls);

    const previousButton = controls.querySelector(".related-carousel-prev");
    const nextButton = controls.querySelector(".related-carousel-next");

    function updateButtons() {
        const maxScroll = grid.scrollWidth - grid.clientWidth;

        previousButton.disabled = grid.scrollLeft <= 2;
        nextButton.disabled = grid.scrollLeft >= maxScroll - 2;

        controls.style.display = maxScroll > 5 ? "flex" : "none";
    }

    function scrollProducts(direction) {
        const firstCard = grid.querySelector(".shop-product-card");
        const gap = 18;

        const scrollAmount = firstCard
            ? (firstCard.getBoundingClientRect().width + gap) * 2
            : grid.clientWidth * 0.8;

        grid.scrollBy({
            left: direction * scrollAmount,
            behavior: "smooth"
        });
    }

    previousButton.addEventListener("click", () => {
        scrollProducts(-1);
    });

    nextButton.addEventListener("click", () => {
        scrollProducts(1);
    });

    grid.addEventListener("scroll", updateButtons, { passive: true });

    window.addEventListener("resize", updateButtons);

    const observer = new MutationObserver(updateButtons);
    observer.observe(grid, { childList: true });

    updateButtons();
}

/* Wait until related products have been added to the page */
const relatedProductsObserver = new MutationObserver(() => {
    if (document.querySelector(".related-products .shop-product-grid")) {
        initRelatedProductsCarousel();
        relatedProductsObserver.disconnect();
    }
});

relatedProductsObserver.observe(document.body, {
    childList: true,
    subtree: true
});

initRelatedProductsCarousel();