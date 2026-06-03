/* js/customer.js */

// Determine backend API host dynamically (supporting file:// launches and VS Code Live Server port 5500)
const API_BASE = window.location.port !== '3000' ? 'http://localhost:3000' : '';

// Global State
let cart = [];
let menuItems = [];
let currentCategory = "All";
let searchQuery = "";
let pureVegOnly = false;
let activeOrder = null;
let paymentTimerInterval = null;
let currentTempOrderId = null;

// Initialize
document.addEventListener("DOMContentLoaded", () => {
  // Fetch menu from LocalStorage
  menuItems = getMenu();
  renderMenu();
  loadActiveOrder();
  setupEventListeners();
  updateCartCounters();
});

// Load active order tracking if saved in localStorage
function loadActiveOrder() {
  const activeOrderId = localStorage.getItem("active_order_id");
  if (activeOrderId) {
    const orders = JSON.parse(localStorage.getItem("hotel_orders") || "[]");
    const foundOrder = orders.find(o => o.id === activeOrderId);
    if (foundOrder) {
      activeOrder = foundOrder;
      
      // ONLY show tracking modal if payment is approved / order is active!
      if (foundOrder.orderStatus !== "Payment Pending" && foundOrder.orderStatus !== "Rejected") {
        showTrackingModal(foundOrder);
      } else if (foundOrder.orderStatus === "Payment Pending") {
        // Keep payment modal open and show waiting banner
        openPaymentModal(foundOrder);
        
        // Show UPI tab content
        const payTabs = document.querySelectorAll(".pay-tab");
        payTabs.forEach(t => t.classList.remove("active"));
        document.querySelectorAll(".payment-content").forEach(c => c.classList.remove("active"));
        
        const upiTab = document.querySelector(".pay-tab[data-method='upi']");
        if (upiTab) {
          upiTab.classList.add("active");
          document.getElementById("payContent-upi").classList.add("active");
        }

        // Set UTR display and show banner
        let utrVal = "";
        if (foundOrder.paymentStatus && foundOrder.paymentStatus.includes("UTR: ")) {
          utrVal = foundOrder.paymentStatus.split("UTR: ")[1].replace(")", "");
        }
        document.getElementById("submittedUtrDisplay").textContent = utrVal;
        document.getElementById("waitingApprovalBanner").style.display = "flex";
        
        // Disable verify buttons
        document.getElementById("btnStaffVerify").disabled = true;
        document.getElementById("btnAutoVerify").disabled = true;
      }
    } else {
      localStorage.removeItem("active_order_id");
    }
  }
}

// Render Food Menu Grid
function renderMenu() {
  const grid = document.getElementById("menuGrid");
  if (!grid) return;

  grid.innerHTML = "";

  // Safeguard: Ensure menuItems is a valid array
  if (!Array.isArray(menuItems)) {
    console.warn("menuItems is not an array. Falling back to multi-cuisine menu.");
    menuItems = typeof MULTI_CUISINE_MENU !== 'undefined' ? MULTI_CUISINE_MENU : [];
  }

  const filteredItems = menuItems.filter(item => {
    if (!item) return false;
    const itemCategory = item.category || "";
    const itemName = item.name || "";
    const itemDesc = item.description || "";
    
    const matchesCategory = currentCategory === "All" || itemCategory === currentCategory;
    const matchesSearch = itemName.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          itemDesc.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesVeg = !pureVegOnly || !!item.isVeg;
    return matchesCategory && matchesSearch && matchesVeg;
  });

  if (filteredItems.length === 0) {
    grid.innerHTML = `
      <div class="no-results-state">
        <span class="no-results-icon">🔍</span>
        <h4>No culinary matches found</h4>
        <p>Try modifying your search filter or category selections.</p>
      </div>
    `;
    return;
  }

  filteredItems.forEach(item => {
    const itemCard = document.createElement("div");
    itemCard.className = `menu-card glass ${!item.inStock ? 'sold-out-card' : ''}`;
    
    // Veg/NonVeg Badge
    const badgeHtml = item.isVeg 
      ? `<span class="badge badge-veg">🌿 Veg</span>` 
      : `<span class="badge badge-nonveg">🥩 Non-Veg</span>`;
    
    // Spicy Indicator (safe check)
    let spicyIcons = "";
    const spicyLevel = typeof item.spicyLevel === 'number' ? item.spicyLevel : 0;
    if (spicyLevel > 0) {
      spicyIcons = `<span class="spicy-rating" title="Spicy Level ${spicyLevel}">` + "🌶️".repeat(spicyLevel) + '</span>';
    }

    // In Stock Action Button
    let actionBtnHtml = "";
    if (item.inStock) {
      const cartItem = cart.find(c => c.id === item.id);
      if (cartItem) {
        actionBtnHtml = `
          <div class="card-quantity-selector">
            <button class="qty-btn dec-qty" onclick="changeCartQty('${item.id}', -1)">-</button>
            <span class="qty-display">${cartItem.quantity}</span>
            <button class="qty-btn inc-qty" onclick="changeCartQty('${item.id}', 1)">+</button>
          </div>
        `;
      } else {
        actionBtnHtml = `
          <button class="btn btn-primary add-to-cart-btn" onclick="addToCart('${item.id}')">
            Add to Order
          </button>
        `;
      }
    } else {
      actionBtnHtml = `
        <button class="btn btn-secondary add-to-cart-btn" disabled>
          Sold Out
        </button>
      `;
    }

    // Dynamic Cuisine Backgrounds (safeguarded)
    const itemImageStr = typeof item.image === 'string' ? item.image : "";
    const isPhotoAsset = itemImageStr.startsWith("assets/");
    const cardVisualHtml = isPhotoAsset 
      ? `<div class="card-image-box" style="background: url('${itemImageStr}') center/cover no-repeat;">
          <div class="card-badges">${badgeHtml}</div>
         </div>`
      : `<div class="card-image-box" style="background-color: ${item.isVeg ? '#10b981' : '#b45309'}22;">
          <span class="food-emoji">${getFoodEmoji(itemImageStr)}</span>
          <div class="card-badges">${badgeHtml}</div>
         </div>`;

    // Safe rating format
    const itemRatingVal = typeof item.rating === 'number' ? item.rating : 4.8;
    const ratingDisplay = itemRatingVal.toFixed(1);

    itemCard.innerHTML = `
      ${cardVisualHtml}
      <div class="card-content">
        <div class="card-header-row">
          <h3 class="card-title">${item.name || "Gourmet Dish"}</h3>
          <span class="card-rating">⭐ ${ratingDisplay}</span>
        </div>
        <p class="card-description">${item.description || "Fresh chef's creation."}</p>
        <div class="card-meta-info">
          <span class="meta-item">⏱️ ${item.prepTime || "15 mins"}</span>
          ${spicyIcons}
        </div>
        <div class="card-footer-row">
          <span class="card-price">₹${item.price || 250}</span>
          <div class="action-btn-wrapper" id="action-${item.id}">
            ${actionBtnHtml}
          </div>
        </div>
      </div>
    `;

    grid.appendChild(itemCard);
  });
}

