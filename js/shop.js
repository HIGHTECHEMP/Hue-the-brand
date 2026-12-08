
const productGrid = document.getElementById("shopProductGrid");
const productCount = document.getElementById("productCount");
const productSearch = document.getElementById("productSearch");
const sortProducts = document.getElementById("sortProducts");
const noProducts = document.getElementById("noProducts");
const clearFilters = document.getElementById("clearFilters");

const categoryFilters = document.querySelectorAll('input[name="category"]');
const inStockFilter = document.getElementById("inStock");

const mobileFilterButton = document.getElementById("mobileFilterButton");
const closeFilterDrawer = document.getElementById("closeFilterDrawer");
const filterBackdrop = document.getElementById("filterBackdrop");
const applyFiltersButton = document.getElementById("applyFilters");
const activeFilterCount = document.getElementById("activeFilterCount");
const shopSidebar = document.getElementById("shopSidebar");

const searchWrapper = document.querySelector(".shop-search-wrapper");
const searchSuggestions = document.querySelector(".search-suggestions");

let products = [];
let searchTermIndex = 0;
let searchRotationInterval = null;

const searchTerms = [
    "Elegant dresses",
    "Everyday essentials",
    "Statement pieces",
    "Accessories",
    "Tailored blazers",
    "Burgundy pieces",
    "New arrivals"
];

/* =========================================
   PRICE FORMATTING
========================================= */

function formatPrice(price) {
    return new Intl.NumberFormat("en-NG", {
        style: "currency",
        currency: "NGN",
        maximumFractionDigits: 0
    }).format(price);
}

/* =========================================
   FORMAT SUPABASE PRODUCTS
========================================= */

function formatSupabaseProduct(product) {
    return {
        id: String(product.id),
        name: product.name || "",
        category: product.category || "",
        price: Number(product.price),
        oldPrice: product.old_price
            ? Number(product.old_price)
            : null,
        image: product.image_url || "",
        isNew: product.is_new,
        isSale: product.is_sale,
        stock: Number(product.stock),
        createdAt: product.created_at,
        description: product.description || "",
        sizes: product.sizes || [],
        colours: product.colours || [],
        images: product.images || []
    };
}

/* =========================================
   LOAD PRODUCTS
========================================= */

async function loadProducts() {
    productGrid.innerHTML = "<p>Loading products...</p>";

    try {
        const { data, error } = await window.supabaseClient
            .from("products")
            .select("*")
            .eq("is_active", true)
            .order("created_at", { ascending: false });

        if (error) {
            throw error;
        }

        products = (data || []).map(formatSupabaseProduct);

        applyUrlFilters();
        filterProducts();

    } catch (error) {
        console.error("Unable to load products:", error);

        productGrid.innerHTML =
            "<p>Unable to load products. Please refresh the page.</p>";

        productCount.textContent = "0 products";
        noProducts.hidden = true;
    }
}

/* =========================================
   URL FILTERS
========================================= */

function applyUrlFilters() {
    const params = new URLSearchParams(window.location.search);

    const category = params.get("category");
    const filter = params.get("filter");

    if (category) {
        categoryFilters.forEach(input => {
            input.checked =
                input.value.toLowerCase() === category.toLowerCase();
        });
    }

    // The URL filter is applied during filtering.
    // The original products array remains unchanged.
}

/* =========================================
   DISPLAY PRODUCTS
========================================= */


function displayProducts(items) {
    productGrid.innerHTML = "";

    productCount.textContent =
        `${items.length} ${items.length === 1 ? "product" : "products"}`;

    noProducts.hidden = items.length !== 0;

    items.forEach(product => {
        const card = document.createElement("article");
        card.className = "shop-product-card";

        card.style.setProperty(
            "--card-delay",
            `${(productGrid.children.length % 8) * 65}ms`
        );

        const imageWrapper = document.createElement("div");
        imageWrapper.className = "shop-product-image";

        const image = document.createElement("img");
        image.src = product.image;
        image.alt = product.name;
        image.loading = "lazy";

        image.onerror = () => {
            image.style.display = "none";
            imageWrapper.classList.add("image-placeholder");
        };

        imageWrapper.appendChild(image);

        if (product.isNew) {
            const badge = document.createElement("span");
            badge.className = "product-badge";
            badge.textContent = "NEW IN";
            imageWrapper.appendChild(badge);
        }

        if (product.isSale) {
            const badge = document.createElement("span");
            badge.className = "product-badge sale-badge";
            badge.textContent = "SALE";
            imageWrapper.appendChild(badge);
        }

        // FAVOURITES BUTTON
        imageWrapper.insertAdjacentHTML(
            "beforeend",
            window.HueFavourites.createButton(product.id)
        );

        const info = document.createElement("div");
        info.className = "shop-product-info";

        const name = document.createElement("h3");
        name.textContent = product.name;

        const price = document.createElement("p");
        price.className = "product-price";
        price.textContent = formatPrice(product.price);

        info.append(name, price);

        if (product.stock <= 0) {
            const status = document.createElement("span");
            status.className = "stock-status";
            status.textContent = "Out of stock";
            info.appendChild(status);
        }

        card.append(imageWrapper, info);

        card.addEventListener("click", () => {
            window.location.href =
                `product.html?id=${encodeURIComponent(product.id)}`;
        });

        productGrid.appendChild(card);
    });
}


