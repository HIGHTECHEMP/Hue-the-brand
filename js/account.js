
document.addEventListener("DOMContentLoaded", async () => {
  const supabaseClient = window.supabaseClient;

  if (!supabaseClient) {
    console.error("Supabase client not found.");
    return;
  }

  const logoutButton = document.getElementById("logoutButton");
  const sidebarLogout = document.getElementById("sidebarLogout");
  const profileForm = document.getElementById("profileForm");

  const profileName = document.getElementById("profileName");
  const profileEmail = document.getElementById("profileEmail");
  const profileMessage = document.getElementById("profileMessage");
  const saveButton = document.getElementById("saveProfileButton");

  function showProfileMessage(message, type) {
    profileMessage.textContent = message;
    profileMessage.className = `profile-message ${type}`;
  }

  function getCustomerName(user) {
    return (
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      user.email?.split("@")[0] ||
      "Customer"
    );
  }

  function updateCustomerDisplay(name, email) {
    const firstName = name.trim().split(/\s+/)[0] || "there";
    const initial = name.trim().charAt(0).toUpperCase() || "U";

    document.getElementById("welcomeText").textContent =
      `Welcome back, ${firstName}.`;

    document.getElementById("customerFirstName").textContent = firstName;
    document.getElementById("sidebarName").textContent = name;
    document.getElementById("sidebarEmail").textContent = email;

    document.getElementById("accountAvatar").textContent = initial;
    document.getElementById("sidebarAvatar").textContent = initial;

    profileName.value = name;
    profileEmail.value = email;
  }

  // CHECK CUSTOMER SESSION
  const { data: sessionData, error: sessionError } =
    await supabaseClient.auth.getSession();

  if (sessionError || !sessionData.session) {
    window.location.replace("login.html");
    return;
  }

  let currentUser = sessionData.session.user;

  updateCustomerDisplay(getCustomerName(currentUser), currentUser.email || "");

  // REFRESH DISPLAY WHEN AUTH USER CHANGES
  supabaseClient.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT" || !session) {
      window.location.replace("login.html");
    }
  });

  // UPDATE PROFILE NAME
  profileForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const newName = profileName.value.trim();

    if (newName.length < 2) {
      showProfileMessage("Please enter a valid full name.", "error");
      return;
    }

    saveButton.disabled = true;
    saveButton.textContent = "SAVING...";

    try {
      const { data, error } = await supabaseClient.auth.updateUser({
        data: {
          ...currentUser.user_metadata,
          full_name: newName
        }
      });

      if (error) throw error;

      currentUser = data.user;

      updateCustomerDisplay(newName, currentUser.email || "");
      showProfileMessage("Your profile has been updated successfully.", "success");
    } catch (error) {
      showProfileMessage(error.message || "Unable to update your profile.", "error");
    } finally {
      saveButton.disabled = false;
      saveButton.textContent = "Save Changes";
    }
  });

  // LOGOUT
  async function logoutCustomer(button) {
    if (button) {
      button.disabled = true;
      button.textContent = "Logging out...";
    }

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
      alert("Unable to log out. Please try again.");
      if (button) {
        button.disabled = false;
        button.textContent = "Log out";
      }
      return;
    }

    window.location.replace("login.html");
  }

  logoutButton.addEventListener("click", () => logoutCustomer(logoutButton));
  sidebarLogout.addEventListener("click", () => logoutCustomer(sidebarLogout));

  document.getElementById("currentYear").textContent =
    new Date().getFullYear();
});
