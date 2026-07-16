/* AlakheBiz — Business Settings */

document.addEventListener("app-ready", () => {
  const fields = {
    businessName: document.getElementById("setBizName"),
    ownerName: document.getElementById("setOwnerName"),
    email: document.getElementById("setEmail"),
    phone: document.getElementById("setPhone"),
    address: document.getElementById("setAddress"),
    vatNumber: document.getElementById("setVatNumber"),
    vatPercent: document.getElementById("setVatPercent"),
    invoiceNote: document.getElementById("setInvoiceNote"),
    bankName: document.getElementById("setBankName"),
    bankAccount: document.getElementById("setBankAccount"),
    bankBranch: document.getElementById("setBankBranch")
  };

  const logoFile = document.getElementById("setLogoFile");
  const logoPreviewWrap = document.getElementById("logoPreviewWrap");
  const logoPreview = document.getElementById("logoPreview");
  const removeLogoBtn = document.getElementById("removeLogoBtn");
  const saveBtn = document.getElementById("saveSettingsBtn");

  let logoData = "";

  function loadForm() {
    const s = getSettings();
    Object.keys(fields).forEach(key => {
      fields[key].value = s[key] != null ? s[key] : "";
    });
    logoData = s.logoData || "";
    renderLogo();

    document.getElementById("planLabel").textContent = s.plan || "Trial";
    const trialLabel = document.getElementById("trialLabel");
    if (s.plan === "Trial" && s.trialEndsAt) {
      const daysLeft = Math.max(0, Math.ceil((new Date(s.trialEndsAt) - new Date()) / 86400000));
      trialLabel.textContent = daysLeft > 0
        ? `Your free trial ends in ${daysLeft} day${daysLeft === 1 ? "" : "s"}.`
        : "Your free trial has ended — please contact us to keep using AlakheBiz.";
    } else {
      trialLabel.textContent = "";
    }
  }

  function renderLogo() {
    if (logoData) {
      logoPreview.src = logoData;
      logoPreviewWrap.style.display = "block";
    } else {
      logoPreviewWrap.style.display = "none";
    }
  }

  // Resize logo to max 300px height and store as base64 (keeps Firestore doc small)
  logoFile.addEventListener("change", () => {
    const file = logoFile.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const maxH = 150;
        const scale = Math.min(1, maxH / img.height);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        logoData = canvas.toDataURL("image/png");
        renderLogo();
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });

  removeLogoBtn.addEventListener("click", () => {
    logoData = "";
    logoFile.value = "";
    renderLogo();
  });

  saveBtn.addEventListener("click", () => {
    const updated = {};
    Object.keys(fields).forEach(key => (updated[key] = fields[key].value.trim()));
    updated.vatPercent = parseFloat(updated.vatPercent) || 0;
    updated.logoData = logoData;

    if (!updated.businessName) {
      alert("Please enter your business name — it appears on all quotes and invoices.");
      fields.businessName.focus();
      return;
    }

    saveSettings(updated);
    saveBtn.textContent = "✅ Saved!";
    setTimeout(() => (saveBtn.textContent = "💾 Save Settings"), 1800);
  });

  loadForm();
});
