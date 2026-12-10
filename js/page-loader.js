
(() => {
    const LOADING_KEY = "huePageNavigation";
    const READY_TIMEOUT = 20000;

    let navigationStarted = false;
    let readyTimer = null;
    let readyCalled = false;

    const arriving =
        sessionStorage.getItem(LOADING_KEY) === "true";

    if (arriving) {
        document.documentElement.classList.add("hue-page-pending");
    }

    function createLoader() {
        let loader = document.getElementById("huePageLoader");

        if (loader) return loader;

        loader = document.createElement("div");
        loader.id = "huePageLoader";
        loader.setAttribute("role", "status");
        loader.setAttribute("aria-live", "polite");

        loader.innerHTML = `
            <div class="hue-loader-content">
                <img
                    src="/assets/images/logo.png"
                    class="hue-loader-logo"
                    alt="HUE THE BRAND"
                >
            </div>
        `;

        document.documentElement.appendChild(loader);
        return loader;
    }

    // Create the overlay immediately, while this script is in the head.
    const loader = createLoader();

    if (arriving) {
        loader.classList.add("active");

        readyTimer = setTimeout(() => {
            console.warn("HUE page transition safety timeout.");
            window.huePageReady();
        }, READY_TIMEOUT);
    }

    function showLoader() {
        createLoader().classList.add("active");
    }

    function hideLoader() {
        document.getElementById("huePageLoader")
            ?.classList.remove("active");
    }

    function pageReady() {
        if (readyCalled) return;
        readyCalled = true;

        if (readyTimer) {
            clearTimeout(readyTimer);
            readyTimer = null;
        }

        document.documentElement.classList.remove("hue-page-pending");

        // Reveal the destination first, then fade the overlay away.
        requestAnimationFrame(() => {
            hideLoader();
        });

        sessionStorage.removeItem(LOADING_KEY);
    }

    function navigate(url) {
        if (navigationStarted) return;

        let destination;

        try {
            destination = new URL(url, window.location.href);
        } catch (error) {
            console.error("Invalid navigation URL:", error);
            return;
        }

        if (destination.origin !== window.location.origin) {
            window.location.assign(destination.href);
            return;
        }

        if (destination.href === window.location.href) return;

        navigationStarted = true;
        readyCalled = false;

        sessionStorage.setItem(LOADING_KEY, "true");

        showLoader();

        // Allow the outgoing page to paint the loader before navigation.
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                window.location.assign(destination.href);
            });
        });
    }

    window.hueNavigate = navigate;

    window.huePageLoader = {
        show: showLoader,
        hide: hideLoader
    };

    window.huePageReady = pageReady;

    document.addEventListener("click", event => {
        const link = event.target.closest("a[href]");

        if (!link) return;

        if (
            event.defaultPrevented ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey ||
            link.target === "_blank" ||
            link.hasAttribute("download") ||
            link.hasAttribute("data-no-page-loader")
        ) {
            return;
        }

        let destination;

        try {
            destination = new URL(link.href, window.location.href);
        } catch {
            return;
        }

        if (
            destination.origin !== window.location.origin ||
            !["http:", "https:"].includes(destination.protocol)
        ) {
            return;
        }

        if (
            destination.pathname === window.location.pathname &&
            destination.search === window.location.search
        ) {
            return;
        }

        event.preventDefault();
        navigate(destination.href);
    });

    window.addEventListener("pageshow", event => {
        if (event.persisted) {
            navigationStarted = false;
            pageReady();
        }
    });
})();
