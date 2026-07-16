document.addEventListener("app-ready", () => {
  protectPage();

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

  function loadDashboard() {
    const data = getData();
    const customers = data.customers || [];
    const quotes = data.quotes || [];
    const invoices = data.invoices || [];

    // Total counts
    document.getElementById("dashTotalCustomers").textContent = customers.length;
    document.getElementById("dashTotalQuotes").textContent = quotes.length;
    document.getElementById("dashTotalInvoices").textContent = invoices.length;

    // Paid revenue
    const paidRevenue = invoices
      .filter(inv => inv.status === "Paid")
      .reduce((sum, inv) => sum + (inv.total || 0), 0);
    document.getElementById("dashPaidRevenue").textContent = formatCurrency(paidRevenue);

    // Quote status counts
    const pendingQuotes = quotes.filter(q => q.status === "Pending").length;
    const approvedQuotes = quotes.filter(q => q.status === "Approved").length;
    const declinedQuotes = quotes.filter(q => q.status === "Declined").length;
    document.getElementById("pendingQuotesCount").textContent = pendingQuotes;
    document.getElementById("approvedQuotesCount").textContent = approvedQuotes;
    document.getElementById("declinedQuotesCount").textContent = declinedQuotes;

    // Invoice status counts
    const pendingInvoices = invoices.filter(inv => inv.status === "Pending Payment").length;
    const paidInvoices = invoices.filter(inv => inv.status === "Paid").length;
    document.getElementById("pendingInvoicesCount").textContent = pendingInvoices;
    document.getElementById("paidInvoicesCount").textContent = paidInvoices;

    // Outstanding amount (unpaid invoices total)
    const outstanding = invoices
      .filter(inv => inv.status !== "Paid")
      .reduce((sum, inv) => sum + (inv.total || 0), 0);
    document.getElementById("outstandingAmount").textContent = formatCurrency(outstanding);

    // Recent quotes (last 5)
    const recentQuotes = [...quotes]
      .sort((a, b) => new Date(b.createdAt || b.quoteDate) - new Date(a.createdAt || a.quoteDate))
      .slice(0, 5);
    const quotesBody = document.getElementById("recentQuotesBody");
    quotesBody.innerHTML = "";
    if (recentQuotes.length === 0) {
      quotesBody.innerHTML = `<tr><td colspan="5" style="text-align:center;">No quotes yet.</td></tr>`;
    } else {
      recentQuotes.forEach(quote => {
        const statusClass = quote.status === "Approved" ? "approved" : quote.status === "Declined" ? "declined" : "pending";
        const row = `
          <tr>
            <td>${escapeHtml(quote.quoteNo)}</td>
            <td>${escapeHtml(quote.customerName)}</td>
            <td>${quote.quoteDate || "-"}</td>
            <td>${formatCurrency(quote.grandTotal)}</td>
            <td><span class="status ${statusClass}">${escapeHtml(quote.status)}</span></td>
          </tr>
        `;
        quotesBody.insertAdjacentHTML('beforeend', row);
      });
    }

    // Recent invoices (last 5)
    const recentInvoices = [...invoices]
      .sort((a, b) => new Date(b.createdAt || b.date) - new Date(a.createdAt || a.date))
      .slice(0, 5);
    const invoicesBody = document.getElementById("recentInvoicesBody");
    invoicesBody.innerHTML = "";
    if (recentInvoices.length === 0) {
      invoicesBody.innerHTML = `<tr><td colspan="5" style="text-align:center;">No invoices yet.</td></tr>`;
    } else {
      recentInvoices.forEach(inv => {
        const statusClass = inv.status === "Paid" ? "approved" : inv.status === "Pending Payment" ? "pending" : "declined";
        const row = `
          <tr>
            <td>${escapeHtml(inv.invoiceNo)}</td>
            <td>${escapeHtml(inv.customerName)}</td>
            <td>${inv.date || "-"}</td>
            <td>${formatCurrency(inv.total)}</td>
            <td><span class="status ${statusClass}">${escapeHtml(inv.status)}</span></td>
          </tr>
        `;
        invoicesBody.insertAdjacentHTML('beforeend', row);
      });
    }
  }

  loadDashboard();
});

