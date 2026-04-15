const ready = (callback) => {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", callback, { once: true });
    return;
  }

  callback();
};

ready(() => {
  const body = document.body;
  const navToggle = document.querySelector("[data-nav-toggle]");
  const navPanel = document.querySelector("[data-nav-panel]");

  if (navToggle && navPanel) {
    navToggle.addEventListener("click", () => {
      const isOpen = navPanel.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(isOpen));
      body.classList.toggle("nav-open", isOpen);
    });
  }

  document.addEventListener("pointermove", (event) => {
    const x = (event.clientX / window.innerWidth) * 100;
    const y = (event.clientY / window.innerHeight) * 100;
    body.style.setProperty("--cursor-x", `${x}%`);
    body.style.setProperty("--cursor-y", `${y}%`);
  });

  const revealTargets = document.querySelectorAll(
    ".hero, .section-block, .form-card, .auth-copy, .item-card, .side-card, .table-card"
  );

  if ("IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) {
            return;
          }

          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      {
        threshold: 0.14,
        rootMargin: "0px 0px -30px 0px",
      }
    );

    revealTargets.forEach((element) => {
      element.classList.add("reveal");
      revealObserver.observe(element);
    });
  }

  document.querySelectorAll(".stat-card strong").forEach((element) => {
    const finalValue = Number.parseInt(element.textContent.replace(/[^\d]/g, ""), 10);

    if (!Number.isFinite(finalValue)) {
      return;
    }

    const duration = 900;
    const start = performance.now();

    const tick = (timestamp) => {
      const progress = Math.min((timestamp - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      element.textContent = Math.round(finalValue * eased).toString();

      if (progress < 1) {
        window.requestAnimationFrame(tick);
      }
    };

    window.requestAnimationFrame(tick);
  });

  document.querySelectorAll(".item-card, .step-card, .stat-card").forEach((card) => {
    card.addEventListener("pointermove", (event) => {
      if (window.matchMedia("(max-width: 920px)").matches) {
        return;
      }

      const bounds = card.getBoundingClientRect();
      const rotateX = ((event.clientY - bounds.top) / bounds.height - 0.5) * -8;
      const rotateY = ((event.clientX - bounds.left) / bounds.width - 0.5) * 10;
      card.style.setProperty("--tilt-x", `${rotateX.toFixed(2)}deg`);
      card.style.setProperty("--tilt-y", `${rotateY.toFixed(2)}deg`);
    });

    card.addEventListener("pointerleave", () => {
      card.style.removeProperty("--tilt-x");
      card.style.removeProperty("--tilt-y");
    });
  });

  const fileInput = document.querySelector('input[name="itemImage"]');

  if (fileInput) {
    const preview = document.querySelector("[data-image-preview]");
    const label = document.querySelector("[data-file-name]");
    const emptyState = document.querySelector("[data-image-empty]");

    fileInput.addEventListener("change", () => {
      const [file] = fileInput.files || [];

      if (!file) {
        if (preview) {
          preview.hidden = true;
          preview.removeAttribute("src");
        }

        if (emptyState) {
          emptyState.hidden = false;
        }

        if (label) {
          label.textContent = "No file selected";
        }

        return;
      }

      if (label) {
        label.textContent = file.name;
      }

      if (preview) {
        preview.src = URL.createObjectURL(file);
        preview.hidden = false;
      }

      if (emptyState) {
        emptyState.hidden = true;
      }
    });
  }
});
