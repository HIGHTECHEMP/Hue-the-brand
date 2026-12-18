/* =========================================
   HUE THE BRAND
   ADMIN CUSTOM SELECT COMPONENT

   Keeps original select elements intact.
   Existing JavaScript continues to use:
   select.value
   select.selectedIndex
   select.addEventListener("change", ...)
========================================= */

(function () {
  "use strict";

  function createCustomSelect(select) {
    if (
      !select ||
      select.tagName !== "SELECT" ||
      select.dataset.hueCustomSelect === "true"
    ) {
      return;
    }

    select.dataset.hueCustomSelect = "true";
    select.classList.add("hue-admin-select-native");

    const custom = document.createElement("div");
    custom.className = "hue-admin-custom-select";

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "hue-admin-select-trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");

    const label = document.createElement("span");
    label.className = "hue-admin-select-value";

    const arrow = document.createElement("span");
    arrow.className = "hue-admin-select-chevron";
    arrow.setAttribute("aria-hidden", "true");

    trigger.append(label, arrow);

    const menu = document.createElement("div");
    menu.className = "hue-admin-select-menu";
    menu.setAttribute("role", "listbox");

    const optionButtons = [];

    function getSelectedOption() {
      return select.options[select.selectedIndex] || null;
    }

    function sync() {
      const selected = getSelectedOption();

      label.textContent = selected
        ? selected.textContent.trim()
        : "Select an option";

      optionButtons.forEach((button, index) => {
        const option = select.options[index];
        const isSelected = index === select.selectedIndex;

        button.setAttribute("aria-selected", String(isSelected));
        button.disabled = !option || option.disabled;
        button.tabIndex = isSelected ? 0 : -1;
      });
    }

    function close(returnFocus = false) {
      custom.classList.remove("is-open");
      trigger.setAttribute("aria-expanded", "false");

      if (returnFocus) {
        trigger.focus();
      }
    }

    function open() {
      sync();

      custom.classList.add("is-open");
      trigger.setAttribute("aria-expanded", "true");

      const selectedIndex = Math.max(select.selectedIndex, 0);
      const selectedButton = optionButtons[selectedIndex];

      if (selectedButton && !selectedButton.disabled) {
        selectedButton.focus();
      } else {
        const firstAvailable = optionButtons.find(
          (button) => !button.disabled
        );

        firstAvailable?.focus();
      }
    }

    function rebuildOptions() {
      menu.replaceChildren();
      optionButtons.length = 0;

      Array.from(select.options).forEach((option, index) => {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "hue-admin-select-option";
        button.textContent = option.textContent.trim();
        button.setAttribute("role", "option");
        button.setAttribute("aria-selected", "false");
        button.disabled = option.disabled;
        button.tabIndex = -1;

        button.addEventListener("click", () => {
          if (option.disabled) return;

          select.selectedIndex = index;

          // Trigger the original select's existing listeners.
          select.dispatchEvent(
            new Event("change", { bubbles: true })
          );

          sync();
          close(true);
        });

        button.addEventListener("keydown", (event) => {
          const availableButtons = optionButtons.filter(
            (item) => !item.disabled
          );

          const currentIndex = availableButtons.indexOf(button);

          if (event.key === "ArrowDown") {
            event.preventDefault();

            availableButtons[
              (currentIndex + 1) % availableButtons.length
            ]?.focus();
          }

          if (event.key === "ArrowUp") {
            event.preventDefault();

            availableButtons[
              (currentIndex - 1 + availableButtons.length) %
                availableButtons.length
            ]?.focus();
          }

          if (event.key === "Home") {
            event.preventDefault();
            availableButtons[0]?.focus();
          }

          if (event.key === "End") {
            event.preventDefault();
            availableButtons[availableButtons.length - 1]?.focus();
          }

          if (event.key === "Escape") {
            event.preventDefault();
            close(true);
          }

          if (event.key === "Tab") {
            close();
          }
        });

        optionButtons.push(button);
        menu.appendChild(button);
      });

      sync();
    }

    trigger.addEventListener("click", () => {
      if (custom.classList.contains("is-open")) {
        close();
      } else {
        open();
      }
    });

    trigger.addEventListener("keydown", (event) => {
      if (
        event.key === "ArrowDown" ||
        event.key === "Enter" ||
        event.key === " "
      ) {
        event.preventDefault();
        open();
      }
    });

    select.addEventListener("change", sync);

    // Watch for delivery methods being added or removed.
    const optionsObserver = new MutationObserver(() => {
      rebuildOptions();
    });

    optionsObserver.observe(select, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled", "label", "value"]
    });

    custom.append(trigger, menu);
    select.insertAdjacentElement("afterend", custom);

    // Close when the user clicks outside this dropdown.
    document.addEventListener("click", (event) => {
      if (!custom.contains(event.target)) {
        close();
      }
    });

    // Keep the visible label correct after form resets.
    const form = select.closest("form");

    if (form) {
      form.addEventListener("reset", () => {
        requestAnimationFrame(sync);
      });
    }

    rebuildOptions();
  }

  function initialiseAdminSelects(root = document) {
    root.querySelectorAll("select").forEach(createCustomSelect);
  }

  // Initialise existing dropdowns.
  initialiseAdminSelects();

  // Also support selects added later by other scripts.
  const pageObserver = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (node.nodeType !== Node.ELEMENT_NODE) return;

        if (node.matches?.("select")) {
          createCustomSelect(node);
        }

        initialiseAdminSelects(node);
      });
    });
  });

  pageObserver.observe(document.body, {
    childList: true,
    subtree: true
  });
})();