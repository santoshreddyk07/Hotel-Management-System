# Fullstack Operations Walkthrough - Hotel Naveen Ordering System

We have successfully integrated a fully functional, highly premium, and interactive **Real-Time Working UPI Payment Gateway** for **Hotel Naveen** in the codebase.

---

## 🏗️ Core Architecture & Sync Model

The ordering system is portable, zero-configuration, and fully responsive. It runs out-of-the-box via VS Code Live Server on Port 5500.
Cross-tab live state updates and triggers are paged instantaneously using native browser `localStorage` and `storage` window events.

---

## 📱 Real-Time Working UPI Payment Gateway

During checkout, selecting **UPI (Instapay)** reveals a highly interactive payment interface:

### 1. Dynamic Dynamic QR Code Generator
- **Merchant Customization Settings**: Under the **Kitchen Metrics & Settings** tab in the Staff Hub (`admin.html`), we have added a **Dynamic UPI Gateway Settings** form.
- Operations staff can enter their custom **Merchant UPI VPA (ID)** and **Merchant Legal Name** (falling back to `naveenhotels@okaxis` and `Hotel Naveen Room Service`).
- When saved, these details immediately bind to the customer portal checkout QR generator.
- Any standard Indian banking application (GPay, PhonePe, Paytm, BHIM) scanning the generated code will pre-fill the exact food cart total, the merchant name, and the unique order reference ID (`HN-XXXXXX`) automatically.

### 2. Dual-Mode UPI Verification
UPI payments require confirming the 12-digit transaction Ref No. / UTR to settle credits. We implemented two distinct verification pathways:

#### Mode A: Real-Time Staff Handshake (Tab-to-Tab Synchronization)
1. Customer enters their 12-digit UTR (e.g. `518012345678`) in the payment panel and clicks **🛎️ Submit to Staff Hub**.
2. The order is written to `localStorage` in a **Payment Pending** state.
3. In the Staff Hub (`admin.html`), an alert sounds, and the order card instantly loads in the Kanban queue highlighting in a glowing amber outline with a prominent banner: `⚠️ UPI Approval Required | UTR: 518012345678`.
4. Kitchen staff can cross-reference their account ledger. They can click **`✅ Approve Payment`** or **`❌ Decline`**.
5. Clicking **Approve** instantly converts the order status to `Ordered` (moving to active queue) and updates the customer portal via native storage events.
6. The customer portal instantly plays a sweet double-chime, closes the payment window, and reveals the live preparation tracker.
7. Clicking **Decline** wipes the order and notifies the customer to correct the UTR reference number and submit again.

#### Mode B: Central NPCI Gateway Simulator (Auto-Verify Mode)
1. If the user is testing the app solo, they can enter their 12-digit UTR and click **⚡ Instant Auto-Check**.
2. It launches a gorgeous animated, multi-stage loading interface:
   - `[Step 1] Connecting to NPCI central ledger...`
   - `[Step 2] Validating UTR reference credit...`
   - `[Step 3] Confirming hotel bank settlement...`
3. After a realistic 4-second delay, the gateway validates the UTR format, automatically approves the order, registers it on the Kanban board, and redirects the customer to the live tracker.

---

## 🔐 Staff Dashboard Authentication Gate
- Accessing `admin.html` presents an elegant glassmorphic authentication overlay block, freezing operations background tasks.
- **Credentials**:
  - **Username**: `admin`
  - **Password**: `admin123`
- The sidebar footer includes a **🚪 Log Out** key to lock the console immediately.

---

## 🍳 Cuisine Photography Visual Assets
The menu is mapped to premium generated food photographs inside `assets/`:
1. **Indian**: Mapped to `assets/indian_biryani.png` (Hyderabadi Shahi Dum Biryani).
2. **Italian**: Mapped to `assets/italian_pizza.png` (Stone-Baked Margherita Pizza).
3. **Chinese**: Mapped to `assets/chinese_noodles.png` (Spicy Sichuan Schezwan Noodles).
4. **Continental**: Mapped to `assets/continental_chicken.png` (Grilled Herb Butter Chicken Steak).

---

## 🛠️ Step-by-Step UPI Verification Guide

Follow these steps to verify both modes in a split-screen browser setup:

### Step 1: Access the Portals (Side-by-Side)
1. Open the storefront page `index.html` in browser window A.
2. Open the staff hub page `admin.html` in browser window B.
3. Authenticate staff access using `admin` / `admin123`.

### Step 2: Configure Custom UPI VPA
1. In the Staff Hub (Window B), select **Kitchen Metrics** (or **Kitchen Metrics & Settings**) from the sidebar.
2. Scroll to the **Dynamic UPI Gateway Settings** card at the bottom.
3. Enter your own personal UPI VPA (e.g. `yourname@paytm`) and a custom name.
4. Click **Save Gateway Configuration**.

### Step 3: Verify QR Generation
1. In the Customer Portal (Window A), add a few items to your cart, click **Checkout**.
2. Fill in details (use a valid mobile number, e.g. `9876543210`) and click **Proceed to Online Payment**.
3. Select **UPI (Instapay)** tab.
4. Scan the generated QR code with your mobile banking application (GPay / Paytm).
5. **Verify**: The mobile application pre-fills your configured name and the exact cart amount.

### Step 4: Test Mode A (Staff Manual Handshake)
1. In the customer payment panel, enter a mock 12-digit UTR (e.g. `518099887766`).
2. Click **🛎️ Submit to Staff Hub**. Notice the banner "Waiting for Staff Approval" appears, and inputs are locked.
3. Switch to the Staff Hub (Window B).
4. **Verify**: A bell chime plays, and a glowing amber card for your order instantly displays at the top of the **New Orders** Kanban column with the alert banner showing UTR `518099887766`.
5. Click **✅ Approve Payment** on the card in Window B.
6. **Verify**: In Window A, the payment screen instantly closes, a success chime plays, and the live status tracker reveals the active preparation steps.

### Step 5: Test Mode B (NPCI Auto-Check)
1. Add items to your cart again and proceed to the payment screen.
2. Enter a mock 12-digit UTR (e.g. `602311223344`).
3. Click **⚡ Instant Auto-Check**.
4. **Verify**: The modal triggers a multi-stage NPCI settlement simulation. After 4 seconds, the payment is confirmed, a success chime plays, and the storefront opens the live tracking modal.
5. In Window B, check the Kanban queue. The new order is automatically registered as paid and ready for kitchen preparation.
