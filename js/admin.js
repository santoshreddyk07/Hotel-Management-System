/* js/admin.js - Operations Hub for Hotel Naveen */

// Global State
let orders = [];
let menuItems = [];
let activeTab = "orders";
let lastOrderCount = 0;
let inventorySearchQuery = "";

// Web Audio Context for Chimes
let audioCtx = null;

// Initialize
document.addEventListener("DOMContentLoaded", () => {
  setupLoginAndAuth();
});

// Setup staff authentication, login validations, and session routing (Pure Client Side)
function setupLoginAndAuth() {
  const loginBackdrop = document.getElementById("adminLoginBackdrop");
  const dashboardLayout = document.getElementById("adminDashboardLayout");
  const loginForm = document.getElementById("adminLoginForm");
  const errorMsg = document.getElementById("loginErrorMsg");

  // Check if session is already unlocked
  const sessionToken = sessionStorage.getItem("hotel_staff_session");
  
  if (sessionToken === "unlocked") {
    // Already authenticated: show dashboard, start sync
    loginBackdrop.style.display = "none";
    dashboardLayout.style.opacity = "1";
    dashboardLayout.style.pointerEvents = "auto";
    
    initializeDashboard();
  } else {
    // Lock dashboard, reveal login modal
    loginBackdrop.style.display = "flex";
    dashboardLayout.style.opacity = "0.1";
    dashboardLayout.style.pointerEvents = "none";
  }

  // Handle Login submission
  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const user = document.getElementById("adminUsername").value.trim();
    const pass = document.getElementById("adminPassword").value.trim();

    // Enforce credentials (admin / admin123)
    if (user === "admin" && pass === "admin123") {
      errorMsg.style.display = "none";
      sessionStorage.setItem("hotel_staff_session", "unlocked");
      
      // Animate fade out and unlock dashboard
      loginBackdrop.style.display = "none";
      dashboardLayout.style.opacity = "1";
      dashboardLayout.style.pointerEvents = "auto";

      // Unlock AudioContext and load dashboard
      unlockAudioContext();
      initializeDashboard();
    } else {
      errorMsg.style.display = "block";
    }
  });

  // Handle Logout clicks
  document.getElementById("staffLogoutBtn").addEventListener("click", () => {
    sessionStorage.removeItem("hotel_staff_session");
    window.location.reload();
  });
}

// Start operations metrics
function initializeDashboard() {
  loadOrdersAndSync();
  setupEventListeners();
  loadUpiConfig();
}

// Fetch orders, menus from LocalStorage, and redraw the active screen
function loadOrdersAndSync() {
  orders = JSON.parse(localStorage.getItem("hotel_orders") || "[]");
  menuItems = getMenu();

  // Check if new orders arrived to trigger the audio alert
  if (orders.length > lastOrderCount) {
    if (lastOrderCount > 0) { // prevent chime on first load
      playNewOrderSound();
    }
    lastOrderCount = orders.length;
  } else {
    lastOrderCount = orders.length;
  }

  updateMetrics();
  renderActiveView();
}

// Synthesize custom double chime bell for incoming orders (Web Audio API)
function playNewOrderSound() {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    
    const now = audioCtx.currentTime;
    
    // Tone 1: Sweet high chime
    const osc1 = audioCtx.createOscillator();
    const gain1 = audioCtx.createGain();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(880, now); 
    gain1.gain.setValueAtTime(0.12, now);
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
    osc1.connect(gain1);
    gain1.connect(audioCtx.destination);
    osc1.start(now);
    osc1.stop(now + 0.4);
    
    // Tone 2: Harmonious high tick with a tiny delay
    const osc2 = audioCtx.createOscillator();
    const gain2 = audioCtx.createGain();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(1046.50, now + 0.12); 
    gain2.gain.setValueAtTime(0.12, now + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
    osc2.connect(gain2);
    gain2.connect(audioCtx.destination);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.55);
  } catch (e) {
    console.warn("Autoplay / AudioContext chime blocked.", e);
  }
}

// Unlock audio context on initial interaction
function unlockAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

