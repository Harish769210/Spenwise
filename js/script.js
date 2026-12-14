const STORAGE_KEYS = { expenses: "spendwise_expenses", groups: "spendwise_groups", budget: "spendwise_budget" };
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
let expenses = read(STORAGE_KEYS.expenses, []);
let groups = read(STORAGE_KEYS.groups, []);
let budget = Number(read(STORAGE_KEYS.budget, 15000));
const money = value => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value);
const $ = selector => document.querySelector(selector);

function saveData() {
  localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(expenses));
  localStorage.setItem(STORAGE_KEYS.groups, JSON.stringify(groups));
  localStorage.setItem(STORAGE_KEYS.budget, JSON.stringify(budget));
}
function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2400);
}
function showPage(page) {
  document.querySelectorAll(".page").forEach(section => section.classList.toggle("active", section.id === `page-${page}`));
  document.querySelectorAll(".nav-link").forEach(button => button.classList.toggle("active", button.dataset.page === page));
  const titles = { dashboard: "Dashboard", expenses: "My expenses", split: "Split money", groups: "My groups" };
  $("#pageTitle").textContent = titles[page] || "Dashboard";
  $("#sidebar").classList.remove("open");
  if (page === "dashboard") renderDashboard();
  if (page === "expenses") renderExpenses();
  if (page === "groups") renderGroups();
}
document.addEventListener("click", event => {
  const pageButton = event.target.closest("[data-page]");
  if (pageButton) showPage(pageButton.dataset.page);
  if (event.target.closest("[data-open-expense]")) openExpenseModal();
});

function openExpenseModal() {
  $("#expenseDate").value = new Date().toISOString().slice(0, 10);
  $("#expenseModal").classList.add("open");
  $("#expenseModal").setAttribute("aria-hidden", "false");
  $("#expenseName").focus();
}
function closeExpenseModal() {
  $("#expenseModal").classList.remove("open");
  $("#expenseModal").setAttribute("aria-hidden", "true");
}
$("#closeModal").addEventListener("click", closeExpenseModal);
$("#expenseModal").addEventListener("click", event => { if (event.target.id === "expenseModal") closeExpenseModal(); });
$("#menuToggle").addEventListener("click", () => $("#sidebar").classList.toggle("open"));

$("#expenseForm").addEventListener("submit", event => {
  event.preventDefault();
  const expense = {
    id: Date.now(),
    name: $("#expenseName").value.trim(),
    amount: Number($("#expenseAmount").value),
    category: $("#expenseCategory").value,
    date: $("#expenseDate").value
  };
  if (!expense.name || !Number.isFinite(expense.amount) || expense.amount <= 0 || !expense.date) {
    showToast("Please enter valid expense details."); return;
  }
  expenses.unshift(expense);
  saveData();
  event.target.reset();
  closeExpenseModal();
  renderDashboard();
  showToast("Expense added successfully!");
});

function currentMonthExpenses() {
  const now = new Date();
  return expenses.filter(item => {
    const date = new Date(`${item.date}T00:00:00`);
    return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
  });
}
function renderDashboard() {
  const monthItems = currentMonthExpenses();
  const total = monthItems.reduce((sum, item) => sum + item.amount, 0);
  $("#dashTotal").textContent = money(total);
  $("#dashBudget").textContent = money(budget);
  $("#dashRemaining").textContent = money(budget - total);
  $("#dashRemaining").style.color = total > budget ? "#d75a5a" : "#16a779";
  $("#budgetMessage").textContent = total > budget ? "You have exceeded your budget" : "You’re within your budget";
  const categoryTotals = {};
  monthItems.forEach(item => categoryTotals[item.category] = (categoryTotals[item.category] || 0) + item.amount);
  const sorted = Object.entries(categoryTotals).sort((a,b) => b[1]-a[1]);
  $("#categoryOverview").innerHTML = sorted.length ? sorted.map(([name, amount]) => `
    <div class="category-item"><span class="category-name">${escapeHTML(name)}</span><div class="progress-track"><div class="progress-fill" style="width:${total ? amount/total*100 : 0}%"></div></div><span class="category-amount">${money(amount)}</span></div>`).join("") : '<div class="empty-state">Add an expense to see your spending breakdown.</div>';
  const recent = expenses.slice(0, 5);
  $("#recentTable").innerHTML = recent.length ? recent.map(item => expenseRow(item, false)).join("") : '<tr><td colspan="4" class="empty-state">No expenses yet. Add your first expense!</td></tr>';
}
function expenseRow(item, withDelete) {
  return `<tr><td class="expense-title">${escapeHTML(item.name)}</td><td><span class="category-chip">${escapeHTML(item.category)}</span></td><td>${formatDate(item.date)}</td><td class="align-right">${money(item.amount)}</td>${withDelete ? `<td><button class="delete-button" data-delete="${item.id}">Delete</button></td>` : ""}</tr>`;
}
function formatDate(date) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
}
function renderExpenses() {
  const search = $("#expenseSearch").value.toLowerCase();
  const category = $("#categoryFilter").value;
  const filtered = expenses.filter(item => item.name.toLowerCase().includes(search) && (category === "all" || item.category === category));
  $("#expensesTable").innerHTML = filtered.length ? filtered.map(item => expenseRow(item, true)).join("") : '<tr><td colspan="5" class="empty-state">No matching expenses found.</td></tr>';
}
$("#expenseSearch").addEventListener("input", renderExpenses);
$("#categoryFilter").addEventListener("change", renderExpenses);
$("#expensesTable").addEventListener("click", event => {
  const button = event.target.closest("[data-delete]");
  if (!button) return;
  expenses = expenses.filter(item => item.id !== Number(button.dataset.delete));
  saveData(); renderExpenses(); renderDashboard(); showToast("Expense deleted.");
});

