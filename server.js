/* server.js - Backend Node.js Server for Hotel Naveen */
const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname, 'db.json');

// Middleware
app.use(express.json());

// Enable CORS for testing from file:// or other local origins
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept");
  res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS, PUT, DELETE");
  next();
});

// Serve static client assets directly from root
app.use(express.static(__dirname));

// Multi-Cuisine Default Menu Dataset
const DEFAULT_MENU = [
  {
    id: "ind-1",
    name: "Hyderabadi Dum Biryani",
    category: "Indian",
    price: 320,
    description: "Aromatic premium basmati rice cooked on slow dum with garden vegetables, saffron, mint, and cardamom. Served with salan.",
    isVeg: false,
    spicyLevel: 2,
    prepTime: "22 mins",
    rating: 4.9,
    image: "assets/indian_biryani.png",
    inStock: true
  },
  {
    id: "ind-2",
    name: "Butter Chicken",
    category: "Indian",
    price: 299,
    description: "Tender tandoori grilled chicken cooked in a rich, buttery, velvety tomato-cashew cream gravy. Served with a warm butter naan.",
    isVeg: false,
    spicyLevel: 1,
    prepTime: "20 mins",
    rating: 4.95,
    image: "assets/continental_chicken.png",
    inStock: true
  },
  {
    id: "ind-3",
    name: "Smoked Paneer Lababdar Combo",
    category: "Indian",
    price: 299,
    description: "Cottage cheese chunks cooked in an onion-tomato gravy with grated paneer and fresh cream. Served with flaky Laccha Paratha.",
    isVeg: true,
    spicyLevel: 2,
    prepTime: "18 mins",
    rating: 4.8,
    image: "assets/continental_chicken.png",
    inStock: true
  },
  {
    id: "ita-1",
    name: "Stone-Baked Margherita Pizza",
    category: "Italian",
    price: 425,
    description: "Traditional wood-fired crispy crust topped with rich San Marzano tomato sauce, fresh buffalo mozzarella, aromatic basil, and olive oil.",
    isVeg: true,
    spicyLevel: 0,
    prepTime: "15 mins",
    rating: 4.85,
    image: "assets/italian_pizza.png",
    inStock: true
  },
  {
    id: "ita-2",
    name: "Creamy Penne Pasta Alfredo",
    category: "Italian",
    price: 385,
    description: "Penne pasta tossed in a velvety, rich white parmesan cream sauce with sautéed forest mushrooms, garlic, and fresh cracked pepper.",
    isVeg: true,
    spicyLevel: 0,
    prepTime: "12 mins",
    rating: 4.75,
    image: "assets/italian_pizza.png",
    inStock: true
  },
  {
    id: "chi-1",
    name: "Spicy Sichuan Schezwan Noodles",
    category: "Chinese",
    price: 295,
    description: "Wok-tossed hand-pulled noodles coated in a hot, fiery red Sichuan chili garlic sauce with crisp farm fresh vegetables.",
    isVeg: true,
    spicyLevel: 3,
    prepTime: "12 mins",
    rating: 4.8,
    image: "assets/chinese_noodles.png",
    inStock: true
  },
  {
    id: "chi-2",
    name: "Wok-Tossed Vegetable Manchurian",
    category: "Chinese",
    price: 325,
    description: "Crispy fried mixed vegetable dumplings simmered in a tangy, spicy, dark soy garlic gravy with fresh spring onions.",
    isVeg: true,
    spicyLevel: 2,
    prepTime: "15 mins",
    rating: 4.7,
    image: "assets/chinese_noodles.png",
    inStock: true
  },
  {
    id: "con-1",
    name: "Grilled Herb Butter Chicken Steak",
    category: "Continental",
    price: 525,
    description: "Tender chicken breast steak marinated in rosemary lemon herbs, grilled and served with sautéed vegetables and wild mushroom glaze.",
    isVeg: false,
    spicyLevel: 1,
    prepTime: "20 mins",
    rating: 4.9,
    image: "assets/continental_chicken.png",
    inStock: true
  },
  {
    id: "con-2",
    name: "Classic Garden Caesar Salad",
    category: "Continental",
    price: 275,
    description: "Crisp romaine lettuce tossed in a rich, creamy Caesar dressing, loaded with seasoned croutons, cherry tomatoes, and shaved parmesan.",
    isVeg: true,
    spicyLevel: 0,
    prepTime: "10 mins",
    rating: 4.6,
    image: "assets/continental_chicken.png",
    inStock: true
  },
  {
    id: "des-1",
    name: "Belgian Chocolate Lava Cake",
    category: "Desserts & Drinks",
    price: 245,
    description: "Decadent warm chocolate cake with a gooey, molten lava center, served with a scoop of premium Madagascar vanilla bean ice cream.",
    isVeg: true,
    spicyLevel: 0,
    prepTime: "10 mins",
    rating: 4.9,
    image: "lava_cake",
    inStock: true
  },
  {
    id: "des-2",
    name: "Alphonso Mango Smoothie",
    category: "Desserts & Drinks",
    price: 185,
    description: "Thick, creamy chilled blend of ripe Alphonso mangoes, whipped yogurt, organic honey, and a touch of saffron.",
    isVeg: true,
    spicyLevel: 0,
    prepTime: "6 mins",
    rating: 4.85,
    image: "mango_smoothie",
    inStock: true
  }
];

