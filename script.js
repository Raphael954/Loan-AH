const formatNaira = (value) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(Math.round(value));

const pluraliseMonths = (value) => `${value} ${value === 1 ? "month" : "months"}`;

const navToggle = document.querySelector(".nav-toggle");
const navLinks = document.querySelectorAll(".site-nav a");

navToggle?.addEventListener("click", () => {
  const isOpen = document.body.classList.toggle("nav-open");
  navToggle.setAttribute("aria-expanded", String(isOpen));
});

navLinks.forEach((link) => {
  link.addEventListener("click", () => {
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
  const principal = Number(loanAmount.value);
  const months = Number(loanDuration.value);
  const serviceCharge = principal * 0.025;
  const interest = principal * 0.032 * months;
  const total = principal + serviceCharge + interest;

  loanAmountOutput.textContent = formatNaira(principal);
  loanDurationOutput.textContent = pluraliseMonths(months);
  loanService.textContent = formatNaira(serviceCharge);
  loanTotal.textContent = formatNaira(total);
  loanMonthly.textContent = formatNaira(total / months);
}

const saveAmount = document.getElementById("save-amount");
const saveDuration = document.getElementById("save-duration");
const saveAmountOutput = document.getElementById("save-amount-output");
const saveDurationOutput = document.getElementById("save-duration-output");
const saveGross = document.getElementById("save-gross");
const saveMargin = document.getElementById("save-margin");
const saveNet = document.getElementById("save-net");

function updateSavingsEstimate() {
  const principal = Number(saveAmount.value);
  const months = Number(saveDuration.value);
  const grossInterest = principal * 0.14 * (months / 12);
  const platformMargin = grossInterest * 0.1;
  const customerReturn = principal + grossInterest - platformMargin;

  saveAmountOutput.textContent = formatNaira(principal);
  saveDurationOutput.textContent = pluraliseMonths(months);
  saveGross.textContent = formatNaira(grossInterest);
  saveMargin.textContent = formatNaira(platformMargin);
  saveNet.textContent = formatNaira(customerReturn);
}

[loanAmount, loanDuration].forEach((input) => input?.addEventListener("input", updateLoanEstimate));
[saveAmount, saveDuration].forEach((input) => input?.addEventListener("input", updateSavingsEstimate));

updateLoanEstimate();
updateSavingsEstimate();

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

// Agent banking POS demo interactions
const posServices = document.querySelectorAll(".pos-service");
const posTitle = document.getElementById("pos-form-title");
const posKicker = document.getElementById("pos-form-kicker");
const posSubmit = document.getElementById("pos-submit");
const posNetworkLabel = document.getElementById("pos-network-label");
const posNetwork = document.getElementById("pos-network");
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

function showPosToast(message) {
  document.querySelector(".pos-toast")?.remove();
  const toast = document.createElement("div");
  toast.className = "pos-toast";
  toast.textContent = message;
  document.body.appendChild(toast);
  window.setTimeout(() => toast.remove(), 3000);
}

function setPosService(service) {
  selectedPosService = service;
  const copy = posServiceCopy[service];
  posServices.forEach((button) => {
    const selected = button.dataset.posService === service;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-selected", String(selected));
  });
  posKicker.textContent = copy.kicker;
  posTitle.textContent = copy.title;
  posSubmit.textContent = copy.button;
  posNetworkLabel.textContent = copy.network;
  posCustomer.previousElementSibling.textContent = copy.customer;
  posAmount.closest(".pos-amount-wrap").style.display = copy.amount ? "flex" : "none";
  posAmount.value = "";
}

posServices.forEach((button) => button.addEventListener("click", () => setPosService(button.dataset.posService)));

posForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  const copy = posServiceCopy[selectedPosService];
  const customer = posCustomer.value.trim();
  const amount = Number(posAmount.value);

  if (!customer) {
    showPosToast("Enter the customer's phone or account number.");
    posCustomer.focus();
    return;
  }

  if (copy.amount && (!amount || amount < 100)) {
    showPosToast("Enter a valid transaction amount of at least ₦100.");
    posAmount.focus();
    return;
  }

  if (selectedPosService === "balance") {
    showPosToast("Demo balance enquiry completed successfully.");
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
  posTodayTotal.textContent = formatNaira(posTotal);
  posTxCount.textContent = String(posCount);
  posCommission.textContent = formatNaira(posComm);
  posBalance.textContent = formatNaira(Math.max(0, 185000 + (selectedPosService === "deposit" ? amount : -amount)));

  showPosToast(`${copy.title} recorded in demo mode.`);
  posForm.reset();
});

posClearHistory?.addEventListener("click", () => {
  if (posHistory) posHistory.innerHTML = '<p class="disclaimer">Demo transaction history cleared.</p>';
});
