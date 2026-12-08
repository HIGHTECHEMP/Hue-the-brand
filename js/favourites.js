
(function () {
    const STORAGE_KEY = "hueFavourites";

    function getIds() {
        try {
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
            return Array.isArray(saved) ? saved.map(String) : [];
        } catch {
            return [];
        }
    }

    function saveIds(ids) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
        updatePage();
        window.dispatchEvent(new CustomEvent("hue:favourites-updated", {
            detail: { ids }
        }));
    }

    function isFavourite(productId) {
        return getIds().includes(String(productId));
    }

    function toggle(productId) {
        const id = String(productId);
        const ids = getIds();
        const updated = ids.includes(id)
            ? ids.filter(savedId => savedId !== id)
            : [...ids, id];

        saveIds(updated);
        return updated.includes(id);
    }

    function updatePage() {
        const ids = getIds();

        document.querySelectorAll(".favourites-count").forEach(count => {
            count.textContent = ids.length;
            count.hidden = ids.length === 0;
        });

        document.querySelectorAll(".favourite-toggle").forEach(button => {
            const active = ids.includes(String(button.dataset.productId));

            button.classList.toggle("is-favourite", active);
            button.setAttribute("aria-pressed", String(active));
            button.setAttribute(
                "aria-label",
                active ? "Remove from favourites" : "Add to favourites"
            );
        });
    }

    function createButton(productId) {
        const active = isFavourite(productId);

        return `
            <button
                type="button"
                class="favourite-toggle ${active ? "is-favourite" : ""}"
                data-product-id="${String(productId)}"
                aria-label="${active ? "Remove from favourites" : "Add to favourites"}"
                aria-pressed="${active}"
                title="${active ? "Remove from favourites" : "Add to favourites"}"
            >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M20.8 8.7c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11A4.7 4.7 0 0 1 12 6.2a4.7 4.7 0 0 1 8.8 2.5Z"/>
                </svg>
            </button>
        `;
    }

   
document.addEventListener("click", function (event) {
    const button = event.target.closest(".favourite-toggle");
    if (!button) return;

    event.preventDefault();
    event.stopPropagation();

    toggle(button.dataset.productId);
}, true);


    window.HueFavourites = {
        getIds,
        isFavourite,
        toggle,
        createButton,
        updatePage
    };

    document.addEventListener("DOMContentLoaded", updatePage);
})();
