document.addEventListener("app-ready", () => {
  protectPage();

  // DOM elements
  const customerSelect = document.getElementById("quoteCustomer");
  const quoteDateInput = document.getElementById("quoteDate");
  const eventDateInput = document.getElementById("eventDate");
  const statusSelect = document.getElementById("quoteStatus");
  const itemNameSelect = document.getElementById("itemName");
  const itemPriceInput = document.getElementById("itemPrice");
  const itemQtyInput = document.getElementById("itemQty");
  const addItemBtn = document.getElementById("addItemBtn");
  const itemsBody = document.getElementById("quoteItemsBody");
  const subtotalInput = document.getElementById("subtotal");
  const vatPercentInput = document.getElementById("vatPercent");
  const discountPercentInput = document.getElementById("discountPercent");
  const grandTotalInput = document.getElementById("grandTotal");
  const saveQuoteBtn = document.getElementById("saveQuoteBtn");
  const printQuoteBtn = document.getElementById("printQuoteBtn");
  const emailQuoteBtn = document.getElementById("emailQuoteBtn");
  const searchQuotesInput = document.getElementById("searchQuotes");

  let quoteItems = [];
  let editingQuoteId = null;

  // Helper: format currency (ZAR)
  function formatCurrency(amount) {
    return new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR' }).format(amount);
  }

  function getToday() {
    return new Date().toISOString().split("T")[0];
  }

  // Better quote number generation (timestamp based)
  function generateQuoteNo() {
    return `Q-${Date.now().toString().slice(-8)}`;
  }

  function generateInvoiceNo() {
    return `INV-${Date.now().toString().slice(-8)}`;
  }

  function loadCustomers() {
    const data = getData();
    const customers = data.customers || [];
    customerSelect.innerHTML = '<option value="">Select Customer</option>';
    customers.forEach(customer => {
      const option = document.createElement("option");
      option.value = customer.id; // store ID, not name
      option.textContent = customer.name;
      option.dataset.email = customer.email || "";
      option.dataset.phone = customer.phone || "";
      customerSelect.appendChild(option);
    });
    // If editing, restore selected customer later
  }

  function loadInventoryItems() {
    const data = getData();
    const inventory = data.inventory || [];
    itemNameSelect.innerHTML = '<option value="">Select Item</option>';
    const itemsToShow = inventory.length ? inventory : [
      { name: "Chair", price: 50 },
      { name: "Table", price: 250 },
      { name: "Tent", price: 2500 }
    ];
    itemsToShow.forEach(item => {
      const option = document.createElement("option");
      option.value = item.name;
      option.dataset.price = item.price;
      option.textContent = item.name;
      itemNameSelect.appendChild(option);
    });
  }

  function renderItems() {
    itemsBody.innerHTML = "";
    if (quoteItems.length === 0) {
      itemsBody.innerHTML = `<tr><td colspan="5" style="text-align:center;">No items added yet.</td></tr>`;
      calculateTotals();
      return;
    }
    quoteItems.forEach(item => {
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${escapeHtml(item.name)}</td>
        <td>${formatCurrency(item.price)}</td>
        <td>${item.qty}</td>
        <td>${formatCurrency(item.total)}</td>
        <td><button class="btn btn-danger" data-id="${item.id}">Remove</button></td>
      `;
      itemsBody.appendChild(row);
    });
    calculateTotals();
  }

  function calculateTotals() {
    const subtotal = quoteItems.reduce((sum, item) => sum + item.total, 0);
    let vatPercent = Number(vatPercentInput.value) || 0;
    let discountPercent = Number(discountPercentInput.value) || 0;
    if (vatPercent < 0) vatPercent = 0;
    if (discountPercent < 0) discountPercent = 0;
    const vatAmount = subtotal * (vatPercent / 100);
    const discountAmount = subtotal * (discountPercent / 100);
    const grandTotal = subtotal + vatAmount - discountAmount;

    subtotalInput.value = formatCurrency(subtotal);
    grandTotalInput.value = formatCurrency(grandTotal);

    return { subtotal, vatPercent, discountPercent, vatAmount, discountAmount, grandTotal };
  }

  function addItem() {
    const name = itemNameSelect.value;
    let price = Number(itemPriceInput.value);
    const qty = Number(itemQtyInput.value);
    if (!name) { alert("Select an item."); return; }
    if (isNaN(price) || price <= 0) { alert("Valid price required."); return; }
    if (isNaN(qty) || qty <= 0) { alert("Valid quantity required."); return; }
    quoteItems.push({
      id: Date.now().toString(),
      name,
      price,
      qty,
      total: price * qty
    });
    itemNameSelect.value = "";
    itemPriceInput.value = "";
    itemQtyInput.value = 1;
    renderItems();
  }

  function removeItem(id) {
    quoteItems = quoteItems.filter(item => item.id !== id);
    renderItems();
  }

  function saveQuote() {
    const customerId = customerSelect.value;
    const customerName = customerSelect.options[customerSelect.selectedIndex]?.text || "";
    const quoteDate = quoteDateInput.value;
    const eventDate = eventDateInput.value;
    const status = statusSelect.value;

    if (!customerId) { alert("Select a customer."); return; }
    if (!quoteDate) { alert("Select quote date."); return; }
    if (quoteItems.length === 0) { alert("Add at least one item."); return; }

    const totals = calculateTotals();
    const data = getData();
    const customerRecord = (data.customers || []).find(c => c.id === customerId);

    const savedQuote = {
      id: editingQuoteId || Date.now().toString(),
      quoteNo: editingQuoteId ? (data.quotes.find(q => q.id === editingQuoteId)?.quoteNo || generateQuoteNo()) : generateQuoteNo(),
      customerId,
      customerName,
      customerEmail: customerRecord?.email || "",
      customerPhone: customerRecord?.phone || "",
      quoteDate,
      eventDate,
      status,
      items: quoteItems,
      subtotal: totals.subtotal,
      vatPercent: totals.vatPercent,
      discountPercent: totals.discountPercent,
      vatAmount: totals.vatAmount,
      discountAmount: totals.discountAmount,
      grandTotal: totals.grandTotal,
      createdAt: new Date().toISOString()
    };

    if (editingQuoteId) {
      data.quotes = data.quotes.map(q => q.id === editingQuoteId ? savedQuote : q);
      editingQuoteId = null;
    } else {
      data.quotes.push(savedQuote);
    }
    saveData(data);

    if (status === "Approved") {
      createInvoiceFromQuote(savedQuote);
    }

    // Reset form
    customerSelect.value = "";
    quoteDateInput.value = getToday();
    eventDateInput.value = "";
    statusSelect.value = "Pending";
    vatPercentInput.value = getSettings().vatPercent ?? 15;
    discountPercentInput.value = 0;
    quoteItems = [];
    renderItems();
    renderSavedQuotes();
    alert(editingQuoteId ? "Quote updated!" : "Quote saved!");
  }

  function createInvoiceFromQuote(quote) {
    const data = getData();
    data.invoices = data.invoices || [];
    if (data.invoices.some(inv => inv.quoteId === quote.id)) return;
    data.invoices.push({
      id: Date.now().toString(),
      quoteId: quote.id,
      invoiceNo: generateInvoiceNo(),
      quoteNo: quote.quoteNo,
      customerName: quote.customerName,
      customerEmail: quote.customerEmail,
      customerPhone: quote.customerPhone,
      date: getToday(),
      eventDate: quote.eventDate,
      items: quote.items,
      subtotal: quote.subtotal,
      vatPercent: quote.vatPercent,
      discountPercent: quote.discountPercent,
      vatAmount: quote.vatAmount,
      discountAmount: quote.discountAmount,
      total: quote.grandTotal,
      status: "Pending Payment",
      createdAt: new Date().toISOString()
    });
    saveData(data);
  }

  function renderSavedQuotes(filterText = "") {
    const tbody = document.getElementById("savedQuotesBody");
    if (!tbody) return;
    const data = getData();
    let quotes = data.quotes || [];
    if (filterText) {
      const lower = filterText.toLowerCase();
      quotes = quotes.filter(q => q.quoteNo?.toLowerCase().includes(lower) || q.customerName?.toLowerCase().includes(lower));
    }
    tbody.innerHTML = "";
    if (quotes.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6">No quotes found.</td></tr>`;
      return;
    }
    quotes.slice().reverse().forEach(quote => {
      const statusClass = quote.status === "Approved" ? "approved" : quote.status === "Declined" ? "declined" : "pending";
      const approveDisabled = quote.status === "Approved" ? "disabled" : "";
      const row = tbody.insertRow();
      row.innerHTML = `
        <td>${escapeHtml(quote.quoteNo)}</td>
        <td>${escapeHtml(quote.customerName)}</td>
        <td>${quote.quoteDate || ""}</td>
        <td>${formatCurrency(quote.grandTotal)}</td>
        <td><span class="status ${statusClass}">${quote.status}</span></td>
        <td>
          <div style="display:flex; gap:8px;">
            <button class="btn btn-primary" data-action="edit" data-id="${quote.id}">Edit</button>
            <button class="btn btn-success" data-action="approve" data-id="${quote.id}" ${approveDisabled}>Approve</button>
            <button class="btn btn-primary" data-action="convert" data-id="${quote.id}">Convert</button>
            <button class="btn btn-danger" data-action="delete" data-id="${quote.id}">Delete</button>
          </div>
        </td>
      `;
    });
  }

  function editSavedQuote(id) {
    const data = getData();
    const quote = data.quotes.find(q => q.id === id);
    if (!quote) return;
    // Restore form
    customerSelect.value = quote.customerId || "";
    quoteDateInput.value = quote.quoteDate;
    eventDateInput.value = quote.eventDate || "";
    statusSelect.value = quote.status;
    vatPercentInput.value = quote.vatPercent;
    discountPercentInput.value = quote.discountPercent;
    quoteItems = quote.items.map(item => ({ ...item, id: item.id || Date.now() }));
    renderItems();
    editingQuoteId = id;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function approveSavedQuote(id) {
    const data = getData();
    const quote = data.quotes.find(q => q.id === id);
    if (!quote || quote.status === "Approved") return;
    quote.status = "Approved";
    saveData(data);
    createInvoiceFromQuote(quote);
    renderSavedQuotes();
    alert("Quote approved and invoice created.");
  }

  function convertSavedQuoteToInvoice(id) {
    const data = getData();
    const quote = data.quotes.find(q => q.id === id);
    if (!quote) return;
    if (quote.status !== "Approved") {
      quote.status = "Approved";
      saveData(data);
    }
    createInvoiceFromQuote(quote);
    renderSavedQuotes();
    alert("Converted to invoice.");
  }

  function deleteSavedQuote(id) {
    if (!confirm("Delete this quote?")) return;
    const data = getData();
    data.quotes = data.quotes.filter(q => q.id !== id);
    saveData(data);
    renderSavedQuotes();
  }

  // Print quote (current unsaved or saved? we'll print current form)
  function printCurrentQuote() {
    const customerName = customerSelect.options[customerSelect.selectedIndex]?.text || "Not selected";
    const quoteDate = quoteDateInput.value || getToday();
    const eventDate = eventDateInput.value || "Not set";
    const itemsHtml = quoteItems.map(item => `
      <tr>
        <td>${escapeHtml(item.name)}</td>
        <td>${formatCurrency(item.price)}</td>
        <td>${item.qty}</td>
        <td>${formatCurrency(item.total)}</td>
      </tr>
    `).join("");
    const totals = calculateTotals();
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html>
      <head><title>Quote Preview</title>
      <style>
        body { font-family: Arial, sans-serif; margin: 2cm; }
        h1 { color: #2c3e50; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background: #f2f2f2; }
        .totals { margin-top: 20px; text-align: right; }
      </style>
      </head>
      <body>
        <h1>${escapeHtml(bizName())}</h1>
        <h2>Quotation</h2>
        <p><strong>Customer:</strong> ${escapeHtml(customerName)}</p>
        <p><strong>Quote Date:</strong> ${quoteDate}</p>
        <p><strong>Event Date:</strong> ${eventDate}</p>
        <table>
          <thead><tr><th>Item</th><th>Price</th><th>Qty</th><th>Total</th></tr></thead>
          <tbody>${itemsHtml || '<tr><td colspan="4">No items</td></tr>'}</tbody>
        </table>
        <div class="totals">
          <p>Subtotal: ${formatCurrency(totals.subtotal)}</p>
          <p>VAT (${totals.vatPercent}%): ${formatCurrency(totals.vatAmount)}</p>
          <p>Discount (${totals.discountPercent}%): -${formatCurrency(totals.discountAmount)}</p>
          <h3>Grand Total: ${formatCurrency(totals.grandTotal)}</h3>
        </div>
        <p><em>Generated by ${escapeHtml(bizName())} — powered by AlakheBiz</em></p>
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  }

  function emailQuote() {
    const customerName = customerSelect.options[customerSelect.selectedIndex]?.text || "";
    const email = customerSelect.options[customerSelect.selectedIndex]?.dataset.email || "";
    if (!email) {
      alert("No email address for this customer. Please add email in Customers page.");
      return;
    }
    const totals = calculateTotals();
    const subject = `Quote from ${bizName()}`;
    const body = `Dear ${customerName},\n\nPlease find your quote details below:\n\n`;
    const itemsText = quoteItems.map(i => `${i.name} - Qty: ${i.qty} @ ${formatCurrency(i.price)} = ${formatCurrency(i.total)}`).join("\n");
    const fullBody = `${body}${itemsText}\n\nSubtotal: ${formatCurrency(totals.subtotal)}\nVAT: ${formatCurrency(totals.vatAmount)}\nDiscount: ${formatCurrency(totals.discountAmount)}\nGrand Total: ${formatCurrency(totals.grandTotal)}\n\nThank you.`;
    window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(fullBody)}`;
  }

  // Event listeners
  itemNameSelect.addEventListener("change", () => {
    const selected = itemNameSelect.options[itemNameSelect.selectedIndex];
    itemPriceInput.value = selected.dataset.price || "";
  });
  addItemBtn.addEventListener("click", addItem);
  itemsBody.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (btn && btn.classList.contains("btn-danger")) removeItem(btn.dataset.id);
  });
  const savedContainer = document.getElementById("savedQuotesBody");
  savedContainer?.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;
    if (action === "edit") editSavedQuote(id);
    if (action === "approve") approveSavedQuote(id);
    if (action === "convert") convertSavedQuoteToInvoice(id);
    if (action === "delete") deleteSavedQuote(id);
  });
  vatPercentInput.addEventListener("input", calculateTotals);
  discountPercentInput.addEventListener("input", calculateTotals);
  saveQuoteBtn.addEventListener("click", saveQuote);
  if (printQuoteBtn) printQuoteBtn.addEventListener("click", printCurrentQuote);
  if (emailQuoteBtn) emailQuoteBtn.addEventListener("click", emailQuote);
  if (searchQuotesInput) {
    searchQuotesInput.addEventListener("input", (e) => renderSavedQuotes(e.target.value));
  }
  quoteDateInput.value = getToday();
  vatPercentInput.value = getSettings().vatPercent ?? 15;
  loadCustomers();
  loadInventoryItems();
  renderItems();
  renderSavedQuotes();
});

// Helper to escape HTML
function escapeHtml(str) {
  if (!str) return "";
  return str.replace(/[&<>]/g, function(m) {
    if (m === '&') return '&amp;';
    if (m === '<') return '&lt;';
    if (m === '>') return '&gt;';
    return m;
  });
}