// Cart Operations
window.addToCart = function(itemId) {
  const item = menuItems.find(i => i.id === itemId);
  if (!item || !item.inStock) return;

  const existing = cart.find(c => c.id === itemId);
  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({ ...item, quantity: 1 });
  }

  updateCartCounters();
  renderMenu();
  updateCartDrawerList();
  openCartDrawer();
};

window.changeCartQty = function(itemId, amount) {
  const itemIndex = cart.findIndex(c => c.id === itemId);
  if (itemIndex === -1) return;

  cart[itemIndex].quantity += amount;

  if (cart[itemIndex].quantity <= 0) {
    cart.splice(itemIndex, 1);
  }

  updateCartCounters();
  renderMenu();
  updateCartDrawerList();
};

function updateCartCounters() {
  const totalCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartBadge = document.getElementById("cartCount");
  if (cartBadge) {
    cartBadge.textContent = totalCount;
    cartBadge.style.display = totalCount > 0 ? "inline-flex" : "none";
  }
}

function updateCartDrawerList() {
  const listContainer = document.getElementById("cartList");
  const emptyView = document.getElementById("emptyCartView");
  const summarySection = document.getElementById("cartSummarySection");
  
  if (!listContainer || !emptyView || !summarySection) return;

  if (cart.length === 0) {
    listContainer.innerHTML = "";
    emptyView.style.display = "flex";
    summarySection.style.display = "none";
    return;
  }

  emptyView.style.display = "none";
  summarySection.style.display = "block";
  listContainer.innerHTML = "";

  let subtotal = 0;

  cart.forEach(item => {
    const itemTotal = item.price * item.quantity;
    subtotal += itemTotal;

    const cartRow = document.createElement("div");
    cartRow.className = "cart-item-row";
    cartRow.innerHTML = `
      <div class="cart-item-info">
        <span class="cart-item-emoji">${getFoodEmoji(item.image)}</span>
        <div>
          <h4>${item.name}</h4>
          <span class="cart-item-price">₹${item.price} each</span>
        </div>
      </div>
      <div class="cart-item-controls">
        <div class="qty-btn-group">
          <button class="qty-btn-sm" onclick="changeCartQty('${item.id}', -1)">-</button>
          <span class="qty-val">${item.quantity}</span>
          <button class="qty-btn-sm" onclick="changeCartQty('${item.id}', 1)">+</button>
        </div>
        <span class="cart-item-total">₹${itemTotal}</span>
      </div>
    `;
    listContainer.appendChild(cartRow);
  });

  const deliveryFee = 50;
  const tax = Math.round(subtotal * 0.18);
  const grandTotal = subtotal + deliveryFee + tax;

  document.getElementById("cartSubtotal").textContent = `₹${subtotal.toFixed(2)}`;
  document.getElementById("cartDeliveryFee").textContent = `₹${deliveryFee.toFixed(2)}`;
  document.getElementById("cartTax").textContent = `₹${tax.toFixed(2)}`;
  document.getElementById("cartGrandTotal").textContent = `₹${grandTotal.toFixed(2)}`;
}

