
document.addEventListener("DOMContentLoaded", () => {
    const menuToggle = document.getElementById("menuToggle");
    const mainNav = document.getElementById("mainNav");
    const closeMenu = document.getElementById("closeMenu");
    const menuBackdrop = document.getElementById("menuBackdrop");

    function openMenu() {
        if (!mainNav || !menuBackdrop || !menuToggle) return;

        mainNav.classList.add("active");
        menuBackdrop.classList.add("active");
        document.body.classList.add("menu-open");

        menuToggle.setAttribute("aria-expanded", "true");
        menuToggle.setAttribute("aria-label", "Close menu");
    }

    function hideMenu() {
        if (mainNav) mainNav.classList.remove("active");
        if (menuBackdrop) menuBackdrop.classList.remove("active");
        document.body.classList.remove("menu-open");

        if (menuToggle) {
            menuToggle.setAttribute("aria-expanded", "false");
            menuToggle.setAttribute("aria-label", "Open menu");
        }
    }

    if (menuToggle && mainNav && menuBackdrop) {
        menuToggle.addEventListener("click", () => {
            if (mainNav.classList.contains("active")) {
                hideMenu();
            } else {
                openMenu();
            }
        });

        // Close when the backdrop is tapped
        menuBackdrop.addEventListener("click", hideMenu);

        // Close when a navigation link is selected
        mainNav.querySelectorAll("a").forEach(link => {
            link.addEventListener("click", hideMenu);
        });

        // Close when a sign-out button inside the mobile menu is tapped
        mainNav.querySelectorAll(".settings-signout-button").forEach(button => {
            button.addEventListener("click", hideMenu);
        });

        // Close with Escape
        document.addEventListener("keydown", event => {
            if (event.key === "Escape") {
                hideMenu();
            }
        });

        // Close when returning to desktop width
        window.addEventListener("resize", () => {
            if (window.innerWidth > 768) {
                hideMenu();
            }
        });
    }

    // Optional close button: only bind if it exists
    if (closeMenu) {
        closeMenu.addEventListener("click", hideMenu);
    }

    // GLOBAL CART BADGE
    function updateCartCount() {
        let cart = [];

        try {
            cart = JSON.parse(localStorage.getItem("fashionCart")) || [];
        } catch {
            cart = [];
        }

        // Count product entries, not individual quantities
        const count = cart.length;

        document.querySelectorAll(".cart-count").forEach(element => {
            element.textContent = count;
        });
    }

    updateCartCount();
});
