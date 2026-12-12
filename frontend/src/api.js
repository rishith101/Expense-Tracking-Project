const API_BASE = "http://127.0.0.1:8000";
export function parseTagInput(raw) {
    const seen = new Set();
    const out = [];
    for (const part of raw.split(",")) {
        const name = part.trim().toLowerCase().replace(/\s+/g, " ");
        if (!name || seen.has(name))
            continue;
        seen.add(name);
        out.push(name);
    }
    return out;
}
export function formatTagInput(tags) {
    return (tags ?? []).join(", ");
}
function rangeQuery(range) {
    if (!range)
        return "";
    const params = new URLSearchParams();
    if (range.from)
        params.set("from", range.from);
    if (range.to)
        params.set("to", range.to);
    const q = params.toString();
    return q ? `?${q}` : "";
}
async function request(path, init) {
    const res = await fetch(`${API_BASE}${path}`, {
        headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
        ...init,
    });
    if (!res.ok) {
        let detail = res.statusText;
        try {
            const body = await res.json();
            if (body?.detail) {
                detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
            }
        }
        catch {
            /* ignore parse errors */
        }
        throw new Error(detail);
    }
    if (res.status === 204) {
        return undefined;
    }
    return res.json();
}
export function getCategories() {
    return request("/api/categories");
}
export function getTags() {
    return request("/api/tags");
}
export function getExpenses(range) {
    return request(`/api/expenses${rangeQuery(range)}`);
}
export function createExpense(body) {
    return request("/api/expenses", {
        method: "POST",
        body: JSON.stringify(body),
    });
}
export function updateExpense(id, body) {
    return request(`/api/expenses/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
    });
}
export function deleteExpense(id) {
    return request(`/api/expenses/${id}`, { method: "DELETE" });
}
export function getSummary(range) {
    return request(`/api/summary${rangeQuery(range)}`);
}
export function parseExpense(text) {
    return request("/api/parse", {
        method: "POST",
        body: JSON.stringify({ text }),
    });
}
export function getBudgets() {
    return request("/api/budgets");
}
export function upsertBudget(body) {
    return request("/api/budgets", {
        method: "PUT",
        body: JSON.stringify(body),
    });
}
export function deleteBudget(categoryId) {
    return request(`/api/budgets/${categoryId}`, {
        method: "DELETE",
    });
}
