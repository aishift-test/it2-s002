/* ============================================================
   Breakthrough Author Live — page behaviour
   ============================================================ */

/* ------------------------------------------------------------
   1. WHERE THE "JOIN THE CHALLENGE" BUTTONS GO
   Put your payment / checkout link between the quotes below.
   Example:  var CHECKOUT_URL = "https://buy.stripe.com/xxxx";
   While it is empty, the buttons scroll to the price section.
   ------------------------------------------------------------ */
var CHECKOUT_URL = "";

document.addEventListener("DOMContentLoaded", function () {

  /* ---------- mobile menu ---------- */
  var toggle = document.getElementById("menuToggle");
  var nav = document.getElementById("mainNav");

  function closeMenu() {
    nav.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Open menu");
  }

  function openMenu() {
    nav.classList.add("is-open");
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "Close menu");
  }

  toggle.addEventListener("click", function () {
    if (nav.classList.contains("is-open")) { closeMenu(); } else { openMenu(); }
  });

  nav.querySelectorAll("a").forEach(function (link) {
    link.addEventListener("click", closeMenu);
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { closeMenu(); }
  });

  document.addEventListener("click", function (e) {
    if (!nav.classList.contains("is-open")) { return; }
    if (nav.contains(e.target) || toggle.contains(e.target)) { return; }
    closeMenu();
  });

  window.addEventListener("resize", function () {
    if (window.innerWidth >= 700) { closeMenu(); }
  });

  /* ---------- header shadow while scrolling ---------- */
  var header = document.getElementById("siteHeader");
  function onScroll() {
    if (window.scrollY > 8) { header.classList.add("is-stuck"); }
    else { header.classList.remove("is-stuck"); }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- every "Join the Challenge" button ---------- */
  var priceSection = document.getElementById("price");
  var offerCard = document.getElementById("offerCard");

  document.querySelectorAll(".cta").forEach(function (button) {
    button.addEventListener("click", function () {
      if (CHECKOUT_URL) {
        window.location.href = CHECKOUT_URL;
        return;
      }
      closeMenu();

      var alreadyThere = Math.abs(priceSection.getBoundingClientRect().top) < 120;
      if (!alreadyThere) {
        priceSection.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      if (offerCard) {
        offerCard.classList.remove("is-pulsing");
        void offerCard.offsetWidth;          /* restart the animation */
        offerCard.classList.add("is-pulsing");
        window.setTimeout(function () {
          offerCard.classList.remove("is-pulsing");
        }, 1800);
      }
    });
  });

  /* ---------- FAQ accordion ---------- */
  document.querySelectorAll(".faq-item").forEach(function (item) {
    var question = item.querySelector(".faq-q");
    question.addEventListener("click", function () {
      var isOpen = item.classList.toggle("is-open");
      question.setAttribute("aria-expanded", isOpen ? "true" : "false");
    });
  });

  /* ---------- hero video ---------- */
  var box = document.getElementById("videoBox");
  var poster = document.getElementById("videoPoster");
  var video = document.getElementById("trainingVideo");
  var note = document.getElementById("videoNote");

  function videoFailed() {
    box.classList.add("is-error");
    box.classList.remove("is-playing");
    note.hidden = false;
  }

  poster.addEventListener("click", function () {
    box.classList.add("is-playing");
    var playing = video.play();
    if (playing && typeof playing.catch === "function") {
      playing.catch(videoFailed);
    }
  });

  video.addEventListener("error", videoFailed);
  var source = video.querySelector("source");
  if (source) { source.addEventListener("error", videoFailed); }

  /* ---------- smooth scrolling for the header links ---------- */
  document.querySelectorAll('a[href^="#"]').forEach(function (link) {
    link.addEventListener("click", function (e) {
      var target = document.querySelector(link.getAttribute("href"));
      if (!target) { return; }
      e.preventDefault();
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

});
