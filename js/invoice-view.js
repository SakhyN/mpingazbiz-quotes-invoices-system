document.addEventListener("app-ready", () => {
  protectPage();

  const params = new URLSearchParams(window.location.search);
  const invoiceId = params.get("id");
  const data = getData();
  let invoice = (data.invoices || []).find(inv => inv.id === invoiceId);
  
  if (!invoice) {
    document.getElementById("invoicePreviewCard").innerHTML = `
      <div style="text-align:center; padding:40px;">
        <h3>Invoice not found</h3>
        <p style="color:#6b7280;">The invoice does not exist or has been deleted.</p>
        <button class="btn btn-primary" onclick="window.location.href='invoices.html'">Back to Invoices</button>
      </div>
    `;
    return;
  }

  window.currentInvoice = invoice;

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

  function renderBusinessHeader() {
    const s = getSettings();
    const setText = (id, val) => { document.getElementById(id).textContent = val || ""; };

    document.getElementById("viewBizName").textContent = s.businessName || "My Business";
    setText("viewBizAddress", s.address);
    setText("viewBizPhone", s.phone ? `Phone: ${s.phone}` : "");
    setText("viewBizEmail", s.email ? `Email: ${s.email}` : "");
    setText("viewBizVatNo", s.vatNumber ? `VAT No: ${s.vatNumber}` : "");

    const logo = document.getElementById("viewBizLogo");
    if (s.logoData) {
      logo.src = s.logoData;
      logo.style.display = "block";
    }

    const hasBanking = s.bankName || s.bankAccount;
    const bankBlock = document.getElementById("viewBankingBlock");
    if (hasBanking) {
      bankBlock.style.display = "block";
      setText("viewBankName", s.bankName ? `Bank: ${s.bankName}` : "");
      setText("viewBankAccount", s.bankAccount ? `Account: ${s.bankAccount}` : "");
      setText("viewBankBranch", s.bankBranch ? `Branch Code: ${s.bankBranch}` : "");
    }

    setText("viewInvoiceNote", s.invoiceNote);
  }

  function renderInvoice() {
    if (!invoice) return;
    renderBusinessHeader();
    document.getElementById("viewInvoiceNo").textContent = invoice.invoiceNo || "-";
    document.getElementById("viewInvoiceDate").textContent = invoice.date || "-";
    document.getElementById("viewQuoteNo").textContent = invoice.quoteNo || "-";
    const statusSpan = document.getElementById("viewInvoiceStatus");
    statusSpan.textContent = invoice.status || "-";
    statusSpan.className = `status-badge ${invoice.status === "Paid" ? "approved" : "pending"}`;

    document.getElementById("viewCustomerName").innerHTML = `<strong>${escapeHtml(invoice.customerName || "-")}</strong>`;
    document.getElementById("viewCustomerEmail").textContent = invoice.customerEmail || "";
    document.getElementById("viewCustomerPhone").textContent = invoice.customerPhone || "";
    document.getElementById("viewEventDate").textContent = invoice.eventDate ? `Event Date: ${invoice.eventDate}` : "";

    document.getElementById("viewSubtotal").textContent = formatCurrency(invoice.subtotal || 0);
    document.getElementById("viewVat").textContent = formatCurrency(invoice.vatAmount || 0);
    document.getElementById("viewDiscount").textContent = formatCurrency(invoice.discountAmount || 0);
    document.getElementById("viewGrandTotal").textContent = formatCurrency(invoice.total || 0);

    const itemsBody = document.getElementById("viewInvoiceItemsBody");
    itemsBody.innerHTML = "";
    const items = invoice.items || [];
    if (items.length === 0) {
      itemsBody.innerHTML = `<tr><td colspan="4" style="text-align:center;">No items found.</td></tr>`;
      return;
    }
    items.forEach(item => {
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${escapeHtml(item.name || "-")}</td>
        <td>${formatCurrency(item.price || 0)}</td>
        <td>${item.qty || 0}</td>
        <td>${formatCurrency(item.total || 0)}</td>
      `;
      itemsBody.appendChild(row);
    });
  }

  function markAsPaid() {
    if (invoice.status === "Paid") {
      alert("Invoice is already marked as Paid.");
      return;
    }
    const data = getData();
    const updatedInvoices = (data.invoices || []).map(inv =>
      inv.id === invoice.id ? { ...inv, status: "Paid" } : inv
    );
    data.invoices = updatedInvoices;
    saveData(data);
    invoice.status = "Paid";
    renderInvoice();
    alert("Invoice marked as Paid.");
  }

  function sendWhatsApp() {
    let phone = invoice.customerPhone || "";
    let cleanPhone = phone.replace(/\D/g, "");
    if (cleanPhone.startsWith("0")) cleanPhone = "27" + cleanPhone.slice(1);
    if (!cleanPhone) {
      alert("No customer phone number. Please add phone in Customers page.");
      return;
    }
    const message = [
      `Hello ${invoice.customerName || "Customer"},`,
      ``,
      `Your invoice ${invoice.invoiceNo} is ready.`,
      `Total due: ${formatCurrency(invoice.total || 0)}`,
      `Status: ${invoice.status}`,
      ``,
      `Thank you,`,
      bizName()
    ].join("\n");
    window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`, "_blank");
  }

  function sendEmail() {
    const data = getData();
    const customer = (data.customers || []).find(c => c.name === invoice.customerName);
    const email = customer?.email || invoice.customerEmail || "";
    if (!email) {
      alert("No email address for this customer.");
      return;
    }
    const itemsHtml = (invoice.items || []).map(item => 
      `${item.name} - Qty: ${item.qty} @ ${formatCurrency(item.price)} = ${formatCurrency(item.total)}`
    ).join("\n");
    const body = `Dear ${invoice.customerName},\n\nPlease find your invoice ${invoice.invoiceNo}:\n\n${itemsHtml}\n\nSubtotal: ${formatCurrency(invoice.subtotal)}\nVAT: ${formatCurrency(invoice.vatAmount)}\nDiscount: ${formatCurrency(invoice.discountAmount)}\nTotal: ${formatCurrency(invoice.total)}\n\nStatus: ${invoice.status}\n\nThank you.`;
    window.location.href = `mailto:${email}?subject=Invoice ${invoice.invoiceNo} from ${bizName()}&body=${encodeURIComponent(body)}`;
  }

  function downloadPDF() {
    const element = document.getElementById("invoiceContent");
    const opt = {
      margin: [0.5, 0.5, 0.5, 0.5],
      filename: `Invoice_${invoice.invoiceNo}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, letterRendering: true },
      jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' }
    };
    html2pdf().set(opt).from(element).save();
  }

  function printInvoice() {
    const originalTitle = document.title;
    document.title = `Invoice ${invoice.invoiceNo}`;
    window.print();
    document.title = originalTitle;
  }

  // Event listeners
  document.getElementById("markPaidBtn")?.addEventListener("click", markAsPaid);
  document.getElementById("whatsappBtn")?.addEventListener("click", sendWhatsApp);
  document.getElementById("emailInvoiceBtn")?.addEventListener("click", sendEmail);
  document.getElementById("pdfBtn")?.addEventListener("click", downloadPDF);
  document.getElementById("printBtn")?.addEventListener("click", printInvoice);

  renderInvoice();
});
