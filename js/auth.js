
document.addEventListener("DOMContentLoaded", () => {
  const supabaseClient = window.supabaseClient;

  if (!supabaseClient) {
    console.error("Supabase client was not found. Check js/supabase.js.");
    window.huePageReady?.();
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

  // PASSWORD RULES
  function checkPasswordRules(password) {
    return {
      length: password.length >= 8,
      uppercase: /[A-Z]/.test(password),
      special: /[^A-Za-z0-9]/.test(password)
    };
  }

  function isPasswordValid(password) {
    const rules = checkPasswordRules(password);

    return rules.length && rules.uppercase && rules.special;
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
        console.error("Google authentication failed:", error);
        alert(error.message || "Google authentication could not be started.");
        googleButton.disabled = false;
      }
    });
  }

  // CUSTOMER SIGNUP
  if (signupForm) {
    const fullNameInput = document.getElementById("fullName");
    const emailInput = document.getElementById("signupEmail");
    const passwordInput = document.getElementById("signupPassword");
    const confirmPasswordInput = document.getElementById("confirmPassword");
    const termsInput = document.getElementById("termsAgreement");

    const message = document.getElementById("signupMessage");
    const submitButton = document.getElementById("signupSubmit");

    const strength = document.getElementById("signupPasswordStrength");
    const strengthText = document.getElementById("signupPasswordStrengthText");

    const ruleLength = document.getElementById("signupRuleLength");
    const ruleUppercase = document.getElementById("signupRuleUppercase");
    const ruleSpecial = document.getElementById("signupRuleSpecial");

    const matchTrack = document.getElementById("signupPasswordMatchTrack");
    const matchText = document.getElementById("signupPasswordMatchText");

    const strengthFeedback = strength?.closest(".password-feedback");
    const matchFeedback = matchTrack?.closest(".password-match-feedback");

    function updateSignupPasswordFeedback() {
      if (!passwordInput || !confirmPasswordInput) return;

      const password = passwordInput.value;
      const confirmation = confirmPasswordInput.value;

      // Show password rules only after typing begins.
      if (strengthFeedback) {
        strengthFeedback.classList.toggle("is-visible", password.length > 0);
      }

      if (strength) {
        const rules = checkPasswordRules(password);
        const passed = Object.values(rules).filter(Boolean).length;

        strength.dataset.strength = String(passed);

        if (strengthText) {
          strengthText.textContent =
            passed === 0 ? "Password strength: Not started" :
            passed === 1 ? "Password strength: Weak" :
            passed === 2 ? "Password strength: Almost there" :
            "Password strength: Strong";
        }

        ruleLength?.classList.toggle("is-met", rules.length);
        ruleUppercase?.classList.toggle("is-met", rules.uppercase);
        ruleSpecial?.classList.toggle("is-met", rules.special);
      }

      // Show confirmation feedback only after confirmation typing begins.
      if (matchFeedback) {
        matchFeedback.classList.toggle(
          "is-visible",
          confirmation.length > 0
        );
      }

      if (matchTrack && matchText) {
        if (!confirmation) {
          matchTrack.dataset.match = "empty";
          matchText.textContent = "Re-enter your password to confirm.";
        } else if (password === confirmation) {
          matchTrack.dataset.match = "yes";
          matchText.textContent = "Passwords match.";
        } else {
          matchTrack.dataset.match = "no";
          matchText.textContent = "Passwords do not match yet.";
        }
      }
    }

    passwordInput?.addEventListener("input", updateSignupPasswordFeedback);
    confirmPasswordInput?.addEventListener("input", updateSignupPasswordFeedback);

    signupForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const fullName = fullNameInput?.value.trim() || "";
      const email = emailInput?.value.trim() || "";
      const password = passwordInput?.value || "";
      const confirmPassword = confirmPasswordInput?.value || "";
      const termsAccepted = termsInput?.checked || false;

      if (message) {
        message.className = "auth-message";
        message.textContent = "";
      }

      if (!fullName || !email || !password || !confirmPassword) {
        showMessage(message, "Please complete all the required fields.");
        return;
      }

      if (!isPasswordValid(password)) {
        showMessage(
          message,
          "Your password must contain at least 8 characters, one uppercase letter and one special character."
        );
        return;
      }

      if (password !== confirmPassword) {
        showMessage(message, "Your passwords do not match.");
        confirmPasswordInput?.focus();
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
          updateSignupPasswordFeedback();
        }
      } catch (error) {
        console.error("Signup failed:", error);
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

      const email = document.getElementById("loginEmail")?.value.trim() || "";
      const password = document.getElementById("loginPassword")?.value || "";

      const message = document.getElementById("loginMessage");
      const submitButton = document.getElementById("loginSubmit");

      if (message) {
        message.className = "auth-message";
        message.textContent = "";
      }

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
        console.error("Login failed:", error);
        showMessage(
          message,
          error.message || "Login failed. Check your details and try again."
        );
      } finally {
        setLoading(submitButton, false, "Log In");
      }
    });
  }

  // Tell the page loader that this page is ready.
  window.huePageReady?.();
});
