import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { wobblySm } from "./ui/tokens";
function formatMoney(n) {
    return n.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}
function polarToCartesian(cx, cy, r, angleDeg) {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return {
        x: cx + r * Math.cos(rad),
        y: cy + r * Math.sin(rad),
    };
}
function describeSlice(cx, cy, r, startAngle, endAngle) {
    const start = polarToCartesian(cx, cy, r, startAngle);
    const end = polarToCartesian(cx, cy, r, endAngle);
    const largeArc = endAngle - startAngle > 180 ? 1 : 0;
    return [
        `M ${cx} ${cy}`,
        `L ${start.x} ${start.y}`,
        `A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y}`,
        "Z",
    ].join(" ");
}
export default function CategoryPieChart({ categories, total }) {
    const slices = categories
        .filter((c) => c.total > 0)
        .map((c) => ({
        ...c,
        color: c.color ?? "#888888",
    }));
    const spendTotal = total !== undefined
        ? total
        : slices.reduce((sum, c) => sum + c.total, 0);
    if (slices.length === 0 || spendTotal <= 0) {
        return _jsx("p", { className: "text-ink/70", children: "No spending in this range to chart." });
    }
    const size = 180;
    const cx = size / 2;
    const cy = size / 2;
    const r = 80;
    let angle = 0;
    const paths = slices.length === 1 ? (_jsx("circle", { cx: cx, cy: cy, r: r, fill: slices[0].color, stroke: "#2d2d2d", strokeWidth: "3" }, slices[0].category_id)) : (slices.map((slice) => {
        const sweep = (slice.total / spendTotal) * 360;
        const startAngle = angle;
        const endAngle = angle + sweep;
        angle = endAngle;
        return (_jsx("path", { d: describeSlice(cx, cy, r, startAngle, endAngle), fill: slice.color, stroke: "#2d2d2d", strokeWidth: "2" }, slice.category_id));
    }));
    return (_jsxs("div", { className: "flex flex-wrap items-center gap-4 md:gap-6", children: [_jsx("svg", { className: "shrink-0 rotate-[-2deg]", viewBox: `0 0 ${size} ${size}`, width: size, height: size, role: "img", "aria-label": "Spending by category", children: paths }), _jsx("ul", { className: "min-w-0 flex-1 basis-40 space-y-2", children: slices.map((slice) => {
                    const pct = (slice.total / spendTotal) * 100;
                    return (_jsxs("li", { className: "flex items-start gap-2 text-base md:text-lg", children: [_jsx("span", { className: "mt-1 inline-block h-3 w-3 shrink-0 border-2 border-ink", style: { background: slice.color, borderRadius: wobblySm }, "aria-hidden": true }), _jsxs("span", { children: [slice.name, " ", _jsxs("span", { className: "text-ink/60", children: [formatMoney(slice.total), " \u00B7 ", pct.toFixed(0), "%"] })] })] }, slice.category_id));
                }) })] }));
}
