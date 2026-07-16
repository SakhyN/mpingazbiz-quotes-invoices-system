document.addEventListener("app-ready", () => {
  protectPage();

  const tableBody = document.getElementById("invoiceTableBody");
  const searchInput = document.getElementById("searchInvoices");
  const printBtn = document.getElementById("printInvoiceListBtn");

  // Helper: format currency (ZAR)
  function formatCurrency(amount) {
    return new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR' }).format(amount);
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

  function renderInvoiceList(filterText = "") {
    const data = getData();
    let invoices = data.invoices || [];

    // Apply search filter
    if (filterText) {
      const lower = filterText.toLowerCase();
      invoices = invoices.filter(inv =>
        inv.invoiceNo?.toLowerCase().includes(lower) ||
        inv.quoteNo?.toLowerCase().includes(lower) ||
        inv.customerName?.toLowerCase().includes(lower)
      );
    }

    tableBody.innerHTML = "";
    if (invoices.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align:center; padding:30px;">
            <div style="color:#6b7280;">
              <p style="font-weight:600;">No invoices found</p>
              <small>Convert approved quotes into invoices</small>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    invoices.slice().reverse().forEach(inv => {
      const statusClass =
        inv.status === "Paid" ? "approved" :
        inv.status === "Pending Payment" ? "pending" : "declined";

      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${escapeHtml(inv.invoiceNo)}</td>
        <td>${escapeHtml(inv.quoteNo || "-")}</td>
        <td>${escapeHtml(inv.customerName)}</td>
        <td>${inv.date || ""}</td>
        <td>${formatCurrency(inv.total || 0)}</td>
        <td><span class="status ${statusClass}">${escapeHtml(inv.status)}</span></td>
        <td>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button class="btn btn-primary" data-action="view" data-id="${inv.id}">View</button>
            <button class="btn btn-secondary" data-action="email" data-id="${inv.id}">📧 Email</button>
            <button class="btn btn-success" data-action="paid" data-id="${inv.id}" ${inv.status === "Paid" ? "disabled" : ""}>Mark Paid</button>
            <button class="btn btn-danger" data-action="delete" data-id="${inv.id}">Delete</button>
          </div>
        </td>
      `;
      tableBody.appendChild(row);
    });
  }

  // Email invoice (opens mailto with invoice details)
  function emailInvoice(invoiceId) {
    const data = getData();
    const invoice = (data.invoices || []).find(inv => inv.id === invoiceId);
    if (!invoice) return;

    // Try to get customer email from customers list
    const customer = (data.customers || []).find(c => c.name === invoice.customerName);
    const email = customer?.email || "";
    if (!email) {
      alert("No email address found for this customer. Please add email in Customers page.");
      return;
    }

    const subject = `Invoice ${invoice.invoiceNo} from ${bizName()}`;
    const itemsText = (invoice.items || []).map(item =>
      `${item.name} - Qty: ${item.qty} @ ${formatCurrency(item.price)} = ${formatCurrency(item.total)}`
    ).join("\n");
    const body = `Dear ${invoice.customerName},\n\nPlease find your invoice below:\n\n${itemsText}\n\nSubtotal: ${formatCurrency(invoice.subtotal || 0)}\nVAT: ${formatCurrency(invoice.vatAmount || 0)}\nDiscount: ${formatCurrency(invoice.discountAmount || 0)}\nTotal Due: ${formatCurrency(invoice.total || 0)}\n\nThank you for your business.`;
    window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  function markPaid(invoiceId) {
    const data = getData();
    const invoice = (data.invoices || []).find(inv => inv.id === invoiceId);
    if (!invoice || invoice.status === "Paid") return;
    data.invoices = data.invoices.map(inv =>
      inv.id === invoiceId ? { ...inv, status: "Paid" } : inv
    );
    saveData(data);
    renderInvoiceList(searchInput?.value || "");
  }

  function deleteInvoice(invoiceId) {
    if (!confirm("Delete this invoice permanently?")) return;
    const data = getData();
    data.invoices = (data.invoices || []).filter(inv => inv.id !== invoiceId);
    saveData(data);
    renderInvoiceList(searchInput?.value || "");
  }

  // Print current filtered invoice list
  function printInvoiceList() {
    const data = getData();
    let invoices = data.invoices || [];
    const filterText = searchInput?.value || "";
    if (filterText) {
      const lower = filterText.toLowerCase();
      invoices = invoices.filter(inv =>
        inv.invoiceNo?.toLowerCase().includes(lower) ||
        inv.quoteNo?.toLowerCase().includes(lower) ||
        inv.customerName?.toLowerCase().includes(lower)
      );
    }
    const rows = invoices.map(inv => `
      <tr>
        <td>${escapeHtml(inv.invoiceNo)}</td>
        <td>${escapeHtml(inv.quoteNo || "-")}</td>
        <td>${escapeHtml(inv.customerName)}</td>
        <td>${inv.date || ""}</td>
        <td>${formatCurrency(inv.total || 0)}</td>
        <td>${escapeHtml(inv.status)}</td>
      </tr>
    `).join("");
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html>
      <head><title>Invoice List</title>
      <style>
        body { font-family: Arial, sans-serif; margin: 2cm; }
        h1 { color: #2c3e50; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background: #f2f2f2; }
      </style>
      </head>
      <body>
        <h1>Invoice List</h1>
        <p>Generated: ${new Date().toLocaleString()}</p>
        <table>
          <thead><tr><th>Invoice No</th><th>Quote No</th><th>Customer</th><th>Date</th><th>Total</th><th>Status</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="6">No invoices</td></tr>'}</tbody>
        </table>
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  }

  // Event listeners
  tableBody.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;
    if (action === "view") {
      window.location.href = `invoice-view.html?id=${id}`;
    } else if (action === "email") {
      emailInvoice(id);
    } else if (action === "paid") {
      markPaid(id);
    } else if (action === "delete") {
      deleteInvoice(id);
    }
  });

  if (searchInput) {
    searchInput.addEventListener("input", (e) => renderInvoiceList(e.target.value));
  }
  if (printBtn) {
    printBtn.addEventListener("click", printInvoiceList);
  }

  renderInvoiceList();
});
