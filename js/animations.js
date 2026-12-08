
/* =========================================================
   HUE THE BRAND — HOMEPAGE ANIMATIONS
   Scroll reveals, hero entrance and dynamic content
========================================================= */

document.addEventListener("DOMContentLoaded", () => {

    const prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion) return;


    // =========================================
    // HERO ENTRANCE
    // =========================================

    const hero = document.querySelector(".hero");

    if (hero) {
        const heroElements = hero.querySelectorAll(
            ".hero-subtitle, h1, .hero-description, .primary-button, .hero-caption"
        );

        heroElements.forEach((element, index) => {
            element.classList.add("hero-animate");
            element.style.setProperty("--animation-order", index);
        });
    }


    // =========================================
    // SCROLL REVEAL OBSERVER
    // =========================================

    const revealObserver = "IntersectionObserver" in window
        ? new IntersectionObserver((entries, observer) => {

            entries.forEach(entry => {

                if (entry.isIntersecting) {
                    entry.target.classList.add("is-visible");
                    observer.unobserve(entry.target);
                }

            });

        }, {
            threshold: 0.12,
            rootMargin: "0px 0px -40px 0px"
        })
        : null;


    // =========================================
    // REVEAL ELEMENT FUNCTION
    // =========================================

    function revealElement(element, index = 0) {

        if (element.classList.contains("scroll-reveal")) return;

        element.classList.add("scroll-reveal");

        element.style.setProperty("--reveal-order", index);

        if (revealObserver) {
            revealObserver.observe(element);
        } else {
            element.classList.add("is-visible");
        }
    }


    // =========================================
    // INITIAL HOMEPAGE ELEMENTS
    // =========================================

    const revealGroups = [
        ".brand-intro > *",
        ".categories .section-heading > *",
        ".category-card",
        ".products-section .section-heading > *",
        ".product-card",
        ".promo-content > *",
        ".brand-value",
        ".newsletter > *"
    ];

    revealGroups.forEach(selector => {

        document.querySelectorAll(selector).forEach((element, index) => {
            revealElement(element, index);
        });

    });


    // =========================================
    // DYNAMIC PRODUCT CARD SUPPORT
    // =========================================

    const productContainer = document.getElementById("homeNewArrivals");

    if (productContainer && "MutationObserver" in window) {

        const productMutationObserver = new MutationObserver(() => {

            const productCards = productContainer.querySelectorAll(
                ".product-card:not(.scroll-reveal)"
            );

            productCards.forEach((card, index) => {
                revealElement(card, index);
            });

        });

        productMutationObserver.observe(productContainer, {
            childList: true,
            subtree: true
        });

    }

});