// Drawer Toggles
function openCartDrawer() {
  document.getElementById("cartDrawer").classList.add("open");
  document.getElementById("cartBackdrop").classList.add("open");
}

function closeCartDrawer() {
  document.getElementById("cartDrawer").classList.remove("open");
  document.getElementById("cartBackdrop").classList.remove("open");
}

// Event Listeners Setup
function setupEventListeners() {
  // Cart Trigger Clicks
  document.getElementById("cartTrigger").addEventListener("click", () => {
    updateCartDrawerList();
    openCartDrawer();
  });
  document.getElementById("closeCart").addEventListener("click", closeCartDrawer);
  document.getElementById("cartBackdrop").addEventListener("click", closeCartDrawer);
  document.getElementById("startOrderingBtn").addEventListener("click", closeCartDrawer);

  // Category Tab Switches
  const tabContainer = document.getElementById("categoryTabs");
  if (tabContainer) {
    tabContainer.addEventListener("click", (e) => {
      if (e.target.classList.contains("category-tab")) {
        document.querySelectorAll(".category-tab").forEach(btn => btn.classList.remove("active"));
        e.target.classList.add("active");
        currentCategory = e.target.getAttribute("data-category");
        renderMenu();
      }
    });
  }

  // Veg switch toggle
  const vegToggle = document.getElementById("vegOnlyToggle");
  if (vegToggle) {
    vegToggle.addEventListener("change", (e) => {
      pureVegOnly = e.target.checked;
      renderMenu();
    });
  }

  // Search input typing
  const searchInput = document.getElementById("searchInput");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderMenu();
    });
  }

  // Checkout Open/Close
  document.getElementById("checkoutBtn").addEventListener("click", () => {
    closeCartDrawer();
    openCheckoutModal();
  });
  document.getElementById("closeCheckout").addEventListener("click", closeCheckoutModal);
  document.getElementById("cancelCheckout").addEventListener("click", closeCheckoutModal);

  // Checkout Form Submission
  const checkoutForm = document.getElementById("checkoutForm");
  checkoutForm.addEventListener("submit", handleFormSubmit);

  // Input filter for mobile
  const mobileInput = document.getElementById("custMobile");
  mobileInput.addEventListener("input", (e) => {
    e.target.value = e.target.value.replace(/[^0-9]/g, ""); 
  });

  // Pay tabs
  const payTabs = document.querySelectorAll(".pay-tab");
  payTabs.forEach(tab => {
    tab.addEventListener("click", (e) => {
      payTabs.forEach(t => t.classList.remove("active"));
      document.querySelectorAll(".payment-content").forEach(c => c.classList.remove("active"));
      
      e.target.classList.add("active");
      const method = e.target.getAttribute("data-method");
      document.getElementById(`payContent-${method}`).classList.add("active");
    });
  });

  // Card formatting
  setupCardFormatting();

  // Process Mock Payments
  document.getElementById("cancelPaymentBtn").addEventListener("click", () => {
    closePaymentModal();
    openCheckoutModal();
  });
  document.getElementById("processPaymentBtn").addEventListener("click", processMockPayment);

  // UPI UTR Verification Buttons
  document.getElementById("btnStaffVerify").addEventListener("click", submitUtrToStaff);
  document.getElementById("btnAutoVerify").addEventListener("click", runNpciSimulator);

  // Order success button reset
  document.getElementById("orderAgainBtn").addEventListener("click", () => {
    document.getElementById("trackingModalBackdrop").classList.remove("open");
    localStorage.removeItem("active_order_id");
    activeOrder = null;
    cart = [];
    updateCartCounters();
    renderMenu();
  });

  // Native Local Storage sync listener (triggers instantly when tabs update!)
  window.addEventListener("storage", () => {
    menuItems = getMenu();
    renderMenu();
    loadActiveOrder(); // Sync active tracking phases!
    if (document.getElementById("myOrdersModalBackdrop").classList.contains("open")) {
      renderMyOrdersHistory(); // Sync order list live!
    }
    // Real-Time Staff payment verification listener!
    checkWaitingPaymentApproval();
  });

  // My Orders Modal Triggers
  document.getElementById("myOrdersTrigger").addEventListener("click", () => {
    renderMyOrdersHistory();
    document.getElementById("myOrdersModalBackdrop").classList.add("open");
  });
  document.getElementById("closeMyOrders").addEventListener("click", () => {
    document.getElementById("myOrdersModalBackdrop").classList.remove("open");
  });
  document.getElementById("closeMyOrdersBtn").addEventListener("click", () => {
    document.getElementById("myOrdersModalBackdrop").classList.remove("open");
  });
}

