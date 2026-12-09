/* Shared bits for the login / sign-up / reset pages */
document.addEventListener("click", (e) => {
  const b = e.target.closest(".toggle-pw"); if (!b) return;
  const inp = b.parentElement.querySelector("input");
  inp.type = inp.type === "password" ? "text" : "password";
  b.innerHTML = `<i data-lucide="${inp.type === "password" ? "eye" : "eye-off"}"></i>`;
  KCUI.icons();
});

/** Attach a strength meter under a password input. */
window.KCPwMeter = function (input) {
  const meter = document.createElement("div");
  meter.className = "pw-meter"; meter.innerHTML = "<span></span>";
  const label = document.createElement("div"); label.className = "small muted";
  input.closest(".field").append(meter, label);
  input.addEventListener("input", () => {
    const v = input.value; let s = 0;
    if (v.length >= 8) s++; if (v.length >= 12) s++;
    if (/[A-Z]/.test(v) && /[a-z]/.test(v)) s++; if (/\d/.test(v)) s++; if (/[^A-Za-z0-9]/.test(v)) s++;
    const lvl = !v ? 0 : s <= 2 ? 1 : s <= 3 ? 2 : 3;
    const bar = meter.firstChild;
    bar.style.width = [0, 33, 66, 100][lvl] + "%";
    bar.style.background = ["", "var(--bad)", "var(--accent)", "var(--good)"][lvl];
    label.textContent = ["", t("pwWeak"), t("pwOk"), t("pwStrong")][lvl];
  });
};
