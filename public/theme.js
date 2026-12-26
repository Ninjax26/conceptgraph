// Apply the stored or system theme before first paint to avoid a flash.
(function () {
  try {
    var stored = localStorage.getItem("conceptgraph-theme");
    var dark = stored ? stored === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.classList.toggle("dark", dark);
  } catch (error) { /* storage unavailable: keep light */ }
})();
