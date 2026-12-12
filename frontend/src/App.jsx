import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useState } from "react";
import { List, NotebookPen, PiggyBank, Wallet, X } from "lucide-react";
import { createExpense, deleteBudget, deleteExpense, formatTagInput, getBudgets, getCategories, getExpenses, getSummary, parseExpense, parseTagInput, updateExpense, upsertBudget, } from "./api";
import CategoryPieChart from "./CategoryPieChart";
import Button from "./ui/Button";
import Card from "./ui/Card";
import Input from "./ui/Input";
import Select from "./ui/Select";
import { wobblySm } from "./ui/tokens";
function formatMoney(n) {
    return n.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}
function toISODate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}
function startOfWeek(d) {
    const out = new Date(d);
    const day = out.getDay();
    const diff = day === 0 ? 6 : day - 1;
    out.setDate(out.getDate() - diff);
    return out;
}
function startOfMonth(d) {
    return new Date(d.getFullYear(), d.getMonth(), 1);
}
function rangeForPreset(preset, customFrom, customTo) {
    const today = new Date();
    if (preset === "week") {
        return { from: toISODate(startOfWeek(today)), to: toISODate(today) };
    }
    if (preset === "month") {
        return { from: toISODate(startOfMonth(today)), to: toISODate(today) };
    }
    if (preset === "custom") {
        return {
            from: customFrom || undefined,
            to: customTo || undefined,
        };
    }
    return {};
}
function mergeCategoryIds(primaryId, extraIds) {
    const seen = new Set();
    const out = [];
    for (const id of [primaryId, ...extraIds]) {
        if (seen.has(id))
            continue;
        seen.add(id);
        out.push(id);
    }
    return out;
}
function Swatch({ color }) {
    return (_jsx("span", { className: "mt-0.5 inline-block h-3 w-3 shrink-0 border-2 border-ink", style: { background: color, borderRadius: wobblySm }, "aria-hidden": true }));
}
function CategoryExtras({ categories, primaryId, extraIds, onChange, }) {
    const options = categories.filter((c) => c.id !== primaryId);
    if (options.length === 0)
        return null;
    function toggle(id) {
        if (extraIds.includes(id))
            onChange(extraIds.filter((x) => x !== id));
        else
            onChange([...extraIds, id]);
    }
    return (_jsxs("fieldset", { className: "border-2 border-dashed border-ink p-3", style: { borderRadius: wobblySm }, children: [_jsx("legend", { className: "px-1 font-heading text-lg", children: "Also categories" }), _jsx("div", { className: "flex flex-wrap gap-3", children: options.map((c) => (_jsxs("label", { className: "inline-flex items-center gap-2 text-base", children: [_jsx("input", { type: "checkbox", className: "h-4 w-4 accent-pen", checked: extraIds.includes(c.id), onChange: () => toggle(c.id) }), _jsx(Swatch, { color: c.color }), c.name] }, c.id))) })] }));
}
export default function App() {
    const [categories, setCategories] = useState([]);
    const [expenses, setExpenses] = useState([]);
    const [summary, setSummary] = useState(null);
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [preset, setPreset] = useState("month");
    const [customFrom, setCustomFrom] = useState("");
    const [customTo, setCustomTo] = useState("");
    const [categoryId, setCategoryId] = useState("");
    const [extraCategoryIds, setExtraCategoryIds] = useState([]);
    const [amount, setAmount] = useState("");
    const [note, setNote] = useState("");
    const [date, setDate] = useState("");
    const [tagsInput, setTagsInput] = useState("");
    const [chatText, setChatText] = useState("");
    const [drafts, setDrafts] = useState([]);
    const [parsing, setParsing] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [editCategoryId, setEditCategoryId] = useState("");
    const [editExtraCategoryIds, setEditExtraCategoryIds] = useState([]);
    const [editAmount, setEditAmount] = useState("");
    const [editNote, setEditNote] = useState("");
    const [editDate, setEditDate] = useState("");
    const [editTagsInput, setEditTagsInput] = useState("");
    const [savingEdit, setSavingEdit] = useState(false);
    const [budgets, setBudgets] = useState([]);
    const [budgetDrafts, setBudgetDrafts] = useState({});
    const [savingBudgetId, setSavingBudgetId] = useState(null);
    const [budgetsOpen, setBudgetsOpen] = useState(false);
    const [expensesOpen, setExpensesOpen] = useState(false);
    useEffect(() => {
        if (!budgetsOpen && !expensesOpen)
            return;
        function onKey(e) {
            if (e.key === "Escape") {
                setBudgetsOpen(false);
                setExpensesOpen(false);
            }
        }
        window.addEventListener("keydown", onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            window.removeEventListener("keydown", onKey);
            document.body.style.overflow = prev;
        };
    }, [budgetsOpen, expensesOpen]);
    const dateRange = useMemo(() => rangeForPreset(preset, customFrom, customTo), [preset, customFrom, customTo]);
    const colorById = useMemo(() => {
        const map = new Map();
        for (const c of categories)
            map.set(c.id, c.color);
        return map;
    }, [categories]);
    const refresh = useCallback(async () => {
        const [cats, exps, sum, buds] = await Promise.all([
            getCategories(),
            getExpenses(dateRange),
            getSummary(dateRange),
            getBudgets(),
        ]);
        setCategories(cats);
        setExpenses(exps);
        setSummary(sum);
        setBudgets(buds);
        const limits = {};
        for (const c of cats) {
            const b = buds.find((x) => x.category_id === c.id);
            limits[c.id] = b ? String(b.limit) : "";
        }
        setBudgetDrafts(limits);
        setCategoryId((prev) => prev || (cats[0] ? String(cats[0].id) : ""));
    }, [dateRange]);
    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                setError(null);
                setLoading(true);
                await refresh();
            }
            catch (err) {
                if (!cancelled) {
                    setError(err instanceof Error ? err.message : "Failed to load data");
                }
            }
            finally {
                if (!cancelled)
                    setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [refresh]);
    async function onParse(e) {
        e.preventDefault();
        if (!chatText.trim())
            return;
        setParsing(true);
        setError(null);
        try {
            const res = await parseExpense(chatText.trim());
            if (res.drafts.length === 0) {
                setError("Could not find an amount in that message.");
                setDrafts([]);
            }
            else {
                setDrafts(res.drafts);
            }
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Parse failed");
        }
        finally {
            setParsing(false);
        }
    }
    function updateDraft(index, patch) {
        setDrafts((prev) => prev.map((d, i) => {
            if (i !== index)
                return d;
            const next = { ...d, ...patch };
            if (patch.category_id !== undefined) {
                const primary = patch.category_id;
                const extras = (next.category_ids ?? []).filter((id) => id !== primary);
                next.category_ids =
                    primary == null ? extras : mergeCategoryIds(primary, extras);
            }
            return next;
        }));
    }
    function draftExtraIds(d) {
        const primary = d.category_id;
        return (d.category_ids ?? []).filter((id) => id !== primary);
    }
    async function approveDraft(index) {
        const d = drafts[index];
        if (!d || d.category_id == null) {
            setError("Pick a category before approving.");
            return;
        }
        setError(null);
        try {
            await createExpense({
                category_ids: mergeCategoryIds(d.category_id, draftExtraIds(d)),
                amount: d.amount,
                note: d.note,
                date: d.date,
                tags: parseTagInput(d.tag_text ?? formatTagInput(d.tags)),
            });
            setDrafts((prev) => prev.filter((_, i) => i !== index));
            setChatText("");
            await refresh();
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Failed to save");
        }
    }
    function rejectDraft(index) {
        setDrafts((prev) => prev.filter((_, i) => i !== index));
    }
    async function onSubmit(e) {
        e.preventDefault();
        const parsedAmount = Number(amount);
        if (!categoryId || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
            setError("Pick a category and enter an amount greater than 0.");
            return;
        }
        setSubmitting(true);
        setError(null);
        try {
            await createExpense({
                category_ids: mergeCategoryIds(Number(categoryId), extraCategoryIds),
                amount: parsedAmount,
                note: note.trim(),
                date: date || null,
                tags: parseTagInput(tagsInput),
            });
            setAmount("");
            setNote("");
            setDate("");
            setTagsInput("");
            setExtraCategoryIds([]);
            await refresh();
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Failed to create expense");
        }
        finally {
            setSubmitting(false);
        }
    }
    function startEdit(e) {
        setEditingId(e.id);
        setEditCategoryId(String(e.category_id));
        setEditExtraCategoryIds((e.categories ?? []).map((c) => c.id).filter((id) => id !== e.category_id));
        setEditAmount(String(e.amount));
        setEditNote(e.note);
        setEditDate(e.date);
        setEditTagsInput(formatTagInput(e.tags));
    }
    function cancelEdit() {
        setEditingId(null);
    }
    async function saveEdit(e) {
        e.preventDefault();
        if (editingId == null)
            return;
        const parsedAmount = Number(editAmount);
        if (!editCategoryId || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
            setError("Pick a category and enter an amount greater than 0.");
            return;
        }
        setSavingEdit(true);
        setError(null);
        try {
            await updateExpense(editingId, {
                category_ids: mergeCategoryIds(Number(editCategoryId), editExtraCategoryIds),
                amount: parsedAmount,
                note: editNote.trim(),
                date: editDate || null,
                tags: parseTagInput(editTagsInput),
            });
            setEditingId(null);
            await refresh();
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Failed to update expense");
        }
        finally {
            setSavingEdit(false);
        }
    }
    async function onDelete(id) {
        setError(null);
        try {
            await deleteExpense(id);
            if (editingId === id)
                setEditingId(null);
            await refresh();
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Failed to delete expense");
        }
    }
    async function saveBudget(categoryIdNum) {
        const raw = budgetDrafts[categoryIdNum]?.trim() ?? "";
        if (!raw) {
            setError("Enter a monthly limit greater than 0, or clear to remove.");
            return;
        }
        const value = Number(raw);
        if (!Number.isFinite(value) || value <= 0) {
            setError("Budget must be greater than 0.");
            return;
        }
        setSavingBudgetId(categoryIdNum);
        setError(null);
        try {
            await upsertBudget({ category_id: categoryIdNum, amount: value });
            await refresh();
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Failed to save budget");
        }
        finally {
            setSavingBudgetId(null);
        }
    }
    async function clearBudget(categoryIdNum) {
        setSavingBudgetId(categoryIdNum);
        setError(null);
        try {
            const exists = budgets.some((b) => b.category_id === categoryIdNum);
            if (exists)
                await deleteBudget(categoryIdNum);
            setBudgetDrafts((prev) => ({ ...prev, [categoryIdNum]: "" }));
            await refresh();
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Failed to clear budget");
        }
        finally {
            setSavingBudgetId(null);
        }
    }
    if (loading && !summary) {
        return (_jsx("main", { className: "mx-auto max-w-5xl px-4 py-10 md:px-6", children: _jsx("p", { className: "font-heading text-2xl", children: "Loading\u2026" }) }));
    }
    return (_jsxs("main", { className: "mx-auto max-w-5xl space-y-8 px-4 py-8 md:px-6 md:py-12", children: [_jsxs("header", { className: "relative", children: [_jsxs("div", { className: "mb-3 flex flex-wrap items-start justify-between gap-3", children: [_jsx("p", { className: "inline-block rotate-[-2deg] bg-postit px-3 py-1 text-sm border-2 border-ink", style: { borderRadius: wobblySm }, children: "sketchbook ledger" }), _jsxs("div", { className: "flex flex-wrap gap-2", children: [_jsxs(Button, { type: "button", variant: "secondary", "aria-expanded": expensesOpen, "aria-controls": "expenses-sidebar", onClick: () => {
                                            setBudgetsOpen(false);
                                            setExpensesOpen(true);
                                        }, children: [_jsx(List, { strokeWidth: 2.5, className: "h-5 w-5", "aria-hidden": true }), "Expenses"] }), _jsxs(Button, { type: "button", variant: "secondary", "aria-expanded": budgetsOpen, "aria-controls": "budgets-sidebar", onClick: () => {
                                            setExpensesOpen(false);
                                            setBudgetsOpen(true);
                                        }, children: [_jsx(PiggyBank, { strokeWidth: 2.5, className: "h-5 w-5", "aria-hidden": true }), "Budgets"] })] })] }), _jsxs("h1", { className: "font-heading text-4xl md:text-6xl", children: ["Expense Tracker", _jsx("span", { className: "ml-1 inline-block rotate-12 text-accent", "aria-hidden": true, children: "!" })] }), _jsx("p", { className: "mt-2 max-w-xl text-lg text-ink/80 md:text-xl", children: "Scribble spends from the web or Telegram \u2014 same notebook, same totals." }), _jsx(Wallet, { className: "absolute -right-1 top-16 hidden h-14 w-14 rotate-6 text-pen md:block", strokeWidth: 2.5, "aria-hidden": true })] }), error && (_jsx("p", { role: "alert", className: "border-[3px] border-ink bg-accent/15 px-4 py-3 text-ink shadow-[4px_4px_0px_0px_#2d2d2d]", style: { borderRadius: wobblySm }, children: error })), _jsxs(Card, { title: "Log a spend", decoration: "tape", rotate: "left", children: [_jsxs("div", { className: "mb-4", children: [_jsx("p", { className: "mb-2 font-heading text-lg text-ink/80", children: "Period" }), _jsx("div", { className: "flex flex-wrap gap-2", role: "group", "aria-label": "Date range", children: [
                                    ["all", "All time"],
                                    ["week", "This week"],
                                    ["month", "This month"],
                                    ["custom", "Custom"],
                                ].map(([value, label]) => (_jsx(Button, { type: "button", variant: preset === value ? "secondary" : "ghost", className: preset === value ? "bg-pen text-white hover:bg-pen" : "", onClick: () => setPreset(value), children: label }, value))) }), preset === "custom" && (_jsxs("div", { className: "mt-3 flex flex-wrap gap-4", children: [_jsx(Input, { label: "From", type: "date", value: customFrom, onChange: (e) => setCustomFrom(e.target.value) }), _jsx(Input, { label: "To", type: "date", value: customTo, onChange: (e) => setCustomTo(e.target.value) })] }))] }), _jsx("div", { className: "mb-4 border-t-2 border-dashed border-ink/30 pt-4", "aria-hidden": true }), _jsxs("form", { className: "flex flex-col gap-3 sm:flex-row sm:items-end", onSubmit: onParse, children: [_jsx("div", { className: "min-w-0 flex-1", children: _jsx(Input, { label: "What did you spend?", type: "text", value: chatText, onChange: (e) => setChatText(e.target.value), placeholder: "e.g. swiggy 450 yesterday" }) }), _jsxs(Button, { type: "submit", disabled: parsing, className: "sm:mb-0.5", children: [_jsx(NotebookPen, { strokeWidth: 2.5, className: "h-5 w-5", "aria-hidden": true }), parsing ? "Parsing…" : "Parse"] })] }), drafts.map((d, i) => (_jsxs("div", { className: "mt-5 border-[3px] border-ink bg-postit p-4 shadow-[3px_3px_0px_0px_rgba(45,45,45,0.15)]", style: { borderRadius: wobblySm }, children: [_jsx("strong", { className: "font-heading text-xl", children: "Review before saving" }), (d.confidence === "low" || d.category_id == null) && (_jsx("p", { className: "mt-1 text-accent", children: "Check category before approving" })), _jsxs("div", { className: "mt-3 grid gap-3", children: [_jsx(Input, { label: "Amount", type: "number", min: "0.01", step: "0.01", value: d.amount, onChange: (e) => updateDraft(i, { amount: Number(e.target.value) }) }), _jsxs(Select, { label: "Category", value: d.category_id ?? "", onChange: (e) => updateDraft(i, {
                                            category_id: e.target.value ? Number(e.target.value) : null,
                                        }), children: [_jsx("option", { value: "", children: "Select\u2026" }), categories.map((c) => (_jsx("option", { value: c.id, children: c.name }, c.id)))] }), _jsx(CategoryExtras, { categories: categories, primaryId: d.category_id, extraIds: draftExtraIds(d), onChange: (ids) => updateDraft(i, {
                                            category_ids: d.category_id == null
                                                ? ids
                                                : mergeCategoryIds(d.category_id, ids),
                                        }) }), _jsx(Input, { label: "Date", type: "date", value: d.date ?? "", onChange: (e) => updateDraft(i, { date: e.target.value || null }) }), _jsx(Input, { label: "Note", type: "text", value: d.note, onChange: (e) => updateDraft(i, { note: e.target.value }) }), _jsx(Input, { label: "Tags", type: "text", value: d.tag_text ?? formatTagInput(d.tags), onChange: (e) => updateDraft(i, { tag_text: e.target.value }), placeholder: "comma-separated, e.g. gift, travel" }), _jsxs("div", { className: "flex flex-wrap gap-2", children: [_jsx(Button, { type: "button", onClick: () => approveDraft(i), children: "Approve" }), _jsx(Button, { type: "button", variant: "ghost", onClick: () => rejectDraft(i), children: "Reject" })] })] })] }, i)))] }), _jsx(Card, { title: "Summary", decoration: "tack", children: summary ? (_jsxs(_Fragment, { children: [_jsxs("p", { className: "mb-4 font-heading text-2xl md:text-3xl", children: ["Total: ", formatMoney(summary.total_spend)] }), _jsxs("div", { className: "grid items-start gap-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:gap-8", children: [_jsx(CategoryPieChart, { categories: summary.by_category }), _jsx("ul", { className: "columns-1 gap-x-6 space-y-2 sm:columns-2 md:columns-1 lg:columns-2", children: summary.by_category.map((c) => {
                                        const color = c.color ?? colorById.get(c.category_id) ?? "#888";
                                        return (_jsxs("li", { className: "mb-2 flex break-inside-avoid items-center gap-2", children: [_jsx(Swatch, { color: color }), c.name, ": ", formatMoney(c.total)] }, c.category_id));
                                    }) })] })] })) : (_jsx("p", { children: "No summary yet." })) }), budgetsOpen && (_jsxs("div", { className: "fixed inset-0 z-40 flex justify-end", children: [_jsx("button", { type: "button", className: "absolute inset-0 bg-ink/30", "aria-label": "Close budgets sidebar", onClick: () => setBudgetsOpen(false) }), _jsxs("aside", { id: "budgets-sidebar", role: "dialog", "aria-modal": "true", "aria-labelledby": "budgets-sidebar-title", className: "relative z-50 flex h-full w-full max-w-md flex-col border-l-[3px] border-ink bg-card shadow-[-8px_0_0_0_#2d2d2d]", children: [_jsxs("div", { className: "flex items-start justify-between gap-3 border-b-2 border-dashed border-ink/30 p-4 md:p-5", children: [_jsxs("div", { children: [_jsx("h2", { id: "budgets-sidebar-title", className: "font-heading text-2xl md:text-3xl", children: "Monthly budgets" }), _jsx("p", { className: "mt-1 text-base text-ink/70", children: "Limits apply to the current calendar month." })] }), _jsx(Button, { type: "button", variant: "ghost", className: "min-h-10 shrink-0 px-3", "aria-label": "Close", onClick: () => setBudgetsOpen(false), children: _jsx(X, { strokeWidth: 3, className: "h-5 w-5", "aria-hidden": true }) })] }), _jsxs("div", { className: "flex-1 overflow-y-auto p-4 md:p-5", children: [budgets.length > 0 && (_jsx("ul", { className: "mb-6 space-y-4", children: budgets.map((b) => (_jsxs("li", { children: [_jsxs("div", { className: "mb-1 flex items-center gap-2", children: [_jsx(Swatch, { color: b.color }), _jsxs("span", { children: [b.category_name, ": ", formatMoney(b.spent), " /", " ", formatMoney(b.limit), b.over ? (_jsx("span", { className: "text-accent", children: " \u2014 over" })) : (` · ${formatMoney(b.remaining)} left`)] })] }), _jsx("div", { className: `h-4 overflow-hidden border-2 border-ink bg-muted ${b.over ? "ring-2 ring-accent" : ""}`, style: { borderRadius: wobblySm }, role: "progressbar", "aria-valuenow": Math.min(b.pct, 100), "aria-valuemin": 0, "aria-valuemax": 100, children: _jsx("div", { className: "h-full", style: {
                                                            width: `${Math.min(b.pct, 100)}%`,
                                                            background: b.color,
                                                        } }) })] }, b.category_id))) })), _jsx("ul", { className: "space-y-3", children: categories.map((c) => (_jsxs("li", { className: "flex flex-wrap items-center gap-2 border-b border-dashed border-ink/30 pb-3", children: [_jsxs("span", { className: "inline-flex min-w-[6.5rem] items-center gap-2", children: [_jsx(Swatch, { color: c.color }), c.name] }), _jsx(Input, { type: "number", min: "0.01", step: "0.01", placeholder: "limit", className: "max-w-[7.5rem]", value: budgetDrafts[c.id] ?? "", onChange: (e) => setBudgetDrafts((prev) => ({
                                                        ...prev,
                                                        [c.id]: e.target.value,
                                                    })) }), _jsx(Button, { type: "button", disabled: savingBudgetId === c.id, onClick: () => saveBudget(c.id), children: savingBudgetId === c.id ? "…" : "Save" }), _jsx(Button, { type: "button", variant: "ghost", disabled: savingBudgetId === c.id ||
                                                        !(budgetDrafts[c.id] ||
                                                            budgets.some((b) => b.category_id === c.id)), onClick: () => clearBudget(c.id), children: "Clear" })] }, c.id))) })] })] })] })), _jsx(Card, { title: "Add expense", rotate: "left", children: _jsxs("form", { className: "grid gap-3", onSubmit: onSubmit, children: [_jsx(Select, { label: "Category", value: categoryId, onChange: (e) => {
                                const next = e.target.value;
                                setCategoryId(next);
                                const primary = Number(next);
                                setExtraCategoryIds((prev) => prev.filter((id) => id !== primary));
                            }, required: true, children: categories.map((c) => (_jsx("option", { value: c.id, children: c.name }, c.id))) }), _jsx(CategoryExtras, { categories: categories, primaryId: categoryId ? Number(categoryId) : null, extraIds: extraCategoryIds, onChange: setExtraCategoryIds }), _jsx(Input, { label: "Amount", type: "number", min: "0.01", step: "0.01", value: amount, onChange: (e) => setAmount(e.target.value), required: true }), _jsx(Input, { label: "Note", type: "text", maxLength: 240, value: note, onChange: (e) => setNote(e.target.value), placeholder: "optional" }), _jsx(Input, { label: "Tags", type: "text", value: tagsInput, onChange: (e) => setTagsInput(e.target.value), placeholder: "comma-separated, e.g. gift, mom" }), _jsx(Input, { label: "Date", type: "date", value: date, onChange: (e) => setDate(e.target.value) }), _jsx("div", { children: _jsx(Button, { type: "submit", disabled: submitting, children: submitting ? "Saving…" : "Add" }) })] }) }), expensesOpen && (_jsxs("div", { className: "fixed inset-0 z-40 flex justify-end", children: [_jsx("button", { type: "button", className: "absolute inset-0 bg-ink/30", "aria-label": "Close expenses sidebar", onClick: () => setExpensesOpen(false) }), _jsxs("aside", { id: "expenses-sidebar", role: "dialog", "aria-modal": "true", "aria-labelledby": "expenses-sidebar-title", className: "relative z-50 flex h-full w-full max-w-lg flex-col border-l-[3px] border-ink bg-card shadow-[-8px_0_0_0_#2d2d2d]", children: [_jsxs("div", { className: "flex items-start justify-between gap-3 border-b-2 border-dashed border-ink/30 p-4 md:p-5", children: [_jsxs("div", { children: [_jsx("h2", { id: "expenses-sidebar-title", className: "font-heading text-2xl md:text-3xl", children: "Expenses" }), _jsx("p", { className: "mt-1 text-base text-ink/70", children: "Entries for the selected period." })] }), _jsx(Button, { type: "button", variant: "ghost", className: "min-h-10 shrink-0 px-3", "aria-label": "Close", onClick: () => setExpensesOpen(false), children: _jsx(X, { strokeWidth: 3, className: "h-5 w-5", "aria-hidden": true }) })] }), _jsx("div", { className: "flex-1 overflow-y-auto p-4 md:p-5", children: expenses.length === 0 ? (_jsx("p", { children: "No expenses in this period." })) : (_jsx("ul", { className: "space-y-3", children: expenses.map((e) => {
                                        const color = colorById.get(e.category_id) ?? "#888";
                                        if (editingId === e.id) {
                                            return (_jsx("li", { className: "border-[3px] border-ink bg-muted/40 p-4", style: { borderRadius: wobblySm }, children: _jsxs("form", { className: "grid gap-3", onSubmit: saveEdit, children: [_jsx(Select, { label: "Category", value: editCategoryId, onChange: (ev) => {
                                                                const next = ev.target.value;
                                                                setEditCategoryId(next);
                                                                const primary = Number(next);
                                                                setEditExtraCategoryIds((prev) => prev.filter((id) => id !== primary));
                                                            }, required: true, children: categories.map((c) => (_jsx("option", { value: c.id, children: c.name }, c.id))) }), _jsx(CategoryExtras, { categories: categories, primaryId: editCategoryId ? Number(editCategoryId) : null, extraIds: editExtraCategoryIds, onChange: setEditExtraCategoryIds }), _jsx(Input, { label: "Amount", type: "number", min: "0.01", step: "0.01", value: editAmount, onChange: (ev) => setEditAmount(ev.target.value), required: true }), _jsx(Input, { label: "Date", type: "date", value: editDate, onChange: (ev) => setEditDate(ev.target.value), required: true }), _jsx(Input, { label: "Note", type: "text", maxLength: 240, value: editNote, onChange: (ev) => setEditNote(ev.target.value) }), _jsx(Input, { label: "Tags", type: "text", value: editTagsInput, onChange: (ev) => setEditTagsInput(ev.target.value), placeholder: "comma-separated" }), _jsxs("div", { className: "flex flex-wrap gap-2", children: [_jsx(Button, { type: "submit", disabled: savingEdit, children: savingEdit ? "Saving…" : "Save" }), _jsx(Button, { type: "button", variant: "ghost", onClick: cancelEdit, children: "Cancel" })] })] }) }, e.id));
                                        }
                                        return (_jsxs("li", { className: "flex flex-wrap items-start justify-between gap-3 border-b-2 border-dashed border-ink/25 pb-3", children: [_jsxs("span", { className: "flex min-w-0 items-start gap-2", children: [_jsx(Swatch, { color: color }), _jsxs("span", { children: [e.date, " \u00B7", " ", (e.categories?.length
                                                                    ? e.categories.map((c) => c.name).join(" · ")
                                                                    : e.category_name) ?? "?", " ", "\u00B7 ", formatMoney(e.amount), e.note ? ` — ${e.note}` : "", e.tags.length > 0 && (_jsx("span", { className: "mt-1 flex flex-wrap gap-1", children: e.tags.map((t) => (_jsx("span", { className: "inline-block border-2 border-ink bg-postit px-2 text-sm", style: { borderRadius: wobblySm }, children: t }, t))) }))] })] }), _jsxs("span", { className: "flex shrink-0 gap-2", children: [_jsx(Button, { type: "button", variant: "secondary", onClick: () => startEdit(e), children: "Edit" }), _jsx(Button, { type: "button", variant: "danger", onClick: () => onDelete(e.id), children: "Delete" })] })] }, e.id));
                                    }) })) })] })] }))] }));
}
