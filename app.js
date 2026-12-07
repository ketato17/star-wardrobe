// Simple frontend state
let currentUser = null;
let currentAuthMode = "login"; // or "register"
let wardrobe = [];

const categoryLabels = {
  top: "Top",
  pants: "Pants / Skirt",
  jacket: "Jacket",
  dress: "Dress",
  shoes: "Shoes",
  accessory: "Accessory",
};

// Helpers for storage, scoping wardrobe per username
function storageKey() {
  return currentUser ? `starwardrobe:${currentUser.username}:items` : "starwardrobe:guest:items";
}

function loadWardrobe() {
  try {
    const data = localStorage.getItem(storageKey());
    wardrobe = data ? JSON.parse(data) : [];
  } catch {
    wardrobe = [];
  }
}

function saveWardrobe() {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(wardrobe));
  } catch {
    // ignore
  }
}

function dataURLFromFile(file) {
  return new Promise((resolve) => {
    if (!file) {
      resolve(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

// DOM helpers
function $(selector) {
  return document.querySelector(selector);
}

function $all(selector) {
  return Array.from(document.querySelectorAll(selector));
}

// Navigation
function setupNavigation() {
  const navButtons = $all(".nav-link");
  navButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const section = btn.dataset.section;
      navButtons.forEach((b) => b.classList.toggle("active", b === btn));
      $all(".page-section").forEach((s) => {
        s.classList.toggle("hidden", s.id !== `section-${section}`);
      });
    });
  });
}

// Wardrobe rendering
function renderWardrobe() {
  const grid = $("#wardrobe-grid");
  const emptyText = $("#wardrobe-empty-text");

  grid.innerHTML = "";
  if (!wardrobe.length) {
    emptyText.style.display = "block";
    return;
  }
  emptyText.style.display = "none";

  wardrobe.forEach((item, index) => {
    const el = document.createElement("article");
    el.className = "wardrobe-item";
    el.innerHTML = `
      ${item.photo ? `<img src="${item.photo}" alt="${item.name}" />` : ""}
      <span class="badge">${categoryLabels[item.category] || item.category}</span>
      <h4>${item.name}</h4>
      ${
        item.color
          ? `<p><strong>Color / vibe:</strong> ${item.color}</p>`
          : ""
      }
      ${
        item.notes
          ? `<p><strong>Notes:</strong> ${item.notes}</p>`
          : ""
      }
      <div class="wardrobe-item-footer">
        <span>${
          item.createdAt
            ? new Date(item.createdAt).toLocaleDateString()
            : ""
        }</span>
        <button data-index="${index}" type="button">delete</button>
      </div>
    `;
    grid.appendChild(el);
  });

  grid.querySelectorAll("button[data-index]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.index);
      wardrobe.splice(idx, 1);
      saveWardrobe();
      renderWardrobe();
    });
  });
}

async function handleUploadSubmit(e) {
  e.preventDefault();
  const name = $("#item-name").value.trim();
  const category = $("#item-category").value;
  const color = $("#item-color").value.trim();
  const notes = $("#item-notes").value.trim();
  const fileInput = $("#item-photo");
  const file = fileInput.files[0];

  if (!name) return;

  const photo = await dataURLFromFile(file);
  const item = {
    id: Date.now(),
    name,
    category,
    color,
    notes,
    photo,
    createdAt: Date.now(),
  };
  wardrobe.unshift(item);
  saveWardrobe();
  renderWardrobe();

  $("#upload-form").reset();
}

// Outfit matching
function randomFrom(array) {
  if (!array.length) return null;
  const i = Math.floor(Math.random() * array.length);
  return array[i];
}

function handleOccasionSubmit(e) {
  e.preventDefault();
  const occasion = $("#occasion-select").value;
  const wantJacket = $("#include-jacket").checked;
  const wantAccessories = $("#include-accessories").checked;

  const tops = wardrobe.filter((i) => i.category === "top");
  const pants = wardrobe.filter((i) => i.category === "pants");
  const dresses = wardrobe.filter((i) => i.category === "dress");
  const jackets = wardrobe.filter((i) => i.category === "jacket");
  const shoes = wardrobe.filter((i) => i.category === "shoes");
  const accessories = wardrobe.filter((i) => i.category === "accessory");

  const resultEl = $("#outfit-result");
  const piecesEl = document.createElement("div");
  piecesEl.className = "outfit-pieces";

  if (!wardrobe.length) {
    resultEl.classList.remove("hidden");
    resultEl.innerHTML =
      "<h3>No clothes yet</h3><p class='outfit-empty'>Add some items to your wardrobe first, then I can style you.</p>";
    return;
  }

  let pieces = [];
  let explanation = "";

  if (dresses.length && ["party", "date", "formal"].includes(occasion)) {
    const dress = randomFrom(dresses);
    pieces.push({ label: "Main piece", item: dress });
    explanation =
      "Using one of your dresses as the main character for this look.";
  } else if (tops.length && pants.length) {
    const top = randomFrom(tops);
    const pant = randomFrom(pants);
    pieces.push({ label: "Top", item: top }, { label: "Bottom", item: pant });
    explanation =
      "Mixing one of your tops with a matching pant/skirt from your wardrobe.";
  } else if (dresses.length) {
    const dress = randomFrom(dresses);
    pieces.push({ label: "Main piece", item: dress });
    explanation =
      "You don’t have a full set yet, so I picked a dress to keep it easy.";
  } else {
    resultEl.classList.remove("hidden");
    resultEl.innerHTML =
      "<h3>Almost there</h3><p class='outfit-empty'>Add at least a top and a pant/skirt or a dress so I can create a full outfit.</p>";
    return;
  }

  if (wantJacket && jackets.length) {
    pieces.push({ label: "Jacket (optional)", item: randomFrom(jackets) });
  }
  if (shoes.length) {
    pieces.push({ label: "Shoes", item: randomFrom(shoes) });
  }
  if (wantAccessories && accessories.length) {
    pieces.push({
      label: "Accessories",
      item: randomFrom(accessories),
    });
  }

  pieces.forEach(({ label, item }) => {
    const el = document.createElement("div");
    el.className = "outfit-piece";
    el.innerHTML = `
      <div class="outfit-piece-title">${label}</div>
      <div>${item.name}</div>
      ${
        item.color
          ? `<div style="font-size:0.78rem;color:#7a608f;">${item.color}</div>`
          : ""
      }
    `;
    piecesEl.appendChild(el);
  });

  resultEl.innerHTML = `
    <h3>Your outfit ✩</h3>
    <p class="outfit-empty">${explanation}</p>
  `;
  resultEl.appendChild(piecesEl);
  resultEl.classList.remove("hidden");
}