// Update Top Metrics statistics counters
function updateMetrics() {
  const statRevenue = document.getElementById("statRevenue");
  const statOrders = document.getElementById("statOrders");
  const statActive = document.getElementById("statActive");
  const statCompleted = document.getElementById("statCompleted");

  if (!statRevenue) return;

  const totalRev = orders.reduce((sum, o) => sum + o.totalAmount, 0);
  const totalCount = orders.length;
  
  const activeCount = orders.filter(o => o.orderStatus !== "Delivered").length;
  const completedCount = orders.filter(o => o.orderStatus === "Delivered").length;

  statRevenue.textContent = `₹${totalRev.toLocaleString('en-IN')}.00`;
  statOrders.textContent = totalCount;
  statActive.textContent = activeCount;
  statCompleted.textContent = completedCount;

  // Sidebar count badge for brand new orders
  const sidebarNewBadge = document.getElementById("sidebarNewCount");
  const newCount = orders.filter(o => o.orderStatus === "Ordered").length;
  if (sidebarNewBadge) {
    sidebarNewBadge.textContent = newCount;
    sidebarNewBadge.style.display = newCount > 0 ? "inline-flex" : "none";
  }
}

// Render selected view panel tabs
function renderActiveView() {
  document.querySelectorAll(".admin-view").forEach(v => v.classList.remove("active"));
  
  if (activeTab === "orders") {
    document.getElementById("view-orders").classList.add("active");
    renderKanbanBoard();
  } else if (activeTab === "inventory") {
    document.getElementById("view-inventory").classList.add("active");
    renderInventoryTable();
  } else if (activeTab === "analytics") {
    document.getElementById("view-analytics").classList.add("active");
    renderAnalyticsDashboard();
  }
}

