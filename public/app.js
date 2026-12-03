const page = document.body.dataset.page;
const statusMessage = document.querySelector("#status");
const tokenKey = "rabloProductsToken";

function showMessage(element, message, isError = false) {
  element.textContent = message;
  element.dataset.error = String(isError);
}

async function apiRequest(path, { method = "GET", body, protectedRoute = false } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (protectedRoute) {
    const token = sessionStorage.getItem(tokenKey);
    if (token) {
      headers.Authorization = "Bearer " + token;
    }
  }

  const response = await fetch("/api" + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (!response.headers.get("Content-Type")?.includes("application/json")) {
    throw new Error("The API is unavailable. Try again later.");
  }
  const payload = await response.json();
  if (!response.ok) {
    if (protectedRoute && response.status === 401) {
      sessionStorage.removeItem(tokenKey);
    }
    const details = payload.error?.details ?? [];
    let errorText = payload.message;
    for (const issue of details) {
      errorText += " " + issue.field + ": " + issue.message;
    }
    throw new Error(errorText);
  }
  return payload;
}

function setupAuth() {
  const form = document.querySelector("#auth-form");
  const submit = form.querySelector("button");
  const isSignup = page === "signup";
  const emailField = form.elements.email;
  if (!isSignup && new URLSearchParams(location.search).get("registered") === "1") {
    showMessage(statusMessage, "Account created. Log in to continue.");
  }
  emailField.addEventListener("input", () => emailField.setCustomValidity(""));
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = emailField.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      emailField.setCustomValidity("Enter an email address with a full domain.");
      emailField.reportValidity();
      return;
    }

    submit.disabled = true;
    showMessage(statusMessage, "");
    try {
      const credentials = { email, password: form.elements.password.value };
      const payload = await apiRequest("/auth/" + page, { method: "POST", body: credentials });
      if (isSignup) {
        location.assign("/login.html?registered=1");
      } else {
        sessionStorage.setItem(tokenKey, payload.data.token);
        location.assign("/?signedIn=1");
      }
    } catch (error) {
      showMessage(statusMessage, error.message, true);
    } finally {
      submit.disabled = false;
    }
  });
}