// Checkout Modal Actions
function openCheckoutModal() {
  document.getElementById("checkoutModalBackdrop").classList.add("open");
  let subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  let total = subtotal + 50 + Math.round(subtotal * 0.18);
  document.getElementById("submitFormBtn").textContent = `Proceed to Online Payment (₹${total}) 💳`;
}

function closeCheckoutModal() {
  document.getElementById("checkoutModalBackdrop").classList.remove("open");
}

// Form validations & handling
function handleFormSubmit(e) {
  e.preventDefault();
  
  const name = document.getElementById("custName").value.trim();
  const mobile = document.getElementById("custMobile").value.trim();
  const room = document.getElementById("roomNumber").value.trim();
  const address = document.getElementById("addressDetails").value.trim();

  let isValid = true;

  // Name Validation
  if (name.length < 3) {
    document.getElementById("nameError").style.display = "block";
    isValid = false;
  } else {
    document.getElementById("nameError").style.display = "none";
  }

  // Mobile Validation (strict 10 digit check starting 6-9)
  const mobileRegex = /^[6-9]\d{9}$/;
  if (!mobileRegex.test(mobile)) {
    document.getElementById("mobileError").style.display = "block";
    isValid = false;
  } else {
    document.getElementById("mobileError").style.display = "none";
  }

  // Room Validation
  if (room.length < 2) {
    document.getElementById("roomError").style.display = "block";
    isValid = false;
  } else {
    document.getElementById("roomError").style.display = "none";
  }

  // Address Validation
  if (address.length < 5) {
    document.getElementById("addressError").style.display = "block";
    isValid = false;
  } else {
    document.getElementById("addressError").style.display = "none";
  }

  if (isValid) {
    closeCheckoutModal();
    openPaymentModal();
  }
}