// Render active orders in the Kanban Columns
function renderKanbanBoard() {
  const columns = {
    ordered: document.getElementById("cards-ordered"),
    preparing: document.getElementById("cards-preparing"),
    dispatched: document.getElementById("cards-dispatched"),
    delivered: document.getElementById("cards-delivered")
  };

  // Reset boards
  Object.keys(columns).forEach(col => {
    if (columns[col]) columns[col].innerHTML = "";
  });

  const columnCounts = { ordered: 0, preparing: 0, dispatched: 0, delivered: 0 };

  orders.forEach(order => {
    let colKey = "ordered";
    const status = order.orderStatus.toLowerCase();
    
    if (status === "ordered" || status === "payment pending") colKey = "ordered";
    else if (status === "preparing") colKey = "preparing";
    else if (status === "out for delivery" || status === "dispatched") colKey = "dispatched";
    else if (status === "delivered") colKey = "delivered";

    columnCounts[colKey]++;

    const card = document.createElement("div");
    card.className = `order-card glass ${status === 'payment pending' ? 'pending-payment-card' : ''} ${status === 'ordered' ? 'new-order-glow' : ''}`;
    
    let itemsHtml = order.items.map(i => `
      <div class="order-card-item">
        <span>${i.name} x ${i.quantity}</span>
        <span class="price-val">₹${i.price * i.quantity}</span>
      </div>
    `).join("");

    let actionBtnHtml = "";
    if (status === "payment pending") {
      actionBtnHtml = `
        <div style="display: flex; gap: 8px;">
          <button class="btn btn-approve-pay btn-card-action" onclick="approvePendingPayment('${order.id}')">
            ✅ Approve Payment
          </button>
          <button class="btn btn-reject-pay btn-card-action" onclick="rejectPendingPayment('${order.id}')">
            ❌ Decline
          </button>
        </div>
      `;
    } else if (status === "ordered") {
      actionBtnHtml = `
        <button class="btn btn-primary btn-card-action" onclick="advanceOrderStatus('${order.id}', 'Preparing')">
          Accept & Prepare 🍳
        </button>
      `;
    } else if (status === "preparing") {
      actionBtnHtml = `
        <button class="btn btn-primary btn-card-action dispatch-btn" onclick="advanceOrderStatus('${order.id}', 'Out for Delivery')">
          Dispatch Order 🛵
        </button>
      `;
    } else if (status === "out for delivery" || status === "dispatched") {
      actionBtnHtml = `
        <button class="btn btn-secondary btn-card-action deliver-btn" onclick="advanceOrderStatus('${order.id}', 'Delivered')">
          Mark Delivered 🍽️
        </button>
      `;
    } else {
      actionBtnHtml = `
        <span class="delivery-completed-badge">✓ Order Dispatched & Closed</span>
      `;
    }

    const minutesElapsed = Math.floor((new Date() - new Date(order.timestamp)) / 60000);
    const timeDisplay = minutesElapsed === 0 ? "Just now" : `${minutesElapsed}m ago`;

    // Extract UTR from paymentStatus safely
    let utrDisplay = "";
    if (status === "payment pending" && order.paymentStatus.includes("UTR: ")) {
      utrDisplay = order.paymentStatus.split("UTR: ")[1];
    }

    card.innerHTML = `
      <div class="card-top-row">
        <span class="order-id">#${order.id}</span>
        <span class="elapsed-time">${timeDisplay}</span>
      </div>
      <div class="customer-info-block">
        <h4>${order.customerName}</h4>
        <div class="cust-mobile-row">
          <span>📱 ${order.customerMobile}</span>
          <a href="tel:${order.customerMobile}" class="call-btn-link" title="Call Guest">📞 Call</a>
        </div>
        <p class="room-details">📍 Room/Address: <strong>${order.customerAddress}</strong></p>
      </div>
      
      <div class="items-summary-block">
        <h5>Ordered Items</h5>
        <div class="items-list-box">${itemsHtml}</div>
      </div>

      <div class="order-card-total-row">
        <span>Total: <strong>₹${order.totalAmount}</strong></span>
        <span class="pay-method-badge">${order.paymentMethod}</span>
      </div>

      ${status === 'payment pending' ? `
        <div class="payment-pending-banner">
          <h5>⚠️ UPI Approval Required</h5>
          UTR: <strong>${utrDisplay}</strong>
        </div>
      ` : ""}

      ${order.deliveryNotes ? `
        <div class="notes-block">
          <strong>Notes:</strong> ${order.deliveryNotes}
        </div>
      ` : ""}

      <div class="card-action-bar">
        ${actionBtnHtml}
      </div>
    `;

    if (columns[colKey]) {
      columns[colKey].appendChild(card);
    }
  });

  document.getElementById("count-ordered").textContent = columnCounts.ordered;
  document.getElementById("count-preparing").textContent = columnCounts.preparing;
  document.getElementById("count-dispatched").textContent = columnCounts.dispatched;
  document.getElementById("count-delivered").textContent = columnCounts.delivered;

  Object.keys(columns).forEach(col => {
    if (columnCounts[col] === 0 && columns[col]) {
      columns[col].innerHTML = `
        <div class="empty-column-placeholder">
          <span class="placeholder-emoji">📭</span>
          <p>No orders in this stage</p>
        </div>
      `;
    }
  });
}

// Advance Order Status inside LocalStorage
window.advanceOrderStatus = function(orderId, nextStatus) {
  unlockAudioContext();
  
  const currentOrders = JSON.parse(localStorage.getItem("hotel_orders") || "[]");
  const updatedOrders = currentOrders.map(order => {
    if (order.id === orderId) {
      return { ...order, orderStatus: nextStatus };
    }
    return order;
  });

  localStorage.setItem("hotel_orders", JSON.stringify(updatedOrders));
  
  // Dispatch a storage event to immediately notify the Customer Portal tracking tab!
  window.dispatchEvent(new Event('storage'));
  loadOrdersAndSync();
};

