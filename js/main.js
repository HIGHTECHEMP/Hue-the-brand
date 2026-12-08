
const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");
const closeMenu = document.getElementById("closeMenu");
const menuBackdrop = document.getElementById("menuBackdrop");

function openMenu() {
    mainNav.classList.add("active");
    menuBackdrop.classList.add("active");
    document.body.classList.add("menu-open");

    menuToggle.setAttribute("aria-expanded", "true");
    menuToggle.setAttribute("aria-label", "Close menu");
}

function hideMenu() {
    mainNav.classList.remove("active");
    menuBackdrop.classList.remove("active");
    document.body.classList.remove("menu-open");

    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open menu");
}

menuToggle.addEventListener("click", () => {
    if (mainNav.classList.contains("active")) {
        hideMenu();
    } else {
        openMenu();
    }
});

closeMenu.addEventListener("click", hideMenu);

menuBackdrop.addEventListener("click", hideMenu);

// Close menu when a navigation link is selected
mainNav.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", hideMenu);
});

// Close menu with Escape key
document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        hideMenu();
    }
});

// Close drawer when returning to desktop width
window.addEventListener("resize", () => {
    if (window.innerWidth > 768) {
        hideMenu();
    }
});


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

// Update badge whenever a page loads
updateCartCount();