// Auth modal and backend calls
function openAuthModal() {
  $("#auth-modal").classList.remove("hidden");
}

function closeAuthModal() {
  $("#auth-modal").classList.add("hidden");
  $("#auth-error").textContent = "";
}

function setAuthMode(mode) {
  currentAuthMode = mode;
  $all(".modal-tab").forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.authMode === mode);
  });
  const emailInput = $("#auth-email");
  emailInput.required = mode === "register";
  emailInput.closest("label").classList.toggle("hidden", mode !== "register");
  if (mode === "login") {
    $("#auth-submit-btn").textContent = "Log in";
    $("#auth-helper-text").textContent =
      'New here? Switch to "Register" and add your email to create a cute account.';
  } else {
    $("#auth-submit-btn").textContent = "Register";
    $("#auth-helper-text").textContent =
      "Create a simple account with username, email and password.";
  }
}

function updateAuthUI() {
  const statusText = $("#auth-status-text");
  const accountOut = $("#account-logged-out");
  const accountIn = $("#account-logged-in");
  const usernameText = $("#account-username");

  if (currentUser) {
    statusText.textContent = `Logged in as @${currentUser.username}`;
    accountOut.classList.add("hidden");
    accountIn.classList.remove("hidden");
    usernameText.textContent = `Logged in as @${currentUser.username}`;
  } else {
    statusText.textContent = "Not logged in";
    accountOut.classList.remove("hidden");
    accountIn.classList.add("hidden");
  }
}

const USERS_KEY = "starwardrobe:users";
const SESSION_KEY = "starwardrobe:session";

function getUsers() {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY)) || {};
  } catch {
    return {};
  }
}

function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

async function hashPassword(password, salt) {
  const data = new TextEncoder().encode(salt + password);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function handleAuthSubmit(e) {
  e.preventDefault();
  const username = $("#auth-username").value.trim().toLowerCase();
  const email = $("#auth-email").value.trim().toLowerCase();
  const password = $("#auth-password").value;
  const errorEl = $("#auth-error");
  errorEl.textContent = "";
  if (!username || !password) return;

  const users = getUsers();

  if (currentAuthMode === "register") {
    if (!email.includes("@") || !email.includes(".")) {
      errorEl.textContent = "Please enter a valid email address.";
      return;
    }
    if (users[username]) {
      errorEl.textContent = "That username is already taken.";
      return;
    }
    if (Object.values(users).some((u) => u.email === email)) {
      errorEl.textContent = "That email is already registered.";
      return;
    }
    const salt = Math.random().toString(36).slice(2) + Date.now();
    users[username] = { username, email, salt, hash: await hashPassword(password, salt) };
    saveUsers(users);
  } else {
    const user = users[username];
    if (!user || (await hashPassword(password, user.salt)) !== user.hash) {
      errorEl.textContent = "Invalid username or password.";
      return;
    }
  }

  localStorage.setItem(SESSION_KEY, username);
  currentUser = { username };
  loadWardrobe();
  renderWardrobe();
  updateAuthUI();
  closeAuthModal();
  $("#auth-form").reset();
}

function handleLogout() {
  localStorage.removeItem(SESSION_KEY);
  currentUser = null;
  loadWardrobe();
  renderWardrobe();
  updateAuthUI();
}

function checkMe() {
  const name = localStorage.getItem(SESSION_KEY);
  currentUser = name && getUsers()[name] ? { username: name } : null;
  loadWardrobe();
  renderWardrobe();
  updateAuthUI();
}

function setupAuthUI() {
  $("#open-auth-modal").addEventListener("click", openAuthModal);
  $("#open-auth-modal-2").addEventListener("click", openAuthModal);
  $("#auth-modal-close").addEventListener("click", closeAuthModal);
  $("#auth-modal-backdrop").addEventListener("click", closeAuthModal);
  $("#auth-form").addEventListener("submit", handleAuthSubmit);
  $all(".modal-tab").forEach((tab) => {
    tab.addEventListener("click", () => setAuthMode(tab.dataset.authMode));
  });
  $("#logout-btn").addEventListener("click", handleLogout);
}

function setupForms() {
  $("#upload-form").addEventListener("submit", handleUploadSubmit);
  $("#occasion-form").addEventListener("submit", handleOccasionSubmit);
}

window.addEventListener("DOMContentLoaded", () => {
  setupNavigation();
  setupAuthUI();
  setupForms();
  setAuthMode("login");
  checkMe();
});

