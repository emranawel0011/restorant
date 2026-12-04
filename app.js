const dishes = [
  { id: 1, name: "Doro Wot", category: "Traditional", price: 680, rating: "4.9", tag: "Bestseller", image: "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=700&q=82", description: "Slow-braised chicken, berbere sauce, injera and a signature spiced egg." },
  { id: 2, name: "Special Tibs", category: "Traditional", price: 720, rating: "4.8", tag: "Chef's choice", image: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=700&q=82", description: "Sizzling beef cubes with rosemary, onion, pepper and house spices." },
  { id: 3, name: "Kitfo Royale", category: "Traditional", price: 760, rating: "4.9", tag: "Popular", image: "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=700&q=82", description: "Finely minced premium beef, mitmita, spiced butter and fresh ayib." },
  { id: 4, name: "Misir Wot", category: "Vegetarian", price: 420, rating: "4.7", tag: "Plant-based", image: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=700&q=82", description: "Red lentils simmered in rich berbere sauce with Ethiopian herbs." },
  { id: 5, name: "Gored Gored", category: "Traditional", price: 740, rating: "4.8", tag: "Spicy", image: "https://images.unsplash.com/photo-1529692236671-f1f6cf9683ba?auto=format&fit=crop&w=700&q=82", description: "Tender cubed beef, clarified butter, awaze sauce and fresh greens." },
  { id: 6, name: "Shiro Fesfes", category: "Vegetarian", price: 390, rating: "4.6", tag: "Comfort", image: "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=700&q=82", description: "Silky chickpea stew enriched with garlic, onion and berbere." },
  { id: 7, name: "Grilled Salmon", category: "Seafood", price: 890, rating: "4.9", tag: "Fresh", image: "https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=700&q=82", description: "Chargrilled salmon, lemon herbs, seasonal vegetables and rice." },
  { id: 8, name: "Garden Platter", category: "Vegetarian", price: 560, rating: "4.7", tag: "Sharing", image: "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=700&q=82", description: "A colorful selection of seasonal vegetables and house-made dips." }
];

const categories = [
  { name: "Traditional", image: "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=600&q=82" },
  { name: "Vegetarian", image: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=600&q=82" },
  { name: "Seafood", image: "https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=600&q=82" },
  { name: "Sharing", image: "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=600&q=82" }
];

let cart = JSON.parse(localStorage.getItem("savoria-cart") || "[]");
let activeCategory = "All";
const supabaseClient = window.SavoriaSupabase?.init() || null;

async function ensureSupabaseSession() {
  if (!supabaseClient) return null;
  let { data: sessionData } = await supabaseClient.auth.getSession();
  if (sessionData?.session) return sessionData.session;
  const { data, error } = await supabaseClient.auth.signInAnonymously();
  if (error) throw error;
  return data.session;
}

let customerOrderChannel = null;
async function watchCustomerOrder(customerId) {
  if (!supabaseClient || customerOrderChannel) return;
  customerOrderChannel = supabaseClient.channel(`customer-orders-${customerId}`)
    .on("postgres_changes", {
      event: "UPDATE",
      schema: "public",
      table: "orders",
      filter: `customer_id=eq.${customerId}`
    }, payload => {
      const order = payload.new;
      if (order && order.id === document.getElementById("trackOrderNo").textContent) {
        document.getElementById("trackStatus").textContent = order.status;
      }
    })
    .subscribe();
}

function saveCart() { localStorage.setItem("savoria-cart", JSON.stringify(cart)); renderCart(); updateCartCount(); }
function updateCartCount() { document.getElementById("cartCount").textContent = cart.reduce((sum, item) => sum + item.quantity, 0); }
function money(value) { return `${value.toLocaleString()} ETB`; }

function dishCard(dish) {
  return `<article class="dish-card" data-id="${dish.id}">
    <div class="dish-image"><img src="${dish.image}" alt="${dish.name}" /><span class="dish-tag">${dish.tag}</span></div>
    <div class="dish-info"><div class="dish-title-row"><h3>${dish.name}</h3><strong>${money(dish.price)}</strong></div><p>${dish.description}</p>
      <div class="dish-actions"><div class="dish-rating"><span>★</span> ${dish.rating}</div><button class="add-button" data-add="${dish.id}" aria-label="Add ${dish.name}">+</button></div></div></article>`;
}

function renderHome() {
  document.getElementById("categoryGrid").innerHTML = categories.map(c => `<button class="category-card" data-category="${c.name}"><img src="${c.image}" alt="${c.name}"><strong>${c.name}</strong></button>`).join("");
  document.getElementById("featuredGrid").innerHTML = dishes.slice(0,4).map(dishCard).join("");
  document.querySelectorAll(".category-card").forEach(button => button.addEventListener("click", () => {
    activeCategory = button.dataset.category;
    navigate("menu");
    renderMenu();
  }));
}

function renderMenu() {
  const allCategories = ["All", ...new Set(dishes.map(d => d.category))];
  document.getElementById("menuCategories").innerHTML = allCategories.map(c => `<button class="menu-category ${activeCategory === c ? "active" : ""}" data-category="${c}">${c}</button>`).join("");
  document.querySelectorAll(".menu-category").forEach(button => button.addEventListener("click", () => {
    activeCategory = button.dataset.category;
    renderMenu();
  }));
  filterMenu();
}

function filterMenu() {
  const search = document.getElementById("menuSearch").value.trim().toLowerCase();
  const filtered = dishes.filter(d => (activeCategory === "All" || d.category === activeCategory) && (!search || d.name.toLowerCase().includes(search)));
  document.getElementById("menuGrid").innerHTML = filtered.length ? filtered.map(dishCard).join("") : `<div class="empty-cart"><div><strong>No dishes found</strong>Try another category or search.</div></div>`;
}

function renderCart() {
  const container = document.getElementById("cartItems");
  if (!cart.length) {
    container.innerHTML = `<div class="empty-cart"><div><strong>Your cart is empty</strong>Add something delicious to get started.</div></div>`;
    document.getElementById("cartFooter").innerHTML = "";
    return;
  }
  container.innerHTML = cart.map(item => `<div class="cart-item"><img src="${item.image}" alt=""><div class="cart-item-info"><strong>${item.name}</strong><small>${money(item.price)}</small></div><div class="cart-item-actions"><button class="remove-item" data-remove="${item.id}">Remove</button><div class="quantity"><button data-dec="${item.id}">−</button><span>${item.quantity}</span><button data-inc="${item.id}">+</button></div></div></div>`).join("");
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const delivery = subtotal >= 1200 ? 0 : 120;
  document.getElementById("cartFooter").innerHTML = `<div class="cart-total"><span>Subtotal</span><strong>${money(subtotal)}</strong></div><div class="cart-total"><span>Delivery</span><strong>${delivery ? money(delivery) : "Free"}</strong></div><div class="cart-total grand"><span>Total</span><strong>${money(subtotal + delivery)}</strong></div><button class="checkout-button" id="checkoutButton">Proceed to checkout</button>`;
}

function openCart() { document.getElementById("cartDrawer").classList.add("open"); document.getElementById("overlay").classList.add("show"); }
function closeCart() { document.getElementById("cartDrawer").classList.remove("open"); document.getElementById("overlay").classList.remove("show"); }
function addToCart(dishId) {
  const dish = dishes.find(d => d.id === dishId);
  const existing = cart.find(i => i.id === dishId);
  if (existing) existing.quantity++; else cart.push({ ...dish, quantity: 1 });
  saveCart();
  showToast("Added to cart", `${dish.name} is ready for checkout`);
}

function openProduct(dishId) {
  const dish = dishes.find(d => d.id === dishId);
  document.getElementById("modalContent").innerHTML = `<div class="modal-layout"><img src="${dish.image}" alt="${dish.name}"><div class="modal-details"><p class="eyebrow">${dish.category}</p><h2>${dish.name}</h2><div class="stars">★★★★★ <span style="color:#777">(${dish.rating})</span></div><p>${dish.description}</p><div class="modal-price">${money(dish.price)}</div><div class="modal-options"><strong>Choose your portion</strong><div class="option-list" id="portionOptions"><button class="active">Regular</button><button>Large +150</button></div></div><div class="modal-options"><strong>Extras</strong><div class="option-list"><button>Extra injera +80</button><button>House salad +120</button></div></div><div class="modal-add"><div class="quantity"><button id="modalDec">−</button><span id="modalQty">1</span><button id="modalInc">+</button></div><button class="primary-button" id="modalAdd">Add to cart</button></div></div></div>`;
  document.getElementById("productModal").classList.add("open"); document.getElementById("overlay").classList.add("show");
  let quantity = 1;
  document.getElementById("modalDec").onclick = () => { quantity = Math.max(1, quantity - 1); document.getElementById("modalQty").textContent = quantity; };
  document.getElementById("modalInc").onclick = () => { quantity++; document.getElementById("modalQty").textContent = quantity; };
  document.querySelectorAll("#portionOptions button").forEach(b => b.onclick = () => { document.querySelectorAll("#portionOptions button").forEach(x => x.classList.remove("active")); b.classList.add("active"); });
  document.getElementById("modalAdd").onclick = () => {
    const existing = cart.find(i => i.id === dishId);
    if (existing) existing.quantity += quantity; else cart.push({ ...dish, quantity });
    saveCart(); closeModal(); openCart();
  };
}
function closeModal() { document.getElementById("productModal").classList.remove("open"); document.getElementById("overlay").classList.remove("show"); }

function openCheckout() {
  if (!cart.length) { showToast("Cart is empty", "Add a dish before checkout"); return; }
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const delivery = subtotal >= 1200 ? 0 : 120;
  document.getElementById("modalContent").innerHTML = `<div class="checkout-layout"><div class="modal-details" style="grid-column:1/-1;width:100%"><p class="eyebrow">SECURE CHECKOUT</p><h2>How will you enjoy Savoria?</h2><div class="service-options"><button class="service-option active" data-service="Delivery">Delivery</button><button class="service-option" data-service="Pickup">Pickup</button><button class="service-option" data-service="Dine-in">Eat at restaurant</button></div><div class="checkout-form" id="checkoutFields"><label>Full name<input id="checkoutName" value="Abebe Bekele"></label><label>Phone<input id="checkoutPhone" value="+251 911 234 567"></label><label id="addressField">Delivery address<input id="checkoutAddress" value="Bole Road, Addis Ababa"></label><label id="tableField" style="display:none">Table number<input id="checkoutTable" value="Table 8"></label><label>Payment method<select id="checkoutPayment"><option>Cash on delivery</option><option>Chapa / Telebirr (online)</option></select></label></div><div class="checkout-summary"><div><span>Subtotal</span><strong>${money(subtotal)}</strong></div><div><span>Service fee</span><strong id="checkoutFee">${delivery ? money(delivery) : "Free"}</strong></div><div class="grand"><span>Total</span><strong id="checkoutTotal">${money(subtotal + delivery)}</strong></div></div><button class="primary-button" id="placeOrderButton" style="width:100%;margin-top:16px">Place order</button></div></div>`;
  document.getElementById("productModal").classList.add("open");
  document.getElementById("overlay").classList.add("show");
  let serviceType = "Delivery";
  document.querySelectorAll("[data-service]").forEach(button => button.onclick = () => {
    document.querySelectorAll("[data-service]").forEach(b => b.classList.remove("active"));
    button.classList.add("active");
    serviceType = button.dataset.service;
    const dineIn = serviceType === "Dine-in";
    document.getElementById("addressField").style.display = serviceType === "Delivery" ? "" : "none";
    document.getElementById("tableField").style.display = dineIn ? "" : "none";
    const fee = serviceType === "Delivery" && delivery ? delivery : 0;
    document.getElementById("checkoutFee").textContent = fee ? money(fee) : "Free";
    document.getElementById("checkoutTotal").textContent = money(subtotal + fee);
  });
  document.getElementById("placeOrderButton").onclick = async () => {
    const name = document.getElementById("checkoutName").value.trim();
    const phone = document.getElementById("checkoutPhone").value.trim();
    const address = serviceType === "Delivery" ? document.getElementById("checkoutAddress").value.trim() : "";
    const table = serviceType === "Dine-in" ? document.getElementById("checkoutTable").value.trim() : "";
    if (!name || !phone || (serviceType === "Delivery" && !address) || (serviceType === "Dine-in" && !table)) { showToast("Missing details", "Please complete the required fields"); return; }
    const fee = serviceType === "Delivery" && delivery ? delivery : 0;
    if (!supabaseClient) {
      showToast("Ordering not connected", "Connect Supabase before accepting customer orders");
      return;
    }
    const orderNumber = `SVR-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    let session;
    try {
      session = await ensureSupabaseSession();
      const { error: orderError } = await supabaseClient.from("orders").insert({
        id: orderNumber,
        customer_id: session.user.id,
        customer_name: name,
        phone,
        service_type: serviceType,
        address: address || null,
        table_number: table || null,
        status: "New",
        total: subtotal + fee
      });
      if (orderError) throw orderError;
      const items = cart.map(item => ({
        order_id: orderNumber,
        name: item.name,
        quantity: item.quantity,
        price: item.price
      }));
      const { error: itemsError } = await supabaseClient.from("order_items").insert(items);
      if (itemsError) throw itemsError;
    } catch (error) {
      console.error("Supabase order submission failed:", error);
      showToast("Order not sent", "Check the Supabase connection and try again");
      return;
    }
    watchCustomerOrder(session.user.id);
    document.getElementById("trackOrderNo").textContent = orderNumber;
    document.getElementById("trackStatus").textContent = "Awaiting kitchen confirmation";
    document.getElementById("trackEta").textContent = serviceType === "Dine-in" ? "At your table · 25 min" : "Today · 35–45 min";
    document.getElementById("trackingProgress").hidden = false;
    cart = [];
    saveCart();
    closeModal();
    closeCart();
    navigate("orders");
    showToast("Order placed", `${orderNumber} is now in the kitchen queue`);
  };
}

function openAccount() {
  document.getElementById("modalContent").innerHTML = `<div class="checkout-layout"><div class="modal-details" style="grid-column:1/-1;width:100%"><p class="eyebrow">CUSTOMER ACCOUNT</p><h2>Welcome back</h2><div class="checkout-form"><label>Email<input type="email" value="abebe@example.com"></label><label>Password<input type="password" value="savoria-demo"></label></div><button class="primary-button" id="loginButton" style="width:100%;margin-top:16px">Sign in</button></div></div>`;
  document.getElementById("productModal").classList.add("open");
  document.getElementById("overlay").classList.add("show");
  document.getElementById("loginButton").onclick = () => { closeModal(); showToast("Welcome, Abebe", "Your account is ready"); };
}

function showToast(title, text) {
  document.getElementById("toastTitle").textContent = title;
  document.getElementById("toastText").textContent = text;
  document.getElementById("toast").classList.add("show");
  setTimeout(() => document.getElementById("toast").classList.remove("show"), 2600);
}

function navigate(page) {
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  const targetPage = document.getElementById(`${page}Page`);
  if (!targetPage) return;
  targetPage.classList.add("active");
  document.querySelectorAll(".nav-link").forEach(n => n.classList.toggle("active", n.dataset.page === page));
  if (page === "menu") renderMenu();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

renderHome();
renderMenu();
renderCart();
updateCartCount();

document.addEventListener("click", event => {
  const pageButton = event.target.closest("[data-page]");
  if (pageButton) navigate(pageButton.dataset.page);
  const addButton = event.target.closest("[data-add]");
  if (addButton) addToCart(Number(addButton.dataset.add));
  const card = event.target.closest(".dish-card");
  if (card && !event.target.closest("button")) openProduct(Number(card.dataset.id));
  const inc = event.target.closest("[data-inc]");
  if (inc) { const item = cart.find(i => i.id === Number(inc.dataset.inc)); item.quantity++; saveCart(); }
  const dec = event.target.closest("[data-dec]");
  if (dec) { const item = cart.find(i => i.id === Number(dec.dataset.dec)); item.quantity--; if (item.quantity < 1) cart = cart.filter(i => i.id !== item.id); saveCart(); }
  const remove = event.target.closest("[data-remove]");
  if (remove) { cart = cart.filter(i => i.id !== Number(remove.dataset.remove)); saveCart(); }
  if (event.target.closest("#checkoutButton")) openCheckout();
});

document.getElementById("cartButton").onclick = openCart;
document.getElementById("closeCart").onclick = closeCart;
document.getElementById("overlay").onclick = () => { closeCart(); closeModal(); };
document.getElementById("closeModal").onclick = closeModal;
document.getElementById("exploreButton").onclick = () => navigate("menu");
document.getElementById("menuSearch").addEventListener("input", filterMenu);
document.getElementById("nextDish").onclick = () => { document.getElementById("featuredGrid").prepend(document.getElementById("featuredGrid").lastElementChild); };
document.getElementById("prevDish").onclick = () => { document.getElementById("featuredGrid").append(document.getElementById("featuredGrid").firstElementChild); };
document.getElementById("storyButton").onclick = () => showToast("Savoria", "Serving Addis Ababa since 2011");
document.getElementById("accountButton").onclick = openAccount;

renderHome();
renderMenu();
renderCart();
updateCartCount();
