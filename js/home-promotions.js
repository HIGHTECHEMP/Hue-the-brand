
(function () {
  "use strict";

  let autoplayTimer = null;

  async function loadHomepagePromotions() {
    const hero = document.querySelector(".hero");

    if (!hero || !window.supabaseClient) return;

    let section = document.getElementById("homePromotions");

    if (!section) {
      section = document.createElement("section");
      section.id = "homePromotions";
      section.className = "home-promotions section-container";

      hero.insertAdjacentElement("afterend", section);
    }

    try {
      const { data, error } = await window.supabaseClient
        .from("store_promotions")
        .select(
          "id, title, subtitle, description, button_text, button_url, sort_order, starts_at, ends_at"
        )
        .eq("placement", "homepage")
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false });

      if (error) throw error;

      section.innerHTML = "";
      section.hidden = true;

      const now = Date.now();

      const validPromotions = (data || []).filter((promotion) => {
        const starts = promotion.starts_at
          ? new Date(promotion.starts_at).getTime()
          : null;

        const ends = promotion.ends_at
          ? new Date(promotion.ends_at).getTime()
          : null;

        return (
          (!starts || starts <= now) &&
          (!ends || ends >= now)
        );
      });

      if (!validPromotions.length) {
        stopAutoplay();
        return;
      }

      const viewport = document.createElement("div");
      viewport.className = "home-promotion-viewport";

      const track = document.createElement("div");
      track.className = "home-promotion-track";

      const slides = [];

      function createSlide(promotion, index) {
        const card = document.createElement("article");

        card.className = "home-promotion-card";
        card.dataset.theme = String(index % 3);

        const decorativeShape = document.createElement("span");
        decorativeShape.className = "home-promotion-decoration";
        decorativeShape.setAttribute("aria-hidden", "true");

        const content = document.createElement("div");
        content.className = "home-promotion-content";

        const eyebrow = document.createElement("span");
        eyebrow.className = "home-promotion-eyebrow";
        eyebrow.textContent = promotion.subtitle || "THE HUE EDIT";

        content.appendChild(eyebrow);

        const title = document.createElement("h2");
        title.className = "home-promotion-title";
        title.textContent = promotion.title || "Discover HUE";

        content.appendChild(title);

        if (promotion.description) {
          const description = document.createElement("p");
          description.className = "home-promotion-description";
          description.textContent = promotion.description;

          content.appendChild(description);
        }

        const rawDestination = promotion.button_url || "shop.html";
        let destination = "shop.html";

        try {
          const parsed = new URL(
            rawDestination,
            window.location.origin
          );

          if (["http:", "https:"].includes(parsed.protocol)) {
            destination = parsed.href;
          }
        } catch {
          destination = "shop.html";
        }

        const button = document.createElement("a");
        button.className = "home-promotion-button";
        button.href = destination;
        button.textContent = promotion.button_text || "Shop now";

        content.appendChild(button);

        card.append(decorativeShape, content);

        return card;
      }

      validPromotions.forEach((promotion, index) => {
        const slide = createSlide(promotion, index);

        slides.push(slide);
        track.appendChild(slide);
      });

      viewport.appendChild(track);
      section.appendChild(viewport);

      const controls = document.createElement("div");
      controls.className = "home-promotion-controls";

      const previousButton = document.createElement("button");
      previousButton.type = "button";
      previousButton.className = "home-promotion-arrow";
      previousButton.setAttribute("aria-label", "Previous promotion");
      previousButton.innerHTML = "&#8592;";

      const dots = document.createElement("div");
      dots.className = "home-promotion-dots";

      const nextButton = document.createElement("button");
      nextButton.type = "button";
      nextButton.className = "home-promotion-arrow";
      nextButton.setAttribute("aria-label", "Next promotion");
      nextButton.innerHTML = "&#8594;";

      controls.append(previousButton, dots, nextButton);
      section.appendChild(controls);

      let currentIndex = 1;
      let slideCount = slides.length;
      let isTransitioning = false;

      function updateDots() {
        dots.innerHTML = "";

        slides.forEach((slide, index) => {
          const dot = document.createElement("button");

          dot.type = "button";
          dot.className = "home-promotion-dot";

          dot.setAttribute(
            "aria-label",
            `Go to promotion ${index + 1}`
          );

          dot.setAttribute(
            "aria-current",
            index === currentIndex - 1 ? "true" : "false"
          );

          dot.addEventListener("click", () => {
            goToSlide(index + 1);
            restartAutoplay();
          });

          dots.appendChild(dot);
        });
      }

      function setPosition(animate = true) {
        track.style.transition = animate
          ? "transform 0.75s cubic-bezier(0.22, 1, 0.36, 1)"
          : "none";

        track.style.transform =
          `translateX(-${currentIndex * 100}%)`;

        if (currentIndex >= 1 && currentIndex <= slideCount) {
          const realIndex = currentIndex - 1;

          Array.from(dots.children).forEach((dot, index) => {
            dot.setAttribute(
              "aria-current",
              index === realIndex ? "true" : "false"
            );
          });
        }
      }

      function rebuildCarousel() {
        stopAutoplay();

        track.innerHTML = "";
        slideCount = slides.length;

        if (slideCount === 0) {
          section.hidden = true;
          controls.hidden = true;
          return;
        }

        if (slideCount === 1) {
          currentIndex = 0;

          track.appendChild(slides[0]);

          controls.hidden = true;
          track.style.transition = "none";
          track.style.transform = "translateX(0)";

          return;
        }

        controls.hidden = false;

        track.appendChild(
          slides[slideCount - 1].cloneNode(true)
        );

        slides.forEach((slide) => {
          track.appendChild(slide);
        });

        track.appendChild(
          slides[0].cloneNode(true)
        );

        currentIndex = Math.min(
          Math.max(currentIndex, 1),
          slideCount
        );

        updateDots();
        setPosition(false);

        startAutoplay();
      }

      function goToSlide(index) {
        if (slideCount <= 1 || isTransitioning) return;

        currentIndex = index;
        isTransitioning = true;

        setPosition(true);
      }

      function nextSlide() {
        if (slideCount <= 1 || isTransitioning) return;

        goToSlide(currentIndex + 1);
      }

      function previousSlide() {
        if (slideCount <= 1 || isTransitioning) return;

        goToSlide(currentIndex - 1);
      }

      track.addEventListener("transitionend", (event) => {
        if (event.propertyName !== "transform") return;

        if (currentIndex === slideCount + 1) {
          currentIndex = 1;
          setPosition(false);
        }

        if (currentIndex === 0) {
          currentIndex = slideCount;
          setPosition(false);
        }

        isTransitioning = false;
        updateDots();
      });

      nextButton.addEventListener("click", () => {
        nextSlide();
        restartAutoplay();
      });

      previousButton.addEventListener("click", () => {
        previousSlide();
        restartAutoplay();
      });

      function startAutoplay() {
        stopAutoplay();

        if (slideCount <= 1) return;

        autoplayTimer = setInterval(() => {
          if (
            !document.hidden &&
            !section.matches(":hover") &&
            !section.contains(document.activeElement)
          ) {
            nextSlide();
          }
        }, 5000);
      }

      function stopAutoplay() {
        if (autoplayTimer) {
          clearInterval(autoplayTimer);
          autoplayTimer = null;
        }
      }

      function restartAutoplay() {
        startAutoplay();
      }

      section.addEventListener("mouseenter", stopAutoplay);
      section.addEventListener("mouseleave", startAutoplay);

      section.addEventListener("focusin", stopAutoplay);

      section.addEventListener("focusout", (event) => {
        if (!section.contains(event.relatedTarget)) {
          startAutoplay();
        }
      });

      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          stopAutoplay();
        } else {
          startAutoplay();
        }
      });

      // Mobile swipe support.
      let touchStartX = 0;

      viewport.addEventListener(
        "touchstart",
        (event) => {
          touchStartX = event.changedTouches[0].screenX;
        },
        { passive: true }
      );

      viewport.addEventListener(
        "touchend",
        (event) => {
          const touchEndX = event.changedTouches[0].screenX;
          const difference = touchStartX - touchEndX;

          if (Math.abs(difference) > 50) {
            if (difference > 0) {
              nextSlide();
            } else {
              previousSlide();
            }

            restartAutoplay();
          }
        },
        { passive: true }
      );

      section.hidden = false;

      rebuildCarousel();

    } catch (error) {
      console.error("Homepage promotions error:", error);
      section.hidden = true;
      stopAutoplay();
    }
  }

  function stopAutoplay() {
    if (autoplayTimer) {
      clearInterval(autoplayTimer);
      autoplayTimer = null;
    }
  }

  loadHomepagePromotions();

})();
