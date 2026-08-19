const formatNaira = (value) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(Math.round(value));

const pluraliseMonths = (value) => `${value} ${value === 1 ? "month" : "months"}`;

const navToggle = document.querySelector(".nav-toggle");
const navLinks = document.querySelectorAll(".site-nav a");
const ACCOUNT_STORAGE_KEY = "loan-ah-user";

function getStoredUser() {
  try {
    const value = localStorage.getItem(ACCOUNT_STORAGE_KEY);
    return value ? JSON.parse(value) : null;
  } catch (error) {
    return null;
  }
}

function saveStoredUser(user) {
  if (!user) {
    localStorage.removeItem(ACCOUNT_STORAGE_KEY);
    return;
  }

  localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(user));
}

function syncAuthState(user) {
  if (!user) {
    saveStoredUser(null);
    if (window.location.pathname.endsWith("/admin.html")) {
      window.location.href = "/index.html";
    }
    return;
  }

  saveStoredUser(user);
}

function createAccountMenu(user) {
  const accountButton = document.querySelector(".nav-cta");
  if (!accountButton) return;

  const storedUser = user || getStoredUser();
  if (!storedUser) {
    accountButton.href = "auth.html";
    accountButton.textContent = "Open account";
    accountButton.classList.remove("nav-profile-button");
    return;
  }

  const fullName = storedUser.full_name || storedUser.username || "Account";
  const firstName = fullName.split(" ")[0] || "Account";
  const isAdmin = String(storedUser.access_level || "").toLowerCase() === "admin";

  accountButton.href = "#";
  accountButton.classList.add("nav-profile-button");
  accountButton.setAttribute("aria-expanded", "false");
  accountButton.setAttribute("aria-haspopup", "true");
  accountButton.innerHTML = `
    <span class="nav-user-icon" aria-hidden="true">👤</span>
    <span class="nav-user-name">${firstName}</span>
    <span class="nav-caret" aria-hidden="true">▾</span>
  `;

  let dropdown = document.querySelector(".nav-profile-menu");
  if (!dropdown) {
    dropdown = document.createElement("div");
    dropdown.className = "nav-profile-menu";
    accountButton.parentElement.appendChild(dropdown);
  }

  const adminEntry = isAdmin
    ? '<a href="admin.html" class="nav-menu-link">Admin section</a>'
    : "";

  dropdown.innerHTML = `
    <div class="nav-menu-header">
      <strong>${fullName}</strong>
      <small>${isAdmin ? "Admin access" : "Member access"}</small>
    </div>
    ${adminEntry}
    <button type="button" class="nav-menu-link logout-link">Log out</button>
  `;

  accountButton.addEventListener("click", (event) => {
    event.preventDefault();
    dropdown.classList.toggle("open");
    accountButton.setAttribute("aria-expanded", String(dropdown.classList.contains("open")));
  });

  dropdown.querySelector(".logout-link")?.addEventListener("click", async () => {
    try {
      await fetch("/api/logout", { method: "POST" });
    } catch (error) {
    }

    localStorage.removeItem(ACCOUNT_STORAGE_KEY);
    dropdown.classList.remove("open");
    createAccountMenu(null);
    showToast("You have been logged out.");
  });

  document.addEventListener("click", (event) => {
    if (!accountButton.contains(event.target) && !dropdown.contains(event.target)) {
      dropdown.classList.remove("open");
      accountButton.setAttribute("aria-expanded", "false");
    }
  }, { once: false });
}

function renderAccountNav() {
  const storedUser = getStoredUser();
  createAccountMenu(storedUser);
}

navToggle?.addEventListener("click", () => {
  const isOpen = document.body.classList.toggle("nav-open");
  navToggle.setAttribute("aria-expanded", String(isOpen));
});

navLinks.forEach((link) => {
  link.addEventListener("click", () => {
    if (link.classList.contains("nav-profile-button")) return;
    document.body.classList.remove("nav-open");
    navToggle?.setAttribute("aria-expanded", "false");
  });
});

const modeButtons = document.querySelectorAll(".mode-button");
const calculators = document.querySelectorAll(".calculator");

modeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const selectedMode = button.dataset.mode;

    modeButtons.forEach((item) => {
      const isSelected = item === button;
      item.classList.toggle("active", isSelected);
      item.setAttribute("aria-selected", String(isSelected));
    });

    calculators.forEach((calculator) => {
      calculator.classList.toggle("active", calculator.dataset.calculator === selectedMode);
    });
  });
});

const loanAmount = document.getElementById("loan-amount");
const loanDuration = document.getElementById("loan-duration");
const loanAmountOutput = document.getElementById("loan-amount-output");
const loanDurationOutput = document.getElementById("loan-duration-output");
const loanTotal = document.getElementById("loan-total");
const loanService = document.getElementById("loan-service");
const loanMonthly = document.getElementById("loan-monthly");

function updateLoanEstimate() {
  const principal = Number(loanAmount?.value || 0);
  const months = Number(loanDuration?.value || 0);
  const serviceCharge = principal * 0.025;
  const interest = principal * 0.032 * months;
  const total = principal + serviceCharge + interest;

  if (loanAmountOutput) loanAmountOutput.textContent = formatNaira(principal);
  if (loanDurationOutput) loanDurationOutput.textContent = pluraliseMonths(months);
  if (loanService) loanService.textContent = formatNaira(serviceCharge);
  if (loanTotal) loanTotal.textContent = formatNaira(total);
  if (loanMonthly) loanMonthly.textContent = formatNaira(total / months || 0);
}

const saveAmount = document.getElementById("save-amount");
const saveDuration = document.getElementById("save-duration");
const saveAmountOutput = document.getElementById("save-amount-output");
const saveDurationOutput = document.getElementById("save-duration-output");
const saveGross = document.getElementById("save-gross");
const saveMargin = document.getElementById("save-margin");
const saveNet = document.getElementById("save-net");

function updateSavingsEstimate() {
  const principal = Number(saveAmount?.value || 0);
  const months = Number(saveDuration?.value || 0);
  const grossInterest = principal * 0.14 * (months / 12);
  const platformMargin = grossInterest * 0.1;
  const customerReturn = principal + grossInterest - platformMargin;

  if (saveAmountOutput) saveAmountOutput.textContent = formatNaira(principal);
  if (saveDurationOutput) saveDurationOutput.textContent = pluraliseMonths(months);
  if (saveGross) saveGross.textContent = formatNaira(grossInterest);
  if (saveMargin) saveMargin.textContent = formatNaira(platformMargin);
  if (saveNet) saveNet.textContent = formatNaira(customerReturn);
}

const saveAmountPage = document.getElementById("save-amount-page");
const saveDurationPage = document.getElementById("save-duration-page");
const saveAmountPageOutput = document.getElementById("save-amount-page-output");
const saveDurationPageOutput = document.getElementById("save-duration-page-output");
const saveGrossPage = document.getElementById("save-gross-page");
const saveMarginPage = document.getElementById("save-margin-page");
const saveNetPage = document.getElementById("save-net-page");

function updateSavingsPageEstimate() {
  if (!saveAmountPage || !saveDurationPage) return;

  const principal = Number(saveAmountPage.value);
  const months = Number(saveDurationPage.value);
  const grossInterest = principal * 0.14 * (months / 12);
  const platformMargin = grossInterest * 0.1;
  const customerReturn = principal + grossInterest - platformMargin;

  if (saveAmountPageOutput) saveAmountPageOutput.textContent = formatNaira(principal);
  if (saveDurationPageOutput) saveDurationPageOutput.textContent = pluraliseMonths(months);
  if (saveGrossPage) saveGrossPage.textContent = formatNaira(grossInterest);
  if (saveMarginPage) saveMarginPage.textContent = formatNaira(platformMargin);
  if (saveNetPage) saveNetPage.textContent = formatNaira(customerReturn);
}

