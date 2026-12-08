
document.addEventListener("DOMContentLoaded", async () => {
  const supabaseClient = window.supabaseClient;

  if (!supabaseClient) {
    console.error("Supabase client not found.");
    return;
  }

  function showMessage(element, message, type) {
    element.textContent = message;
    element.className = `recovery-message ${type}`;
  }

  // SHOW / HIDE PASSWORD
  document.querySelectorAll(".recovery-toggle").forEach((button) => {
    button.addEventListener("click", () => {
      const input = document.getElementById(button.dataset.target);
      if (!input) return;

      const showing = input.type === "text";
      input.type = showing ? "password" : "text";
      button.textContent = showing ? "Show" : "Hide";
      button.setAttribute(
        "aria-label",
        showing ? "Show password" : "Hide password"
      );
    });
  });

  // REQUEST PASSWORD RESET EMAIL
  const forgotForm = document.getElementById("forgotPasswordForm");

  if (forgotForm) {
    forgotForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const email = document.getElementById("recoveryEmail").value.trim();
      const message = document.getElementById("recoveryMessage");
      const button = document.getElementById("recoveryButton");

      message.className = "recovery-message";
      button.disabled = true;
      button.textContent = "SENDING...";

      try {
        const { error } = await supabaseClient.auth.resetPasswordForEmail(
          email,
          {
            redirectTo: `${window.location.origin}/reset-password.html`
          }
        );

        if (error) throw error;

        showMessage(
          message,
          "If an account exists for that email, a password reset link will be sent. Please check your inbox and spam folder.",
          "success"
        );

        forgotForm.reset();
      } catch (error) {
        showMessage(
          message,
          error.message || "We couldn't send the reset email. Please try again.",
          "error"
        );
      } finally {
        button.disabled = false;
        button.textContent = "Send Reset Link";
      }
    });
  }

  // HANDLE PASSWORD RECOVERY SESSION
  const resetForm = document.getElementById("resetPasswordForm");

  if (resetForm) {
    const message = document.getElementById("resetMessage");
    const button = document.getElementById("resetButton");

    let recoverySessionReady = false;

    const { data: sessionData } = await supabaseClient.auth.getSession();

    if (sessionData.session) {
      recoverySessionReady = true;
    }

    // Supabase emits PASSWORD_RECOVERY when a recovery link is opened.
    supabaseClient.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session) {
        recoverySessionReady = true;
        showMessage(message, "Your reset link is valid. Enter your new password below.", "success");
      }
    });

    if (!recoverySessionReady) {
      showMessage(
        message,
        "We couldn't find an active password reset session. Please request a new reset link.",
        "error"
      );
      button.disabled = true;
    }

    resetForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      if (!recoverySessionReady) {
        showMessage(message, "Please request a new password reset link before continuing.", "error");
        return;
      }

      const password = document.getElementById("newPassword").value;
      const confirmPassword = document.getElementById("confirmNewPassword").value;

      if (password.length < 8) {
        showMessage(message, "Your new password must contain at least 8 characters.", "error");
        return;
      }

      if (password !== confirmPassword) {
        showMessage(message, "The passwords do not match.", "error");
        return;
      }

      button.disabled = true;
      button.textContent = "UPDATING...";

      try {
        const { error } = await supabaseClient.auth.updateUser({
          password
        });

        if (error) throw error;

        showMessage(
          message,
          "Your password has been updated successfully. You can now log in with your new password.",
          "success"
        );

        resetForm.reset();
        recoverySessionReady = false;

        await supabaseClient.auth.signOut();

        setTimeout(() => {
          window.location.href = "login.html";
        }, 2500);
      } catch (error) {
        showMessage(
          message,
          error.message || "We couldn't update your password. Please try again.",
          "error"
        );

        button.disabled = false;
        button.textContent = "Update Password";
      }
    });
  }
});
