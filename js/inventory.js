document.addEventListener("app-ready", () => {
  protectPage();

  const showFormBtn = document.getElementById("showInventoryFormBtn");
  const formSection = document.getElementById("inventoryFormSection");
  const saveBtn = document.getElementById("saveInventoryBtn");
  const cancelBtn = document.getElementById("cancelInventoryBtn");
  const printBtn = document.getElementById("printInventoryBtn");

  const nameInput = document.getElementById("inventoryName");
  const categoryInput = document.getElementById("inventoryCategory");
  const priceInput = document.getElementById("inventoryPrice");
  const stockInput = document.getElementById("inventoryStock");

  const searchInput = document.getElementById("searchInventory");
  const categoryFilter = document.getElementById("filterInventoryCategory");
  const tableBody = document.getElementById("inventoryTableBody");

  const totalItemsEl = document.getElementById("totalInventoryItems");
  const availableItemsEl = document.getElementById("availableInventoryItems");
  const lowStockItemsEl = document.getElementById("lowStockInventoryItems");
  const outOfStockItemsEl = document.getElementById("outOfStockInventoryItems");

  let editingId = null;

  // Helper: format currency (ZAR)
  function formatCurrency(amount) {
    return new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR' }).format(amount || 0);
  }

  function escapeHtml(str) {
    if (!str) return "";
    return str.replace(/[&<>]/g, function(m) {
      if (m === '&') return '&amp;';
      if (m === '<') return '&lt;';
      if (m === '>') return '&gt;';
      return m;
    });
  }

  function showForm() {
    formSection.style.display = "block";
  }

  function hideForm() {
    formSection.style.display = "none";
    resetForm();
  }

  function resetForm() {
    nameInput.value = "";
    categoryInput.value = "";
    priceInput.value = "";
    stockInput.value = "";
    editingId = null;
  }

  function getStatus(stock) {
    const qty = Number(stock);
    if (qty <= 0) return { label: "Out of Stock", className: "declined" };
    if (qty <= 5) return { label: "Low Stock", className: "pending" };
    return { label: "Available", className: "approved" };
  }

  function updateCounts() {
    const data = getData();
    const items = data.inventory || [];
    totalItemsEl.textContent = items.length;
    availableItemsEl.textContent = items.filter(i => Number(i.stock) > 5).length;
    lowStockItemsEl.textContent = items.filter(i => Number(i.stock) > 0 && Number(i.stock) <= 5).length;
    outOfStockItemsEl.textContent = items.filter(i => Number(i.stock) <= 0).length;
  }

  function renderInventory() {
    const data = getData();
    let items = data.inventory || [];

    const searchTerm = (searchInput.value || "").toLowerCase();
    const selectedCategory = categoryFilter.value;

    if (searchTerm) {
      items = items.filter(item =>
        item.name.toLowerCase().includes(searchTerm) ||
        (item.category && item.category.toLowerCase().includes(searchTerm))
      );
    }

    if (selectedCategory && selectedCategory !== "All") {
      items = items.filter(item => item.category === selectedCategory);
    }

    tableBody.innerHTML = "";

    if (items.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align:center; color:#6b7280;">No inventory items found.</td>
        </tr>
      `;
      updateCounts();
      return;
    }

    items.forEach(item => {
      const status = getStatus(item.stock);
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${escapeHtml(item.name)}</td>
        <td>${escapeHtml(item.category || "-")}</td>
        <td>${formatCurrency(item.price)}</td>
        <td>${item.stock}</td>
        <td><span class="status ${status.className}">${status.label}</span></td>
        <td>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button class="btn btn-primary" data-action="edit" data-id="${item.id}">Edit</button>
            <button class="btn btn-danger" data-action="delete" data-id="${item.id}">Delete</button>
          </div>
        </td>
      `;
      tableBody.appendChild(row);
    });

    updateCounts();
  }

  function saveInventoryItem() {
    const name = nameInput.value.trim();
    const category = categoryInput.value;
    const price = Number(priceInput.value);
    const stock = Number(stockInput.value);

    if (!name || !category || !priceInput.value || !stockInput.value) {
      alert("Please complete all inventory fields.");
      return;
    }
    if (price <= 0 || stock < 0) {
      alert("Price must be positive and stock cannot be negative.");
      return;
    }

    const data = getData();
    data.inventory = data.inventory || [];

    if (editingId) {
      data.inventory = data.inventory.map(item =>
        item.id === editingId
          ? { ...item, name, category, price, stock, updatedAt: new Date().toISOString() }
          : item
      );
    } else {
      data.inventory.push({
        id: Date.now().toString(),
        name,
        category,
        price,
        stock,
        createdAt: new Date().toISOString()
      });
    }

    saveData(data);
    hideForm();
    renderInventory();
  }

  function editInventoryItem(id) {
    const data = getData();
    const item = data.inventory.find(i => i.id === id);
    if (!item) return;

    editingId = id;
    nameInput.value = item.name;
    categoryInput.value = item.category;
    priceInput.value = item.price;
    stockInput.value = item.stock;
    showForm();
  }

  function deleteInventoryItem(id) {
    if (!confirm("Delete this inventory item permanently?")) return;
    const data = getData();
    data.inventory = data.inventory.filter(item => item.id !== id);
    saveData(data);
    renderInventory();
  }

  function printInventoryList() {
    const data = getData();
    let items = data.inventory || [];
    const searchTerm = (searchInput.value || "").toLowerCase();
    const selectedCategory = categoryFilter.value;
    let filtered = [...items];
    if (searchTerm) {
      filtered = filtered.filter(item =>
        item.name.toLowerCase().includes(searchTerm) ||
        (item.category && item.category.toLowerCase().includes(searchTerm))
      );
    }
    if (selectedCategory && selectedCategory !== "All") {
      filtered = filtered.filter(item => item.category === selectedCategory);
    }
    const rows = filtered.map(item => `
      <tr>
        <td>${escapeHtml(item.name)}</td>
        <td>${escapeHtml(item.category || "-")}</td>
        <td>${formatCurrency(item.price)}</td>
        <td>${item.stock}</td>
        <td>${getStatus(item.stock).label}</td>
      </tr>
    `).join("");
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html>
      <head><title>Inventory List</title>
      <style>
        body { font-family: Arial, sans-serif; margin: 2cm; }
        h1 { color: #2c3e50; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background: #f2f2f2; }
        .status { display: inline-block; padding: 4px 8px; border-radius: 12px; font-size: 12px; }
        .approved { background: #d1fae5; color: #065f46; }
        .pending { background: #fed7aa; color: #92400e; }
        .declined { background: #fee2e2; color: #991b1b; }
      </style>
      </head>
      <body>
        <h1>Inventory List</h1>
        <p>Generated: ${new Date().toLocaleString()}</p>
        <table>
          <thead><tr><th>Item Name</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="5">No items found</td></tr>'}</tbody>
        </table>
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  }

  // Event listeners
  showFormBtn?.addEventListener("click", showForm);
  saveBtn?.addEventListener("click", saveInventoryItem);
  cancelBtn?.addEventListener("click", hideForm);
  searchInput?.addEventListener("input", renderInventory);
  categoryFilter?.addEventListener("change", renderInventory);
  printBtn?.addEventListener("click", printInventoryList);

  tableBody?.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;
    if (action === "edit") editInventoryItem(id);
    if (action === "delete") deleteInventoryItem(id);
  });

  renderInventory();
});