// Payment Modal Actions
function openPaymentModal(pendingOrder = null) {
  const backdrop = document.getElementById("paymentModalBackdrop");
  backdrop.classList.add("open");
  
  let total = 0;
  if (pendingOrder) {
    total = pendingOrder.totalAmount;
    currentTempOrderId = pendingOrder.id;
  } else {
    let subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    total = subtotal + 50 + Math.round(subtotal * 0.18);
    currentTempOrderId = "HN-" + Math.floor(100000 + Math.random() * 900000);
  }
  
  document.getElementById("paymentGrandTotal").textContent = `₹${total.toFixed(2)}`;
  
  // Pre-generate unique order reference for UPI notes
  
  // Generate scannable UPI Deep Link QR Code using dynamic merchant credentials
  const upiMerchantId = localStorage.getItem("hotel_upi_vpa") || "naveenhotels@okaxis"; 
  const merchantName = localStorage.getItem("hotel_upi_name") || "Hotel Naveen Room Service";
  const upiUri = `upi://pay?pa=${upiMerchantId}&pn=${encodeURIComponent(merchantName)}&am=${total}&tn=${currentTempOrderId}&cu=INR`;
  
  const qrCodeImg = document.getElementById("upiQrCodeImg");
  const qrPlaceholder = document.getElementById("qrPlaceholder");
  
  if (qrCodeImg && qrPlaceholder) {
    qrPlaceholder.style.display = "block";
    qrCodeImg.style.display = "none";
    
    // Call free high-speed public QR Server API to generate image
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(upiUri)}`;
    qrCodeImg.src = qrUrl;
    
    qrCodeImg.onload = () => {
      qrPlaceholder.style.display = "none";
      qrCodeImg.style.display = "block";
    };
  }

  // Reset UTR verification form elements
  const utrInput = document.getElementById("upiUtrInput");
  if (utrInput) {
    utrInput.value = "";
    document.getElementById("utrErrorMsg").style.display = "none";
    document.getElementById("npciProcessor").style.display = "none";
    document.getElementById("waitingApprovalBanner").style.display = "none";
    document.getElementById("btnStaffVerify").disabled = false;
    document.getElementById("btnAutoVerify").disabled = false;
  }
  
  startPaymentTimer(300);
}

function closePaymentModal() {
  document.getElementById("paymentModalBackdrop").classList.remove("open");
  clearInterval(paymentTimerInterval);
}

// Payment Timer Countdown
function startPaymentTimer(seconds) {
  const countdown = document.getElementById("timerCountdown");
  clearInterval(paymentTimerInterval);
  
  let timeRemaining = seconds;
  
  paymentTimerInterval = setInterval(() => {
    let mins = Math.floor(timeRemaining / 60);
    let secs = timeRemaining % 60;
    
    countdown.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    
    if (timeRemaining <= 0) {
      clearInterval(paymentTimerInterval);
      alert("Payment session timed out. Please try again.");
      closePaymentModal();
    }
    timeRemaining--;
  }, 1000);
}

// Format Credit Card credentials cleanly
function setupCardFormatting() {
  const cardNum = document.getElementById("cardNum");
  const expiry = document.getElementById("cardExpiry");
  const cvv = document.getElementById("cardCvv");

  cardNum.addEventListener("input", (e) => {
    let value = e.target.value.replace(/\s+/g, '').replace(/[^0-9]/g, '');
    let formatted = "";
    for(let i=0; i<value.length; i++) {
      if(i > 0 && i % 4 === 0) formatted += " ";
      formatted += value[i];
    }
    e.target.value = formatted;

    const logoSpan = document.getElementById("cardBrandLogo");
    if (value.startsWith("4")) {
      logoSpan.textContent = " Visa ";
    } else if (value.startsWith("5")) {
      logoSpan.textContent = " Mastercard ";
    } else {
      logoSpan.textContent = "💳";
    }
  });

  expiry.addEventListener("input", (e) => {
    let value = e.target.value.replace(/[^0-9]/g, '');
    if (value.length >= 2) {
      e.target.value = value.substring(0, 2) + "/" + value.substring(2, 4);
    } else {
      e.target.value = value;
    }
  });

  cvv.addEventListener("input", (e) => {
    e.target.value = e.target.value.replace(/[^0-9]/g, '');
  });
}

// Process mock payment
function processMockPayment() {
  const activeTab = document.querySelector(".pay-tab.active").getAttribute("data-method");
  let isValid = true;

  if (activeTab === "card") {
    const cardNum = document.getElementById("cardNum").value.replace(/\s/g, '');
    const expiry = document.getElementById("cardExpiry").value;
    const cvv = document.getElementById("cardCvv").value;

    if (cardNum.length !== 16) {
      document.getElementById("cardNumError").style.display = "block";
      isValid = false;
    } else {
      document.getElementById("cardNumError").style.display = "none";
    }

    if (!/^\d{2}\/\d{2}$/.test(expiry)) {
      document.getElementById("cardExpiryError").style.display = "block";
      isValid = false;
    } else {
      document.getElementById("cardExpiryError").style.display = "none";
    }

    if (cvv.length !== 3) {
      document.getElementById("cardCvvError").style.display = "block";
      isValid = false;
    } else {
      document.getElementById("cardCvvError").style.display = "none";
    }
  } else if (activeTab === "upi") {
    const upiId = document.getElementById("upiId").value.trim();
    // Validate VPA only if entered. If blank, we assume they paid by scanning the QR code
    if (upiId !== "" && (!upiId.includes("@") || upiId.length < 4)) {
      document.getElementById("upiError").style.display = "block";
      isValid = false;
    } else {
      document.getElementById("upiError").style.display = "none";
    }
  }

  if (!isValid) return;

  const processor = document.getElementById("paymentProcessor");
  const statusText = document.getElementById("processorStatus");
  
  processor.classList.add("active");
  clearInterval(paymentTimerInterval);

  setTimeout(() => {
    statusText.textContent = "Initiating bank secure protocol...";
    setTimeout(() => {
      statusText.textContent = "Verifying online credentials...";
      setTimeout(() => {
        statusText.textContent = "Authorized! Placing Hotel Naveen order...";
        setTimeout(() => {
          processor.classList.remove("active");
          closePaymentModal();
          registerCustomerOrder();
        }, 800);
      }, 1000);
    }, 1000);
  }, 1000);
}

// Local Storage order registration
function registerCustomerOrder() {
  const name = document.getElementById("custName").value.trim();
  const mobile = document.getElementById("custMobile").value.trim();
  const room = document.getElementById("roomNumber").value.trim();
  const street = document.getElementById("addressDetails").value.trim();
  const notes = document.getElementById("deliveryNotes").value.trim();
  const paymentMethod = document.querySelector(".pay-tab.active").textContent.trim();
  
  const orderItems = cart.map(item => ({
    id: item.id,
    name: item.name,
    price: item.price,
    quantity: item.quantity,
    image: item.image
  }));

  let subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  let tax = Math.round(subtotal * 0.18);
  let total = subtotal + 50 + tax;

  // Use pre-generated reference ID
  const orderId = currentTempOrderId || ("HN-" + Math.floor(100000 + Math.random() * 900000));

  const orderObj = {
    id: orderId,
    customerName: name,
    customerMobile: mobile,
    customerAddress: `${room}, ${street}`,
    deliveryNotes: notes || "No special instructions.",
    items: orderItems,
    subtotal: subtotal,
    deliveryFee: 50,
    tax: tax,
    totalAmount: total,
    paymentMethod: paymentMethod,
    paymentStatus: "Paid Online",
    orderStatus: "Ordered", 
    timestamp: new Date().toISOString()
  };

  // Save order to LocalStorage
  const orders = JSON.parse(localStorage.getItem("hotel_orders") || "[]");
  orders.unshift(orderObj); 
  localStorage.setItem("hotel_orders", JSON.stringify(orders));
  
  localStorage.setItem("active_order_id", orderId);
  activeOrder = orderObj;

  // Dispatch global window storage event to notify other open tabs (e.g., Staff Hub)
  window.dispatchEvent(new Event('storage'));

  // Reset Cart & UI
  cart = [];
  updateCartCounters();
  renderMenu();
  document.getElementById("checkoutForm").reset();

  // Show live tracking modal
  showTrackingModal(orderObj);
}

// Show order tracking status details
function showTrackingModal(order) {
  document.getElementById("trackingModalBackdrop").classList.add("open");
  document.getElementById("trackingOrderId").textContent = `#${order.id}`;
  
  const receiptContainer = document.getElementById("receiptItems");
  receiptContainer.innerHTML = "";
  order.items.forEach(item => {
    const row = document.createElement("div");
    row.className = "receipt-item-line";
    row.innerHTML = `<span>${item.name} x ${item.quantity}</span> <span>₹${item.price * item.quantity}</span>`;
    receiptContainer.appendChild(row);
  });

  document.getElementById("receiptPaidTotal").textContent = `₹${order.totalAmount}`;
  document.getElementById("receiptCustName").textContent = order.customerName;
  document.getElementById("receiptCustMobile").textContent = `+91 ${order.customerMobile}`;
  document.getElementById("receiptAddress").textContent = order.customerAddress;

  updateTrackingProgress(order);
}

