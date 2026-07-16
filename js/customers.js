document.addEventListener("app-ready", () => {
  protectPage();

  const addBtn = document.getElementById("addCustomerBtn");
  const saveBtn = document.getElementById("saveCustomerBtn");
  const cancelBtn = document.getElementById("cancelCustomerBtn");
  const printBtn = document.getElementById("printCustomersBtn");
  const formSection = document.getElementById("customerFormSection");
  const searchInput = document.getElementById("searchCustomer");
  const tableBody = document.getElementById("customerTableBody");
  const formTitle = document.getElementById("formTitle");

  const nameInput = document.getElementById("customerName");
  const phoneInput = document.getElementById("customerPhone");
  const emailInput = document.getElementById("customerEmail");
  const typeSelect = document.getElementById("customerType");

  const totalCustomers = document.getElementById("totalCustomers");
  const businessCustomers = document.getElementById("businessCustomers");
  const personalCustomers = document.getElementById("personalCustomers");

  let editingId = null;

  // Helper: escape HTML
  function escapeHtml(str) {
    if (!str) return "";
    return str.replace(/[&<>]/g, function(m) {
      if (m === '&') return '&amp;';
      if (m === '<') return '&lt;';
      if (m === '>') return '&gt;';
      return m;
    });
  }

  // Helper: format clickable phone & email
  function formatPhoneLink(phone) {
    if (!phone) return "-";
    const clean = phone.replace(/\s/g, '');
    return `<a href="tel:${escapeHtml(clean)}">${escapeHtml(phone)}</a>`;
  }

  function formatEmailLink(email) {
    if (!email) return "-";
    return `<a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>`;
  }

  function resetForm() {
    nameInput.value = "";
    phoneInput.value = "";
    emailInput.value = "";
    typeSelect.value = "Business";
    editingId = null;
    if (formTitle) formTitle.textContent = "Add Customer";
  }

  function showForm() {
    formSection.style.display = "block";
  }

  function hideForm() {
    formSection.style.display = "none";
    resetForm();
  }

  function updateCounts() {
    const data = getData();
    const customers = data.customers || [];
    totalCustomers.textContent = customers.length;
    businessCustomers.textContent = customers.filter(c => c.type === "Business").length;
    personalCustomers.textContent = customers.filter(c => c.type === "Personal").length;
  }

  function renderCustomers(filter = "") {
    const data = getData();
    let customers = data.customers || [];

    if (filter) {
      const q = filter.toLowerCase();
      customers = customers.filter(c =>
        c.name.toLowerCase().includes(q) ||
        (c.phone && c.phone.toLowerCase().includes(q)) ||
        (c.email && c.email.toLowerCase().includes(q)) ||
        (c.type && c.type.toLowerCase().includes(q))
      );
    }

    tableBody.innerHTML = "";

    if (customers.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align:center; color:#6b7280;">No customers found.</td>
        </tr>
      `;
      updateCounts();
      return;
    }

    customers.forEach(customer => {
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${escapeHtml(customer.name)}</td>
        <td>${formatPhoneLink(customer.phone)}</td>
        <td>${formatEmailLink(customer.email)}</td>
        <td>${escapeHtml(customer.type)}</td>
        <td>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button class="btn btn-primary" data-action="edit" data-id="${customer.id}">Edit</button>
            <button class="btn btn-danger" data-action="delete" data-id="${customer.id}">Delete</button>
          </div>
        </td>
      `;
      tableBody.appendChild(row);
    });

    updateCounts();
  }

  function saveCustomer() {
    const name = nameInput.value.trim();
    const phone = phoneInput.value.trim();
    const email = emailInput.value.trim();
    const type = typeSelect.value;

    if (!name) {
      alert("Customer name is required.");
      return;
    }
    if (email && !/^\S+@\S+\.\S+$/.test(email)) {
      alert("Please enter a valid email address (or leave blank).");
      return;
    }

    const data = getData();
    data.customers = data.customers || [];

    if (editingId) {
      data.customers = data.customers.map(c =>
        c.id === editingId
          ? { ...c, name, phone, email, type, updatedAt: new Date().toISOString() }
          : c
      );
    } else {
      data.customers.push({
        id: Date.now().toString(),
        name,
        phone,
        email,
        type,
        createdAt: new Date().toISOString()
      });
    }

    saveData(data);
    hideForm();
    renderCustomers(searchInput?.value || "");
  }

  function editCustomer(id) {
    const data = getData();
    const customer = data.customers.find(c => c.id === id);
    if (!customer) return;

    editingId = id;
    nameInput.value = customer.name;
    phoneInput.value = customer.phone || "";
    emailInput.value = customer.email || "";
    typeSelect.value = customer.type || "Business";
    if (formTitle) formTitle.textContent = "Edit Customer";
    showForm();
  }

  function deleteCustomer(id) {
    if (!confirm("Delete this customer? Quotes and invoices will keep the name (history preserved).")) return;
    const data = getData();
    data.customers = data.customers.filter(c => c.id !== id);
    saveData(data);
    renderCustomers(searchInput?.value || "");
  }

  function printCustomerList() {
    const data = getData();
    let customers = data.customers || [];
    const filter = searchInput?.value || "";
    if (filter) {
      const q = filter.toLowerCase();
      customers = customers.filter(c =>
        c.name.toLowerCase().includes(q) ||
        (c.phone && c.phone.toLowerCase().includes(q)) ||
        (c.email && c.email.toLowerCase().includes(q)) ||
        (c.type && c.type.toLowerCase().includes(q))
      );
    }
    const rows = customers.map(c => `
      <tr>
        <td>${escapeHtml(c.name)}</td>
        <td>${escapeHtml(c.phone || "-")}</td>
        <td>${escapeHtml(c.email || "-")}</td>
        <td>${escapeHtml(c.type)}</td>
      </table>
    `).join("");
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html>
      <head><title>Customer List</title>
      <style>
        body { font-family: Arial, sans-serif; margin: 2cm; }
        h1 { color: #2c3e50; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background: #f2f2f2; }
      </style>
      </head>
      <body>
        <h1>Customer List</h1>
        <p>Generated: ${new Date().toLocaleString()}</p>
        <table>
          <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Type</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="4">No customers found.</td></tr>'}</tbody>
        </table>
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  }

  // Event listeners
  addBtn?.addEventListener("click", () => {
    resetForm();
    showForm();
  });
  saveBtn?.addEventListener("click", saveCustomer);
  cancelBtn?.addEventListener("click", hideForm);
  searchInput?.addEventListener("input", (e) => renderCustomers(e.target.value));
  printBtn?.addEventListener("click", printCustomerList);

  tableBody?.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;
    if (action === "edit") editCustomer(id);
    if (action === "delete") deleteCustomer(id);
  });

  renderCustomers();
});
