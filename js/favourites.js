
(function () {
    const STORAGE_KEY = "hueFavourites";

    const supabase = window.supabaseClient;

    // Guest favourites are kept in localStorage.
    // Signed-in customers' favourites are kept in Supabase.
    function getGuestIds() {
        try {
            const saved = JSON.parse(
                localStorage.getItem(STORAGE_KEY) || "[]"
            );

            return Array.isArray(saved)
                ? [...new Set(saved.map(String))]
                : [];
        } catch {
            return [];
        }
    }

    function uniqueIds(ids) {
        return [...new Set((ids || []).map(String))];
    }

    let currentIds = getGuestIds();
    let currentUserId = null;
    let loadedUserId = null;
    let syncPromise = null;
    let syncingUserId = null;
    let sessionVersion = 0;

    function notifyChanges() {
        updatePage();

        window.dispatchEvent(
            new CustomEvent("hue:favourites-updated", {
                detail: {
                    ids: [...currentIds]
                }
            })
        );
    }

    function saveIds(ids) {
        currentIds = uniqueIds(ids);

        // Only save to localStorage when the customer is a guest.
        if (!currentUserId) {
            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(currentIds)
            );
        }

        notifyChanges();
    }

    function getIds() {
        return [...currentIds];
    }

    function isFavourite(productId) {
        return currentIds.includes(String(productId));
    }

    // Save a change to the signed-in customer's Supabase account.
    async function saveAccountFavourite(
        userId,
        productId,
        shouldAdd
    ) {
        if (!supabase || !userId) return;

        try {
            if (shouldAdd) {
                const { error } = await supabase
                    .from("customer_favourites")
                    .upsert(
                        {
                            customer_id: userId,
                            product_id: String(productId)
                        },
                        {
                            onConflict: "customer_id,product_id",
                            ignoreDuplicates: true
                        }
                    );

                if (error) throw error;
            } else {
                const { error } = await supabase
                    .from("customer_favourites")
                    .delete()
                    .eq("customer_id", userId)
                    .eq("product_id", String(productId));

                if (error) throw error;
            }
        } catch (error) {
            console.error(
                "Could not save favourite to customer account:",
                error
            );

            // Do not overwrite a different customer's favourites.
            if (currentUserId !== userId) return;

            // Restore the previous state if the failed operation
            // still represents the current state of this product.
            const currentlySaved = currentIds.includes(
                String(productId)
            );

            if (currentlySaved === shouldAdd) {
                const restored = shouldAdd
                    ? currentIds.filter(
                        id => id !== String(productId)
                    )
                    : [...currentIds, String(productId)];

                currentIds = uniqueIds(restored);
                notifyChanges();
            }

            console.error(
                "Your favourite change may not have been saved. Please try again."
            );
        }
    }

    function toggle(productId) {
        const id = String(productId);
        const userId = currentUserId;

        const exists = currentIds.includes(id);

        const updated = exists
            ? currentIds.filter(savedId => savedId !== id)
            : [...currentIds, id];

        saveIds(updated);

        // Keep the existing synchronous toggle interface.
        // Database saving happens in the background.
        if (userId) {
            saveAccountFavourite(userId, id, !exists);
        }

        return !exists;
    }

    function updatePage() {
        const ids = currentIds;

        document
            .querySelectorAll(".favourites-count")
            .forEach(count => {
                count.textContent = ids.length;
                count.hidden = ids.length === 0;
            });

        document
            .querySelectorAll(".favourite-toggle")
            .forEach(button => {
                const active = ids.includes(
                    String(button.dataset.productId)
                );

                button.classList.toggle(
                    "is-favourite",
                    active
                );

                button.setAttribute(
                    "aria-pressed",
                    String(active)
                );

                button.setAttribute(
                    "aria-label",
                    active
                        ? "Remove from favourites"
                        : "Add to favourites"
                );

                button.title = active
                    ? "Remove from favourites"
                    : "Add to favourites";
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

    // Load and merge favourites when a customer signs in.
    async function syncCustomerFavourites(user) {
        if (!user || !user.id || !supabase) return;

        const userId = user.id;

        // Avoid starting the same account sync more than once.
        if (
            currentUserId === userId &&
            loadedUserId === userId
        ) {
            return;
        }

        if (
            syncingUserId === userId &&
            syncPromise
        ) {
            return syncPromise;
        }

        const version = ++sessionVersion;

        currentUserId = userId;
        loadedUserId = null;

        // Preserve the guest's favourites while the account loads.
        currentIds = getGuestIds();
        notifyChanges();

        syncingUserId = userId;

        syncPromise = (async () => {
            try {
                const { data, error } = await supabase
                    .from("customer_favourites")
                    .select("product_id")
                    .eq("customer_id", userId);

                if (error) throw error;

                // Ignore results belonging to an old session.
                if (
                    version !== sessionVersion ||
                    currentUserId !== userId
                ) {
                    return;
                }

                const accountIds = (data || []).map(
                    row => String(row.product_id)
                );

                // Include any favourites added while the account
                // was loading, as well as the original guest ones.
                const mergedIds = uniqueIds([
                    ...accountIds,
                    ...currentIds
                ]);

                if (mergedIds.length > 0) {
                    const rows = mergedIds.map(productId => ({
                        customer_id: userId,
                        product_id: productId
                    }));

                    const { error: mergeError } = await supabase
                        .from("customer_favourites")
                        .upsert(rows, {
                            onConflict: "customer_id,product_id",
                            ignoreDuplicates: true
                        });

                    if (mergeError) throw mergeError;
                }

                if (
                    version !== sessionVersion ||
                    currentUserId !== userId
                ) {
                    return;
                }

                currentIds = mergedIds;
                loadedUserId = userId;

                // Clear guest storage only after the merge succeeds.
                localStorage.removeItem(STORAGE_KEY);

                notifyChanges();

            } catch (error) {
                console.error(
                    "Unable to synchronise customer favourites:",
                    error
                );

                throw error;

            } finally {
                if (syncingUserId === userId) {
                    syncingUserId = null;
                    syncPromise = null;
                }
            }
        })();

        return syncPromise;
    }

    function handleAuthSession(session) {
        const user = session?.user;

        if (user) {
            return syncCustomerFavourites(user);
        }

        // Customer signed out: return to guest favourites.
        sessionVersion++;

        currentUserId = null;
        loadedUserId = null;
        syncingUserId = null;
        syncPromise = null;

        currentIds = getGuestIds();

        notifyChanges();

        return Promise.resolve();
    }

    // Initialise the current session.
    let initializationPromise;

    if (supabase) {
        initializationPromise = supabase.auth
            .getSession()
            .then(({ data, error }) => {
                if (error) throw error;

                return handleAuthSession(data.session);
            });
        
        // Also handle future sign-in, sign-out and OAuth changes.
        // Defer Supabase work until the auth callback has returned.
        supabase.auth.onAuthStateChange((event, session) => {
            setTimeout(() => {
                handleAuthSession(session).catch(error => {
                    console.error(
                        "Favourites authentication sync failed:",
                        error
                    );
                });
            }, 0);
        });

    } else {
        initializationPromise = Promise.resolve();
    }

    function ready() {
        return initializationPromise;
    }

    // Preserve the existing click behaviour.
    document.addEventListener(
        "click",
        function (event) {
            const button = event.target.closest(
                ".favourite-toggle"
            );

            if (!button) return;

            event.preventDefault();
            event.stopPropagation();

            toggle(button.dataset.productId);
        },
        true
    );

    window.HueFavourites = {
        getIds,
        isFavourite,
        toggle,
        createButton,
        updatePage,
        ready
    };

    document.addEventListener(
        "DOMContentLoaded",
        updatePage
    );
})();
