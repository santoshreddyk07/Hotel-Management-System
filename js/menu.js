/* js/menu.js */

// Global constant multi-cuisine menu dataset
const MULTI_CUISINE_MENU = [
  // Indian Cuisine
  {
    id: "ind-1",
    name: "Hyderabadi Biryani",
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
    price: 445,
    description: "Cottage cheese chunks cooked in an onion-tomato gravy with grated paneer and fresh cream. Served with flaky Laccha Paratha.",
    isVeg: true,
    spicyLevel: 2,
    prepTime: "18 mins",
    rating: 4.8,
    image: "assets/continental_chicken.png",
    inStock: true
  },

  // Italian Cuisine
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

  // Chinese Cuisine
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

  // Continental Cuisine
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

  // Desserts & Drinks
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

// Helper to initialize and retrieve menu from LocalStorage (with auto-upgrader schema)
function getMenu() {
  const storedMenu = localStorage.getItem('hotel_menu');
  let menu = null;
  
  if (storedMenu) {
    try {
      menu = JSON.parse(storedMenu);
      // Auto-migration: Check if the cached array contains old category names
      const hasOldCategories = Array.isArray(menu) && menu.some(item => 
        item.category === "Appetizers" || item.category === "Mains" || item.category === "Desserts" || item.category === "Beverages"
      );
      if (hasOldCategories) {
        menu = null; // force upgrade
      }
    } catch (e) {
      menu = null;
    }
  }
  
  if (!menu) {
    localStorage.setItem('hotel_menu', JSON.stringify(MULTI_CUISINE_MENU));
    return MULTI_CUISINE_MENU;
  }
  return menu;
}

// Helper to update specific item stock availability in LocalStorage
function toggleItemStock(itemId, inStock) {
  const currentMenu = getMenu();
  const updatedMenu = currentMenu.map(item => {
    if (item.id === itemId) {
      return { ...item, inStock: inStock };
    }
    return item;
  });
  localStorage.setItem('hotel_menu', JSON.stringify(updatedMenu));
  
  // Notify other windows/tabs in real-time
  window.dispatchEvent(new Event('storage'));
  return updatedMenu;
}

// Helper to resolve card visual emoji if images fail
function getFoodEmoji(imagePath) {
  const emojis = {
    "assets/indian_biryani.png": "🍛",
    "assets/italian_pizza.png": "🍕",
    "assets/chinese_noodles.png": "🥢",
    "assets/continental_chicken.png": "🥩",
    lava_cake: "🍰",
    mango_smoothie: "🍹"
  };
  return emojis[imagePath] || "🍽️";
}
