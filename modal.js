// Fullscreen image lightbox for case study galleries
document.addEventListener("DOMContentLoaded", () => {
  const modal = document.getElementById("imageModal");
  const modalImg = document.getElementById("modalImage");
  const closeModal = document.querySelector(".close-modal");
  const galleryImages = document.querySelectorAll(".gallery-image");

  if (!modal || !modalImg || galleryImages.length === 0) return;

  function openModal(src, alt) {
    modalImg.src = src;
    modalImg.alt = alt || "Visualização ampliada da tela do projeto";
    modal.classList.add("visible");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeModalFunction() {
    modal.classList.remove("visible");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  galleryImages.forEach((image) => {
    image.addEventListener("click", () => {
      openModal(image.src, image.alt);
    });
  });

  if (closeModal) {
    closeModal.addEventListener("click", closeModalFunction);
  }

  modal.addEventListener("click", (event) => {
    if (event.target === modal) {
      closeModalFunction();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && modal.classList.contains("visible")) {
      closeModalFunction();
    }
  });
});