// Helper to read database safely and perform migrations if necessary
function readDB() {
  try {
    if (!fs.existsSync(DB_FILE)) {
      const initialData = { menu: DEFAULT_MENU, orders: [] };
      fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2));
      return initialData;
    }
    const data = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(data);
    
    // Auto-migration: If database contains the old menu categories, upgrade it to the new multi-cuisine menu
    const hasOldMenu = parsed.menu && parsed.menu.some(item => 
      item.category === "Appetizers" || item.category === "Mains" || item.category === "Desserts" || item.category === "Beverages"
    );
    
    if (hasOldMenu || !parsed.menu || parsed.menu.length === 0) {
      console.log("🔄 Upgrading database to Hotel Naveen Multi-Cuisine Menu...");
      parsed.menu = DEFAULT_MENU;
      fs.writeFileSync(DB_FILE, JSON.stringify(parsed, null, 2));
    }
    
    return parsed;
  } catch (error) {
    console.error("Database Read Error. Using default state.", error);
    return { menu: DEFAULT_MENU, orders: [] };
  }
}

// Helper to write database safely
function writeDB(data) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
    return true;
  } catch (error) {
    console.error("Database Write Error.", error);
    return false;
  }
}

// ==========================================
// REST API ENDPOINTS
// ==========================================

// 1. Fetch entire Menu list
app.get('/api/menu', (req, res) => {
  const db = readDB();
  res.json(db.menu);
});

// 2. Toggle stock availability of a menu item
app.post('/api/menu/toggle', (req, res) => {
  const { id, inStock } = req.body;
  if (!id || typeof inStock !== 'boolean') {
    return res.status(400).json({ error: "Invalid toggling arguments." });
  }

  const db = readDB();
  db.menu = db.menu.map(item => {
    if (item.id === id) {
      return { ...item, inStock };
    }
    return item;
  });

  writeDB(db);
  res.json(db.menu);
});

// 3. Fetch all active/archived orders (for Staff Portal)
app.get('/api/orders', (req, res) => {
  const db = readDB();
  res.json(db.orders);
});

// 4. Fetch details of a single order (for Customer Tracker)
app.get('/api/orders/:id', (req, res) => {
  const { id } = req.params;
  const db = readDB();
  const order = db.orders.find(o => o.id === id);
  if (!order) {
    return res.status(404).json({ error: "Order details not found." });
  }
  res.json(order);
});

// 5. Place a new customer order (Room Service / Delivery)
app.post('/api/orders', (req, res) => {
  const orderData = req.body;

  // Simple validation checks
  if (!orderData.customerName || !orderData.customerMobile || !orderData.customerAddress || !orderData.items || orderData.items.length === 0) {
    return res.status(400).json({ error: "Required customer order fields are missing." });
  }

  // Double check mobile format (10 digits starting with 6-9)
  if (!/^[6-9]\d{9}$/.test(orderData.customerMobile)) {
    return res.status(400).json({ error: "Invalid mobile number formatting." });
  }

  const db = readDB();

  // Generate clean unique reference starting with HN (Hotel Naveen)
  const orderId = "HN-" + Math.floor(100000 + Math.random() * 900000);

  const newOrder = {
    id: orderId,
    customerName: orderData.customerName,
    customerMobile: orderData.customerMobile,
    customerAddress: orderData.customerAddress,
    deliveryNotes: orderData.deliveryNotes || "No special instructions.",
    items: orderData.items,
    subtotal: orderData.subtotal,
    deliveryFee: orderData.deliveryFee || 50,
    tax: orderData.tax,
    totalAmount: orderData.totalAmount,
    paymentMethod: orderData.paymentMethod || "Paid Online",
    paymentStatus: "Paid Online",
    orderStatus: "Ordered", // Ordered -> Preparing -> Out for Delivery -> Delivered
    timestamp: new Date().toISOString()
  };

  db.orders.unshift(newOrder); // Prepend new order first
  writeDB(db);

  res.status(201).json(newOrder);
});

// 6. Advance Order Preparation/Delivery Status
app.post('/api/orders/:id/status', (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!status) {
    return res.status(400).json({ error: "Status field is required." });
  }

  const db = readDB();
  let found = false;

  db.orders = db.orders.map(order => {
    if (order.id === id) {
      found = true;
      return { ...order, orderStatus: status };
    }
    return order;
  });

  if (!found) {
    return res.status(404).json({ error: "Requested order was not found." });
  }

  writeDB(db);
  const updatedOrder = db.orders.find(o => o.id === id);
  res.json(updatedOrder);
});

// 7. Clear all orders (Test Reset route)
app.post('/api/orders/clear', (req, res) => {
  const db = readDB();
  db.orders = [];
  // Also reset all items to inStock for a fresh board experience
  db.menu = db.menu.map(item => ({ ...item, inStock: true }));
  
  writeDB(db);
  res.json({ message: "Database wiped and inventory stock cleared." });
});

// Start Server Listen
app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🏨 HOTEL NAVEEN BACKEND HUB ONLINE`);
  console.log(`🌐 Server running at: http://localhost:${PORT}`);
  console.log(`📁 Database mounted at: ${DB_FILE}`);
  console.log(`====================================================`);
});
