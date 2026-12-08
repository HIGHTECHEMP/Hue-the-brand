
document.addEventListener("DOMContentLoaded", () => {
    const supabase = window.supabaseClient;

    if (!supabase) {
        console.error("Supabase client is unavailable. Check js/supabase.js.");
        return;
    }

    const accountButton = document.getElementById("accountButton");
    const accountDropdown = document.getElementById("accountDropdown");
    const customerName = document.getElementById("dropdownCustomerName");
    const customerEmail = document.getElementById("dropdownCustomerEmail");
    const logoutButton = document.getElementById("headerLogoutButton");
    const mobileAccountArea = document.getElementById("mobileAccountArea");

    function getInitials(name, email) {
        const cleanName = (name || "").trim();

        if (cleanName) {
            const parts = cleanName.split(/\s+/);

            if (parts.length >= 2) {
                return (
                    parts[0][0] +
                    parts[parts.length - 1][0]
                ).toUpperCase();
            }

            return cleanName.substring(0, 2).toUpperCase();
        }

        return (email || "U").substring(0, 2).toUpperCase();
    }

    function closeDropdown() {
        if (accountDropdown) {
            accountDropdown.hidden = true;
        }

        if (accountButton) {
            accountButton.setAttribute("aria-expanded", "false");
        }
    }

    function showGuestAccount() {
        if (accountButton) {
            accountButton.href = "login.html";
            accountButton.className = "icon-button desktop-account";
            accountButton.setAttribute("aria-label", "Login to your account");
            accountButton.setAttribute("aria-expanded", "false");

            accountButton.innerHTML = `
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="8" r="4"/>
                    <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>
                </svg>
            `;
        }

        closeDropdown();

        if (mobileAccountArea) {
            mobileAccountArea.innerHTML = `
                <div class="mobile-account-section">
                    <p class="mobile-account-label">YOUR ACCOUNT</p>
                    <a href="login.html" class="mobile-account-link">
                        <span>Login</span>
                    </a>
                    <a href="signup.html" class="mobile-account-link">
                        <span>Create Account</span>
                    </a>
                </div>

                <div class="mobile-support-section">
                    <a href="support.html" class="mobile-account-link">
                        <span class="mobile-link-icon">
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M4 13v-2a8 8 0 0 1 16 0v2"/>
                                <path d="M4 13H3a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h2v-6H4ZM20 13h1a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2v-6h1Z"/>
                                <path d="M18 19a6 6 0 0 1-6 3h-2"/>
                            </svg>
                        </span>
                        <span>Contact Support</span>
                    </a>
                </div>
            `;
        }
    }

    function showLoggedInAccount(user) {
        const name =
            user.user_metadata?.full_name ||
            user.user_metadata?.name ||
            "";

        const email = user.email || "";
        const initials = getInitials(name, email);

        if (accountButton) {
            accountButton.href = "#";
            accountButton.className = "account-avatar";
            accountButton.setAttribute("aria-label", "Open account menu");
            accountButton.setAttribute("aria-expanded", "false");
            accountButton.title = name || email;
            accountButton.textContent = initials;
        }

        if (customerName) {
            customerName.textContent = name || "My Account";
        }

        if (customerEmail) {
            customerEmail.textContent = email;
        }

        if (mobileAccountArea) {
            mobileAccountArea.innerHTML = `
                <div class="mobile-account-section">
                    <div class="mobile-account-identity">
                        <span class="account-avatar">${initials}</span>
                        <span class="mobile-account-welcome">
                            <strong>${name || "Welcome back"}</strong>
                            <small>${email}</small>
                        </span>
                    </div>

                    <a href="my-orders.html" class="mobile-account-link">
                        <span class="mobile-link-icon">
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5v-9Z" />
                  <path d="M3 7.5 12 12l9-4.5" />
                  <path d="M12 12v9" />
                  <path d="m7.5 5.25 9 4.5" />
                </svg>
                        </span>
                        <span>My Orders</span>
                    </a>

                    <a href="track-order.html" class="mobile-account-link">
                        <span class="mobile-link-icon">
                            <svg
                  xmlns="http://w3.org"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path
                    d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"
                  />
                  <path d="M15 18H9" />
                  <path
                    d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"
                  />
                  <circle cx="17" cy="18" r="2" />
                  <circle cx="7" cy="18" r="2" />
                </svg>
                        </span>
                        <span>Track Order</span>
                    </a>

                    <a href="account-settings.html" class="mobile-account-link">
                        <span class="mobile-link-icon">
                           <svg
                  xmlns="http://w3.org"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path
                    d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"
                  />
                  <circle cx="12" cy="12" r="3" />
                </svg>
                        </span>
                        <span>Account Settings</span>
                    </a>
                </div>

                <div class="mobile-support-section">
                    <a href="support.html" class="mobile-account-link">
                        <span class="mobile-link-icon">
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M4 13v-2a8 8 0 0 1 16 0v2"/>
                                <path d="M4 13H3a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h2v-6H4ZM20 13h1a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2v-6h1Z"/>
                                <path d="M18 19a6 6 0 0 1-6 3h-2"/>
                            </svg>
                        </span>
                        <span>Contact Support</span>
                    </a>

                    <button type="button" id="mobileHeaderLogout" class="mobile-account-link mobile-logout">
                        <span class="mobile-link-icon">
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M10 17l5-5-5-5M15 12H3"/>
                                <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/>
                            </svg>
                        </span>
                        <span>Logout</span>
                    </button>
                </div>
            `;

            document
                .getElementById("mobileHeaderLogout")
                ?.addEventListener("click", logoutCustomer);
        }
    }

    async function logoutCustomer() {
        if (logoutButton) {
            logoutButton.disabled = true;
            logoutButton.textContent = "Logging out...";
        }

        try {
            const { error } = await supabase.auth.signOut();

            if (error) {
                throw error;
            }

            window.location.href = "index.html";

        } catch (error) {
            console.error("Logout failed:", error);

            if (logoutButton) {
                logoutButton.disabled = false;
                logoutButton.textContent = "Logout";
            }

            alert("Unable to log out. Please try again.");
        }
    }

    accountButton?.addEventListener("click", (event) => {
        const isLoggedIn = accountButton.classList.contains("account-avatar");

        if (!isLoggedIn) {
            return;
        }

        event.preventDefault();

        const willOpen = accountDropdown.hidden;

        accountDropdown.hidden = !willOpen;
        accountButton.setAttribute(
            "aria-expanded",
            String(willOpen)
        );
    });

    document.addEventListener("click", (event) => {
        if (
            accountDropdown &&
            !event.target.closest("#accountMenuWrapper")
        ) {
            closeDropdown();
        }
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            closeDropdown();
        }
    });

    logoutButton?.addEventListener("click", logoutCustomer);

    async function initialiseHeader() {
        try {
            const { data, error } = await supabase.auth.getSession();

            if (error) {
                throw error;
            }

            if (data.session?.user) {
                showLoggedInAccount(data.session.user);
            } else {
                showGuestAccount();
            }

        } catch (error) {
            console.error("Could not check customer session:", error);
            showGuestAccount();
        }
    }

    initialiseHeader();

    supabase.auth.onAuthStateChange((event, session) => {
        if (session?.user) {
            showLoggedInAccount(session.user);
        } else {
            showGuestAccount();
        }
    });
});