// Render Inventory manager stock rows
function renderInventoryTable() {
  const tbody = document.getElementById("inventoryTableBody");
  if (!tbody) return;

  tbody.innerHTML = "";

  const filteredItems = menuItems.filter(item => 
    item.name.toLowerCase().includes(inventorySearchQuery.toLowerCase()) ||
    item.category.toLowerCase().includes(inventorySearchQuery.toLowerCase())
  );

  if (filteredItems.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 24px;">No matching stock found.</td></tr>`;
    return;
  }

  filteredItems.forEach(item => {
    const tr = document.createElement("tr");
    
    const vegBadge = item.isVeg 
      ? `<span class="badge badge-veg">Veg</span>` 
      : `<span class="badge badge-nonveg">Non-Veg</span>`;

    const statusBadge = item.inStock 
      ? `<span class="stock-status-tag in-stock">● In Stock</span>`
      : `<span class="stock-status-tag out-of-stock">● Sold Out</span>`;

    tr.innerHTML = `
      <td>
        <div class="table-food-title">
          <span class="table-emoji">${getFoodEmoji(item.image)}</span>
          <strong>${item.name}</strong>
        </div>
      </td>
      <td>${item.category}</td>
      <td>₹${item.price}</td>
      <td>${item.prepTime}</td>
      <td>${vegBadge}</td>
      <td>${statusBadge}</td>
      <td>
        <label class="toggle-switch">
          <input type="checkbox" ${item.inStock ? 'checked' : ''} onchange="handleStockToggle('${item.id}', this.checked)">
          <span class="slider"></span>
        </label>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

// LocalStorage stock toggle
window.handleStockToggle = function(itemId, isChecked) {
  toggleItemStock(itemId, isChecked);
  loadOrdersAndSync();
};

// Render Sales Metrics lists and average totals
function renderAnalyticsDashboard() {
  const totalSales = orders.reduce((sum, o) => sum + o.totalAmount, 0);
  const totalOrders = orders.length;
  
  const aov = totalOrders > 0 ? (totalSales / totalOrders) : 0;
  const totalTax = orders.reduce((sum, o) => sum + o.tax, 0);
  const totalDelivery = orders.reduce((sum, o) => sum + o.deliveryFee, 0);

  document.getElementById("analyticsAOV").textContent = `₹${aov.toFixed(2)}`;
  document.getElementById("analyticsTax").textContent = `₹${totalTax.toFixed(2)}`;
  document.getElementById("analyticsDelivery").textContent = `₹${totalDelivery.toFixed(2)}`;

  const popularContainer = document.getElementById("popularItemsContainer");
  if (!popularContainer) return;

  popularContainer.innerHTML = "";

  const itemCounts = {};
  
  orders.forEach(order => {
    order.items.forEach(item => {
      if (itemCounts[item.name]) {
        itemCounts[item.name] += item.quantity;
      } else {
        itemCounts[item.name] = item.quantity;
      }
    });
  });

  const sortedItems = Object.keys(itemCounts).map(name => ({
    name: name,
    count: itemCounts[name]
  })).sort((a, b) => b.count - a.count);

  if (sortedItems.length === 0) {
    popularContainer.innerHTML = `<p style="color: var(--dark-400); text-align: center; padding: 24px;">No items ordered yet.</p>`;
    return;
  }

  const maxOrdered = Math.max(...sortedItems.map(i => i.count));

  sortedItems.slice(0, 5).forEach(item => {
    const widthPercentage = (item.count / maxOrdered) * 100;
    
    const row = document.createElement("div");
    row.className = "bestseller-item-row";
    row.innerHTML = `
      <div class="bestseller-meta">
        <span class="b-item-name">${item.name}</span>
        <span class="b-item-qty">${item.count} orders</span>
      </div>
      <div class="bestseller-bar-track">
        <div class="bestseller-bar-fill" style="width: ${widthPercentage}%;"></div>
      </div>
    `;
    popularContainer.appendChild(row);
  });
}

// Configure clicks and input search filters
function setupEventListeners() {
  const navItems = document.querySelectorAll(".sidebar-nav .nav-item");
  navItems.forEach(item => {
    item.addEventListener("click", (e) => {
      const btn = e.target.closest(".nav-item");
      if (!btn) return;

      navItems.forEach(t => t.classList.remove("active"));
      btn.classList.add("active");

      activeTab = btn.getAttribute("data-view");
      
      const title = document.getElementById("currentViewTitle");
      const desc = document.getElementById("currentViewDesc");

      if (activeTab === "orders") {
        title.textContent = "Live Orders Dashboard";
        desc.textContent = "Real-time room service & delivery monitor.";
      } else if (activeTab === "inventory") {
        title.textContent = "Gourmet Inventory Manager";
        desc.textContent = "Track food stock status and toggle live availability.";
      } else if (activeTab === "analytics") {
        title.textContent = "Hotel Naveen Metrics";
        desc.textContent = "Gourmet sales summaries and kitchen performance statistics.";
      }

      renderActiveView();
    });
  });

  // Wipes LocalStorage orders log
  document.getElementById("clearOrdersBtn").addEventListener("click", () => {
    if (confirm("Warning: This will clear all customer order records from your LocalStorage. Proceed?")) {
      localStorage.removeItem("hotel_orders");
      localStorage.removeItem("active_order_id");
      
      // Reset Menu to defaults as well to clear stock toggles
      localStorage.removeItem("hotel_menu");
      
      loadOrdersAndSync();
      // Notify other open tabs/windows
      window.dispatchEvent(new Event('storage'));
      alert("LocalStorage database reset completed.");
    }
  });

  // Search in inventory
  const invSearch = document.getElementById("inventorySearch");
  if (invSearch) {
    invSearch.addEventListener("input", (e) => {
      inventorySearchQuery = e.target.value;
      renderInventoryTable();
    });
  }

  // Visual clock tick updates for timers
  setInterval(() => {
    if (activeTab === "orders") {
      renderKanbanBoard();
    }
  }, 30000);
  
  // Real-time Storage Sync (Triggers instantly when customer places order!)
  window.addEventListener("storage", () => {
    loadOrdersAndSync();
  });

  document.body.addEventListener("click", unlockAudioContext, { once: true });
}

// ==========================================
// DYNAMIC UPI GATEWAY CONTROLLERS
// ==========================================

// 1. Load VPA & Name settings into dashboard inputs
function loadUpiConfig() {
  const vpa = localStorage.getItem("hotel_upi_vpa") || "naveenhotels@okaxis";
  const name = localStorage.getItem("hotel_upi_name") || "Hotel Naveen Room Service";
  
  const vpaInput = document.getElementById("configUpiVpa");
  const nameInput = document.getElementById("configUpiName");
  
  if (vpaInput && nameInput) {
    vpaInput.value = vpa;
    nameInput.value = name;
  }
}

// 2. Save UPI configs to LocalStorage
window.saveUpiConfig = function(event) {
  event.preventDefault();
  const vpa = document.getElementById("configUpiVpa").value.trim();
  const name = document.getElementById("configUpiName").value.trim();
  
  localStorage.setItem("hotel_upi_vpa", vpa);
  localStorage.setItem("hotel_upi_name", name);
  
  // Dispatch a global storage event to instantly update the customer checkout QR code VPA!
  window.dispatchEvent(new Event('storage'));
  alert("Hotel Naveen UPI Gateway credentials successfully saved and synced!");
};

// 3. Approve a pending customer UPI payment reference (UTR verification)
window.approvePendingPayment = function(orderId) {
  unlockAudioContext();
  
  const currentOrders = JSON.parse(localStorage.getItem("hotel_orders") || "[]");
  const updatedOrders = currentOrders.map(order => {
    if (order.id === orderId) {
      return { 
        ...order, 
        orderStatus: "Ordered", 
        paymentStatus: "Paid Online (Approved by Staff)" 
      };
    }
    return order;
  });

  localStorage.setItem("hotel_orders", JSON.stringify(updatedOrders));
  
  // Dispatch a storage event to immediately notify the Customer Portal tracking tab!
  window.dispatchEvent(new Event('storage'));
  loadOrdersAndSync();
};

// 4. Reject a pending customer UPI payment reference
window.rejectPendingPayment = function(orderId) {
  unlockAudioContext();
  
  if (confirm("Are you sure you want to decline this payment reference? This will notify the customer to recheck their transaction details.")) {
    const currentOrders = JSON.parse(localStorage.getItem("hotel_orders") || "[]");
    const updatedOrders = currentOrders.map(order => {
      if (order.id === orderId) {
        return { 
          ...order, 
          orderStatus: "Rejected", 
          paymentStatus: "Payment Rejected" 
        };
      }
      return order;
    });

    localStorage.setItem("hotel_orders", JSON.stringify(updatedOrders));
    
    // Dispatch a storage event to immediately notify the Customer Portal tracking tab!
    window.dispatchEvent(new Event('storage'));
    loadOrdersAndSync();
  }
};