function setupCatalog() {
  const filters = document.querySelector("#filters");
  const threshold = filters.elements.threshold;
  const productList = document.querySelector("#products");
  const listStatus = document.querySelector("#list-status");
  const logout = document.querySelector("#logout");
  const editor = document.querySelector("#editor");
  const form = document.querySelector("#product-form");
  const formStatus = document.querySelector("#product-status");
  const save = document.querySelector("#save-product");
  const cancel = document.querySelector("#cancel-edit");
  const editorTitle = document.querySelector("#editor-title");
  const fields = form.elements;
  let editingId = null;
  let currentFilter = "/products";
  let latestRequest = 0;

  function updateAuthControls() {
    const signedIn = Boolean(sessionStorage.getItem(tokenKey));
    for (const link of document.querySelectorAll("[data-guest]")) {
      link.hidden = signedIn;
    }
    document.querySelector("#guest-note").hidden = signedIn;
    logout.hidden = !signedIn;
    editor.hidden = !signedIn;
    for (const actions of productList.querySelectorAll(".actions")) {
      actions.hidden = !signedIn;
    }
  }

  function resetEditor() {
    editingId = null;
    form.reset();
    fields.createdAt.value = new Date().toISOString().slice(0, 23);
    editorTitle.textContent = "Add a product";
    save.textContent = "Add product";
    cancel.hidden = true;
    showMessage(formStatus, "");
  }

  function beginEdit(product) {
    resetEditor();
    editingId = product.id;
    fields.productId.value = product.productId;
    fields.name.value = product.name;
    fields.company.value = product.company;
    fields.price.value = product.price;
    fields.rating.value = product.rating ?? "";
    fields.createdAt.value = product.createdAt.slice(0, 23);
    fields.featured.checked = product.featured;
    editorTitle.textContent = "Edit a product";
    save.textContent = "Save changes";
    cancel.hidden = false;
    fields.productId.focus();
  }

  async function deleteProduct(product, button) {
    if (!window.confirm("Delete " + product.name + "?")) {
      return;
    }
    button.disabled = true;
    try {
      const payload = await apiRequest("/products/" + product.id, {
        method: "DELETE",
        protectedRoute: true
      });
      if (editingId === product.id) {
        resetEditor();
      }
      showMessage(listStatus, payload.message);
      await loadProducts(payload.message);
    } catch (error) {
      updateAuthControls();
      showMessage(listStatus, error.message, true);
    } finally {
      button.disabled = false;
    }
  }

  function renderProduct(product) {
    const row = document.createElement("li");
    const title = document.createElement("h3");
    title.textContent = product.name;
    row.append(title);

    const productDetails = [
      product.company + " · " + product.productId,
      "Price " + product.price.toLocaleString(),
      "Rating " + (product.rating === undefined ? "unrated" : product.rating + " / 5"),
      "Created " + product.createdAt.slice(0, 10)
    ];
    if (product.featured) {
      productDetails.push("Featured");
    }
    for (const detail of productDetails) {
      const paragraph = document.createElement("p");
      paragraph.textContent = detail;
      row.append(paragraph);
    }

    const actions = document.createElement("div");
    actions.className = "actions";
    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.textContent = "Edit";
    editButton.className = "secondary";
    editButton.addEventListener("click", () => beginEdit(product));
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "Delete";
    deleteButton.className = "secondary";
    deleteButton.addEventListener("click", () => deleteProduct(product, deleteButton));
    actions.append(editButton, deleteButton);
    row.append(actions);
    return row;
  }

  async function loadProducts(successMessage = "") {
    const requestNumber = ++latestRequest;
    showMessage(listStatus, "Loading products…");
    try {
      const payload = await apiRequest(currentFilter);
      if (requestNumber !== latestRequest) {
        return;
      }
      productList.replaceChildren();
      for (const product of payload.data) {
        productList.append(renderProduct(product));
      }
      updateAuthControls();
      let listMessage = successMessage;
      if (payload.data.length === 0) {
        listMessage = (successMessage + " No products match this filter.").trim();
      }
      showMessage(listStatus, listMessage);
    } catch (error) {
      if (requestNumber === latestRequest) {
        productList.replaceChildren();
        showMessage(listStatus, error.message, true);
      }
    }
  }

  filters.elements.kind.addEventListener("change", () => {
    const kind = filters.elements.kind.value;
    const needsThreshold = kind === "price" || kind === "rating";
    document.querySelector("#threshold-label").hidden = !needsThreshold;
    threshold.disabled = !needsThreshold;
    threshold.required = needsThreshold;
    if (kind === "rating") {
      threshold.max = "5";
    } else {
      threshold.removeAttribute("max");
    }
  });

  filters.addEventListener("submit", (event) => {
    event.preventDefault();
    const kind = filters.elements.kind.value;
    currentFilter = "/products";
    if (kind === "featured") {
      currentFilter += "/featured";
    } else if (kind === "price") {
      currentFilter += "/price?lt=" + encodeURIComponent(threshold.value);
    } else if (kind === "rating") {
      currentFilter += "/rating?gt=" + encodeURIComponent(threshold.value);
    }
    loadProducts();
  });

  cancel.addEventListener("click", resetEditor);
  logout.addEventListener("click", () => {
    sessionStorage.removeItem(tokenKey);
    resetEditor();
    updateAuthControls();
    showMessage(statusMessage, "Logged out.");
  });

  const requiredTextFields = [fields.productId, fields.name, fields.company];
  for (const field of requiredTextFields) {
    field.addEventListener("input", () => field.setCustomValidity(""));
  }
  fields.createdAt.addEventListener("input", () => fields.createdAt.setCustomValidity(""));
  form.addEventListener("reset", () => {
    fields.createdAt.setCustomValidity("");
    for (const field of requiredTextFields) {
      field.setCustomValidity("");
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    for (const field of requiredTextFields) {
      if (field.value.trim() === "") {
        field.setCustomValidity("Enter a value that contains more than whitespace.");
      }
    }
    const dateValue = fields.createdAt.value;
    const createdAt = new Date(dateValue + "Z");
    if (!/^\d{4}-/.test(dateValue) || Number.isNaN(createdAt.getTime())) {
      fields.createdAt.setCustomValidity("Enter a valid date and time using a four-digit year.");
    }
    if (!form.reportValidity()) {
      return;
    }

    const product = {
      productId: fields.productId.value.trim(),
      name: fields.name.value.trim(),
      company: fields.company.value.trim(),
      price: fields.price.valueAsNumber,
      featured: fields.featured.checked,
      createdAt: createdAt.toISOString()
    };
    if (fields.rating.value !== "") {
      product.rating = fields.rating.valueAsNumber;
    }

    const editing = editingId !== null;
    save.disabled = true;
    showMessage(formStatus, "");
    try {
      const payload = await apiRequest(editing ? "/products/" + editingId : "/products", {
        method: editing ? "PUT" : "POST",
        body: product,
        protectedRoute: true
      });
      resetEditor();
      showMessage(formStatus, payload.message);
      await loadProducts();
    } catch (error) {
      updateAuthControls();
      showMessage(editor.hidden ? statusMessage : formStatus, error.message, true);
    } finally {
      save.disabled = false;
    }
  });

  resetEditor();
  updateAuthControls();
  if (sessionStorage.getItem(tokenKey) && new URLSearchParams(location.search).get("signedIn") === "1") {
    showMessage(statusMessage, "Signed in.");
    history.replaceState(null, "", "/");
  }
  loadProducts();
}

if (page === "catalog") {
  setupCatalog();
} else {
  setupAuth();
}
