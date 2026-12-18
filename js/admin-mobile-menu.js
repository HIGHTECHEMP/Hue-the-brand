
document.addEventListener("DOMContentLoaded", () => {
  const menuButton = document.getElementById("mobileMenuToggle");
  const sidebar = document.getElementById("adminSidebar");
  const backdrop = document.getElementById("sidebarBackdrop");

  if (!menuButton || !sidebar || !backdrop) {
    return;
  }

  function openSidebar() {
    sidebar.classList.add("is-open");
    backdrop.classList.add("is-visible");
    document.body.classList.add("sidebar-open");

    menuButton.setAttribute("aria-expanded", "true");
    menuButton.setAttribute("aria-label", "Close navigation");
  }

  function closeSidebar() {
    sidebar.classList.remove("is-open");
    backdrop.classList.remove("is-visible");
    document.body.classList.remove("sidebar-open");

    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Open navigation");
  }

  function toggleSidebar() {
    if (sidebar.classList.contains("is-open")) {
      closeSidebar();
    } else {
      openSidebar();
    }
  }

  menuButton.addEventListener("click", toggleSidebar);

  backdrop.addEventListener("click", closeSidebar);

  // Close the sidebar after selecting a navigation item.
  sidebar.querySelectorAll(".nav-link").forEach((link) => {
    link.addEventListener("click", closeSidebar);
  });

  // Close the sidebar when Escape is pressed.
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeSidebar();
    }
  });

  // Close the mobile sidebar when returning to desktop width.
  window.addEventListener("resize", () => {
    if (window.innerWidth > 750) {
      closeSidebar();
    }
  });
});
