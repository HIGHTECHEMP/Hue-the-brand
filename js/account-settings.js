document.addEventListener("DOMContentLoaded", async () => {
    const supabase = window.supabaseClient;
    const byId = id => document.getElementById(id);

    const pageMessage = byId("settingsPageMessage");

    const profileForm = byId("profileForm");
    const addressForm = byId("addressForm");
    const passwordForm = byId("changePasswordForm");

    const profileMessage = byId("profileMessage");
    const addressMessage = byId("addressMessage");
    const passwordMessage = byId("passwordMessage");

    const profileButton = byId("saveProfileButton");
    const addressButton = byId("saveAddressButton");
    const passwordButton = byId("changePasswordButton");

    let currentUser = null;

    function showMessage(element, message, type = "error") {
        if (!element) return;

        element.textContent = message;
        element.className = element.id === "settingsPageMessage"
            ? `settings-notice ${type}`
            : `settings-form-message ${type}`;

        element.hidden = false;
    }

    function hideMessage(element) {
        if (!element) return;

        element.hidden = true;
        element.textContent = "";
    }

    function setButtonLoading(button, loading, loadingText, normalText) {
        if (!button) return;

        button.disabled = loading;
        button.textContent = loading ? loadingText : normalText;
    }

    function clean(value) {
        return String(value ?? "").trim();
    }

    function getInitials(name) {
        const parts = clean(name).split(/\s+/).filter(Boolean);

        if (!parts.length) return "HU";

        return parts
            .slice(0, 2)
            .map(part => part.charAt(0).toUpperCase())
            .join("");
    }

    function updateHeaderDetails(profile, user) {
        const fullName =
            profile?.full_name ||
            user.user_metadata?.full_name ||
            "";

        const initialsElement = byId("accountInitials");
        const customerName = byId("customerName");
        const customerEmail = byId("customerEmail");

        if (initialsElement) {
            initialsElement.textContent = getInitials(fullName || user.email);
        }

        if (customerName) {
            customerName.textContent = fullName || "My Account";
        }

        if (customerEmail) {
            customerEmail.textContent = user.email || "";
        }
    }

    function fillProfile(profile, user) {
        const fullName =
            profile?.full_name ||
            user.user_metadata?.full_name ||
            "";

        byId("settingsFullName").value = fullName;
        byId("settingsEmail").value = user.email || profile?.email || "";
        byId("settingsPhone").value = profile?.phone || "";

        byId("settingsAddress").value = profile?.delivery_address || "";
        byId("settingsState").value = profile?.delivery_state || "";
        byId("settingsCity").value = profile?.delivery_city || "";
        byId("settingsLandmark").value = profile?.delivery_landmark || "";

        updateHeaderDetails(profile, user);
    }

    async function loadProfile(user) {
        const { data, error } = await supabase
            .from("customer_profiles")
            .select(`
                user_id,
                full_name,
                email,
                phone,
                delivery_address,
                delivery_state,
                delivery_city,
                delivery_landmark
            `)
            .eq("user_id", user.id)
            .maybeSingle();

        if (error) throw error;

        fillProfile(data, user);
    }

    // Password visibility controls
    document.querySelectorAll(".settings-password-toggle").forEach(toggle => {
        toggle.addEventListener("click", () => {
            const input = byId(toggle.dataset.target);
            if (!input) return;

            const show = input.type === "password";

            input.type = show ? "text" : "password";
            toggle.textContent = show ? "Hide" : "Show";
        });
    });

    // Sidebar active section
    document.querySelectorAll(".settings-side-link[href^='#']").forEach(link => {
        link.addEventListener("click", () => {
            document.querySelectorAll(".settings-side-link").forEach(item => {
                item.classList.remove("active");
            });

            link.classList.add("active");
        });
    });

    // Sign out buttons in the settings sidebar and mobile drawer.
    // The separate header dropdown logout button is handled by store-header.js.
    async function signOut(button) {
        if (!supabase) return;

        const signOutButtons = document.querySelectorAll(".settings-signout-button");

        signOutButtons.forEach(item => {
            item.disabled = true;
            item.textContent = "Signing out...";
        });

        try {
            const { error } = await supabase.auth.signOut();

            if (error) throw error;

            window.huePageLoader?.show();
            window.hueNavigate("login.html");

        } catch (error) {
            console.error("Sign out failed:", error);

            showMessage(
                pageMessage,
                "We couldn't sign you out. Please try again."
            );

            signOutButtons.forEach(item => {
                item.disabled = false;
                item.textContent = "Sign out";
            });
        }
    }

    document.querySelectorAll(".settings-signout-button").forEach(button => {
        button.addEventListener("click", () => signOut(button));
    });

    // Authentication check
    if (!supabase) {
        showMessage(
            pageMessage,
            "The account service is unavailable. Please refresh the page."
        );

        window.huePageReady?.();
        return;
    }

    try {
        const { data, error } = await supabase.auth.getUser();

        if (error) throw error;

        currentUser = data.user;

        if (!currentUser) {
            window.huePageLoader?.show();
            window.hueNavigate("login.html");
            return;
        }

        await loadProfile(currentUser);

        const year = byId("settingsYear");

        if (year) {
            year.textContent = new Date().getFullYear();
        }

        window.huePageReady?.();

    } catch (error) {
        console.error("Account settings loading failed:", error);

        showMessage(
            pageMessage,
            "We couldn't load your account details. Please refresh the page or sign in again."
        );

        window.huePageReady?.();
        return;
    }

    // Save personal details
    profileForm?.addEventListener("submit", async event => {
        event.preventDefault();
        hideMessage(profileMessage);

        const fullName = clean(byId("settingsFullName").value);
        const phone = clean(byId("settingsPhone").value);

        if (!fullName) {
            showMessage(profileMessage, "Please enter your full name.");
            return;
        }

        if (!phone) {
            showMessage(profileMessage, "Please enter your phone number.");
            return;
        }

        setButtonLoading(
            profileButton,
            true,
            "Saving...",
            "Save personal details"
        );

        try {
            const profile = {
                user_id: currentUser.id,
                full_name: fullName,
                email: currentUser.email || "",
                phone
            };

            const { error: profileError } = await supabase
                .from("customer_profiles")
                .upsert(profile, {
                    onConflict: "user_id"
                });

            if (profileError) throw profileError;

            const { error: metadataError } = await supabase.auth.updateUser({
                data: {
                    full_name: fullName
                }
            });

            if (metadataError) {
                console.warn(
                    "Profile saved, but account display name was not updated:",
                    metadataError
                );
            }

            updateHeaderDetails(
                { full_name: fullName },
                currentUser
            );

            showMessage(
                profileMessage,
                "Your personal details have been saved.",
                "success"
            );

        } catch (error) {
            console.error("Personal details update failed:", error);

            showMessage(
                profileMessage,
                error.message || "We couldn't save your personal details. Please try again."
            );

        } finally {
            setButtonLoading(
                profileButton,
                false,
                "Saving...",
                "Save personal details"
            );
        }
    });

    // Save usual delivery address
    addressForm?.addEventListener("submit", async event => {
        event.preventDefault();
        hideMessage(addressMessage);

        const address = clean(byId("settingsAddress").value);
        const city = clean(byId("settingsCity").value);
        const state = clean(byId("settingsState").value);
        const landmark = clean(byId("settingsLandmark").value);

        if (!address || !city || !state) {
            showMessage(
                addressMessage,
                "Please enter your street address, city and state."
            );
            return;
        }

        setButtonLoading(
            addressButton,
            true,
            "Saving...",
            "Save delivery address"
        );

        try {
            const profile = {
                user_id: currentUser.id,
                full_name: clean(byId("settingsFullName").value),
                email: currentUser.email || "",
                phone: clean(byId("settingsPhone").value),
                delivery_address: address,
                delivery_city: city,
                delivery_state: state,
                delivery_landmark: landmark || null
            };

            const { error } = await supabase
                .from("customer_profiles")
                .upsert(profile, {
                    onConflict: "user_id"
                });

            if (error) throw error;

            showMessage(
                addressMessage,
                "Your usual delivery address has been saved. You can still change it during checkout.",
                "success"
            );

        } catch (error) {
            console.error("Delivery address update failed:", error);

            showMessage(
                addressMessage,
                error.message || "We couldn't save your delivery address. Please try again."
            );

        } finally {
            setButtonLoading(
                addressButton,
                false,
                "Saving...",
                "Save delivery address"
            );
        }
    });

    // Change password
    passwordForm?.addEventListener("submit", async event => {
        event.preventDefault();
        hideMessage(passwordMessage);

        const currentPassword = byId("currentPassword").value;
        const newPassword = byId("newPassword").value;
        const confirmPassword = byId("confirmPassword").value;

        if (newPassword.length < 8) {
            showMessage(
                passwordMessage,
                "Your new password must contain at least 8 characters."
            );
            return;
        }

        if (newPassword !== confirmPassword) {
            showMessage(
                passwordMessage,
                "Your new passwords do not match."
            );
            return;
        }

        if (currentPassword === newPassword) {
            showMessage(
                passwordMessage,
                "Your new password must be different from your current password."
            );
            return;
        }

        setButtonLoading(
            passwordButton,
            true,
            "Updating...",
            "Update password"
        );

        try {
            const { error: verifyError } = await supabase.auth.signInWithPassword({
                email: currentUser.email,
                password: currentPassword
            });

            if (verifyError) {
                throw new Error("Your current password is incorrect.");
            }

            const { error: updateError } = await supabase.auth.updateUser({
                password: newPassword
            });

            if (updateError) throw updateError;

            passwordForm.reset();

            document.querySelectorAll(".settings-password-toggle").forEach(toggle => {
                toggle.textContent = "Show";
            });

            showMessage(
                passwordMessage,
                "Your password has been updated successfully.",
                "success"
            );

        } catch (error) {
            console.error("Password update failed:", error);

            showMessage(
                passwordMessage,
                error.message || "We couldn't update your password. Please try again."
            );

        } finally {
            setButtonLoading(
                passwordButton,
                false,
                "Updating...",
                "Update password"
            );
        }
    });

    // Keep the loader cleared when the page is restored from browser cache.
    window.addEventListener("pageshow", () => {
        window.huePageReady?.();
    });
});