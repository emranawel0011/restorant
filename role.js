const role = document.body.dataset.role;
const supabaseClient = window.SavoriaSupabase?.init() || null;
let orders = [];
let currentUser = null;
let channel = null;

function showGate(message, allowLogin) {
  const gate = document.getElementById("staffGate");
  gate.innerHTML = `<a class="brand gate-brand" href="index.html"><span class="brand-mark">S</span><span>SAVORIA</span></a>
    <h1>${allowLogin ? "Staff sign in" : "Staff access is protected"}</h1>
    <p>${message}</p>
    ${allowLogin ? `<form id="staffLoginForm"><label>Email<input type="email" name="email" autocomplete="username" required></label><label>Password<input type="password" name="password" autocomplete="current-password" required></label><button class="primary-button" type="submit">Sign in</button><small id="loginError" role="alert"></small></form>` : ""}
    <a class="gate-back" href="index.html">← Return to Savoria</a>`;
  document.body.classList.remove("authorized");
  const form = document.getElementById("staffLoginForm");
  if (form) form.onsubmit = signIn;
}

function notify(title, message) {
  const toast = document.getElementById("roleToast");
  if (toast) {
    toast.textContent = `${title}: ${message}`;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 4500);
  }
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification(title, { body: message, icon: "favicon.svg" });
  }
}

async function signIn(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector('button[type="submit"]');
  const errorMessage = document.getElementById("loginError");
  submit.disabled = true;
  errorMessage.textContent = "";
  const email = new FormData(form).get("email");
  const password = new FormData(form).get("password");
  const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
  if (error) {
    errorMessage.textContent = "Sign-in failed. Check your email and password.";
    submit.disabled = false;
    return;
  }
  await authorize(data.user);
}

async function authorize(user) {
  const { data: profile, error } = await supabaseClient
    .from("profiles")
    .select("role,full_name")
    .eq("id", user.id)
    .single();
  if (error || !profile || profile.role !== role) {
    await supabaseClient.auth.signOut();
    showGate("This account is not authorized for this staff area.", true);
    return;
  }
  currentUser = user;
  document.body.classList.add("authorized");
  document.getElementById("staffGate").hidden = true;
  const title = document.querySelector(".role-header h1");
  if (title && profile.full_name && role !== "chef") title.dataset.defaultTitle = title.textContent;
  await refreshOrders();
  subscribeRealtime();
}

function money(value) { return `${Number(value).toLocaleString()} ETB`; }

async function refreshOrders() {
  const previous = new Map(orders.map(order => [order.id, order.status]));
  const rpcName = role === "chef" ? "get_kitchen_orders" : role === "delivery" ? "get_delivery_orders" : "get_admin_orders";
  const { data, error } = await supabaseClient.rpc(rpcName);
  if (error) {
    console.error(`Unable to load ${role} orders:`, error);
    notify("Orders unavailable", "The server could not load orders. Please retry.");
    return;
  }
  orders = (data || []).map(order => ({
    ...order,
    items: Array.isArray(order.items) ? order.items : []
  }));
  if (role === "delivery") {
    orders.filter(order => order.status === "Ready" && !previous.has(order.id))
      .forEach(order => notify("Delivery available", `Order ${order.id} is ready to assign.`));
  }
  render();
}

function subscribeRealtime() {
  if (channel) supabaseClient.removeChannel(channel);
  channel = supabaseClient.channel(`${role}-order-updates`)
    .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, async payload => {
      await refreshOrders();
      const order = payload.new;
      if (payload.eventType === "INSERT" && role === "chef") notify("New kitchen order", `${order.id} is ready to review.`);
      if (payload.eventType === "UPDATE" && order.status === "Ready" && role === "delivery") notify("Order ready", `${order.id} is ready for pickup.`);
    })
    .subscribe();
  window.setInterval(refreshOrders, 10000);
}

async function updateStatus(orderId, status) {
  const rpc = role === "delivery" ? "delivery_update_order_status" : "staff_update_order_status";
  const { error } = await supabaseClient.rpc(rpc, { target_order_id: orderId, next_status: status });
  if (error) {
    console.error("Order status update failed:", error);
    notify("Update failed", error.message);
    return;
  }
  notify(`Order ${orderId}`, `Updated to ${status}`);
  await refreshOrders();
}

async function claimDelivery(orderId) {
  const { error } = await supabaseClient.rpc("claim_delivery_order", { target_order_id: orderId });
  if (error) {
    console.error("Delivery assignment failed:", error);
    notify("Could not accept delivery", error.message);
    return;
  }
  notify("Delivery accepted", `${orderId} is assigned to you.`);
  await refreshOrders();
}

