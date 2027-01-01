export type Row = Record<string, string | number>;
export type DB = Record<string, Row[]>;
export const groups = [
  ["OVERVIEW", "Dashboard"],
  ["PROCUREMENT", "Purchases", "Suppliers"],
  ["PRODUCTION & STOCK", "Manufacturing", "Godown inventory", "Product catalog"],
  ["DISTRIBUTION", "Shops & customers", "Shop orders", "Van loading", "Deliveries", "Drivers & vans", "Product returns"],
  ["FINANCE", "Invoices", "Collections", "Driver settlement", "Expenses", "Reports"],
  ["SYSTEM", "Users & permissions", "Audit log", "Settings"],
];
export const seed: DB = {
  ledger: [],
  expenses: [{id:"EXP-101",category:"Transport",description:"Fuel expense",date:"2026-12-31",amount:650}],
  users: [
    {id:"U1",name:"Demo Administrator",email:"—",role:"Super Admin",status:"Active"},
    {id:"U2",name:"Production Supervisor",email:"—",role:"Production Staff",status:"Active"},
    {id:"U3",name:"Warehouse Operator",email:"—",role:"Warehouse Staff",status:"Active"},
    {id:"U4",name:"Accounts Officer",email:"—",role:"Accountant",status:"Active"},
  ],
};
export const money = (n: number) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
export const sum = (rows: Row[], key: string) => rows.reduce((total, row) => total + Number(row[key] || 0), 0);
export const today = () => new Date().toISOString().slice(0, 10);
