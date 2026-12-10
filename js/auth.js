
document.addEventListener("DOMContentLoaded", () => {
  const supabaseClient = window.supabaseClient;

  if (!supabaseClient) {
    console.error("Supabase client was not found. Check js/supabase.js.");
    return;
  }

  const HOME_PAGE = `${window.location.origin}/index.html`;

  const signupForm = document.getElementById("signupForm");
  const loginForm = document.getElementById("loginForm");
  const googleButton = document.getElementById("googleAuth");

  function showMessage(element, message, type = "error") {
    if (!element) return;

    element.textContent = message;
    element.className = `auth-message ${type}`;
  }

  function setLoading(button, loading, normalText) {
    if (!button) return;

    button.disabled = loading;
    button.textContent = loading ? "PLEASE WAIT..." : normalText;
  }

  // SHOW / HIDE PASSWORD
  document.querySelectorAll(".toggle-password").forEach((button) => {
    button.addEventListener("click", () => {
      const target = document.getElementById(button.dataset.target);
      if (!target) return;

      const showing = target.type === "text";
      target.type = showing ? "password" : "text";

      button.setAttribute(
        "aria-label",
        showing ? "Show password" : "Hide password"
      );
    });
  });

  // GOOGLE SIGNUP / LOGIN
  if (googleButton) {
    googleButton.addEventListener("click", async () => {
      googleButton.disabled = true;

      try {
        const { error } = await supabaseClient.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: HOME_PAGE
          }
        });

        if (error) throw error;
      } catch (error) {
        alert(error.message || "Google authentication could not be started.");
        googleButton.disabled = false;
      }
    });
  }

  // CUSTOMER SIGNUP
  if (signupForm) {
    signupForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const fullName = document.getElementById("fullName").value.trim();
      const email = document.getElementById("signupEmail").value.trim();
      const password = document.getElementById("signupPassword").value;
      const confirmPassword = document.getElementById("confirmPassword").value;
      const termsAccepted = document.getElementById("termsAgreement").checked;

      const message = document.getElementById("signupMessage");
      const submitButton = document.getElementById("signupSubmit");

      message.className = "auth-message";
      message.textContent = "";

      if (!fullName || !email || !password || !confirmPassword) {
        showMessage(message, "Please complete all the required fields.");
        return;
      }

      if (password.length < 8) {
        showMessage(message, "Your password must contain at least 8 characters.");
        return;
      }

      if (password !== confirmPassword) {
        showMessage(message, "Your passwords do not match.");
        return;
      }

      if (!termsAccepted) {
        showMessage(
          message,
          "Please agree to the Terms and Conditions and Privacy Policy."
        );
        return;
      }

      setLoading(submitButton, true, "Create Account");

      try {
        const { data, error } = await supabaseClient.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName
            },
            emailRedirectTo: HOME_PAGE
          }
        });

        if (error) throw error;

        if (data.session) {
          showMessage(
            message,
            "Your account has been created. Redirecting...",
            "success"
          );

          window.hueNavigate("index.html");
        } else {
          showMessage(
            message,
            "Your signup was received. Please check your email for the confirmation link before logging in.",
            "success"
          );

          signupForm.reset();
        }
      } catch (error) {
        showMessage(
          message,
          error.message || "We couldn't create your account."
        );
      } finally {
        setLoading(submitButton, false, "Create Account");
      }
    });
  }

  // CUSTOMER LOGIN
  if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const email = document.getElementById("loginEmail").value.trim();
      const password = document.getElementById("loginPassword").value;

      const message = document.getElementById("loginMessage");
      const submitButton = document.getElementById("loginSubmit");

      message.className = "auth-message";
      message.textContent = "";

      if (!email || !password) {
        showMessage(message, "Enter your email address and password.");
        return;
      }

      setLoading(submitButton, true, "Log In");

      try {
        const { data, error } = await supabaseClient.auth.signInWithPassword({
          email,
          password
        });

        if (error) throw error;

        if (data.user) {
          showMessage(message, "Login successful. Redirecting...", "success");

          window.hueNavigate("index.html");
        }
      } catch (error) {
        showMessage(
          message,
          error.message || "Login failed. Check your details and try again."
        );
      } finally {
        setLoading(submitButton, false, "Log In");
      }
    });
  }
});
