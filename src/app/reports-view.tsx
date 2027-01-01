"use client";

import { useMemo, useState } from "react";
import { Row } from "./erp-data";

type Filters = { from: string; to: string; shop: string; driver: string; sort: string };
const emptyFilters: Filters = { from: "", to: "", shop: "All", driver: "All", sort: "newest" };
const value = (row: Row, key: string) => String(row[key] ?? "");
const number = (row: Row, key: string) => Number(row[key] || 0);
const money = (amount: number) => `₹${amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const invoiceGross = (row: Row) => number(row, "gross") || number(row, "total") + number(row, "discount") - number(row, "tax") - number(row, "additionalTax");
const csvCell = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;

type ReportsProps = {
  invoices: Row[];
  suppliers: Row[];
  shops: Row[];
  rawMaterials: Row[];
  products: Row[];
  batches: Row[];
};

const REPORT_TABS = ["Sales Summary", "Supplier Aging", "Shop Aging", "Stock Valuation", "Production Yield"] as const;

function simpleReport(title: string, rows: Row[], columns: Array<[string, string, (r: Row) => React.ReactNode]>, totals: Array<[string, string]>, filename: string, emptyText: string) {
  const exportCsv = () => {
    const headings = columns.map(([h]) => h);
    const data = rows.map(row => columns.map(([, key]) => value(row, key)));
    const content = [headings, ...data].map(line => line.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\ufeff", content], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };
  return <>
    <header className="erp-heading erp-report-heading">
      <div><h1>{title}</h1></div>
      <div className="erp-heading-actions erp-report-actions"><button className="erp-button" onClick={() => window.print()}>Print report</button><button className="erp-primary" onClick={exportCsv}>Export CSV</button></div>
    </header>
    {totals.length > 0 && <div className="erp-report-totals">{totals.map(([label, amount]) => <section className="erp-card" key={label}><span>{label}</span><strong>{amount}</strong></section>)}</div>}
    <div className="erp-table-wrap erp-report-table"><table><thead><tr>{columns.map(([h]) => <th key={h}>{h}</th>)}</tr></thead><tbody>
      {rows.length ? rows.map((row, index) => <tr key={index}>{columns.map(([h, , render]) => <td key={h}>{render(row)}</td>)}</tr>) : <tr><td colSpan={columns.length} className="erp-empty">{emptyText}</td></tr>}
    </tbody></table></div>
    <div className="erp-count">{rows.length} record{rows.length === 1 ? "" : "s"}</div>
  </>;
}

export default function ReportsView({ invoices, suppliers, shops, rawMaterials, products, batches }: ReportsProps) {
  const [tab, setTab] = useState<(typeof REPORT_TABS)[number]>("Sales Summary");
  const [draft, setDraft] = useState<Filters>(emptyFilters);
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Row | null>(null);
  const shopNames = useMemo(() => [...new Set(invoices.map(row => value(row, "shop")).filter(Boolean))].sort(), [invoices]);
  const drivers = useMemo(() => [...new Set(invoices.map(row => value(row, "driver")).filter(Boolean))].sort(), [invoices]);
  const rows = useMemo(() => invoices.filter(row => {
    const date = value(row, "date");
    return (!filters.from || date >= filters.from) && (!filters.to || date <= filters.to)
      && (filters.shop === "All" || value(row, "shop") === filters.shop)
      && (filters.driver === "All" || value(row, "driver") === filters.driver)
      && ["id", "date", "shop", "driver", "order"].some(key => value(row, key).toLowerCase().includes(search.toLowerCase()));
  }).sort((a, b) => {
    if (filters.sort === "bill") return value(a, "id").localeCompare(value(b, "id"));
    if (filters.sort === "amount") return number(b, "total") - number(a, "total");
    const dateOrder = value(a, "date").localeCompare(value(b, "date"));
    return filters.sort === "oldest" ? dateOrder : -dateOrder;
  }), [invoices, filters, search]);
  const totals = rows.reduce<{ net: number; gross: number; tax: number; discount: number }>((total, row) => ({
    net: total.net + number(row, "total"),
    gross: total.gross + invoiceGross(row),
    tax: total.tax + number(row, "tax") + number(row, "additionalTax"),
    discount: total.discount + number(row, "discount"),
  }), { net: 0, gross: 0, tax: 0, discount: 0 });

  const exportCsv = () => {
    const headings = ["Bill No", "Date", "Time", "Customer Name", "Discount", "Gross Amount", "Tax Amount", "Additional Tax", "Net Amount"];
    const data = rows.map(row => [value(row, "id"), value(row, "date"), value(row, "time"), value(row, "shop"), number(row, "discount"), invoiceGross(row), number(row, "tax"), number(row, "additionalTax"), number(row, "total")]);
    const content = [headings, ...data].map(line => line.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\ufeff", content], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "sales-summary.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const setField = (key: keyof Filters, fieldValue: string) => setDraft(current => ({ ...current, [key]: fieldValue }));
  const supplierAging = () => simpleReport(
    "Supplier Aging",
    [...suppliers].sort((a, b) => number(b, "balance") - number(a, "balance")),
    [["Supplier", "name", r => value(r, "name")], ["Status", "status", r => value(r, "status") || "active"], ["Outstanding balance", "balance", r => money(number(r, "balance"))]],
    [["Total outstanding", money(suppliers.reduce((t, r) => t + number(r, "balance"), 0))], ["Suppliers owed", String(suppliers.filter(r => number(r, "balance") > 0).length)]],
    "supplier-aging.csv",
    "No suppliers recorded yet.",
  );
  const shopAging = () => simpleReport(
    "Shop Aging",
    [...shops].sort((a, b) => number(b, "balance") - number(a, "balance")),
    [["Shop", "name", r => value(r, "name")], ["Driver", "driver", r => value(r, "driver") || "—"], ["Status", "status", r => value(r, "status") || "active"], ["Outstanding balance", "balance", r => money(number(r, "balance"))]],
    [["Total dues", money(shops.reduce((t, r) => t + number(r, "balance"), 0))], ["Shops with dues", String(shops.filter(r => number(r, "balance") > 0).length)]],
    "shop-aging.csv",
    "No shops recorded yet.",
  );
  const stockValuation = () => {
    const rawRows = rawMaterials.map(r => ({ ...r, value: number(r, "stock") * number(r, "avgCost"), type: "Raw material" }));
    const productRows = products.map(r => ({ ...r, value: number(r, "stock") * number(r, "cost"), type: "Finished goods" }));
    const rows = [...rawRows, ...productRows].sort((a, b) => number(b, "value") - number(a, "value"));
    return simpleReport(
      "Stock Valuation",
      rows,
      [["Item", "name", r => value(r, "name")], ["Type", "type", r => value(r, "type")], ["Stock on hand", "stock", r => value(r, "stock")], ["Unit cost", "cost", r => money(number(r, "avgCost") || number(r, "cost"))], ["Value", "value", r => money(number(r, "value"))]],
      [["Raw material value", money(rawRows.reduce((t, r) => t + r.value, 0))], ["Finished goods value", money(productRows.reduce((t, r) => t + r.value, 0))], ["Total stock value", money(rows.reduce((t, r) => t + number(r, "value"), 0))]],
      "stock-valuation.csv",
      "No stock recorded yet.",
    );
  };
  const productionYield = () => {
    const completed = batches.filter(r => value(r, "status") === "Completed" || value(r, "status") === "completed");
    const rows = completed.map(r => ({ ...r, yieldPct: number(r, "plannedQty") ? Math.round((number(r, "actualOutput") / number(r, "plannedQty")) * 1000) / 10 : 0 }));
    return simpleReport(
      "Production Yield",
      rows,
      [["Batch", "id", r => value(r, "id")], ["Product", "product", r => value(r, "product")], ["Date", "date", r => value(r, "date")], ["Planned", "plannedQty", r => value(r, "plannedQty")], ["Actual output", "actualOutput", r => value(r, "actualOutput")], ["Rejected", "rejectedQty", r => value(r, "rejectedQty") || "0"], ["Yield %", "yieldPct", r => `${value(r, "yieldPct")}%`]],
      [["Completed batches", String(rows.length)], ["Avg yield", rows.length ? `${Math.round(rows.reduce((t, r) => t + r.yieldPct, 0) / rows.length)}%` : "—"]],
      "production-yield.csv",
      "No completed production batches yet.",
    );
  };
  return <div className="erp-report">
    <div className="erp-filters">{REPORT_TABS.map(t => <button key={t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>{t}</button>)}</div>
    {tab === "Supplier Aging" && supplierAging()}
    {tab === "Shop Aging" && shopAging()}
    {tab === "Stock Valuation" && stockValuation()}
    {tab === "Production Yield" && productionYield()}
    {tab === "Sales Summary" && <>
    <header className="erp-heading erp-report-heading">
      <div><h1>Reports <span>Generation</span></h1><p>Sales summary from recorded invoices</p></div>
      <div className="erp-heading-actions erp-report-actions"><button className="erp-button" onClick={() => window.print()}>Print report</button><button className="erp-primary" onClick={exportCsv}>Export CSV</button></div>
    </header>

    <section className="erp-panel erp-report-filters">
      <div className="erp-report-filter-head"><div><h2>Sales Summary Report</h2><p>{filters.from || "All dates"}{filters.to ? ` to ${filters.to}` : ""}</p></div><input aria-label="Search bills" placeholder="Search bill no, date, customer" value={search} onChange={event => setSearch(event.target.value)} /></div>
      <form onSubmit={event => { event.preventDefault(); setFilters(draft); }}>
        <div className="erp-report-filter-grid">
          <label>From date<input type="date" value={draft.from} onChange={event => setField("from", event.target.value)} /></label>
          <label>To date<input type="date" value={draft.to} min={draft.from || undefined} onChange={event => setField("to", event.target.value)} /></label>
          <label>Customer<select value={draft.shop} onChange={event => setField("shop", event.target.value)}><option>All</option>{shopNames.map(shop => <option key={shop}>{shop}</option>)}</select></label>
          <label>Salesperson<select value={draft.driver} onChange={event => setField("driver", event.target.value)}><option>All</option>{drivers.map(driver => <option key={driver}>{driver}</option>)}</select></label>
          <label>Bill no order<select value={draft.sort} onChange={event => setField("sort", event.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="bill">Bill number</option><option value="amount">Highest amount</option></select></label>
        </div>
        <div className="erp-report-generate"><button className="erp-primary" type="submit">Generate report</button><button className="erp-button" type="button" onClick={() => { setDraft(emptyFilters); setFilters(emptyFilters); setSearch(""); }}>Clear filters</button></div>
      </form>
    </section>

    <div className="erp-report-totals">
      {([["Net amount", totals.net], ["Gross amount", totals.gross], ["Total tax", totals.tax], ["Discount", totals.discount]] as const).map(([label, amount]) => <section className="erp-card" key={label}><span>{label}</span><strong>{money(amount)}</strong><small>{rows.length} bill{rows.length === 1 ? "" : "s"}</small></section>)}
    </div>

    <div className="erp-table-wrap erp-report-table"><table><thead><tr><th>Bill No</th><th>Date</th><th>Time</th><th>Customer Name</th><th>Discount</th><th>Gross Amount</th><th>Tax Amount</th><th>Additional Tax</th><th>Net Amount</th><th>Actions</th></tr></thead><tbody>
      {rows.length ? rows.map((row, index) => <tr key={`${value(row, "id")}-${index}`}><td>{value(row, "id")}</td><td>{value(row, "date")}</td><td>{value(row, "time") || "—"}</td><td>{value(row, "shop") || "—"}</td><td>{money(number(row, "discount"))}</td><td>{money(invoiceGross(row))}</td><td>{money(number(row, "tax"))}</td><td>{money(number(row, "additionalTax"))}</td><td>{money(number(row, "total"))}</td><td><button className="erp-button" onClick={() => setSelected(row)}>View</button></td></tr>) : <tr><td colSpan={10} className="erp-empty">No invoices match this report. The table will fill as sales are recorded.</td></tr>}
    </tbody></table></div>
    <div className="erp-count">{rows.length} bill{rows.length === 1 ? "" : "s"}</div>

    {selected && <div className="erp-modal-backdrop" onClick={() => setSelected(null)}><div className="erp-modal" role="dialog" aria-modal="true" aria-label={`Invoice ${value(selected, "id")}`} onClick={event => event.stopPropagation()}><div className="erp-modal-head"><h2>Invoice {value(selected, "id")}</h2><button aria-label="Close" onClick={() => setSelected(null)}>×</button></div><div className="erp-detail">{[["Customer", "shop"], ["Order", "order"], ["Salesperson", "driver"], ["Date", "date"], ["Net amount", "total"]].map(([label, key]) => <div className="erp-line" key={key}><span>{label}</span><b>{key === "total" ? money(number(selected, key)) : value(selected, key) || "—"}</b></div>)}</div></div></div>}
    </>}
  </div>;
}