[loanAmount, loanDuration].forEach((input) => input?.addEventListener("input", updateLoanEstimate));
[saveAmount, saveDuration].forEach((input) => input?.addEventListener("input", updateSavingsEstimate));
[saveAmountPage, saveDurationPage].forEach((input) => input?.addEventListener("input", updateSavingsPageEstimate));

updateLoanEstimate();
updateSavingsEstimate();
updateSavingsPageEstimate();

const tabButtons = document.querySelectorAll(".tab-button");
const tabPanels = document.querySelectorAll(".tab-panel");

tabButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const selectedPlan = button.dataset.plan;

    tabButtons.forEach((item) => {
      const isSelected = item === button;
      item.classList.toggle("active", isSelected);
      item.setAttribute("aria-selected", String(isSelected));
    });

    tabPanels.forEach((panel) => {
      panel.classList.toggle("active", panel.dataset.panel === selectedPlan);
    });
  });
});

const authButtons = document.querySelectorAll(".auth-toggle");
const authPanels = document.querySelectorAll(".auth-panel-form");

authButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const selectedMode = button.dataset.auth;

    authButtons.forEach((item) => {
      const isSelected = item === button;
      item.classList.toggle("active", isSelected);
    });

    authPanels.forEach((panel) => {
      const isVisible = panel.id === `${selectedMode}-panel`;
      panel.classList.toggle("active", isVisible);
    });
  });
});

const registerForm = document.getElementById("register-form");
const loginForm = document.getElementById("login-form");

document.querySelectorAll("[data-password-toggle]").forEach((toggle) => {
  toggle.addEventListener("change", () => {
    const passwordInput = document.getElementById(toggle.dataset.passwordToggle);
    if (passwordInput) {
      passwordInput.type = toggle.checked ? "text" : "password";
    }
  });
});

registerForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const payload = {
    fullName: document.getElementById("register-full-name")?.value.trim(),
    username: document.getElementById("register-username")?.value.trim(),
    phoneNumber: document.getElementById("register-phone")?.value.trim(),
    emailAddress: document.getElementById("register-email")?.value.trim(),
    dateOfBirth: document.getElementById("register-dob")?.value,
    password: document.getElementById("register-password")?.value,
  };

  if (!payload.fullName || !payload.username || !payload.phoneNumber || !payload.emailAddress || !payload.dateOfBirth || !payload.password) {
    showToast("Please complete all registration fields.");
    return;
  }

  try {
    const response = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "Registration failed.");
    }

    showToast("Registration successful. You can now log in.");
    registerForm.reset();
    document.querySelector(".auth-toggle[data-auth='login']")?.click();
  } catch (error) {
    showToast(error.message || "Registration failed.");
  }
});

loginForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const payload = {
    identifier: document.getElementById("login-identifier")?.value.trim(),
    password: document.getElementById("login-password")?.value,
  };

  if (!payload.identifier || !payload.password) {
    showToast("Please provide your full name or phone number and password.");
    return;
  }

  try {
    const response = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "Login failed.");
    }

    syncAuthState(result.user);
    renderAccountNav();
    showToast(`Welcome back, ${result.user.full_name}.`);
    loginForm.reset();
    window.location.href = "/index.html";
  } catch (error) {
    showToast(error.message || "Login failed.");
  }
});

renderAccountNav();