$("#friendNames").addEventListener("input", updatePayerOptions);
function updatePayerOptions() {
  const names = [...new Set($("#friendNames").value.split(",").map(name => name.trim()).filter(Boolean))];
  const previous = $("#paidBy").value;
  $("#paidBy").innerHTML = names.length ? names.map(name => `<option value="${escapeHTML(name)}">${escapeHTML(name)}</option>`).join("") : '<option value="">Add names first</option>';
  if (names.includes(previous)) $("#paidBy").value = previous;
}
$("#splitForm").addEventListener("submit", event => {
  event.preventDefault();
  const title = $("#billTitle").value.trim();
  const amount = Number($("#billAmount").value);
  const names = [...new Set($("#friendNames").value.split(",").map(name => name.trim()).filter(Boolean))];
  const paidBy = $("#paidBy").value;
  if (!title || !Number.isFinite(amount) || amount <= 0 || names.length < 2 || !names.includes(paidBy)) {
    showToast("Enter a bill and at least two different people."); return;
  }
  const share = amount / names.length;
  const others = names.filter(name => name !== paidBy);
  const group = { id: Date.now(), title, amount, names, paidBy, share, date: new Date().toISOString() };
  groups.unshift(group); saveData();
  $("#splitResult").innerHTML = `<div class="result-illustration">✓</div><p class="eyebrow">EQUAL SPLIT COMPLETE</p><h3>${escapeHTML(title)}</h3><div class="result-total">${money(amount)}</div><p style="font-size:11px;color:#8792a3">Each person’s share (${names.length} people)</p><div class="settlement-list"><div class="settlement-row"><span>Paid by ${escapeHTML(paidBy)}</span><strong>${money(share)} share</strong></div>${others.map(name => `<div class="settlement-row"><span>${escapeHTML(name)} → ${escapeHTML(paidBy)}</span><strong>${money(share)}</strong></div>`).join("")}</div><p style="font-size:10px;color:#9aa3b2;margin-top:15px">Amounts may differ by a few paise due to rounding.</p>`;
  renderGroups(); showToast("Your bill has been split!");
});
function renderGroups() {
  $("#groupsList").innerHTML = groups.length ? groups.map(group => `<article class="panel group-card"><span class="soft-tag">${new Date(group.date).toLocaleDateString("en-IN")}</span><h3 style="margin-top:14px">${escapeHTML(group.title)}</h3><p>${group.names.map(escapeHTML).join(" · ")}</p><strong>${money(group.amount)}</strong><p>${money(group.share)} per person · Paid by ${escapeHTML(group.paidBy)}</p></article>`).join("") : '<div class="panel empty-state">Your shared bill history will appear here after you calculate a split.</div>';
}
$("#currentMonth").textContent = new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" });
$("#todayLabel").textContent = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }).toUpperCase();
renderDashboard();
// EDIT MONTHLY BUDGET

$("#editBudgetBtn").addEventListener("click", function () {

    const newBudget = prompt(
        "Enter your monthly budget (₹):",
        budget
    );

    if (newBudget === null) {
        return;
    }

    const amount = Number(newBudget);

    if (newBudget.trim() === "" || !Number.isFinite(amount) || amount <= 0) {
        showToast("Please enter a valid budget!");
        return;
    }

    budget = amount;

    saveData();

    renderDashboard();

    showToast("Monthly budget updated successfully!");
});