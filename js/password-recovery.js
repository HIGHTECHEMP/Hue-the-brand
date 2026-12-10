document.addEventListener("DOMContentLoaded", () => {
    const supabase = window.supabaseClient;

    const forgotForm = document.getElementById("forgotPasswordForm");
    const resetForm = document.getElementById("resetPasswordForm");

    const year = document.getElementById("recoveryYear");
    if (year) year.textContent = new Date().getFullYear();

    function showMessage(element, message, type = "error") {
        if (!element) return;

        element.textContent = message;
        element.className = `recovery-message ${type}`;
        element.hidden = false;
    }

    function setButtonLoading(button, loading, loadingText, normalText) {
        if (!button) return;

        button.disabled = loading;
        const text = button.querySelector(".button-text");

        if (text) {
            text.textContent = loading ? loadingText : normalText;
        }
    }

    // Password visibility controls
    document.querySelectorAll(".recovery-toggle").forEach((toggle) => {
        toggle.addEventListener("click", () => {
            const input = document.getElementById(toggle.dataset.target);
            if (!input) return;

            const shouldShow = input.type === "password";
            input.type = shouldShow ? "text" : "password";
            toggle.textContent = shouldShow ? "Hide" : "Show";
            toggle.setAttribute(
                "aria-label",
                shouldShow ? "Hide password" : "Show password"
            );
        });
    });

    // FORGOT PASSWORD
    if (forgotForm) {
        const emailInput = document.getElementById("recoveryEmail");
        const message = document.getElementById("recoveryMessage");
        const button = document.getElementById("recoveryButton");

        forgotForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            if (!supabase) {
                showMessage(message, "The recovery service is unavailable. Please try again later.");
                return;
            }

            const email = emailInput.value.trim();

            if (!email) {
                showMessage(message, "Please enter your email address.");
                return;
            }

            setButtonLoading(button, true, "Sending...", "Send reset link");
            message.hidden = true;

            try {
                const redirectTo = `${window.location.origin}/reset-password.html`;

                const { error } = await supabase.auth.resetPasswordForEmail(email, {
                    redirectTo
                });

                if (error) throw error;

                showMessage(
                    message,
                    "If an account exists for that email, a password reset link will be sent. Please check your inbox and spam folder.",
                    "success"
                );

                forgotForm.reset();
            } catch (error) {
                console.error("Password recovery request failed:", error);
                showMessage(
                    message,
                    error.message || "We couldn't send the reset link. Please try again."
                );
            } finally {
                setButtonLoading(button, false, "Sending...", "Send reset link");
            }
        });
    }

    // RESET PASSWORD
    if (resetForm) {
        const newPassword = document.getElementById("newPassword");
        const confirmPassword = document.getElementById("confirmNewPassword");
        const message = document.getElementById("resetMessage");
        const button = document.getElementById("resetButton");

        let recoverySessionReady = false;
        let recoveryEventReceived = false;

        function enableResetForm() {
            recoverySessionReady = true;
            button.disabled = false;
            message.hidden = true;
        }

        function disableResetForm(messageText) {
            recoverySessionReady = false;
            button.disabled = true;

            if (messageText) {
                showMessage(message, messageText);
            }
        }

        if (!supabase) {
            disableResetForm("The password recovery service is unavailable. Please try again later.");
        } else {
            // Subscribe before checking the current session to avoid missing
            // the PASSWORD_RECOVERY event during page initialization.
            supabase.auth.onAuthStateChange((event, session) => {
                if (event === "PASSWORD_RECOVERY" && session) {
                    recoveryEventReceived = true;
                    enableResetForm();
                }
            });

            (async () => {
                try {
                    const { data, error } = await supabase.auth.getSession();

                    if (error) throw error;

                    if (data.session || recoveryEventReceived) {
                        enableResetForm();
                    } else {
                        disableResetForm(
                            "This reset link is invalid or has expired. Please request a new password reset link."
                        );
                    }
                } catch (error) {
                    console.error("Unable to verify recovery session:", error);
                    disableResetForm(
                        "We couldn't verify this reset link. Please request a new one."
                    );
                }
            })();
        }

        resetForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            if (!recoverySessionReady) {
                showMessage(
                    message,
                    "Your reset link is not valid or has expired. Please request a new one."
                );
                return;
            }

            const password = newPassword.value;
            const confirmation = confirmPassword.value;

            if (password.length < 8) {
                showMessage(message, "Your password must contain at least 8 characters.");
                return;
            }

            if (password !== confirmation) {
                showMessage(message, "The passwords do not match.");
                confirmPassword.focus();
                return;
            }

            setButtonLoading(button, true, "Updating...", "Update password");
            message.hidden = true;

            try {
                const { error } = await supabase.auth.updateUser({
                    password
                });

                if (error) throw error;

                showMessage(
                    message,
                    "Your password has been updated successfully. Redirecting you to sign in...",
                    "success"
                );

                recoverySessionReady = false;
                newPassword.value = "";
                confirmPassword.value = "";

                window.huePageLoader?.show();

                await supabase.auth.signOut();

                setTimeout(() => {
                    window.location.href = "login.html?password=updated";
                }, 1200);
            } catch (error) {
                console.error("Password update failed:", error);
                showMessage(
                    message,
                    error.message || "We couldn't update your password. Please try again."
                );
                setButtonLoading(button, false, "Updating...", "Update password");
            }
        });
    }

    
    window.huePageReady?.();
});