if (document.getElementById("admin-data-table")) {
  const adminTable = document.getElementById("admin-data-table");
  const adminTableBody = document.getElementById("admin-table-body");
  const contactTableBody = document.getElementById("admin-contact-body");

  async function loadAdminData() {
    const storedUser = getStoredUser();
    if (!storedUser || String(storedUser.access_level || "").toLowerCase() !== "admin") {
      window.location.href = "/auth.html";
      return;
    }

    try {
      const response = await fetch("/api/admin-data", {
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Unable to load admin data.");
      }

      if (adminTableBody) {
        adminTableBody.innerHTML = (result.users || [])
          .map(
            (user) => `
              <tr>
                <td>${user.id}</td>
                <td>${user.full_name}</td>
                <td>${user.username}</td>
                <td>${user.phone_number}</td>
                <td>${user.email_address}</td>
                <td>${user.access_level}</td>
              </tr>
            `
          )
          .join("");
      }

      if (contactTableBody) {
        contactTableBody.innerHTML = (result.contactMessages || [])
          .map(
            (message) => `
              <tr>
                <td>${message.id}</td>
                <td>${message.contact_name}</td>
                <td>${message.phone_number || "-"}</td>
                <td>${message.email_address || "-"}</td>
                <td>${message.preferred_channel}</td>
                <td>${message.message.slice(0, 90)}${message.message.length > 90 ? "…" : ""}</td>
              </tr>
            `
          )
          .join("");
      }

      if (adminTable) {
        adminTable.hidden = false;
      }
    } catch (error) {
      showToast(error.message || "Unable to load admin data.");
    }
  }

  loadAdminData();
}

const contactChannelButtons = document.querySelectorAll(".choice-button");
let selectedChannel = "email";

contactChannelButtons.forEach((button) => {
  button.addEventListener("click", () => {
    selectedChannel = button.dataset.contactChannel;
    contactChannelButtons.forEach((item) => item.classList.toggle("active", item === button));
  });
});

const contactForm = document.getElementById("contact-form");
let contactConfig = null;

async function getContactConfig() {
  if (contactConfig) return contactConfig;

  try {
    const response = await fetch("/api/contact-config");
    if (!response.ok) return null;
    contactConfig = await response.json();
    return contactConfig;
  } catch (error) {
    return null;
  }
}

function showToast(message) {
  document.querySelector(".pos-toast")?.remove();
  const toast = document.createElement("div");
  toast.className = "pos-toast";
  toast.textContent = message;
  document.body.appendChild(toast);
  window.setTimeout(() => toast.remove(), 3000);
}

contactForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = document.getElementById("contact-name").value.trim();
  const phone = document.getElementById("contact-phone").value.trim();
  const email = document.getElementById("contact-email").value.trim();
  const message = document.getElementById("contact-message").value.trim();

  if (!name || !message) {
    showToast("Please provide your name and message.");
    return;
  }

  try {
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        phone,
        email,
        message,
        channel: selectedChannel,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Unable to send message.");
    }

    if (selectedChannel === "email") {
      const config = await getContactConfig();
      if (!config?.emailJsPublicKey || !config.emailJsServiceId || !config.emailJsTemplateId) {
        throw new Error("Email service is not configured yet. Please try again later.");
      }

      if (!window.emailjs) {
        throw new Error("Email service is unavailable. Please try again later.");
      }

      window.emailjs.init({ publicKey: config.emailJsPublicKey });
      await window.emailjs.send(config.emailJsServiceId, config.emailJsTemplateId, {
        contact_name: name,
        contact_phone: phone || "Not provided",
        contact_email: email || "Not provided",
        message,
        preferred_channel: selectedChannel,
        reply_to: email || undefined,
        to_email: config.emailAddress,
      });

      showToast("Message sent successfully. Our team will get back to you soon.");
    } else if (result.redirect?.href) {
      window.open(result.redirect.href, "_blank", "noopener,noreferrer");
      showToast("Your message is ready in WhatsApp.");
    }

    contactForm.reset();
  } catch (error) {
    showToast(error?.text || error.message || "Unable to send message.");
  }
});

const posServices = document.querySelectorAll(".pos-service");
const posTitle = document.getElementById("pos-form-title");
const posKicker = document.getElementById("pos-form-kicker");
const posSubmit = document.getElementById("pos-submit");
const posNetworkLabel = document.getElementById("pos-network-label");
const posCustomer = document.getElementById("pos-customer");
const posAmount = document.getElementById("pos-amount");
const posForm = document.getElementById("pos-form");
const posHistory = document.getElementById("pos-history");
const posTodayTotal = document.getElementById("pos-today-total");
const posTxCount = document.getElementById("pos-tx-count");
const posCommission = document.getElementById("pos-commission");
const posBalance = document.getElementById("pos-balance");
const posClearHistory = document.getElementById("pos-clear-history");