/* =========================================
   FILTER AND SORT PRODUCTS
========================================= */

function filterProducts() {
    const searchTerm = productSearch.value.toLowerCase().trim();

    const selectedCategories = Array.from(categoryFilters)
        .filter(filter => filter.checked)
        .map(filter => filter.value);

    const params = new URLSearchParams(window.location.search);
    const urlFilter = params.get("filter");

    let filtered = products.filter(product => {
        const matchesSearch =
            product.name.toLowerCase().includes(searchTerm);

        const matchesCategory =
            selectedCategories.length === 0 ||
            selectedCategories.includes(product.category);

        const matchesStock =
            !inStockFilter.checked || product.stock > 0;

        const matchesUrlFilter =
            urlFilter === "new"
                ? product.isNew
                : urlFilter === "sale"
                    ? product.isSale
                    : true;

        return (
            matchesSearch &&
            matchesCategory &&
            matchesStock &&
            matchesUrlFilter
        );
    });

    switch (sortProducts.value) {
        case "newest":
            filtered.sort(
                (a, b) =>
                    new Date(b.createdAt) - new Date(a.createdAt)
            );
            break;

        case "price-low":
            filtered.sort((a, b) => a.price - b.price);
            break;

        case "price-high":
            filtered.sort((a, b) => b.price - a.price);
            break;

        case "name":
            filtered.sort((a, b) => a.name.localeCompare(b.name));
            break;

        default:
            // Featured keeps the original newest-first order.
            break;
    }

    displayProducts(filtered);
    updateActiveFilterCount();
}

/* =========================================
   SEARCH AND SORT EVENTS
========================================= */

productSearch.addEventListener("input", () => {
    searchWrapper.classList.toggle(
        "has-value",
        productSearch.value.trim().length > 0
    );

    filterProducts();
});

sortProducts.addEventListener("change", filterProducts);

categoryFilters.forEach(filter => {
    filter.addEventListener("change", filterProducts);
});

inStockFilter.addEventListener("change", filterProducts);

/* =========================================
   CLEAR FILTERS
========================================= */

clearFilters.addEventListener("click", () => {
    productSearch.value = "";
    searchWrapper.classList.remove("has-value");

    categoryFilters.forEach(filter => {
        filter.checked = false;
    });

    inStockFilter.checked = false;
    sortProducts.value = "featured";

    filterProducts();
});

/* =========================================
   MOBILE FILTER DRAWER
========================================= */

function openFilterDrawer() {
    shopSidebar.classList.add("active");
    filterBackdrop.classList.add("active");
    document.body.classList.add("filters-open");

    mobileFilterButton.setAttribute("aria-expanded", "true");
}

function closeFilterPanel() {
    shopSidebar.classList.remove("active");
    filterBackdrop.classList.remove("active");
    document.body.classList.remove("filters-open");

    mobileFilterButton.setAttribute("aria-expanded", "false");
}

mobileFilterButton.addEventListener("click", openFilterDrawer);
closeFilterDrawer.addEventListener("click", closeFilterPanel);
filterBackdrop.addEventListener("click", closeFilterPanel);
applyFiltersButton.addEventListener("click", closeFilterPanel);

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        closeFilterPanel();
    }
});

/* =========================================
   ACTIVE FILTER COUNT
========================================= */

function updateActiveFilterCount() {
    const selectedCategories = Array.from(categoryFilters)
        .filter(filter => filter.checked).length;

    const stockSelected = inStockFilter.checked ? 1 : 0;
    const totalActive = selectedCategories + stockSelected;

    activeFilterCount.textContent = totalActive;
    activeFilterCount.hidden = totalActive === 0;
}

/* =========================================
   ROTATING SEARCH SUGGESTIONS
========================================= */

function rotateSearchSuggestion() {
    if (
        !searchSuggestions ||
        productSearch.value.trim() !== "" ||
        document.activeElement === productSearch
    ) {
        return;
    }

    const nextIndex = (searchTermIndex + 1) % searchTerms.length;
    const nextSuggestion = document.createElement("span");

    nextSuggestion.textContent = searchTerms[nextIndex];

    searchSuggestions.replaceChildren(nextSuggestion);
    searchTermIndex = nextIndex;
}

function startSearchRotation() {
    if (searchRotationInterval) {
        clearInterval(searchRotationInterval);
    }

    searchRotationInterval = setInterval(
        rotateSearchSuggestion,
        2200
    );
}

productSearch.addEventListener("focus", () => {
    searchWrapper.classList.add("is-focused");
});

productSearch.addEventListener("blur", () => {
    searchWrapper.classList.remove("is-focused");
});

startSearchRotation();

/* =========================================
   INITIALISE SHOP
========================================= */

updateActiveFilterCount();
loadProducts();