function renderChef() {
  document.getElementById("chefNewCount").textContent = orders.filter(o => o.status === "New").length;
  document.getElementById("chefPreparingCount").textContent = orders.filter(o => o.status === "Preparing").length;
  document.getElementById("chefReadyCount").textContent = orders.filter(o => o.status === "Ready").length;
  const grid = document.getElementById("kitchenGrid");
  grid.innerHTML = orders.map(order => `<article class="kitchen-ticket ${order.status.toLowerCase()}">
    <div class="ticket-head"><strong>#${order.id}</strong><span>${order.status}</span></div>
    <div class="ticket-meta"><span>${order.type}</span><span>${order.type === "Dine-in" ? order.table : order.customer}</span></div>
    <div class="ticket-items">${order.items.map(item => `<div class="ticket-item"><span>${item.name}</span><strong>×${item.quantity}</strong></div>`).join("")}</div>
    <div class="ticket-actions">
      ${order.status === "New" ? `<button data-status="Preparing" data-order="${order.id}" class="primary">Accept & prepare</button><button data-status="Cancelled" data-order="${order.id}">Reject</button>` : ""}
      ${order.status === "Preparing" ? `<button data-status="Ready" data-order="${order.id}" class="primary">Mark ready</button>` : ""}
      ${order.status === "Ready" ? `<button disabled>${order.type === "Dine-in" ? `Send to ${order.table}` : "Waiting for delivery pickup"}</button>` : ""}
    </div></article>`).join("") || `<div class="empty-cart"><strong>No kitchen orders</strong><span>New customer orders will appear here.</span></div>`;
  grid.querySelectorAll("[data-status]").forEach(button => button.onclick = () => updateStatus(button.dataset.order, button.dataset.status));
}

function renderDelivery() {
  const grid = document.getElementById("deliveryGrid");
  grid.innerHTML = orders.map(order => `<article class="delivery-card">
    <div class="delivery-card-head"><strong>#${order.id}</strong><span>${order.status}</span></div>
    <div class="delivery-address"><small>Delivery · ${order.customer} · ${order.phone}</small><strong>${order.address}</strong></div>
    <div class="delivery-items">${order.items.map(item => `${item.quantity}× ${item.name}`).join(" · ")}</div>
    <div class="delivery-actions">
      ${order.status === "Ready" && !order.assigned_to ? `<button data-claim="${order.id}" class="primary">Accept assignment</button>` : ""}
      ${order.status === "Ready" && order.assigned_to === currentUser.id ? `<button data-status="Picked up" data-order="${order.id}" class="primary">Mark picked up</button>` : ""}
      ${order.status === "Picked up" ? `<button data-status="Out for delivery" data-order="${order.id}" class="primary">Start delivery</button>` : ""}
      ${order.status === "Out for delivery" ? `<button data-status="Delivered" data-order="${order.id}" class="primary">Mark delivered</button>` : ""}
      ${order.status === "Delivered" ? `<button disabled>Completed</button>` : ""}
    </div></article>`).join("") || `<div class="empty-cart"><strong>No delivery assignments</strong><span>Ready delivery orders will appear here.</span></div>`;
  grid.querySelectorAll("[data-status]").forEach(button => button.onclick = () => updateStatus(button.dataset.order, button.dataset.status));
  grid.querySelectorAll("[data-claim]").forEach(button => button.onclick = () => claimDelivery(button.dataset.claim));
}

function renderAdmin() {
  document.getElementById("adminOrderCount").textContent = orders.length;
  document.getElementById("adminKitchenCount").textContent = orders.filter(o => ["New", "Preparing", "Ready"].includes(o.status)).length;
  document.getElementById("adminDeliveryCount").textContent = orders.filter(o => o.type === "Delivery" && o.status !== "Delivered").length;
  document.getElementById("adminOrders").innerHTML = `<div class="admin-order-row"><strong>Order</strong><strong>Customer</strong><strong>Type</strong><strong>Total</strong><strong>Status</strong></div>` + orders.map(order => `<div class="admin-order-row"><strong>#${order.id}</strong><span>${order.customer}<small>${order.phone}</small></span><span>${order.type}</span><strong>${money(order.total)}</strong><span class="status-pill">${order.status}</span></div>`).join("");
}

function render() {
  if (role === "chef") renderChef();
  if (role === "delivery") renderDelivery();
  if (role === "admin") renderAdmin();
}

document.getElementById("enableNotifications").onclick = async () => {
  if (!("Notification" in window)) {
    notify("Alerts enabled", "Live page notifications are active.");
    return;
  }
  const permission = await Notification.requestPermission();
  notify("Alerts", permission === "granted" ? "Browser notifications enabled." : "Browser notifications were not allowed.");
};

document.getElementById("staffLogout").onclick = async () => {
  await supabaseClient.auth.signOut();
  currentUser = null;
  showGate("Sign in with your staff account to access this page.", true);
};

async function start() {
  if (!supabaseClient) {
    showGate("Staff pages are disabled until the administrator connects the Supabase project. Customer accounts cannot access staff controls.", false);
    return;
  }
  showGate("Sign in with your staff account to access this page.", true);
  const { data, error } = await supabaseClient.auth.getSession();
  if (error) {
    showGate("Could not verify your staff session. Please sign in again.", true);
    return;
  }
  if (data.session) await authorize(data.session.user);
}

start();