const posServiceCopy = {
  withdrawal: { kicker: "Cash withdrawal", title: "Withdraw cash", button: "Continue withdrawal", network: "Network / bank", customer: "Customer phone number", amount: true },
  deposit: { kicker: "Cash deposit", title: "Deposit cash", button: "Continue deposit", network: "Destination bank / wallet", customer: "Customer phone number", amount: true },
  transfer: { kicker: "Funds transfer", title: "Transfer funds", button: "Continue transfer", network: "Destination bank", customer: "Account / phone number", amount: true },
  airtime: { kicker: "Airtime purchase", title: "Buy airtime", button: "Continue airtime", network: "Network", customer: "Customer phone number", amount: true },
  data: { kicker: "Data purchase", title: "Buy data", button: "Continue data purchase", network: "Network / plan", customer: "Customer phone number", amount: true },
  balance: { kicker: "Balance enquiry", title: "Check balance", button: "Check balance", network: "Network / bank", customer: "Customer phone number", amount: false },
};

let selectedPosService = "withdrawal";
let posTotal = 94500;
let posCount = 18;
let posComm = 3120;

function setPosService(service) {
  selectedPosService = service;
  const copy = posServiceCopy[service];
  posServices.forEach((button) => {
    const selected = button.dataset.posService === service;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-selected", String(selected));
  });
  if (posKicker) posKicker.textContent = copy.kicker;
  if (posTitle) posTitle.textContent = copy.title;
  if (posSubmit) posSubmit.textContent = copy.button;
  if (posNetworkLabel) posNetworkLabel.textContent = copy.network;
  if (posCustomer && posCustomer.previousElementSibling) posCustomer.previousElementSibling.textContent = copy.customer;
  if (posAmount && posAmount.closest(".pos-amount-wrap")) {
    posAmount.closest(".pos-amount-wrap").style.display = copy.amount ? "block" : "none";
  }
  if (posAmount) posAmount.value = "";
}

posServices.forEach((button) => button.addEventListener("click", () => setPosService(button.dataset.posService)));

posForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  const copy = posServiceCopy[selectedPosService];
  const customer = posCustomer.value.trim();
  const amount = Number(posAmount.value);

  if (!customer) {
    showToast("Enter the customer's phone or account number.");
    posCustomer.focus();
    return;
  }

  if (copy.amount && (!amount || amount < 100)) {
    showToast("Enter a valid transaction amount of at least ₦100.");
    posAmount.focus();
    return;
  }

  if (selectedPosService === "balance") {
    showToast("Balance enquiry completed successfully.");
    return;
  }

  const maskedCustomer = customer.length > 7 ? `${customer.slice(0, 4)}•••${customer.slice(-4)}` : customer;
  const row = document.createElement("div");
  row.className = "pos-history-row";
  row.innerHTML = `<span class="status-dot ${selectedPosService === "withdrawal" ? "debit" : "credit"}"></span><div><strong>${copy.kicker.replace("Cash ", "")}</strong><small>${maskedCustomer} · Just now</small></div><b>${formatNaira(amount)}</b>`;
  posHistory?.prepend(row);

  posTotal += amount;
  posCount += 1;
  posComm += Math.max(20, Math.round(amount * 0.01));
  if (posTodayTotal) posTodayTotal.textContent = formatNaira(posTotal);
  if (posTxCount) posTxCount.textContent = String(posCount);
  if (posCommission) posCommission.textContent = formatNaira(posComm);
  if (posBalance) posBalance.textContent = formatNaira(Math.max(0, 185000 + (selectedPosService === "deposit" ? amount : -amount)));

  showToast(`${copy.title} added to the transaction record.`);
  posForm.reset();
});

posClearHistory?.addEventListener("click", () => {
  if (posHistory) posHistory.innerHTML = '<p class="disclaimer">Transaction activity cleared from this workstation.</p>';
});

async function preloadContactConfig() {
  const config = await getContactConfig();
  if (!config) return;

  const activeButton = document.querySelector(`.choice-button[data-contact-channel="${selectedChannel}"]`);
  if (activeButton) activeButton.classList.add("active");
}

preloadContactConfig();