// Update tracking timeline state dynamically
function updateTrackingProgress(order) {
  const steps = ["ordered", "preparing", "dispatched", "delivered"];
  const currentStatus = order.orderStatus.toLowerCase();
  
  let currentIdx = 0;
  if (currentStatus === "ordered") currentIdx = 0;
  else if (currentStatus === "preparing") currentIdx = 1;
  else if (currentStatus === "out for delivery" || currentStatus === "dispatched") currentIdx = 2;
  else if (currentStatus === "delivered") currentIdx = 3;

  steps.forEach((step, idx) => {
    const stepEl = document.getElementById(`step-${step}`);
    if (!stepEl) return;

    stepEl.className = "timeline-step";
    
    if (idx < currentIdx) {
      stepEl.classList.add("completed");
    } else if (idx === currentIdx) {
      stepEl.classList.add("active");
    } else {
      stepEl.classList.add("pending");
    }
  });

  const successText = document.querySelector(".success-alert-text");
  if (currentIdx === 0) {
    successText.textContent = "Your Order is Placed!";
  } else if (currentIdx === 1) {
    successText.textContent = "Chef Naveen is Preparing Your Feast!";
  } else if (currentIdx === 2) {
    successText.textContent = "Hot Food Leaving Kitchen for Delivery!";
  } else if (currentIdx === 3) {
    successText.textContent = "Delivered & Enjoy! Thank you from Hotel Naveen.";
    const checkBadge = document.querySelector(".checkmark-circle");
    if (checkBadge) checkBadge.textContent = "🍽️";
  }
}

