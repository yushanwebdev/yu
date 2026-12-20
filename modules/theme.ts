const theme = document.querySelector<HTMLSelectElement>("#finish")!;
const key = "yu.finish";

function restore() {
  try {
    const saved = sessionStorage.getItem(key);
    if (saved && [...theme.options].some(option => option.value === saved)) theme.value = saved;
  } catch { /* Private storage may be disabled. */ }
  document.documentElement.dataset.theme = theme.value;
}

restore();
window.addEventListener("pageshow", restore);
theme.addEventListener("change", () => {
  document.documentElement.dataset.theme = theme.value;
  try { sessionStorage.setItem(key, theme.value); } catch { /* Still apply the theme here. */ }
});
theme.closest("label")!.hidden = false;
export {};
