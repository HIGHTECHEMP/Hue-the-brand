
document.addEventListener("DOMContentLoaded", async () => {
    const supabase = window.supabaseClient;
    const grid = document.getElementById("favouritesGrid");
    const emptyState = document.getElementById("favouritesEmpty");

    if (
        !supabase ||
        !grid ||
        !emptyState ||
        !window.HueFavourites
    ) {
        console.error("Favourites page could not initialise.");
        window.huePageReady?.();
        return;
    }

    const formatPrice = (price) => {
        return new Intl.NumberFormat("en-NG", {
            style: "currency",
            currency: "NGN",
            maximumFractionDigits: 0,
        }).format(Number(price) || 0);
    };

    function showEmptyState() {
        grid.innerHTML = "";
        grid.hidden = true;
        emptyState.hidden = false;
    }

    function createProductCard(product) {
        const card = document.createElement("article");
        card.className = "shop-product-card";

        const imageWrapper = document.createElement("div");
        imageWrapper.className = "shop-product-image";

        const image = document.createElement("img");
        image.src = product.image_url || "";
        image.alt = product.name || "Fashion product";
        image.loading = "lazy";

        image.onerror = () => {
            image.style.display = "none";
            imageWrapper.classList.add("image-placeholder");
        };

        imageWrapper.appendChild(image);

        if (product.is_new) {
            const badge = document.createElement("span");
            badge.className = "product-badge";
            badge.textContent = "NEW IN";
            imageWrapper.appendChild(badge);
        }

        if (product.is_sale) {
            const badge = document.createElement("span");
            badge.className = "product-badge sale-badge";
            badge.textContent = "SALE";
            imageWrapper.appendChild(badge);
        }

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

        if (Number(product.stock) <= 0) {
            const stock = document.createElement("span");
            stock.className = "stock-status";
            stock.textContent = "Out of stock";
            info.appendChild(stock);
        }

        card.append(imageWrapper, info);

        card.addEventListener("click", () => {
            window.hueNavigate(
                `product.html?id=${encodeURIComponent(product.id)}`
            );
        });

        return card;
    }

    async function loadFavourites() {
        try {
            // Wait until the current customer's favourites
            // have been loaded and guest favourites merged.
            await window.HueFavourites.ready();

            const savedIds = window.HueFavourites.getIds();

            if (savedIds.length === 0) {
                showEmptyState();
                return;
            }

            grid.hidden = false;
            emptyState.hidden = true;
            grid.innerHTML = "<p>Loading your favourites...</p>";

            const { data, error } = await supabase
                .from("products")
                .select("*")
                .eq("is_active", true)
                .in("id", savedIds);

            if (error) throw error;

            if (!data || data.length === 0) {
                showEmptyState();
                return;
            }

            const orderedProducts = savedIds
                .map(id =>
                    data.find(
                        product => String(product.id) === id
                    )
                )
                .filter(Boolean);

            grid.innerHTML = "";

            orderedProducts.forEach(product => {
                grid.appendChild(createProductCard(product));
            });

            if (orderedProducts.length === 0) {
                showEmptyState();
            }

            window.HueFavourites.updatePage();

        } catch (error) {
            console.error(
                "Unable to load favourites:",
                error
            );

            grid.hidden = false;

            grid.innerHTML = `
                <p class="favourites-error">
                    We couldn't load your favourites. Please refresh the page.
                </p>
            `;

            emptyState.hidden = true;

        } finally {
            window.huePageReady?.();
        }
    }

    // Initial page load.
    await loadFavourites();

    // Refresh whenever a product is added or removed.
    window.addEventListener(
        "hue:favourites-updated",
        loadFavourites
    );
});