// Render Past Orders History list (Pure Client Side)
function renderMyOrdersHistory() {
  const container = document.getElementById("myOrdersListContainer");
  if (!container) return;

  const orders = JSON.parse(localStorage.getItem("hotel_orders") || "[]");

  if (orders.length === 0) {
    container.innerHTML = `
      <div class="empty-orders-history" style="text-align: center; padding: 40px 20px;">
        <span style="font-size: 54px; display: block; margin-bottom: 16px;">📋</span>
        <h4 style="font-size: 16px; margin-bottom: 8px; color: var(--dark-950); font-weight: 700;">No orders placed yet</h4>
        <p style="font-size: 13px; color: var(--dark-600);">Explore our gourmet menu and place your first room service order.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = "";

  orders.forEach(order => {
    const orderCard = document.createElement("div");
    orderCard.className = "my-order-history-card";
    
    // Formatting date
    const orderDate = new Date(order.timestamp).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });

    const itemsSummary = order.items.map(item => `${item.name} x ${item.quantity}`).join(", ");
    const status = order.orderStatus.toLowerCase();
    
    let statusClass = "status-badge-ordered";
    if (status === "preparing") statusClass = "status-badge-preparing";
    else if (status === "out for delivery" || status === "dispatched") statusClass = "status-badge-dispatched";
    else if (status === "delivered") statusClass = "status-badge-delivered";

    orderCard.innerHTML = `
      <div class="history-item-box" style="border: 1px solid var(--dark-200); border-radius: var(--radius-md); padding: 16px; margin-bottom: 16px; background: var(--dark-50); display: flex; flex-direction: column; gap: 8px;">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <span style="font-family: var(--font-heading); font-weight: 700; color: var(--primary);">#${order.id}</span>
          <span style="font-size: 12px; color: var(--dark-400); font-weight: 500;">${orderDate}</span>
        </div>
        <div style="font-size: 13px; color: var(--dark-700); line-height: 1.5; border-top: 1px dashed var(--dark-200); border-bottom: 1px dashed var(--dark-200); padding: 8px 0; font-weight: 500;">
          <strong>Dishes:</strong> ${itemsSummary}
        </div>
        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 13px; font-weight: 500;">
          <span>Paid Amount: <strong>₹${order.totalAmount}</strong></span>
          <span class="badge ${statusClass}" style="font-size: 10px; font-weight: 700; padding: 4px 8px; border-radius: var(--radius-sm); letter-spacing: 0.02em; text-transform: uppercase;">${order.orderStatus}</span>
        </div>
        <div style="display: flex; justify-content: flex-end; margin-top: 4px;">
          <button class="btn btn-primary" onclick="trackOldOrder('${order.id}')" style="padding: 6px 12px; font-size: 12px; border-radius: var(--radius-sm);">
            🛎️ Live Tracking
          </button>
        </div>
      </div>
    `;
    
    container.appendChild(orderCard);
  });
}

// Re-open historical order tracking panel
window.trackOldOrder = function(orderId) {
  const orders = JSON.parse(localStorage.getItem("hotel_orders") || "[]");
  const order = orders.find(o => o.id === orderId);
  if (order) {
    // Close history modal
    document.getElementById("myOrdersModalBackdrop").classList.remove("open");
    // Show tracking view
    showTrackingModal(order);
  }
};

// ==========================================
// REAL-TIME UPI GATEWAY CONTROLLERS
// ==========================================

// 1. Submit UTR to Staff Hub for live manual verification
function submitUtrToStaff() {
  const utrVal = document.getElementById("upiUtrInput").value.trim();
  const utrRegex = /^\d{12}$/;

  if (!utrRegex.test(utrVal)) {
    document.getElementById("utrErrorMsg").style.display = "block";
    return;
  }
  document.getElementById("utrErrorMsg").style.display = "none";

  // Lock buttons
  document.getElementById("btnStaffVerify").disabled = true;
  document.getElementById("btnAutoVerify").disabled = true;

  // Retrieve customer info from form
  const name = document.getElementById("custName").value.trim();
  const mobile = document.getElementById("custMobile").value.trim();
  const room = document.getElementById("roomNumber").value.trim();
  const street = document.getElementById("addressDetails").value.trim();
  const notes = document.getElementById("deliveryNotes").value.trim();

  const orderItems = cart.map(item => ({
    id: item.id,
    name: item.name,
    price: item.price,
    quantity: item.quantity,
    image: item.image
  }));

  let subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  let tax = Math.round(subtotal * 0.18);
  let total = subtotal + 50 + tax;

  const orderId = currentTempOrderId || ("HN-" + Math.floor(100000 + Math.random() * 900000));

  // Register in local database in a special "Payment Pending" verification phase!
  const orderObj = {
    id: orderId,
    customerName: name,
    customerMobile: mobile,
    customerAddress: `${room}, ${street}`,
    deliveryNotes: notes || "No special instructions.",
    items: orderItems,
    subtotal: subtotal,
    deliveryFee: 50,
    tax: tax,
    totalAmount: total,
    paymentMethod: "UPI Scan & Pay (Ref: " + utrVal + ")",
    paymentStatus: "Pending Verification (UTR: " + utrVal + ")",
    orderStatus: "Payment Pending", // Staff must approve
    timestamp: new Date().toISOString()
  };

  const orders = JSON.parse(localStorage.getItem("hotel_orders") || "[]");
  orders.unshift(orderObj);
  localStorage.setItem("hotel_orders", JSON.stringify(orders));

  localStorage.setItem("active_order_id", orderId);
  activeOrder = orderObj;

  // Dispatch global storage event to chime the Staff Hub tab!
  window.dispatchEvent(new Event('storage'));

  // Reveal Waiting Staff Banner
  document.getElementById("submittedUtrDisplay").textContent = utrVal;
  document.getElementById("waitingApprovalBanner").style.display = "flex";
}

// 2. Poll/Sync status change from localStorage to see if staff approved the payment!
function checkWaitingPaymentApproval() {
  const backdrop = document.getElementById("paymentModalBackdrop");
  if (!backdrop.classList.contains("open")) return;

  const banner = document.getElementById("waitingApprovalBanner");
  if (banner.style.display !== "flex") return;

  const activeId = localStorage.getItem("active_order_id");
  if (!activeId) return;

  const orders = JSON.parse(localStorage.getItem("hotel_orders") || "[]");
  const foundOrder = orders.find(o => o.id === activeId);

  if (foundOrder) {
    if (foundOrder.orderStatus === "Ordered" || foundOrder.orderStatus === "Preparing") {
      // SUCCESS: Payment Approved!
      closePaymentModal();
      activeOrder = foundOrder;
      
      // Reset Cart UI
      cart = [];
      updateCartCounters();
      renderMenu();
      document.getElementById("checkoutForm").reset();

      // Show tracking view
      showTrackingModal(foundOrder);
      
      // Play a custom success double-chime!
      playSuccessChime();
    } else if (foundOrder.orderStatus === "Rejected") {
      // DECLINED: Staff rejected the UTR
      alert("Payment Reference verification was declined by hotel staff. Please recheck your UTR and re-submit.");
      
      // Reset banners, enable inputs
      document.getElementById("waitingApprovalBanner").style.display = "none";
      document.getElementById("btnStaffVerify").disabled = false;
      document.getElementById("btnAutoVerify").disabled = false;

      // Remove the order from local database so they can re-try
      const filtered = orders.filter(o => o.id !== activeId);
      localStorage.setItem("hotel_orders", JSON.stringify(filtered));
      localStorage.removeItem("active_order_id");
      activeOrder = null;
    }
  }
}

// 3. NPCI Central Payment Ledger Simulator (Instant Auto-Check)
function runNpciSimulator() {
  const utrVal = document.getElementById("upiUtrInput").value.trim();
  const utrRegex = /^\d{12}$/;

  if (!utrRegex.test(utrVal)) {
    document.getElementById("utrErrorMsg").style.display = "block";
    return;
  }
  document.getElementById("utrErrorMsg").style.display = "none";

  // Lock buttons
  document.getElementById("btnStaffVerify").disabled = true;
  document.getElementById("btnAutoVerify").disabled = true;
  document.getElementById("waitingApprovalBanner").style.display = "none";

  // Reveal NPCI Processing logs container
  const processor = document.getElementById("npciProcessor");
  processor.style.display = "flex";

  const step1 = document.getElementById("npciStep1");
  const step2 = document.getElementById("npciStep2");
  const step3 = document.getElementById("npciStep3");

  // Step 1: Connecting
  step1.className = "npci-step-item active";
  step2.className = "npci-step-item";
  step3.className = "npci-step-item";

  setTimeout(() => {
    // Step 2: Validating
    step1.className = "npci-step-item completed";
    step2.className = "npci-step-item active";

    setTimeout(() => {
      // Step 3: Settling
      step2.className = "npci-step-item completed";
      step3.className = "npci-step-item active";

      setTimeout(() => {
        // Step 3 Finished
        step3.className = "npci-step-item completed";

        setTimeout(() => {
          // Complete Order placing automatically!
          processor.style.display = "none";
          closePaymentModal();
          
          // Retrieve customer details
          const name = document.getElementById("custName").value.trim();
          const mobile = document.getElementById("custMobile").value.trim();
          const room = document.getElementById("roomNumber").value.trim();
          const street = document.getElementById("addressDetails").value.trim();
          const notes = document.getElementById("deliveryNotes").value.trim();

          const orderItems = cart.map(item => ({
            id: item.id,
            name: item.name,
            price: item.price,
            quantity: item.quantity,
            image: item.image
          }));

          let subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
          let tax = Math.round(subtotal * 0.18);
          let total = subtotal + 50 + tax;

          const orderId = currentTempOrderId || ("HN-" + Math.floor(100000 + Math.random() * 900000));

          const orderObj = {
            id: orderId,
            customerName: name,
            customerMobile: mobile,
            customerAddress: `${room}, ${street}`,
            deliveryNotes: notes || "No special instructions.",
            items: orderItems,
            subtotal: subtotal,
            deliveryFee: 50,
            tax: tax,
            totalAmount: total,
            paymentMethod: "UPI Scan & Pay (Auto-Check UTR: " + utrVal + ")",
            paymentStatus: "Paid Online (Verified via NPCI Gateway)",
            orderStatus: "Ordered", 
            timestamp: new Date().toISOString()
          };

          const orders = JSON.parse(localStorage.getItem("hotel_orders") || "[]");
          orders.unshift(orderObj);
          localStorage.setItem("hotel_orders", JSON.stringify(orders));

          localStorage.setItem("active_order_id", orderId);
          activeOrder = orderObj;

          // Dispatch global window storage event to notify other open tabs (e.g., Staff Hub)
          window.dispatchEvent(new Event('storage'));

          // Reset Cart UI
          cart = [];
          updateCartCounters();
          renderMenu();
          document.getElementById("checkoutForm").reset();

          // Show tracking view
          showTrackingModal(orderObj);
          
          // Chime!
          playSuccessChime();
        }, 500);
      }, 1000);
    }, 1200);
  }, 1200);
}

// 4. Synthesize a beautiful success digital chime for the customer portal (Web Audio API)
function playSuccessChime() {
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const now = audioCtx.currentTime;
    
    // Tonal high beep
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(523.25, now); // C5
    osc.frequency.setValueAtTime(659.25, now + 0.12); // E5
    osc.frequency.setValueAtTime(783.99, now + 0.24); // G5
    osc.frequency.setValueAtTime(1046.50, now + 0.36); // C6
    
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.65);
  } catch (e) {
    console.warn("Autoplay audio chime blocked by browser permissions.", e);
  }
}
